// npm run new:activity -- <path> <lesson-slug> <worksheet|simulation|game> --package=<pkg> --fa="عنوان" --en="Title" [--measures=a_b,c_d] [--html]
// Creates src/data/activities/<path>/<slug>.<type>.json and lists the activity in the package's activities[] (the only edit to an existing file).
// With --html (worksheet only): also writes public/worksheets/<path>/<slug>-{fa,en}.html from scripts/templates (data-fc fields, one band field) and makes the activity live.
// Never overwrites. Renderer code is never touched. Next: npm run check:content
import fs from 'node:fs';
import path from 'node:path';
import { Activity } from '../src/data/schema.mjs';
import { loadFromDisk } from '../src/data/load.mjs';

const root = process.cwd();
const args = process.argv.slice(2);
const flag = (n) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const [pid, slug, type] = args.filter((a) => !a.startsWith('--'));
const die = (m) => { console.error(m); process.exit(1); };
if (!pid || !slug || !type) die('usage: npm run new:activity -- <path> <lesson-slug> <worksheet|simulation|game> --package=<pkg> --fa="..." --en="..." [--measures=a_b,..] [--html]');
if (!/^[a-z0-9-]+$/.test(slug)) die('slug must be lowercase letters, digits and dashes');
if (!['worksheet', 'simulation', 'game'].includes(type)) die('type must be worksheet, simulation or game');
const fa = flag('fa'), en = flag('en'), pkgId = flag('package');
if (!fa || !en || !pkgId) die('--package, --fa and --en are required');
const html = args.includes('--html');
if (html && type !== 'worksheet') die('--html only supports type worksheet (games/simulations: write the page, then set status live + entry by hand)');
const { courses, packages } = loadFromDisk(root);
if (!courses.paths.some((p) => p.id === pid)) die(`unknown path "${pid}"`);
const pkgFile = path.join(root, 'src/data/packages', pid, `${pkgId}.json`);
if (!fs.existsSync(pkgFile)) die(`unknown package "${pkgId}" in path ${pid} (create it first: npm run new:package)`);
const pkgData = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
if (!pkgData.lessons.includes(slug)) die(`slug "${slug}" must be one of the lessons of package ${pkgId}: ${pkgData.lessons.join(', ')} (activity id = <path>.<lesson slug>.<kind>)`);
const id = `${pid}.${slug}.${type}`;
const file = path.join(root, 'src/data/activities', pid, `${slug}.${type}.json`);
if (fs.existsSync(file)) die(`exists, not overwritten: ${path.relative(root, file)}`);
const measures = (flag('measures') || '').split(',').filter(Boolean);
const man = { version: 1, type, status: html ? 'live' : 'planned', title: { fa, en }, measures, completion: type === 'game' ? 'game_end' : 'all_required_fields', bands: html ? ['level'] : [], storage: 'bands_only' };
const outs = [];
if (html) {
	man.entry = { fa: `/worksheets/${pid}/${slug}-fa.html`, en: `/worksheets/${pid}/${slug}-en.html` };
	for (const lang of ['fa', 'en']) {
		const out = path.join(root, 'public', man.entry[lang]);
		if (fs.existsSync(out)) die(`exists, not overwritten: ${path.relative(root, out)}`);
		const t = fs.readFileSync(path.join(root, `scripts/templates/worksheet.${lang}.html`), 'utf8').replaceAll('{{TITLE}}', man.title[lang]).replaceAll('{{REF}}', `${pid}/${slug}-${lang}`)
			.replace(/<body data-fc-ws=/, `<body data-fc-activity="${id}" data-fc-version="1" data-fc-type="worksheet" data-fc-ws=`);
		outs.push([out, t]);
	}
}
Activity.parse(man);
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(man, null, 1) + '\n');
for (const [o, t] of outs) { fs.mkdirSync(path.dirname(o), { recursive: true }); fs.writeFileSync(o, t); }
const pkg = pkgData;
if (!pkg.activities.includes(id)) { pkg.activities.push(id); fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 1) + '\n'); }
console.log(`created ${path.relative(root, file)}${outs.length ? ` + ${outs.length} html` : ''}; listed in ${path.relative(root, pkgFile)}. Next: npm run check:content`);
