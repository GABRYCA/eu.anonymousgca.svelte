/**
 * Average salary benchmarks used by the /utility/stipendio page to put the
 * visitor RAL in context.
 *
 * There is no single official "RAL media": the figures cited in Italy differ
 * by definition. The main marker on the page is the JobPricing fixed RAL for
 * private employees (2025), because it matches what a job offer calls RAL.
 * Official full-time-equivalent series (Eurostat, OECD, ISTAT SES) and the
 * INPS headcount averages are kept as cross-checks in the comments below and
 * must not be mixed into the sector table without their source label.
 *
 * Cross-checks (not used as presets):
 * - Eurostat nama_10_fte, Italy: 32.626 (2023), 33.385 (2024), 34.213 (2025).
 * - OECD average annual wages, Italy 2025: 34.733 per full-time equivalent.
 * - ISTAT SES 2022, firms with at least 10 employees: 37.302 full-year
 *   full-time re-scaled gross pay (upward-biased sample).
 * - INPS private employees actually paid in the year (includes part-time and
 *   short contracts, 247 paid days on average): 24.486 (2024), 25.176 (2025).
 *   Never use these as a full-time RAL preset.
 * - INPS full-time full-year median (2025, via secondary reporting):
 *   34.070 gross and 26.190 net per year, national taxes only.
 */

/**
 * National benchmark: average fixed RAL of private employees.
 * Source: JobPricing JP Salary Outlook 2026 (2025 data) via Money.it.
 */
export const MEDIA_NAZIONALE_RAL = 32991;
export const MEDIA_NAZIONALE_FONTE = 'JobPricing, dati 2025';
export const MEDIA_NAZIONALE_ANNO = 2025;

/**
 * Macro-area average RAL (JobPricing 2025 via Money.it).
 * @type {{ id: string, label: string, ralMedia: number }[]}
 */
export const MACROAREA_RAL = [
	{ id: 'nord', label: 'Nord', ralMedia: 34119 },
	{ id: 'centro', label: 'Centro', ralMedia: 32746 },
	{ id: 'sud-isole', label: 'Sud e Isole', ralMedia: 29777 }
];

/**
 * Sector presets: gross annual pay (RAL, fixed part) of a typical full-time
 * employee. Every entry keeps its source and year: the table on the page
 * shows them, because the JobPricing rows (2025) and the ISTAT contractual
 * rows (2024, full-time cash pay excluding managers) are not the same
 * definition and must stay labelled.
 * @type {{ id: string, label: string, ralMedia: number, fonte: string, anno: number }[]}
 */
export const SECTOR_PRESETS = [
	{
		id: 'banche-finanza',
		label: 'Banche e servizi finanziari',
		ralMedia: 48259,
		fonte: 'JobPricing 2025',
		anno: 2025
	},
	{
		id: 'telecomunicazioni',
		label: 'Telecomunicazioni',
		ralMedia: 41914,
		fonte: 'JobPricing 2025',
		anno: 2025
	},
	{
		id: 'assicurazioni',
		label: 'Assicurazioni',
		ralMedia: 39950,
		fonte: 'JobPricing 2025',
		anno: 2025
	},
	{
		id: 'it-software',
		label: 'Servizi IT e software',
		ralMedia: 39649,
		fonte: 'JobPricing 2025',
		anno: 2025
	},
	{
		id: 'energia-utilities',
		label: 'Energia, utilities e ambiente',
		ralMedia: 35159,
		fonte: 'JobPricing 2025',
		anno: 2025
	},
	{
		id: 'pubblica-amministrazione',
		label: 'Pubblica Amministrazione',
		ralMedia: 35350,
		fonte: 'INPS Osservatorio pubblici',
		anno: 2024
	},
	{
		id: 'sanita-privata',
		label: 'Sanità privata',
		ralMedia: 29547,
		fonte: 'ISTAT contrattuali a tempo pieno',
		anno: 2024
	},
	{
		id: 'alberghi-ristorazione',
		label: 'Alberghi e ristorazione',
		ralMedia: 28344,
		fonte: 'JobPricing 2025, tempo pieno',
		anno: 2025
	},
	{
		id: 'costruzioni',
		label: 'Costruzioni',
		ralMedia: 27714,
		fonte: 'ISTAT contrattuali a tempo pieno',
		anno: 2024
	},
	{
		id: 'commercio',
		label: 'Commercio',
		ralMedia: 26889,
		fonte: 'ISTAT contrattuali a tempo pieno',
		anno: 2024
	},
	{
		id: 'agricoltura',
		label: 'Agricoltura',
		ralMedia: 26640,
		fonte: 'JobPricing 2025',
		anno: 2025
	},
	{
		id: 'scuola',
		label: 'Scuola e istruzione pubblica',
		ralMedia: 25311,
		fonte: 'INPS Osservatorio pubblici, gruppo Scuola',
		anno: 2024
	}
];

/**
 * Reference simulations from JobPricing (data 2025, industrial parameters)
 * used only as a sanity cross-check for the tax engine in tests:
 * impiegati RAL 34.635 nets about 1.983 euro per month over 13 mensilita,
 * operai RAL 27.909 nets about 1.699 euro per month over 13 mensilita.
 */
export const CROSS_CHECK_SIMULATIONS = [
	{ ral: 34635, mensilita: 13, nettoMensileAtteso: 1983 },
	{ ral: 27909, mensilita: 13, nettoMensileAtteso: 1699 }
];
