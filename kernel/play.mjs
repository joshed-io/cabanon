// Run the repository's sample routes against an already running walk.
// Replace only its disposable server fixture, leaving the commands unchanged.
import { registerHooks } from 'node:module';
registerHooks({
  load(url, ctx, next) {
    if (!url.endsWith('/scripts/local-game.mjs')) return next(url, ctx);
    return {
      shortCircuit: true,
      format: 'module',
      source: `
 export function starter(){throw Error('Use a sample route')}
 export async function localGame(run){
 const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
 const browser=await chromium.launch({args:['--disable-gpu-compositing','--disable-gpu-vsync']})
 try{await run(browser,'http://127.0.0.1:'+(process.env.PORT??4173))}finally{await browser.close()}
 }`,
    };
  },
});
if (['tour', 'stress-plan'].includes(process.argv[2])) await import('./plan-walk.mjs');
else await import('../scripts/play.mjs');
