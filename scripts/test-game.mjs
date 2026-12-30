// G1: plays the sample game in jsdom with the REAL fc-sdk.js and checks the event contract (bands/flags/small ints only, one session, replay = new session).
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const sdk = fs.readFileSync('public/fc-sdk.js', 'utf8'), file = 'public/games/resilience/behavior/index.html', html = fs.readFileSync(file, 'utf8');
const cfg = JSON.parse(html.match(/id="fc-game">([\s\S]*?)<\/script>/)[1]);
const engine = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).pop();
const boot = (query) => { const dom = new JSDOM(html.replace('<script src="/fc-sdk.js"></script>', ''), { url: 'http://localhost/games/resilience/behavior/index.html' + query, runScripts: 'outside-only', pretendToBeVisual: true }); dom.window.eval(sdk); dom.window.eval(engine); return dom.window; };
const click = (w, sel) => { const b = w.document.querySelector(sel); if (!b) throw new Error('missing ' + sel); b.click(); };
const play = (w, rounds, correct) => { click(w, 'button.go'); rounds.forEach((r) => { const other = cfg.options.find((o) => o.id !== r.a).id; click(w, `button.opt[data-o="${correct ? r.a : other}"]`); click(w, 'button.go'); }); };
const q = (w) => JSON.parse(w.localStorage.getItem('fc:queue') || '[]');
// run 1: all correct, fa
let w = boot('?lang=fa'); const R = cfg.shells.default; play(w, R, true);
let ev = q(w), names = ev.map((e) => e.e);
ok(w.document.querySelector('h2').textContent.includes('۶'), 'result screen shows 6 of 6 (Persian digits)');
ok(names.includes('game_activity_start') && names.includes('game_activity_complete') && names.includes('game_end') && names.includes('game_start'), 'lifecycle events emitted');
ok(names.filter((n) => n === 'game_step').length === R.length, 'one step event per round');
ok(names.filter((n) => n === 'game_field_filled').length === R.length, 'one answer event per round (fixed-list choice)');
const res = JSON.parse(w.localStorage.getItem('fc:game:resilience/behavior'));
ok(res && res.done === true && res.a === 'resilience.behavior.game' && res.bands?.result === 'high' && res.correct === 6, 'result stored: done, activity id, band high, small int');
const sids = new Set(ev.map((e) => e.d.sid).filter(Boolean)); ok(sids.size === 1, 'single session id for the whole run');
const strs = ev.flatMap((e) => Object.values(e.d)).filter((v) => typeof v === 'string');
ok(strs.every((s) => s.length <= 40 && !/\s/.test(s)), 'no free text in any event');
ok(ev.every((e) => e.e.startsWith('game_')), 'all events prefixed game_');
const picks = ev.filter((e) => e.e === 'game_field_filled').map((e) => e.d.choice); ok(picks.every((c) => cfg.options.some((o) => o.id === c)), 'answers are option ids only');
// replay -> new session
click(w, 'button:not(.go)'); // "play again"
ok(w.FC.session.get()?.done === false && !sids.has(w.FC.session.get().sid), 'replay starts a new session');
// run 2: all wrong -> low
w = boot('?lang=en'); play(w, R, false);
const r2 = JSON.parse(w.localStorage.getItem('fc:game:resilience/behavior')); ok(r2.bands.result === 'low' && r2.correct === 0, 'all wrong -> band low, score 0');
ok(w.document.documentElement.dir === 'ltr' && w.document.querySelector('h2').textContent.startsWith('0'), 'en: ltr, western digits');
ok(w.document.body.textContent.includes('No problem'), 'low band message is encouraging, no shame');
// shell
w = boot('?lang=fa&shell=freelancers'); ok(cfg.shells.freelancers.length === 6 && w.document.querySelector('button.go'), 'freelancers shell loads');
w = boot('?lang=fa&shell=nope'); play(w, R, true); ok(JSON.parse(w.localStorage.getItem('fc:game:resilience/behavior')).correct === 6, 'unknown shell falls back to default');
process.exit(bad ? 1 : 0);
