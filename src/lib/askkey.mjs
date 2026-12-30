// D1 (build time, node only): correct option index of every knowledge Ask in the given lessons, read from the fa MDX.
// A poll Ask (no `correct: true`) is not a knowledge item and is skipped.
import fs from 'node:fs';
import path from 'node:path';
export function parseAsks(src) {
	const out = [];
	for (const m of src.matchAll(/<Ask\b([\s\S]*?)\/>/g)) {
		const id = m[1].match(/\bid=["']([^"']+)["']/)?.[1]; if (!id) continue;
		const opts = m[1].split(/\{\s*text:/).slice(1);
		const correct = opts.findIndex((o) => /correct:\s*true/.test(o));
		if (correct >= 0) out.push({ id, correct });
	}
	return out;
}
export function knowledgeAsks(lessons, root = process.cwd()) {
	return lessons.flatMap((l) => {
		const f = path.join(root, 'src/content/docs/fa/learn', `${l}.mdx`);
		return fs.existsSync(f) ? parseAsks(fs.readFileSync(f, 'utf8')) : [];
	});
}
