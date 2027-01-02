import { museum } from '../src/world/museum.ts';
import { libraryWorld } from '../src/world/samples.ts';
import { convert } from '../kernel/write.mjs';
import { parse } from '../kernel/parse.mjs';
import { writeFileSync } from 'node:fs';
const library = libraryWorld();
library.things = library.things.filter((t) => t.id === t.kind);
library.things.find((t) => t.kind === 'door').content.to = 'landing';
for (const [name, m] of Object.entries({ museum: museum(), library })) {
  const doc = convert(m);
  const parsed = parse(doc);
  if (Array.isArray(parsed)) {
    console.log(parsed);
    process.exitCode = 1;
    continue;
  }
  writeFileSync(new URL('../kernel/worlds/' + name + '.html', import.meta.url), doc);
}
