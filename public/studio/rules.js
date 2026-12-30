// Content Studio rules (S12). Browser + node (tests load it with vm). Keep in sync with:
//  - scripts/lesson-check.mjs  (benchmark; parity is tested by scripts/test-studio.mjs)
//  - src/data/schema.mjs       (validators below mirror the zod schemas; update both when a schema changes)
(function (root) {
	'use strict';
	const W = { frontmatter: 6, words: 8, sections: 4, hook: 4, myth: 6, example: 8, formula: 4, asks: 10, think: 5, spoiler: 3, tools: 6, mission: 8, visual: 5, cover: 3, sources: 6, mistakes: 4, cta: 3, warning: 3, parity: 4 };

	// ---------- benchmark (same logic as scripts/lesson-check.mjs) ----------
	const split = (src) => { const m = src.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/); return { fm: m ? m[1] : '', body: m ? m[2] : src }; };
	const words = (body) => (body.replace(/^import .*$/gm, '').replace(/<svg[\s\S]*?<\/svg>/g, ' ')
		.replace(/<[^>]+>/g, (m) => ' ' + (m.match(/'[^']*'|"[^"]*"/g) || []).filter((x) => /\s/.test(x)).join(' ') + ' ')
		.match(/[\p{L}\p{N}\u200c]+/gu) || []).length;
	const blocks = (body, tag) => [...body.matchAll(new RegExp(`<${tag}\\b[\\s\\S]*?(?:\\/>|<\\/${tag}>)`, 'g'))].map((m) => m[0]);
	const ids = (body) => ['Ask', 'Think', 'Mission', 'Cards'].flatMap((t) => blocks(body, t).map((b) => `${t}:${b.match(/id="([^"]+)"/)?.[1]}`)).sort();
	const h2 = (body) => (body.match(/^## .+$/gm) || []).length;

	function scoreMdx(src, lang, topic) {
		const { fm, body } = split(src);
		const s = {}, notes = [];
		const set = (k, ok, frac = ok ? 1 : 0, note) => { s[k] = Math.round(W[k] * Math.max(0, Math.min(1, frac)) * 10) / 10; if (frac < 1 && note) notes.push(note); };
		const okFm = /^title:/m.test(fm) && (fm.match(/^description:\s*(.+)$/m)?.[1] || '').length >= 50 && !!topic && !!topic.engineLink && (topic.concepts?.length || 0) >= 3 && !!topic.minutes && !!topic.cta && !!topic.desc;
		set('frontmatter', okFm, okFm ? 1 : 0, 'metadata incomplete (MDX title + description>=50 chars; lesson data file needs engineLink, concepts>=3, minutes, desc, cta)');
		const wc = words(body); const target = lang === 'fa' ? 1000 : 850;
		set('words', wc >= target, wc / target, `words ${wc}/${target}`);
		const hs = h2(body); set('sections', hs >= 6, hs / 6, `sections ${hs}/6`);
		const head = body.split('\n').slice(0, 30).join('\n');
		set('hook', /<Say|<Ask|type="story"/.test(head), undefined, 'no hook (Say/Ask/story) in the first lines');
		set('myth', /<Callout[^>]*type="myth"/.test(body), undefined, 'no myth callout');
		const ex = blocks(body, 'Callout').filter((b) => /type="example"/.test(b) && /[0-9۰-۹]/.test(b));
		set('example', ex.length >= 1, ex.length >= 2 ? 1 : ex.length ? 0.75 : 0, 'needs worked example(s) with numbers (2 for full marks)');
		set('formula', /<Callout[^>]*type="formula"/.test(body) || /^\|.+\|$/m.test(body), undefined, 'no formula callout or table');
		const asks = blocks(body, 'Ask'); const polls = asks.filter((a) => /type="poll"/.test(a)).length; const quizzes = asks.length - polls;
		const quizOk = asks.filter((a) => !/type="poll"/.test(a)).every((a) => (a.match(/\{\s*text:/g) || []).length === (a.match(/why:/g) || []).length);
		set('asks', asks.length >= 4 && polls >= 1 && quizzes >= 2 && quizOk, (Math.min(asks.length, 4) / 4) * 0.5 + (polls >= 1 ? 0.15 : 0) + (quizzes >= 2 ? 0.2 : 0) + (quizOk ? 0.15 : 0), `Ask: total ${asks.length}/4, polls ${polls}/1, quizzes ${quizzes}/2, every quiz option has why=${quizOk}`);
		set('think', /<Think\b/.test(body), undefined, 'no Think');
		set('spoiler', /<Spoiler\b/.test(body), undefined, 'no Spoiler');
		const tools = ['Calc', 'Cards', 'Worksheet'].filter((t) => new RegExp(`<${t}\\b`).test(body)).length;
		set('tools', tools === 3, tools / 3, `tools ${tools}/3 (Calc, Cards, Worksheet)`);
		const ms = blocks(body, 'Mission')[0]; const items = ms ? (ms.match(/items=\{\[([\s\S]*?)\]\}/)?.[1].match(/'[^']+'/g) || []).length : 0;
		set('mission', items >= 5, items / 5, `Mission items ${items}/5`);
		set('visual', /<Figure\b/.test(body) && /<svg\b/.test(body), undefined, 'no Figure with inline SVG infographic');
		set('cover', /<LessonCover\b|<Pic\b/.test(body), undefined, 'no <LessonCover />');
		const src2 = body.split(/^## (?:منابع|Sources)\s*$/m)[1]; const refs = src2 ? (src2.match(/^- .+$/gm) || []).length : 0;
		set('sources', refs >= 4, refs / 4, `Sources ${refs}/4`);
		set('mistakes', /^## (?:خطاهای رایج|Common mistakes)\s*$/m.test(body), undefined, 'no Common mistakes section');
		set('cta', /<StudioCTA\b/.test(body), undefined, 'no StudioCTA');
		set('warning', /<Callout[^>]*type="warning"/.test(body), undefined, 'no warning callout');
		return { s, notes, wc, target, todo: /TODO/.test(body), ids: ids(body), h2: hs };
	}
	function total(x) {
		const raw = Math.round(Object.values(x.s).reduce((a, b) => a + b, 0));
		const cap = x.todo ? 60 : x.wc < 0.8 * x.target ? 84 : 100;
		if (raw > cap) x.notes.push(x.todo ? 'TODO markers remain (score capped at 60)' : 'fewer than 80% of the word target (score capped at 84)');
		return Math.min(raw, cap);
	}
	// faSrc / enSrc may be empty; topic = lesson data JSON. Returns totals + notes + parity.
	function scoreLesson(faSrc, enSrc, topic, min = 85) {
		const fa = faSrc ? scoreMdx(faSrc, 'fa', topic) : null;
		const en = enSrc ? scoreMdx(enSrc, 'en', topic) : null;
		const parityOk = !!(fa && en) && JSON.stringify(fa.ids) === JSON.stringify(en.ids) && fa.h2 === en.h2;
		if (fa) fa.s.parity = parityOk ? W.parity : 0;
		if (en) en.s.parity = parityOk ? W.parity : 0;
		const tf = fa ? total(fa) : 0, te = en ? total(en) : 0;
		return { fa, en, tf, te, parityOk, pass: !!(fa && en) && tf >= min && te >= min, weights: W };
	}

	// ---------- plain-language validators (mirror src/data/schema.mjs) ----------
	const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
	const T = {};
	T.str = (re, msg) => (v, p, e) => { if (typeof v !== 'string') return e(p, 'باید متن باشد'); if (re && !re.test(v)) e(p, msg || 'قالب نامعتبر است'); };
	T.num = (int, pos) => (v, p, e) => { if (typeof v !== 'number' || Number.isNaN(v)) return e(p, 'باید عدد باشد'); if (int && !Number.isInteger(v)) e(p, 'باید عدد صحیح باشد'); if (pos && v <= 0) e(p, 'باید بزرگ‌تر از صفر باشد'); };
	T.bool = () => (v, p, e) => { if (typeof v !== 'boolean') e(p, 'باید true یا false باشد'); };
	T.oneOf = (vals) => (v, p, e) => { if (!vals.includes(v)) e(p, `باید یکی از این‌ها باشد: ${vals.join(' | ')}`); };
	T.url = () => (v, p, e) => { try { new URL(v); } catch { e(p, 'آدرس (URL) معتبر نیست'); } };
	T.opt = (t) => { const f = (v, p, e) => { if (v !== undefined) t(v, p, e); }; f.optional = true; return f; };
	T.nullable = (t) => (v, p, e) => { if (v !== null) t(v, p, e); };
	T.arr = (t, min = 0) => (v, p, e) => { if (!Array.isArray(v)) return e(p, 'باید فهرست باشد'); if (v.length < min) e(p, `حداقل ${min} مورد لازم است`); v.forEach((x, i) => t(x, `${p}[${i}]`, e)); };
	T.rec = (t) => (v, p, e) => { if (!isObj(v)) return e(p, 'باید یک بخش (کلید/مقدار) باشد'); for (const k in v) t(v[k], p ? `${p}.${k}` : k, e); };
	T.any = () => () => {};
	T.obj = (shape, strict) => (v, p, e) => {
		if (!isObj(v)) return e(p, 'باید یک بخش (کلید/مقدار) باشد');
		for (const k in shape) { const q = p ? `${p}.${k}` : k; if (v[k] === undefined) { if (!shape[k].optional) e(q, 'این فیلد لازم است'); } else shape[k](v[k], q, e); }
		if (strict) for (const k in v) if (!(k in shape)) e(p ? `${p}.${k}` : k, 'کلید ناشناخته (احتمالاً غلط املایی)');
	};
	const slug = T.str(/^[a-z0-9-]+$/, 'فقط حروف کوچک انگلیسی، عدد و خط تیره');
	const L = T.obj({ fa: T.str(), en: T.str() });
	const LA = T.obj({ fa: T.arr(T.str()), en: T.arr(T.str()) });
	const cover = T.obj({ alt: L, desc: T.str(), prompt: T.str() });
	const lessonShape = { order: T.num(), title: L, icon: T.opt(T.str()), desc: T.opt(L), access: T.opt(T.oneOf(['public', 'member', 'premium'])), minutes: T.opt(T.num(true, true)), level: T.opt(T.oneOf(['beginner', 'intermediate', 'advanced'])), tags: T.opt(LA), hasExercise: T.opt(T.bool()), engineLink: T.opt(T.str()), concepts: T.opt(T.arr(T.str())), videoUrl: T.opt(T.url()), cta: T.opt(L), cover: T.opt(cover) };
	const pathMeta = T.obj({ id: slug, icon: T.opt(T.str()), color: T.opt(T.oneOf(['teal', 'amber', 'coral'])), title: L, desc: L, cover: T.opt(cover) });
	const link = { label: L, href: T.str() };
	const SCHEMAS = {
		lesson: T.obj(lessonShape, true),
		package: T.obj({ order: T.num(), title: L, status: T.opt(T.oneOf(['active', 'coming-soon'])), objectives: T.opt(LA), lessons: T.arr(slug, 1), parts: T.opt(T.arr(T.obj({ id: slug, lesson: slug, title: L, anchor: L }, true))), activities: T.opt(T.arr(T.str(/^[a-z0-9-]+\.[a-z0-9-]+\.(worksheet|simulation|game)$/, 'قالب: <مسیر>.<نام>.<worksheet|simulation|game>'))), indicators: T.opt(T.arr(T.str(/^[a-z0-9_]+$/, 'فقط حروف کوچک، عدد و زیرخط'))) }, true),
		activity: T.obj({ version: T.num(true, true), type: T.oneOf(['worksheet', 'simulation', 'game']), status: T.oneOf(['live', 'planned']), title: L, entry: T.opt(T.obj({ fa: T.str(/^\//, 'باید با / شروع شود'), en: T.str(/^\//, 'باید با / شروع شود') }, true)), measures: T.opt(T.arr(T.str(/^[a-z0-9_]+$/, 'فقط حروف کوچک، عدد و زیرخط'))), completion: T.oneOf(['all_required_fields', 'game_end', 'user_submitted']), bands: T.opt(T.arr(T.str(/^[a-z0-9_]+$/, 'فقط حروف کوچک، عدد و زیرخط'))), mode: T.opt(T.oneOf(['fields', 'api'])), storage: T.opt(T.oneOf(['local_only', 'bands_only'])) }, true),
		courses: T.obj({ paths: T.arr(pathMeta, 1) }),
		site: T.obj({ name: L, tagline: L, description: L, nav: T.arr(T.obj({ ...link, key: T.str(), icon: T.opt(T.str()) })), footer: T.obj({ columns: T.arr(T.obj({ title: L, links: T.arr(T.obj(link)) })), note: L }), social: T.arr(T.obj({ name: T.str(), icon: T.opt(T.str()), href: T.url() })), contact: T.obj({ email: T.str() }), analytics: T.obj({ ga4: T.nullable(T.str()), consentRequired: T.bool() }), features: T.obj({ accounts: T.bool(), highlights: T.bool(), comments: T.bool() }) }),
		ui: T.rec(T.rec(T.obj({ fa: T.str(), en: T.str() }, true))),
		glossary: T.arr(T.obj({ id: T.str(), fa: T.obj({ term: T.str(), def: T.str() }), en: T.obj({ term: T.str(), def: T.str() }) })),
		images: T.arr(T.obj({ name: T.str(), w: T.num(), h: T.num(), fmt: T.str(), where: T.str(), alt: L, desc: T.str(), prompt: T.str() })),
		home: T.obj({ stepIcons: T.arr(T.str()), toolIcons: T.arr(T.str()), firstLesson: T.str(), heroImage: T.obj({ name: T.str(), w: T.num(), h: T.num() }), copy: T.rec(T.obj({ fa: T.any(), en: T.any() }, true)) }),
	};
	const kindOf = (file) => /(^|\/)src\/data\/lessons\/[^/]+\/[^/]+\.json$/.test(file) ? 'lesson' : /(^|\/)src\/data\/packages\/[^/]+\/[^/]+\.json$/.test(file) ? 'package' : /(^|\/)src\/data\/activities\/[^/]+\/[^/]+\.json$/.test(file) ? 'activity' : ({ 'src/data/courses.json': 'courses', 'src/data/site.json': 'site', 'src/data/ui.json': 'ui', 'src/data/glossary.json': 'glossary', 'src/data/images.json': 'images', 'src/data/home.json': 'home' })[file] || null;
	// returns [{path,msg}]; extra cross-field checks in plain language
	function validate(kind, data) {
		const errs = []; const e = (path, msg) => errs.push({ path: path || '(ریشه)', msg });
		if (!SCHEMAS[kind]) return errs;
		SCHEMAS[kind](data, '', e);
		if (errs.length) return errs;
		if (kind === 'ui') { const seen = {}; for (const g in data) for (const k in data[g]) { if (seen[k]) e(`${g}.${k}`, `کلید «${k}» در گروه «${seen[k]}» هم هست (کلیدها باید در کل فایل یکتا باشند)`); else seen[k] = g; } }
		if (kind === 'glossary') { const seen = new Set(); data.forEach((t, i) => { if (seen.has(t.id)) e(`[${i}].id`, `شناسه‌ی «${t.id}» تکراری است`); seen.add(t.id); }); }
		if (kind === 'courses') { const seen = new Set(); data.paths.forEach((p, i) => { if (seen.has(p.id)) e(`paths[${i}].id`, `مسیر «${p.id}» تکراری است`); seen.add(p.id); }); }
		if (kind === 'home') for (const k in data.copy) { const { fa, en } = data.copy[k]; if (fa === undefined || en === undefined) e(`copy.${k}`, 'هر دو زبان لازم است'); else if (Array.isArray(fa) !== Array.isArray(en) || (Array.isArray(fa) && fa.length !== en.length)) e(`copy.${k}`, 'شکل یا تعداد آیتم‌ها در fa و en فرق دارد'); }
		if (kind === 'activity' && data.status === 'live' && !data.entry) e('entry', 'فعالیت «live» باید آدرس صفحه‌ی fa و en را داشته باشد');
		if (kind === 'package') { const seen = new Set(); (data.parts || []).forEach((q, i) => { if (seen.has(q.id)) e(`parts[${i}].id`, `بخش «${q.id}» تکراری است`); seen.add(q.id); if (!data.lessons.includes(q.lesson)) e(`parts[${i}].lesson`, `درس «${q.lesson}» در فهرست lessons این پکیج نیست`); }); }
		return errs;
	}

	// ---------- helpers ----------
	// Extract the payload when a model wraps its answer in a code fence; bare MDX (starts with ---) is returned as is.
	function extractFence(text) {
		const t = (text || '').trim();
		if (t.startsWith('---') || t.startsWith('{') || t.startsWith('[') || t.startsWith('<!')) return t;
		const a = t.indexOf('```'); if (a < 0) return t;
		const nl = t.indexOf('\n', a); const b = t.lastIndexOf('```');
		return t.slice(nl + 1, b > nl ? b : undefined).trim();
	}
	// small order helper for new lessons: next multiple of 10 above the max
	const nextOrder = (orders) => (orders.length ? Math.max(...orders) : 0) + 10;
	root.FCRules = { W, scoreMdx, scoreLesson, validate, kindOf, extractFence, nextOrder, split };
})(typeof self !== 'undefined' ? self : globalThis);
