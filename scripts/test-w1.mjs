// npm run test:w1 (W1): cashflow wizard worksheet (fa+en) end to end in jsdom + SDK 1-2 habit prompt. Needs: npm i --no-save jsdom
import fs from 'node:fs';
let JSDOM; try { ({ JSDOM } = await import('jsdom')); } catch { console.log('FAIL jsdom missing: npm i --no-save jsdom'); process.exit(1); }
let bad = 0; const ok = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) bad++; };
const sdk = fs.readFileSync('public/fc-sdk.js', 'utf8');
for (const lg of ['fa', 'en']) {
	const html = fs.readFileSync(`public/worksheets/resilience/cashflow-${lg}.html`, 'utf8').replace('<script src="/fc-sdk.js" defer></script>', '');
	const w = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/', pretendToBeVisual: true }).window; const ev = [];
	w.eval(sdk); w.FC.track = (n, d) => ev.push(n + ':' + JSON.stringify(d || {}));
	w.dispatchEvent(new w.Event('load')); const d = w.document, click = (s) => d.querySelector(s).click();
	click('[data-go="2"]'); click('.chip[data-v="variable"]'); click('[data-go="3"]');
	d.querySelector('#i_income').value = '25000000'; click('[data-amt="income"]');
	d.querySelector('#i_ess').value = '12000000'; click('[data-amt="ess"]'); click('[data-skip="flex"]');
	d.querySelector('#i_per').value = '24000000'; click('[data-amt="per"]'); click('.chip[data-v="per"]'); click('[data-go="8"]');
	const dig = (t) => t.replace(/[\u06f0-\u06f9]/g, (x) => x.charCodeAt(0) - 1776).replace(/[^\d]/g, '');
	ok(`${lg}: outflows = 12M + 24M/12 = 14M`, dig(d.querySelector('#r_out').textContent) === '14000000');
	ok(`${lg}: remainder 11M, rate 44`, dig(d.querySelector('#r_rem').textContent) === '11000000' && dig(d.querySelector('#r_rate').textContent) === '44');
	ok(`${lg}: no raw amount in any event`, !ev.some((e) => /25000000|12000000|24000000|14000000|11000000/.test(e)));
	ok(`${lg}: exactly one activity_complete`, ev.filter((e) => /activity_complete/.test(e)).length === 1);
	ok(`${lg}: two habit links to real templates`, [...d.querySelectorAll('.add')].map((a) => a.getAttribute('href').split('new=')[1]).join() === 'cf-payday-split,cf-week-glance');
	ok(`${lg}: SDK bar offers 2 habits + click event`, d.querySelectorAll('#fc-action-prompt a').length === 2 && (d.querySelector('#fc-action-prompt a').click(), ev.some((e) => /habit_offer_click/.test(e))));
}

// ---- C-CF: the three generic-engine wizards (periodic-costs, irregular-income, tracking-30-days)
const dg = (t) => t.replace(/[\u06f0-\u06f9]/g, (x) => x.charCodeAt(0) - 1776).replace(/[^\d.]/g, '');
function runWs(id, lg, fn) {
	const html = fs.readFileSync(`public/worksheets/resilience/${id}-${lg}.html`, 'utf8').replace('<script src="/fc-sdk.js" defer></script>', '');
	const w = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/', pretendToBeVisual: true }).window; const ev = [];
	w.eval(sdk); w.FC.track = (n, d) => ev.push(n + ':' + JSON.stringify(d || {})); w.dispatchEvent(new w.Event('load'));
	const d = w.document, click = (q) => d.querySelector(q).click(), val = (i, v) => { d.querySelector('#i_' + i).value = v; };
	click('[data-go="2"]'); fn({ d, click, val }); const rows = [...d.querySelectorAll('#rows .kv strong')].map((e) => dg(e.textContent));
	return { rows, ev, d };
}
for (const lg of ['fa', 'en']) {
	let r = runWs('periodic-costs', lg, ({ click, val }) => { val('annual', '36000000'); click('[data-amt="0"]'); val('big', '9000000'); click('[data-amt="1"]'); click('.chip[data-v="m3"]'); click('[data-go="5"]'); val('saved', '3000000'); click('[data-amt="3"]'); click('.chip[data-v="insurance"]'); click('[data-go="7"]'); });
	ok(`${lg} periodic-costs: share 3M, need 2M a month`, r.rows[0] === '3000000' && r.rows[3] === '2000000');
	ok(`${lg} periodic-costs: no raw amount in events, one complete`, !r.ev.some((e) => /36000000|9000000|3000000|2000000/.test(e)) && r.ev.filter((e) => /activity_complete/.test(e)).length === 1);
	r = runWs('periodic-costs', lg, ({ click, val }) => { val('annual', '36000000'); click('[data-amt="0"]'); val('big', '12000000'); click('[data-amt="1"]'); click('.chip[data-v="m3"]'); click('[data-go="5"]'); click('[data-skip="saved"]'); click('[data-go="7"]'); });
	ok(`${lg} periodic-costs: gap note when largest cost needs more than the share`, r.d.querySelector('#r_note').textContent.length > 20 && dg(r.d.querySelectorAll('#rows .kv strong')[3].textContent) === '4000000');
	r = runWs('irregular-income', lg, ({ click, val }) => { [18, 30, 12, 25, 9, 26].forEach((m, i) => val('incm' + (i + 1), m + '000000')); click('[data-multi="0"]'); val('ess', '10000000'); click('[data-amt="1"]'); val('buf', '20000000'); click('[data-amt="2"]'); click('.chip[data-v="variable"]'); click('[data-go="6"]'); });
	ok(`${lg} irregular-income: floor 10.5M, gap 0.5M, buffer 2 months`, r.rows[0] === '10500000' && r.rows[2] === '500000' && r.rows[3] === '2');
	ok(`${lg} irregular-income: no raw amount in events`, !r.ev.some((e) => /18000000|10500000|20000000|10000000/.test(e)));
	r = runWs('tracking-30-days', lg, ({ click, val }) => { val('catc0', '12000000'); val('catc1', '7000000'); val('catc2', '5000000'); val('catc7', '1000000'); click('[data-multi="0"]'); click('.chip[data-v="c1"]'); click('[data-go="4"]'); val('leakamt', '150000'); val('leakn', '16'); click('[data-multi="2"]'); click('.chip[data-v="cap"]'); click('[data-go="6"]'); });
	ok(`${lg} tracking-30-days: total 25M, other 4%, leak 2.4M a month and 28.8M a year`, r.rows[0] === '25000000' && r.rows[2] === '4' && r.rows[3] === '2400000' && r.rows[4] === '28800000');
	ok(`${lg} tracking-30-days: no raw amount in events`, !r.ev.some((e) => /12000000|25000000|2400000|28800000|150000/.test(e)));
	const bad = runWs('tracking-30-days', lg, ({ click, val }) => { val('catc0', '1000'); click('[data-multi="0"]'); });
	ok(`${lg} tracking-30-days: stays on step 2 until 3 categories are filled`, [...bad.d.querySelectorAll('main section')].find((e) => !e.hidden).dataset.s === '2');
}

// ---- C-BU: the four budgeting wizards
for (const lg of ['fa', 'en']) {
	let r = runWs('budget-basics', lg, ({ click, val }) => { val('income', '25000000'); click('[data-amt="0"]'); val('ess', '15000000'); click('[data-amt="1"]'); val('flex', '5000000'); click('[data-amt="2"]'); click('.chip[data-v="flex"]'); click('[data-go="6"]'); });
	ok(`${lg} budget-basics: essential 60, flexible 20, future 5M (20), weekly cap 1.25M`, r.rows.slice(0, 5).join() === '60,20,5000000,20,1250000');
	ok(`${lg} budget-basics: no raw amount in events, one complete`, !r.ev.some((e) => /25000000|15000000|5000000|1250000/.test(e)) && r.ev.filter((e) => /activity_complete/.test(e)).length === 1);
	r = runWs('budget-basics', lg, ({ click, val }) => { val('income', '20000000'); click('[data-amt="0"]'); val('ess', '14000000'); click('[data-amt="1"]'); val('flex', '7000000'); click('[data-amt="2"]'); click('[data-go="6"]'); });
	ok(`${lg} budget-basics: negative future shows the warning note`, r.d.querySelector('#r_note').textContent.length > 20 && r.rows[2] === '1000000');
	r = runWs('reduce-expenses', lg, ({ click, val }) => { val('threea', '2000000'); val('threeb', '1500000'); val('threec', '1000000'); click('[data-multi="0"]'); click('.chip[data-v="c10"]'); click('[data-go="4"]'); val('subs', '500000'); click('[data-amt="2"]'); });
	ok(`${lg} reduce-expenses: total 4.5M, saving 450k a month, 5.4M a year, subs 6M`, r.rows.join() === '4500000,450000,5400000,6000000');
	ok(`${lg} reduce-expenses: no raw amount in events`, !r.ev.some((e) => /4500000|450000|5400000|2000000|1500000/.test(e)));
	r = runWs('save-wisely', lg, ({ click, val }) => { val('income', '20000000'); click('[data-amt="0"]'); click('.chip[data-v="p10"]'); click('[data-go="4"]'); val('goal', '12000000'); click('[data-amt="2"]'); });
	ok(`${lg} save-wisely: 10 percent, 2M a month, 24M a year, goal in 6 months`, r.rows.join() === '10,2000000,24000000,6');
	ok(`${lg} save-wisely: no raw amount in events`, !r.ev.some((e) => /20000000|2000000|24000000|12000000/.test(e)));
	r = runWs('budget-review', lg, ({ click, val }) => { val('plane', '15000000'); val('planf', '6000000'); val('planu', '4000000'); click('[data-multi="0"]'); val('reale', '16500000'); val('realf', '7200000'); val('realu', '3000000'); click('[data-multi="1"]'); click('.chip[data-v="habit"]'); click('[data-go="5"]'); });
	ok(`${lg} budget-review: deviations 10, 20, 25 and the biggest bucket named`, r.rows.slice(0, 3).join() === '10,20,25' && r.d.querySelector('#r_note').textContent.length > 30);
	ok(`${lg} budget-review: no raw amount in events`, !r.ev.some((e) => /16500000|15000000|7200000|6000000/.test(e)));
}
const one = new JSDOM('<!doctype html><html lang="en"><body data-fc-ws="x/y-en" data-fc-activity="resilience.cashflow.worksheet" data-fc-action="cf-payday-split"></body></html>', { runScripts: 'dangerously', url: 'http://localhost/' }).window;
one.eval(sdk); one.FC.track = () => {}; one.FC.session.start({ activity: 'resilience.cashflow.worksheet', version: 1 }); one.FC.session.complete({});
ok('SDK: one template keeps the single "Add to My actions" link', one.document.querySelectorAll('#fc-action-prompt a').length === 1);
const three = new JSDOM('<!doctype html><html lang="en"><body data-fc-action="a,b,c"></body></html>', { runScripts: 'dangerously', url: 'http://localhost/' }).window;
three.eval(sdk); three.FC.track = () => {}; three.FC.session.start({ activity: 'resilience.cashflow.worksheet', version: 1 }); three.FC.session.complete({});
ok('SDK: more than 2 templates are capped at 2', three.document.querySelectorAll('#fc-action-prompt a').length === 2);
console.log(bad ? `${bad} FAILED` : 'ALL OK'); process.exit(bad ? 1 : 0);
