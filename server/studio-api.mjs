// S1: Studio API for the VPS. Zero dependencies. Replaces the browser's GitHub token: admin login, allow-listed writes into the git working tree, commit, build/deploy job.
// Run: STUDIO_REPO=/srv/finance-city STUDIO_SECRET=<32+ chars> PB_URL=http://127.0.0.1:8090 node server/studio-api.mjs   (docs/ai/STUDIO_SERVER.md)
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// ---- what the Studio may write (everything else is refused, whatever the client sends)
export const WRITE_ALLOW = [
	/^src\/content\/docs\/(fa|en)\/[a-z0-9/_-]+\.mdx?$/,
	/^src\/data\/(lessons|packages|activities)\/[a-z0-9-]+\/[a-z0-9.-]+\.json$/,
	/^src\/data\/[a-z0-9-]+\.json$/,
	/^public\/(worksheets|games)\/[a-z0-9/_-]+\.html$/,
	/^public\/images\/[a-z0-9/_.-]+\.(png|jpe?g|webp|svg|avif)$/,
];
export const READ_ALLOW = [/^(src|public|docs)\//, /^(package\.json|README\.md)$/];
const READ_DENY = /(^|\/)(\.git|\.env[^/]*|node_modules|pb_data)(\/|$)|\.(pem|key)$/;
export function validWritePath(p) {
	if (typeof p !== 'string' || p.length > 200 || p.includes('\0') || p.includes('\\') || p.startsWith('/') || p.split('/').includes('..')) return false;
	if (path.posix.normalize(p) !== p || /(^|\/)\.git(\/|$)/.test(p)) return false;
	return WRITE_ALLOW.some((r) => r.test(p));
}
export const validReadPath = (p) => typeof p === 'string' && p.length <= 200 && !p.includes('\0') && !p.includes('\\') && !p.startsWith('/') && !p.split('/').includes('..') && path.posix.normalize(p) === p && !READ_DENY.test(p) && READ_ALLOW.some((r) => r.test(p));
const unsafeContent = (p, buf) => /\.svg$/.test(p) && /<script[\s>]|\son\w+\s*=|javascript:/i.test(buf.toString('utf8'));

const b64u = (b) => Buffer.from(b).toString('base64url');
const sign = (secret, body) => crypto.createHmac('sha256', secret).update(body).digest('base64url');
export function makeToken(secret, sub, exp) { const body = b64u(JSON.stringify({ sub, exp })); return `${body}.${sign(secret, body)}`; }
export function readToken(secret, tok, now) {
	const [body, sig] = String(tok || '').split('.'); if (!body || !sig) return null;
	const want = sign(secret, body); if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
	try { const d = JSON.parse(Buffer.from(body, 'base64url').toString()); return d.exp > now ? d : null; } catch { return null; }
}

export function pbVerify(pbUrl) {
	return async (email, password) => {
		try {
			const r = await fetch(`${pbUrl.replace(/\/$/, '')}/api/collections/_superusers/auth-with-password`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identity: email, password }) });
			return r.ok;
		} catch { return false; }
	};
}

const git = (cwd, args) => new Promise((res, rej) => execFile('git', ['-c', 'core.hooksPath=/dev/null', ...args], { cwd, maxBuffer: 64 * 1024 * 1024 }, (e, out, err) => (e ? rej(new Error((err || e.message).toString().slice(0, 300))) : res(out.toString()))));

export function createStudioServer(o) {
	const { repo, secret, verify } = o; const now = o.now || (() => Date.now());
	if (!secret || secret.length < 32) throw new Error('STUDIO_SECRET must be at least 32 characters');
	const buildCmd = o.buildCmd ?? 'npm run build', tokenMs = o.tokenMs ?? 8 * 3600e3, maxBody = o.maxBody ?? 24 * 1024 * 1024, maxFile = 5 * 1024 * 1024;
	const fails = new Map(); const build = { state: 'idle', startedAt: null, finishedAt: null, exit: null, tail: '' }; let busy = false;
	const tooMany = (k) => { const f = fails.get(k); return f && now() - f.t < 600e3 && f.n >= 5; };
	const noteFail = (k) => { const f = fails.get(k); fails.set(k, f && now() - f.t < 600e3 ? { n: f.n + 1, t: f.t } : { n: 1, t: now() }); };

	function startBuild() {
		if (build.state === 'running') return false;
		Object.assign(build, { state: 'running', startedAt: now(), finishedAt: null, exit: null, tail: '' });
		const p = spawn(buildCmd, { cwd: repo, shell: true, env: process.env });
		const add = (d) => { build.tail = (build.tail + d).slice(-4000); };
		p.stdout.on('data', add); p.stderr.on('data', add);
		const kill = setTimeout(() => p.kill('SIGKILL'), o.buildTimeoutMs ?? 600e3);
		p.on('close', (code) => { clearTimeout(kill); Object.assign(build, { state: code === 0 ? 'ok' : 'failed', exit: code, finishedAt: now() }); });
		return true;
	}

	async function doCommit(body) {
		const { message, files } = body || {};
		if (!Array.isArray(files) || !files.length || files.length > 50) throw Object.assign(new Error('1-50 files required'), { code: 400 });
		const msg = String(message || 'studio: update').replace(/[\r\0]/g, '').slice(0, 200);
		const plan = [];
		for (const f of files) {
			if (!validWritePath(f?.path)) throw Object.assign(new Error(`path not allowed: ${String(f?.path).slice(0, 80)}`), { code: 400 });
			if (f.delete) { plan.push({ p: f.path, del: true }); continue; }
			const buf = typeof f.b64 === 'string' ? Buffer.from(f.b64, 'base64') : typeof f.content === 'string' ? Buffer.from(f.content, 'utf8') : null;
			if (!buf) throw Object.assign(new Error(`no content for ${f.path}`), { code: 400 });
			if (buf.length > maxFile) throw Object.assign(new Error(`file too large: ${f.path}`), { code: 413 });
			if (unsafeContent(f.path, buf)) throw Object.assign(new Error(`unsafe content refused: ${f.path}`), { code: 400 });
			plan.push({ p: f.path, buf });
		}
		const undo = [];
		try {
			for (const x of plan) {
				const abs = path.join(repo, x.p); const had = fs.existsSync(abs); undo.push({ abs, had, old: had ? fs.readFileSync(abs) : null });
				if (x.del) { if (had) fs.rmSync(abs); continue; }
				fs.mkdirSync(path.dirname(abs), { recursive: true }); const tmp = abs + '.studio-tmp'; fs.writeFileSync(tmp, x.buf); fs.renameSync(tmp, abs);
			}
			await git(repo, ['add', '-A', '--', ...plan.map((x) => x.p)]);
			const staged = (await git(repo, ['diff', '--cached', '--name-only'])).trim();
			if (!staged) return { sha: null, unchanged: true };
			await git(repo, ['-c', 'user.name=Finance City Studio', '-c', 'user.email=studio@localhost', 'commit', '--no-verify', '-m', msg]);
			return { sha: (await git(repo, ['rev-parse', 'HEAD'])).trim(), files: staged.split('\n') };
		} catch (e) {
			for (const u of undo.reverse()) { try { if (u.had) fs.writeFileSync(u.abs, u.old); else fs.rmSync(u.abs, { force: true }); } catch { /* best effort */ } }
			try { await git(repo, ['reset', '-q', '--', ...plan.map((x) => x.p)]); } catch { /* nothing staged */ }
			throw e;
		}
	}

	const send = (res, code, obj, extra = {}) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...(o.origin ? { 'access-control-allow-origin': o.origin, 'access-control-allow-headers': 'authorization,content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS', vary: 'origin' } : {}), ...extra }); res.end(JSON.stringify(obj)); };
	const readBody = (req) => new Promise((res, rej) => { let n = 0; const c = []; req.on('data', (d) => { n += d.length; if (n > maxBody) { rej(Object.assign(new Error('body too large'), { code: 413 })); req.destroy(); } else c.push(d); }); req.on('end', () => { try { res(c.length ? JSON.parse(Buffer.concat(c).toString()) : {}); } catch { rej(Object.assign(new Error('bad json'), { code: 400 })); } }); });

	const server = http.createServer(async (req, res) => {
		try {
			const u = new URL(req.url, 'http://x'); const route = u.pathname.replace(/^\/studio-api/, '') || '/';
			if (req.method === 'OPTIONS') return send(res, 204, {});
			const ip = String(req.socket.remoteAddress || '');
			if (req.method === 'POST' && route === '/login') {
				const b = await readBody(req); const k = ip + '|' + String(b.email || '').toLowerCase().slice(0, 80);
				if (tooMany(k)) return send(res, 429, { error: 'too many attempts, wait 10 minutes' });
				if (typeof b.email !== 'string' || typeof b.password !== 'string' || !(await verify(b.email, b.password))) { noteFail(k); return send(res, 401, { error: 'wrong email or password' }); }
				fails.delete(k); const exp = now() + tokenMs; return send(res, 200, { token: makeToken(secret, b.email.toLowerCase(), exp), exp });
			}
			const auth = readToken(secret, (req.headers.authorization || '').replace(/^Bearer /, ''), now());
			if (!auth) return send(res, 401, { error: 'login required' });
			if (req.method === 'GET' && route === '/me') return send(res, 200, { email: auth.sub, exp: auth.exp, build });
			if (req.method === 'GET' && route === '/tree') {
				const out = await git(repo, ['ls-files', '-s', '-z']); const tree = [];
				for (const line of out.split('\0').filter(Boolean)) { const m = line.match(/^\d+ ([0-9a-f]+) \d\t(.+)$/); if (!m || !validReadPath(m[2])) continue; let size = 0; try { size = fs.statSync(path.join(repo, m[2])).size; } catch { /* deleted */ } tree.push({ path: m[2], type: 'blob', sha: m[1], size }); }
				return send(res, 200, { tree, truncated: false });
			}
			if (req.method === 'GET' && route === '/blob') {
				const p = u.searchParams.get('path'); if (!validReadPath(p)) return send(res, 403, { error: 'path not readable' });
				const abs = path.join(repo, p); if (!fs.existsSync(abs) || fs.statSync(abs).size > maxFile) return send(res, 404, { error: 'not found' });
				return send(res, 200, { content: fs.readFileSync(abs).toString('base64'), encoding: 'base64' });
			}
			if (req.method === 'GET' && route === '/build') return send(res, 200, build);
			if (req.method === 'POST' && route === '/build') return send(res, startBuild() ? 202 : 409, build);
			if (req.method === 'POST' && route === '/commit') {
				if (build.state === 'running' || busy) return send(res, 409, { error: 'a build or commit is running; retry in a minute' });
				busy = true; try { const r = await doCommit(await readBody(req)); if (r.sha && o.autoBuild !== false) { startBuild(); r.build = 'started'; } return send(res, 200, r); } finally { busy = false; }
			}
			return send(res, 404, { error: 'not found' });
		} catch (e) { return send(res, e.code && e.code < 600 ? e.code : 500, { error: String(e.message || e).slice(0, 300) }); }
	});
	return Object.assign(server, { build });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const repo = process.env.STUDIO_REPO, secret = process.env.STUDIO_SECRET;
	if (!repo || !fs.existsSync(path.join(repo, '.git'))) { console.error('STUDIO_REPO must be a git working tree'); process.exit(1); }
	const s = createStudioServer({ repo, secret, verify: pbVerify(process.env.PB_URL || 'http://127.0.0.1:8090'), buildCmd: process.env.STUDIO_BUILD_CMD || 'npm run build', origin: process.env.STUDIO_ORIGIN || '' });
	s.listen(Number(process.env.PORT || 8787), process.env.HOST || '127.0.0.1', () => console.log('studio-api listening'));
}
