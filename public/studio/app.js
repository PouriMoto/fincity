// Finance City Content Studio (S12). Local-first admin: static page, vanilla JS, no build step.
// Secrets (GitHub token, AI key) live only in this browser's localStorage and are sent only to api.github.com / your AI provider.
(() => {
'use strict';
const R = FCRules;
// replaceChildren that tolerates null/false and nested arrays (a bare null would otherwise become the text "null")
{ const rc = Element.prototype.replaceChildren; Element.prototype.replaceChildren = function (...k) { rc.apply(this, k.flat(9).filter((x) => x != null && x !== false && x !== '')); }; }
const $ = (s, r = document) => r.querySelector(s);
const h = (t, a, ...k) => {
	const e = document.createElement(t);
	for (const [x, v] of Object.entries(a || {})) {
		if (x === 'class') e.className = v; else if (x.startsWith('on')) e.addEventListener(x.slice(2), v);
		else if (x === 'value' || x === 'checked' || x === 'disabled' || x === 'hidden') e[x] = v;
		else if (v === true) e.setAttribute(x, ''); else if (v !== false && v != null) e.setAttribute(x, v);
	}
	for (const c of k.flat(9)) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(c)); }
	return e;
};
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* quota */ } } };
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const clone = (v) => JSON.parse(JSON.stringify(v));
const pretty = (o) => JSON.stringify(o, null, 1) + '\n';
let toastT; const toast = (m, bad) => { const t = $('#toast'); t.textContent = m; t.style.display = 'block'; t.style.background = bad ? 'var(--bad)' : 'var(--ink)'; clearTimeout(toastT); toastT = setTimeout(() => (t.style.display = 'none'), bad ? 9000 : 3500); };

// ---------------- state ----------------
const S = {
	cfg: (() => { const d = { mode: 'github', srv: { url: '/studio-api', email: '', token: '' }, gh: { repo: '', branch: 'main', token: '' }, ai: { provider: 'anthropic', base: '', key: '', model: 'claude-sonnet-5-5' } }; const c = LS.get('fcs:cfg', {}); return { ...d, ...c, srv: { ...d.srv, ...(c.srv || {}) }, gh: { ...d.gh, ...(c.gh || {}) }, ai: { ...d.ai, ...(c.ai || {}) } }; })(),
	tree: null, cache: {}, staged: LS.get('fcs:staged', {}), hist: LS.get('fcs:hist', []), docs: null, lessons: null, tab: 'lesson',
};
const saveCfg = () => LS.set('fcs:cfg', S.cfg);
const saveStaged = () => { LS.set('fcs:staged', Object.fromEntries(Object.entries(S.staged).filter(([, v]) => !v.bin))); renderNav(); };

// ---------------- GitHub ----------------
async function gh(p, o = {}) {
	const c = S.cfg.gh; if (!c.token || !c.repo) throw new Error('اول در «تنظیمات» مخزن و توکن گیت‌هاب را وارد کنید');
	const r = await fetch(`https://api.github.com/repos/${c.repo}${p}`, { ...o, headers: { Authorization: `Bearer ${c.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(o.body ? { 'Content-Type': 'application/json' } : {}) } });
	if (!r.ok) throw new Error(`GitHub ${r.status}: ${(await r.text()).slice(0, 220)}`);
	return r.status === 204 ? null : r.json();
}
const SERVER = () => S.cfg.mode === 'server';
const connected = () => (SERVER() ? !!S.cfg.srv.token : !!S.cfg.gh.token);
// S1: server mode talks to our own Studio API (admin login, no GitHub token in the browser)
async function srv(p, o = {}) {
	const c = S.cfg.srv; const r = await fetch(`${c.url.replace(/\/$/, '')}${p}`, { ...o, headers: { ...(c.token ? { Authorization: `Bearer ${c.token}` } : {}), ...(o.body ? { 'Content-Type': 'application/json' } : {}) } });
	const j = await r.json().catch(() => ({}));
	if (r.status === 401 && c.token) { c.token = ''; saveCfg(); renderNav(); }
	if (!r.ok) throw new Error(j.error || `سرور ${r.status}`);
	return j;
}
const blobOf = (p, f) => (SERVER() ? srv(`/blob?path=${encodeURIComponent(p)}`) : gh(`/git/blobs/${f.sha}`));
const b64dec = (b) => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
async function loadRepo(force) {
	if (S.tree && !force) return S.tree;
	const t = SERVER() ? await srv('/tree') : await gh(`/git/trees/${encodeURIComponent(S.cfg.gh.branch)}?recursive=1`);
	if (t.truncated) toast('فهرست فایل‌های مخزن بریده شده؛ مخزن خیلی بزرگ است', true);
	S.tree = Object.fromEntries(t.tree.filter((x) => x.type === 'blob').map((x) => [x.path, { sha: x.sha, size: x.size }]));
	S.cache = {}; S.lessons = null; return S.tree;
}
const exists = (p) => !!(S.staged[p] || S.tree?.[p]);
async function readText(p) { // staged > repo; null when missing
	if (S.staged[p] && !S.staged[p].bin) return S.staged[p].content;
	await loadRepo(); const f = S.tree[p]; if (!f) return null;
	if (S.cache[f.sha] === undefined) S.cache[f.sha] = b64dec((await blobOf(p, f)).content);
	return S.cache[f.sha];
}
const readJSON = async (p) => { const t = await readText(p); return t == null ? null : JSON.parse(t); };
async function originalText(p) { await loadRepo(); const f = S.tree[p]; if (!f) return null; if (S.cache[f.sha] === undefined) S.cache[f.sha] = b64dec((await blobOf(p, f)).content); return S.cache[f.sha]; }
function stage(p, content, bin) { S.staged[p] = bin ? { bin: true, b64: content, size: Math.round(content.length * 0.75) } : { content }; saveStaged(); }
// all lesson data files: { 'path/slug': json } (staged overlay included)
async function allLessons() {
	await loadRepo(); const out = {};
	const files = new Set([...Object.keys(S.tree), ...Object.keys(S.staged)].filter((p) => /^src\/data\/lessons\/[^/]+\/[^/]+\.json$/.test(p)));
	await Promise.all([...files].map(async (p) => { const m = p.match(/lessons\/([^/]+)\/([^/]+)\.json$/); try { out[`${m[1]}/${m[2]}`] = await readJSON(p); } catch { /* broken json shows in the data editor */ } }));
	return out;
}
const mdxPath = (lang, pid, slug) => `src/content/docs/${lang}/learn/${pid}/${slug}.mdx`;

// ---------------- AI ----------------
async function callAI(prompt, signal) {
	const a = S.cfg.ai; if (!a.key) throw new Error('کلید AI را در «تنظیمات» وارد کنید (یا از دکمه‌ی کپی استفاده کنید)');
	if (a.provider === 'anthropic') {
		const r = await fetch((a.base || 'https://api.anthropic.com').replace(/\/$/, '') + '/v1/messages', { method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-api-key': a.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: a.model, max_tokens: 16000, messages: [{ role: 'user', content: prompt }] }) });
		const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error?.message || `AI ${r.status}`);
		return (j.content || []).map((c) => c.text || '').join('');
	}
	const r = await fetch((a.base || 'https://api.openai.com/v1').replace(/\/$/, '') + '/chat/completions', { method: 'POST', signal, headers: { 'content-type': 'application/json', Authorization: `Bearer ${a.key}` }, body: JSON.stringify({ model: a.model, messages: [{ role: 'user', content: prompt }] }) });
	const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error?.message || `AI ${r.status}`);
	return j.choices?.[0]?.message?.content || '';
}

// Reusable box: build prompt -> copy / generate -> paste result. onResult(text) is called with the extracted payload.
function promptBox({ title, build, resultHint, onResult, rows = 10 }) {
	const ta = h('textarea', { readonly: true, rows: 8, class: 'ltr', placeholder: 'روی «ساخت پرامپت» بزنید' });
	const res = h('textarea', { rows, class: 'ltr', placeholder: resultHint || 'خروجی AI را اینجا بچسبانید' });
	const gen = h('button', { class: 'b', disabled: true, onclick: async () => {
		const ac = new AbortController(); gen.disabled = true; gen.textContent = 'در حال تولید… (چند دقیقه)';
		const stop = h('button', { class: 'b sec', onclick: () => ac.abort() }, 'لغو'); gen.after(stop);
		try { res.value = await callAI(ta.value, ac.signal); fire(); toast('خروجی دریافت شد'); } catch (e) { toast(e.name === 'AbortError' ? 'لغو شد' : e.message, true); }
		stop.remove(); gen.disabled = false; gen.textContent = 'تولید با کلید من';
	} }, 'تولید با کلید من');
	const copy = h('button', { class: 'b sec', disabled: true, onclick: async () => { try { await navigator.clipboard.writeText(ta.value); toast('کپی شد'); } catch { ta.select(); document.execCommand('copy'); toast('کپی شد'); } } }, 'کپی برای AI');
	const mk = h('button', { class: 'b', onclick: async () => { try { ta.value = await build(); copy.disabled = false; gen.disabled = !S.cfg.ai.key; $('.sz', box).textContent = `${ta.value.length.toLocaleString('en')} نویسه`; } catch (e) { toast(e.message, true); } } }, 'ساخت پرامپت');
	const fire = () => onResult(R.extractFence(res.value));
	res.addEventListener('input', fire);
	const box = h('div', { class: 'card' }, h('h3', {}, title), h('div', { class: 'row' }, mk, copy, gen, h('span', { class: 'mut sz' })), ta, h('div', { class: 'mut' }, 'خروجی:'), res);
	return box;
}

// ---------------- prompts ----------------
const PRE = `You are the content author of "Finance City": a bilingual (fa default RTL / en) Astro Starlight learning site that teaches personal finance to Iranian adults. Write like a warm, practical teacher. An automatic benchmark checks your output (target >= 95/100 in BOTH languages), so follow every rule below literally.`;
async function docs() {
	if (S.docs) return S.docs;
	const g = async (p) => (await readText(p)) || '';
	const [a, b, c, gfa, gen] = await Promise.all(['docs/ai/AUTHORING.md', 'docs/ai/LESSON_BENCHMARK.md', 'docs/ai/COMPONENTS.md', 'src/content/docs/fa/learn/resilience/emergency-fund.mdx', 'src/content/docs/en/learn/resilience/emergency-fund.mdx'].map(g));
	return (S.docs = { a, b, c, gfa, gen });
}
const sec = (t, x) => `\n=== ${t} ===\n${x}\n`;
const prefixOf = (slug) => (slug.split('-').map((w) => w[0]).join('') + slug.slice(1, 3)).slice(0, 3);
async function rulesBlock(golden) { const d = await docs(); return sec('AUTHORING RULES', d.a) + sec('BENCHMARK (quality bar)', d.b) + sec('COMPONENT REFERENCE', d.c) + (golden ? sec(`GOLDEN EXAMPLE (${golden}) — copy its structure, import block and component syntax; do NOT copy its content`, golden === 'fa' ? d.gfa : d.gen) : ''); }
const checklist = (lang) => `Mandatory checklist: frontmatter = title + quoted description (>= 50 chars) only; keep the whole import block of the golden example; first paragraph states ONE decision the learner can make this week; a hook (Say or Ask) in the first 30 lines; >= 6 "##" sections; >= 1 Callout type="myth"; >= 2 Callout type="example" with numbers (illustrative, labelled as such); a formula callout or a table; >= 4 Ask (>= 1 poll, >= 2 quiz, EVERY quiz option has "why"); >= 1 Think with an answer slot; >= 1 Spoiler; Calc + Cards + Worksheet; Mission with >= 5 verb-first items; Figure with an inline SVG infographic (theme classes only); <LessonCover />; "## ${lang === 'fa' ? 'خطاهای رایج' : 'Common mistakes'}"; "## ${lang === 'fa' ? 'منابع' : 'Sources'}" with >= 4 real references you are SURE exist (title, author/organisation, year; NO invented URLs); StudioCTA; >= 1 Callout type="warning". No straight double quotes inside attribute strings (use “ ”), no braces in prose. No product names, tickers or promised returns; add "rules and rates change, verify with the institution" where relevant. Output ONLY the file content, starting with the --- line, no code fence, no commentary.`;
const target = (lang) => (lang === 'fa' ? 'at least 1000 Persian words' : 'at least 850 English words');

// ---------------- UI shell ----------------
const TABS = [['lesson', 'درس جدید'], ['enrich', 'بهبود درس'], ['path', 'مسیر جدید'], ['data', 'داده‌ها'], ['images', 'تصاویر'], ['review', 'بازبینی و Push'], ['history', 'تاریخچه'], ['settings', 'تنظیمات']];
function renderNav() {
	const n = Object.keys(S.staged).length;
	$('#nav').replaceChildren(...TABS.map(([k, l]) => h('button', { class: S.tab === k ? 'on' : '', onclick: () => go(k) }, l, k === 'review' && n ? h('span', { class: 'n' }, n) : null)));
}
const VIEWS = {};
function go(k) { S.tab = k; renderNav(); const m = $('#main'); m.replaceChildren(h('p', { class: 'mut' }, '…')); Promise.resolve(VIEWS[k](m)).catch((e) => { m.replaceChildren(h('p', { class: 'bad' }, e.message)); }); }
const errList = (errs) => errs.length ? h('ul', { class: 'errs' }, errs.map((e) => h('li', {}, h('code', {}, e.path), ' — ', e.msg))) : null;

// ---------------- Settings ----------------
VIEWS.settings = (m) => {
	const c = S.cfg, f = (label, el) => h('div', { class: 'row' }, h('label', {}, label), el);
	const repo = h('input', { value: c.gh.repo, placeholder: 'owner/finance-city-site', class: 'ltr' }), br = h('input', { value: c.gh.branch, class: 'ltr' }), tk = h('input', { type: 'password', value: c.gh.token, placeholder: 'github_pat_…', class: 'ltr' });
	const mode = h('select', {}, h('option', { value: 'server' }, 'سرور خودمان (بدون توکن گیت‌هاب)'), h('option', { value: 'github' }, 'GitHub مستقیم')); mode.value = c.mode;
	const su = h('input', { value: c.srv.url, class: 'ltr', placeholder: '/studio-api' }), se = h('input', { value: c.srv.email, class: 'ltr', placeholder: 'ایمیل ادمین' }), sp = h('input', { type: 'password', class: 'ltr', placeholder: 'رمز (ذخیره نمی‌شود)' });
	const pv = h('select', {}, h('option', { value: 'anthropic' }, 'Anthropic (Claude)'), h('option', { value: 'openai' }, 'سازگار با OpenAI (OpenAI / OpenRouter / …)')); pv.value = c.ai.provider;
	const base = h('input', { value: c.ai.base, class: 'ltr', placeholder: 'خالی = آدرس رسمی' }), key = h('input', { type: 'password', value: c.ai.key, class: 'ltr' }), model = h('input', { value: c.ai.model, class: 'ltr' });
	const save = () => { S.cfg = { mode: mode.value, srv: { url: su.value.trim() || '/studio-api', email: se.value.trim(), token: c.srv.token }, gh: { repo: repo.value.trim(), branch: br.value.trim() || 'main', token: tk.value.trim() }, ai: { provider: pv.value, base: base.value.trim(), key: key.value.trim(), model: model.value.trim() } }; saveCfg(); S.tree = null; toast('ذخیره شد'); };
	const login = async () => { save(); try { const r = await srv('/login', { method: 'POST', body: JSON.stringify({ email: se.value.trim(), password: sp.value }) }); S.cfg.srv.token = r.token; saveCfg(); sp.value = ''; S.tree = null; renderNav(); toast('وارد شدید (۸ ساعت اعتبار)'); go('settings'); } catch (e) { toast(e.message, true); } };
	m.replaceChildren(h('h2', {}, 'تنظیمات'),
		h('div', { class: 'card' }, h('h3', {}, 'روش اتصال'), f('روش', mode),
			h('p', { class: 'mut' }, 'سرور خودمان: ورود با ایمیل/رمز ادمین (همان سوپریوزر PocketBase)، نوشتن فقط در مسیرهای مجاز، build روی سرور. docs/ai/STUDIO_SERVER.md')),
		h('div', { class: 'card' }, h('h3', {}, 'سرور Studio'), f('آدرس API', su), f('ایمیل', se), f('رمز', sp),
			h('div', { class: 'row' }, h('button', { class: 'b', onclick: login }, c.srv.token ? 'ورود دوباره' : 'ورود'), c.srv.token ? h('button', { class: 'b sec', onclick: async () => { try { const r = await srv('/me'); toast(`متصل · ${r.email} · build: ${r.build.state}`); } catch (e) { toast(e.message, true); } } }, 'آزمایش اتصال') : null, c.srv.token ? h('button', { class: 'b red', onclick: () => { S.cfg.srv.token = ''; saveCfg(); renderNav(); go('settings'); } }, 'خروج') : null),
			h('p', { class: 'mut' }, c.srv.token ? '✓ وارد شده‌اید' : 'وارد نشده‌اید')),
		h('div', { class: 'card' }, h('h3', {}, 'GitHub'), f('مخزن', repo), f('شاخه‌ی اصلی', br), f('توکن', tk),
			h('p', { class: 'mut' }, 'توکن Fine-grained فقط برای همین مخزن بسازید: Contents = Read and write (و برای حالت PR: Pull requests = Read and write).'),
			h('button', { class: 'b sec', onclick: async () => { save(); try { const r = await gh(''); toast(`اتصال OK · ${r.full_name} · دسترسی نوشتن: ${r.permissions?.push ? 'بله' : 'خیر'}`); } catch (e) { toast(e.message, true); } } }, 'آزمایش اتصال')),
		h('div', { class: 'card' }, h('h3', {}, 'ارائه‌دهنده‌ی AI (اختیاری)'), f('نوع', pv), f('آدرس پایه', base), f('مدل', model), f('کلید API', key),
			h('p', { class: 'mut' }, 'اگر مرورگر درخواست مستقیم را مسدود کرد (CORS) از «کپی برای AI» استفاده کنید؛ همه‌چیز بدون کلید هم کار می‌کند.'),
			h('button', { class: 'b sec', onclick: async () => { save(); try { const t = await callAI('Reply with the single word OK.'); toast('AI پاسخ داد: ' + t.slice(0, 40)); } catch (e) { toast(e.message, true); } } }, 'آزمایش AI')),
		h('div', { class: 'row' }, h('button', { class: 'b', onclick: save }, 'ذخیره'), h('button', { class: 'b red', onclick: () => { if (confirm('توکن و کلید از این مرورگر پاک شود؟')) { S.cfg.gh.token = ''; S.cfg.srv.token = ''; S.cfg.ai.key = ''; saveCfg(); go('settings'); } } }, 'پاک کردن کلیدها')),
		h('p', { class: 'mut' }, 'کلیدها فقط در localStorage همین مرورگر می‌مانند و فقط به api.github.com و ارائه‌دهنده‌ی AI شما فرستاده می‌شوند. روی رایانه‌ی مشترک استفاده نکنید.'));
};

// ---------------- Score view ----------------
function scoreView(res) {
	if (!res) return null;
	const rows = (x, lang) => x ? Object.entries(x.s).map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', {}, `${v}/${R.W[k]}`))) : [];
	const col = (n) => (n >= 95 ? 'ok' : n >= 85 ? 'warn' : 'bad');
	const notes = [...(res.fa?.notes || []).map((n) => 'fa: ' + n), ...(res.en?.notes || []).map((n) => 'en: ' + n), ...(res.fa && res.en && !res.parityOk ? ['parity: ids/sections differ between fa and en'] : [])];
	return h('div', { class: 'card' }, h('h3', {}, 'نتیجه‌ی بنچمارک: ', h('span', { class: col(res.tf) }, `fa ${res.tf}`), ' · ', h('span', { class: col(res.te) }, `en ${res.te}`), res.pass ? h('span', { class: 'ok' }, ' ✓ قبول') : h('span', { class: 'bad' }, ' ✗ (حداقل ۸۵ در هر دو زبان)')),
		h('div', { class: 'mut' }, `کلمات: fa ${res.fa?.wc ?? '-'}/${res.fa?.target ?? 1000} · en ${res.en?.wc ?? '-'}/${res.en?.target ?? 850}`),
		notes.length ? h('ul', {}, notes.map((n) => h('li', { class: 'ltr' }, n))) : null,
		h('details', {}, h('summary', {}, 'جزئیات امتیاز'), h('div', { class: 'grid2' }, h('table', { class: 'sc' }, h('tr', {}, h('th', {}, 'fa'), h('th', {})), rows(res.fa)), h('table', { class: 'sc' }, h('tr', {}, h('th', {}, 'en'), h('th', {})), rows(res.en)))));
}

// ---------------- New lesson wizard ----------------
const D = { pid: '', slug: '', json: null, fa: '', en: '', brief: '', fatitle: '', entitle: '', access: 'public', minutes: 30, icon: 'book', overwrite: false };
VIEWS.lesson = async (m) => {
	const courses = await readJSON('src/data/courses.json'); const all = await allLessons();
	if (!D.pid) D.pid = courses.paths[0].id;
	const planned = () => Object.keys(all).filter((k) => k.startsWith(D.pid + '/') && !exists(mdxPath('fa', ...k.split('/')))).map((k) => k.split('/')[1]);
	const pidSel = h('select', { onchange: () => { D.pid = pidSel.value; go('lesson'); } }, courses.paths.map((p) => h('option', { value: p.id }, `${p.id} — ${p.title.fa}`))); pidSel.value = D.pid;
	const dl = h('datalist', { id: 'planned' }, planned().map((s) => h('option', { value: s })));
	const inp = (k, ph, o = {}) => h('input', { value: D[k], placeholder: ph, list: o.list, type: o.type, class: o.cls || '', oninput: (e) => { D[k] = o.type === 'number' ? +e.target.value : e.target.value; } });
	const state = h('div', {}), score = h('div', {}), jsonBox = h('textarea', { rows: 12, class: 'ltr', oninput: (e) => { try { D.json = JSON.parse(e.target.value); } catch { D.json = null; } refresh(); } });
	const hasMdx = () => exists(mdxPath('fa', D.pid, D.slug));
	async function prepare() {
		if (!/^[a-z0-9-]+$/.test(D.slug)) return toast('slug فقط حروف کوچک انگلیسی، عدد و خط تیره', true);
		const key = `${D.pid}/${D.slug}`;
		if (all[key]) D.json = clone(all[key]);
		else {
			const orders = Object.entries(all).filter(([k]) => k.startsWith(D.pid + '/')).map(([, v]) => v.order);
			D.json = { order: R.nextOrder(orders), title: { fa: D.fatitle || `TODO ${D.slug}`, en: D.entitle || `TODO ${D.slug}` }, icon: D.icon || 'book', desc: { fa: 'TODO توضیح کوتاه کارت', en: 'TODO short card description' }, access: D.access, minutes: D.minutes || 25, hasExercise: true, engineLink: D.slug, concepts: [], tags: { fa: [], en: [] }, cta: { fa: 'TODO تمرین در استودیو', en: 'TODO practice in the Studio' }, cover: { alt: { fa: 'TODO', en: 'TODO' }, desc: 'TODO توضیح صحنه‌ی کاور (پهن و کشیده).', prompt: 'wide flat vector illustration, TODO describe the scene, navy teal amber palette, no text, 16:7 banner' } };
		}
		D.fa = (await readText(mdxPath('fa', D.pid, D.slug))) || D.fa; D.en = (await readText(mdxPath('en', D.pid, D.slug))) || D.en;
		jsonBox.value = pretty(D.json); refresh();
	}
	function refresh() {
		const errs = D.json ? R.validate('lesson', D.json) : [{ path: '(JSON)', msg: 'JSON معتبر نیست' }];
		if (D.json && /TODO/.test(JSON.stringify(D.json))) errs.push({ path: '(JSON)', msg: 'هنوز TODO در داده‌ی درس مانده؛ با «پرامپت ۳» یا دستی پر کنید' });
		state.replaceChildren(D.json ? h('p', { class: 'mut' }, `درس ${D.pid}/${D.slug} · order ${D.json.order}${hasMdx() ? ' · ⚠ این درس MDX دارد' : ' · MDX ندارد (coming soon)'}`) : null, errList(errs), hasMdx() ? h('label', {}, h('input', { type: 'checkbox', checked: D.overwrite, onchange: (e) => (D.overwrite = e.target.checked) }), ' جایگزینی فایل‌های موجود مجاز است (برای ویرایش جزئی از «بهبود درس» استفاده کنید)') : null);
		score.replaceChildren(D.json && (D.fa || D.en) ? scoreView(R.scoreLesson(D.fa, D.en, D.json)) : '');
	}
	const taskHead = () => `Lesson: path="${D.pid}", slug="${D.slug}", fa title="${D.json.title.fa}", en title="${D.json.title.en}", concepts=${JSON.stringify(D.json.concepts)}, estimated minutes=${D.json.minutes}, access=${D.json.access}.\nOwner brief: ${D.brief || '(none; choose a sensible audience-first angle for ordinary Iranian adults)'}\nComponent id prefix: "${prefixOf(D.slug)}-" (ids unique site-wide, e.g. ${prefixOf(D.slug)}-poll, ${prefixOf(D.slug)}-quiz1, ${prefixOf(D.slug)}-think, ${prefixOf(D.slug)}-spoiler, ${prefixOf(D.slug)}-week1, ${prefixOf(D.slug)}-cards).`;
	const need = () => { if (!D.json) throw new Error('اول «آماده‌سازی داده‌ی درس» را بزنید'); };
	const p1 = promptBox({ title: '۱) متن فارسی (MDX)', rows: 8, build: async () => { need(); return PRE + (await rulesBlock('fa')) + sec('TASK', `Write the PERSIAN (fa) MDX file.\n${taskHead()}\nLength: ${target('fa')} of visible text (prose + callouts + component text; SVG not counted). Natural spoken Persian, not translated-sounding; Iranian everyday examples (instalments, cheques, informal loans, Nowruz costs) without legal advice.\n${checklist('fa')}`); }, onResult: (t) => { D.fa = t; refresh(); } });
	const p2 = promptBox({ title: '۲) همتای انگلیسی (MDX)', rows: 8, build: async () => { need(); if (!D.fa) throw new Error('اول متن فارسی را بچسبانید'); return PRE + (await rulesBlock('en')) + sec('PERSIAN MDX (the source)', D.fa) + sec('TASK', `Write the ENGLISH twin of the Persian file above.\n${taskHead()}\nRules: identical import block; IDENTICAL ids for every Ask / Think / Mission / Cards; the SAME number of "##" sections in the same order; equivalent meaning, not word-for-word; ${target('en')}; adapt Persian-specific idioms and keep Iranian context in plain English.\n${checklist('en')}`); }, onResult: (t) => { D.en = t; refresh(); } });
	const p3 = promptBox({ title: '۳) داده‌ی درس (JSON) — اختیاری برای پر کردن TODOها', rows: 6, build: async () => { need(); if (!D.fa) throw new Error('اول متن فارسی را بچسبانید'); const ex = (await readText('src/data/lessons/resilience/behavior.json')) || ''; const heads = (D.fa.match(/^## .+$/gm) || []).join('\n'); return PRE + sec('EXAMPLE OF A LESSON DATA FILE', ex) + sec('SCHEMA', 'Allowed keys ONLY: order (number), title{fa,en} (SHORT card label), icon (Tabler icon name), desc{fa,en} (one sentence for the card), access (public|member), minutes (int), level (beginner|intermediate|advanced), hasExercise (bool), tags{fa:[],en:[]} (3-4 each), engineLink (= slug), concepts (>= 3 lowercase-dash ids), videoUrl (optional), cta{fa,en} (button text for the Studio exercise), cover{alt{fa,en}, desc (Persian scene description, wide banner), prompt (English image prompt ending "navy teal amber palette, no text, 16:7 banner")}. Unknown keys are a build error.') + sec('TASK', `Return ONLY the JSON file (no fence, no commentary).\n${taskHead()}\nKeep "order": ${D.json.order}, keep slug-based engineLink "${D.json.engineLink || D.slug}".\nPersian lesson headings, for context:\n${heads}`); }, onResult: (t) => { try { const j = JSON.parse(t); j.order = D.json?.order ?? j.order; D.json = j; jsonBox.value = pretty(j); refresh(); } catch { toast('JSON معتبر نیست', true); } } });
	const doStage = async () => {
		try {
			need(); const errs = R.validate('lesson', D.json); if (errs.length) throw new Error('داده‌ی درس خطا دارد'); if (!D.fa || !D.en) throw new Error('هر دو MDX لازم است');
			if (hasMdx() && !D.overwrite) throw new Error('این درس MDX دارد؛ تیک جایگزینی را بزنید');
			stage(`src/data/lessons/${D.pid}/${D.slug}.json`, pretty(D.json)); stage(mdxPath('fa', D.pid, D.slug), D.fa.endsWith('\n') ? D.fa : D.fa + '\n'); stage(mdxPath('en', D.pid, D.slug), D.en.endsWith('\n') ? D.en : D.en + '\n');
			for (const lang of ['fa', 'en']) { const wp = `public/worksheets/${D.pid}/${D.slug}-${lang}.html`; if (exists(wp)) continue; const tpl = await readText(`scripts/templates/worksheet.${lang}.html`); if (tpl) stage(wp, tpl.replaceAll('{{TITLE}}', D.json.title[lang]).replaceAll('{{REF}}', `${D.pid}/${D.slug}-${lang}`)); }
			toast('۵ فایل (داده + دو MDX + دو ورک‌شیت) به صف اضافه شد → «بازبینی و Push»');
		} catch (e) { toast(e.message, true); }
	};
	m.replaceChildren(h('h2', {}, 'درس جدید'), h('p', { class: 'mut' }, 'مسیر کار: مشخصات → آماده‌سازی → سه پرامپت (کپی/تولید) → بنچمارک ≥ ۹۵ → صف تغییرات. درس‌های «coming soon» (فقط JSON) در فهرست slug پیشنهاد می‌شوند.'),
		h('div', { class: 'card' }, h('div', { class: 'row' }, h('label', {}, 'مسیر'), pidSel), h('div', { class: 'row' }, h('label', {}, 'slug'), inp('slug', 'job-income', { list: 'planned', cls: 'ltr' }), dl),
			h('div', { class: 'row' }, h('label', {}, 'عنوان fa / en'), inp('fatitle', 'عنوان کوتاه فارسی'), inp('entitle', 'Short English title', { cls: 'ltr' })),
			h('div', { class: 'row' }, h('label', {}, 'دسترسی / دقیقه / آیکن'), (() => { const s = h('select', { onchange: (e) => (D.access = e.target.value) }, h('option', {}, 'public'), h('option', {}, 'member'), h('option', {}, 'premium')); s.value = D.access; return s; })(), inp('minutes', '30', { type: 'number' }), inp('icon', 'book', { cls: 'ltr' })),
			h('div', { class: 'row' }, h('label', {}, 'بریف (مخاطب، تصمیم، مثال‌ها)'), h('textarea', { rows: 3, value: D.brief, oninput: (e) => (D.brief = e.target.value) })),
			h('button', { class: 'b', onclick: () => prepare().catch((e) => toast(e.message, true)) }, '۰) آماده‌سازی داده‌ی درس')),
		state, h('details', {}, h('summary', {}, 'ویرایش مستقیم JSON درس'), jsonBox), p1, p2, p3, score,
		h('div', { class: 'row' }, h('button', { class: 'b', onclick: doStage }, 'افزودن به صف تغییرات')));
	if (D.json) { jsonBox.value = pretty(D.json); refresh(); }
};

// ---------------- Enrich an existing lesson ----------------
const ACTIONS = {
	fix: ['رفع کاستی‌های بنچمارک', (ctx) => `Fix EVERY benchmark shortfall listed below with minimal, natural additions; keep everything that already passes. Shortfalls:\n${ctx.notes.map((n) => '- ' + n).join('\n') || '- (none reported; improve clarity and depth lightly)'}`],
	extend: ['گسترش متن تا حد هدف', (ctx) => `Extend the lesson to reach ${target(ctx.lang)} of visible text WITHOUT padding: deepen explanations, add concrete local examples, add a short story, keep all ids and the section count/order unchanged.`],
	ask: ['افزودن پرسش‌های Ask', () => 'Add 2-3 more Ask components (mix of poll and quiz; every quiz option has a "why"), with NEW unique ids using the lesson prefix, placed after the sections they test. Keep everything else byte-identical.'],
	thinkmission: ['افزودن Think / Mission / Spoiler', () => 'Add what is missing among Think (with an answer slot), Spoiler and a Mission of >= 5 verb-first items; reuse existing ids where components exist, new ids otherwise.'],
	example: ['مثال عددی / افسانه / هشدار', () => 'Add a numeric worked example Callout (illustrative numbers, labelled so), a myth Callout correcting a real belief and a warning Callout, where they fit best.'],
	sources: ['تکمیل منابع', (ctx) => `Rewrite the "## ${ctx.lang === 'fa' ? 'منابع' : 'Sources'}" section: >= 5 references you are SURE exist (title, author/organisation, year), no invented URLs, each one line starting with "- ". The owner will verify them.`],
	twin: ['ساخت/همگام‌سازی همتای زبان دیگر', (ctx) => `Produce the ${ctx.lang === 'fa' ? 'ENGLISH' : 'PERSIAN'} twin of this file: identical import block, IDENTICAL ids for Ask/Think/Mission/Cards, same number and order of "##" sections, equivalent meaning (not word-for-word), ${target(ctx.lang === 'fa' ? 'en' : 'fa')}.`],
	worksheet: ['طراحی ورک‌شیت تعاملی (HTML)', (ctx) => `Design the interactive worksheet (full HTML file) for this lesson in ${ctx.lang === 'fa' ? 'Persian (RTL)' : 'English'}. Start from the template and the sample pattern below: keep <body data-fc-ws="${ctx.pid}/${ctx.slug}-${ctx.lang}">, <script src="/fc-sdk.js" defer>, data-fc fields, data-fc-band/labels for levels, <output data-expr> totals, print button. Raw amounts never leave the device. Output ONLY the HTML.`],
	custom: ['دستور دلخواه', (ctx) => ctx.custom || '(write your instruction)'],
};
let E = { key: '', lang: 'fa', act: 'fix', custom: '', out: '' };
VIEWS.enrich = async (m) => {
	const all = await allLessons(); const keys = Object.keys(all).filter((k) => exists(mdxPath('fa', ...k.split('/')))).sort();
	if (!keys.length) { m.replaceChildren(h('p', {}, 'درسی با MDX پیدا نشد.')); return; }
	if (!E.key) E.key = keys[0];
	const sel = h('select', { onchange: () => { E.key = sel.value; go('enrich'); } }, keys.map((k) => h('option', { value: k }, k))); sel.value = E.key;
	const lg = h('select', { onchange: () => { E.lang = lg.value; go('enrich'); } }, h('option', { value: 'fa' }, 'fa'), h('option', { value: 'en' }, 'en')); lg.value = E.lang;
	const ac = h('select', { onchange: () => { E.act = ac.value; go('enrich'); } }, Object.entries(ACTIONS).map(([k, v]) => h('option', { value: k }, v[0]))); ac.value = E.act;
	const [pid, slug] = E.key.split('/'); const topic = all[E.key];
	const other = E.lang === 'fa' ? 'en' : 'fa';
	const cur = (await readText(mdxPath(E.lang, pid, slug))) || ''; const oth = (await readText(mdxPath(other, pid, slug))) || '';
	const before = R.scoreLesson(E.lang === 'fa' ? cur : oth, E.lang === 'fa' ? oth : cur, topic);
	const isTwin = E.act === 'twin', isWs = E.act === 'worksheet';
	const outPath = isWs ? `public/worksheets/${pid}/${slug}-${E.lang}.html` : isTwin ? mdxPath(other, pid, slug) : mdxPath(E.lang, pid, slug);
	const res = h('div', {}); let pending = '';
	const onResult = async (t) => {
		pending = t; res.replaceChildren();
		if (isWs) { const errs = []; if (!/data-fc-ws=/.test(t)) errs.push({ path: 'html', msg: 'data-fc-ws در body نیست' }); if (!/\/fc-sdk\.js/.test(t)) errs.push({ path: 'html', msg: 'اسکریپت /fc-sdk.js نیست' }); if (!/data-fc=/.test(t)) errs.push({ path: 'html', msg: 'هیچ فیلد data-fc ندارد' }); res.append(errList(errs) || h('p', { class: 'ok' }, 'ساختار ورک‌شیت معتبر است'));
		} else { const fa = (isTwin ? E.lang === 'fa' ? cur : t : E.lang === 'fa' ? t : oth), en = (isTwin ? E.lang === 'fa' ? t : cur : E.lang === 'fa' ? oth : t); res.append(scoreView(R.scoreLesson(fa, en, topic))); }
		res.append(h('div', { class: 'row' }, h('button', { class: 'b', onclick: () => { stage(outPath, t.endsWith('\n') ? t : t + '\n'); toast(`${outPath} به صف اضافه شد`); } }, `افزودن به صف: ${outPath}`)));
	};
	const box = promptBox({ title: `پرامپت: ${ACTIONS[E.act][0]}`, rows: 10, build: async () => {
		const ctx = { lang: E.lang, pid, slug, custom: E.custom, notes: [...(E.lang === 'fa' ? before.fa : before.en)?.notes || []] };
		let extra = '';
		if (isWs) extra = sec('WORKSHEET TEMPLATE', (await readText(`scripts/templates/worksheet.${E.lang}.html`)) || '') + sec('SAMPLE PATTERN (live totals)', (await readText(`public/worksheets/resilience/income-shock-${E.lang}.html`)) || '');
		return PRE + (await rulesBlock(null)) + extra + sec(`CURRENT ${E.lang.toUpperCase()} FILE (${mdxPath(E.lang, pid, slug)})`, cur) + (oth && !isWs ? sec(`${other.toUpperCase()} TWIN (reference; keep ids identical)`, oth) : '') + sec('LESSON DATA', JSON.stringify(topic)) + sec('TASK', `${ACTIONS[E.act][1](ctx)}\n${isWs ? '' : 'Return the COMPLETE updated file (starting with the --- line), no fence, no commentary. Keep imports, ids and the benchmark-passing parts intact.'}`);
	}, onResult });
	m.replaceChildren(h('h2', {}, 'بهبود درس موجود'), h('div', { class: 'card' }, h('div', { class: 'row' }, h('label', {}, 'درس'), sel, h('label', {}, 'زبان فایل'), lg), h('div', { class: 'row' }, h('label', {}, 'کار'), ac),
		E.act === 'custom' ? h('textarea', { rows: 3, value: E.custom, oninput: (e) => (E.custom = e.target.value) }) : null,
		h('p', { class: 'mut' }, `الان: fa ${before.tf} · en ${before.te} · خروجی در ${outPath} جایگزین می‌شود.`)), scoreView(before), box, res);
};

// ---------------- New path ----------------
VIEWS.path = async (m) => {
	const courses = await readJSON('src/data/courses.json'); const f = {};
	const inp = (k, ph, cls) => (f[k] = h('input', { placeholder: ph, class: cls || '' }));
	const colors = h('select', {}, ['teal', 'amber', 'coral'].map((c) => h('option', {}, c)));
	const out = h('div', {});
	const add = () => {
		const p = { id: f.id.value.trim(), icon: f.icon.value.trim() || 'map', color: colors.value, title: { fa: f.tfa.value, en: f.ten.value }, desc: { fa: f.dfa.value, en: f.den.value }, cover: { alt: { fa: f.afa.value || f.tfa.value, en: f.aen.value || f.ten.value }, desc: f.cd.value || 'TODO توضیح صحنه‌ی کاور', prompt: f.cp.value || 'wide flat vector illustration, TODO, navy teal amber palette, no text' } };
		const next = clone(courses); next.paths.push(p); const errs = R.validate('courses', next); out.replaceChildren(errList(errs)); if (errs.length) return;
		stage('src/data/courses.json', pretty(next)); stage(`src/data/lessons/${p.id}/.gitkeep`, ''); toast('مسیر به صف اضافه شد. بعد از Push، بیلد خودکار صفحه‌ی مسیر را می‌سازد (prebuild)');
	};
	m.replaceChildren(h('h2', {}, 'مسیر جدید'), h('p', { class: 'mut' }, `مسیرهای فعلی: ${courses.paths.map((p) => p.id).join('، ')}. صفحه‌ی مسیر و کاور تصویر از روی داده ساخته می‌شود (npm run sync / prebuild).`),
		h('div', { class: 'card' }, ...[['id', 'شناسه (مثلاً retirement)', inp('id', 'retirement', 'ltr')], ['آیکن', 'Tabler icon', inp('icon', 'map', 'ltr')], ['رنگ', '', colors], ['عنوان fa', '', inp('tfa', 'عنوان')], ['عنوان en', '', inp('ten', 'Title', 'ltr')], ['توضیح fa', '', inp('dfa', 'یک جمله')], ['توضیح en', '', inp('den', 'One sentence', 'ltr')], ['alt کاور fa/en', '', inp('afa', 'متن جایگزین')], ['', '', inp('aen', 'cover alt', 'ltr')], ['صحنه‌ی کاور', '', inp('cd', 'توضیح صحنه')], ['prompt کاور', '', inp('cp', 'English prompt', 'ltr')]].map(([l, , el]) => h('div', { class: 'row' }, h('label', {}, l), el)), h('button', { class: 'b', onclick: add }, 'افزودن مسیر به صف')), out);
};

// ---------------- Data editors ----------------
const FILES = () => Object.keys(S.tree).filter((p) => /^src\/data\/[^/]+\.json$/.test(p) || /^src\/data\/(lessons|packages|activities)\/[^/]+\/[^/]+\.json$/.test(p)).sort();
let curFile = '';
// U8: create a new package or activity manifest from a template (staged like any other edit; nothing is written until the commit)
function newFileBox(files) {
	const kind = h('select', {}, h('option', { value: 'package' }, 'پکیج جدید'), h('option', { value: 'worksheet' }, 'فعالیت: کاربرگ'), h('option', { value: 'game' }, 'فعالیت: بازی'), h('option', { value: 'simulation' }, 'فعالیت: شبیه‌سازی'));
	const pth = h('input', { value: 'resilience', class: 'ltr', placeholder: 'مسیر (path id)' }), id = h('input', { class: 'ltr', placeholder: 'شناسه (lowercase-dash)' }), fa = h('input', { dir: 'rtl', placeholder: 'عنوان فارسی' }), en = h('input', { class: 'ltr', placeholder: 'English title' }), les = h('input', { class: 'ltr', placeholder: 'درس‌ها (فقط پکیج): a,b' });
	const msg = h('p', {});
	const mk = h('button', { class: 'b sec', onclick: () => {
		const k = kind.value, P = pth.value.trim(), I = id.value.trim();
		if (!/^[a-z0-9-]+$/.test(P) || !/^[a-z0-9-]+$/.test(I) || !fa.value.trim() || !en.value.trim()) { msg.textContent = 'مسیر و شناسه (حروف کوچک/عدد/خط تیره) و هر دو عنوان لازم است'; return; }
		const isPkg = k === 'package', file = isPkg ? `src/data/packages/${P}/${I}.json` : `src/data/activities/${P}/${I}.${k}.json`;
		if (files.includes(file)) { msg.textContent = 'این فایل از قبل هست؛ از فهرست بالا انتخابش کن'; return; }
		const title = { fa: fa.value.trim(), en: en.value.trim() };
		const data = isPkg ? { order: 90, title, status: 'coming-soon', lessons: (les.value.trim() || I).split(',').map((x) => x.trim()).filter(Boolean), parts: [], activities: [], indicators: [] }
			: { version: 1, type: k, status: 'planned', title, measures: [], completion: k === 'game' ? 'game_end' : 'all_required_fields', bands: [], mode: 'fields', storage: 'bands_only' };
		const errs = R.validate(R.kindOf(file), data); if (errs.length) { msg.textContent = errs[0].path + ': ' + errs[0].msg; return; }
		stage(file, pretty(data)); curFile = file; toast('به صف اضافه شد؛ حالا فرم را کامل کن'); go('data');
	} }, 'ساخت و افزودن به صف');
	return h('details', {}, h('summary', {}, 'فایل جدید: پکیج یا فعالیت'), h('div', { class: 'row' }, kind, pth, id), h('div', { class: 'row' }, fa, en, les), h('div', { class: 'row' }, mk), msg);
}
VIEWS.data = async (m) => {
	await loadRepo(); const files = [...new Set([...FILES(), ...Object.keys(S.staged).filter((p) => /^src\/data\/.*\.json$/.test(p))])].sort();
	if (!curFile || !files.includes(curFile)) curFile = files.find((f) => f.includes('behavior')) || files[0];
	const sel = h('select', { onchange: () => { curFile = sel.value; go('data'); } }, files.map((f) => h('option', { value: f }, f.replace('src/data/', '')))); sel.value = curFile;
	const body = h('div', {}); m.replaceChildren(h('h2', {}, 'ویرایش داده‌ها (فرم + اعتبارسنجی)'), h('div', { class: 'row' }, sel), newFileBox(files), body);
	const orig = await readText(curFile); let data = JSON.parse(orig); const kind = R.kindOf(curFile);
	const errBox = h('div', {}), raw = h('textarea', { rows: 16, class: 'ltr', hidden: true }), form = h('div', {}), q = h('input', { placeholder: 'جستجو در فرم…' });
	const siblings = async () => { if (kind !== 'lesson') return []; const pid = curFile.split('/')[3], me = curFile.split('/')[4].replace('.json', ''); const al = await allLessons(); return Object.entries(al).filter(([k, v]) => k.startsWith(pid + '/') && k.split('/')[1] !== me && v.order === data.order).map(([k]) => ({ path: 'order', msg: `هم‌ترتیب با «${k}» است؛ order باید در هر مسیر یکتا باشد` })); };
	let tv; const validate = () => { clearTimeout(tv); tv = setTimeout(async () => { const errs = kind ? R.validate(kind, data) : []; if (!errs.length) errs.push(...(await siblings())); errBox.replaceChildren(errList(errs) || h('p', { class: 'ok' }, kind ? '✓ ساختار معتبر است' : 'این فایل اسکیمای مخصوص ندارد (فقط JSON بودن بررسی می‌شود)'), pretty(data) === orig ? h('span', { class: 'mut' }, 'بدون تغییر') : h('span', { class: 'warn' }, 'تغییر کرده')); stageBtn.disabled = !!errs.length || pretty(data) === orig; }, 120); };
	const stageBtn = h('button', { class: 'b', onclick: () => { stage(curFile, pretty(data)); toast('به صف اضافه شد'); validate(); } }, 'افزودن به صف');
	const draw = () => { form.replaceChildren(); buildNode(form, { root: data }, 'root', curFile.replace('src/data/', ''), 0, () => { raw.value = pretty(data); validate(); }); raw.value = pretty(data); validate(); };
	const rawBtn = h('button', { class: 'b sec', onclick: () => { raw.hidden = !raw.hidden; rawBtn.textContent = raw.hidden ? 'JSON خام' : 'بستن JSON خام'; } }, 'JSON خام');
	const apply = h('button', { class: 'b sec', onclick: () => { try { data = JSON.parse(raw.value); draw(); } catch (e) { toast('JSON معتبر نیست: ' + e.message, true); } } }, 'اعمال JSON خام روی فرم');
	q.addEventListener('input', () => { const t = q.value.trim().toLowerCase(); form.querySelectorAll('[data-s]').forEach((r) => { r.hidden = !!t && !r.dataset.s.includes(t); }); if (t) form.querySelectorAll('details').forEach((d) => (d.open = true)); });
	body.append(h('div', { class: 'row' }, q, rawBtn, apply, stageBtn), errBox, raw, form); draw();
};
// generic recursive form
const hasFa = (s) => /[\u0600-\u06FF]/.test(s);
function buildNode(parent, holder, key, label, depth, onchg) {
	const v = holder[key]; const s = (x) => `${label} ${typeof x === 'string' ? x : ''}`.toLowerCase();
	const row = (el, name) => h('div', { class: 'row', 'data-s': s(name || '') }, h('label', {}, label), el);
	if (typeof v === 'string' || v === null) {
		const long = v && (v.length > 70 || v.includes('\n')); const el = h(long ? 'textarea' : 'input', { value: v ?? '', dir: 'auto', rows: long ? 3 : undefined, oninput: (e) => { holder[key] = e.target.value === '' && v === null ? null : e.target.value; onchg(); } });
		parent.append(row(el, v)); return;
	}
	if (typeof v === 'number') { parent.append(row(h('input', { type: 'number', value: v, oninput: (e) => { holder[key] = e.target.value === '' ? '' : +e.target.value; onchg(); } }))); return; }
	if (typeof v === 'boolean') { parent.append(row(h('input', { type: 'checkbox', checked: v, onchange: (e) => { holder[key] = e.target.checked; onchg(); } }))); return; }
	if (Array.isArray(v)) {
		if (v.every((x) => typeof x === 'string')) { // list of strings: one per line
			parent.append(row(h('textarea', { rows: Math.max(2, v.length + 1), dir: 'auto', value: v.join('\n'), oninput: (e) => { holder[key] = e.target.value.split('\n').map((x) => x.trim()).filter(Boolean); onchg(); } }), v.join(' '))); parent.lastChild.querySelector('label').textContent = label + ' (هر خط یک مورد)'; return;
		}
		const d = h('details', { open: depth < 2, 'data-s': label.toLowerCase() }, h('summary', {}, `${label} (${v.length})`)); parent.append(d);
		const list = h('div', {}); d.append(list);
		const paint = () => { list.replaceChildren(); v.forEach((it, i) => { const name = isObj(it) ? (it.id || it.slug || it.name || it.key || it.title?.fa || it.title || it.label?.fa || '') : String(it); const box = h('details', { 'data-s': JSON.stringify(it).toLowerCase().slice(0, 400) }, h('summary', {}, `#${i + 1} ${typeof name === 'string' ? name.slice(0, 50) : ''} `, h('button', { class: 'b sec', onclick: (e) => { e.preventDefault(); if (confirm('این مورد حذف شود؟')) { v.splice(i, 1); paint(); onchg(); } } }, '×'))); buildNode(box, v, i, `[${i}]`, depth + 1, onchg); list.append(box); }); };
		paint(); d.append(h('button', { class: 'b sec', onclick: () => { const t = v.length ? blank(clone(v[v.length - 1])) : ''; v.push(t); paint(); onchg(); } }, '+ افزودن مورد')); return;
	}
	if (isObj(v)) {
		const ks = Object.keys(v);
		if (ks.length === 2 && ks.includes('fa') && ks.includes('en') && typeof v.fa === 'string' && typeof v.en === 'string') { // paired language record
			const pair = (k) => { const long = v[k].length > 60 || v[k].includes('\n'); return h(long ? 'textarea' : 'input', { value: v[k], dir: k === 'fa' ? 'rtl' : 'ltr', rows: long ? 3 : undefined, placeholder: k, oninput: (e) => { v[k] = e.target.value; onchg(); } }); };
			parent.append(h('div', { class: 'row', 'data-s': `${label} ${v.fa} ${v.en}`.toLowerCase() }, h('label', {}, label), h('div', { class: 'grid2', style: 'flex:1 1 24rem' }, pair('fa'), pair('en')))); return;
		}
		const recordLike = ks.length > 0 && ks.every((k) => isObj(v[k])) && depth <= 1;
		const d = h('details', { open: depth < 1, 'data-s': label.toLowerCase() }, h('summary', {}, `${label}${depth ? ` (${ks.length})` : ''}`)); parent.append(d);
		const inner = h('div', {}); d.append(inner);
		const paint = () => { inner.replaceChildren(); for (const k of Object.keys(v)) { const w = h('div', {}); buildNode(w, v, k, k, depth + 1, onchg); if (recordLike) w.firstChild?.append?.call(w.firstChild, h('button', { class: 'b sec', title: 'حذف کلید', onclick: () => { if (confirm(`«${k}» حذف شود؟`)) { delete v[k]; paint(); onchg(); } } }, '×')); inner.append(w); } };
		paint(); if (recordLike) d.append(h('button', { class: 'b sec', onclick: () => { const n = prompt('نام کلید جدید (انگلیسی، یکتا):'); if (!n) return; if (n in v) return toast('این کلید هست', true); v[n] = blank(clone(v[ks[0]])); paint(); onchg(); } }, '+ کلید جدید'));
	}
}
function blank(x) { if (typeof x === 'string') return ''; if (typeof x === 'number') return 0; if (typeof x === 'boolean') return false; if (Array.isArray(x)) return x.map(blank); if (isObj(x)) { for (const k in x) x[k] = blank(x[k]); } return x; }

// ---------------- Images ----------------
VIEWS.images = async (m) => {
	await loadRepo(); const courses = await readJSON('src/data/courses.json'); const imgs = (await readJSON('src/data/images.json')) || []; const all = await allLessons();
	const slots = [...imgs.map((i) => ({ name: i.name, w: i.w, h: i.h, desc: i.desc, prompt: i.prompt, where: i.where })),
		...courses.paths.filter((p) => p.cover).map((p) => ({ name: `paths/${p.id}-cover`, w: 960, h: 600, desc: p.cover.desc, prompt: p.cover.prompt, where: `کارت مسیر ${p.title.fa}` })),
		...Object.entries(all).filter(([, v]) => v.cover).map(([k, v]) => ({ name: `lessons/${k}-cover`, w: 1280, h: 560, desc: v.cover.desc, prompt: v.cover.prompt, where: `بالای درس ${v.title.fa}` }))];
	const q = h('input', { placeholder: 'جستجو…' }); const list = h('div', {});
	const rowFor = (s) => {
		const p = `public/images/${s.name}.webp`; const st = S.staged[p]; const has = !!S.tree[p];
		const prev = h('div', {}); if (st) prev.append(h('img', { src: 'data:image/webp;base64,' + st.b64 }));
		const file = h('input', { type: 'file', accept: 'image/*', onchange: async (e) => {
			const f = e.target.files[0]; if (!f) return;
			try { const bmp = await createImageBitmap(f); const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const x = c.getContext('2d'); const k = Math.max(s.w / bmp.width, s.h / bmp.height); const dw = bmp.width * k, dh = bmp.height * k; x.drawImage(bmp, (s.w - dw) / 2, (s.h - dh) / 2, dw, dh);
				const b = await new Promise((r) => c.toBlob(r, 'image/webp', 0.86)); const buf = new Uint8Array(await b.arrayBuffer()); let bin = ''; buf.forEach((v) => (bin += String.fromCharCode(v))); stage(p, btoa(bin), true); toast(`${p} (${Math.round(buf.length / 1024)}KB) به صف اضافه شد`); go('images'); } catch (er) { toast('تبدیل تصویر نشد: ' + er.message, true); }
		} });
		return h('div', { class: 'card slot', 'data-s': `${s.name} ${s.where}`.toLowerCase() }, h('div', { style: 'flex:1 1 20rem' }, h('b', { class: 'ltr' }, s.name), ' ', h('span', { class: 'tag' }, `${s.w}×${s.h} webp`), ' ', st ? h('span', { class: 'tag new' }, 'در صف') : has ? h('span', { class: 'ok' }, '✓ موجود') : h('span', { class: 'warn' }, '— ندارد'), h('div', { class: 'mut' }, s.where), h('div', {}, s.desc), h('div', { class: 'row' }, h('button', { class: 'b sec', onclick: () => navigator.clipboard.writeText(s.prompt).then(() => toast('پرامپت تصویر کپی شد')) }, 'کپی پرامپت'), file), h('div', { class: 'mut' }, 'تصویر انتخابی برش مرکزی می‌خورد و به webp همین اندازه تبدیل می‌شود.')), prev);
	};
	list.append(...slots.map(rowFor));
	q.addEventListener('input', () => list.querySelectorAll('[data-s]').forEach((r) => { r.hidden = !!q.value && !r.dataset.s.includes(q.value.toLowerCase()); }));
	m.replaceChildren(h('h2', {}, `تصاویر (${slots.length} جایگاه)`), q, list);
};

// ---------------- Review + push ----------------
function lineDiff(a, b) {
	const A = a.split('\n'), B = b.split('\n'); let s = 0; while (s < A.length && s < B.length && A[s] === B[s]) s++;
	let ea = A.length, eb = B.length; while (ea > s && eb > s && A[ea - 1] === B[eb - 1]) { ea--; eb--; }
	const x = A.slice(s, ea), y = B.slice(s, eb), n = x.length, mm = y.length; const ops = A.slice(0, s).map((t) => [' ', t]);
	if (n * mm > 2.5e6) { x.forEach((t) => ops.push(['-', t])); y.forEach((t) => ops.push(['+', t])); } else {
		const w = mm + 1, dp = new Uint32Array((n + 1) * w);
		for (let i = n - 1; i >= 0; i--) for (let j = mm - 1; j >= 0; j--) dp[i * w + j] = x[i] === y[j] ? dp[(i + 1) * w + j + 1] + 1 : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
		let i = 0, j = 0; while (i < n && j < mm) { if (x[i] === y[j]) { ops.push([' ', x[i]]); i++; j++; } else if (dp[(i + 1) * w + j] >= dp[i * w + j + 1]) ops.push(['-', x[i++]]); else ops.push(['+', y[j++]]); } while (i < n) ops.push(['-', x[i++]]); while (j < mm) ops.push(['+', y[j++]]);
	}
	A.slice(ea).forEach((t) => ops.push([' ', t])); return ops;
}
function diffView(oldT, newT) {
	const ops = lineDiff(oldT ?? '', newT), keep = new Set(); ops.forEach(([t], i) => { if (t !== ' ') for (let k = i - 2; k <= i + 2; k++) keep.add(k); });
	const el = h('div', { class: 'diff' }); let gap = false; ops.forEach(([t, x], i) => { if (!keep.has(i)) { if (!gap) el.append(h('div', { class: 'g' }, '…')); gap = true; return; } gap = false; el.append(h('div', { class: t === '+' ? 'a' : t === '-' ? 'd' : '' }, (t === ' ' ? '  ' : t + ' ') + x)); });
	return el;
}
VIEWS.review = async (m) => {
	const paths = Object.keys(S.staged).sort();
	if (!paths.length) { m.replaceChildren(h('h2', {}, 'بازبینی و Push'), h('p', { class: 'mut' }, 'صف تغییرات خالی است.')); return; }
	await loadRepo();
	const msg = h('input', { value: `studio: update ${paths.length} file(s)` }); const mode = h('select', {}, h('option', { value: 'direct' }, SERVER() ? 'commit روی سرور + build' : `commit مستقیم روی ${S.cfg.gh.branch}`), ...(SERVER() ? [] : [h('option', { value: 'pr' }, 'شاخه‌ی جدید + Pull Request')]));
	const out = h('div', {});
	const rows = paths.map((p) => { const st = S.staged[p]; const isNew = !S.tree[p]; const d = h('div', {}); let shown = false;
		return h('div', { class: 'card' }, h('div', { class: 'row' }, h('span', { class: `tag ${isNew ? 'new' : 'mod'}` }, isNew ? 'جدید' : 'تغییر'), h('b', { class: 'ltr' }, p), h('span', { class: 'mut' }, st.bin ? `باینری ${Math.round(st.size / 1024)}KB` : `${st.content.length} نویسه`),
			!st.bin ? h('button', { class: 'b sec', onclick: async () => { shown = !shown; d.replaceChildren(); if (shown) d.append(diffView(isNew ? '' : await originalText(p), st.content)); } }, 'diff') : null,
			h('button', { class: 'b sec', onclick: () => { delete S.staged[p]; saveStaged(); go('review'); } }, 'حذف از صف')), d); });
	const push = h('button', { class: 'b', onclick: async () => {
		push.disabled = true; out.replaceChildren(h('p', {}, 'در حال Push…'));
		if (SERVER()) { try {
			const r = await srv('/commit', { method: 'POST', body: JSON.stringify({ message: msg.value, files: paths.map((p) => { const st = S.staged[p]; return st.bin ? { path: p, b64: st.b64 } : { path: p, content: st.content }; }) }) });
			S.hist.unshift({ t: new Date().toISOString(), msg: msg.value, files: paths, sha: r.sha || '', url: '', branch: 'server', mode: 'server' }); LS.set('fcs:hist', S.hist.slice(0, 100));
			S.staged = {}; saveStaged(); S.tree = null; const st = h('p', { class: 'mut' }, r.unchanged ? 'تغییری نبود (محتوا یکسان است).' : 'commit شد؛ build شروع شد…'); out.replaceChildren(st);
			for (let k = 0; k < 120 && r.sha; k++) { await new Promise((z) => setTimeout(z, 2500)); const b = await srv('/build'); if (b.state === 'ok') { st.className = 'ok'; st.textContent = '✓ commit شد و build موفق بود؛ سایت به‌روز شد (اگر دیپلوی در دستور build است).'; break; } if (b.state === 'failed') { st.className = 'bad'; st.textContent = 'build ناموفق (کد ' + b.exit + '):\n' + b.tail.slice(-600); break; } }
			toast('انجام شد');
		} catch (e) { out.replaceChildren(h('p', { class: 'bad' }, e.message)); push.disabled = false; } return; }
		try {
			const br = S.cfg.gh.branch; const ref = await gh(`/git/ref/heads/${encodeURIComponent(br)}`); const base = ref.object.sha; const baseC = await gh(`/git/commits/${base}`);
			const tree = []; for (const p of paths) { const st = S.staged[p]; const b = await gh('/git/blobs', { method: 'POST', body: JSON.stringify(st.bin ? { content: st.b64, encoding: 'base64' } : { content: st.content, encoding: 'utf-8' }) }); tree.push({ path: p, mode: '100644', type: 'blob', sha: b.sha }); }
			const t = await gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: baseC.tree.sha, tree }) });
			const c = await gh('/git/commits', { method: 'POST', body: JSON.stringify({ message: msg.value, tree: t.sha, parents: [base] }) });
			let url = '', where = br;
			if (mode.value === 'pr') { where = 'studio/' + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, ''); await gh('/git/refs', { method: 'POST', body: JSON.stringify({ ref: `refs/heads/${where}`, sha: c.sha }) }); const pr = await gh('/pulls', { method: 'POST', body: JSON.stringify({ title: msg.value, head: where, base: br, body: `Files:\n${paths.map((p) => '- ' + p).join('\n')}` }) }); url = pr.html_url; }
			else { await gh(`/git/refs/heads/${encodeURIComponent(br)}`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha }) }); url = `https://github.com/${S.cfg.gh.repo}/commit/${c.sha}`; }
			S.hist.unshift({ t: new Date().toISOString(), msg: msg.value, files: paths, sha: c.sha, url, branch: where, mode: mode.value }); LS.set('fcs:hist', S.hist.slice(0, 100));
			S.staged = {}; saveStaged(); S.tree = null; out.replaceChildren(h('p', { class: 'ok' }, '✓ انجام شد: ', h('a', { href: url, target: '_blank', rel: 'noopener' }, url))); toast('Push شد');
		} catch (e) { out.replaceChildren(h('p', { class: 'bad' }, e.message)); push.disabled = false; }
	} }, SERVER() ? 'ذخیره روی سرور و build' : 'Push به GitHub');
	m.replaceChildren(h('h2', {}, `بازبینی و Push (${paths.length} فایل)`), ...rows, h('div', { class: 'card' }, h('div', { class: 'row' }, h('label', {}, 'پیام commit'), msg), h('div', { class: 'row' }, h('label', {}, 'روش'), mode), h('p', { class: 'mut' }, 'اگر میزبان شما با هر push روی شاخه‌ی اصلی دیپلوی می‌کند، حالت PR امن‌تر است. قبل از انتشار، منابع هر درس را خودتان راستی‌آزمایی کنید.'), h('div', { class: 'row' }, push, h('button', { class: 'b red', onclick: () => { if (confirm('کل صف پاک شود؟')) { S.staged = {}; saveStaged(); go('review'); } } }, 'خالی کردن صف')), out));
};

// ---------------- History ----------------
VIEWS.history = (m) => m.replaceChildren(h('h2', {}, 'تاریخچه‌ی Pushها'), S.hist.length ? S.hist.map((x) => h('div', { class: 'card' }, h('b', {}, x.msg), h('div', { class: 'mut' }, `${new Date(x.t).toLocaleString('fa-IR')} · ${x.mode === 'pr' ? 'PR ' + x.branch : x.branch} · ${x.files.length} فایل`), h('a', { href: x.url, target: '_blank', rel: 'noopener' }, x.url), h('details', {}, h('summary', {}, 'فایل‌ها'), h('ul', { class: 'ltr' }, x.files.map((f) => h('li', {}, f)))))) : h('p', { class: 'mut' }, 'هنوز چیزی Push نشده است (فقط در این مرورگر ثبت می‌شود).'));

renderNav(); go(connected() ? 'lesson' : 'settings');
})();
