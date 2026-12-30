// U3: validation of postMessage traffic from a game iframe to Game.astro. Pure functions (tested by scripts/test-activity.mjs).
// A message is accepted only if: it comes from OUR frame window (source), from the origin that frame must have (origin), has the expected shape
// ({fc:1, type in TYPES}), and is small. Sandboxed frames (no allow-same-origin) have the opaque origin "null"; `trusted` frames share the site origin.
export const TYPES = ['track', 'result', 'save', 'load'];
export const MAX_JSON = 6000; // chars of the whole message

/** Keep only booleans, whole numbers |n| <= 1000, strings <= 40 chars, shallow arrays/objects (same rule as fc-sdk.js and the server). */
export function safe(v, depth = 0) {
	if (typeof v === 'boolean') return v;
	if (typeof v === 'number') return Number.isInteger(v) && Math.abs(v) <= 1000 ? v : undefined;
	if (typeof v === 'string') return v.length <= 40 ? v : undefined;
	if (depth >= 2 || !v || typeof v !== 'object') return undefined;
	const out = Array.isArray(v) ? [] : {}; let n = 0;
	for (const [k, x] of Object.entries(v)) {
		if (n >= 30) break;
		if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
		const c = safe(x, depth + 1); if (c === undefined) continue;
		if (Array.isArray(out)) out.push(c); else out[k] = c; n++;
	}
	return out;
}

/** Returns a normalized message {type,id,name,key,data,value} or null (drop silently). */
export function acceptMessage(e, { frameWindow, origin }) {
	if (!e || !frameWindow || e.source !== frameWindow) return null; // not our iframe
	if (e.origin !== origin) return null; // our iframe, but navigated to / spoofed from another origin
	const m = e.data;
	if (!m || typeof m !== 'object' || Array.isArray(m) || m.fc !== 1 || !TYPES.includes(m.type)) return null;
	let size; try { size = JSON.stringify(m).length; } catch { return null; }
	if (size > MAX_JSON) return null;
	const id = Number.isInteger(m.id) && m.id > 0 && m.id < 1e9 ? m.id : undefined;
	if ((m.type === 'save' || m.type === 'load') && (id === undefined || typeof m.key !== 'string' || !m.key || m.key.length > 80)) return null; // these need a reply
	if (m.type === 'track' && (typeof m.name !== 'string' || !m.name || m.name.length > 60)) return null;
	return { type: m.type, id, name: m.name, key: m.key, data: m.data, value: m.value };
}
