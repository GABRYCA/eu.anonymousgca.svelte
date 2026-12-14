import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Homepage chart data comes from the same baked history the energy page
 * ships (`static/data/energy-history.json`, refreshed locally with
 * `bun run data:energy`). It is read here at prerender time so the
 * homepage chart can never drift from the committed data, and any
 * failure degrades to a static fallback in the page instead of
 * failing the build.
 *
 * @type {import('./$types').PageServerLoad}
 */
export async function load() {
	try {
		const raw = await readFile(join(process.cwd(), 'static', 'data', 'energy-history.json'), 'utf8');
		const history = JSON.parse(raw);
		const days = Array.isArray(history.days) ? history.days : [];
		const points = days
			.filter((/** @type {{avg?: unknown}} */ d) => typeof d.avg === 'number' && Number.isFinite(d.avg))
			.slice(-30)
			.map((/** @type {{date: string, avg: number}} */ d) => ({ date: d.date, avg: d.avg }));

		if (points.length === 0) return { energyHome: null };

		const mean30 = points.reduce((sum, p) => sum + p.avg, 0) / points.length;
		const minDay = points.reduce((a, b) => (a.avg <= b.avg ? a : b));
		const maxDay = points.reduce((a, b) => (a.avg >= b.avg ? a : b));

		return {
			energyHome: {
				points,
				mean30: Math.round(mean30 * 100) / 100,
				minDay,
				maxDay,
				lastDate: points[points.length - 1].date,
				totalDays: days.length
			}
		};
	} catch {
		return { energyHome: null };
	}
}
