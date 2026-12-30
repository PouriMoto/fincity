// S9b: assembles the data the site uses from small files. Pure functions + a disk loader (for node scripts / astro.config).
// courses = courses.json (paths only) + lessons/<path>/<slug>.json (one file per lesson, `order` sorts them)
// ui      = ui.json   { group: { key: { fa, en } } }  -> { fa: {key}, en: {key} }
// home    = home.json { ..., copy: { key: { fa, en } } } -> { ..., fa: {key}, en: {key} }
import fs from 'node:fs';
import path from 'node:path';
import { CoursesMetaSchema, Package, Activity, Indicator, Baseline, ActionCatalog, NextSteps, Lesson, CoursesSchema, UiGroupedSchema, UiSchema, HomeRawSchema, HomeSchema } from './schema.mjs';

export function assembleCourses(metaRaw, lessonFiles) {
	const meta = CoursesMetaSchema.parse(metaRaw);
	const byPath = new Map(meta.paths.map((p) => [p.id, []]));
	for (const [file, raw] of Object.entries(lessonFiles)) {
		const m = file.replace(/\\/g, '/').match(/lessons\/([^/]+)\/([^/]+)\.json$/);
		if (!m) throw new Error(`lesson data in the wrong place: ${file} (expected src/data/lessons/<path>/<slug>.json)`);
		const [, pid, slug] = m;
		if (!/^[a-z0-9-]+$/.test(slug)) throw new Error(`${file}: file name must be a slug (lowercase letters, digits, dashes)`);
		if (!byPath.has(pid)) throw new Error(`${file}: unknown path "${pid}" (paths are listed in src/data/courses.json)`);
		const r = Lesson.safeParse(raw);
		if (!r.success) throw new Error(`${file}: ${r.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ')}`);
		byPath.get(pid).push({ ...r.data, slug });
	}
	const paths = meta.paths.map((p) => {
		const list = byPath.get(p.id).sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
		for (let i = 1; i < list.length; i++) if (list[i].order === list[i - 1].order) throw new Error(`${p.id}: "${list[i - 1].slug}" and "${list[i].slug}" have the same order ${list[i].order}`);
		return { ...p, topics: list.map(({ order, ...t }) => t) };
	});
	return CoursesSchema.parse({ paths });
}

// U1: packages. files = { 'packages/<path>/<package>.json': raw }. Returns [{ id, path, ...package }] sorted by path order, then `order`.
export function assemblePackages(courses, files) {
	const out = [];
	for (const [file, raw] of Object.entries(files)) {
		const m = file.replace(/\\/g, '/').match(/packages\/([^/]+)\/([^/]+)\.json$/);
		if (!m) throw new Error(`package data in the wrong place: ${file} (expected src/data/packages/<path>/<package>.json)`);
		const [, pid, id] = m;
		if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`${file}: file name must be a slug`);
		const P = courses.paths.find((p) => p.id === pid);
		if (!P) throw new Error(`${file}: unknown path "${pid}"`);
		const r = Package.safeParse(raw);
		if (!r.success) throw new Error(`${file}: ${r.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ')}`);
		out.push({ ...r.data, id, path: pid });
	}
	const pathOrder = new Map(courses.paths.map((p, i) => [p.id, i]));
	out.sort((a, b) => pathOrder.get(a.path) - pathOrder.get(b.path) || a.order - b.order || a.id.localeCompare(b.id));
	for (let i = 1; i < out.length; i++) if (out[i].path === out[i - 1].path && out[i].order === out[i - 1].order) throw new Error(`${out[i].path}: packages "${out[i - 1].id}" and "${out[i].id}" have the same order ${out[i].order}`);
	return out;
}

// Cross-reference checks. anchorsOf(lang, path, slug) -> string[] of heading slugs (null = MDX missing). worksheetExists(path, slug, lang) -> bool.
export function validatePackages(courses, packages, { anchorsOf, worksheetExists, hasManifest }) {
	const errors = [], warns = [];
	const owner = new Map();
	for (const pk of packages) {
		const tag = `package ${pk.path}/${pk.id}`;
		const P = courses.paths.find((p) => p.id === pk.path);
		const slugs = new Set(P.topics.map((t) => t.slug));
		for (const s of pk.lessons) {
			if (!slugs.has(s)) errors.push(`${tag}: lesson "${s}" does not exist in path ${pk.path}`);
			const key = `${pk.path}/${s}`;
			if (owner.has(key)) errors.push(`${tag}: lesson "${s}" is already in package "${owner.get(key)}" (a lesson belongs to one package)`);
			else owner.set(key, pk.id);
		}
		const ids = new Set();
		for (const part of pk.parts) {
			if (ids.has(part.id)) errors.push(`${tag}: duplicate part id "${part.id}"`); ids.add(part.id);
			if (!pk.lessons.includes(part.lesson)) { errors.push(`${tag}: part "${part.id}" points to lesson "${part.lesson}" which is not in the package`); continue; }
			for (const lang of ['fa', 'en']) {
				const a = anchorsOf(lang, pk.path, part.lesson);
				if (a === null) errors.push(`${tag}: part "${part.id}": no ${lang} MDX for lesson "${part.lesson}"`);
				else if (!a.includes(part.anchor[lang])) errors.push(`${tag}: part "${part.id}": anchor "${part.anchor[lang]}" is not a heading of ${lang}/${part.lesson}`);
			}
		}
		if (pk.status === 'active' && !pk.parts.length) warns.push(`${tag}: active package without parts`);
		for (const a of pk.activities) {
			const [ap, as, kind] = a.split('.');
			if (!slugs.has(as) || ap !== pk.path) errors.push(`${tag}: activity "${a}" must be <${pk.path}>.<lesson slug>.<kind>`);
			else if (!pk.lessons.includes(as)) errors.push(`${tag}: activity "${a}" belongs to lesson "${as}" which is not in this package`);
			else if (kind === 'worksheet') for (const lang of ['fa', 'en']) { if (!worksheetExists(ap, as, lang)) errors.push(`${tag}: activity "${a}": worksheet file missing (${lang})`); }
			else if (!(hasManifest && hasManifest(a))) warns.push(`${tag}: activity "${a}" is not built yet (no manifest)`);
		}
	}
	for (const P of courses.paths) for (const t of P.topics) if (!owner.has(`${P.id}/${t.slug}`)) {
		const m = `lesson ${P.id}/${t.slug} is in no package`;
		(P.id === 'resilience' ? errors : warns).push(m);
	}
	return { errors, warns };
}

// U3: activities. files = { 'activities/<path>/<slug>.<kind>.json': raw }. Returns [{ id, path, slug, kind, ...manifest }] sorted by id.
export function assembleActivities(courses, files) {
	const out = [];
	for (const [file, raw] of Object.entries(files)) {
		const m = file.replace(/\\/g, '/').match(/activities\/([^/]+)\/([a-z0-9-]+)\.(worksheet|simulation|game)\.json$/);
		if (!m) throw new Error(`activity manifest in the wrong place: ${file} (expected src/data/activities/<path>/<slug>.<worksheet|simulation|game>.json)`);
		const [, pid, slug, kind] = m;
		if (!courses.paths.some((p) => p.id === pid)) throw new Error(`${file}: unknown path "${pid}"`);
		const r = Activity.safeParse(raw);
		if (!r.success) throw new Error(`${file}: ${r.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ')}`);
		if (r.data.type !== kind) throw new Error(`${file}: "type" is "${r.data.type}" but the file name says "${kind}"`);
		const id = `${pid}.${slug}.${kind}`;
		if (id.length > 40) throw new Error(`${file}: activity id "${id}" is ${id.length} chars (max 40: it travels in tracking events)`);
		out.push({ ...r.data, id, path: pid, slug, kind });
	}
	return out.sort((a, b) => a.id.localeCompare(b.id));
}

// Activity checks, integrated into check:content. readText(rel) -> string|null (file under public/), packages come from U1.
// Rules: every manifest belongs to a package activity list; every package activity of a built manifest is consistent; live worksheets must carry
// data-fc-activity/data-fc-version/data-fc-ws in <body> and declare real banded fields; package activities WITHOUT a manifest are only warnings (U4 wires the rest).
export function validateActivities(packages, activities, { readText }) {
	const errors = [], warns = [];
	const listed = new Map();
	for (const pk of packages) for (const a of pk.activities) listed.set(a, pk);
	const byId = new Map(activities.map((a) => [a.id, a]));
	for (const a of activities) {
		const tag = `activity ${a.id}`;
		const pk = listed.get(a.id);
		if (!pk) { errors.push(`${tag}: not listed in the activities[] of any package (add it to src/data/packages/${a.path}/<package>.json)`); continue; }
		for (const ind of a.measures) if (!pk.indicators.includes(ind)) errors.push(`${tag}: measure "${ind}" is not an indicator of package ${pk.id}`);
		if (a.status === 'planned') { if (a.entry) errors.push(`${tag}: planned activity must not have "entry"`); continue; }
		if (!a.entry) { errors.push(`${tag}: live activity needs "entry" (fa + en)`); continue; }
		if (a.kind !== 'worksheet') { for (const l of ['fa', 'en']) if (readText(a.entry[l]) === null) errors.push(`${tag}: entry file missing (${l}): ${a.entry[l]}`); continue; }
		for (const l of ['fa', 'en']) {
			const html = readText(a.entry[l]);
			if (html === null) { errors.push(`${tag}: entry file missing (${l}): ${a.entry[l]}`); continue; }
			if ((html.match(/<body\b/gi) || []).length !== 1 || /\{\{[A-Z]+\}\}/.test(html)) errors.push(`${tag}: ${a.entry[l]} has a duplicate <body> or an unreplaced {{PLACEHOLDER}} (the SDK would read the wrong data-fc-ws)`);
			const body = (html.match(/<body\b[^>]*>/i) || [''])[0];
			const attr = (n) => (body.match(new RegExp(`\\b${n}="([^"]*)"`)) || [])[1];
			if (attr('data-fc-activity') !== a.id) errors.push(`${tag}: ${a.entry[l]} <body> needs data-fc-activity="${a.id}"`);
			if (attr('data-fc-version') !== String(a.version)) errors.push(`${tag}: ${a.entry[l]} <body> data-fc-version must be "${a.version}" (manifest version)`);
			if (!attr('data-fc-ws')) errors.push(`${tag}: ${a.entry[l]} <body> needs data-fc-ws (legacy ref)`);
			if (a.mode === 'api') { if (!/FC\.session\.complete\s*\(/.test(html)) errors.push(`${tag}: ${a.entry[l]} is mode "api" but never calls FC.session.complete(...)`); if (a.completion === 'all_required_fields') errors.push(`${tag}: mode "api" needs completion "user_submitted"`); continue; }
			for (const f of a.bands) if (!new RegExp(`data-fc="${f}"[^>]*data-fc-band=|data-fc-band=[^>]*data-fc="${f}"`).test(html)) errors.push(`${tag}: ${a.entry[l]}: declared band field "${f}" has no data-fc + data-fc-band input`);
			if (a.completion === 'all_required_fields' && !/data-fc=/.test(html)) errors.push(`${tag}: ${a.entry[l]} has no data-fc fields`);
		}
	}
	for (const [id] of listed) if (!byId.has(id)) warns.push(`activity "${id}" has no manifest yet (src/data/activities/...; the 8 worksheets are wired in U4)`);
	return { errors, warns };
}

// U6: action catalog vs activities + indicator registry. Each template must belong to a LIVE activity and use a registry indicator.
export function validateActions(cat, activities, indicators) {
	const errors = [], ids = new Set(), live = new Map(activities.filter((a) => a.status === 'live').map((a) => [a.id, a])), reg = new Set(indicators.map((i) => i.id));
	for (const t of cat.templates) {
		if (ids.has(t.id)) errors.push(`actions: duplicate template id "${t.id}"`); ids.add(t.id);
		if (!live.has(t.activity)) errors.push(`actions ${t.id}: activity "${t.activity}" is not a live activity`);
		if (!reg.has(t.indicator)) errors.push(`actions ${t.id}: indicator "${t.indicator}" is not in src/data/indicators.json`);
	}
	for (const k of ['title', 'intro', 'add', 'create', 'done', 'partial', 'not_yet', 'skipped', 'weekly', 'biweekly', 'monthly', 'calendar', 'saveAcct']) if (!cat.copy[k]) errors.push(`actions.copy.${k} missing`);
	return { errors, warns: [] };
}

// U5: baseline definition vs indicator registry. Items must point at registry indicators whose method is self_report and whose scale matches the answer scale.
export function validateBaseline(baseline, indicators, activities = [], packages = []) {
	const errors = [], warns = [], reg = new Map(indicators.map((i) => [i.id, i]));
	const vals = baseline.scale.map((x) => x.v);
	if (vals.some((v, i) => i && v !== vals[i - 1] + 1)) errors.push('baseline: scale values must be consecutive');
	const seen = new Set();
	for (const it of baseline.items) {
		if (seen.has(it.indicator)) errors.push(`baseline: indicator "${it.indicator}" is measured by two items (one item per indicator)`); seen.add(it.indicator);
		const ind = reg.get(it.indicator);
		if (!ind) { errors.push(`baseline item ${it.id}: indicator "${it.indicator}" is not in src/data/indicators.json`); continue; }
		if (ind.method !== 'self_report') errors.push(`baseline item ${it.id}: indicator "${it.indicator}" must have method self_report`);
		if (ind.scale.min !== vals[0] || ind.scale.max !== vals[vals.length - 1]) errors.push(`baseline item ${it.id}: scale of "${it.indicator}" (${ind.scale.min}-${ind.scale.max}) differs from the baseline answer scale`);
	}
	for (const k of ['title', 'intro', 'start', 'save', 'again', 'noScore', 'consent']) if (!baseline.copy[k]) errors.push(`baseline.copy.${k} missing`);
	for (const g of [...baseline.goals, ...baseline.incomePatterns]) if (!/^[a-z_]{1,30}$/.test(g.id)) errors.push(`baseline option id "${g.id}" is not backend-safe`);
	const known = new Set(packages.flatMap((p) => p.indicators));
	for (const i of indicators) if (!known.has(i.id)) warns.push(`indicator "${i.id}" is in the registry but in no package indicators[]`);
	for (const a of activities) for (const m of a.measures) if (!reg.has(m)) warns.push(`activity ${a.id}: measure "${m}" has no registry entry yet (needed before it can appear in the profile)`);
	return { errors, warns };
}

// U7: next-step rules vs registry/activities. Hrefs are internal only; exactly one fallback and it is last.
export function validateNextSteps(ns, indicators, activities) {
	const errors = [], ids = new Set(), reg = new Set(indicators.map((i) => i.id)), live = new Set(activities.filter((a) => a.status === 'live').map((a) => a.id));
	ns.rules.forEach((r, i) => {
		if (ids.has(r.id)) errors.push(`nextsteps: duplicate rule id "${r.id}"`); ids.add(r.id);
		const w = r.when;
		if (w.type === 'indicator_low') { if (!reg.has(w.indicator)) errors.push(`nextsteps ${r.id}: indicator "${w.indicator}" is not in src/data/indicators.json`); if (!Number.isInteger(w.max)) errors.push(`nextsteps ${r.id}: indicator_low needs integer max`); }
		if (w.type === 'activity_not_done' && !live.has(w.activity)) errors.push(`nextsteps ${r.id}: activity "${w.activity}" is not a live activity`);
		if (w.type === 'fallback' && i !== ns.rules.length - 1) errors.push(`nextsteps ${r.id}: fallback must be the last rule`);
		for (const lang of ['fa', 'en']) if (!/^\/(fa|en|worksheets|games)\//.test(r.href[lang])) errors.push(`nextsteps ${r.id}: href.${lang} must be an internal path`);
	});
	if (ns.rules[ns.rules.length - 1].when.type !== 'fallback') errors.push('nextsteps: the last rule must be the fallback');
	for (const k of ['title', 'intro', 'nextTitle', 'thenNowTitle', 'timelineTitle', 'reviewTitle', 'reviewDue', 'noScore', 'up', 'down', 'same', 'limited']) if (!ns.copy[k]) errors.push(`nextsteps.copy.${k} missing`);
	return { errors, warns: [] };
}

export function flattenUi(groupedRaw) {
	const g = UiGroupedSchema.parse(groupedRaw);
	const out = { fa: {}, en: {} };
	for (const [group, keys] of Object.entries(g)) for (const [k, v] of Object.entries(keys)) {
		if (k in out.fa) throw new Error(`ui.json: key "${k}" is defined twice (also in another group; found again in "${group}")`);
		out.fa[k] = v.fa; out.en[k] = v.en;
	}
	return UiSchema.parse(out);
}

export function flattenHome(raw) {
	const r = HomeRawSchema.parse(raw);
	const fa = {}, en = {};
	for (const [k, v] of Object.entries(r.copy)) {
		if (v.fa === undefined || v.en === undefined) throw new Error(`home.json: "${k}" needs both fa and en`);
		if (Array.isArray(v.fa) !== Array.isArray(v.en) || (Array.isArray(v.fa) && v.fa.length !== v.en.length)) throw new Error(`home.json: "${k}" has a different shape/length in fa and en`);
		fa[k] = v.fa; en[k] = v.en;
	}
	const { copy, ...rest } = r;
	return HomeSchema.parse({ ...rest, fa, en });
}

function z_parse_indicators(raw) { const list = raw.map((x) => Indicator.parse(x)); const ids = new Set(); for (const i of list) { if (ids.has(i.id)) throw new Error(`indicators.json: duplicate id ${i.id}`); ids.add(i.id); } return list; }

export function loadFromDisk(root = process.cwd()) {
	const dir = path.join(root, 'src/data');
	const rd = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
	const files = {};
	const ld = path.join(dir, 'lessons');
	if (fs.existsSync(ld)) for (const pid of fs.readdirSync(ld, { withFileTypes: true }).filter((e) => e.isDirectory())) {
		for (const f of fs.readdirSync(path.join(ld, pid.name)).filter((x) => x.endsWith('.json'))) files[`lessons/${pid.name}/${f}`] = JSON.parse(fs.readFileSync(path.join(ld, pid.name, f), 'utf8'));
	}
	const pfiles = {};
	const pd = path.join(dir, 'packages');
	if (fs.existsSync(pd)) for (const pid of fs.readdirSync(pd, { withFileTypes: true }).filter((e) => e.isDirectory())) {
		for (const f of fs.readdirSync(path.join(pd, pid.name)).filter((x) => x.endsWith('.json'))) pfiles[`packages/${pid.name}/${f}`] = JSON.parse(fs.readFileSync(path.join(pd, pid.name, f), 'utf8'));
	}
	const afiles = {};
	const ad = path.join(dir, 'activities');
	if (fs.existsSync(ad)) for (const pid of fs.readdirSync(ad, { withFileTypes: true }).filter((e) => e.isDirectory())) {
		for (const f of fs.readdirSync(path.join(ad, pid.name)).filter((x) => x.endsWith('.json'))) afiles[`activities/${pid.name}/${f}`] = JSON.parse(fs.readFileSync(path.join(ad, pid.name, f), 'utf8'));
	}
	const courses = assembleCourses(rd('courses.json'), files);
	return { courses, packages: assemblePackages(courses, pfiles), activities: assembleActivities(courses, afiles), indicators: z_parse_indicators(rd('indicators.json')), baseline: Baseline.parse(rd('baseline.json')), actions: ActionCatalog.parse(rd('actions.json')), nextSteps: NextSteps.parse(rd('nextsteps.json')), ui: flattenUi(rd('ui.json')), home: flattenHome(rd('home.json')), lessonFiles: files };
}
