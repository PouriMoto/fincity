// L1 checks: plans data, code math, copy builder, built pages contain intro/row/plans.
import fs from 'node:fs';
import { PlansSchema } from '../src/data/schema.mjs';
import { buildCopy, canCopy, applyCode } from '../src/lib/copyai.mjs';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const plans = PlansSchema.parse(JSON.parse(fs.readFileSync('src/data/plans.json', 'utf8')));
ok(plans.plans.length === 2 && plans.levels.length === 3, 'two plans, three levels');
const p = plans.plans.find((x) => x.id === 'premium').price;
ok(applyCode(plans.codes, ' fc100 ', p).final === 0, '100% code gives 0');
ok(!applyCode(plans.codes, 'nope', p).ok && applyCode(plans.codes, 'nope', p).final === p, 'bad code keeps price');
ok(canCopy('public', null) && !canCopy('member', null) && canCopy('member', { token: 'x' }) && !canCopy('premium', { token: 'x' }) && canCopy('premium', { token: 'x' }, true), 'copy access rule');
const c = buildCopy({ prompt: 'P', title: 'T', url: 'U', body: 'a  \n\n\n\nb' });
ok(c.startsWith('P\n\n# T\nU\n\n') && !/\n{3,}/.test(c), 'copy text shape');
const pg = (f) => fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
for (const l of ['fa', 'en']) {
	ok(pg(`dist/${l}/learn/resilience/emergency-fund/index.html`).includes('data-fc-intro'), `${l} lesson has intro`);
	ok(pg(`dist/${l}/index.html`).includes('class="fc-row'), `${l} home has lesson row`);
	ok(pg(`dist/${l}/plans/index.html`).includes('data-fc-plans'), `${l} plans page`);
}
ok(!pg('dist/fa/index.html').includes('data-fc-intro'), 'home has no lesson intro');
const llms = pg('dist/llms-full.txt'); ok(!llms.includes('data-fc-intro'), 'llms-full free of intro markup');
process.exit(bad ? 1 : 0);
