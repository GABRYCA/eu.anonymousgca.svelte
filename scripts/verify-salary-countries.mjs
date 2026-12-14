/**
 * Regression checks for the international gross to net engine
 * (src/lib/salary/countries.js), used by the /utility/stipendio page.
 * Run with: bun scripts/verify-salary-countries.mjs
 *
 * Spot values are hand-computed from the 2026 rules encoded in
 * countries.js (single employee, full year, no family). Where a country
 * note declares an approximation (Swedish jobbskatteavdrag, Finnish earned
 * income credit), the check pins the modelled value, not a claim about
 * the official table.
 */

import { COUNTRIES, calculateByCountry, netCurveByCountry } from '../src/lib/salary/countries.js';
import { calculateSalary } from '../src/lib/salary/ral.js';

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

/**
 * @param {string} id
 * @param {number} gross
 * @returns {number}
 */
function net(id, gross) {
	return calculateByCountry(gross, id).nettoAnno;
}

// Catalogue integrity: EU27 plus Norway.
ok('28 paesi in catalogo', COUNTRIES.length === 28);
ok('id univoci', new Set(COUNTRIES.map((c) => c.id)).size === 28);
ok(
	'Norvegia presente e fuori UE',
	COUNTRIES.some((c) => c.id === 'NO' && c.eu === false)
);
ok(
	'Italia presente come motore dedicato',
	COUNTRIES.some((c) => c.id === 'IT' && c.italy === true)
);
ok(
	'tutti gli altri in UE',
	COUNTRIES.filter((c) => c.id !== 'NO').every((c) => c.eu === true)
);
ok(
	'ogni paese ha nome, bandiera e nota',
	COUNTRIES.every((c) => c.name && c.flag && c.note)
);

// Italy adapter parity with the detailed engine.
near('IT adattatore netto 30000', net('IT', 30000), calculateSalary(30000).nettoAnno, 0.01);

// Hand-computed spot checks (gross 30000 unless noted).
near('AT 30000', net('AT', 30000), 23267, 3);
near('BE 30000', net('BE', 30000), 22994, 3);
near('BG 30000', net('BG', 30000), 23741, 3);
near('CY 30000', net('CY', 30000), 25652, 2);
near('HR 30000', net('HR', 30000), 20640, 2);
near('CZ 30000', net('CZ', 30000), 23800, 2);
near('DK 30000', net('DK', 30000), 21478, 2);
near('EE 30000', net('EE', 30000), 24874, 2);
near('FI 40000', net('FI', 40000), 29252, 15);
near('FR 30000', net('FR', 30000), 22562, 2);
near('DE 50000', net('DE', 50000), 32575, 2);
near('EL 30000', net('EL', 30000), 22029, 2);
near('HU 30000 netto 66,5% esatto', net('HU', 30000), 19950, 0.01);
near('IE 30000', net('IE', 30000), 26307, 2);
near('LV 30000', net('LV', 30000), 21686, 2);
near('LT 30000', net('LT', 30000), 18359, 2);
near('LU 30000', net('LU', 30000), 25229, 3);
near('MT 30000', net('MT', 30000), 23058, 2);
near('NL 30000', net('NL', 30000), 27128, 3);
near('NO 30000', net('NO', 30000), 25054, 2);
near('PL 30000', net('PL', 30000), 21337, 3);
near('PT 30000', net('PT', 30000), 22731, 3);
near('RO 30000', net('RO', 30000), 17550, 0.01);
near('SK 30000', net('SK', 30000), 22178, 2);
near('SI 30000', net('SI', 30000), 19141, 3);
near('ES 30000', net('ES', 30000), 23124, 2);
near('SE 40000', net('SE', 40000), 31939, 2);

// Sanity over the whole catalogue at two salaries: net inside bounds.
for (const country of COUNTRIES) {
	for (const gross of [30000, 80000]) {
		const r = calculateByCountry(gross, country.id);
		ok(
			`${country.id} netto plausibile a ${gross}`,
			r.nettoAnno > 0 && r.nettoAnno < gross && r.quotaTrattenute > 0 && r.quotaTrattenute < 0.8
		);
		ok(`${country.id} media mensile coerente a ${gross}`, Math.abs(r.nettoMedioMensile - r.nettoAnno / 12) < 0.02);
	}
}

// Curve monotonicity. Austria keeps the real unemployment tier notch
// (rate on the whole wage), so only bounded drops are allowed there.
for (const country of COUNTRIES) {
	const curve = netCurveByCountry(country.id, 10000, 120000, 5000);
	let worstDrop = 0;
	for (let i = 1; i < curve.length; i++) {
		const drop = curve[i - 1].nettoAnno - curve[i].nettoAnno;
		if (drop > worstDrop) worstDrop = drop;
	}
	if (country.id === 'AT') {
		ok(`AT curva: cali limitati ai gradini AV (${worstDrop.toFixed(0)})`, worstDrop <= 400);
	} else {
		ok(`${country.id} curva monotona crescente`, worstDrop <= 0.01);
	}
}

// Zero gross stays zero everywhere.
for (const country of COUNTRIES) {
	ok(`${country.id} lordo zero produce netto zero`, calculateByCountry(0, country.id).nettoAnno === 0);
}

if (failures.length > 0) {
	console.error(`Verifica paesi fallita: ${failures.length} problemi su ${checks} controlli.`);
	for (const f of failures) console.error(`- ${f}`);
	process.exit(1);
}
console.log(`Verifica paesi superata: ${checks} controlli, nessun problema.`);
