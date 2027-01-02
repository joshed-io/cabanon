import { readFileSync, writeFileSync } from 'node:fs';
import { parse, fix } from './parse.mjs';
import { geometry } from './plan.mjs';
const [cmd, ...args] = process.argv.slice(2);
const [file, out] = args.filter((a) => a !== '--fix');
try {
  const source = readFileSync(file, 'utf8');
  const m = parse(source);
  if (Array.isArray(m)) throw Error(m.join('\n'));
  for (const warning of geometry(m.rooms).warnings) console.warn(warning);
  if (cmd === 'check') {
    if (args.includes('--fix')) {
      const fixed = fix(source);
      if (fixed !== source) writeFileSync(file, fixed);
    }
    console.log(m.name, m.rooms.length, 'rooms', m.things.length, 'pieces');
  } else if (cmd === 'plan') console.log(geometry(m.rooms).print);
  else if (['walk', 'build'].includes(cmd))
    await (await import('./serve.mjs')).run(file, out, cmd === 'walk');
  else throw Error('Use check [--fix], plan, walk or build with a file');
} catch (e) {
  console.log(e.message);
  process.exitCode = 1;
}
