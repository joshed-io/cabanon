// Run against pnpm build && pnpm start. Uses the disposable demo and library.
import { kinds, catalogue } from '../shared/kinds.mjs';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor:process.env.PLAY_SOFTWARE === '1' ? .25 : 1, viewport: { width: 900, height: 600 } });
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const key = (k) => page.keyboard.press(k);
  const modal = page.locator('dialog[open]');
  const inside = async () => assert(await modal.evaluate((d) => d.contains(document.activeElement)));
  const opener = page.locator('.hud button').last();
  await page.goto('http://127.0.0.1:8787/?demo&pixels=chunky&steady');
  await page.waitForFunction(() => window.__wc?.scene() && window.__wc.widgets().length);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await opener.focus();
  await key('q');
  const held = () => page.waitForFunction(() => document.pointerLockElement && window.__wc.state().locked);
  await held();
  for (const shortcut of ['e', 'm', 'b', 'v']) {
    for (const via of ['Escape', shortcut, 'outside', 'button']) {
      if (shortcut === 'e') await page.evaluate(() => window.__wc.open('welcome'));
      else await key(shortcut);
      await modal.waitFor();
      await page.waitForFunction(() => !document.pointerLockElement);
      await inside();
      // A note opens on the dialog, not in its editor, so E closes it again straight away.
      assert(
        await (shortcut === 'e' ? modal : modal.locator({ m: '.destinations button', b: 'input', v: 'input' }[shortcut]).first()).evaluate(
          (el) => el === document.activeElement,
        ),
      );
      if ((via === shortcut && shortcut !== 'e') || via === 'Escape') await modal.locator('.close').focus();
      if (via === 'Escape') {
        await opener.evaluate((el) => el.focus());
        await inside();
        await key('Shift+Tab');
        if (shortcut === 'e') assert(await modal.locator('.edit-toggle').evaluate((el) => el === document.activeElement));
        await inside();
        await key('Tab');
        await inside();
        assert(await modal.locator('.close').evaluate((el) => el === document.activeElement));
        if (shortcut === 'e') {
          const field = modal.locator('textarea');
          assert.equal(await field.count(), 0);
          await modal.locator('.edit-toggle').click();
          assert.equal(await modal.locator('.markdown:visible').count(), 0);
          await field.focus();
          await key('Home');
          await page.keyboard.type('embgfq');
          assert(!(await page.evaluate(() => document.pointerLockElement || document.fullscreenElement || window.__wc.state().hand)));
          await inside();
          assert((await field.inputValue()).startsWith('embgfq'));
          await key('Escape');
          await modal.locator('.edit-toggle').click();
          assert((await field.inputValue()).startsWith('embgfq'));
          await modal.locator('.cancel-edit').click();
        }
      }
      if (via === 'outside') await page.mouse.click(5, 5);
      else if (via === 'button') await modal.locator('.close').click();
      else await key(via);
      await modal.waitFor({ state: 'detached' });
      await held();
      assert(await opener.evaluate((el) => el === document.activeElement), shortcut + ' / ' + via);
      console.log(shortcut, via, 'focus and pointer restored');
    }
  }
  await page.evaluate(() => window.__wc.open('Oly1'));
  await modal.waitFor();
  assert.equal(await modal.locator('figcaption').count(), 0);
  const viewer = modal.locator('.photo-view');
  await key('z');
  await viewer.locator('img').evaluate(img => img.decode());
  const image = viewer.locator('img');
  const pane = viewer.locator('.photo-scroll');
  assert.deepEqual(await pane.boundingBox(), {x:16, y:16, width:868, height:568});
  const fit = await image.boundingBox();
  assert(Math.abs(fit.height-568) < .1);
  assert.equal(await image.evaluate(el => getComputedStyle(el).cursor),'zoom-in');
  await page.mouse.click(350,220);
  const actual = await image.boundingBox();
  assert.equal(await image.evaluate(el => getComputedStyle(el).cursor),'zoom-out');
  assert.equal(actual.width * await page.evaluate(() => devicePixelRatio),1024);
  assert(Math.abs(actual.x + (350-fit.x)*actual.width/fit.width - 350) <= 1);
  assert(Math.abs(actual.y + (220-fit.y)*actual.height/fit.height - 220) <= 1);
  await key('ArrowRight');
  assert((await image.boundingBox()).x < actual.x);
  await page.mouse.down();
  await page.mouse.move(380,200,{steps:4});
  await page.mouse.up();
  assert((await image.boundingBox()).y < actual.y);
  assert.equal((await image.boundingBox()).width,actual.width);
  await page.mouse.click(380,200);
  assert.deepEqual(await image.boundingBox(),fit);
  await page.mouse.click(350,220);
  await key('Tab');
  await key('Tab');
  assert(await viewer.locator('button').evaluate(el => el === document.activeElement));
  await key('Escape');
  await viewer.waitFor({state:'detached'});
  assert(await modal.isVisible());
  assert(!await page.evaluate(() => document.pointerLockElement));
  await modal.locator('.photo-button').click();
  await image.evaluate(el => el.decode());
  assert.deepEqual(await image.boundingBox(),fit);
  await page.mouse.click(350,220);
  await key('z');
  await viewer.waitFor({state:'detached'});
  assert(await modal.locator('.photo-button').evaluate(el => el === document.activeElement));
  await key('z');
  await viewer.locator('button').click();
  await key('Escape');
  await held();
  console.log('Photo fit, Tab, return, Escape and pointer restored');
  // Simulate the browser unlocking just before delivering the same Escape.
  await page.evaluate(() => {
    document.addEventListener('pointerlockchange', (release) => {
      for (const type of ['keydown', 'keyup']) {
        // Model one gesture even when the software renderer stalls delivery.
        const key = new KeyboardEvent(type, { code: 'Escape', key: 'Escape', bubbles: true });
        Object.defineProperty(key, 'timeStamp', {value: release.timeStamp + 1});
        document.dispatchEvent(key);
      }
    }, { once: true });
    document.exitPointerLock();
  });
  await page.waitForFunction(() => !document.pointerLockElement && !window.__wc.state().locked);
  await key('q');
  await held();
  await key('Escape');
  await page.waitForFunction(() => !document.pointerLockElement);
  await key('f');
  await page.waitForFunction(() => document.fullscreenElement);
  await key('m');
  await modal.waitFor();
  await key('Escape');
  await modal.waitFor({ state: 'detached' });
  console.log(
    'After automated Escape:',
    await page.evaluate(() => ({ fullscreen: !!document.fullscreenElement, keyboardAPI: !!navigator.keyboard?.lock })),
  );
  if (await page.evaluate(() => !!document.fullscreenElement)) await key('f');
  await page.waitForFunction(() => !document.fullscreenElement);
  const focused = (selector) => page.locator(selector + ':focus').waitFor();
  const closed = () => modal.waitFor({ state: 'detached' });
  await key('m');
  await focused('.destinations button');
  const start = await page.evaluate(() => window.__wc.state().player);
  await key('Tab');
  await key('Enter');
  await closed();
  assert.notDeepEqual(await page.evaluate(() => window.__wc.state().player), start);
  await key('b');
  assert.equal(await modal.locator('.picker .pieces button').count(),catalogue.length);
  await focused('.picker input');
  await page.keyboard.type('embgfq');
  assert.equal(await modal.locator('input').inputValue(), 'embgfq');
  await modal.locator('input').fill('');
  await key('ArrowDown');
  await key('ArrowRight');
  await focused('.pieces button:nth-child(2)');
  await key('ArrowLeft');
  await key('ArrowDown');
  await key('ArrowUp');
  assert.match(await page.locator('.pieces button:focus').innerText(), /^sign/i);
  await key('ArrowUp');
  await focused('.picker input');
  await page.keyboard.type('bench');
  await key('ArrowDown');
  await key('Enter');
  await closed();
  assert.equal(await page.evaluate(() => window.__wc.state().hand.kind), 'bench');
  await key('Escape');
  assert.equal(await page.evaluate(() => window.__wc.state().hand), null);
  console.log('Keyboard travel, filter, arrows and carry passed');

  await page.goto('http://127.0.0.1:8787/?library&pixels=chunky&steady');
  await page.waitForFunction(() => window.__wc?.scene() && window.__wc.widgets().length);
  const centred = async (kind) => {
    const box = await modal.boundingBox();
    assert(Math.abs(box.y * 2 + box.height - page.viewportSize().height) <= 2, kind + ' is centred');
  };
  for (const kind of Object.keys(kinds)) {
    assert(await page.evaluate((id) => window.__wc.open(id), kind), kind);
    await modal.waitFor();
    await inside();
    await centred(kind);
    assert(await modal.locator('.panel-body').evaluate((el) => el.scrollWidth <= el.clientWidth), kind);
    await modal.locator('.edit-toggle').waitFor();
    assert.equal(await modal.locator('.piece-edit').count(), 0, kind);
    if (['words', 'question'].includes(kinds[kind].shape)) assert.equal(await modal.locator('textarea').count(), 0);
    if (kind === 'clock' || ['pictures', 'words', 'pages'].includes(kinds[kind].shape))
      assert(await modal.evaluate((el) => el === document.activeElement), kind);
    if (kind === 'list') assert.equal(await modal.locator('input[type=checkbox]').count(), 0);
    if (kind === 'board') {
      await focused('.item input');
      await key('Space');
      await modal.locator('.item input:not(:checked)').waitFor();
    }
    if (['note', 'list', 'book'].includes(kind)) {
      const field = modal.locator('textarea');
      if (kind === 'note') {
        await key('p');
        const title = modal.getByLabel('Title', {exact:true});
        await title.fill('Plans');
        await key('Enter');
        await modal.getByText('Saved', {exact:true}).waitFor();
        await page.keyboard.type('xye');
        assert.equal(await title.inputValue(), 'Plansxye');
        const save = modal.locator('.piece-edit .primary');
        await save.click();
        await modal.getByText('Saved', {exact:true}).waitFor();
        assert(await save.evaluate(el => el === document.activeElement));
        await key('Tab');
        await focused('.cancel-edit');
      }
      await field.fill('keyboard draft');
      await key(kind === 'book' ? 'Meta+Enter' : 'Control+Enter');
      if (kind === 'note') {
        await modal.getByText('Saved', {exact:true}).waitFor();
        await page.keyboard.type('pe');
        assert.equal(await field.inputValue(), 'keyboard draftpe');
        await key('Escape');
      }
      await modal
        .locator(kind === 'list' ? '.item span' : '.markdown')
        .filter({ hasText: 'keyboard draft' })
        .first()
        .waitFor();
      await centred(kind);
    }
    await modal.locator('.edit-toggle').click();
    await modal.getByLabel('Title', {exact:true}).waitFor();
    assert(await modal.locator('.panel-body').evaluate(el => el.scrollWidth <= el.clientWidth && !el.scrollTop), kind);
    if (kind === 'painting') {
      for (const selector of ['.frame-options button[aria-pressed=false]', '.looks .pieces button:enabled[aria-pressed=false]']) {
        const button = await modal.locator(selector).first().elementHandle();
        await button.click();
        assert(await button.evaluate(el => el === document.activeElement && el.getAttribute('aria-pressed') === 'true'));
      }
    }

    await key('Escape');
    await key('Escape');
    await closed();
  }
  console.log(Object.keys(kinds).length, 'library kinds, focus, layout, tick and submission passed');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
