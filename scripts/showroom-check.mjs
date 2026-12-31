// The same bench remains usable whether or not the optional model arrives.
import assert from 'node:assert/strict';
import { localGame } from './local-game.mjs';

await localGame(async (browser, origin) => {
  for (const fail of [true, false]) {
    const page = await browser.newPage({ viewport: { width: 480, height: 320 } });
    page.setDefaultTimeout(60000);
    let requests = 0;
    await page.route('**/*.glb', route => {
      requests++;
      return fail ? route.abort() : route.continue();
    });
    await page.goto(origin + '/?library&pixels=retro&steady');
    await page.waitForFunction(() => window.__wc?.scene());
    await page.waitForFunction(()=>window.__wc.state().zone===1);
    assert.equal(requests, 0);
    await page.keyboard.press('l');
    await page.waitForFunction(s => window.__wc.state().showroom === s, fail ? 'failed' : 'ready');
    assert.equal(requests, 1);
    // Stand 1.9 m in front and look at the seat.
    const id = await page.evaluate(() => {
      const wc = window.__wc;
      const id = 'bench';
      wc.face(id);
      const { x, z, yaw } = wc.state().player;
      wc.stand(x, z, yaw, -0.55);
      return id;
    });
    await page.waitForFunction(id => window.__wc.state().target === id, id);
    await page.keyboard.press('e');
    await page.waitForFunction(id => window.__wc.state().open === id, id);
    console.log(fail ? 'Painted fallback opened after failed GLB' : 'Model opened with the same id', id);
    await page.close();
  }
});
