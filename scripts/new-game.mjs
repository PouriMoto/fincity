// npm run new:game -- <path> <lesson-slug> --package=<pkg> --fa="..." --en="..." --measures=a_b[,c_d]
// G1: creates the activity manifest (via new:activity) and public/games/<path>/<slug>/index.html from templates/game/index.html, then marks the activity live.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const args = process.argv.slice(2), flag = (n) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const [pid, slug] = args.filter((a) => !a.startsWith('--')); const die = (m) => { console.error(m); process.exit(1); };
const fa = flag('fa'), en = flag('en'), pkg = flag('package'), measures = flag('measures');
if (!pid || !slug || !fa || !en || !pkg || !measures) die('usage: npm run new:game -- <path> <lesson-slug> --package=<pkg> --fa="..." --en="..." --measures=a_b[,c_d]');
const out = path.join('public/games', pid, slug, 'index.html'); if (fs.existsSync(out)) die(`exists, not overwritten: ${out}`);
const r = spawnSync('node', ['scripts/new-activity.mjs', pid, slug, 'game', `--package=${pkg}`, `--fa=${fa}`, `--en=${en}`, `--measures=${measures}`], { stdio: 'inherit' });
if (r.status) process.exit(r.status);
const id = `${pid}.${slug}.game`, mf = path.join('src/data/activities', pid, `${slug}.game.json`), m = JSON.parse(fs.readFileSync(mf, 'utf8'));
Object.assign(m, { status: 'live', entry: { fa: `/games/${pid}/${slug}/index.html`, en: `/games/${pid}/${slug}/index.html` } }); delete m.bands;
fs.writeFileSync(mf, JSON.stringify(m, null, 1) + '\n');
const html = fs.readFileSync('templates/game/index.html', 'utf8').replaceAll('{{ID}}', id).replaceAll('{{REF}}', `${pid}/${slug}`).replaceAll('{{TITLE_FA}}', fa).replaceAll('{{TITLE_EN}}', en).replaceAll('{{MEASURE}}', measures.split(',')[0]);
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, html);
console.log(`created ${out}. Next: edit the JSON block (#fc-game) only, then npm run check:games && npm run verify`);
