// npm run new:lesson -- <path> <slug> [--fa="عنوان"] [--en="Title"] [--access=member] [--icon=brain] [--minutes=25]
// Creates fa+en MDX skeletons (benchmark-ready structure), worksheet stubs, ONE lesson data file (src/data/lessons/<path>/<slug>.json) and image specs. Never overwrites.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { Lesson } from '../src/data/schema.mjs';
import { loadFromDisk } from '../src/data/load.mjs';

const root = process.cwd();
const args = process.argv.slice(2);
const flag = (n) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const [pid, slug] = args.filter((a) => !a.startsWith('--'));
if (!pid || !slug) { console.error('usage: npm run new:lesson -- <path> <slug> [--fa="..."] [--en="..."] [--access=member] [--icon=name] [--minutes=25]'); process.exit(1); }
if (!/^[a-z0-9-]+$/.test(slug)) { console.error('slug must be lowercase letters, digits and dashes'); process.exit(1); }

const { courses, lessonFiles } = loadFromDisk(root);
const P = courses.paths.find((p) => p.id === pid);
if (!P) { console.error(`unknown path "${pid}". Paths: ${courses.paths.map((p) => p.id).join(', ')}. (Add a new path in src/data/courses.json first.)`); process.exit(1); }

// ---- 1. lesson data file: src/data/lessons/<path>/<slug>.json (the ONLY data file a lesson needs)
const dataFile = path.join(root, 'src/data/lessons', pid, `${slug}.json`);
const fa = flag('fa'), en = flag('en');
let row;
if (fs.existsSync(dataFile)) { row = P.topics.find((t) => t.slug === slug); console.log(`data file exists: ${path.relative(root, dataFile)} (kept; only MDX/worksheets are created)`); }
else {
	const last = fs.readdirSync(path.join(root, 'src/data/lessons', pid), { withFileTypes: true }).length ? Math.max(0, ...Object.entries(lessonFiles).filter(([k]) => k.includes(`lessons/${pid}/`)).map(([, v]) => v.order)) : 0;
	row = {
		order: last + 10, title: { fa: fa || `TODO ${slug}`, en: en || `TODO ${slug}` }, icon: flag('icon') || 'book',
		desc: { fa: 'TODO توضیح کوتاه کارت', en: 'TODO short card description' },
		access: flag('access') || 'public', minutes: Number(flag('minutes')) || 25, hasExercise: true, engineLink: slug, concepts: [],
		tags: { fa: [], en: [] },
		cta: { fa: 'TODO تمرین در استودیو', en: 'TODO practice in the Studio' },
		cover: { alt: { fa: 'TODO متن جایگزین تصویر', en: 'TODO cover alt text' }, desc: 'TODO توضیح صحنه‌ی تصویر کاور (پهن و کشیده).', prompt: 'wide flat vector illustration, TODO describe the scene, navy teal amber palette, no text, 16:7 banner' },
	};
	Lesson.parse(row);
	fs.mkdirSync(path.dirname(dataFile), { recursive: true });
	fs.writeFileSync(dataFile, JSON.stringify(row, null, 1) + '\n');
	row = { ...row, slug };
}

// ---- 2. MDX skeletons
const prefix = (slug.split('-').map((w) => w[0]).join('') + slug.slice(1, 3)).slice(0, 3);
const made = [];
for (const lang of ['fa', 'en']) {
	const out = path.join(root, `src/content/docs/${lang}/learn/${pid}/${slug}.mdx`);
	if (fs.existsSync(out)) { console.log(`skip (exists): ${path.relative(root, out)}`); continue; }
	const tpl = fs.readFileSync(path.join(root, `scripts/templates/lesson.${lang}.mdx`), 'utf8');
	fs.mkdirSync(path.dirname(out), { recursive: true });
	fs.writeFileSync(out, tpl.replaceAll('{{P}}', prefix).replaceAll('{{TITLE}}', JSON.stringify(row.title[lang])));
	made.push(path.relative(root, out));
}

// ---- 3. worksheet stubs
const ws = (lang) => fs.readFileSync(path.join(root, `scripts/templates/worksheet.${lang}.html`), 'utf8').replaceAll('{{TITLE}}', row.title[lang]).replaceAll('{{REF}}', `${pid}/${slug}-${lang}`);
for (const lang of ['fa', 'en']) {
	const f = path.join(root, `public/worksheets/${pid}/${slug}-${lang}.html`);
	if (!fs.existsSync(f)) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, ws(lang)); made.push(path.relative(root, f)); }
}

// ---- 4. generated files (paths pages, image specs)
execFileSync('node', ['scripts/sync-content.mjs'], { stdio: 'inherit' });
console.log('\ncreated:\n' + made.map((m) => '  ' + m).join('\n'));
console.log(`\nnext: fill the TODOs, concepts[] / tags / desc / cta / cover in src/data/lessons/${pid}/${slug}.json, then:\n  npm run check:lessons -- ${slug}\n  npm run check:content`);
