// B1: extract <Premium id="x">...</Premium> bodies from MDX (build/CI time, node only).
export function extractPremium(src) {
	return [...src.matchAll(/<Premium\b([^>]*)>([\s\S]*?)<\/Premium>/g)].map((m) => ({ id: m[1].match(/\bid=["']([a-z0-9-]+)["']/)?.[1], body: m[2].trim() })).filter((x) => x.id);
}
