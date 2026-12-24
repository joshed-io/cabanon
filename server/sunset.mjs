// Only the two small built-in clips. Uploaded files stream separately.
export function isSunset(path) {
  return path === '/demo/sunset.webm' || path === '/demo/sunset.mp4';
}

export function sunsetResponse(path, bytes, range, head) {
  const size = bytes.length;
  const headers = {
    'Content-Type': path.endsWith('.mp4') ? 'video/mp4' : 'video/webm',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  };
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range ?? '');
  let status = 200;
  if (match && (match[1] || match[2])) {
    const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
    if (start > end) {
      headers['Content-Range'] = 'bytes */' + size;
      return new Response(null, { status: 416, headers });
    }
    status = 206;
    headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
    bytes = bytes.subarray(start, end + 1);
  }
  headers['Content-Length'] = String(bytes.length);
  return new Response(head ? null : bytes, { status, headers });
}
