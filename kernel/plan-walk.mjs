import { run } from './serve.mjs';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const tour = process.argv[2] === 'tour';
const file = tour ? 'kernel/worlds/tour.html' : process.argv[3];
const server = await run(file, null, true, 0);
const b = await chromium.launch({ args: ['--disable-gpu-compositing', '--disable-gpu-vsync'] });
try {
  mkdirSync('shots', { recursive: true });
  const page = await b.newPage({
    viewport: { width: 960, height: 540 },
    deviceScaleFactor: tour ? 0.75 : 0.2,
  });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.addInitScript(() => {
    let draws = 0;
    const proto = WebGL2RenderingContext.prototype;
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const draw = proto[k];
      proto[k] = function (...args) {
        draws++;
        return draw.apply(this, args);
      };
    }
    const raf = requestAnimationFrame;
    window.peak = 0;
    window.requestAnimationFrame = (cb) =>
      raf((t) => {
        const initial = draws;
        cb(t);
        window.peak = Math.max(window.peak, draws - initial);
      });
  });
  await page.goto('http://127.0.0.1:' + server.address().port + '/?pixels=retro&steady');
  await page.waitForFunction(() => window.__wc?.scene());
  const shot = async (name) => {
    await page.waitForTimeout(500);
    console.log(
      name,
      await page.evaluate(() => [__wc.state().zone, __wc.state().player, __wc.cullStats().depth]),
    );
    await page.screenshot({ path: 'shots/' + name + '.png' });
  };
  const press = (k) => page.keyboard.press(k);
  const hall = await page.evaluate(() => __wc.hall());
  if (tour) {
    const { x0: x, z0: z } = hall;
    const move = async (k, axis, dest, sign, zone) => {
      await page.keyboard.down(k);
      try {
        await page.waitForFunction(
          ([axis, dest, sign]) => (__wc.state().player[axis] - dest) * sign >= 0,
          [axis, dest, sign],
          { timeout: 85000 },
        );
      } finally {
        await page.keyboard.up(k);
      }
      await page.waitForFunction((zone) => __wc.state().zone === zone, zone, { timeout: 4000 });
    };
    await press('m');
    await shot('map');
    await page.getByRole('button', { name: 'River path' }).click();
    await move('w', 'x', x + 34.1, 1, 4);
    await shot('garden');
    await move('s', 'x', x + 5.25, -1, 0);
    await move('a', 'z', z - 6.8, -1, 1);
    await shot('chain');
    await move('w', 'x', x + 28.75, 1, 3);
    await move('d', 'z', z + 2, 1, 0);
    await shot('return');
    // Repeat with a fixed camera for comparable images from within each cut.
    for (const [name, u, v, yaw] of [
      ['ordinary', 11, -7, -Math.PI / 2],
      ['wide', 2.8, -1, 0.27],
      ['shared', 34, 4, -Math.PI / 2],
      ['reverse', 34, 4, Math.PI / 2],
    ]) {
      await page.evaluate((args) => __wc.stand(...args), [x + u, z + v, yaw, name === 'shared' ? 0.21 : 0]);
      await shot(name);
      await page.evaluate(() => __wc.cull(false));
      await shot(name + '-all');
      await page.evaluate(() => __wc.cull(true));
    }
    await press('m');
    await page.getByRole('button', { name: 'Winter garden' }).click();
    await page.waitForFunction(() => __wc.state().zone === 4);
    await page.evaluate(() => (location.hash = 'evening'));
    await page.waitForFunction(() => __wc.state().floor === 2 && __wc.state().zone === 1);
    await page.evaluate(() => (location.hash = 'up'));
    await page.waitForFunction(() => __wc.state().target === 'up');
    for (const floor of [2, 1]) {
      await page.keyboard.down('w');
      await page.waitForFunction((floor) => __wc.state().floor === floor && !__wc.state().crossing, floor);
      await page.keyboard.up('w');
      await shot('door' + floor);
      if (floor === 2) {
        await page.evaluate(() => __wc.face('down', 1.8));
        await page.waitForFunction(() => __wc.state().target === 'down');
      }
    }
  } else {
    await page.evaluate(async (h) => {
      for (const x of [h.x0 + 1, h.x0 + 30, h.x0 + 60, h.x1 - 1])
        for (const z of [h.z0 + 0.5, h.z0 + 7, h.z1 - 0.5])
          for (let i = 0; i < 12; i++) {
            const frame = __wc.cullStats().frames;
            __wc.stand(x, z, (i * Math.PI) / 6, 0);
            while (__wc.cullStats().frames < frame + 2) await new Promise(requestAnimationFrame);
          }
    }, hall);
  }
  console.log(await page.evaluate(() => ({ ...__wc.cullStats(), calls: window.peak })));
  assert.deepEqual(errors, []);
  assert.ok(await page.evaluate(() => peak <= 100));
} finally {
  await b.close();
  server.close();
}
