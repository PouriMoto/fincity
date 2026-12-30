// G1: standard check for every HTML game in public/games (CI: part of verify). New-standard games carry a JSON block #fc-game; legacy games only get warnings.
import fs from 'node:fs';
import path from 'node:path';
const C = JSON.parse(fs.readFileSync('src/data/competency.json', 'utf8')), indIds = new Set(C.indicators.map((i) => i.id));
const MECH = ['classify', 'branching', 'timed', 'predict', 'resources']; const BUDGET = 150 * 1024;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name === 'index.html' ? [path.join(d, e.name)] : []));
let bad = 0, warn = 0; const err = (f, m) => { console.log(`FAIL ${f}: ${m}`); bad++; }; const w = (f, m) => { console.log(`warn ${f}: ${m}`); warn++; };
const files = fs.existsSync('public/games') ? walk('public/games') : [];
for (const f of files) {
	const s = fs.readFileSync(f, 'utf8'); const rel = path.relative('public/games', f);
	if (Buffer.byteLength(s) > BUDGET) err(rel, `over size budget (${BUDGET} bytes)`);
	if (/(src|href)=["']https?:\/\//i.test(s) || /url\(\s*["']?https?:/i.test(s)) err(rel, 'external URL (games must work offline)');
	if (!/<script src="\/fc-sdk\.js"/.test(s)) err(rel, 'must load /fc-sdk.js');
	if (/\b(localStorage|sessionStorage|XMLHttpRequest|eval\(|new Function|document\.cookie)\b|[^.\w]fetch\(/.test(s.replace(/<script type="application\/json"[\s\S]*?<\/script>/, ''))) err(rel, 'forbidden API (use FC.* only; no storage/network/eval)');
	if (!/name="viewport"/.test(s)) err(rel, 'missing viewport meta');
	const m = s.match(/<script type="application\/json" id="fc-game">([\s\S]*?)<\/script>/);
	if (!m) { w(rel, 'legacy game (no #fc-game block): migrate in a G-session'); continue; }
	let g; try { g = JSON.parse(m[1]); } catch (e) { err(rel, `#fc-game is not valid JSON: ${e.message}`); continue; }
	if (!MECH.includes(g.mechanic)) err(rel, `mechanic must be one of ${MECH}`);
	if (!/^[a-z0-9-]+\.[a-z0-9-]+\.game$/.test(g.id || '')) err(rel, 'id must be <path>.<slug>.game');
	if (!Array.isArray(g.indicators) || g.indicators.length < 1 || g.indicators.length > 3) err(rel, '1-3 indicators required');
	for (const i of g.indicators || []) if (!indIds.has(i)) err(rel, `unknown indicator ${i}`);
	if (!['knowledge', 'attitude'].includes(g.evidence)) err(rel, 'evidence must be knowledge or attitude (behavior is self-reported elsewhere)');
	const manifest = `src/data/activities/${(g.id || '').split('.')[0]}/${(g.id || '').split('.')[1]}.game.json`;
	if (!fs.existsSync(manifest)) err(rel, `activity manifest missing: ${manifest}`);
	else { const a = JSON.parse(fs.readFileSync(manifest, 'utf8')); for (const i of g.indicators || []) if (!(a.measures || []).includes(i)) err(rel, `manifest measures lacks ${i}`); }
	const opts = (g.options || []).map((o) => o.id); if (opts.length < 2 || opts.length > 4) err(rel, '2-4 options');
	if (!g.shells || !g.shells.default) err(rel, 'shells.default required');
	for (const [name, rounds] of Object.entries(g.shells || {})) {
		if (!/^[a-z_]+$/.test(name)) err(rel, `bad shell name ${name}`);
		if (rounds.length < 5 || rounds.length > 12) err(rel, `shell ${name}: 5-12 rounds (5-10 min loop)`);
		rounds.forEach((r, k) => { if (!r.t?.fa || !r.t?.en || !r.why?.fa || !r.why?.en) err(rel, `shell ${name} round ${k + 1}: fa/en text and why required`); if (!opts.includes(r.a)) err(rel, `shell ${name} round ${k + 1}: answer not an option`); });
	}
	for (const lang of ['fa', 'en']) for (const k of ['title', 'goal', 'start', 'next', 'finish', 'res_high', 'res_mid', 'res_low']) if (!g.strings?.[lang]?.[k]) err(rel, `strings.${lang}.${k} missing`);
	for (const o of g.options || []) if (!o.label?.fa || !o.label?.en || !o.tip?.fa || !o.tip?.en) err(rel, `option ${o.id}: label and tip in fa/en`);
	console.log(`ok   ${rel} (${g.mechanic}, ${g.indicators.join('+')}, shells: ${Object.keys(g.shells).join(',')})`);
}
console.log(`games checked: ${files.length}, warnings: ${warn}`); process.exit(bad ? 1 : 0);
