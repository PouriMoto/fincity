// npm run new:package -- <path> <package> --fa="عنوان" --en="Title" [--lessons=a,b] [--order=50] [--status=coming-soon] [--from-mdx] [--activities=p.slug.worksheet,..] [--indicators=a_b,..]
// Creates ONE file: src/data/packages/<path>/<package>.json. --from-mdx builds parts[] from the h2 headings of the lessons' fa+en MDX (closing sections excluded). Never overwrites.
import fs from 'node:fs';
import path from 'node:path';
import { Package } from '../src/data/schema.mjs';
import { loadFromDisk } from '../src/data/load.mjs';
import { headingsOf, mdxFile, enSlug, TAIL } from './_md.mjs';

const root = process.cwd();
const args = process.argv.slice(2);
const flag = (n) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const [pid, id] = args.filter((a) => !a.startsWith('--'));
const die = (m) => { console.error(m); process.exit(1); };
if (!pid || !id) die('usage: npm run new:package -- <path> <package> --fa="..." --en="..." [--lessons=a,b] [--order=N] [--status=coming-soon] [--from-mdx] [--activities=..] [--indicators=..]');
if (!/^[a-z0-9-]+$/.test(id)) die('package id must be lowercase letters, digits and dashes');
const { courses, packages } = loadFromDisk(root);
const P = courses.paths.find((p) => p.id === pid);
if (!P) die(`unknown path "${pid}". Paths: ${courses.paths.map((p) => p.id).join(', ')}`);
const file = path.join(root, 'src/data/packages', pid, `${id}.json`);
if (fs.existsSync(file)) die(`exists, not overwritten: ${path.relative(root, file)}`);
const fa = flag('fa'), en = flag('en');
if (!fa || !en) die('--fa and --en titles are required');
const lessons = (flag('lessons') || id).split(',').filter(Boolean);
const slugs = new Set(P.topics.map((t) => t.slug));
for (const s of lessons) if (!slugs.has(s)) die(`lesson "${s}" does not exist in path ${pid}`);
const order = Number(flag('order')) || Math.max(0, ...packages.filter((p) => p.path === pid).map((p) => p.order)) + 10;

const parts = [];
if (args.includes('--from-mdx')) for (const lesson of lessons) {
	const hf = headingsOf(mdxFile(root, 'fa', pid, lesson))?.filter((h) => !TAIL.has(h.text));
	const he = headingsOf(mdxFile(root, 'en', pid, lesson))?.filter((h) => !TAIL.has(h.text));
	if (!hf || !he) die(`missing MDX for ${pid}/${lesson} (fa or en)`);
	if (hf.length !== he.length) die(`${pid}/${lesson}: fa has ${hf.length} sections, en has ${he.length}; align the headings first`);
	hf.forEach((h, i) => {
		let pidn = enSlug(he[i].text) || `part-${i + 1}`;
		while (parts.some((p) => p.id === pidn)) pidn += '-2';
		parts.push({ id: pidn, lesson, title: { fa: h.text, en: he[i].text }, anchor: { fa: h.anchor, en: he[i].anchor } });
	});
}
const list = (k) => (flag(k) ? flag(k).split(',').filter(Boolean) : []);
const pkg = { order, title: { fa, en }, status: flag('status') || 'active', lessons, parts, activities: list('activities'), indicators: list('indicators') };
Package.parse(pkg);
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(pkg, null, 1) + '\n');
console.log(`created ${path.relative(root, file)} (${parts.length} parts). Next: npm run check:content`);
