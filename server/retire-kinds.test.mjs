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
    const pages = [
      {id:'1',date:'2026-03-01',text:'player: keep this literal prefix'},
      {id:'2',date:'2026-03-01T22:00:00Z',title:'Dusk',text:'Ada: Evening'},
      {id:'3',date:'today',text:'player: hello'},
      {id:'4',date:'2026-03-01T23:59:59Z',text:'player: player: one prefix stays'},
      {id:'5',text:'No date'},
    ];
    for (const kind of ['diary','book'])
      await db.run('INSERT INTO things VALUES (?,?,?,?)',['two',kind,JSON.stringify({kind}),JSON.stringify({pages})]);
    db.close();
    db = await openSqlite(path);
    const read = async id => JSON.parse((await db.first("SELECT content FROM things WHERE world='two' AND id=?",[id])).content);
    expect(await read('book')).toEqual({pages});
    expect(await read('diary')).toEqual({pages:[
      pages[0], {...pages[1],date:'2026-03-01'}, pages[2],
      {...pages[3],date:'2026-03-01',text:'player: one prefix stays'}, pages[4],
    ]});
    for (const world of ['one','two']) {
      const rows = await db.all("SELECT data,content FROM things WHERE world=? AND id NOT IN ('diary','book') ORDER BY id",[world]);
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
