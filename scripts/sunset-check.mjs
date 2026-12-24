// Run after building, with Node and wrangler dev listening (see README).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const origins = process.argv.slice(2);
if (!origins.length) origins.push('http://127.0.0.1:8787', 'http://127.0.0.1:8788');
for (const origin of origins) for (const ext of ['webm', 'mp4']) {
  const path = '/demo/sunset.' + ext;
  const file = readFileSync('public' + path);
  const size = file.length;
  for (const [range, start, end] of [
    ['', 0, size - 1], ['0-1', 0, 1], ['0-99', 0, 99], ['123-456', 123, 456],
    ['-19', size - 19, size - 1], ['999-', 999, size - 1], [size + '-', size],
  ]) {
    const response = await fetch(origin + path + '?check=' + Date.now(), {
      headers: range ? { Range: 'bytes=' + range } : {}, signal: AbortSignal.timeout(15000),
    });
    const status = start === size ? 416 : range ? 206 : 200;
    assert.equal(response.status, status, origin + path + ' ' + range);
    const get = name => response.headers.get(name);
    assert.equal(get('accept-ranges'), 'bytes');
    if (range) assert.equal(get('content-range'), `bytes ${status === 416 ? '*' : start + '-' + end}/${size}`);
    if (status !== 416) {
      assert.equal(get('content-type'), 'video/' + ext);
      assert.equal(get('content-length'), String(end - start + 1));
      assert.ok(file.subarray(start, end + 1).equals(Buffer.from(await response.arrayBuffer())));
    }
  }
  console.log(origin + path, size, 'bytes: full, five ranges and 416 passed');
}
