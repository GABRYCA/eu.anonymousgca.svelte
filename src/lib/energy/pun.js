/**
 * Client-side PUN / day-ahead price helpers for the /utility/energy page.
 *
 * Context: the site is fully static (`adapter-static`, prerendered, no server),
 * so everything here runs in the browser. The official GME endpoints
 * (mercatoelettrico.org, api.mercatoelettrico.org) expose no CORS headers and
 * the official API needs credentials, so prices come from the no-key
 * Fraunhofer ISE Energy-Charts API (bidding zone IT-North, CC BY 4.0).
 *
 * Architecture (Sep 2026, revised Dec 2026): history is BAKED at build time
 * by scripts/fetch-energy-history.mjs into static/data/energy-history.json
 * (same-origin, silent, zero console spam — past day-ahead prices are
 * immutable) and painted instantly. Only the last ~3 days are revalidated
 * live, in the browser, through a short list of CORS mirrors tried one at a
 * time (sequential waterfall with per-mirror throttle cooldowns — see
 * MIRRORS below for why racing them was the bug), then merged over the
 * bake. localStorage caches and a bundled sample shape remain as deeper
 * fallbacks, in that order.
 *
 * True PUN (the national purchase-weighted average) is NOT available on any
 * no-key API — the page labels the series honestly as "Zona Nord (proxy PUN)".
 */

export const ENERGY_ZONE = 'IT-North';
export const CACHE_KEY = 'pun-cache-v1';
/** Keep cached days for 6h — respects the ~2 req/min Energy-Charts limit. */
export const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
/**
 * Stale-cache grace: an expired cache is still far better than demo data.
 * Day-ahead prices for past days are immutable, so a cache up to 30 days old
 * stays a truthful fallback when the network fails.
 */
export const STALE_GRACE_MS = 30 * 24 * 60 * 60 * 1000;
/** Per-range trend caches (daily summaries, immutable history → long grace). */
export const trendCacheKey = (/** @type {string} */ span) => `pun-trend-v1-${span}`;
export const TREND_SPANS = ['7d', '30d', '365d'];
/** Range presets exposed to the /energy page (days back from today). */
export const RANGE_DAYS = { '7g': 7, '30g': 30, '12m': 365 };
/**
 * Live-overlay budget: one shared fetch (see fetchLiveOverlay) serving every
 * view, reused for 15 min (matches the page's auto-refresh cadence), with a
 * 10s cap per mirror attempt. The baked history paints instantly underneath,
 * so a slow overlay never blocks the chart.
 */
const LIVE_REUSE_MS = 15 * 60 * 1000;
const MIRROR_TIMEOUT_MS = 10000;
/** Stop starting new mirror attempts after this; a throttled retry (pass 2) may still follow. */
const LIVE_BUDGET_MS = 45000;
const V1_BASE = 'https://api.energy-charts.info/price';

/**
 * Unwrap a Jina Reader response: the upstream JSON body sits after the
 * "Markdown Content:" marker (verified Dec 2026). Falls back to slicing at
 * the first `{` so a wrapper change degrades to a parse failure, not a crash.
 * @param {string} text
 */
function parseJinaReader(text) {
	const marker = 'Markdown Content:';
	const at = text.indexOf(marker);
	const body = (at >= 0 ? text.slice(at + marker.length) : text).trim();
	const start = body.indexOf('{');
	return JSON.parse(start >= 0 ? body.slice(start) : body);
}

/**
 * CORS mirrors for the tiny live revalidation (last ~3 days only — history
 * ships baked with the site, see scripts/fetch-energy-history.mjs).
 *
 * Root cause of the old "live fetch almost always fails" (measured live,
 * Dec 2026): api.energy-charts.info throttles per client IP — three rapid
 * requests pass, then HTTP 429 with `Retry-After: ~29` for ~30s. Every
 * public proxy egresses from a small shared IP pool, so by the time a
 * visitor arrives that pool's budget is usually spent by other sites'
 * visitors; only sporadic requests land in a fresh window. The old code
 * made it worse by racing three mirrors at once (three upstream hits per
 * page view through two shared IPs, maximising throttling), and two of its
 * three mirrors were dead anyway: codetabs' proxy is shut down (HTTP 521)
 * and allorigins flaps between 200, instant 500 and ~19s-late 522s —
 * longer than the old 15s client timeout, so even its slow successes were
 * aborted. corsproxy.io / cors.lol now require API keys.
 *
 * Strategy now: ONE sequential waterfall (healthiest mirror first, ≤10s
 * each), honouring 429 `Retry-After` as a per-mirror cooldown and retrying
 * the best mirrors once after the shortest cooldown expires. Successes are
 * shared session-wide for 15 min, so a visit costs the upstream pool at
 * most a couple of hits instead of a race per view. Probes (Dec 2026):
 * cors.dev ≈150 ms but throttles hard under burst, r.jina.ai ≈1 s and
 * edge-cached (its per-IP limit is the visitor's own), cors.page ≈0.2–0.5 s,
 * allorigins intermittent. No custom headers are sent anywhere: they would
 * trigger CORS preflights the mirrors mishandle.
 */
const MIRRORS = [
	{
		id: 'cors.dev',
		url: (/** @type {string} */ t) => `https://proxy.cors.dev/${t}`,
		unwrap: async (/** @type {Response} */ res) => await res.json()
	},
	{
		id: 'jina',
		url: (/** @type {string} */ t) => `https://r.jina.ai/${t}`,
		unwrap: async (/** @type {Response} */ res) => parseJinaReader(await res.text())
	},
	{
		id: 'cors.page',
		url: (/** @type {string} */ t) => `https://cors.page/${t}`,
		unwrap: async (/** @type {Response} */ res) => await res.json()
	},
	{
		id: 'allorigins-get',
		url: (/** @type {string} */ t) => `https://api.allorigins.win/get?url=${encodeURIComponent(t)}`,
		unwrap: async (/** @type {Response} */ res) => JSON.parse((await res.json()).contents)
	},
	{
		id: 'allorigins-raw',
		url: (/** @type {string} */ t) => `https://api.allorigins.win/raw?url=${encodeURIComponent(t)}`,
		unwrap: async (/** @type {Response} */ res) => await res.json()
	}
];

/** Per-mirror session health: last success, throttle cooldown, failure count. */
const mirrorState = new Map();

/** @param {string} id */
function mirrorInfo(id) {
	let info = mirrorState.get(id);
	if (!info) {
		info = { okAt: 0, cooldownUntil: 0, fails: 0 };
		mirrorState.set(id, info);
	}
	return info;
}

/**
 * Mirrors ordered for the next attempt: not cooling down first, then most
 * recent success, then fewest failures, then declaration order.
 */
function orderedMirrors() {
	const now = Date.now();
	return MIRRORS.map((m, i) => ({ m, i, info: mirrorInfo(m.id) }))
		.sort((a, b) => {
			const aCool = a.info.cooldownUntil > now ? 1 : 0;
			const bCool = b.info.cooldownUntil > now ? 1 : 0;
			if (aCool !== bCool) return aCool - bCool;
			if (a.info.okAt !== b.info.okAt) return b.info.okAt - a.info.okAt;
			if (a.info.fails !== b.info.fails) return a.info.fails - b.info.fails;
			return a.i - b.i;
		})
		.map((x) => x.m);
}

const sleepMs = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

/** Plausible 24h shapes (€/MWh) used for prerender + offline fallback. */
const SAMPLE_TODAY = [
	112.4, 104.8, 98.2, 94.6, 96.1, 108.3, 132.7, 158.9, 176.4, 168.2, 154.6, 142.1, 136.8, 134.2, 138.9, 146.5, 158.3,
	189.7, 224.6, 248.3, 231.9, 198.4, 162.7, 131.2
];
const SAMPLE_YESTERDAY = [
	121.6, 110.2, 101.5, 96.8, 99.4, 115.7, 141.2, 166.3, 182.1, 174.8, 159.3, 147.6, 141.9, 139.5, 143.8, 151.2, 164.9,
	198.2, 236.1, 261.4, 242.7, 207.5, 171.3, 139.8
];

/**
 * Current date key (YYYY-MM-DD) in Europe/Rome, without relying on server TZ.
 * @param {Date} [now]
 */
export function romeDateKey(now = new Date()) {
	const parts = new Intl.DateTimeFormat('en-CA', {
		timeZone: 'Europe/Rome',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).formatToParts(now);
	const get = (/** @type {string} */ t) => parts.find((p) => p.type === t)?.value ?? '';
	return `${get('year')}-${get('month')}-${get('day')}`;
}

/**
 * Shift a YYYY-MM-DD key by n days (UTC noon avoids DST edge cases).
 * @param {string} iso
 * @param {number} n
 */
export function shiftDateKey(iso, n) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '') || !Number.isFinite(n)) return iso;
	const d = new Date(`${iso}T12:00:00Z`);
	if (!Number.isFinite(d.getTime())) return iso;
	d.setUTCDate(d.getUTCDate() + Math.trunc(n));
	return d.toISOString().slice(0, 10);
}

/** Current hour (0–23) in Europe/Rome. */
export function romeHour() {
	return Number(
		new Intl.DateTimeFormat('en-GB', {
			timeZone: 'Europe/Rome',
			hour: '2-digit',
			hourCycle: 'h23'
		}).format(new Date())
	);
}

/**
 * Aggregate 15-min v2 points into 24 hourly means (classic PUN chart shape).
 * Groups by the wall-clock hour already present in the Rome-offset timestamp,
 * so DST transitions cannot misplace a quarter-hour.
 * @param {{ timestamp: string, values: { day_ahead_price: number | null } }[]} points
 * @returns {Map<string, (number | null)[]>} day key -> 24 hourly means
 */
export function aggregate15toHourly(points) {
	/** @type {Map<string, { sum: number[]; count: number[] }>} */
	const acc = new Map();
	for (const p of points) {
		const price = p?.values?.day_ahead_price;
		if (typeof price !== 'number' || !Number.isFinite(price)) continue;
		const day = p.timestamp.slice(0, 10);
		const hour = Number(p.timestamp.slice(11, 13));
		if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !(hour >= 0 && hour <= 23)) continue;
		let entry = acc.get(day);
		if (!entry) {
			entry = { sum: new Array(24).fill(0), count: new Array(24).fill(0) };
			acc.set(day, entry);
		}
		entry.sum[hour] += price;
		entry.count[hour] += 1;
	}
	/** @type {Map<string, (number | null)[]>} */
	const out = new Map();
	for (const [day, entry] of acc) {
		out.set(
			day,
			entry.sum.map((s, h) => (entry.count[h] > 0 ? Math.round((s / entry.count[h]) * 100) / 100 : null))
		);
	}
	return out;
}

/**
 * Parse a v1 (hourly unix_seconds + price) payload into day -> hourly.
 * @param {{ unix_seconds?: number[], price?: (number | null)[] }} json
 */
export function parseV1(json) {
	/** @type {Map<string, (number | null)[]>} */
	const out = new Map();
	const secs = Array.isArray(json?.unix_seconds) ? json.unix_seconds : [];
	const prices = Array.isArray(json?.price) ? json.price : [];
	const fmt = new Intl.DateTimeFormat('en-CA', {
		timeZone: 'Europe/Rome',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		hourCycle: 'h23'
	});
	secs.forEach((s, i) => {
		const price = prices[i];
		if (!Number.isFinite(s) || typeof price !== 'number' || !Number.isFinite(price)) return;
		const when = new Date(s * 1000);
		if (!Number.isFinite(when.getTime())) return;
		const parts = fmt.formatToParts(when);
		const get = (/** @type {string} */ t) => parts.find((p) => p.type === t)?.value ?? '';
		const day = `${get('year')}-${get('month')}-${get('day')}`;
		const hour = Number(get('hour'));
		if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !(hour >= 0 && hour <= 23)) return;
		if (!out.has(day)) out.set(day, new Array(24).fill(null));
		out.get(day)[hour] = Math.round(price * 100) / 100;
	});
	return out;
}

/**
 * @param {Map<string, (number | null)[]>} byDay
 * @returns {{ date: string, hourly: (number | null)[], avg: number | null, min: number | null, max: number | null, minHour: number, maxHour: number }[]}
 */
export function toDaySummaries(byDay) {
	return [...byDay.entries()]
		.sort(([a], [b]) => (a < b ? -1 : 1))
		.map(([date, hourly]) => {
			const valid = hourly.map((v, h) => ({ v, h })).filter((d) => typeof d.v === 'number');
			const values = valid.map((d) => /** @type {number} */ (d.v));
			const avg =
				values.length > 0 ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100 : null;
			const min = values.length > 0 ? Math.min(...values) : null;
			const max = values.length > 0 ? Math.max(...values) : null;
			return {
				date,
				hourly,
				avg,
				min,
				max,
				minHour: valid.find((d) => d.v === min)?.h ?? 0,
				maxHour: valid.find((d) => d.v === max)?.h ?? 0
			};
		});
}

/**
 * Cheapest sliding window of `size` consecutive hours (e.g. best 3h slot
 * to run energy-hungry appliances).
 * @param {(number | null)[]} hourly
 * @param {number} [size]
 */
export function cheapestWindow(hourly, size = 3) {
	if (!Array.isArray(hourly) || !Number.isInteger(size) || size < 1) return null;
	let best = null;
	for (let h = 0; h + size <= hourly.length; h++) {
		const slice = hourly.slice(h, h + size);
		if (slice.length !== size || slice.some((v) => typeof v !== 'number' || !Number.isFinite(v))) continue;
		const avg = slice.reduce((a, b) => a + /** @type {number} */ (b), 0) / size;
		if (!best || avg < best.avg) best = { startHour: h, avg: Math.round(avg * 100) / 100 };
	}
	return best;
}

/** Sample days anchored to the real Rome calendar (stale-looking dates are worse than demo data). */
export function getSampleDays() {
	const today = romeDateKey();
	const byDay = new Map([
		[shiftDateKey(today, -1), [...SAMPLE_YESTERDAY]],
		[today, [...SAMPLE_TODAY]]
	]);
	return toDaySummaries(byDay);
}

/**
 * Minimal structural validation for day summaries coming from storage or the
 * baked JSON file: a hand-edited or corrupted cache must never reach the
 * page renderers (they index `d.date` / `d.hourly` directly).
 * @param {unknown} value
 * @returns {value is { date: string, hourly: (number | null)[], avg: number | null, min: number | null, max: number | null, minHour: number, maxHour: number }}
 */
export function isValidDaySummary(value) {
	if (!value || typeof value !== 'object') return false;
	const d = /** @type {Record<string, unknown>} */ (value);
	if (typeof d.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return false;
	if (!Array.isArray(d.hourly) || d.hourly.length !== 24) return false;
	if (!d.hourly.every((v) => v === null || (typeof v === 'number' && Number.isFinite(v)))) return false;
	for (const key of ['avg', 'min', 'max']) {
		const v = d[key];
		if (!(v === null || (typeof v === 'number' && Number.isFinite(v)))) return false;
	}
	return Number.isInteger(d.minHour) && Number.isInteger(d.maxHour);
}

/**
 * Validate a cache payload `{ts, days}`: finite, not future-dated timestamp
 * and at least one structurally valid day (invalid days are dropped).
 * @param {unknown} parsed
 * @returns {{ ts: number, days: ReturnType<typeof toDaySummaries> } | null}
 */
function validCachePayload(parsed) {
	if (!parsed || typeof parsed !== 'object') return null;
	const p = /** @type {Record<string, unknown>} */ (parsed);
	if (typeof p.ts !== 'number' || !Number.isFinite(p.ts) || p.ts > Date.now() + 60000) return null;
	if (!Array.isArray(p.days)) return null;
	const days = p.days.filter(isValidDaySummary);
	return days.length > 0 ? { ts: p.ts, days } : null;
}

/** Read the localStorage cache; returns null when missing/stale/corrupt. */
export function loadCached() {
	try {
		const raw = localStorage.getItem(CACHE_KEY);
		if (!raw) return null;
		const parsed = validCachePayload(JSON.parse(raw));
		if (!parsed) return null;
		if (Date.now() - parsed.ts > CACHE_TTL_MS) return null;
		return parsed;
	} catch {
		return null;
	}
}

/**
 * Read the localStorage cache even when expired (up to STALE_GRACE_MS).
 * Past day-ahead prices are immutable, so a stale cache stays truthful and
 * beats demo data. Returns `{ days, ts, stale: true }` or null.
 */
export function loadStaleCache() {
	try {
		const raw = localStorage.getItem(CACHE_KEY);
		if (!raw) return null;
		const parsed = validCachePayload(JSON.parse(raw));
		if (!parsed) return null;
		if (Date.now() - parsed.ts > STALE_GRACE_MS) return null;
		return { days: parsed.days, ts: parsed.ts, stale: true };
	} catch {
		return null;
	}
}

/** @param {{ date: string, hourly: (number | null)[] }[]} days */
export function saveCache(days) {
	try {
		localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), days }));
	} catch {
		// Private mode / quota — caching is best-effort only.
	}
}

/** Read a per-range trend cache. `allowStale` extends grace to STALE_GRACE_MS. */
export function loadTrendCache(/** @type {string} */ span, /** @type {boolean} */ allowStale = false) {
	try {
		const raw = localStorage.getItem(trendCacheKey(span));
		if (!raw) return null;
		const parsed = validCachePayload(JSON.parse(raw));
		if (!parsed) return null;
		const age = Date.now() - parsed.ts;
		if (age > CACHE_TTL_MS && !(allowStale && age <= STALE_GRACE_MS)) return null;
		return { days: parsed.days, ts: parsed.ts, stale: age > CACHE_TTL_MS };
	} catch {
		return null;
	}
}

/** @param {string} span @param {{ date: string, hourly: (number | null)[] }[]} days */
export function saveTrendCache(span, days) {
	try {
		localStorage.setItem(trendCacheKey(span), JSON.stringify({ ts: Date.now(), days }));
	} catch {
		// Private mode / quota — caching is best-effort only.
	}
}

/**
 * Baked history shipped with the site (see scripts/fetch-energy-history.mjs):
 * real day summaries in the `toDaySummaries()` shape, frozen at build time.
 * Same-origin static JSON → no CORS, no proxy, no console spam. Past days
 * are immutable, so only the tail can be stale (covered by the live overlay).
 * @param {string} bakedUrl absolute app path, e.g. `asset('data/energy-history.json')`
 * @returns {Promise<{ days: ReturnType<typeof toDaySummaries>, generatedAt: string } | null>}
 */
let bakedPromise = null;
let bakedUrlSeen = '';

export function loadBakedHistory(bakedUrl) {
	if (!bakedUrl || typeof fetch !== 'function') return Promise.resolve(null);
	if (bakedPromise && bakedUrlSeen === bakedUrl) return bakedPromise;
	bakedUrlSeen = bakedUrl;
	const job = (async () => {
		const ctrl = new AbortController();
		const timer = setTimeout(() => ctrl.abort(), 10000);
		try {
			const res = await fetch(bakedUrl, { signal: ctrl.signal });
			if (!res.ok) return null;
			const json = await res.json();
			if (!json || !Array.isArray(json.days)) return null;
			const days = json.days.filter(isValidDaySummary);
			if (days.length === 0) return null;
			return { days, generatedAt: typeof json.generatedAt === 'string' ? json.generatedAt : '' };
		} catch {
			return null;
		} finally {
			clearTimeout(timer);
		}
	})();
	bakedPromise = job;
	// A failed or hung first attempt must not poison the whole session: drop
	// the cached promise when it resolves to nothing so the next call retries.
	job.then((result) => {
		if (!result && bakedPromise === job) bakedPromise = null;
	});
	return bakedPromise;
}

/**
 * Baked days inside [startKey, endKey] (same-origin, instant after first load).
 * @param {string} bakedUrl absolute app path of the baked history JSON
 * @param {string} startKey YYYY-MM-DD inclusive
 * @param {string} endKey YYYY-MM-DD inclusive
 * @returns {Promise<{ days: ReturnType<typeof toDaySummaries>, generatedAt: string } | null>}
 */
export async function getBakedSlice(bakedUrl, startKey, endKey) {
	const baked = await loadBakedHistory(bakedUrl).catch(() => null);
	if (!baked) return null;
	return { days: baked.days.filter((d) => d.date >= startKey && d.date <= endKey), generatedAt: baked.generatedAt };
}

/** Epoch ms for a baked `generatedAt` ISO string (0 when unusable). @param {string} iso */
function bakedTs(iso) {
	const ts = iso ? Date.parse(iso) : NaN;
	return Number.isFinite(ts) ? ts : 0;
}

/**
 * Merge day summaries by date; the overlay wins (live over baked).
 * @param {ReturnType<typeof toDaySummaries>} base
 * @param {ReturnType<typeof toDaySummaries>} overlay
 */
export function mergeDaySummaries(base, overlay) {
	const m = new Map(base.map((d) => [d.date, d]));
	for (const d of overlay) m.set(d.date, d);
	return [...m.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/**
 * One mirror attempt: fetch, unwrap, parse, and require at least one day
 * with a real average (guards against proxies serving a cached error page
 * as a 200). A 429 carries its `Retry-After` (seconds) as `retryAfterMs`.
 * @param {(typeof MIRRORS)[number]} mirror
 * @param {string} target upstream URL (mirrors embed it as-is or encoded)
 * @param {(json: any) => ReturnType<typeof toDaySummaries>} parse
 */
async function attemptMirror(mirror, target, parse) {
	const ctrl = new AbortController();
	const timer = setTimeout(() => ctrl.abort(), MIRROR_TIMEOUT_MS);
	try {
		const res = await fetch(mirror.url(target), { signal: ctrl.signal, cache: 'no-store', credentials: 'omit' });
		if (res.status === 429) {
			const ra = Number(res.headers.get('retry-after'));
			const secs = Number.isFinite(ra) && ra > 0 ? ra : 30;
			throw Object.assign(new Error(`${mirror.id}: HTTP 429`), {
				retryAfterMs: Math.min(Math.max(secs * 1000, 5000), 120000)
			});
		}
		if (!res.ok) throw new Error(`${mirror.id}: HTTP ${res.status}`);
		const days = parse(await mirror.unwrap(res));
		if (!Array.isArray(days) || days.length === 0 || !days.some((d) => typeof d.avg === 'number'))
			throw new Error(`${mirror.id}: risposta vuota.`);
		return days;
	} finally {
		clearTimeout(timer);
	}
}

/**
 * Sequential mirror waterfall for one small JSON payload: healthiest mirror
 * first, one at a time (racing burned the shared per-IP upstream budget —
 * see MIRRORS). If every mirror fails but at least one was throttled (429),
 * wait out the shortest cooldown and retry the two healthiest mirrors once:
 * the window is ~30s, so a single retry after it often lands. Session health
 * (cooldowns, last success) is remembered across calls.
 * @param {string} target upstream URL (mirrors embed it as-is or encoded)
 * @param {(json: any) => ReturnType<typeof toDaySummaries>} parse
 * @returns {Promise<{ days: ReturnType<typeof toDaySummaries>, mirror: string }>}
 */
async function fetchViaMirrors(target, parse) {
	const startedAt = Date.now();
	/** @param {(typeof MIRRORS)[number][]} mirrors */
	const attemptPass = async (mirrors) => {
		for (const mirror of mirrors) {
			if (Date.now() - startedAt > LIVE_BUDGET_MS) break;
			const info = mirrorInfo(mirror.id);
			try {
				const days = await attemptMirror(mirror, target, parse);
				info.okAt = Date.now();
				info.cooldownUntil = 0;
				info.fails = 0;
				return { days, mirror: mirror.id };
			} catch (err) {
				info.fails += 1;
				const ra = /** @type {{ retryAfterMs?: unknown }} */ (/** @type {unknown} */ (err))?.retryAfterMs;
				if (typeof ra === 'number' && Number.isFinite(ra)) info.cooldownUntil = Date.now() + ra;
			}
		}
		return null;
	};
	const first = await attemptPass(orderedMirrors());
	if (first) return first;
	const now = Date.now();
	let earliest = Infinity;
	for (const m of MIRRORS) earliest = Math.min(earliest, mirrorInfo(m.id).cooldownUntil);
	const waitMs = earliest - now;
	if (Number.isFinite(waitMs) && waitMs > 0 && waitMs <= 30000 && now - startedAt + waitMs < LIVE_BUDGET_MS) {
		await sleepMs(waitMs + 250);
		const second = await attemptPass(orderedMirrors().slice(0, 2));
		if (second) return second;
	}
	throw new Error('Rete non disponibile.');
}

/** Parse a v1 (hourly unix_seconds + price) payload into day summaries. */
function parseV1Payload(/** @type {any} */ json) {
	return toDaySummaries(parseV1(json));
}

/** Session memo + in-flight promise for the shared live overlay. */
let liveMemo = null;
let liveInflight = null;

/**
 * The one live revalidation shared by every view: yesterday→tomorrow via v1
 * (compact hourly, ~6 KB), fetched in the browser through the mirror
 * waterfall. Concurrent callers join the same in-flight request; results
 * are reused for LIVE_REUSE_MS (the page's auto-refresh cadence) unless
 * `force` asks for a fresh attempt (manual "Aggiorna"). Resolves to null —
 * never rejects — when every mirror fails: the baked history underneath is
 * already on screen by then.
 * @param {{ force?: boolean }} [options]
 * @returns {Promise<{ days: ReturnType<typeof toDaySummaries>, mirror: string, fetchedAt: number } | null>}
 */
export async function fetchLiveOverlay(options = {}) {
	if (!options.force && liveMemo && Date.now() - liveMemo.at < LIVE_REUSE_MS) {
		// Near Rome midnight a memo from just before midnight lacks the new
		// today/tomorrow coverage: only reuse it when it still covers the
		// current yesterday to tomorrow window.
		const today = romeDateKey();
		const covers =
			liveMemo.days.some((d) => d.date === shiftDateKey(today, -1)) &&
			liveMemo.days.some((d) => d.date === shiftDateKey(today, 1));
		if (covers) return { days: liveMemo.days, mirror: liveMemo.mirror, fetchedAt: liveMemo.at };
	}
	if (liveInflight) return await liveInflight;
	const job = (async () => {
		try {
			const today = romeDateKey();
			const target = `${V1_BASE}?bzn=${ENERGY_ZONE}&start=${shiftDateKey(today, -1)}&end=${shiftDateKey(today, 1)}`;
			const r = await fetchViaMirrors(target, parseV1Payload);
			liveMemo = { at: Date.now(), days: r.days, mirror: r.mirror };
			return { days: r.days, mirror: r.mirror, fetchedAt: liveMemo.at };
		} catch {
			return null;
		}
	})();
	liveInflight = job;
	try {
		return await job;
	} finally {
		if (liveInflight === job) liveInflight = null;
	}
}

/** Human "data aggiornati al" label for a baked generatedAt ISO string. */
function bakedLabel(/** @type {string} */ generatedAt) {
	try {
		if (!generatedAt) return '';
		return new Date(generatedAt).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
	} catch {
		return '';
	}
}

/** In-flight deduplication: one network trip per range even under double clicks. */
const inflight = new Map();

/**
 * The 3-day window (yesterday→tomorrow, hourly): baked history paints the
 * moment it loads (same-origin, silent) via `onPaint`, then ONE shared live
 * overlay (fetchLiveOverlay) updates the tail — tomorrow only exists live.
 * A fresh localStorage cache that already covers the whole window (today +
 * tomorrow, i.e. fetched after the day-ahead auction) skips the network
 * entirely unless `force` is set (manual "Aggiorna"). Falls back to baked →
 * fresh cache → stale cache → sample, in that order — demo data is a true
 * last resort.
 * @param {string} [bakedUrl] absolute app path of the baked history JSON
 * @param {{ force?: boolean, onPaint?: (r: { days: ReturnType<typeof toDaySummaries>, source: 'cache', fetchedAt: number }) => void }} [options]
 * @returns {Promise<{ days: ReturnType<typeof toDaySummaries>, source: 'live' | 'proxy' | 'cache' | 'sample', fetchedAt: number, note?: string }>}
 */
export async function fetchPunWindow(bakedUrl = '', options = {}) {
	const key = 'window-3d';
	if (inflight.has(key)) return inflight.get(key);
	const job = (async () => {
		const force = !!options.force;
		const today = romeDateKey();
		const start = shiftDateKey(today, -1);
		const end = shiftDateKey(today, 1);
		const inWindow = (/** @type {{ date: string }} */ d) => d.date >= start && d.date <= end;

		const fresh = loadCached();
		const freshDays = fresh ? fresh.days.filter(inWindow) : [];
		const coversWindow = freshDays.some((d) => d.date === start) && freshDays.some((d) => d.date === end);
		if (!force && fresh && coversWindow) return { days: freshDays, source: 'cache', fetchedAt: fresh.ts };

		// Start the shared overlay now; paint baked (+fresh cache over it) meanwhile.
		const livePromise = fetchLiveOverlay({ force });
		const baked = await getBakedSlice(bakedUrl, start, end).catch(() => null);
		const bakedDays = baked ? baked.days : [];
		const painted = mergeDaySummaries(bakedDays, freshDays);
		const paintedAt = fresh?.ts || bakedTs(baked?.generatedAt ?? '') || Date.now();
		if (painted.length > 0) options.onPaint?.({ days: painted, source: 'cache', fetchedAt: paintedAt });

		const live = await livePromise;
		const merged = mergeDaySummaries(painted, live?.days ?? []);
		if (merged.length > 0) {
			saveCache(merged);
			if (live) return { days: merged, source: 'proxy', fetchedAt: live.fetchedAt };
			return {
				days: merged,
				source: 'cache',
				fetchedAt: paintedAt,
				note: `Dati aggiornati al ${bakedLabel(baked?.generatedAt ?? '')}: la rete non ha risposto.`
			};
		}

		// No baked file (first run before bake?) and no network: caches, then sample.
		const cached = loadCached();
		if (cached) return { days: cached.days, source: 'cache', fetchedAt: cached.ts };
		const stale = loadStaleCache();
		if (stale)
			return {
				days: stale.days,
				source: 'cache',
				fetchedAt: stale.ts,
				note: 'Dati di qualche giorno fa: la rete non ha risposto.'
			};
		return {
			days: getSampleDays(),
			source: 'sample',
			fetchedAt: Date.now(),
			note: 'Rete non disponibile.'
		};
	})();
	inflight.set(key, job);
	try {
		return await job;
	} finally {
		inflight.delete(key);
	}
}

/**
 * The last `spanDays` of daily summaries (today included) for the trend
 * views (7g / 30g / 12m): baked history slice paints the moment it loads
 * (same-origin, silent — zero cross-origin requests) via `onPaint`, then
 * the shared live overlay refreshes the recent tail. A fresh per-span
 * cache skips the network entirely unless `force` is set (manual
 * "Aggiorna"). On total failure a stale per-span cache wins over the
 * short-window cache, which wins over deterministic demo data — the trend
 * never paints empty.
 * @param {number} spanDays
 * @param {string} [bakedUrl] absolute app path of the baked history JSON
 * @param {{ force?: boolean, onPaint?: (r: { days: ReturnType<typeof toDaySummaries>, source: 'cache', fetchedAt: number }) => void }} [options]
 * @returns {Promise<{ days: ReturnType<typeof toDaySummaries>, source: 'live' | 'proxy' | 'cache' | 'sample', fetchedAt: number, note?: string }>}
 */
export async function fetchTrendDaily(spanDays, bakedUrl = '', options = {}) {
	const span = spanDays >= 300 ? '365d' : spanDays >= 20 ? '30d' : '7d';
	const key = `trend-${span}`;
	if (inflight.has(key)) return inflight.get(key);
	const job = (async () => {
		const force = !!options.force;
		const today = romeDateKey();
		const start = shiftDateKey(today, -(spanDays - 1));
		const end = today;
		const inSpan = (/** @type {{ date: string }} */ d) => d.date >= start && d.date <= end;

		// Fresh per-span cache: skip everything entirely (unless forced).
		const fresh = loadTrendCache(span);
		if (!force && fresh) return { days: fresh.days, source: 'cache', fetchedAt: fresh.ts };

		// Start the shared overlay now; paint the baked slice meanwhile.
		const livePromise = fetchLiveOverlay({ force });
		const baked = await getBakedSlice(bakedUrl, start, end).catch(() => null);
		const bakedSlice = baked ? baked.days : [];
		const bakedAt = bakedTs(baked?.generatedAt ?? '');
		if (bakedSlice.length > 0)
			options.onPaint?.({ days: bakedSlice, source: 'cache', fetchedAt: bakedAt || Date.now() });

		const live = await livePromise;
		const days = mergeDaySummaries(bakedSlice, (live?.days ?? []).filter(inSpan));
		if (days.length > 0) {
			if (live) {
				saveTrendCache(span, days);
				return {
					days,
					source: 'proxy',
					fetchedAt: live.fetchedAt,
					note: bakedSlice.length > 0 ? `Storico al ${bakedLabel(baked?.generatedAt ?? '')}, ultimi giorni live.` : ''
				};
			}
			return {
				days,
				source: 'cache',
				fetchedAt: bakedAt || Date.now(),
				note: `Dati aggiornati al ${bakedLabel(baked?.generatedAt ?? '')}: la rete non ha risposto.`
			};
		}

		// Fallbacks, best first: stale per-span cache → stale short cache →
		// deterministic demo trend (clearly labelled).
		const stale = loadTrendCache(span, true);
		if (stale)
			return {
				days: stale.days,
				source: 'cache',
				fetchedAt: stale.ts,
				note: 'Dati di qualche giorno fa: la rete non ha risposto.'
			};
		const staleShort = loadStaleCache();
		if (staleShort) {
			const short = staleShort.days.filter(inSpan);
			if (short.length > 0)
				return {
					days: short,
					source: 'cache',
					fetchedAt: staleShort.ts,
					note: 'Solo gli ultimi giorni disponibili in cache.'
				};
		}
		return { days: getDemoTrend(spanDays), source: 'sample', fetchedAt: Date.now(), note: 'Rete non disponibile.' };
	})();
	inflight.set(key, job);
	try {
		return await job;
	} finally {
		inflight.delete(key);
	}
}

/**
 * Roll daily summaries up into monthly buckets (YYYY-MM key): mean of daily
 * means, plus the month's absolute min/max and covered day count.
 * @param {ReturnType<typeof toDaySummaries>} daily
 */
export function toMonthlySummaries(daily) {
	/** @type {Map<string, { sum: number; n: number; min: number | null; max: number | null; days: number }>} */
	const acc = new Map();
	for (const d of daily) {
		if (!d || typeof d.date !== 'string' || !/^\d{4}-\d{2}$/.test(d.date.slice(0, 7))) continue;
		const key = d.date.slice(0, 7);
		let e = acc.get(key);
		if (!e) {
			e = { sum: 0, n: 0, min: null, max: null, days: 0 };
			acc.set(key, e);
		}
		if (typeof d.avg === 'number') {
			e.sum += d.avg;
			e.n += 1;
		}
		if (typeof d.min === 'number') e.min = e.min === null ? d.min : Math.min(e.min, d.min);
		if (typeof d.max === 'number') e.max = e.max === null ? d.max : Math.max(e.max, d.max);
		e.days += 1;
	}
	return [...acc.entries()]
		.sort(([a], [b]) => (a < b ? -1 : 1))
		.map(([month, e]) => ({
			month,
			avg: e.n > 0 ? Math.round((e.sum / e.n) * 100) / 100 : null,
			min: e.min,
			max: e.max,
			days: e.days
		}));
}

/** Deterministic demo daily trend anchored to the real calendar (offline fallback). */
export function getDemoTrend(/** @type {number} */ spanDays) {
	const today = romeDateKey();
	const baseA = SAMPLE_TODAY.reduce((a, b) => a + b, 0) / SAMPLE_TODAY.length;
	const baseB = SAMPLE_YESTERDAY.reduce((a, b) => a + b, 0) / SAMPLE_YESTERDAY.length;
	const byDay = new Map();
	for (let i = spanDays - 1; i >= 0; i--) {
		const date = shiftDateKey(today, -i);
		// Gentle deterministic wave so the demo trend looks alive (±12%).
		const wobble = 1 + 0.12 * Math.sin(i * 0.7) * Math.cos(i * 0.23);
		const avg = Math.round((i % 2 === 0 ? baseA : baseB) * wobble * 100) / 100;
		const hourly = SAMPLE_TODAY.map((v) => Math.round(v * (avg / baseA) * 100) / 100);
		byDay.set(date, hourly);
	}
	return toDaySummaries(byDay);
}

/**
 * Format a €/MWh value for the selected unit (Italian locale).
 * @param {number | null} valueMWh
 * @param {'eur-mwh' | 'ckwh'} unit
 */
export function formatPrice(valueMWh, unit) {
	if (valueMWh === null || valueMWh === undefined || !Number.isFinite(valueMWh)) return '—';
	try {
		if (unit === 'ckwh') {
			return `${(valueMWh / 10).toLocaleString('it-IT', {
				maximumFractionDigits: 2,
				minimumFractionDigits: 2
			})} c€/kWh`;
		}
		return `${valueMWh.toLocaleString('it-IT', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} €/MWh`;
	} catch {
		return unit === 'ckwh' ? `${(valueMWh / 10).toFixed(2)} c€/kWh` : `${valueMWh.toFixed(1)} €/MWh`;
	}
}

/**
 * Cost of consuming `kwh` at a given €/MWh price (Italian locale).
 * @param {number} kwh
 * @param {number | null} priceMWh
 */
export function costForKwh(kwh, priceMWh) {
	if (!Number.isFinite(kwh) || kwh <= 0 || priceMWh === null || !Number.isFinite(priceMWh)) return '—';
	const eur = (kwh * priceMWh) / 1000;
	try {
		return eur.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
	} catch {
		return `€ ${eur.toFixed(2)}`;
	}
}

/**
 * Human day label relative to the Rome today (Ieri / Oggi / Domani / date).
 * @param {string} dateKey
 */
export function dayLabel(dateKey) {
	const today = romeDateKey();
	if (dateKey === today) return 'Oggi';
	if (dateKey === shiftDateKey(today, -1)) return 'Ieri';
	if (dateKey === shiftDateKey(today, 1)) return 'Domani';
	try {
		const parsed = new Date(`${dateKey}T12:00:00`);
		if (!Number.isFinite(parsed.getTime())) return dateKey;
		return parsed.toLocaleDateString('it-IT', {
			weekday: 'short',
			day: 'numeric',
			month: 'short'
		});
	} catch {
		return dateKey;
	}
}
