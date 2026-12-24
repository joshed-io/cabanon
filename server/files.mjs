import { dimensions } from './dimensions.mjs';
import { randomId } from './crypto.mjs';

// Each attempt gets its own key. Queue it first in case the request dies.
// Publishing in SQL cancels cleanup atomically, even on a lost response.
export async function stage(db, files, body, size) {
  const key = randomId(24);
  await db.run('INSERT INTO file_cleanup VALUES (?,?)', [key, Date.now() + 3600000]);
  await files.put(key, body, size);
  return key;
}

export async function maintain(db, files) {
  for (const { object_key: key } of await db.all('SELECT object_key FROM file_cleanup WHERE due<=? LIMIT 12', [Date.now()])) {
    await files.delete(key);
    await db.run('DELETE FROM file_cleanup WHERE object_key=?', [key]);
  }
  // One blob at a time to bound memory and subrequests on the Worker.
  for (let n = 0; n < 4; n++) {
    const row = await db.first('SELECT world,id,bytes FROM pictures WHERE bytes IS NOT NULL LIMIT 1');
    if (!row) break;
    const bytes = new Uint8Array(row.bytes);
    const key = await stage(db, files, bytes, bytes.length);
    const copy = new Uint8Array(await (await files.get(key)).arrayBuffer());
    if (copy.length !== bytes.length || !copy.every((v, i) => v === bytes[i])) throw Error('File verification failed');
    await db.run('UPDATE pictures SET object_key=?,size=?,bytes=NULL WHERE world=? AND id=? AND bytes IS NOT NULL',
      [key, bytes.length, row.world, row.id]);
  }
  const pending = await db.all("SELECT world,id,object_key FROM pictures WHERE mime LIKE 'image/%' AND width IS NULL AND object_key IS NOT NULL LIMIT 8");
  for (const row of pending) {
    const file = await files.get(row.object_key);
    // A missing object counts as unreadable, so it can't hold the queue.
    const { width, height } = file ? dimensions(new Uint8Array(await file.arrayBuffer())) : { width: 0, height: 0 };
    await db.run('UPDATE pictures SET width=?,height=? WHERE world=? AND id=? AND width IS NULL',
      [width, height, row.world, row.id]);
  }
}
