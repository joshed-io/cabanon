import museumArt from '../src/world/art.json' with {type:'json'};
import { soundFile } from '../shared/sounds.mjs';
import { kinds } from '../shared/kinds.mjs';
// Play the local build in short, replayable steps. See README for the command vocabulary.
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { localGame, starter } from './local-game.mjs';

const [mode = 'demo', ...steps] = process.argv.slice(2);
assert(['demo', 'gallery', 'library', 'stress', 'stressGallery', 'saved'].includes(mode), 'Choose demo, gallery, library, stress, stressGallery or saved');
await localGame(async (browser, origin, dataDir) => {
  const page = await browser.newPage({ deviceScaleFactor:process.env.PLAY_SOFTWARE === '1' ? .35 : 1, viewport: { width: 900, height: 600 } });
  page.setDefaultTimeout(15000);
  if (steps.includes('six') || steps.includes('studies:large')) await page.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype;
    let calls = 0;
    for (const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']) {
      const draw = proto[name];
      proto[name] = function(...args) { calls++; return draw.apply(this,args); };
    }
    const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = cb => raf(t => {
      const before = calls;
      cb(t);
      if (calls > before) window.draws = calls - before;
    });
  });
  const errors = [];
  const loops = new Map();
  page.on('request', r => {
    const path = new URL(r.url()).pathname;
    if (path.startsWith('/sounds/') && !['/sounds/step.mp3','/sounds/lift.mp3','/sounds/set-down.mp3'].includes(path)) loops.set(path, (loops.get(path) ?? 0) + 1);
  });
  let refusing = false;
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (refusing && msg.text().includes('409 (Conflict)')) { refusing = false; return; } if (msg.type() === 'error') errors.push(msg.text()); });
  const account = mode === 'saved' ? await starter(page, origin) : null;
  const query = account ? 'world=' + account.world : mode;
  await page.goto(origin + '/?' + query + '&pixels=retro&steady');
  const ready = () => page.waitForFunction(() => window.__wc?.scene() && window.__wc.hall());
  await ready();
  let piece, boardId, notice, dir, count = 0, uploaded;
  const starts = new Map();
  const fixtures = new Map();
  const waitPhoto = id => page.waitForFunction(id => {
    let found = false;
    window.__wc.scene().traverse(node => {
      if (node.userData.widgetId === id && node.getObjectByName('card-photo')) found = true;
    });
    return found;
  }, id);
  async function observe(action) {
    // Let input and the next camera update reach the canvas before sampling.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const state = await page.evaluate(() => {
      if (!window.__wc) return { menu: !!document.querySelector('a[href^="?world="]') };
      const { player: { x, z, yaw, pitch }, zone, target, open, mapOpen, catalogue, hand } = window.__wc.state();
      const img = document.querySelector('.photo-view img');
      return { photo:img && { cursor:getComputedStyle(img).cursor, natural:img.naturalWidth,
        pixels:img.getBoundingClientRect().width*devicePixelRatio, pan:[img.parentElement.scrollLeft,img.parentElement.scrollTop] },
        editing:!!document.querySelector('.piece-edit'), result:document.querySelector('.edit-result')?.textContent, library:window.__wc.state().library, videos:window.__wc.videos(), draws:window.draws, walked:window.draws && window.__wc.stats().walked, height: window.__wc.state().height, floor: window.__wc.state().floor, showroom: window.__wc.state().showroom, audio: window.__wc.audio(), pose: [x, z, yaw, pitch].map(n => +n.toFixed(3)), zone, target, open, mapOpen, catalogue,
        maximized: document.querySelector('.photo-view img')?.alt,
        keys: [...document.querySelectorAll('.hint span')].map(el => el.textContent), aimed: document.querySelector('.crosshair')?.dataset.on, frame: hand?.look, carrying: !!hand, dimensions: hand && window.__wc.state().dimensions, issue: window.__wc.state().issue, reason: hand && window.__wc.state().reason, locked: !!document.pointerLockElement, dialog: document.querySelector('dialog[open]')?.innerText.slice(0, 120) };
    });
    console.log(action, JSON.stringify(state));
    assert.deepEqual(errors, []);
    return state;
  }
  async function act(step) {
    const [cmd, value, amount] = step.split(':');
    switch (cmd) {
      case 'plate': {
        await page.evaluate(([id,d]) => {
          const wc = window.__wc;
          if (!wc.goto(id)) throw Error('Unknown doorway');
          const {x,yaw} = wc.state().player;
          const {z0,z1} = wc.hall();
          // Look just below the letters so the reticle stays clear. Step sideways in narrow halls.
          const depth = Math.min(d,z1-z0-.5);
          const side = Math.sqrt(d*d-depth*depth);
          wc.stand(x-side, yaw ? z1-depth : z0+depth, yaw-Math.cos(yaw)*Math.atan2(side,depth), Math.atan2(.86,d));
        }, [value,Number(amount)]);
        break;
      }
      case 'exhibit': {
        assert.equal(mode, 'library');
        assert(kinds[value],value);
        const special = ['video','door'].includes(value);
        if (amount) {
          assert(['empty','typical','full'].includes(amount));
          for (let i=0;i<2 && await page.evaluate(()=>window.__wc.state().library)!==amount;i++)
            await page.keyboard.press('t');
          await page.waitForFunction(mode=>window.__wc.state().library===mode,amount);
        }
        const id = special && amount && amount!=='typical' ? value+'-'+amount : value;
        const distance = ['timer', 'frame', 'photobook', 'book'].includes(
          value,
        )
          ? 0.86
          : 1.9;
        // Use the player's map shortcut for furniture baked into the room.
        if (!kinds[value].shape && value !== 'clock') {
          await page.keyboard.press('m');
          await page.getByRole('button',{name:value,exact:true}).click();
          break;
        }
        // Entering a cold room mounts the target before its precise aim point exists.
        await page.waitForFunction(([id, d]) => window.__wc.face(id, d) && window.__wc.state().target === id, [id, distance]);
        if (value === 'card' && await page.evaluate(()=>window.__wc.state().library !== 'empty')) await waitPhoto(id);
        break;
      }
      case 'loaded': {
        assert(['demo','gallery','saved','stressGallery'].includes(mode));
        await page.waitForFunction(n => {
          let count = 0;
          window.__wc.scene().traverse(o => { if (o.name === 'wall-photo') count++; });
          return count >= n;
        }, Number(value ?? 60), {timeout: 60000});
        break;
      }
      case 'frames': {
        assert.equal(mode, 'library');
        const distance = Number(amount ?? 1.65);
        await page.waitForFunction(([look,d]) => {
          const wc = window.__wc;
          if (!wc.face('trim-' + (look === 'row' ? 'black' : look), d)) return false;
          let loaded = 0;
          wc.scene().traverse(o => {
            if (o.userData.widgetId?.startsWith('trim-') && o.getObjectByName('wall-photo')) loaded++;
          });
          return loaded >= 6;
        }, [value,distance]);
        if (value === 'row') await page.evaluate(() => {
          const wc = window.__wc;
          const {x,z,yaw,pitch} = wc.state().player;
          wc.stand(x + .6*Math.cos(yaw), z - .6*Math.sin(yaw), yaw, pitch);
        });
        break;
      }
      case 'finish': {
        const id = fixtures.get(value);
        await page.waitForFunction(() => !window.__wc.state().hand && !window.__wc.state().open);
        const {look,place,textSize} = await account.mcp('get_thing',{id});
        assert.equal(look,amount);
        if (value === 'notice') {
          const drawn = await page.evaluate(id=>window.__wc.writing(id),id);
          assert.equal(drawn.textSize, textSize ?? 'medium');
          console.log('Text size', drawn.textSize);
        }
        console.log(value,look,place);
        break;
      }
      case 'salon': {
        assert(account);
        const count = Number(amount ?? 8);
        if (!fixtures.has('study-sign')) {
          const sign = await account.mcp('create_thing',{kind:'sign',title:'Collection',
            place:{room:'study',surface:'back',x:1,y:1.5},content:{text:'Along the coast'}});
          fixtures.set('study-sign',sign.id);
          const things=[];
          for (let i=0;i<count;i++) {
            const {url,picture}=await account.mcp('start_upload');
            assert.equal(new URL(url).origin,origin);
            const upload=await fetch(url,{method:'PUT',headers:{'Content-Type':'image/jpeg'},
              body:readFileSync('public/museum/'+Object.keys(museumArt)[i]+'.jpg')});
            assert.equal(upload.status,201);
            things.push({ref:'art'+i,kind:'painting',title:'Study '+i,content:{pictures:[{picture}]}});
          }
          await account.mcp('upsert_things',{things});
          for(const t of (await account.mcp('get_world')).things) if(t.ref) fixtures.set(t.ref,t.id);
        }
        const things=Array.from({length:count},(_,i)=>fixtures.get('art'+i));
        const result=await account.mcp('hang_wall',{room:'study',surface:'back',things,density:value});
        assert.equal(result.moved.length,count);
        const {place}=await account.mcp('get_thing',{id:things[0]});
        await page.waitForFunction(([id,x])=>{
          const wc=window.__wc;
          wc.face(id,2);
          const expected=wc.state().player.x;
          wc.face(x.sign,2);
          return wc.widgets().includes(id) && Math.abs(expected-wc.state().player.x-x.offset)<.02;
        },[things[0],{sign:fixtures.get('study-sign'),offset:place.x-1}],{timeout:30000});
        await page.evaluate(()=>window.__wc.goto('study'));
        break;
      }
      case 'above': {
        await page.evaluate(id=>{
          const wc=window.__wc;
          wc.face(id,2);
          const {x,z}=wc.state().player;
          wc.stand(x,z,0,Math.atan2(1.2,2));
        },fixtures.get('study-sign'));
        break;
      }
      case 'videos':
      case 'six': {
        assert(account);
        const things = [];
        const many = cmd === 'six';
        for (let n=0; n<(many ? 7 : 2); n++) {
          const {url, video} = await account.mcp('start_upload',{type:'video'});
          const response = await fetch(url,{method:'PUT',headers:{'Content-Type':'video/webm'},body:readFileSync('public/demo/sunset.webm')});
          assert.equal(response.status,201);
          const ref = many ? 'loop'+n : n ? 'film' : 'loop';
          const place = {room:'study',surface:'back',x:many ? 1.6+n*.8 : 2+n*2,y:1.55,size:many ? .48 : 1};
          things.push({ref,kind:'video',title:ref,look:n%2 ? 'gilt':'oak',place,
            content:{video,mode:ref === 'film' ? 'play':'loop',width:320,height:180,caption:'Sun over the water'}});
        }
        if (!many) {
          const {url,picture} = await account.mcp('start_upload');
          const response = await fetch(url,{method:'PUT',headers:{'Content-Type':'image/jpeg'},body:readFileSync('public/demo/images/berries.jpg')});
          assert.equal(response.status,201);
          things.push({ref:'still',kind:'painting',title:'Berries',place:{room:'study',surface:'back',x:6,y:1.55},content:{pictures:[{picture}]}});
        }
        await account.mcp('upsert_things',{things});
        for (const t of (await account.mcp('get_world')).things) if (t.ref) fixtures.set(t.ref,t.id);
        await page.waitForFunction(id => window.__wc.widgets().includes(id),fixtures.get(things[0].ref),{timeout:60000});
        break;
      }
      case 'mode': {
        const id = fixtures.get(value);
        const {content} = await account.mcp('get_thing',{id});
        await account.mcp('set_content',{id,content:{...content,mode:amount}});
        await page.waitForFunction(([id,m])=>window.__wc.videos().some(v=>v.id===id && v.mode===m),[id,amount],{timeout:60000});
        break;
      }
      case 'screen': {
        await page.waitForFunction(([id,test])=>{
          const wc=window.__wc, all=wc.videos(), v=all.find(v=>v.id===id);
          if(test==='away') return !all.length && !wc.audio().film;
          if(test==='six') return all.length===7 && all.every(v=>v.ready && v.muted && v.visible) &&
            all.filter(v=>v.playing && v.time>0).length===6 && all.some(v=>!v.playing && v.time===0);
          if(!v?.ready) return false;
          if(test==='loop') return v.playing && v.time>0 && v.muted;
          if(test==='playing') return v.playing && v.time>0 && wc.audio().film===id && wc.audio().master<.36;
          return !v.playing && !wc.audio().film && (test==='paused' ? v.time>0 : v.time===0);
        },[fixtures.get(value) ?? value,amount],{timeout:30000});
        break;
      }
      case 'editors': {
        assert(account);
        const pictures = [];
        for (const file of ['berries','walnuts']) {
          const {url,picture} = await account.mcp('start_upload');
          const result = await fetch(url,{method:'PUT',headers:{'Content-Type':'image/jpeg'},body:readFileSync('public/demo/images/'+file+'.jpg')});
          assert.equal(result.status,201);
          pictures.push({picture});
        }
        for (const [kind,surface,x,y,content] of [
          ['note','left',2,1.5,{text:'Draft'}], ['gallery','left',5,1.5,{pictures}],
          ['bench','floor',4,4], ['door','right',3,1.15],
        ]) {
          const {id} = await account.mcp('create_thing',{kind,title:kind,place:{room:'study',surface,x,y},content});
          fixtures.set(kind === 'door' ? 'link' : kind,id);
        }
        await page.waitForFunction(id => window.__wc.widgets().includes(id),fixtures.get('link'));
        break;
      }
      case 'photos': {
        assert(account);
        const things = [];
        for (const [ref,width,height,x,color] of [['portrait',240,480,3,'#255648'], ['square',360,360,4.5,'#b04b35'], ['wide',600,300,7,'#30598e']]) {
          const png = await page.evaluate(([w,h,color]) => {
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = color;
            ctx.fillRect(0,0,w,h);
            ctx.fillStyle = '#ffdb80';
            ctx.beginPath();
            ctx.arc(w/2,h/2,80,0,Math.PI*2);
            ctx.fill();
            return canvas.toDataURL().split(',')[1];
          }, [width,height,color]);
          const {url,picture} = await account.mcp('start_upload');
          const response = await fetch(url,{method:'PUT',headers:{'Content-Type':'image/png'},body:Buffer.from(png,'base64')});
          assert.equal(response.status,201);
          assert.deepEqual(await response.json(),{picture,width,height});
          things.push({ref,kind:'painting',title:ref,place:{room:'study',surface:'back',x,y:1.5},content:{pictures:[{picture}]}});
        }
        things.push({ref:'label',kind:'sign',title:'Salon',place:{room:'study',surface:'back',x:1,y:1.5},content:{text:'Studies'}},
          {ref:'desk',kind:'frame',title:'Desk',content:things[1].content,place:{room:'study',surface:'floor',x:2,y:4}});
        await account.mcp('upsert_things',{things});
        for (const t of (await account.mcp('get_world')).things) if (t.ref) fixtures.set(t.ref,t.id);
        await page.waitForFunction(id => window.__wc.widgets().includes(id),fixtures.get('portrait'), {timeout: 60000});
        break;
      }
      case 'hang':
      case 'ground': {
        // The study faces north. Locate its back wall from the portrait.
        await page.evaluate(([id,x,y,floor]) => {
          const wc = window.__wc;
          wc.face(id,2);
          const origin = wc.state().player;
          const z = origin.z - 2.03;
          wc.stand(origin.x - 3 + x, z + (floor ? 8-y : 0) + 2, 0, Math.atan2((floor ? 0 : y)-1.6,2));
        },[fixtures.get('portrait'), Number(value), Number(amount), cmd==='ground']);
        break;
      }
      case 'swap': {
        const id = fixtures.get('portrait');
        const {content} = await account.mcp('get_thing',{id:fixtures.get('wide')});
        await account.mcp('set_content',{id,content});
        await page.waitForFunction(id => {
          let width = 0;
          window.__wc.scene().traverse(o => {
            if (o.userData.widgetId !== id) return;
            const face = o.getObjectByName('wall-photo');
            const image = face?.material.map.image;
            if (image && image.width > image.height) width = face.geometry.parameters.width;
          });
          return width > 0.52 && width < 0.54;
        },id);
        break;
      }
      case 'cards': {
        assert(account);
        const { url, picture } = await account.mcp('start_upload');
        const result = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' },
          body: readFileSync('public/demo/images/berries.jpg') });
        assert.equal(result.status, 201);
        const address = 'https://photos.example.invalid/walnuts.jpg';
        await page.route(address, route => route.fulfill({ path: 'public/demo/images/walnuts.jpg',
          headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'image/jpeg' }));
        const place = x => ({ room: 'study', surface: 'back', x, y: 1.5 });
        const text = '**20 minutes**\n\n## Ingredients\n- Flour\n- Milk';
        await account.mcp('upsert_things', { things: [
          { ref: 'upload', kind: 'card', title: 'Berry pancakes', place: place(5), content: { picture, text, link: 'https://example.org/' } },
          { ref: 'url', kind: 'card', title: 'Walnut pancakes', place: place(6.5), content: { url: address, text } },
          { ref: 'sign', kind: 'sign', title: 'Kitchen', place: place(2.4), content: { picture, text: 'Breakfast at eight' } },
          { ref: 'art', kind: 'painting', title: 'Breakfast', place: { ...place(4), surface: 'left' }, content: { pictures: [{ picture }] } },
        ] });
        for (const t of (await account.mcp('get_world')).things) if (t.ref) fixtures.set(t.ref, t.id);
        await page.waitForFunction(id => window.__wc.widgets().includes(id), fixtures.get('upload'));
        break;
      }
      case 'catalogue': {
        const picker = page.locator('.picker');
        assert.equal(await picker.locator('button').count(), 29);
        for (const word of ['chart','diary']) {
          await picker.locator('input').fill(word);
          await picker.getByText('No matching pieces.').waitFor();
        }
        await picker.locator('input').fill('');
        break;
      }
      case 'signbook': {
        const id = await page.evaluate(() => window.__wc.state().open);
        assert(account && id);
        fixtures.set('guest', id);
        const text = step.slice(9);
        const {seq} = await account.mcp('get_world');
        await page.getByLabel('Leave a message').fill(text);
        await page.getByRole('button',{name:'Add page'}).click();
        await page.locator('article.page').getByText(text,{exact:true}).waitFor();
        const {content} = await account.mcp('get_thing',{id});
        const entry = content.pages.at(-1);
        assert.deepEqual(entry, {id:entry.id,text});
        const {events} = await account.mcp('list_events',{after:seq});
        assert.deepEqual(events.map(e=>[e.actor,e.type,e.thing]),[['player','thing.content',id]]);
        break;
      }
      case 'migrate': {
        assert(account);
        const { openSqlite } = await import('../server/sqlite.mjs');
        const { seedCleanup } = await import('./retired-fixture.mjs');
        const path = dataDir+'/game.db';
        const db = await openSqlite(path);
        try {
          for (const t of await seedCleanup(db,account.world)) fixtures.set(t.ref,t.id);
        } finally { db.close(); }
        (await openSqlite(path)).close();
        const {things} = await account.mcp('get_world');
        const {retired} = await import('./retired-fixture.mjs');
        assert(!things.some(t=>retired.includes(t.kind)));
        for (const id of fixtures.values()) assert(things.some(t=>t.id===id));
        boardId = fixtures.get('board');
        await page.reload();
        await ready();
        break;
      }
      case 'view': {
        const id = account ? fixtures.get(value) : value;
        const distance = Number(amount);
        assert(id && Number.isFinite(distance) && distance > 0);
        await page.waitForFunction(([id,d]) => window.__wc.face(id,d), [id, distance]);
        break;
      }
      case 'see': {
        const id = account ? fixtures.get(value) : value;
        assert(id);
        await page.waitForFunction(([id,d]) => window.__wc.face(id,d) && window.__wc.state().target === id, [id, Number(amount ?? (id === fixtures.get('desk') ? .8 : 1.8))]);
        if (value === 'url' || value === 'upload' || value.endsWith('-life')) await waitPhoto(id);
        break;
      }
      case 'editcard': {
        const id = await page.evaluate(() => window.__wc.state().open);
        assert([fixtures.get('upload'), fixtures.get('url')].includes(id));
        const { content } = await account.mcp('get_thing', { id });
        await page.waitForFunction(() => document.querySelector('.words-photo')?.naturalWidth > 0);
        assert.equal(await page.evaluate(() => document.activeElement.tagName), 'DIALOG');
        await page.getByRole('button', { name: 'Edit', exact: true }).click();
        const text = 'Serve **warm**', link = 'https://example.org/recipe';
        await page.locator('.editor textarea').fill(text);
        await page.locator('.editor input[type=url]').fill(link);
        await page.getByRole('button', { name: 'Save', exact: true }).click();
        await page.getByText('Saved', {exact:true}).waitFor();
        await page.keyboard.press('Escape');
        await page.getByText('warm', { exact: true }).waitFor();
        assert.deepEqual((await account.mcp('get_thing', { id })).content, { ...content, text, link });
        break;
      }
      case 'sign': {
        // sign:repeat opens its words with its own title, sign:apart doesn't.
        assert(account && ['repeat','apart'].includes(value));
        const text=(value==='repeat'?'The kitchen\n':'')+'food and health\n\nA door for now.';
        const {id}=await account.mcp('create_thing',{kind:'sign',title:'The kitchen',place:{room:'study',surface:value==='repeat'?'right':'front'},content:{text}});
        await page.waitForFunction(id=>window.__wc.face(id,1.9),id);
        break;
      }
      case 'tasks': {
        assert(account);
        const items=['Pack a picnic','Find a trail','Lace up shoes','Fill the bottles','Sketch a map','Take a photo'].map((text,i)=>({text,id:String(i),done:i===1||i===2,detail:'Before the walk.'}));
        ({id:boardId}=await account.mcp('create_thing',{kind:'board',title:'Before the walk',place:{room:'study',surface:'left',x:4,y:1.5},content:{items}}));
        await page.waitForFunction(id=>window.__wc.face(id,1.9),boardId);
        break;
      }
      case 'tick': {
        assert((account && boardId) || mode === 'demo' || mode === 'gallery');
        const box=page.getByRole('checkbox').first();
        await box.click();
        await page.waitForFunction(()=>document.querySelector('.item input')?.checked);
        if (account) assert.equal((await account.mcp('get_thing',{id:boardId})).content.items[0].done,true);
        break;
      }
      case 'piece': {
        assert(account);
        const deck = value === 'flashcards';
        const cards = Array.from({ length: 20 }, (_, i) => ({ id: String(i), front: 'Question ' + (i + 1), back: 'Answer ' + (i + 1) }));
        const fixtures = {
          flashcards: { title: 'Revision', content: { cards } },
          timer: { title: 'Quiet time' },
        };
        assert(fixtures[value]);
        const data = deck && amount ? JSON.parse(readFileSync(0, 'utf8'))[Number(amount)] : fixtures[value];
        const { id, seq } = await account.mcp('create_thing', {
          kind: value,
          title: data.title,
          content: data.content,
          place: { room: 'study', surface: 'floor', x: 2 + Object.keys(fixtures).indexOf(value) * 1.5, y: 4 },
        });
        piece = { id, seq, content: data.content };
        await page.waitForFunction(([id, d]) => window.__wc.face(id, d) && window.__wc.state().target === id, [id, deck ? 1.35 : 0.86]);
        break;
      }
      case 'card-keys': {
        const deck = page.locator('.deck');
        const status = deck.locator('small').first();
        const count = piece.content.cards.length;
        await deck.locator('article p').first().click();
        await page.keyboard.press('Space');
        assert.equal(await status.innerText(), '1 of ' + count + ' · Back');
        await page.keyboard.press('ArrowRight');
        assert.equal(await status.innerText(), '2 of ' + count + ' · Front');
        await deck.locator('article').click();
        await page.keyboard.press('ArrowLeft');
        assert.equal(await status.innerText(), '1 of ' + count + ' · Front');
        await page.keyboard.press('Tab');
        assert(await deck.getByRole('button', {name:'Next'}).evaluate(el => el === document.activeElement));
        await page.keyboard.press('Space');
        assert.equal(await status.innerText(), '1 of ' + count + ' · Back');
        await page.keyboard.press('Space');
        assert.equal(await status.innerText(), '1 of ' + count + ' · Front');
        break;
      }
      case 'revise': {
        const cards = piece.content.cards;
        const deck = page.locator('.deck');
        for (let i = 0; i < cards.length; i++) {
          for (const side of ['Front', 'Back']) {
            assert.equal(await deck.locator('small').first().innerText(), i + 1 + ' of ' + cards.length + ' · ' + side);
            assert((await deck.locator('article').innerText()).trim().length);
            if (side === 'Front') await page.keyboard.press('Space');
          }
          if (i < cards.length - 1) await page.keyboard.press('ArrowRight');
        }
        console.log('Turned', cards.length, 'cards');
        break;
      }
      case 'set': {
        await page.getByRole('spinbutton').fill(value);
        await page.getByRole('button', { name: 'Set', exact: true }).click();
        await page.waitForFunction(() => !document.querySelector('input[type=number]')?.readOnly);
        break;
      }
      case 'verify': {
        const { id, seq } = piece;
        const { content } = await account.mcp('get_thing', { id });
        assert.equal(content[value], Number(amount));
        const { events } = await account.mcp('list_events', { after: seq });
        assert.deepEqual(
          events.map((e) => [e.type, e.actor]),
          [['thing.content', 'player']],
        );
        console.log(value, content[value], events);
        break;
      }
      case 'materials':
        await page.waitForFunction(() => window.__wc.state().showroom === 'ready', null, { timeout: 60000 });
        break;
      case 'approach':
      case 'walk':
      case 'turn': {
        const distance = cmd === 'approach' ? 0 : Number(amount);
        assert(cmd === 'approach' || (distance > 0 && Number.isFinite(distance)));
        const start = await page.evaluate(() => window.__wc.state().player);
        await page.keyboard.down(value);
        try {
          await page.waitForFunction(({ start, distance, cmd }) => {
            const { player: p, target } = window.__wc.state();
            if (cmd === 'approach') return !!target;
            return (cmd === 'turn' ? Math.abs(p.yaw - start.yaw) : Math.hypot(p.x - start.x, p.z - start.z)) >= distance;
          }, { start, distance, cmd }, { timeout: 8000 });
        } finally {
          await page.keyboard.up(value);
        }
        break;
      }
      case 'stand': {
        const pose = step.split(':').slice(1).map(Number);
        assert(pose.length === 4 && pose.every(Number.isFinite));
        await page.evaluate(p => window.__wc.stand(...p), pose);
        break;
      }
      case 'refuse':
        assert(account);
        refusing = true;
        await page.route('**/ops/create_thing', route => route.fulfill({ status: 409, json: { error: 'Place taken' } }), { times: 1 });
        break;
      case 'notice': {
        assert(account);
        const place = { room: 'study', surface: 'back', x: 4, y: 1.5 };
        const paragraph = 'Build a city together. Leave space for a garden and a quiet path to the lake. Put the blocks back on the shelves before you go.';
        const texts = {
          short: 'Welcome to play',
          room: '# The playroom\n*Make something together*\n\nBuild a **city** with a garden.\n- Share the blocks\n- Keep a path clear',
          long: Array(5).fill(paragraph).join('\n\n'),
        };
        const text = texts[value] ?? texts.room;
        const setup = !notice;
        if (!notice) ({ id: notice } = await account.mcp('create_thing', { kind: 'sign', place, content: { text } }));
        else await account.mcp('set_content', { id: notice, content: { text } });
        if (value === 'near') {
          await account.mcp('set_content', { id: notice, content: { text: texts.short } });
          await account.mcp('create_thing', { kind: 'clock', place: { ...place, x: 5.5 } });
          await account.mcp('set_content', { id: notice, content: { text } });
        }
        if (value === 'edge') await account.mcp('move_thing', { id: notice, place: { ...place, x: 0.8 } });
        assert(['short', 'room', 'long', 'near', 'edge'].includes(value));
        const width = 1.4;
        await page.waitForFunction(([id, text, width, x]) => {
          const face = window.__wc.writing(id);
          return face?.text === text && face.place.x === x && face.footprint[0] === width;
        }, [notice, text, width, value === 'edge' ? .8 : place.x], { timeout: 30000 }).catch(async error => {
          console.log(await page.evaluate(id => window.__wc.writing(id), notice), errors);
          throw error;
        });
        if (setup || value === 'edge') await page.evaluate(id => window.__wc.face(id, 3), notice);
        fixtures.set('notice', notice);
        console.log('Notice', value, width);
        break;
      }
      case 'foyer': {
        assert(account);
        for (const [kind,x] of [['door',1],['card',4]]) {
          const t = await account.mcp('create_thing', {kind, title: kind === 'door' ? 'Shortcut' : 'At home',
            place:{room:'hall',surface:'right',x,y:kind === 'door'?1.15:1.5},
            ...(kind === 'card' ? {content:{text:'A quiet day.'}} : {})});
          fixtures.set(kind,t.id);
        }
        break;
      }
      case 'finddoor': {
        const {things} = await account.mcp('get_world');
        const door = things.find(t => t.kind === 'door' && t.place.room === value);
        assert(door);
        fixtures.set('placed',door.id);
        await page.waitForFunction(id => window.__wc.face(id,2) && window.__wc.state().target === id,door.id);
        break;
      }
      case 'walkin': {
        const before = await page.evaluate(() => window.__wc.audio().effects.step);
        await page.keyboard.down('w');
        try {
          await page.waitForFunction(n => window.__wc.audio().effects.step > n && !window.__wc.state().crossing, before);
        } finally {
          await page.keyboard.up('w');
        }
        await page.waitForTimeout(600);
        assert.equal(await page.evaluate(() => window.__wc.audio().effects.step),before+1);
        break;
      }
      case 'through': {
        const before = await page.evaluate(() => window.__wc.audio().effects.step);
        if (value === 'click') await page.mouse.click(450,300);
        else await page.keyboard.press('e');
        await page.waitForFunction(before => window.__wc.audio().effects.step > before && !window.__wc.state().crossing, before);
        break;
      }
      case 'heights': {
        await account.mcp('update_room', { id: 'hall', height: 2.6 });
        for (const [name, height] of [['low', 2.6], ['tall', 8]]) {
          const { id } = await account.mcp('create_room', { name, height });
          fixtures.set(name, id);
          for (const [kind, x] of [['window', 2], ['bookshelf', 6]])
            await account.mcp('create_thing', { kind, place: { room: id, surface: 'back', x, y: 1.5 } });
        }
        await page.waitForFunction(id => window.__wc.rooms().includes(id), fixtures.get('tall'), { timeout: 60000 });
        break;
      }
      case 'hallwidth':
      case 'length': {
        const before = await page.evaluate(() => window.__wc.state().player);
        const selector = cmd === 'length' ? '#hall-length' : '#hall-width';
        await page.selectOption(selector, value);
        await page.waitForFunction(([s,v]) => document.querySelector(s)?.value === v && !document.querySelector(s).disabled, [selector,value]);
        const after = await page.evaluate(() => window.__wc.state().player);
        assert.equal(before.x, after.x);
        assert.equal(before.z, after.z);
        break;
      }
      case 'hallcheck': {
        const [,width,length,height] = step.split(':');
        assert.equal(await page.inputValue('#hall-width'),width);
        assert.equal(await page.inputValue('#hall-length'),length);
        assert.equal(await page.inputValue('#room-height'),height);
        const bounds = await page.evaluate(() => window.__wc.hall());
        assert.equal(bounds.z1 - bounds.z0, 2 * Number(width));
        assert(bounds.x1 - bounds.x0 >= 2 * Number(length));
        break;
      }
      case 'narrow': {
        await account.mcp('create_thing', {kind:'note', title:'Edge', place:{room:'hall',surface:'end',x:10,y:1.5}});
        refusing = true;
        await page.selectOption('#hall-width','4');
        await page.getByRole('alert').filter({hasText:'Move Edge'}).waitFor();
        assert.equal(await page.inputValue('#hall-width'),'6');
        break;
      }
      case 'resize':
      case 'wall': {
        // With a piece in hand resize holds plus or minus. Otherwise it sets the tall room's height.
        if (cmd === 'resize' && await page.evaluate(() => !!window.__wc.state().hand)) {
          const key = Number(value) > 0 ? 'Equal' : 'Minus';
          for (let i=0; i<Math.abs(Number(value)); i++) await page.keyboard.down(key);
          await page.keyboard.up(key);
          break;
        }
        const before = await page.evaluate(() => window.__wc.state().player);
        if (cmd === 'resize') await account.mcp('update_room', { id: fixtures.get('tall'), height: Number(value) });
        else await page.selectOption('#room-height', value);
        await page.waitForFunction(h => window.__wc.state().height === h, Number(value));
        const after = await page.evaluate(() => window.__wc.state().player);
        assert.equal(before.x, after.x);
        assert.equal(before.z, after.z);
        break;
      }
      case 'surfaces':
        console.log('Surface cache', await page.evaluate(() => window.__wc.surfaceMemory()));
        break;
      case 'oldroom': {
        assert(account);
        const { openSqlite } = await import('../server/sqlite.mjs');
        const path = dataDir + '/game.db';
        const db = await openSqlite(path);
        const before = await page.evaluate(() => window.__wc.roomStyle());
        try {
          await db.run("UPDATE rooms SET data=json_remove(data,'$.finishes') WHERE world=? AND id='hall'", [account.world]);
          await db.run("DELETE FROM _migrations WHERE name='0012_room_finishes.sql'");
        } finally { db.close(); }
        (await openSqlite(path)).close();
        const {things} = await account.mcp('get_world');
        const {retired} = await import('./retired-fixture.mjs');
        assert(!things.some(t=>retired.includes(t.kind)));
        for (const id of fixtures.values()) assert(things.some(t=>t.id===id));
        boardId = fixtures.get('board');
        await page.reload();
        await ready();
        assert.deepEqual(await page.evaluate(() => window.__wc.roomStyle()),before);
        const { rooms } = await account.mcp('get_world');
        assert.deepEqual(rooms.find(r => r.id === 'hall').finishes,{});
        break;
      }
      case 'pondbench':
        await page.evaluate(() => {
          const room = window.__wc.roomBounds().find(r => r.id === 'lilies');
          const south = room.side === 'south';
          window.__wc.stand(room.x + (south ? room.width - 4 : 4),
            room.z + (south ? 5.5 : room.depth - 5.5), (south ? Math.PI : 0) - Math.atan2(3, room.depth - 5.5), .12);
        });
        break;
      case 'dress': {
        const parts = {plate:'card', wall:'damask', floor:'herringbone', ceiling:'coffers', light:'bright',
          wallColour:'#567366', floorColour:'#af865c', ceilingColour:'#e6d9c8', trim:'#654631'};
        if (value === 'ui') {
          await page.getByText('Room finishes', {exact:true}).click();
          await page.selectOption('#preset','library');
          for (const [k,v] of Object.entries(parts)) {
            if (v.startsWith('#')) await page.getByLabel(k.replace('Colour',' colour'), {exact:true}).fill(v);
            else await page.selectOption('#finish-' + k,v);
          }
          await page.getByRole('button',{name:'Apply finishes'}).click();
        } else if (value === 'mcp') {
          await account.mcp('update_room',{id:'study', style:'modern', finishes:{plate:'board', wall:'ashlar', floor:'marble', ceiling:'laylight',
            wallColour:'#cecbba',floorColour:'#bda998',ceilingColour:'#ede5da',trim:'#957852'}});
        }
        await page.waitForFunction(w => window.__wc.roomStyle()?.wall === w, value === 'mcp' ? 'ashlar' : 'damask');
        if (value !== 'mcp') assert.deepEqual(await page.evaluate(p => Object.fromEntries(
          Object.keys(p).map(k => [k,window.__wc.roomStyle()[k]])),parts),parts);
        break;
      }
      case 'pitch':
      case 'high': {
        await page.evaluate(pitch => {
          const { x, z, yaw } = window.__wc.state().player;
          window.__wc.stand(x, z, yaw, pitch ?? Math.atan2(5.4, z - 10));
        }, value ? Number(value) : null);
        if (cmd === 'high') await page.waitForFunction(id => window.__wc.state().target === id, fixtures.get('high'));
        break;
      }
      case 'lower': {
        const id = fixtures.get('tall');
        const sign = (await account.mcp('get_world')).things.find(t => t.place.room === id && t.kind === 'sign');
        assert.equal(sign?.place.y, 7);
        fixtures.set('high', sign.id);
        await assert.rejects(account.mcp('update_room', { id, height: 4 }), e => e.message.includes(sign.id));
        break;
      }
      case 'upstairs': {
        assert(account);
        const { landing } = await account.mcp('create_room', { name: 'Loft', floor: 2, sound: 'bells' });
        await account.mcp('update_room', { id: landing.id, sound: 'harp', ...(value ? {height:Number(value)} : {}) });
        await page.waitForFunction(() => window.__wc.state().floors === 2, null, { timeout: 60000 });
        break;
      }
      case 'extend':
        assert(account);
        await account.mcp('create_room', { name: 'Extension', width: 7 });
        break;
      case 'places': {
        assert(account);
        const { things } = await account.mcp('get_world');
        await page.waitForFunction(ids => ids.every(id => window.__wc.widgets().includes(id)), things.map(t => t.id));
        if (value) {
          const placed = things.findLast(t => t.kind === value);
          assert(placed, value);
          fixtures.set('placed', placed.id);
        }
        console.log('Placed', JSON.stringify(things.map(t => [t.kind, t.place])));
        break;
      }
      case 'goto':
      case 'face':
        assert(await page.evaluate(([cmd, id]) => window.__wc[cmd](id), [cmd, value]), 'Unknown destination');
        break;
      case 'list':
        console.log(await page.evaluate(() => [window.__wc.rooms(), window.__wc.widgets()]));
        break;
      case 'describe': {
        const id = await page.evaluate(() => window.__wc.state().open);
        const text = 'Saved **description**.';
        await page.getByLabel(/Description/).first().fill(text);
        await page.getByRole('button',{name:'Save',exact:true}).click();
        await page.getByText('Saved',{exact:true}).waitFor();
        assert.equal((await account.mcp('get_thing',{id})).content.pictures[0].text,text);
        break;
      }
      case 'studies': {
        const things = [];
        const large = value === 'large';
        for (const [ref,width,height,x] of [['print',large ? 6000 : 4000,3000,3],['plain',360,270,5]]) {
          const png = await page.evaluate(([w,h]) => {
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#224961';
            ctx.fillRect(0,0,w,h);
            ctx.fillStyle = '#ffc968';
            for (let i=0; i<w; i+=2) ctx.fillRect(i,0,1,h);
            ctx.font = 'bold 42px sans-serif';
            for (let y=100; y<h; y+=200)
              for (let x=40; x<w; x+=400) ctx.fillText(x+', '+y,x,y);
            return canvas.toDataURL().split(',')[1];
          },[width,height]);
          let body = Buffer.from(png,'base64');
          const headers = {'Content-Type':'image/png'};
          if (large && ref === 'print') {
            // Pad the generated print to the exact boundary without changing its pixels.
            const reservation = await page.request.post(origin+'/api/worlds/'+account.world+'/ops/start_upload',{data:{}});
            assert.equal(reservation.status(),200);
            const player = await reservation.json();
            assert.equal(player.max_bytes,25_000_000);
            body = Buffer.concat([body],player.max_bytes);
            const over = await page.request.put(player.url,{headers,data:Buffer.concat([body,Buffer.alloc(1)])});
            assert.equal(over.status(),413);
            assert.match(await over.text(),/25,000,000 bytes/);
            const put = await page.request.put(player.url,{headers,data:body});
            assert.equal(put.status(),201);
            assert.deepEqual(await put.json(),{picture:player.picture,width,height});
            assert(body.equals(await (await page.request.get(player.url)).body()));
          }
          const {url,picture,max_bytes} = await account.mcp('start_upload');
          assert.equal(max_bytes,25_000_000);
          const response = await fetch(url,{method:'PUT',headers,body});
          assert.equal(response.status,201);
          assert.deepEqual(await response.json(),{picture,width,height});
          if (large) assert(body.equals(await (await page.request.get(url)).body()));
          const title = ref === 'print' ? 'Between the lines' : 'Small study';
          const text = ref === 'print' ? 'From a distance, two colours blend into one. Look closely at the surface and the grey separates into **gold and blue**.\n\nEvery vertical line is exactly one pixel wide. The numbers mark distances from the left and top edges of the print.\n\nOpen the picture and click near a corner. Follow a stripe down the page, then click again to see the whole.' : undefined;
          things.push({ref,kind:'painting',title,place:{room:'study',surface:'back',x,y:1.5},content:{pictures:[{picture,caption:title,text}]}});
        }
        await account.mcp('upsert_things',{things});
        for (const t of (await account.mcp('get_world')).things) if (t.ref) fixtures.set(t.ref,t.id);
        await page.waitForFunction(id => window.__wc.widgets().includes(id),fixtures.get('print'),{timeout:60000});
        break;
      }
      case 'detail': {
        const img = page.locator('.photo-view img');
        await img.evaluate(el => el.decode());
        const box = await img.boundingBox();
        await page.mouse.click(Math.max(16,box.x)+50,Math.max(16,box.y)+50);
        break;
      }
      case 'pan':
        await page.mouse.wheel(250,300);
        break;
      case 'width':
        await page.setViewportSize({width: Number(value), height: 600});
        break;
      case 'album': {
        assert(account);
        const pictures = [];
        for (const key of ['The_F1', 'Wat160', 'Oly1']) {
          const {url, picture} = await account.mcp('start_upload');
          assert.equal(new URL(url).origin, origin);
          const upload = await fetch(url, {method:'PUT', headers:{'Content-Type':'image/jpeg'},
            body:readFileSync('public/museum/' + key + '.jpg')});
          assert.equal(upload.status, 201);
          pictures.push({picture, caption:museumArt[key].title,
            text:pictures.length < 2 ? '*' + museumArt[key].artist + '* · ' + museumArt[key].date : undefined});
        }
        const {id} = await account.mcp('create_thing', {kind:'gallery', title:'Album',
          place:{room:'study', surface:'back', x:3, y:1.5}, content:{pictures}});
        fixtures.set('album',id);
        await page.waitForFunction(id => window.__wc.widgets().includes(id), id);
        break;
      }
      case 'maximize':
        await page.locator('dialog .maximize').click();
        await page.locator('.photo-view img').evaluate(img => img.decode());
        break;
      case 'keys':
        assert.deepEqual(await page.locator('.hint kbd').allTextContents(), value ? value.split(',') : []);
        break;
      case 'shot':
        if (await page.locator('.photo-view').count()) {
          await page.locator('.photo-view img').evaluate(img => img.decode());
          await page.waitForSelector('.photo-view:not(.moving)');
        }
        mkdirSync('shots', { recursive: true });
        dir ??= mkdtempSync('shots/play-');
        console.log(await saveFrame());
        break;
      case 'door':
        await page.evaluate(id => {
          const wc = window.__wc;
          if (id === 'yard') {
            const { cx, cz } = wc.yard().door;
            wc.stand(cx * 2 + 3, cz * 2 + 1, Math.PI / 2, 0);
          } else {
            if (!wc.goto(id)) throw Error('Unknown doorway');
            const { x, z, yaw } = wc.state().player;
            wc.stand(x, z + Math.cos(yaw) * 4, yaw, 0);
          }
        }, fixtures.get(value) ?? value);
        break;
      case 'resolved': {
        const audio = await page.evaluate(() => window.__wc.audio());
        assert.equal(audio.current, value);
        assert.equal(audio.tracks.filter(t => t.id === value).length, 1);
        assert.equal(loops.get('/sounds/' + soundFile(value) + '.mp3'), 1);
        if (await page.locator('#room-sound').count()) assert.equal(await page.inputValue('#room-sound'), value);
        break;
      }
      case 'prefetch':
        console.log([...loops]);
        assert(loops.size > 0 && loops.size <= 3);
        break;
      case 'music':
        assert(account);
        await account.mcp('update_room', { id: value, sound: amount });
        break;
      case 'bad-music':
        assert(account);
        await assert.rejects(account.mcp('update_room', { id: 'study', sound: value }), error => {
          console.log(error.message);
          return /keys .*harp .*none/.test(error.message);
        });
        break;
      case 'choose-music': {
        const before = account && await account.mcp('get_world');
        await page.locator('#room-sound').selectOption(value);
        await page.waitForFunction(id => window.__wc.audio()?.current === id, value);
        if (account) {
          const { events } = await account.mcp('list_events', { after: before.seq });
          assert.deepEqual(events.map(e => [e.actor, e.type, e.fields]), [['player', 'room.updated', ['sound']]]);
          const { rooms } = await account.mcp('get_world');
          assert.equal(rooms.find(r => r.id === events[0].room).sound, value);
          console.log(events);
        }
        break;
      }
      case 'mp3': {
        assert(account);
        const { sound, url } = await account.mcp('start_upload', { type: 'sound' });
        const body = readFileSync('public/sounds/yard.mp3').subarray(0, 96000);
        const result = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'audio/mpeg' }, body });
        assert.equal(result.status, 201);
        await account.mcp('update_room', { id: 'study', sound, volume: 0.7 });
        uploaded = sound;
        break;
      }
      case 'listen': {
        const id = value === 'upload' ? uploaded : value;
        assert(id);
        await page.waitForFunction(id => {
          const audio = window.__wc.audio();
          return audio?.state === 'running' && audio.current === id &&
            audio.tracks.some(t => t.id === id && t.level > 0.01) &&
            audio.tracks.every(t => t.id === id || t.gain < 0.001);
        }, id);
        const start = await page.evaluate(id => window.__wc.audio().tracks.find(t => t.id === id).started, id);
        if (amount === 'resume') assert.equal(start, starts.get(id));
        starts.set(id, start);
        break;
      }
      case 'volume':
        await page.getByRole('slider').fill(value);
        break;
      case 'master':
        await page.waitForFunction(v => Math.abs(window.__wc.audio()?.master - v) < 0.001, Number(value));
        break;
      case 'painting': {
        assert(account);
        const png = await page.evaluate(() => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#164972';
          ctx.fillRect(0, 0, 300, 150);
          ctx.fillStyle = '#ffd778';
          ctx.beginPath();
          ctx.arc(150, 75, 50, 0, 2 * Math.PI);
          ctx.fill();
          return canvas.toDataURL().split(',')[1];
        });
        const { url, picture } = await account.mcp('start_upload');
        const result = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'image/png' }, body: Buffer.from(png, 'base64') });
        assert.equal(result.status, 201);
        const loaded = page.waitForResponse(r => r.url() === url && r.ok());
        const { id } = await account.mcp('create_thing', { kind: 'painting', place: { room: 'study' }, content: { pictures: [{ picture }] } });
        await page.waitForFunction(id => window.__wc.face(id), id);
        await loaded;
        await page.waitForTimeout(600);
        break;
      }
      case 'inspect': {
        const id = await page.evaluate(() => window.__wc.state().open);
        assert(account && id);
        console.log('stored',JSON.stringify(await account.mcp('get_thing',{id})));
        break;
      }
      case 'events':
        assert(account, 'Use saved for events');
        console.log((await account.mcp('list_events')).events.slice(-5));
        break;
      case 'fill':
        await page.locator('.piece-edit').getByRole('textbox',{name:value,exact:true}).fill(step.slice(value.length+6));
        break;
      case 'pair':
        await page.locator('.piece-edit select').selectOption({label:step.slice(5)});
        break;
      case 'edit':
      case 'arrange':
        if (!await page.locator('.piece-edit').count()) await page.locator('.edit-toggle').click();
        break;
      case 'leave':
        await page.keyboard.press('Escape');
        await page.getByText('Enter world', { exact: true }).first().waitFor();
        break;
      case 'resume':
        assert(account, 'Use saved for resume');
        await page.locator('a[href="?world=' + account.world + '"]').first().evaluate(link => {
          link.href += '&pixels=retro&steady';
          link.click();
        });
        await ready();
        break;
      case 'reload':
        await page.reload();
        await ready();
        break;
      case 'click':
        await page.getByRole('button', { name: step.slice(6), exact: true }).click();
        break;
      case 'type':
        await page.keyboard.insertText(step.slice(5));
        break;
      default:
        await page.keyboard.press(step);
    }
    return observe(step);
  }
  async function saveFrame() {
    const path = dir + '/' + ++count + '.png';
    await page.screenshot({ path, timeout: 60000 });
    return path;
  }

  await observe('start');
  if (!steps.length) {
    assert((await act('q')).locked);
    await act('walk:w:0.6');
    await act('turn:ArrowRight:0.3');
    await act('shot');
    const map = await act('m');
    assert(map.mapOpen && !map.locked);
    await act('shot');
    const back = await act('m');
    assert(!back.mapOpen && back.locked);
  } else if (steps[0] === '-') {
    const input = createInterface({ input: process.stdin });
    for await (const line of input) {
      if (line === 'quit') break;
      if (line.trim()) await act(line.trim());
    }
  } else {
    for (const step of steps) await act(step);
  }
});
