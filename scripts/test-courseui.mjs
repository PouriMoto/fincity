// npm run test:courseui : runs the real lib/courseui.ts hydrate() on the built path page (needs `npm run build` first and jsdom: npm i --no-save jsdom).
import fs from 'node:fs';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
const out = await build({ entryPoints: ['src/lib/courseui.ts'], bundle: true, write: false, format: 'esm', platform: 'browser', define: { 'import.meta.env': '{}' } });
const html = fs.readFileSync('dist/fa/paths/resilience/index.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://x.test/fa/paths/resilience/' });
const { window } = dom;
const set = (k, v) => window.localStorage.setItem('fc:' + k, JSON.stringify(v));
// behavior fully read -> done is impossible without asks, so mark read and answer every ask of it
const root0 = window.document.querySelector('[data-fc-course]');
const items = JSON.parse(root0.dataset.items);
const first = items[0];
set('lesson:' + first.href, true); first.asks.forEach((a) => set('ask:' + a, 1)); set('last', first.href);
Object.assign(globalThis, { window, addEventListener: window.addEventListener.bind(window), removeEventListener: window.removeEventListener.bind(window), location: window.location, sessionStorage: window.sessionStorage, document: window.document, localStorage: window.localStorage, requestAnimationFrame: (f) => setTimeout(f, 0), cancelAnimationFrame: clearTimeout });
const file = '/tmp/_courseui.bundle.mjs'; fs.writeFileSync(file, out.outputFiles[0].text);
const CU = await import(file);
CU.hydrate(root0);
let fails = 0; const ok = (n, c) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fails++; };
const pks = [...window.document.querySelectorAll('[data-pkg]')];
const cnt = pks.map((p) => p.querySelector('[data-pk-cnt]').textContent);
ok('7 package blocks', pks.length === 7);
ok('first package counter shows 1 done', /^۱ /.test(cnt[0]) || /^1 /.test(cnt[0]));
ok('other packages show 0 done', cnt.slice(1).every((c) => /^(۰|0) /.test(c)));
ok('--pk set on finished package', pks[0].style.getPropertyValue('--pk') === '1');
const open = pks.filter((p) => p.open);
ok('exactly one package open after hydrate', open.length === 1);
ok('open package = the one with the continue lesson (2nd package)', open[0] === pks[1]);
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
