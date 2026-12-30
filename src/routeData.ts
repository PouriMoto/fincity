// Runs for every Starlight page: og:image, JSON-LD, and sidebar labels/badges from src/data/lessons/.
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import fs from 'node:fs';
import path from 'node:path';
import { locate, pathById, ui } from './data';
import { asksOf } from './lib/course';

type Entry = { type: 'link' | 'group'; label: string; href?: string; badge?: { text: string; variant: string }; entries?: Entry[]; icon?: string; color?: string; member?: boolean; lesson?: boolean; asks?: string[] };

function walk(entries: Entry[], lang: 'fa' | 'en', depth = 0) {
	for (const e of entries) {
		if (e.type === 'group' && e.entries) {
			walk(e.entries, lang, depth + 1);
			// group icon/color from the path of its first lesson link
			const first = e.entries.find((x) => x.type === 'link' && x.href);
			const hit = first?.href ? locate(first.href) : null;
			if (hit && depth === 0) { e.icon = hit.pathDef.icon; e.color = hit.pathDef.color; }
			else if (hit && !e.icon) { e.icon = hit.topic.icon ?? hit.pathDef.icon; e.color = hit.pathDef.color; } // U8.1: package icon = its first lesson's icon
		}
		if (e.type === 'link' && e.href) {
			const hit = locate(e.href);
			if (hit) {
				e.label = hit.topic.title[lang];
				e.icon = hit.topic.icon; e.lesson = true; e.asks = asksOf(lang, hit.path, hit.slug); e.color = hit.pathDef.color;
				if (hit.topic.access !== 'public') { e.member = true; e.badge = { text: hit.topic.access === 'premium' ? ui[lang].premium : ui[lang].memberBadge ?? ui[lang].member, variant: 'tip' }; }
				continue;
			}
			const m = e.href.replace(/\/$/, '').match(/^\/(?:fa|en)\/paths\/([^/]+)$/);
			const pd = m ? pathById(m[1]) : null;
			if (pd) { e.label = pd.title[lang]; e.icon = pd.icon; e.color = pd.color; }
		}
	}
}

export const onRequest = defineRouteMiddleware((context) => {
	const { entry, head, lang, sidebar } = context.locals.starlightRoute;
	const l = lang === 'en' ? 'en' : 'fa';
	walk(sidebar as unknown as Entry[], l);

	// og:image: used automatically once public/images/og/default.(png|jpg|jpeg|webp) exists
	const og = ['png', 'jpg', 'jpeg', 'webp'].find((e) => fs.existsSync(path.join(process.cwd(), 'public', 'images', 'og', `default.${e}`)));
	if (og && context.site) {
		const url = new URL(`/images/og/default.${og}`, context.site).href;
		head.push({ tag: 'meta', attrs: { property: 'og:image', content: url } }, { tag: 'meta', attrs: { name: 'twitter:image', content: url } }, { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } });
	}

	const hit = locate(entry.id);
	if (!hit) return;
	const d = entry.data as { title: string; description?: string };
	if (hit.topic.access !== 'public') head.push({ tag: 'meta', attrs: { name: 'robots', content: 'noai, noimageai' } }); // B1: advisory anti-scrape
	head.push({
		tag: 'script',
		attrs: { type: 'application/ld+json' },
		content: JSON.stringify({
			'@context': 'https://schema.org', '@type': 'LearningResource',
			name: d.title, description: d.description, inLanguage: lang,
			isAccessibleForFree: hit.topic.access === 'public', url: new URL(context.url.pathname, context.site).href,
			timeRequired: hit.topic.minutes ? `PT${hit.topic.minutes}M` : undefined,
			educationalLevel: hit.topic.level,
			isPartOf: { '@type': 'Course', name: hit.pathDef.title[lang] },
		}),
	});
});
