/**
 * Regression checks for the RAL to net engine (src/lib/salary/ral.js).
 * Run with: bun scripts/verify-ral.mjs
 *
 * Expected values come from the December 2026 research phase:
 * hand-computed worked examples with the flat national surtax baseline
 * (regionale 1.23% plus comunale 0.8%), cross-checked against
 * StipendioNettoCalcolatore.it (Lazio preset) and Jet HR, plus the
 * JobPricing industrial-sector simulations (data 2025).
 */

import {
	calculateSalary,
	detrazioneLavoro,
	addizionaleRegionaleCalc,
	netCurve,
	LOMBARDIA_SLICES
} from '../src/lib/salary/ral.js';
import { CROSS_CHECK_SIMULATIONS } from '../src/lib/salary/averages.js';

/** @type {string[]} */
const failures = [];
let checks = 0;

/**
 * @param {string} label
 * @param {number} actual
 * @param {number} expected
 * @param {number} tolerance
 */
function near(label, actual, expected, tolerance) {
	checks++;
	const diff = Math.abs(actual - expected);
	if (!Number.isFinite(actual) || diff > tolerance) {
		failures.push(`${label}: atteso circa ${expected}, ottenuto ${actual} (scarto ${diff.toFixed(2)})`);
	}
}

/**
 * @param {string} label
 * @param {boolean} condition
 */
function ok(label, condition) {
	checks++;
	if (!condition) failures.push(`${label}: condizione falsa`);
}

// Worked examples (flat baseline surtaxes, full year, sole income).
near('RAL 25000 netto annuo 2026', calculateSalary(25000).nettoAnno, 20415, 3);
near('RAL 30000 netto annuo 2026', calculateSalary(30000).nettoAnno, 23468, 3);
near('RAL 40000 netto annuo 2025', calculateSalary(40000, { year: 2025 }).nettoAnno, 27880, 3);
near('RAL 40000 netto annuo 2026', calculateSalary(40000, { year: 2026 }).nettoAnno, 28047, 3);
near('RAL 50000 netto annuo 2025', calculateSalary(50000, { year: 2025 }).nettoAnno, 32350, 3);
near('RAL 50000 netto annuo 2026', calculateSalary(50000, { year: 2026 }).nettoAnno, 32699, 3);

// Detrazione lavoro dipendente spot checks (Jet HR example: 2.044 at RC 27.243).
near('Detrazione a RC 27243', detrazioneLavoro(27243), 2044, 2);
near('Detrazione a RC 15000', detrazioneLavoro(15000), 1955, 0.01);
near('Detrazione a RC 28000', detrazioneLavoro(28000), 1975, 0.01);
near('Detrazione a RC 50000', detrazioneLavoro(50000), 0, 0.01);

// Cuneo 2025/2026 structure.
const at22k = calculateSalary(22000);
ok('Somma esentasse attiva sotto 20k di RC', at22k.sommaEsentasse > 0);
ok('Ulteriore detrazione nulla sotto 20k di RC', at22k.ulterioreDetrazione === 0);
ok('Ulteriore detrazione piena a RAL 30000', calculateSalary(30000).ulterioreDetrazione === 1000);
ok('Trattamento integrativo a RAL basse', calculateSalary(15000).trattamentoIntegrativo === 1200);
ok('Nessun trattamento integrativo a RAL 30000', calculateSalary(30000).trattamentoIntegrativo === 0);

// Net never exceeds the (tax-free sum and bonus adjusted) gross components sanity.
const atZero = calculateSalary(0);
ok('RAL zero produce tutto zero', atZero.nettoAnno === 0 && atZero.contributi === 0 && atZero.tfrAnnuo === 0);

// Lombardia slices: 184.50 + 205.40 + 206.40 at RC 40000.
near(
	'Addizionale Lombardia a RC 40000',
	addizionaleRegionaleCalc(40000, { mode: 'slices', slices: LOMBARDIA_SLICES }),
	596.3,
	0.5
);

// JobPricing simulations (industrial parameters, data 2025): tolerance per month.
for (const sim of CROSS_CHECK_SIMULATIONS) {
	const got = calculateSalary(sim.ral, { mensilita: sim.mensilita }).nettoPerBusta;
	near(`Simulazione JobPricing RAL ${sim.ral}`, got, sim.nettoMensileAtteso, 30);
}

// The 2026 second-rate cut only bites above the 28k RC bracket.
ok(
	'2026 uguale a 2025 a RAL 25000',
	calculateSalary(25000).nettoAnno === calculateSalary(25000, { year: 2025 }).nettoAnno
);
ok(
	'2026 meglio di 2025 a RAL 50000',
	calculateSalary(50000).nettoAnno > calculateSalary(50000, { year: 2025 }).nettoAnno
);

// Curve monotonicity over the chart domain.
const curve = netCurve(10000, 120000, 1000);
ok('Curva: punti generati', curve.length > 100);
let monotonic = true;
for (let i = 1; i < curve.length; i++) {
	if (curve[i].nettoAnno < curve[i - 1].nettoAnno) monotonic = false;
}
ok('Curva: netto annuo crescente con la RAL', monotonic);

if (failures.length > 0) {
	console.error(`Verifica RAL fallita: ${failures.length} problemi su ${checks} controlli.`);
	for (const f of failures) console.error(`- ${f}`);
	process.exit(1);
}
console.log(`Verifica RAL superata: ${checks} controlli, nessun problema.`);
