// Only use with a disposable local database. Replay the migration on old rows.

export async function seedRetired(db, world) {
  const signs = ['poster','chalkboard'].map((kind,i)=>({
    kind, title:i ? 'Question' : 'Reading', flag:!!i,
    place:{room:'study', surface:'back', x:2+i*4, y:1.5, size:1, turn:0},
    content:{text:i ? 'What comes next?' : 'A walk in the woods'},
  }));
  const desk = {
    kind:'journal', title:'Field notes', flag:false,
    place:{room:'study',surface:'floor',x:4,y:4,size:1,turn:0},
    content:{lines:[
      {id:'z',at:'2026-12-30',who:'Ada',text:'Morning light'},
      {id:'a',at:'2026-12-31T17:42:10.512Z',who:'player',text:'Snow at dusk'},
    ]},
  };
  const rows = [...signs,desk].map(t=>({...t,id:t.kind,ref:t.kind}));
  for (const {content,...t} of rows)
    await db.run('INSERT INTO things VALUES (?,?,?,?)',[world,t.id,JSON.stringify(t),JSON.stringify(content)]);
  await db.run("DELETE FROM _migrations WHERE name IN ('0010_retire_kinds.sql','0011_diary_days.sql')");
  return rows;
}

export const retired = 'timeline chart scoreboard gauge progress jar mailbox answerphone choice quiz month calendar upcoming tray checklist diary documents'.split(' ');
export async function seedCleanup(db, world) {
  const rows = [...retired,'sign','board','book'].map((kind,i)=>({
    kind, id:kind, ref:kind, title:kind, flag:true,
    place:{room:'study',surface:kind==='sign'?'back':kind==='board'?'right':'floor',x:4,y:i>=17 && kind!=='book'?1.5:4,size:1,turn:0},
    content:kind==='book'?{pages:[{id:'p',date:'2026-03-01',title:'Dusk',text:'Evening light'}]}
      :kind==='board'?{items:[{id:'a',text:'Visit',done:false}]}:kind==='sign'?{text:'Welcome'}:null,
  }));
  for (const {content,...t} of rows)
    await db.run('INSERT INTO things VALUES (?,?,?,?)',[world,t.id,JSON.stringify(t),JSON.stringify(content)]);
  await db.run("DELETE FROM _migrations WHERE name='0013_retire_widgets.sql'");
  return rows.slice(-3);
}
