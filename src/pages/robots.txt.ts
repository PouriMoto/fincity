import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { locate } from '../data';
// B1: AI/bulk crawlers are kept out of member and premium lessons (advisory only: real protection is the server-side Premium body).
const AI_BOTS = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'CCBot', 'Google-Extended', 'anthropic-ai', 'ClaudeBot', 'PerplexityBot', 'Bytespider', 'Amazonbot', 'Applebot-Extended', 'cohere-ai', 'Diffbot', 'FacebookBot', 'meta-externalagent'];
export const GET: APIRoute = async ({ site }) => {
	const base = (site ?? new URL('https://financecity.example')).href.replace(/\/$/, '');
	const locked = (await getCollection('docs')).filter((d) => locate(d.id)?.topic.access !== 'public' && locate(d.id)).map((d) => `Disallow: /${d.id}/`);
	const bots = locked.length ? `${AI_BOTS.map((b) => `User-agent: ${b}`).join('\n')}\n${locked.join('\n')}\n\n` : '';
	return new Response(`${bots}User-agent: *\nAllow: /\nDisallow: /fa/me/\nDisallow: /en/me/\nDisallow: /studio/\nDisallow: /mod/\n\nSitemap: ${base}/sitemap-index.xml\n# LLM-friendly index: ${base}/llms.txt\n# Full public text: ${base}/llms-full.txt\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
