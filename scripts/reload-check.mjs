import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { localGame, starter } from './local-game.mjs';

await localGame(async (browser, origin) => {
  const page = await browser.newPage({ viewport: { width: 720, height: 450 } });
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  let walk = false;
  page.on('request', (r) => {
    if (r.url().includes('/Walk-')) walk = true;
  });
  const { world, mcp } = await starter(page, origin);
  await page.goto(origin + '/?settings=' + world);
  await page.getByLabel('Daylight').selectOption('day');
  await page.getByText('Save settings').click();
  await page.getByText('Settings saved').waitFor();
  await page.reload();
  await page.getByLabel('Daylight').waitFor();
  assert.equal(await page.getByLabel('Daylight').inputValue(), 'day');
  const input = page.getByLabel('Public HTTPS address');
  await input.fill('https://receiver.example/hook');
  await page.getByText('Enable doorbell').click();
  await page.getByText('Copy signing key').waitFor();
  await page.reload();
  await page.getByText('Disable doorbell').waitFor();
  assert.equal(await input.inputValue(), 'https://receiver.example/hook');
  assert.equal(await page.locator('pre').count(), 0);
  await page.getByText('Disable doorbell').click();
  await page.getByText('Confirm disable doorbell').click();
  await page.getByText('Enable doorbell').waitFor();
  assert.equal(await input.inputValue(), '');
  console.log('Doorbell enabled, key hidden on reload, disabled');
  assert(!walk);
  console.log('Signup, starter world, token issue without loading the walk');
  const url = origin + '/?world=' + world + '&pixels=retro&steady';
  await page.goto(url);
  await page.waitForFunction(() => window.__wc?.rooms().includes('study'));
  await page.evaluate(() => window.__wc.goto('study'));
  await page.waitForFunction(() => window.__wc.state().zone === 1);
  const before = await page.evaluate(() => window.__wc.state().player);
  const start = Date.now();
  const { id } = await mcp('create_thing', {
    kind: 'board',
    title: 'Trip',
    place: { room: 'study', surface: 'back' },
    content: { items: [{ id: 'a', text: 'Book train', done: false }] },
  });
  await page.waitForFunction((id) => window.__wc.widgets().includes(id), id, { timeout: 8000 });
  console.log('MCP creation visible in', Date.now() - start, 'ms');
  await page.evaluate((id) => window.__wc.open(id), id);
  await page.getByText('Book train').waitFor();
  await mcp('update_items', { id, items: [{ id: 'a', text: 'Collect ticket' }] });
  await page.getByText('Collect ticket').waitFor({ timeout: 8000 });
  await page.getByRole('checkbox').click();
  await page.waitForFunction(() => document.querySelector('input[type=checkbox]')?.checked, null, { timeout: 8000 });
  for (let i = 0; i < 30 && !(await mcp('get_thing', { id })).content.items[0].done; i++) await delay(100);
  assert((await mcp('get_thing', { id })).content.items[0].done);
  assert.equal((await mcp('list_events')).events.at(-1).actor, 'player');
  assert.deepEqual(await page.evaluate(() => window.__wc.state().player), before);
  console.log('Panel refreshed, player tick read back via MCP, pose unchanged');
  // A failed save keeps the caret. Keystrokes during a retry belong to
  // the next draft, even after the saved value arrives in the live snapshot.
  await page.keyboard.press('p');
  const title = page.locator('.piece-edit').getByLabel('Title', {exact:true});
  await title.fill('Plans');
  await page.route('**/ops/update_thing', route =>
    route.fulfill({status:409, json:{error:'Test rejection'}}), {times:1});
  await page.keyboard.press('Enter');
  await page.getByText('Test rejection').waitFor();
  await page.keyboard.type('e');
  assert.equal(await title.inputValue(), 'Planse');
  const pending = Promise.withResolvers();
  await page.route('**/ops/update_thing', pending.resolve, {times:1});
  await page.keyboard.press('Enter');
  const route = await pending.promise;
  await page.keyboard.type('pe');
  await route.continue();
  await page.getByRole('heading', {name:'Planse', exact:true}).waitFor();
  assert.equal(await title.inputValue(), 'Plansepe');
  assert(await title.evaluate(el => el === document.activeElement));
  assert.equal((await mcp('get_thing', {id})).title, 'Planse');
  await page.getByRole('button', {name:'Cancel',exact:true}).click();
  console.log('Caret after failed save and pending draft after successful retry passed');
  await mcp('delete_thing', { id });
  await page.waitForFunction(() => !window.__wc.state().open, null, { timeout: 8000 });
  await page.getByText('Leave', { exact: true }).click();
  await page.getByText('Enter world').waitFor();
  await page.goto(url);
  await page.waitForFunction(() => window.__wc?.state().zone === 1);
  assert.deepEqual(await page.evaluate(() => window.__wc.state().player), before);
  // Drive the same controls as the player. Verify writes independently through a token.
  const key = (k) => page.keyboard.press(k);
  const click = (label) => page.getByRole('button', { name: label, exact: true }).click();
  async function lastEvent(type) {
    const event = (await mcp('list_events')).events.at(-1);
    assert.equal(event.actor, 'player');
    assert.equal(event.type, type);
    return event.thing;
  }
  await key('b');
  await page.waitForFunction(() => window.__wc.audio().effects.ready === 3);
  const effects = () => page.evaluate(() => window.__wc.audio().effects);
  await page
    .locator('.pieces button')
    .filter({ hasText: /^table/i })
    .click();
  await page.waitForFunction(() => window.__wc.state().reason === 'Aim at the floor');
  await key('g');
  assert.equal(await page.evaluate(() => window.__wc.state().hand.kind), 'table');
  assert.equal((await effects())['set-down'], 0);
  async function aimFloor(x) {
    await page.evaluate(({ x, z }) => window.__wc.stand(x, z, 0, -Math.atan2(1.6, 3)), { x, z: before.z });
    await page.waitForFunction(() => window.__wc.state().reason === '');
    await delay(350);
  }
  await aimFloor(before.x);
  await key('g');
  await page.waitForFunction(() => !window.__wc.state().hand);
  const table = await lastEvent('thing.created');
  await page.waitForFunction((id) => window.__wc.widgets().includes(id), table);
  await page.evaluate(({ x, z }) => window.__wc.stand(x, z, 0, -Math.atan2(0.85, 3)), before);
  await page.waitForFunction((id) => window.__wc.state().target === id, table);
  await key('g');
  await key('Escape');
  assert.equal((await effects())['set-down'], 1);
  await page.waitForFunction((id) => window.__wc.state().target === id, table);
  await key('g');
  await key('r');
  await key('=');
  await aimFloor(before.x - 2);
  await key('e');
  assert.equal(await page.evaluate(() => window.__wc.state().hand.id), table);
  await key('g');
  await page.waitForFunction(() => !window.__wc.state().hand);
  assert.equal(await lastEvent('thing.moved'), table);
  assert.equal((await effects()).lift, 3);
  assert.equal((await effects())['set-down'], 2);
  assert.equal((await mcp('list_events')).events.filter(e => e.type === 'thing.moved' && e.thing === table).length, 1);
  assert.deepEqual((await mcp('get_thing', { id: table })).place, { room: 'study', surface: 'floor', x: 3, y: 4, size: 1.1, turn: 1 });
  await page.evaluate((id) => window.__wc.open(id), table);
  assert.equal(await page.getByRole('button', { name: 'Move', exact: true }).count(), 0);
  await click('Edit');
  await click('bench');
  await page.getByText('Look saved', {exact:true}).waitFor();
  assert.equal(await lastEvent('thing.updated'), table);
  assert.equal((await mcp('get_thing', { id: table })).kind, 'bench');
  await page.getByText('Delete this bench…').waitFor();
  await click('Delete this bench…');
  await click('Keep it');
  assert.equal(await lastEvent('thing.updated'), table);
  await click('Delete this bench…');
  await click('Confirm delete this bench');
  await page.waitForFunction((id) => !window.__wc.widgets().includes(id), table);
  assert.equal(await lastEvent('thing.deleted'), table);
  console.log('Catalogue, blocked drop, furniture grab, move, turn, resize, swap and confirmed deletion passed via MCP');
  // A free Escape uses Leave's save path, including the direction of view.
  const pose = { x: before.x - 1, z: before.z, yaw: 0.73, pitch: -0.21 };
  await page.evaluate(({ x, z, yaw, pitch }) => window.__wc.stand(x, z, yaw, pitch), pose);
  await key('Escape');
  await page.getByText('Enter world').waitFor();
  await page.goto(url);
  await page.waitForFunction(() => window.__wc?.state().zone === 1);
  assert.deepEqual(await page.evaluate(() => window.__wc.state().player), pose);
  console.log('Free Escape saved position and facing');
  for (const name of ['demo', 'library']) {
    await page.goto(origin + '/?' + name + '&pixels=retro&steady');
    // Zone zero also describes the unmounted scene. Wait for the player and
    // keyboard listeners before moving to the hall and requesting pointer lock.
    await page.waitForFunction(zone => window.__wc?.scene() && window.__wc.state().zone === zone,
      name === 'library' ? 1 : 0);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    // Face a clear part of the hall wall in each sample.
    await page.evaluate(name => {
      const wc = window.__wc, hall = wc.hall();
      const [x,z] = name === 'demo' ? [9,2] : [4,3];
      wc.stand(hall.x0 + x, hall.z0 + z, 0, 0);
    }, name);
    await page.waitForFunction(() => window.__wc.state().zone === 0);
    await key('q');
    await page.waitForFunction(() => window.__wc.state().locked);
    await key('b');
    await page.waitForFunction(() => !window.__wc.state().locked);
    await page.locator('.pieces button').filter({ hasText: /^note/i }).click();
    await delay(800);
    assert.equal(await page.evaluate(() => window.__wc.state().player.yaw), 0);
    assert.equal(await page.evaluate(() => window.__wc.state().player.pitch), 0);
    await page.waitForFunction(() => window.__wc.state().locked && window.__wc.state().reason === '');
    await key('m');
    await page.waitForFunction(() => !window.__wc.state().locked);
    await key('m');
    await page.waitForFunction(() => window.__wc.state().locked && window.__wc.state().reason === '');
    await key('g');
    await page.waitForFunction(() => window.__wc.widgets().includes('local-0'));
    await key('q');
    await page.waitForFunction(() => !window.__wc.state().locked);
    await key('b');
    await key('Escape');
    await page.waitForFunction(() => !window.__wc.state().catalogue);
    console.log(name, await page.evaluate(() => window.__wc.rooms().length), 'rooms');
  }
  assert.deepEqual(errors, []);
  console.log('Deletion, resume and built-in worlds passed');
});
