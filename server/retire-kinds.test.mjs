import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { openSqlite } from './sqlite.mjs';
import { seedRetired } from '../scripts/retired-fixture.mjs';

it('migrates words and ordered feed lines in every world without moving pieces', async () => {
  const dir = mkdtempSync('.check-');
  const path = dir+'/game.db';
  let db = await openSqlite(path);
  try {
    await db.run("INSERT INTO users (id,email,password,created_at) VALUES ('u','local@example.invalid','unused',0)");
    for (const world of ['one','two'])
      await db.run("INSERT INTO worlds (id,owner,name,settings) VALUES (?,'u',?,'{}')",[world,world]);
    const [poster,board,desk] = await seedRetired(db,'one');
    await seedRetired(db,'two');
    await db.run("UPDATE things SET data=json_set(data,'$.look','neon') WHERE world='two' AND id='poster'");
    await db.run("UPDATE things SET content=NULL WHERE world='two' AND id='journal'");
    db.close();
    db = await openSqlite(path);
    for (const world of ['one','two']) {
      const rows = await db.all('SELECT data,content FROM things WHERE world=? ORDER BY id',[world]);
      expect(rows.map(r=>({...JSON.parse(r.data),content:JSON.parse(r.content)}))).toEqual([
        {...board,kind:'sign',look:'chalk'},
        {...desk,kind:'diary',content:world==='two' ? null : {pages:[
          {id:'z',date:'2026-12-30',text:'Ada: Morning light'},
          {id:'a',date:'2026-12-31',text:'Snow at dusk'},
        ]}},
        {...poster,kind:'sign',look:world==='two' ? 'neon' : 'banner'},
      ]);
    }
  } finally {
    db.close();
    rmSync(dir,{recursive:true,force:true});
  }
});
