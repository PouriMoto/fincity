// B1: copy premium bodies out of the MDX into backend/premium/<lang>/<lesson>--<id>.md (never into dist). Run: npm run premium:extract
import fs from 'node:fs';
import path from 'node:path';
import { extractPremium } from '../src/lib/premium.mjs';
const root = 'src/content/docs', out = 'backend/premium'; let n = 0;
fs.rmSync(out, { recursive: true, force: true });
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.mdx') ? [path.join(d, e.name)] : []));
for (const f of walk(root)) {
	const rel = path.relative(root, f).replace(/\.mdx$/, ''); const [lang, ...rest] = rel.split(path.sep);
	for (const p of extractPremium(fs.readFileSync(f, 'utf8'))) { const o = path.join(out, lang, `${rest.join('_')}--${p.id}.md`); fs.mkdirSync(path.dirname(o), { recursive: true }); fs.writeFileSync(o, p.body + '\n'); n++; }
}
console.log(`premium sections extracted: ${n}`);
