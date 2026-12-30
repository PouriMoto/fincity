// Build-time course data for S9 (navigation + catalog). Everything comes from src/data/lessons/ + the MDX files.
import fs from 'node:fs';
import path from 'node:path';
import { pathById, packagesOf, ui, type Lang } from '../data';

const root = process.cwd();
const file = (lang: Lang, p: string, slug: string) => path.join(root, 'src/content/docs', lang, 'learn', p, `${slug}.mdx`);
export const isLive = (lang: Lang, p: string, slug: string) => fs.existsSync(file(lang, p, slug));

/** Ask ids used inside a lesson (a lesson is "completed" only when all of them are answered). */
export function asksOf(lang: Lang, p: string, slug: string): string[] {
	if (!isLive(lang, p, slug)) return [];
	const src = fs.readFileSync(file(lang, p, slug), 'utf8');
	return [...new Set([...src.matchAll(/<Ask\b[^>]*?\bid=["']([^"']+)["']/g)].map((m) => m[1]))];
}

export type CourseItem = {
	n: number; slug: string; title: string; desc?: string; tags: string[]; icon?: string;
	minutes?: number; level: string; levelLabel: string; member: boolean; premium: boolean; ex: boolean;
	live: boolean; href: string | null; asks: string[]; current: boolean;
};

export function pathItems(pathId: string, lang: Lang, currentSlug?: string): CourseItem[] {
	const pd = pathById(pathId);
	if (!pd) throw new Error(`course: unknown path "${pathId}" (see src/data/lessons/)`);
	const lv: Record<string, string> = { beginner: ui[lang].levelBeginner, intermediate: ui[lang].levelIntermediate, advanced: ui[lang].levelAdvanced };
	return pd.topics.map((tp, i) => {
		const live = isLive(lang, pathId, tp.slug);
		return {
			n: i + 1, slug: tp.slug, title: tp.title[lang], desc: tp.desc?.[lang], tags: tp.tags?.[lang] ?? [], icon: tp.icon,
			minutes: tp.minutes, level: tp.level, levelLabel: lv[tp.level] ?? tp.level, member: tp.access !== 'public', premium: tp.access === 'premium', ex: tp.hasExercise,
			live, href: live ? `/${lang}/learn/${pathId}/${tp.slug}/` : null, asks: live ? asksOf(lang, pathId, tp.slug) : [], current: tp.slug === currentSlug,
		};
	});
}
/** Compact list for client scripts (live lessons only). */
export const clientItems = (items: CourseItem[]) => items.filter((i) => i.live).map((i) => ({ href: i.href!, asks: i.asks, title: i.title }));

export type PackageGroup = {
	id: string; n: number; title: string; soon: boolean; current: boolean; items: CourseItem[];
	parts: { id: string; lesson: string; title: string; anchor: string }[];
};
/** U2: path -> packages -> lessons. `rest` = lessons that are in no package (paths without packages keep the flat list). */
export function packageGroups(pathId: string, lang: Lang, currentSlug?: string) {
	const items = pathItems(pathId, lang, currentSlug);
	const pks = packagesOf(pathId);
	const groups: PackageGroup[] = pks.map((pk, i) => {
		const its = pk.lessons.map((s) => items.find((x) => x.slug === s)).filter((x): x is CourseItem => !!x);
		return {
			id: pk.id, n: i + 1, title: pk.title[lang], soon: !its.some((x) => x.live), current: its.some((x) => x.current), items: its,
			parts: pk.parts.map((p) => ({ id: p.id, lesson: p.lesson, title: p.title[lang], anchor: p.anchor[lang] })),
		};
	});
	const rest = items.filter((i) => !pks.some((pk) => pk.lessons.includes(i.slug)));
	return { items, groups, rest };
}
