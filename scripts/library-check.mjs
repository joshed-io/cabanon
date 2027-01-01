import { frameLooks, kinds, signLooks } from '../shared/kinds.mjs';
import { localGame } from './local-game.mjs';
import assert from 'node:assert/strict';

await localGame(async (browser, origin) => {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Observe actual lettering on the canvas attached to each mesh, not the input title.
  await page.addInitScript(() => {
    const paint = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...rest) {
      const m = this.getTransform();
      const p = m.transformPoint({ x, y });
      if (p.x >= 0 && p.y >= 0 && p.x < this.canvas.width && p.y < this.canvas.height) (this.canvas.words ??= []).push(text);
      return paint.call(this, text, x, y, ...rest);
    };
  });
  await page.goto(origin + '/?library&pixels=retro&steady');
  await page.waitForFunction(() => window.__wc?.scene());
  assert.equal(Object.keys(kinds).length,29);
  let faces = 1, pixelsChecked = 0; // include the return door below
  for (const mode of ['typical','full','empty']) {
    if (mode !== 'typical') await page.keyboard.press('t');
    await page.waitForFunction(mode => {
      const wc = window.__wc;
      return wc.state().library === mode && wc.writing('list')?.title ===
        ({typical:'List',empty:'Empty list',full:'A few things to see on the way back home'})[mode];
    },mode);
    const ids = Object.keys(kinds).filter(k=>kinds[k].shape || k==='clock')
      .map(k=>['door','video'].includes(k) && mode!=='typical' ? k+'-'+mode : k)
      .filter(id=>id!=='door-full');
    if (mode==='typical') ids.push(...frameLooks.map(look=>'trim-'+look));
    faces += ids.length;
    // Check the additional finishes separately from the kind count.
    ids.push(...signLooks.slice(1).map(look=>'sign-'+look));
    const result = await page.evaluate(({ids,mode}) => {
      const failed = [];
      let pixels = 0;
      for (const id of ids) {
        // A sign with words shows the words, not its title.
        const w = window.__wc.writing(id);
        const worded = w?.kind === 'sign' && w.text?.trim();
        const label = w?.kind === 'door' ? (id === 'door-empty' ? 'Shut' : 'Floor 2') : worded ? w.text.trim().split(/\r?\n/)[0].replace(/^[#*+-]+\s*/, '').split(/\s+/).slice(0, 3).join(' ') : w?.title;
        const full = mode==='full', empty = mode==='empty';
        const count = empty ? 0 : full ? 12 : 2;
        const fact = {
          flashcards: count+' cards',
          timer: empty ? '5:00' : '12:00',
        }[w?.kind];
        let matches = 0;
        window.__wc.scene().traverse((node) => {
          if (node.userData.widgetId !== id) return;
          node.traverse((mesh) => {
            const canvas = mesh.material?.map?.image;
            if (!canvas?.words) return;
            pixels += canvas.width * canvas.height;
            const words = ' ' + canvas.words.join(' ') + ' ';
            if (['gallery', 'painting', 'video'].includes(w.kind)) {
              // The highlight and dark lettering repeat the same single line.
              const expected = empty && w.kind !== 'video' ? 'No pictures yet · ' + label : label;
              const [line] = canvas.words;
              if (mesh.name !== 'wall-plate' || mesh.userData.aim !== false ||
                  !line || canvas.words.some(word => word !== line)) return;
              if (line !== expected && !(line.length > 1 && line.endsWith('…') &&
                  expected.startsWith(line.slice(0, -1)))) return;
            } else if (!words.includes(' ' + label + ' ')) {
              // A fixed-size title can run out of lines. Verify the literal
              // prefix and the continuation mark on the painted face.
              const prefix = words.trim().split('…')[0].trim();
              if (!['slate', 'note', 'card'].includes(w.kind) || !words.includes('…') ||
                  !prefix || !label.startsWith(prefix)) return;
            }
            if (fact && !words.includes(' ' + fact + ' ')) return;
            const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
            let lo = 255,
              hi = 0;
            for (let i = 0; i < data.length; i += 4) {
              lo = Math.min(lo, data[i]);
              hi = Math.max(hi, data[i]);
            }
            if (hi - lo > 45) matches++;
          });
        });
        if (!matches) failed.push([id, label, fact, matches]);
      }
      return { failed, pixels };
    }, {ids,mode});
    pixelsChecked += result.pixels;
    assert.deepEqual(result.failed, [],mode);
  }
  await page.keyboard.press('m');
  await page.getByRole('button',{name:'Floor 2',exact:true}).click();
  await page.waitForFunction(() => window.__wc.state().floor === 2);
  await page.waitForFunction(() => {
    let found = false;
    window.__wc.scene().traverse(n => {
      if (n.userData.widgetId === 'door-full')
        n.traverse(m => { if (m.material?.map?.image?.words?.includes('↓ Floor 1')) found = true; });
    });
    return found;
  });
  assert.equal(faces,57);
  console.log(faces, 'faces plus', 3*(signLooks.length-1), 'sign finish checks,', pixelsChecked, 'lettered texture pixels in Retro');
  assert.deepEqual(errors, []);

});
