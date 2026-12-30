// Build-time helpers for llms.txt / llms-full.txt. Public lessons only: member bodies are never emitted.
import { getCollection, type CollectionEntry } from 'astro:content';
import { PATHS, locate, site as siteData } from '../data';

export type Lang = 'fa' | 'en';
type Doc = CollectionEntry<'docs'>;

const TYPES = { fa: { myth: 'افسانه', story: 'داستان', example: 'مثال', formula: 'فرمول', warning: 'مراقب باش', tip: 'نکته' } as Record<string, string>,
	en: { myth: 'Myth', story: 'Story', example: 'Example', formula: 'Formula', warning: 'Watch out', tip: 'Tip' } as Record<string, string> };
const LABEL = { fa: { teacher: 'معلم', student: 'دانش‌آموز', q: 'سؤال', ok: 'پاسخ درست', ans: 'پاسخ', think: 'فکر کن', mission: 'مأموریت', fig: 'تصویر' },
	en: { teacher: 'Teacher', student: 'Student', q: 'Question', ok: 'correct answer', ans: 'Answer', think: 'Think', mission: 'Mission', fig: 'Figure' } };

export function cleanMdx(body: string, lang: Lang): string {
	const L = LABEL[lang];
	const attr = (s: string, k: string) => s.match(new RegExp(`${k}="([^"]*)"`))?.[1];
	let t = body.replace(/^import .*$/gm, '').replace(/<Premium\b[\s\S]*?<\/Premium>/g, ''); // B1: premium bodies never reach llms
	t = t.replace(/<Figure([^>]*)>[\s\S]*?<\/Figure>/g, (_m, a) => `[${L.fig}: ${attr(a, 'caption') ?? ''}]`);
	t = t.replace(/<Callout([^>]*)>([\s\S]*?)<\/Callout>/g, (_m, a, inner) => {
		const title = attr(a, 'title') ?? TYPES[lang][attr(a, 'type') ?? 'tip'] ?? '';
		return `> **${title}**\n` + inner.trim().split('\n').map((l: string) => '> ' + l).join('\n');
	});
	t = t.replace(/<Say([^>]*)>([\s\S]*?)<\/Say>/g, (_m, a, inner) => `**${attr(a, 'who') === 'student' ? L.student : L.teacher}:** ${inner.trim()}`);
	t = t.replace(/<Ask([\s\S]*?)\/>/g, (_m, a) => {
		const q = attr(a, 'question') ?? '';
		const opts = [...a.matchAll(/\{\s*text:\s*'([^']*)'([^}]*)\}/g)].map((m) => `- ${m[1]}${/correct:\s*true/.test(m[2]) ? ` (${L.ok})` : ''}`);
		return `**${L.q}:** ${q}\n${opts.join('\n')}`;
	});
	t = t.replace(/<Think[^>]*>([\s\S]*?)<\/Think>/g, (_m, inner) => {
		const ans = inner.match(/<Fragment slot="answer">([\s\S]*?)<\/Fragment>/)?.[1]?.trim() ?? '';
		const prompt = inner.replace(/<Fragment[\s\S]*?<\/Fragment>/, '').trim();
		return `**${L.think}:** ${prompt}\n**${L.ans}:** ${ans}`;
	});
	t = t.replace(/<Spoiler[^>]*>([\s\S]*?)<\/Spoiler>/g, '$1');
	t = t.replace(/<Term[^>]*>([\s\S]*?)<\/Term>/g, '$1');
	t = t.replace(/<Mission([\s\S]*?)\/>/g, (_m, a) => `**${L.mission}:**\n` + [...(a.match(/items=\{\[([\s\S]*?)\]\}/)?.[1] ?? '').matchAll(/'([^']*)'/g)].map((m) => `- [ ] ${m[1]}`).join('\n'));
	t = t.replace(/<(StudioCTA|LessonList|MyResults|Worksheet|Game|Calc|Cards|Notes|LessonCover)[\s\S]*?\/>/g, '');
	return t.replace(/\n{3,}/g, '\n\n').trim();
}

export async function lessons(lang: Lang): Promise<Doc[]> {
	const docs = await getCollection('docs');
	return docs.filter((d) => d.id.startsWith(`${lang}/learn/`)).sort((a, b) => (a.data.sidebar?.order ?? 99) - (b.data.sidebar?.order ?? 99));
}

const abs = (site: URL | undefined, path: string) => new URL(path, site ?? 'https://financecity.example').href;

export async function buildIndex(site: URL | undefined): Promise<string> {
	let out = `# ${siteData.name.en}\n\n> ${siteData.description.en} Lessons mix short articles, questions with feedback, missions and worksheets to practice on. Lessons marked (members) need a free sign-up.\n\nFull text of public lessons: ${abs(site, '/llms-full.txt')}\n`;
	for (const lang of ['fa', 'en'] as Lang[]) {
		out += `\n## ${lang === 'fa' ? 'فارسی' : 'English'}\n`;
		const all = await lessons(lang);
		for (const P of PATHS) {
			const items = all.filter((d) => locate(d.id)?.path === P.id);
			if (!items.length) continue;
			out += `\n### ${P.title[lang]}\n`;
			for (const d of items) out += `- [${d.data.title}](${abs(site, `/${d.id}/`)}): ${d.data.description ?? ''}${locate(d.id)?.topic.access !== 'public' ? (lang === 'fa' ? ' (اعضا)' : ' (members)') : ''}\n`;
		}
	}
	return out;
}

export async function buildFull(site: URL | undefined, langs: Lang[]): Promise<string> {
	let out = `# ${siteData.name.en}: full text of public lessons\n`;
	for (const lang of langs) {
		out += `\n\n# ${lang === 'fa' ? 'فارسی' : 'English'}\n`;
		for (const d of await lessons(lang)) {
			out += `\n\n## ${d.data.title}\nURL: ${abs(site, `/${d.id}/`)}\n\n`;
			out += locate(d.id)?.topic.access !== 'public' ? `${d.data.description ?? ''}\n(${lang === 'fa' ? 'متن کامل فقط برای اعضا' : 'Full text for members only'})` : cleanMdx(d.body ?? '', lang);
		}
	}
	return out + '\n';
}
