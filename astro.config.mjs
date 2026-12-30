// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import sitemap from '@astrojs/sitemap';
import fs from 'node:fs';
import { loadFromDisk } from './src/data/load.mjs';

const readJson = (f) => JSON.parse(fs.readFileSync(new URL(`./src/data/${f}`, import.meta.url), 'utf8'));
const site = readJson('site.json');
const { courses, packages } = loadFromDisk(process.cwd());
const { paths } = courses;
const isLive = (p, slug) => fs.existsSync(new URL(`./src/content/docs/fa/learn/${p}/${slug}.mdx`, import.meta.url));
// Sidebar is generated from src/data/courses.json + src/data/lessons/ (only lessons whose MDX exists).
const sidebar = [
	{ label: 'مسیرها', translations: { en: 'Paths' }, items: paths.map((p) => ({ slug: `paths/${p.id}` })) },
	...paths
		.map((p) => {
			const live = new Set(p.topics.filter((t) => isLive(p.id, t.slug)).map((t) => t.slug));
			const link = (s) => ({ slug: `learn/${p.id}/${s}` });
			const pks = packages.filter((k) => k.path === p.id);
			const inPkg = new Set(pks.flatMap((k) => k.lessons));
			// U2: path > package > lesson; lessons in no package stay directly under the path
			const items = [
				...pks.map((k) => ({ label: k.title.fa, translations: { en: k.title.en }, collapsed: true, items: k.lessons.filter((s) => live.has(s)).map(link) })).filter((g) => g.items.length),
				...p.topics.filter((t) => live.has(t.slug) && !inPkg.has(t.slug)).map((t) => link(t.slug)),
			];
			return { label: p.title.fa, translations: { en: p.title.en }, collapsed: true, items };
		})
		.filter((g) => g.items.length),
];

export default defineConfig({
	site: process.env.SITE_URL || 'https://financecity.example',
	redirects: { '/': '/fa/' },
	integrations: [
		sitemap({
			filter: (page) => !/\/me\/?$/.test(page),
			i18n: { defaultLocale: 'fa', locales: { fa: 'fa-IR', en: 'en-US' } },
		}),
		starlight({
			title: { fa: site.name.fa, en: site.name.en },
			logo: { src: './src/assets/logo.svg', alt: '' }, // U8.1: logo next to the site name
			head: [{ tag: 'meta', attrs: { name: 'viewport', content: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no' } }, { tag: 'link', attrs: { rel: 'manifest', href: '/manifest.webmanifest' } }, { tag: 'meta', attrs: { name: 'theme-color', content: '#10233b' } }, { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/icon-192.png' } }], // B1: no pinch-zoom of the page (figures keep their own viewer)
			defaultLocale: 'fa',
			locales: {
				fa: { label: 'فارسی', lang: 'fa', dir: 'rtl' },
				en: { label: 'English', lang: 'en', dir: 'ltr' },
			},
			customCss: [
				'@fontsource/vazirmatn/400.css',
				'@fontsource/vazirmatn/600.css',
				'@fontsource/vazirmatn/800.css',
				'./src/styles/tokens.css',
				'./src/styles/fc.css',
			],
			components: {
				Footer: './src/components/Footer.astro',
				SocialIcons: './src/components/SocialIcons.astro',
				Sidebar: './src/components/Sidebar.astro',
				Pagination: './src/components/Pagination.astro',
				PageTitle: './src/components/PageTitle.astro',
			},
			routeMiddleware: './src/routeData.ts',
			lastUpdated: false,
			pagination: true,
			favicon: '/favicon.svg',
			sidebar,
		}),
	],
});
