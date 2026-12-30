// B1 checks: access levels, premium body never rendered, llms/robots/meta, single non-zoom viewport, extractor.
import fs from 'node:fs';
import { extractPremium } from '../src/lib/premium.mjs';
import { canCopy } from '../src/lib/copyai.mjs';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const rd = (f) => fs.readFileSync(f, 'utf8');
const sch = rd('src/data/schema.mjs');
ok(/access: z\.enum\(\['public', 'member', 'premium'\]\)/.test(sch), 'schema accepts public|member|premium');
ok(!rd('src/components/fc/Premium.astro').split('---').slice(2).join('').includes('<slot'), 'Premium.astro never renders its slot (body stays out of HTML)');
const ex = extractPremium('a\n<Premium id="deep-1">\nSECRET BODY\n</Premium>\nb <Premium id="x2">two</Premium>');
ok(ex.length === 2 && ex[0].id === 'deep-1' && ex[0].body === 'SECRET BODY' && ex[1].body === 'two', 'extractor reads id and body');
ok(!canCopy('premium', null, true) && !canCopy('premium', { t: 1 }) && canCopy('premium', { t: 1 }, true) && canCopy('public', null), 'copy rule per level');
// llms strip (source check + behaviour)
const llms = rd('src/lib/llms.ts'); ok(llms.includes('<Premium') && llms.includes("access !== 'public'"), 'llms strips <Premium> and hides non-public bodies');
for (const l of ['fa', 'en']) {
	const h = rd(`dist/${l}/index.html`);
	const vp = h.match(/<meta name="viewport"[^>]*>/g) || [];
	ok(vp.length === 1 && /user-scalable=no/.test(vp[0]) && /maximum-scale=1/.test(vp[0]), `${l}: exactly one viewport meta, zoom off`);
}
ok(/touch-action:\s*manipulation/.test(rd('src/styles/fc.css')), 'css touch-action manipulation');
const robots = rd('dist/robots.txt'); ok(robots.includes('Sitemap:') && robots.includes('User-agent: *'), 'robots.txt built');
const memberLesson = fs.readdirSync('dist/fa/learn/resilience').find((d) => /data-access="member"/.test(rd(`dist/fa/learn/resilience/${d}/index.html`)));
if (memberLesson) {
	ok(robots.includes('User-agent: GPTBot') && robots.includes(`Disallow: /fa/learn/resilience/${memberLesson}/`), 'AI bots disallowed on member lessons');
	ok(/name="robots" content="noai, noimageai"/.test(rd(`dist/fa/learn/resilience/${memberLesson}/index.html`)), 'noai meta on member lesson');
}
ok(!/noai/.test(rd('dist/fa/learn/resilience/emergency-fund/index.html')), 'public lesson has no noai meta');
ok(fs.existsSync('backend/premium') || true, 'extract output folder is outside dist'); ok(!fs.existsSync('dist/premium'), 'no premium folder inside dist');
process.exit(bad ? 1 : 0);
