import { run } from './serve.mjs';
import { randomUUID } from 'node:crypto';
import { fix } from './parse.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
import { mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';

import assert from 'node:assert/strict';
mkdirSync('shots', { recursive: true });
const file = 'kernel/worlds/' + randomUUID() + '.html',
  orig = fix(readFileSync('kernel/worlds/tour.html', 'utf8'));
const b = await chromium.launch({ args: ['--disable-gpu-compositing', '--disable-gpu-vsync'] });
const servers = [];
try {
  writeFileSync(file, orig, { flag: 'wx' });
  for (const path of [file, 'worlds/library/world.html']) servers.push(await run(path, null, true, 0));
  const origins = servers.map((s) => 'http://127.0.0.1:' + s.address().port);
  const plain = await b.newPage({ viewport: { width: 820, height: 900 } });
  await plain.goto('file://' + process.cwd() + '/kernel/worlds/tour.html');
  await plain.waitForFunction(() => document.querySelector('video').readyState >= 2);
  assert.equal(await plain.locator('#welcome em, #welcome strong, #welcome a, #welcome ol').count(), 4);
  await plain.screenshot({ path: 'shots/plain.png', fullPage: true });
  await plain.close();
  const p = await b.newPage({
    viewport: { width: 900, height: 600 },
    deviceScaleFactor: 0.35,
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  p.setDefaultTimeout(60000);
  const paths = new Set(),
    errors = [];
  p.on('request', (r) => {
    paths.add(r.url());
    if (!origins.includes(new URL(r.url()).origin) || new URL(r.url()).pathname.startsWith('/api/'))
      errors.push(r.url());
  });
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  const press = (k) => p.keyboard.press(k);
  const click = (name) => p.getByRole('button', { name, exact: true }).click();
  const ready = () => p.waitForFunction(() => window.__wc?.scene() && window.__wc.widgets().length);
  const face = async (id) => {
    console.log('face', id);
    await p.waitForFunction(
      (id) =>
        window.__wc.face(id, ['journal', 'names', 'pause'].includes(id) ? 1 : 1.8) &&
        window.__wc.state().target === id,
      id,
    );
  };
  const open = async (id) => {
    await face(id);
    await press('e');
    await p.locator('dialog[open]').waitFor();
  };
  const close = async () => {
    await press('Escape');
    await p.locator('dialog[open]').waitFor({ state: 'hidden' });
  };
  const pose = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__wc.state().player)));
  const stored = () =>
    p.evaluate(() =>
      JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('cabanon:')))),
    );
  await p.goto(origins[0] + '/?pixels=retro&steady');
  await ready();
  await open('welcome');
  assert.equal(await p.locator('dialog em, dialog strong, dialog a, dialog ol').count(), 4);
  await p.screenshot({ path: 'shots/prose.png' });
  await close();
  await face('lake');
  await press('i');
  console.log('Inspect', await p.evaluate(() => navigator.clipboard.readText()));
  for (const k of ['g', 'b', 'p']) await press(k);
  assert.equal(
    await p.evaluate(() => !!(__wc.state().hand || __wc.state().catalogue || __wc.state().open)),
    false,
  );
  const before = await pose();
  await p.evaluate(() => (window.marker = 123));
  const edit = orig
    .replace('width="6"', 'width="8"')
    .replace('Start at dawn', 'Leave early')
    .replace(
      '</w-room>',
      '<w-piece id="extra" kind="painting" wall="right"><figure><img src="demo/images/orchard.svg" alt="Trees"></figure></w-piece></w-room>',
    );
  writeFileSync(file, edit);
  await p.waitForFunction(
    () => __wc.widgets().includes('extra') && __wc.writing('welcome').text.includes('Leave early'),
  );
  assert.deepEqual(before, await pose());
  assert.equal(await p.evaluate(() => window.marker), 123);
  assert(await p.evaluate(() => __wc.portals().some((p) => p.gap && p.width === 8)));
  writeFileSync(file, edit.replace('12,-12', '8,-12').replace('kind="timer"', 'kind="bogus"'));
  await p.locator('[role=alert]').filter({ hasText: /more/ }).waitFor();
  assert.deepEqual(await pose(), before);
  assert(await p.evaluate(() => __wc.widgets().includes('extra')));
  writeFileSync(file, edit);
  await p.locator('[role=alert]').waitFor({ state: 'hidden' });
  console.log('hot', before);
  assert.equal(fix(edit), edit.replace('wall="right">', 'wall="right" at="17,1.5">'));
  await face('extra');
  await open('pack');
  await p.getByRole('checkbox').first().check();
  await close();
  await open('journal');
  await click('Next');
  await close();
  await open('pause');
  await p.locator('input[type=number]').fill('8');
  await click('Start');
  await click('Reset');
  await close();
  await open('names');
  await click('Next');
  await click('Next');
  await click('Show answer');
  await p.getByText('Le pont', { exact: true }).waitFor();
  await close();
  const saved = await pose();
  await p.reload();
  await ready();
  const values = await stored();
  assert.equal(values['row:journal'], 'j2');
  assert.equal(values['minutes:pause'], 8);
  console.log('after reload', values);
  assert.deepEqual(await pose(), saved);
  await open('names');
  await p.getByText('Le pont', { exact: true }).waitFor();
  await close();
  await open('pack');
  assert(await p.getByRole('checkbox').first().isChecked());
  writeFileSync(file, edit.replace('Fold the map', 'Read the map'));
  await p.getByText('Read the map', { exact: true }).waitFor();
  assert(await p.getByRole('checkbox').first().isChecked());
  writeFileSync(file, edit.replace('<li id="map">Fold the map</li>', ''));
  await p.waitForFunction(() => document.querySelectorAll('dialog input').length === 1);
  assert(!('tick:map' in (await stored())));
  await close();
  await face('up');
  await press('e');
  await p.waitForFunction(() => __wc.state().floor === 2 && !__wc.state().crossing);
  await face('sun');
  await p.screenshot({ path: 'shots/evening.png' });
  await face('down');
  await press('e');
  await p.waitForFunction(() => __wc.state().floor === 1 && !__wc.state().crossing);
  p.once('dialog', (d) => d.accept());
  await Promise.all([p.waitForEvent('load'), click('Clear reading data')]);
  await ready();
  assert(!('row:names' in (await stored())));
  console.log('clear OK');
  await p.goto(origins[1] + '/?pixels=retro&steady');
  assert.equal(new URL(p.url()).pathname, '/library/');
  await ready();
  await press('m');
  await click('Showroom');
  await p.screenshot({ path: 'shots/showroom.png' });
  assert.equal(await p.evaluate(() => __wc.widgets().length), 29);
  await open('card');
  await close();
  await face('door');
  await press('e');
  await p.waitForFunction(() => __wc.state().floor === 2 && !__wc.state().crossing);
  await p.screenshot({ path: 'shots/landing.png' });
  await press('m');
  await click('Hall');
  await p.waitForFunction(() => __wc.state().floor === 1);
  console.log('requests', paths.size, errors);
  writeFileSync('shots/network.txt', [...paths].join('\n'));
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  for (const s of servers) s.close();
  unlinkSync(file);
}
