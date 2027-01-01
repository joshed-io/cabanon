import { dimensions } from '../dimensions.mjs';
import { stage } from '../files.mjs';
import { randomId } from '../crypto.mjs';
import { check } from './schema.mjs';

const cap = category => category === 'sound' ? 5_000_000 : 25_000_000;
const lifetime = 900000;
export async function reserve(db, origin, now, category = 'picture') {
  const picture = randomId();
  await db.run('DELETE FROM pictures WHERE @scope AND mime IS NULL AND created<=?', now - lifetime);
  // Check capacity in the insert so simultaneous reservations share the limit.
  const row = await db.first(
    `WITH target AS (SELECT id FROM worlds WHERE owner=? AND id=?)
     INSERT INTO pictures(world,id,created,category) SELECT id,?,?,? FROM target
     WHERE (SELECT COUNT(*) FROM pictures WHERE world=target.id)<300 RETURNING id`,
    picture,
    now, category,
  );
  check(row, 'Picture limit shared with sounds and videos (300 files per world)', 409);
  const url = origin + '/api/worlds/' + db.id + '/pictures/' + picture;
  return { [category]: picture, url, max_bytes: cap(category), expires: now + lifetime };
}
const unavailable = 'Use a fresh start_upload address from this world';

// Until the first successful PUT the random picture id is a one-use secret.
// Resolve the owner from the reservation before buffering any anonymous body.
export async function reservationOwner(db, world, id, now) {
  const row = await db.first(
    `SELECT w.owner FROM pictures p JOIN worlds w ON w.id=p.world
     WHERE p.world=? AND p.id=? AND p.mime IS NULL AND p.created>?`,
    [world, id, now - lifetime],
  );
  check(row, unavailable, 404);
  return row.owner;
}

export async function picture(db, id, req, now, json, raw, files) {
  if (req.method === 'GET') {
    const row = await db.first('SELECT mime,bytes,size,object_key FROM pictures WHERE @scope AND id=?', id);
    check(row?.mime, 'Picture not found', 404);
    const size = row.size ?? row.bytes.byteLength;
    const match = /^bytes=(\d*)-(\d*)$/i.exec(req.headers.get('range') ?? '');
    let range;
    if (match && (match[1] || match[2])) {
      const offset = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
      const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
      if (end < offset) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
      range = { offset, length: end - offset + 1 };
    }
    const body = row.bytes ? new Uint8Array(row.bytes).subarray(range?.offset, range && range.offset + range.length)
      : (await files.get(row.object_key, range))?.body;
    check(body, 'File unavailable', 503);
    return new Response(body, {
      status: range ? 206 : 200,
      headers: {
        'Accept-Ranges': 'bytes',
        'Content-Length': String(range?.length ?? size),
        ...(range && { 'Content-Range': `bytes ${range.offset}-${range.offset + range.length - 1}/${size}` }),
        'Content-Type': row.mime,
        'Cache-Control': 'private, max-age=86400, immutable',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  }
  check(req.method === 'PUT', 'Use PUT or GET', 405);

  const reservation = await db.first('SELECT category FROM pictures WHERE @scope AND id=? AND mime IS NULL AND created>?', id, now - lifetime);
  check(reservation, unavailable, 404);
  const { category } = reservation;
  const MAX = cap(category);
  const limit = 'Send at most ' + MAX.toLocaleString('en-US') + ' bytes';
  const length = Number(req.headers.get('content-length'));
  check(req.body && length >= 0 && length <= MAX, limit, 413);
  check(category !== 'video' || length > 0, 'Send Content-Length for video', 411);
  const chunks = [];
  let size = 0;
  const reader = req.body.getReader();
  // Stream fixed-length pictures once image-size has found the dimensions.
  // JPEG metadata can precede the frame header, so retry at growing intervals.
  let pixels;
  let probe = 65536;
  function measure() {
    const bytes = new Uint8Array(size);
    let at = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, at);
      at += chunk.length;
    }
    return dimensions(bytes);
  }
  while (!length || size < 12 || (category === 'picture' && !pixels?.width)) {
    const { done, value } = await reader.read();
    if (done) break;
    if (size + value.length > MAX) {
      await reader.cancel();
      check(false, limit, 413);
    }
    chunks.push(value);
    size += value.length;
    if (category === 'picture' && !pixels?.width && size >= probe) {
      pixels = measure();
      probe = size * 2;
    }
  }
  const prefix = new Uint8Array(12);
  let offset = 0;
  for (const chunk of chunks) {
    prefix.set(chunk.subarray(0, 12 - offset), offset);
    offset += chunk.length;
    if (offset >= 12) break;
  }
  const head = String.fromCharCode(...prefix);
  const mime = head.startsWith('\x89PNG\r\n\x1a\n')
    ? 'image/png'
    : head.startsWith('\xff\xd8\xff')
      ? 'image/jpeg'
      : /^GIF8[79]a/.test(head)
        ? 'image/gif'
        : head.startsWith('RIFF') && head.endsWith('WEBP')
          ? 'image/webp'
          : null;
  const mp3 = size >= 4 && ((head.startsWith('ID3') && size >= 10 && prefix[3] >= 2 && prefix[3] <= 4) ||
    (prefix[0] === 255 && (prefix[1] & 0xe6) === 0xe2 && (prefix[1] & 24) !== 8 &&
      (prefix[2] & 0xf0) !== 0xf0 && (prefix[2] & 12) !== 12));
  const video = size < 12 ? null : head.slice(4,8) === 'ftyp' ? 'video/mp4'
    : head.startsWith('\x1a\x45\xdf\xa3') ? 'video/webm' : null;
  const type = category === 'video' ? video : category === 'sound' ? (mp3 ? 'audio/mpeg' : null) : mime;
  check(type && type === req.headers.get('content-type'), 'Send the reserved file type with matching Content-Type', 415);
  // HTTP fixes the length for normal PUTs. Chunked clients are bounded
  // above and buffered because R2 needs a known length.
  const body = new ReadableStream({
    start(controller) { for (const chunk of chunks) controller.enqueue(chunk); },
    async pull(controller) {
      const part = await reader.read();
      if (part.done) controller.close();
      else controller.enqueue(part.value);
    },
    cancel: () => reader.cancel(),
  });
  if (category === 'picture' && !pixels?.width) pixels = measure();
  const key = await stage(raw, files, body, length || size);
  const row = await db.first(
    `WITH target AS (SELECT id,world FROM pictures WHERE @scope AND id=?)
     UPDATE pictures SET object_key=?,size=?,mime=?,width=?,height=? WHERE (id,world) IN target
     AND mime IS NULL AND created>? RETURNING id`,
    id, key, length || size, type, pixels?.width ?? null, pixels?.height ?? null, now - lifetime,
  );
  if (!row) {
    await files.delete(key);
    await raw.run('DELETE FROM file_cleanup WHERE object_key=?', [key]);
  }
  check(row, unavailable, 404);
  return json(201, { [category]: id, ...(pixels?.width ? pixels : {}) });
}
