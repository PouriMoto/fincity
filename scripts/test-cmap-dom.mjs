// D1: runs the real CompetencyMap client script in jsdom against the built profile page (bundled by esbuild from the .astro script).
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { build } from 'esbuild';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const src = fs.readFileSync('src/components/fc/CompetencyMap.astro', 'utf8');
const code = src.split('<script>')[1].split('</script>')[0].replace(/'\.\.\/\.\.\/lib\//g, "'./src/lib/").replace(/\.js'/g, "'");
fs.mkdirSync('.tmp', { recursive: true }); fs.writeFileSync('.tmp/cmap-entry.ts', code.replace(/'\.\/src\/lib\//g, "'../src/lib/"));
const out = await build({ entryPoints: ['.tmp/cmap-entry.ts'], bundle: true, write: false, format: 'iife', platform: 'browser', define: { 'import.meta.env.PUBLIC_FC_API': '""' } });
const html = fs.readFileSync('dist/fa/profile/index.html', 'utf8');
const dom = new JSDOM(html, { url: 'http://localhost/fa/profile/', runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window; const ask = (id, v) => w.localStorage.setItem('fc:ask:' + id, String(v));
['bh-quiz1', 'bh-quiz2', 'bh-quiz3'].forEach((id) => ask(id, 0)); // all correct
w.eval(out.outputFiles[0].text);
const root = w.document.querySelector('.fc-cmap');
ok(root.querySelectorAll('.dom').length === 9, '9 domain cards rendered');
ok(root.querySelector('svg.radar') !== null, 'radar rendered');
ok(root.textContent.includes('اولین عکس'), 'first visit message');
const bh = [...root.querySelectorAll('.dom')][0];
ok(bh.querySelector('.pip.l4') !== null, 'behavior domain: knowledge pip at level 4 after 3 correct answers');
ok(root.querySelector('.dom svg') !== null, 'domain icons survive render');
ok(JSON.parse(w.localStorage.getItem('fc:cmap')).length === 1, 'visit snapshot stored');
fs.rmSync('.tmp', { recursive: true, force: true });
process.exit(bad ? 1 : 0);
