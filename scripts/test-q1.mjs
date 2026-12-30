// Q1 checks: scoring, popup rule, phone check, quiz data, built pages and suggested links.
import fs from 'node:fs';
import { QuizSchema } from '../src/data/schema.mjs';
import { scoreQuiz, shouldShowPopup, normPhone } from '../src/lib/quiz.mjs';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const Q = QuizSchema.parse(JSON.parse(fs.readFileSync('src/data/quiz.json', 'utf8')));
ok(Q.questions.every((q) => new Set(q.options.map((o) => o.type)).size === 4), 'every question has one option per type');
const n = Q.questions.length, all = (k) => Array(n).fill(k);
ok(scoreQuiz(Q.questions, all(0)).type === 'saver' && scoreQuiz(Q.questions, all(3)).type === 'giver', 'uniform answers -> that type');
ok(scoreQuiz(Q.questions, [0, null, 0, 0, 0, 0]) === null, 'incomplete -> no result');
const tie = scoreQuiz(Q.questions, [0, 0, 0, 1, 1, 1]);
ok(tie.type === 'spender', 'tie goes to the type picked last');
const ch = [0, 0, 0, 0, 0, 0]; ch[0] = 2; ok(scoreQuiz(Q.questions, ch).type === 'saver', 'changing one answer recomputes');
const base = { isMember: false, dismissed: false, lessonStarted: false, onQuiz: false, presenceMs: 15000 };
ok(shouldShowPopup(base), 'popup shows at 15s');
ok(!shouldShowPopup({ ...base, presenceMs: 14999 }), 'not before 15s');
for (const k of ['isMember', 'dismissed', 'lessonStarted', 'onQuiz']) ok(!shouldShowPopup({ ...base, [k]: true }), `popup hidden when ${k}`);
ok(normPhone('۰۹۱۲۳۴۵۶۷۸۹') === '09123456789' && normPhone('+98 912 345 6789') === '09123456789' && !normPhone('12345') && !normPhone('02112345678'), 'phone normalisation');
const pg = (f) => fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
for (const l of ['fa', 'en']) {
	ok(pg(`dist/${l}/quiz/index.html`).includes('data-fc-quiz'), `${l} quiz page`);
	ok(pg(`dist/${l}/index.html`).includes('data-fc-popup'), `${l} popup mounted`);
	for (const t of Q.types) { const f = `dist/${l}/${t.lesson ? `learn/${t.path}/${t.lesson}` : `paths/${t.path}`}/index.html`; ok(fs.existsSync(f), `${l} ${t.id} -> suggested page exists`); }
}
process.exit(bad ? 1 : 0);
