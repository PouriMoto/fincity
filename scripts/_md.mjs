// Shared helpers: h2 headings of an MDX file and their Starlight anchors (github-slugger, same as rehype-slug).
import fs from 'node:fs';
import GithubSlugger from 'github-slugger';

export const TAIL = new Set(['خطاهای رایج', 'مرور سریع', 'منابع', 'Common mistakes', 'Quick review', 'Sources']); // fixed closing sections of every lesson
const clean = (s) => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').trim();

/** [{ text, anchor }] for every `## ` heading, in order (slugger de-duplicates like the site does). */
export function headingsOf(file) {
	if (!fs.existsSync(file)) return null;
	const sl = new GithubSlugger();
	const src = fs.readFileSync(file, 'utf8').replace(/^---[\s\S]*?\n---/, '').replace(/```[\s\S]*?```/g, '');
	return [...src.matchAll(/^## (.+)$/gm)].map((m) => { const text = clean(m[1]); return { text, anchor: sl.slug(text) }; });
}
export const mdxFile = (root, lang, pid, slug) => `${root}/src/content/docs/${lang}/learn/${pid}/${slug}.mdx`;
export const enSlug = (text) => new GithubSlugger().slug(text).replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '');
