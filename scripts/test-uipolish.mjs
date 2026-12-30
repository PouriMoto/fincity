// npm run test:uipolish : runs the real lib/uipolish.ts in jsdom (Persian digits, sources box, toast).
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
const out = await build({ entryPoints: ['src/lib/uipolish.ts'], bundle: true, write: false, format: 'iife', globalName: 'U', platform: 'browser' });
const html = `<html lang="fa"><body><main class="sl-markdown-content"><p id="a">۳ از 11 درس 2026</p><code id="c">x = 12</code><p data-latin id="l">A1</p>
<h2 id="src">منابع</h2><ul><li>CFPB https://www.consumerfinance.gov/ x</li></ul></main></body></html>`;
const { window } = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true });
window.eval(out.outputFiles[0].text + "\n;window.U = U;"); // strict eval keeps var local
const d = window.document, fail = [];
window.U.faDigits(); window.U.sourcesBox();
if (d.getElementById('a').textContent !== '۳ از ۱۱ درس ۲۰۲۶') fail.push('digits: ' + d.getElementById('a').textContent);
if (d.getElementById('c').textContent !== 'x = 12') fail.push('code must keep latin digits');
if (d.getElementById('l').textContent !== 'A1') fail.push('data-latin must keep latin digits');
const det = d.querySelector('details.fc-src');
if (!det || det.querySelector('summary')?.textContent !== 'منابع') fail.push('sources box missing');
if (d.querySelector('main > h2')) fail.push('old h2 should be gone');
if (!det?.querySelector('li a[href^="https://www.consumerfinance.gov"]')) fail.push('url not linked');
const p = d.createElement('p'); p.textContent = 'اضافه 5'; d.querySelector('main').append(p);
await new Promise((r) => window.requestAnimationFrame(() => setTimeout(r, 20)));
if (p.textContent !== 'اضافه ۵') fail.push('observer: ' + p.textContent);
window.U.toast('a', 'auto'); window.U.toast('b', 'sticky', 'بستن'); window.U.toast('c', 'info');
if (d.querySelectorAll('.fc-toast').length !== 3 || d.querySelectorAll('.fc-toast .x').length !== 1) fail.push('toast kinds');
if (fail.length) { console.error('FAIL\n' + fail.join('\n')); process.exit(1); }
console.log('uipolish: digits, sources box, observer, toast OK');
