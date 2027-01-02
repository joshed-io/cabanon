// 39 bays opening directly onto a 120 m hall. No generated level in git.
console.log(`<!doctype html><meta charset="utf-8"><title>Arcade</title>
<w-world><h1>Arcade</h1><w-floor n="1">
<w-room id="hall" kind="hall" at="0,0" turn="1" width="14" depth="120" height="6"><h2>Arcade</h2></w-room>`);
for (let i = 0; i < 39; i++) {
  const south = i % 2;
  console.log(`<w-room id="bay${i}" at="${6 * Math.floor(i / 2)},${south ? 14 : -8}" width="4" depth="8" turn="${south * 2}" look="salon">
 <h2>Bay ${i + 1}</h2><w-piece id="label${i}" kind="sign" wall="back"><p>Bay ${i + 1}</p></w-piece>
 </w-room>`);
}
console.log('</w-floor></w-world>');
