/**
 * RAL to net salary engine for the /utility/stipendio page.
 *
 * Scope of the model (labelled in the page, keep it that way):
 * - full-year dependent employee, single employer, no other income;
 * - RAL seen as the gross pay actually paid in payslips (12, 13 or 14
 *   mensilita, recurring fixed items included), excluding the TFR accrual,
 *   which is shown only as an informational estimate (about 6.91% of RAL);
 * - no family detrazioni, no deductible expenses beyond pension
 *   contributions, no part-year pro-rating: the monthly figure is the
 *   annual net divided by the number of mensilita, labelled as an average.
 *
 * Rules encoded (verified December 2026):
 * - employee INPS IVS rate 9.19% of RAL (Circ. INPS 27/2025, Circ. 8/2026);
 * - IRPEF on 3 brackets: 23% up to 28.000, second rate 35% in 2025 and 33%
 *   in 2026 between 28.000 and 50.000 (L. 199/2025 art. 1), 43% above 50.000.
 *   The 2026 benefit sterilisation above 200.000 euro is not modelled and
 *   the page caps the input below that threshold;
 * - detrazione lavoro dipendente (art. 13 TUIR): 1.955 up to 15.000, then
 *   linear degression to 1.910 at 28.000 and to 0 at 50.000, plus 65 euro
 *   when reddito complessivo is above 25.000 and up to 35.000 (art. 13 c. 1.1);
 * - cuneo fiscale 2025/2026 (L. 207/2024 art. 1 cc. 4 and 6), which replaced
 *   the old contribution exemption: a tax-free sum up to reddito
 *   complessivo 20.000 (7.1%, 5.3% or 4.8% of the work income by band), or
 *   an extra detrazione of 1.000 euro between 20.000 and 32.000, degressive
 *   to 0 at 40.000;
 * - trattamento integrativo of 1.200 euro per year when eligible
 *   (reddito complessivo up to 15.000 with capienza, or detrazioni above
 *   the gross tax in the 15.000 to 28.000 band: never eligible in this
 *   no-family model above 15.000);
 * - regional and municipal surtaxes on reddito complessivo: flat rates or
 *   progressive slices (Lombardia preset uses the official slices).
 *
 * Official sources: Agenzia delle Entrate (IRPEF brackets and calculation),
 * INPS (contribution rates), NoiPA FAQ on the cuneo measures, TUIR art. 13.
 * Worked examples from the research phase are used as regression checks
 * in scripts/verify-ral.mjs.
 */

export const INPS_RATE = 0.0919;
export const TFR_RATE = 0.0691;
/** Flat national baseline for the surtaxes: 1.23% region + 0.8% municipality. */
export const REGIONALE_BASE_RATE = 0.0123;
export const COMUNALE_BASE_RATE = 0.008;

/**
 * Lombardia regional surtax, progressive slices aligned to the IRPEF
 * brackets (Regione Lombardia official page).
 * @type {{ limit: number, rate: number }[]}
 */
export const LOMBARDIA_SLICES = [
	{ limit: 15000, rate: 0.0123 },
	{ limit: 28000, rate: 0.0158 },
	{ limit: 50000, rate: 0.0172 },
	{ limit: Infinity, rate: 0.0173 }
];

/**
 * Progressive tax on slices: each rate applies only to the part of the
 * base inside its slice.
 * @param {number} base
 * @param {{ limit: number, rate: number }[]} slices
 */
export function taxBySlices(base, slices) {
	if (!Number.isFinite(base) || base <= 0 || !Array.isArray(slices)) return 0;
	let tax = 0;
	let prev = 0;
	for (const s of slices) {
		const top = Math.min(base, s.limit);
		if (top > prev) tax += (top - prev) * s.rate;
		prev = s.limit;
		if (base <= s.limit) break;
	}
	return tax;
}

/**
 * Gross IRPEF for a taxable income under the 3-bracket scale.
 * @param {number} rc reddito complessivo net of deductible charges
 * @param {number} year 2025 or 2026 (2026 uses the 33% second rate)
 */
export function irpefLorda(rc, year = 2026) {
	const base = Math.max(0, Number.isFinite(rc) ? rc : 0);
	const secondRate = year >= 2026 ? 0.33 : 0.35;
	if (base <= 28000) return base * 0.23;
	if (base <= 50000) return 6440 + (base - 28000) * secondRate;
	return 6440 + 22000 * secondRate + (base - 50000) * 0.43;
}

/**
 * Detrazione lavoro dipendente (art. 13 TUIR), full-year amount.
 * The 65 euro supplement applies above 25.000 and up to 35.000 (c. 1.1).
 * @param {number} rc
 */
export function detrazioneLavoro(rc) {
	const base = Math.max(0, Number.isFinite(rc) ? rc : 0);
	let det;
	if (base <= 15000) det = 1955;
	else if (base <= 28000) det = 1910 + (1190 * (28000 - base)) / 13000;
	else if (base <= 50000) det = (1910 * (50000 - base)) / 22000;
	else det = 0;
	if (base > 25000 && base <= 35000) det += 65;
	return det;
}

/**
 * Extra detrazione from the 2025/2026 cuneo package (comma 6): 1.000 euro
 * up to reddito complessivo 32.000, degressive to 0 at 40.000.
 * @param {number} rc
 */
export function ulterioreDetrazione(rc) {
	const base = Math.max(0, Number.isFinite(rc) ? rc : 0);
	if (base <= 20000 || base > 40000) return 0;
	if (base <= 32000) return 1000;
	return (1000 * (40000 - base)) / 8000;
}

/**
 * Tax-free cash sum from the 2025/2026 cuneo package (comma 4), for
 * reddito complessivo up to 20.000. The base is the work income, which in
 * this sole-income model equals reddito complessivo.
 * @param {number} rc
 */
export function sommaEsentasse(rc) {
	const base = Math.max(0, Number.isFinite(rc) ? rc : 0);
	if (base <= 0 || base > 20000) return 0;
	const pct = base <= 8500 ? 0.071 : base <= 15000 ? 0.053 : 0.048;
	return base * pct;
}

/**
 * Trattamento integrativo (1.200 euro per year) in the no-family model:
 * full amount up to 15.000 when the gross tax exceeds the work detrazione
 * by the 75 euro capienza correction, zero above 15.000.
 * @param {number} rc
 * @param {number} lorda gross IRPEF
 * @param {number} detrazione work detrazione
 */
export function trattamentoIntegrativo(rc, lorda, detrazione) {
	const base = Math.max(0, Number.isFinite(rc) ? rc : 0);
	if (base > 15000) return 0;
	return lorda > detrazione - 75 ? 1200 : 0;
}

/**
 * Regional surtax for the chosen preset.
 * @param {number} rc
 * @param {{ mode: 'flat', rate: number } | { mode: 'slices', slices: { limit: number, rate: number }[] }} zone
 */
export function addizionaleRegionaleCalc(rc, zone) {
	const base = Math.max(0, Number.isFinite(rc) ? rc : 0);
	if (!zone || base <= 0) return 0;
	if (zone.mode === 'slices') return taxBySlices(base, zone.slices);
	const rate = Number.isFinite(zone.rate) ? zone.rate : REGIONALE_BASE_RATE;
	return base * rate;
}

const round2 = (/** @type {number} */ v) => Math.round(v * 100) / 100;

/**
 * Full RAL to net breakdown for one year of dependent work.
 * @param {number} ral gross annual pay paid in payslips, TFR accrual excluded
 * @param {{ year?: number, mensilita?: number, inpsRate?: number, comunaleRate?: number, zone?: { mode: 'flat', rate: number } | { mode: 'slices', slices: { limit: number, rate: number }[] } }} [options]
 */
export function calculateSalary(ral, options = {}) {
	const year = options.year === 2025 ? 2025 : 2026;
	const mensilita = [12, 13, 14].includes(/** @type {number} */ (options.mensilita))
		? /** @type {number} */ (options.mensilita)
		: 13;
	const inpsRate = Number.isFinite(options.inpsRate) ? /** @type {number} */ (options.inpsRate) : INPS_RATE;
	const comunaleRate = Number.isFinite(options.comunaleRate)
		? /** @type {number} */ (options.comunaleRate)
		: COMUNALE_BASE_RATE;
	const zone = options.zone ?? { mode: 'flat', rate: REGIONALE_BASE_RATE };

	const lordo = Math.max(0, Number.isFinite(ral) ? ral : 0);
	const contributi = lordo * inpsRate;
	const rc = Math.max(0, lordo - contributi);
	const lorda = irpefLorda(rc, year);
	const detrazione = detrazioneLavoro(rc);
	const ulteriore = ulterioreDetrazione(rc);
	const somma = sommaEsentasse(rc);
	const ti = trattamentoIntegrativo(rc, lorda, detrazione);
	const irpefNetta = Math.max(0, lorda - detrazione - ulteriore);
	const regionale = addizionaleRegionaleCalc(rc, zone);
	const comunale = rc * comunaleRate;
	const addizionali = regionale + comunale;
	const nettoAnno = Math.max(0, lordo - contributi - irpefNetta - addizionali + somma + ti);
	const trattenute = contributi + irpefNetta + addizionali;

	return {
		ral: round2(lordo),
		year,
		mensilita,
		contributi: round2(contributi),
		redditoComplessivo: round2(rc),
		irpefLorda: round2(lorda),
		detrazioneLavoro: round2(detrazione),
		ulterioreDetrazione: round2(ulteriore),
		sommaEsentasse: round2(somma),
		trattamentoIntegrativo: round2(ti),
		irpefNetta: round2(irpefNetta),
		addizionaleRegionale: round2(regionale),
		addizionaleComunale: round2(comunale),
		addizionali: round2(addizionali),
		nettoAnno: round2(nettoAnno),
		nettoPerBusta: round2(nettoAnno / mensilita),
		nettoMedio12: round2(nettoAnno / 12),
		lordoPerBusta: round2(lordo / mensilita),
		trattenute: round2(trattenute),
		quotaTrattenute: lordo > 0 ? trattenute / lordo : 0,
		tfrAnnuo: round2(lordo * TFR_RATE)
	};
}

/**
 * Sample the net curve over a RAL range, for the chart. Points are taken
 * every step euro plus the exact IRPEF bracket edges on reddito
 * complessivo, so the kinks of the curve stay sharp.
 * @param {number} minRal
 * @param {number} maxRal
 * @param {number} step
 * @param {Parameters<typeof calculateSalary>[1]} [options]
 * @returns {{ ral: number, nettoAnno: number, nettoPerBusta: number }[]}
 */
export function netCurve(minRal, maxRal, step, options = {}) {
	const lo = Math.max(0, Number.isFinite(minRal) ? minRal : 0);
	const hi = Math.max(lo, Number.isFinite(maxRal) ? maxRal : lo);
	const stride = Number.isFinite(step) && step > 0 ? step : 1000;
	/** @type {Set<number>} */
	const xs = new Set();
	for (let x = lo; x <= hi + 1e-9; x += stride) xs.add(Math.round(x));
	xs.add(Math.round(hi));
	// RAL values whose reddito complessivo sits exactly on a bracket edge.
	for (const edge of [8500, 15000, 20000, 28000, 32000, 35000, 40000, 50000]) {
		const ralEdge = edge / (1 - INPS_RATE);
		if (ralEdge >= lo && ralEdge <= hi) xs.add(Math.round(ralEdge));
	}
	return [...xs]
		.sort((a, b) => a - b)
		.map((ral) => {
			const r = calculateSalary(ral, options);
			return { ral, nettoAnno: r.nettoAnno, nettoPerBusta: r.nettoPerBusta };
		});
}

/**
 * Position of a RAL against the national average benchmark.
 * @param {number} ral
 * @param {number} media
 */
export function gapVsMedia(ral, media) {
	const value = Number.isFinite(ral) ? ral : 0;
	const base = Number.isFinite(media) && media > 0 ? media : 0;
	const diff = value - base;
	return { diff: round2(diff), pct: base > 0 ? (diff / base) * 100 : 0 };
}

/**
 * Format an amount as Italian euro currency. Default: no cents, matching
 * payslip roundings. Falls back to plain text if the locale API fails.
 * @param {number | null | undefined} value
 * @param {number} [decimals]
 */
export function formatEuro(value, decimals = 0) {
	if (value === null || value === undefined || !Number.isFinite(value)) return '-';
	try {
		return value.toLocaleString('it-IT', {
			style: 'currency',
			currency: 'EUR',
			minimumFractionDigits: decimals,
			maximumFractionDigits: decimals,
			useGrouping: 'always'
		});
	} catch {
		return `${value.toFixed(decimals)} €`;
	}
}

/**
 * Format a euro amount for an axis label (compact, no currency symbol).
 * @param {number | null | undefined} value
 */
export function formatEuroAxis(value) {
	if (value === null || value === undefined || !Number.isFinite(value)) return '-';
	try {
		return Math.round(value).toLocaleString('it-IT', { useGrouping: 'always' });
	} catch {
		return String(Math.round(value));
	}
}

/**
 * Format a 0 to 1 share as an Italian percentage with one decimal.
 * @param {number | null | undefined} value
 */
export function formatPct(value) {
	if (value === null || value === undefined || !Number.isFinite(value)) return '-';
	try {
		return `${(value * 100).toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
	} catch {
		return `${(value * 100).toFixed(1)}%`;
	}
}
