// npm run check:content : consistency between src/data/*.json, MDX lessons and public/ assets. Exit 1 on errors.
import fs from 'node:fs';
import path from 'node:path';
import { SiteSchema, GlossarySchema, ImagesSchema } from '../src/data/schema.mjs';
import { loadFromDisk, validatePackages, validateActivities, validateBaseline, validateActions, validateNextSteps } from '../src/data/load.mjs';
import { headingsOf, mdxFile } from './_md.mjs';

const root = process.cwd();
const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, 'src/data', f), 'utf8'));
const errors = [], warns = [];
const err = (m) => errors.push(m), warn = (m) => warns.push(m);
const exists = (rel) => fs.existsSync(path.join(root, rel));

// 1. schemas
let courses, glossary, ui, packages, activities, indicators, baseline, actions, nextSteps;
let lessonFiles;
try { ({ courses, packages, activities, indicators, baseline, actions, nextSteps, ui, lessonFiles } = loadFromDisk(root)); SiteSchema.parse(rd('site.json')); glossary = GlossarySchema.parse(rd('glossary.json')); ImagesSchema.parse(rd('images.json')); }
catch (e) { console.error('JSON schema error:\n' + e.message); process.exit(1); }

// 2. ui.json / home.json: both languages live in one record, so a missing language is already a schema error (src/data/load.mjs)

// 2b. Tabler icon names used in JSON must exist
const iconDir = path.join(root, 'node_modules/@tabler/icons/icons/outline');
const iconExists = (n) => fs.existsSync(path.join(iconDir, `${n}.svg`));
const siteJson = rd('site.json'), homeJson = rd('home.json'); // icon lists are language-independent
const used = [...courses.paths.flatMap((p) => [p.icon, ...p.topics.map((t) => t.icon)]), ...siteJson.nav.map((n) => n.icon), ...siteJson.social.map((x) => x.icon), ...homeJson.stepIcons, ...homeJson.toolIcons].filter(Boolean);
const customIcons = new Set(['rubika', 'bale', 'eitaa']); // drawn in src/components/BrandIcon.astro
if (fs.existsSync(iconDir)) for (const n of new Set(used)) if (!iconExists(n) && !customIcons.has(n)) err(`unknown Tabler icon "${n}" (see tabler.io/icons)`);
// 2c. legal drafts
for (const lang of ['fa', 'en']) for (const slug of ['privacy', 'terms', 'disclaimer']) {
	const f = `src/content/docs/${lang}/legal/${slug}.mdx`;
	if (!exists(f)) err(`missing legal page ${f}`); else if (fs.readFileSync(path.join(root, f), 'utf8').includes('[[DRAFT]]')) warn(`${f}: still marked [[DRAFT]] (legal review pending)`);
}

// 2d. S9: every <Ask> needs a parseable id (lesson completion = read + all Ask answered, see src/lib/course.ts)
for (const lang of ['fa', 'en']) {
	const dir = path.join(root, 'src/content/docs', lang, 'learn');
	if (!fs.existsSync(dir)) continue;
	for (const f of fs.readdirSync(dir, { recursive: true }).filter((x) => String(x).endsWith('.mdx'))) {
		const src = fs.readFileSync(path.join(dir, String(f)), 'utf8');
		const all = (src.match(/<Ask\b/g) || []).length, withId = [...src.matchAll(/<Ask\b[^>]*?\bid=["']([^"']+)["']/g)].length;
		if (all !== withId) err(`${lang}/learn/${f}: ${all - withId} <Ask> without a parseable id="..." (progress tracking needs it)`);
	}
}

// 3. lessons: data files vs MDX
const slugs = new Set(); const ids = new Map(); let liveCount = 0;
const kinds = (fs.readFileSync(path.join(root, 'src/lib/calc.ts'), 'utf8').match(/export type Kind = ([^;]+);/)?.[1].match(/'(\w+)'/g) || []).map((s) => s.slice(1, -1));
for (const p of courses.paths) {
	for (const t of p.topics) {
		const key = `${p.id}/${t.slug}`;
		if (slugs.has(key)) err(`duplicate topic ${key}`); slugs.add(key);
		const fa = `src/content/docs/fa/learn/${p.id}/${t.slug}.mdx`, en = `src/content/docs/en/learn/${p.id}/${t.slug}.mdx`;
		const liveFa = exists(fa), liveEn = exists(en);
		if (liveFa !== liveEn) err(`${key}: ${liveFa ? 'en' : 'fa'} twin is missing`);
		if (!liveFa) continue;
		liveCount++;
		if (!t.concepts.length || t.concepts.length < 3) err(`${key}: concepts[] needs >= 3 entries in src/data/lessons/${p.id}/${t.slug}.json`);
		if (!t.minutes) err(`${key}: minutes missing`);
		if (!t.cta) err(`${key}: cta missing (StudioCTA text)`);
		if (!t.desc) err(`${key}: desc missing (card description)`);
		if (!t.tags?.fa.length) warn(`${key}: tags empty`);
		for (const lang of ['fa', 'en']) {
			if (!exists(`public/worksheets/${p.id}/${t.slug}-${lang}.html`)) err(`${key}: worksheet public/worksheets/${p.id}/${t.slug}-${lang}.html missing`);
			const wsSrc = fs.readFileSync(path.join(root, `public/worksheets/${p.id}/${t.slug}-${lang}.html`), 'utf8');
			if (!/data-fc-ws=/.test(wsSrc)) warn(`${key} (${lang}): worksheet has no data-fc-ws / fc-sdk.js tracking (docs/ai/MEASUREMENT.md)`);
			const src = fs.readFileSync(path.join(root, lang === 'fa' ? fa : en), 'utf8');
			if (/TODO/.test(src)) warn(`${key} (${lang}): still has TODO markers`);
			for (const m of src.matchAll(/<(?:Ask|Think|Mission|Cards)\b[^>]*?\bid="([^"]+)"/g)) {
				const k = `${lang}:${m[1]}`; if (ids.has(k) && ids.get(k) !== key) err(`duplicate component id "${m[1]}" in ${key} and ${ids.get(k)}`); ids.set(k, key);
			}
			for (const m of src.matchAll(/<Term id="([^"]+)"/g)) if (!glossary.some((g) => g.id === m[1])) err(`${key} (${lang}): unknown <Term id="${m[1]}">`);
			for (const m of src.matchAll(/<Calc kind="(\w+)"/g)) if (!kinds.includes(m[1])) err(`${key} (${lang}): unknown <Calc kind="${m[1]}">`);
			if (/^(path|access|engineLink|concepts):/m.test(src.split('---')[1] || '')) warn(`${key} (${lang}): frontmatter has fields that now live in src/data/lessons/${p.id}/${t.slug}.json`);
		}
		if (t.cover && !exists(`public/images/lessons/${p.id}/${t.slug}-cover.txt`) && !['webp','png','jpg','jpeg','avif','svg'].some((e) => exists(`public/images/lessons/${p.id}/${t.slug}-cover.${e}`))) err(`${key}: cover spec missing (run npm run sync)`);
	}
}

// 4. orphans: MDX lessons not registered, public files not mirrored
for (const lang of ['fa', 'en']) {
	const base = path.join(root, `src/content/docs/${lang}/learn`);
	if (!fs.existsSync(base)) continue;
	for (const pid of fs.readdirSync(base)) for (const f of fs.readdirSync(path.join(base, pid))) {
		if (!f.endsWith('.mdx')) continue;
		const slug = f.slice(0, -4);
		if (!slugs.has(`${pid}/${slug}`)) err(`orphan lesson ${lang}/learn/${pid}/${slug}.mdx has no data file src/data/lessons/${pid}/${slug}.json (npm run new:lesson creates it)`);
	}
}
const wsBase = path.join(root, 'public/worksheets');
for (const e of fs.existsSync(wsBase) ? fs.readdirSync(wsBase, { withFileTypes: true }) : []) {
	if (e.isFile()) { err(`public/worksheets/${e.name}: move into public/worksheets/<path>/`); continue; }
	for (const f of fs.readdirSync(path.join(wsBase, e.name))) {
		const m = f.match(/^(.+)-(fa|en)\.html$/);
		if (!m) { warn(`public/worksheets/${e.name}/${f}: name should be <slug>-<fa|en>.html`); continue; }
		if (!slugs.has(`${e.name}/${m[1]}`)) warn(`public/worksheets/${e.name}/${f}: no matching lesson data file (src/data/lessons/${e.name}/${m[1]}.json)`);
	}
}

// 5. U1 packages: package <-> lesson <-> part anchor <-> activity references
{
	const r = validatePackages(courses, packages, {
		anchorsOf: (lang, pid, slug) => headingsOf(mdxFile(root, lang, pid, slug))?.map((h) => h.anchor) ?? null,
		hasManifest: (id) => activities.some((a) => a.id === id),
		worksheetExists: (pid, slug, lang) => exists(`public/worksheets/${pid}/${slug}-${lang}.html`),
	});
	// lessons without an MDX yet (coming soon) have no anchors to check: skip "no MDX" for packages that are coming-soon
	for (const e of r.errors) if (!/no (fa|en) MDX/.test(e) || !packages.some((p) => e.includes(`${p.path}/${p.id}`) && p.status === 'coming-soon')) err(e);
	r.warns.forEach(warn);
}

// 6. U3 activity manifests: manifest <-> package <-> real HTML (docs/ai/MEASUREMENT.md "Activity contract v1")
{
	const r = validateActivities(packages, activities, { readText: (rel) => (exists('public' + rel) ? fs.readFileSync(path.join(root, 'public' + rel), 'utf8') : null) });
	r.errors.forEach(err); r.warns.forEach(warn);
}

// 7. U5 baseline <-> indicator registry
{ const r = validateBaseline(baseline, indicators, activities, packages); r.errors.forEach(err); r.warns.forEach(warn); }
{ const r = validateActions(actions, activities, indicators); r.errors.forEach(err); r.warns.forEach(warn); } // U6
{ const r = validateNextSteps(nextSteps, indicators, activities); r.errors.forEach(err); r.warns.forEach(warn); } // U7

// 8. W1 worksheet standard (docs/product/WORKSHEET_STANDARD.md "W1 final rules"): habit chain, fa/en parity, no CDN, no guilt wording.
// Pages that carry data-fc-std="w1" on <body> are checked strictly (errors); older pages only get warnings until they are migrated.
{
	const NO_HABIT = {}; // activityId: 'written reason' (pure calculator with no habit)
	const BANNED = [/\bstreak\b/i, /\byou failed\b/i, /\blazy\b/i, /شکست خوردی/, /تنبل/, /بی‌انضباط/, /کوتاهی کردی/, /زنجیره‌ی روزها/];
	const activePkg = new Map(packages.filter((p) => p.status !== 'coming-soon').flatMap((p) => p.activities.map((a) => [a, p])));
	for (const a of activities) {
		if (a.kind !== 'worksheet' || a.status !== 'live' || !activePkg.has(a.id)) continue;
		const tpls = actions.templates.filter((t) => t.activity === a.id).map((t) => t.id);
		const htmls = {}; for (const l of ['fa', 'en']) { const f = a.entry?.[l]; htmls[l] = f && exists('public' + f) ? fs.readFileSync(path.join(root, 'public' + f), 'utf8') : null; }
		const strict = ['fa', 'en'].every((l) => htmls[l] && /<body\b[^>]*data-fc-std="w1"/.test(htmls[l]));
		const flag = (m) => (strict ? err(m) : warn(m + ' (legacy page, not marked data-fc-std="w1")'));
		if (!tpls.length && !NO_HABIT[a.id]) flag(`W1 ${a.id}: worksheet has no habit template in actions.json (chain: worksheet -> 1-2 habits)`);
		if (tpls.length > 2) err(`W1 ${a.id}: ${tpls.length} habit templates (max 2)`);
		for (const l of ['fa', 'en']) {
			const html = htmls[l]; if (!html) continue;
			const body = (html.match(/<body\b[^>]*>/i) || [''])[0];
			const listed = ((body.match(/data-fc-action="([^"]*)"/) || [])[1] || '').split(',').map((x) => x.trim()).filter(Boolean);
			if (tpls.length && (listed.length !== tpls.length || !tpls.every((t) => listed.includes(t)))) flag(`W1 ${a.id} (${l}): <body data-fc-action> must list exactly its habit templates [${tpls.join(',')}], found [${listed.join(',')}]`);
			if (/<(script|link)\b[^>]*(src|href)=["']https?:\/\//i.test(html)) err(`W1 ${a.id} (${l}): external http(s) script/link (no CDN)`);
			for (const re of BANNED) if (re.test(html)) err(`W1 ${a.id} (${l}): banned wording ${re}`);
			if ((html.match(/FC\.session\.complete\s*\(/g) || []).length > 1) err(`W1 ${a.id} (${l}): more than one FC.session.complete( call`);
		}
		if (htmls.fa && htmls.en) { const n = (h) => (h.match(/FC\.step\s*\(/g) || []).length; if (n(htmls.fa) !== n(htmls.en)) flag(`W1 ${a.id}: fa/en have a different number of FC.step( calls (${n(htmls.fa)} vs ${n(htmls.en)})`); if (strict && !n(htmls.fa)) err(`W1 ${a.id}: wizard page never calls FC.step(`); }
	}
	for (const t of actions.templates) for (const k of ['title', 'hint', 'question', 'tiny']) for (const l of ['fa', 'en']) if (!t[k]?.[l]) err(`W1 actions ${t.id}: ${k}.${l} missing`);
}

console.log(`check:content: ${courses.paths.length} paths, ${slugs.size} topics, ${liveCount} live lessons, ${glossary.length} glossary terms, ${packages.length} packages, ${activities.length} activity manifests`);
warns.forEach((w) => console.log('  warn:', w));
errors.forEach((e) => console.log('  ERROR:', e));
console.log(errors.length ? `\n${errors.length} error(s)` : '\nOK');
process.exit(errors.length ? 1 : 0);
