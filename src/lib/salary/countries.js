/**
 * Gross to net salary engine for the non-Italian countries selectable on the
 * /utility/stipendio page (EU27 plus Norway, Italy included as metadata).
 *
 * Model scope, labelled on the page: single full-year dependent employee,
 * no family members, no other income, no optional pension or expense
 * deductions. Rules year 2026 unless a country note says otherwise (France
 * uses the 2025 income scale, Belgium the 2025 income year). Every amount
 * is computed in euro: for non-euro countries the local thresholds were
 * converted once, at the ECB euro reference rates of 14 Dec 2026
 * (SEK 11.2915, DKK 7.4754, NOK 10.7695, PLN 4.4663, CZK 24.515 per euro),
 * which is mathematically equivalent to converting the gross, applying the
 * local rules and converting the net back.
 *
 * Simplifications are material by design and stay visible in each country
 * note: one national assumption for structural local taxes (Swedish and
 * Danish municipal tax, Spanish autonomous community scale, Finnish
 * municipal tax), approximate phased credits (Swedish jobbskatteavdrag,
 * Finnish earned income credit, Luxembourg CIS), and contribution ceilings
 * modelled as annual gross caps. Italy is not computed here: its detailed
 * engine lives in ral.js and calculateByCountry adapts its result to the
 * same normalized shape.
 *
 * Official sources per country are recorded in the research notes of the
 * repository history; the page disclaimer names the administrations.
 */

import { calculateSalary } from './ral.js';

/**
 * Progressive tax on slices with euro thresholds: each rate applies only
 * to the part of the base inside its slice.
 * @param {number} base
 * @param {{ upTo: number, rate: number }[]} brackets
 * @returns {number}
 */
function taxOnSlices(base, brackets) {
	if (!Number.isFinite(base) || base <= 0 || !Array.isArray(brackets)) return 0;
	let tax = 0;
	let prev = 0;
	for (const s of brackets) {
		const top = Math.min(base, s.upTo);
		if (top > prev) tax += (top - prev) * s.rate;
		prev = s.upTo;
		if (base <= s.upTo) break;
	}
	return tax;
}

/**
 * @typedef {{ rate: number | ((gross: number) => number), capGross?: number, bandFrom?: number, bandTo?: number, fixedEUR?: number, deductible?: boolean, onAfterDeductible?: boolean }} ContribPart
 * @typedef {{ upTo: number, rate: number }} Bracket
 * @typedef {{ id: string, name: string, nameEn: string, flag: string, eu: boolean, italy?: boolean, contribParts?: ContribPart[], contribLabel?: string, nonDedLabel?: string, baseAllowanceEUR?: number, baseAllowancePct?: { rate: number, capEUR: number, of?: 'gross' | 'afterContrib' }, baseAllowanceFn?: (ctx: { gross: number, afterContrib: number }) => number, brackets?: Bracket[], taxFunction?: (taxable: number) => number, creditEUR?: number, creditFn?: (ctx: { gross: number, taxable: number, taxLorda: number }) => number, creditLabel?: string, creditAppliesToLocal?: boolean, creditRefundable?: boolean, localRate?: number, localPctOfTax?: number, localLabel?: string, levyBrackets?: Bracket[], levyBase?: 'gross' | 'taxable', levyLabel?: string, payslipsNote?: string, note: string }} Country
 */

/** @type {Country[]} */
export const COUNTRIES = [
	{
		id: 'AT',
		name: 'Austria',
		nameEn: 'Austria',
		flag: '🇦🇹',
		eu: true,
		contribParts: [
			{ rate: 0.1462, capGross: 97020 },
			{
				rate: (gross) => {
					const monthly = gross / 14;
					if (monthly <= 2225) return 0;
					if (monthly <= 2427) return 0.01;
					if (monthly <= 2630) return 0.02;
					return 0.0295;
				},
				capGross: 97020
			},
			{ rate: 0.005, capGross: 97020 }
		],
		contribLabel: 'Contributi sociali e quota AK',
		baseAllowanceEUR: 132,
		brackets: [
			{ upTo: 13539, rate: 0 },
			{ upTo: 21992, rate: 0.2 },
			{ upTo: 36458, rate: 0.3 },
			{ upTo: 70365, rate: 0.4 },
			{ upTo: 104859, rate: 0.48 },
			{ upTo: 1000000, rate: 0.5 },
			{ upTo: Infinity, rate: 0.55 }
		],
		creditEUR: 496,
		creditLabel: 'Abbattimento per pendolari e lavoratori',
		payslipsNote: 'Di norma 14 mensilità.',
		note: 'Contributi dipendente 14,62% più quota disoccupazione a scaglioni e 0,5% AK, con tetto annuo 97.020 euro. Restano fuori la tassazione agevolata delle mensilità extra e i rimborsi per redditi bassi: la stima è prudente per salari medi e alti.'
	},
	{
		id: 'BE',
		name: 'Belgio',
		nameEn: 'Belgium',
		flag: '🇧🇪',
		eu: true,
		contribParts: [{ rate: 0.1307 }],
		contribLabel: 'Contributi RSZ (13,07%)',
		baseAllowancePct: { rate: 0.3, capEUR: 5930, of: 'afterContrib' },
		brackets: [
			{ upTo: 16320, rate: 0.25 },
			{ upTo: 28800, rate: 0.4 },
			{ upTo: 49840, rate: 0.45 },
			{ upTo: Infinity, rate: 0.5 }
		],
		creditEUR: 2728,
		creditLabel: 'Esenzione personale (valore a aliquota minima)',
		localPctOfTax: 0.07,
		localLabel: 'Addizionali comunali stimate (7% dell imposta)',
		payslipsNote: '12 mensilità più gratifiche di settore, incluse nel lordo annuo.',
		note: 'Anno di reddito 2025. Forfait spese professionali 30% con tetto 5.930 euro, esenzione personale 10.910 euro valorizzata al 25%, addizionali comunali stimate al 7% dell imposta federale. Il bonus per bassi salari non è modellato.'
	},
	{
		id: 'BG',
		name: 'Bulgaria',
		nameEn: 'Bulgaria',
		flag: '🇧🇬',
		eu: true,
		contribParts: [{ rate: 0.1378, capGross: 26281 }],
		contribLabel: 'Contributi dipendente (13,78%)',
		brackets: [{ upTo: Infinity, rate: 0.1 }],
		payslipsNote: '12 mensilità.',
		note: 'Euro dal 1 gennaio 2026. Contributi 13,78% con tetto di base annuo 26.281 euro, imposta piatta del 10% sul lordo al netto dei contributi. Eventuali minimi non imponibili per bassi redditi non sono modellati.'
	},
	{
		id: 'CY',
		name: 'Cipro',
		nameEn: 'Cyprus',
		flag: '🇨🇾',
		eu: true,
		contribParts: [
			{ rate: 0.088, capGross: 68904 },
			{ rate: 0.0265, capGross: 180000 }
		],
		contribLabel: 'Contributi sociali e sanitari',
		brackets: [
			{ upTo: 22000, rate: 0 },
			{ upTo: 32000, rate: 0.2 },
			{ upTo: 42000, rate: 0.25 },
			{ upTo: 72000, rate: 0.3 },
			{ upTo: Infinity, rate: 0.35 }
		],
		payslipsNote: '12 mensilità.',
		note: 'Nuove aliquote dal 1 gennaio 2026: assicurazione sociale 8,8% fino a 68.904 euro e contributo sanitario 2,65% fino a 180.000 euro, entrambi deducibili. Le nuove deduzioni 2026 per figli, casa ed energia restano fuori dal modello.'
	},
	{
		id: 'HR',
		name: 'Croazia',
		nameEn: 'Croatia',
		flag: '🇭🇷',
		eu: true,
		contribParts: [{ rate: 0.2 }],
		contribLabel: 'Contributi pensionistici (20%)',
		baseAllowanceEUR: 7200,
		brackets: [
			{ upTo: 60000, rate: 0.2 },
			{ upTo: Infinity, rate: 0.3 }
		],
		payslipsNote: '12 mensilità.',
		note: 'Contributo pensionistico 20% deducibile, deduzione personale 7.200 euro annui. Aliquote di default 20% e 30% valide dove il comune non ha deliberato varianti: la capitale Zagabria applica 23% e 33%, quindi a Zagabria il netto reale è più basso.'
	},
	{
		id: 'CZ',
		name: 'Repubblica Ceca',
		nameEn: 'Czechia',
		flag: '🇨🇿',
		eu: true,
		contribParts: [{ rate: 0.071, capGross: 95878 }, { rate: 0.045 }],
		contribLabel: 'Contributi sociali e sanitari',
		brackets: [
			{ upTo: 71909, rate: 0.15 },
			{ upTo: Infinity, rate: 0.23 }
		],
		creditEUR: 1258,
		creditLabel: 'Credito di base del contribuente',
		payslipsNote: '12 mensilità.',
		note: 'Contributi dipendente 11,6% deducibili: quota sociale 7,1% con tetto annuo 95.878 euro, quota sanitaria 4,5%. Soglia del 23% e credito di base convertiti in euro. Il credito è verificato per il 2025 e assunto invariato nel 2026.'
	},
	{
		id: 'DK',
		name: 'Danimarca',
		nameEn: 'Denmark',
		flag: '🇩🇰',
		eu: true,
		contribParts: [{ rate: 0.08 }],
		contribLabel: 'Contributo di mercato del lavoro AM (8%)',
		baseAllowanceEUR: 7237,
		baseAllowancePct: { rate: 0.1275, capEUR: 8468, of: 'gross' },
		brackets: [
			{ upTo: 85775, rate: 0.3701 },
			{ upTo: 104061, rate: 0.4451 },
			{ upTo: 346831, rate: 0.5201 },
			{ upTo: Infinity, rate: 0.5701 }
		],
		payslipsNote: '12 mensilità.',
		note: 'Riforma 2026: contributo AM 8%, deduzione per lavoro 12,75% con tetto 8.468 euro e deduzione personale 7.237 euro. Le aliquote includono l imposta comunale media del 25,0%: chi vive in un comune costoso paga di più, in uno economico di meno. La piccola deduzione aggiuntiva per redditi alti e il contributo ATP annuo restano fuori.'
	},
	{
		id: 'EE',
		name: 'Estonia',
		nameEn: 'Estonia',
		flag: '🇪🇪',
		eu: true,
		contribParts: [{ rate: 0.016 }],
		contribLabel: 'Assicurazione disoccupazione (1,6%)',
		baseAllowanceFn: ({ gross }) => Math.min(8400, gross),
		brackets: [{ upTo: Infinity, rate: 0.22 }],
		payslipsNote: '12 mensilità.',
		note: 'Dal 2026 esenzione di base piatta di 8.400 euro annui per tutti i redditi, imposta del 22%. Il secondo pilastro pensionistico volontario non è incluso.'
	},
	{
		id: 'FI',
		name: 'Finlandia',
		nameEn: 'Finland',
		flag: '🇫🇮',
		eu: true,
		contribParts: [{ rate: 0.1017 }],
		contribLabel: 'Contributi pensione, disoccupazione e malattia',
		brackets: [
			{ upTo: 22000, rate: 0.1264 },
			{ upTo: 32600, rate: 0.19 },
			{ upTo: 40100, rate: 0.3025 },
			{ upTo: 52100, rate: 0.3325 },
			{ upTo: Infinity, rate: 0.375 }
		],
		creditFn: ({ gross }) => {
			const phaseIn = Math.max(0, Math.min(1900, 0.12 * (gross - 2500)));
			const phaseOut = 0.0165 * Math.max(0, gross - 35000);
			return Math.max(0, phaseIn - phaseOut);
		},
		creditLabel: 'Credito per reddito da lavoro (approssimato)',
		localRate: 0.075,
		localLabel: 'Imposta comunale media (7,5%)',
		payslipsNote: '12 mensilità.',
		note: 'Contributi dipendente 10,17% (pensione 7,30%, disoccupazione 0,89%, malattia 1,98%). Scala statale 2026 con credito per reddito da lavoro approssimato e imposta comunale media del 7,5%: il comune di residenza sposta il risultato. La tassa radiotelevisiva Yle resta fuori.'
	},
	{
		id: 'FR',
		name: 'Francia',
		nameEn: 'France',
		flag: '🇫🇷',
		eu: true,
		contribParts: [
			{ rate: 0.069, capGross: 47100 },
			{ rate: 0.004 },
			{ rate: 0.0415, capGross: 47100 },
			{ rate: 0.0986, bandFrom: 47100 },
			{ rate: 0.0668, capGross: 188400 },
			{ rate: 0.0285, capGross: 188400, deductible: false }
		],
		nonDedLabel: 'CSG e CRDS non deducibili',
		contribLabel: 'Cotizzazioni obbligatorie deducibili',
		baseAllowancePct: { rate: 0.1, capEUR: 15434, of: 'afterContrib' },
		brackets: [
			{ upTo: 11707, rate: 0 },
			{ upTo: 29820, rate: 0.11 },
			{ upTo: 85331, rate: 0.3 },
			{ upTo: 183525, rate: 0.41 },
			{ upTo: Infinity, rate: 0.45 }
		],
		payslipsNote: '12 mensilità.',
		note: 'Scala sui redditi 2025 e tetto previdenziale PASS 2025 di 47.100 euro. Abbattimento forfettario spese professionali del 10% con tetto 15.434 euro. Previdenze complementari aziendali e Alsazia-Mosella restano fuori.'
	},
	{
		id: 'DE',
		name: 'Germania',
		nameEn: 'Germany',
		flag: '🇩🇪',
		eu: true,
		contribParts: [
			{ rate: 0.106, capGross: 101400 },
			{ rate: 0.1115, capGross: 69750 }
		],
		contribLabel: 'Contributi pensionistici, disoccupazione, malattia e assistenza',
		baseAllowanceEUR: 1230,
		taxFunction: (x) => {
			if (x <= 12348) return 0;
			if (x <= 17799) {
				const y = (x - 12348) / 10000;
				return (914.51 * y + 1400) * y;
			}
			if (x <= 69878) {
				const z = (x - 17799) / 10000;
				return (173.1 * z + 2397) * z + 1034.87;
			}
			if (x <= 277825) return 0.42 * x - 11135.63;
			return 0.45 * x - 19474.88;
		},
		payslipsNote: '12 mensilità.',
		note: 'Tariffa 2026 esatta a tratti, forfait spese 1.230 euro. Contributi dipendente 21,75% fino ai tetti di 101.400 euro (pensione e disoccupazione) e 69.750 euro (malattia e assistenza, con maggiorazione senza figli e contributo medio sanitario 2026). Il supplemento di solidarietà è escluso sotto i redditi qui mostrati.'
	},
	{
		id: 'EL',
		name: 'Grecia',
		nameEn: 'Greece',
		flag: '🇬🇷',
		eu: true,
		contribParts: [{ rate: 0.1337, capGross: 93143 }],
		contribLabel: 'Contributi EFKA (13,37%)',
		brackets: [
			{ upTo: 10000, rate: 0.09 },
			{ upTo: 20000, rate: 0.2 },
			{ upTo: 30000, rate: 0.26 },
			{ upTo: 40000, rate: 0.34 },
			{ upTo: 60000, rate: 0.39 },
			{ upTo: Infinity, rate: 0.44 }
		],
		creditFn: ({ taxable }) => (taxable <= 12000 ? 777 : Math.max(0, 777 - 0.02 * (taxable - 12000))),
		creditLabel: 'Riduzione d imposta per lavoro dipendente',
		payslipsNote: 'Di norma 14 mensilità: il netto annuo diviso per 14 è la busta tipo, i mesi ordinari sono più alti.',
		note: 'Contributi EFKA 13,37% deducibili con tetto annuo 93.143 euro. Scala dal 9% al 44% con riduzione 777 euro decrescente fino a 50.850 euro di imponibile. Le scale agevolate per under 30 e genitori non sono modellate.'
	},
	{
		id: 'HU',
		name: 'Ungheria',
		nameEn: 'Hungary',
		flag: '🇭🇺',
		eu: true,
		contribParts: [{ rate: 0.185, deductible: false }],
		nonDedLabel: 'Contributo TB non deducibile (18,5%)',
		brackets: [{ upTo: Infinity, rate: 0.15 }],
		payslipsNote: '12 mensilità.',
		note: 'Imposta piatta del 15% sul lordo più contributo TB del 18,5% non deducibile: il netto è il 66,5% del lordo in ogni fascia. Le detrazioni per familiari restano fuori dal modello.'
	},
	{
		id: 'IE',
		name: 'Irlanda',
		nameEn: 'Ireland',
		flag: '🇮🇪',
		eu: true,
		contribParts: [{ rate: 0.042, deductible: false }],
		nonDedLabel: 'PRSI (4,2%)',
		brackets: [
			{ upTo: 44000, rate: 0.2 },
			{ upTo: Infinity, rate: 0.4 }
		],
		creditEUR: 4000,
		creditLabel: 'Crediti personale e da lavoro (2.000 + 2.000)',
		levyBrackets: [
			{ upTo: 12012, rate: 0.005 },
			{ upTo: 28700, rate: 0.02 },
			{ upTo: 70044, rate: 0.03 },
			{ upTo: Infinity, rate: 0.08 }
		],
		levyBase: 'gross',
		levyLabel: 'USC (contributo sociale universale)',
		payslipsNote: '12 mensilità.',
		note: 'Imposta 20% fino a 44.000 euro e 40% oltre, crediti 4.000 euro non utilizzabili contro USC e PRSI. PRSI 4,2% senza tetto e USC a scaglioni sul lordo. Il credito PRSI per salari bassi (fino a circa 22.000 euro) non è modellato.'
	},
	{
		id: 'IT',
		name: 'Italia',
		nameEn: 'Italy',
		flag: '🇮🇹',
		eu: true,
		italy: true,
		note: 'Motore dettagliato italiano: contributi INPS, IRPEF, detrazioni, cuneo fiscale, addizionali e TFR.'
	},
	{
		id: 'LV',
		name: 'Lettonia',
		nameEn: 'Latvia',
		flag: '🇱🇻',
		eu: true,
		contribParts: [{ rate: 0.105, capGross: 105300 }],
		contribLabel: 'Quotazione sociale obbligatoria (10,5%)',
		baseAllowanceEUR: 6600,
		brackets: [
			{ upTo: 105300, rate: 0.255 },
			{ upTo: Infinity, rate: 0.33 }
		],
		payslipsNote: '12 mensilità.',
		note: 'Contributi 10,5% con tetto annuo 105.300 euro, minimo non imponibile 6.600 euro annui dal 2026, imposta 25,5% e 33% oltre il tetto. La maggiorazione del 3% oltre 200.000 euro resta fuori dal campo del grafico.'
	},
	{
		id: 'LT',
		name: 'Lituania',
		nameEn: 'Lithuania',
		flag: '🇱🇹',
		eu: true,
		contribParts: [
			{ rate: 0.1252, capGross: 138729, deductible: false },
			{ rate: 0.0698, deductible: false }
		],
		nonDedLabel: 'Contributi Sodra non deducibili (19,5%)',
		baseAllowanceFn: ({ gross }) => {
			const monthly = gross / 12;
			const npdMonthly = Math.max(0, 747 - 0.49 * Math.max(0, monthly - 1153));
			return npdMonthly * 12;
		},
		brackets: [
			{ upTo: 83237, rate: 0.2 },
			{ upTo: 138729, rate: 0.25 },
			{ upTo: Infinity, rate: 0.32 }
		],
		payslipsNote: '12 mensilità.',
		note: 'Dal 2026: contributi Sodra 19,5% non deducibili dall imponibile (la quota pensionistica si ferma a 138.729 euro), minimo non imponibile decrescente NPD e imposta al 20%, 25% e 32%. Il secondo pilastro volontario resta fuori.'
	},
	{
		id: 'LU',
		name: 'Lussemburgo',
		nameEn: 'Luxembourg',
		flag: '🇱🇺',
		eu: true,
		contribParts: [{ rate: 0.113, capGross: 166280 }, { rate: 0.014 }],
		contribLabel: 'Contributi sociali e dipendenza',
		baseAllowanceEUR: 540,
		brackets: [
			{ upTo: 13230, rate: 0 },
			{ upTo: 15435, rate: 0.08 },
			{ upTo: 17640, rate: 0.09 },
			{ upTo: 19845, rate: 0.1 },
			{ upTo: 22050, rate: 0.11 },
			{ upTo: 24255, rate: 0.12 },
			{ upTo: 26550, rate: 0.14 },
			{ upTo: 28845, rate: 0.16 },
			{ upTo: 31140, rate: 0.18 },
			{ upTo: 33435, rate: 0.2 },
			{ upTo: 35730, rate: 0.22 },
			{ upTo: 38025, rate: 0.24 },
			{ upTo: 40320, rate: 0.26 },
			{ upTo: 42615, rate: 0.28 },
			{ upTo: 44910, rate: 0.3 },
			{ upTo: 47205, rate: 0.32 },
			{ upTo: 49500, rate: 0.34 },
			{ upTo: 51795, rate: 0.36 },
			{ upTo: 54090, rate: 0.38 },
			{ upTo: 117450, rate: 0.39 },
			{ upTo: 176160, rate: 0.4 },
			{ upTo: 234870, rate: 0.41 },
			{ upTo: Infinity, rate: 0.42 }
		],
		creditFn: ({ gross }) => {
			if (gross <= 0) return 0;
			if (gross <= 20000) return 600;
			if (gross >= 50000) return 0;
			return 600 * (1 - (gross - 20000) / 30000);
		},
		creditLabel: 'Credito di imposta dipendente (0-600 euro)',
		creditRefundable: true,
		localPctOfTax: 0.07,
		localLabel: 'Contributo di solidarietà (7% dell imposta)',
		payslipsNote: '12 mensilità.',
		note: 'Scala 2026 in 23 scaglioni, forfait di ottenimento 540 euro, contributi 11,3% con tetto annuo 166.280 euro più 1,4% di dipendenza senza la franchigia annua. Credito dipendente approssimato tra 0 e 600 euro e supplemento di solidarietà del 7%.'
	},
	{
		id: 'MT',
		name: 'Malta',
		nameEn: 'Malta',
		flag: '🇲🇹',
		eu: true,
		contribParts: [{ rate: 0.1, capGross: 29084, deductible: false }],
		nonDedLabel: 'Contributo SSC (10%, tetto 2.908 euro annui)',
		brackets: [
			{ upTo: 12445, rate: 0 },
			{ upTo: 16000, rate: 0.15 },
			{ upTo: 60000, rate: 0.25 },
			{ upTo: Infinity, rate: 0.35 }
		],
		payslipsNote: '12 mensilità più bonus legale modesto, incluso nel lordo annuo.',
		note: 'Contributo SSC 10% non deducibile con tetto annuo 2.908 euro. Fascia esente fino a 12.445 euro: la deduzione per soli redditi da lavoro sotto la soglia è semplificata come fascia a tasso zero. Imposta calcolata sul lordo.'
	},
	{
		id: 'NL',
		name: 'Paesi Bassi',
		nameEn: 'Netherlands',
		flag: '🇳🇱',
		eu: true,
		contribParts: [{ rate: 0.0324, capGross: 79409 }],
		contribLabel: 'Premi disoccupazione e invalidità dipendente',
		brackets: [
			{ upTo: 38883, rate: 0.3575 },
			{ upTo: 78426, rate: 0.3756 },
			{ upTo: Infinity, rate: 0.495 }
		],
		creditFn: ({ taxable }) => {
			const algemene = taxable <= 29736 ? 3115 : Math.max(0, 3115 - 0.06398 * (taxable - 29736));
			let arbeid;
			if (taxable <= 11965) arbeid = 0.08324 * taxable;
			else if (taxable <= 25845) arbeid = 996 + 0.31009 * (taxable - 11965);
			else if (taxable <= 45592) arbeid = 5300 + 0.0195 * (taxable - 25845);
			else if (taxable <= 132920) arbeid = Math.max(0, 5685 - 0.0651 * (taxable - 45592));
			else arbeid = 0;
			return algemene + arbeid;
		},
		creditLabel: 'Crediti generale e da lavoro',
		payslipsNote: '12 mensilità più indennità ferie legale dell 8% a maggio, inclusa nel lordo annuo.',
		note: 'Box 1 2026 alle aliquote 35,75%, 37,56% e 49,5%, che nella prima fascia includono già i premi nazionali. Premi dipendente 3,24% deducibili con tetto 79.409 euro e crediti ufficiale generale e da lavoro. Il premio sanitario nominale pagato alla propria assicurazione resta fuori.'
	},
	{
		id: 'NO',
		name: 'Norvegia',
		nameEn: 'Norway',
		flag: '🇳🇴',
		eu: false,
		contribParts: [{ rate: 0.076, deductible: false }],
		nonDedLabel: 'Assicurazione nazionale folketrygd (7,6%)',
		baseAllowanceEUR: 10079,
		baseAllowancePct: { rate: 0.46, capEUR: 8543, of: 'gross' },
		brackets: [{ upTo: Infinity, rate: 0.22 }],
		levyBrackets: [
			{ upTo: 20994, rate: 0 },
			{ upTo: 29556, rate: 0.017 },
			{ upTo: 67324, rate: 0.04 },
			{ upTo: 91007, rate: 0.137 },
			{ upTo: 136237, rate: 0.168 },
			{ upTo: Infinity, rate: 0.178 }
		],
		levyBase: 'gross',
		levyLabel: 'Imposta a scaglioni trinnskatt sul lordo',
		payslipsNote: '12 mensilità: le feriepenger di giugno sono stipendio differito, non una mensilità extra.',
		note: 'Regole 2026: contributo folketrygd 7,6%, deduzione minima 46% del salario con tetto 8.543 euro e deduzione personale 10.079 euro. Imposta generale 22% già comprensiva di quota statale, contea e comune, più trinnskatt a scaglioni sul lordo.'
	},
	{
		id: 'PL',
		name: 'Polonia',
		nameEn: 'Poland',
		flag: '🇵🇱',
		eu: true,
		contribParts: [
			{ rate: 0.1126, capGross: 63275 },
			{ rate: 0.0245 },
			{ rate: 0.09, deductible: false, onAfterDeductible: true }
		],
		nonDedLabel: 'Contributo sanitario 9% non deducibile',
		contribLabel: 'Contributi sociali dipendente',
		baseAllowanceEUR: 672,
		brackets: [
			{ upTo: 26868, rate: 0.12 },
			{ upTo: Infinity, rate: 0.32 }
		],
		creditEUR: 806,
		creditLabel: 'Riduzione per fascia esente (30.000 PLN)',
		payslipsNote: '12 mensilità.',
		note: 'Contributi sociali 13,71% deducibili (parte pensionistica con tetto annuo 63.275 euro) e contributo sanitario 9% non deducibile dal 2022. Costi di ottenimento 672 euro e riduzione d imposta 806 euro convertiti. Scala 12% e 32%.'
	},
	{
		id: 'PT',
		name: 'Portogallo',
		nameEn: 'Portugal',
		flag: '🇵🇹',
		eu: true,
		contribParts: [{ rate: 0.11 }],
		contribLabel: 'Contributi previdenziali (11%)',
		baseAllowanceEUR: 4104,
		brackets: [
			{ upTo: 8342, rate: 0.125 },
			{ upTo: 12587, rate: 0.157 },
			{ upTo: 17838, rate: 0.212 },
			{ upTo: 23089, rate: 0.241 },
			{ upTo: 29397, rate: 0.311 },
			{ upTo: 43090, rate: 0.349 },
			{ upTo: 46566, rate: 0.431 },
			{ upTo: 80000, rate: 0.446 },
			{ upTo: 86634, rate: 0.471 },
			{ upTo: 250000, rate: 0.505 },
			{ upTo: Infinity, rate: 0.53 }
		],
		payslipsNote: '14 mensilità: sussidio ferie a giugno e sussidio natalizio a dicembre.',
		note: 'Contributi 11% deducibili e deduzione specifica 4.104 euro. Scala IRS 2026 convertita dalla tabella con parcela a abater, con maggiorazione di solidarietà del 2,5% oltre 80.000 euro di imponibile e del 5% oltre 250.000 euro. Le spese generali familiari (massimo 250 euro) non sono modellate.'
	},
	{
		id: 'RO',
		name: 'Romania',
		nameEn: 'Romania',
		flag: '🇷🇴',
		eu: true,
		contribParts: [{ rate: 0.35 }],
		contribLabel: 'Contributi CAS 25% e CASS 10%',
		brackets: [{ upTo: Infinity, rate: 0.1 }],
		payslipsNote: '12 mensilità.',
		note: 'Contributi a carico del dipendente 35% deducibili (pensione CAS 25% più salute CASS 10%, senza tetto) e imposta piatta del 10% sul resto. Deduzioni personali per bassi salari non modellate.'
	},
	{
		id: 'SK',
		name: 'Slovacchia',
		nameEn: 'Slovakia',
		flag: '🇸🇰',
		eu: true,
		contribParts: [{ rate: 0.134 }],
		contribLabel: 'Contributi sociali e sanitari (13,4%)',
		baseAllowanceFn: ({ afterContrib }) =>
			afterContrib <= 26083.13 ? 5966.73 : Math.max(0, 14661.11 - afterContrib / 3),
		brackets: [
			{ upTo: 43983.32, rate: 0.19 },
			{ upTo: 60349.21, rate: 0.25 },
			{ upTo: 75010.32, rate: 0.3 },
			{ upTo: Infinity, rate: 0.35 }
		],
		payslipsNote: '12 mensilità.',
		note: 'Contributi dipendente 13,4% deducibili. Quattro aliquote 2026 (19%, 25%, 30%, 35%) dopo la deduzione personale decrescente: piena 5.967 euro fino a 26.083 euro di base, poi ridotta di un terzo dell eccesso.'
	},
	{
		id: 'SI',
		name: 'Slovenia',
		nameEn: 'Slovenia',
		flag: '🇸🇮',
		eu: true,
		contribParts: [{ rate: 0.231 }, { fixedEUR: 468 }],
		contribLabel: 'Contributi dipendente (23,1% più 468 euro fissi)',
		baseAllowanceFn: ({ gross }) => (gross <= 17766.18 ? 5551.93 + (20832.39 - 1.17259 * gross) : 5551.93),
		brackets: [
			{ upTo: 9721.43, rate: 0.16 },
			{ upTo: 28592.44, rate: 0.26 },
			{ upTo: 57184.88, rate: 0.33 },
			{ upTo: 82346.23, rate: 0.39 },
			{ upTo: Infinity, rate: 0.5 }
		],
		payslipsNote: '12 mensilità più regresso ferie legale, incluso nel lordo annuo.',
		note: 'Contributi 23,1% più contributo sanitario obbligatorio fisso di circa 468 euro annui, deducibili. Detrazione generale 2026 decrescente formula ufficiale, poi scala dal 16% al 50%.'
	},
	{
		id: 'ES',
		name: 'Spagna',
		nameEn: 'Spain',
		flag: '🇪🇸',
		eu: true,
		contribParts: [{ rate: 0.065, capGross: 61214 }],
		contribLabel: 'Contributi previdenziali (6,5%)',
		baseAllowanceFn: ({ afterContrib }) => {
			const rn = afterContrib - 2000;
			let reduction = 0;
			if (rn <= 14852) reduction = 7302;
			else if (rn <= 17673.52) reduction = 7302 - 1.75 * (rn - 14852);
			else if (rn <= 19747.5) reduction = 2364.34 - 1.14 * (rn - 17673.52);
			return 2000 + Math.max(0, reduction);
		},
		brackets: [
			{ upTo: 12450, rate: 0.19 },
			{ upTo: 20200, rate: 0.24 },
			{ upTo: 35200, rate: 0.3 },
			{ upTo: 60000, rate: 0.37 },
			{ upTo: 300000, rate: 0.45 },
			{ upTo: Infinity, rate: 0.47 }
		],
		creditFn: ({ taxable, taxLorda }) =>
			Math.min(
				taxLorda,
				taxOnSlices(Math.min(Math.max(taxable, 0), 5550), [
					{ upTo: 12450, rate: 0.19 },
					{ upTo: 20200, rate: 0.24 },
					{ upTo: 35200, rate: 0.3 },
					{ upTo: 60000, rate: 0.37 },
					{ upTo: 300000, rate: 0.45 },
					{ upTo: Infinity, rate: 0.47 }
				])
			),
		creditLabel: 'Minimo personale (5.550 euro ad aliquote di scala)',
		payslipsNote: '12 o 14 mensilità secondo contratto: la media mostrata usa 12 mesi.',
		note: 'Contributi 6,5% con tetto annuo 61.214 euro, altre spese 2.000 euro e riduzione per redditi da lavoro decrescente della legge IRPF. Scala combinata statale più comunità autonoma media: la prima aliquota varia circa dal 18% di Madrid al 21,5% della Catalogna, quindi il netto reale dipende dalla regione.'
	},
	{
		id: 'SE',
		name: 'Svezia',
		nameEn: 'Sweden',
		flag: '🇸🇪',
		eu: true,
		contribParts: [],
		baseAllowanceEUR: 1541,
		brackets: [
			{ upTo: 56945, rate: 0 },
			{ upTo: Infinity, rate: 0.2 }
		],
		creditFn: ({ taxable }) => Math.max(0, Math.min(4400, 800 + 0.11 * taxable)),
		creditLabel: 'Credito da lavoro jobbskatteavdrag (approssimato, solo su imposta comunale)',
		creditAppliesToLocal: true,
		localRate: 0.324,
		localLabel: 'Imposta comunale e regionale media (32,4%)',
		payslipsNote: '12 mensilità.',
		note: 'Nessun contributo a carico del dipendente: il prelievo è imposta comunale media 32,4% più imposta statale del 20% oltre 56.945 euro di imponibile, meno il credito da lavoro approssimato. Detrazione di base fissata a 1.541 euro: per redditi bassi la detrazione reale è più alta. Il comune di residenza sposta molto il risultato.'
	}
];

/**
 * @param {string} id
 * @returns {Country | undefined}
 */
export function countryById(id) {
	return COUNTRIES.find((c) => c.id === id);
}

/**
 * Lowercase, accent-insensitive search key.
 * @param {string} text
 * @returns {string}
 */
export function normalizeForSearch(text) {
	return String(text ?? '')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.trim();
}

/**
 * @param {Country} country
 * @param {string} query
 * @returns {boolean}
 */
export function countryMatches(country, query) {
	const q = normalizeForSearch(query);
	if (!q) return true;
	const haystack = normalizeForSearch(
		`${country.name} ${country.nameEn} ${country.id} ${country.flag} ${country.id === 'NL' ? 'holland olanda' : ''} ${country.id === 'EL' ? 'gr hellas' : ''} ${country.id === 'CZ' ? 'cechia boemia' : ''}`
	);
	return q.split(/\s+/).every((word) => haystack.includes(word));
}

const round2 = (/** @type {number} */ v) => Math.round(v * 100) / 100;

/**
 * Slice of gross inside a contribution part band, capped.
 * @param {number} gross
 * @param {ContribPart} part
 * @returns {number}
 */
function partBase(gross, part) {
	const from = part.bandFrom ?? 0;
	const to = part.bandTo ?? Infinity;
	const capped = part.capGross !== undefined ? Math.min(gross, part.capGross) : gross;
	return Math.max(0, Math.min(capped, to) - Math.min(from, capped));
}

/**
 * Full gross to net breakdown for a non-Italian country, all in euro.
 * @param {number} grossEuro annual gross pay in euro
 * @param {Country} country
 * @returns {{ countryId: string, gross: number, contributiDeducibili: number, contributiNonDeducibili: number, contributi: number, taxable: number, impostaLorda: number, crediti: number, impostaNazionaleNetta: number, imposteLocali: number, levy: number, impostaTotale: number, nettoAnno: number, nettoMedioMensile: number, nettoPerBusta12: number, trattenute: number, quotaTrattenute: number, rows: { id: string, label: string, sign: 1 | -1 | 0, value: number, kind: string }[] }}
 */
export function calculateInternational(grossEuro, country) {
	const gross = Math.max(0, Number.isFinite(grossEuro) ? grossEuro : 0);
	let deductibleContrib = 0;
	let nonDeductibleContrib = 0;
	for (const part of country.contribParts ?? []) {
		let amount;
		if (part.fixedEUR !== undefined) {
			amount = gross > 0 ? part.fixedEUR : 0;
		} else {
			const rate = typeof part.rate === 'function' ? part.rate(gross) : (part.rate ?? 0);
			const base = part.onAfterDeductible ? Math.max(0, gross - deductibleContrib) : partBase(gross, part);
			amount = base * rate;
		}
		if (part.deductible === false) nonDeductibleContrib += amount;
		else deductibleContrib += amount;
	}
	const contributi = deductibleContrib + nonDeductibleContrib;
	const afterContrib = Math.max(0, gross - deductibleContrib);

	let allowance = country.baseAllowanceEUR ?? 0;
	if (country.baseAllowancePct) {
		const base = country.baseAllowancePct.of === 'gross' ? gross : afterContrib;
		allowance += Math.min(country.baseAllowancePct.capEUR, base * country.baseAllowancePct.rate);
	}
	if (country.baseAllowanceFn) allowance += Math.max(0, country.baseAllowanceFn({ gross, afterContrib }));
	const taxable = Math.max(0, afterContrib - allowance);

	const taxLorda = country.taxFunction
		? Math.max(0, country.taxFunction(taxable))
		: taxOnSlices(taxable, country.brackets ?? []);
	const creditRaw = country.creditFn ? country.creditFn({ gross, taxable, taxLorda }) : (country.creditEUR ?? 0);
	const credit = Math.max(0, Number.isFinite(creditRaw) ? creditRaw : 0);

	let locale = country.localRate ? taxable * country.localRate : 0;
	let nationalNet;
	if (country.creditAppliesToLocal) {
		const appliedCredit = Math.min(credit, locale);
		nationalNet = taxLorda;
		locale = Math.max(0, locale - appliedCredit);
		if (country.localPctOfTax) locale += nationalNet * country.localPctOfTax;
	} else if (country.creditRefundable) {
		nationalNet = taxLorda - credit;
		if (country.localPctOfTax) locale += Math.max(0, taxLorda - credit) * country.localPctOfTax;
	} else {
		nationalNet = Math.max(0, taxLorda - credit);
		if (country.localPctOfTax) locale += nationalNet * country.localPctOfTax;
	}

	let levy = 0;
	if (country.levyBrackets?.length) {
		levy = taxOnSlices(country.levyBase === 'gross' ? gross : taxable, country.levyBrackets);
	}
	const impostaTotale = nationalNet + locale + levy;
	const nettoAnno = Math.max(0, gross - contributi - impostaTotale);
	const trattenute = gross - nettoAnno;

	/** @type {{ id: string, label: string, sign: 1 | -1 | 0, value: number, kind: string }[]} */
	const rows = [{ id: 'lordo', label: 'Lordo annuo', sign: 0, value: round2(gross), kind: 'row' }];
	const dedLabel = country.contribLabel ?? 'Contributi a carico del dipendente';
	if (deductibleContrib > 0)
		rows.push({ id: 'contrib-ded', label: dedLabel, sign: -1, value: round2(deductibleContrib), kind: 'row' });
	if (nonDeductibleContrib > 0)
		rows.push({
			id: 'contrib-nonded',
			label: country.nonDedLabel ?? 'Contributi non deducibili',
			sign: -1,
			value: round2(nonDeductibleContrib),
			kind: 'row'
		});
	if (contributi === 0)
		rows.push({
			id: 'contrib-zero',
			label: 'Contributi a carico del dipendente: nessuno',
			sign: 0,
			value: 0,
			kind: 'row'
		});
	rows.push({ id: 'taxable', label: 'Base imponibile fiscale', sign: 0, value: round2(taxable), kind: 'subtotal' });
	rows.push({ id: 'tax-lorda', label: 'Imposta sul reddito lorda', sign: -1, value: round2(taxLorda), kind: 'row' });
	if (credit > 0 && !country.creditAppliesToLocal)
		rows.push({
			id: 'credit',
			label: country.creditLabel ?? 'Credito o detrazione da lavoro',
			sign: 1,
			value: round2(country.creditRefundable ? credit : Math.min(credit, Math.max(taxLorda, 0))),
			kind: 'row'
		});
	if (credit > 0 && country.creditAppliesToLocal)
		rows.push({
			id: 'credit',
			label: country.creditLabel ?? 'Credito o detrazione da lavoro',
			sign: 1,
			value: round2(Math.min(credit, taxable * (country.localRate ?? 0))),
			kind: 'row'
		});
	rows.push({
		id: 'tax-national-net',
		label: 'Imposta nazionale netta',
		sign: 0,
		value: round2(Math.max(0, nationalNet)),
		kind: 'subtotal'
	});
	if (locale > 0)
		rows.push({
			id: 'tax-local',
			label: country.localLabel ?? 'Imposte locali',
			sign: -1,
			value: round2(locale),
			kind: 'row'
		});
	if (levy > 0)
		rows.push({
			id: 'tax-levy',
			label: country.levyLabel ?? 'Prelievo aggiuntivo',
			sign: -1,
			value: round2(levy),
			kind: 'row'
		});
	rows.push({ id: 'netto', label: 'Netto annuo', sign: 0, value: round2(nettoAnno), kind: 'total' });

	return {
		countryId: country.id,
		gross: round2(gross),
		contributiDeducibili: round2(deductibleContrib),
		contributiNonDeducibili: round2(nonDeductibleContrib),
		contributi: round2(contributi),
		taxable: round2(taxable),
		impostaLorda: round2(taxLorda),
		crediti: round2(credit),
		impostaNazionaleNetta: round2(Math.max(0, nationalNet)),
		imposteLocali: round2(locale),
		levy: round2(levy),
		impostaTotale: round2(impostaTotale),
		nettoAnno: round2(nettoAnno),
		nettoMedioMensile: round2(nettoAnno / 12),
		nettoPerBusta12: round2(nettoAnno / 12),
		trattenute: round2(trattenute),
		quotaTrattenute: gross > 0 ? trattenute / gross : 0,
		rows
	};
}

/**
 * Normalized result for any selectable country. Italy delegates to the
 * detailed engine in ral.js with the caller supplied Italian options.
 * @param {number} grossEuro
 * @param {string} countryId
 * @param {{ italianOptions?: Parameters<typeof calculateSalary>[1] }} [options]
 */
export function calculateByCountry(grossEuro, countryId, options = {}) {
	const country = countryById(countryId) ?? countryById('IT');
	const gross = Math.max(0, Number.isFinite(grossEuro) ? grossEuro : 0);
	if (country?.italy) {
		const r = calculateSalary(gross, options.italianOptions ?? {});
		const trattenuteNet = gross - r.nettoAnno;
		return {
			countryId: 'IT',
			gross: r.ral,
			contributi: r.contributi,
			contributiDeducibili: r.contributi,
			contributiNonDeducibili: 0,
			taxable: r.redditoComplessivo,
			impostaLorda: r.irpefLorda,
			crediti: round2(r.detrazioneLavoro + r.ulterioreDetrazione),
			impostaNazionaleNetta: r.irpefNetta,
			imposteLocali: r.addizionali,
			levy: 0,
			impostaTotale: round2(r.contributi + r.irpefNetta + r.addizionali - r.sommaEsentasse - r.trattamentoIntegrativo),
			nettoAnno: r.nettoAnno,
			nettoMedioMensile: r.nettoMedio12,
			nettoPerBusta12: round2(r.nettoAnno / 12),
			trattenute: round2(trattenuteNet),
			quotaTrattenute: gross > 0 ? trattenuteNet / gross : 0,
			rows: []
		};
	}
	if (!country) throw new Error(`Unknown country ${countryId}`);
	return calculateInternational(gross, country);
}

/**
 * Sample the net curve for a country over a gross range, for the chart.
 * @param {string} countryId
 * @param {number} minRal
 * @param {number} maxRal
 * @param {number} step
 * @param {{ italianOptions?: Parameters<typeof calculateSalary>[1] }} [options]
 * @returns {{ ral: number, nettoAnno: number, nettoMedioMensile: number }[]}
 */
export function netCurveByCountry(countryId, minRal, maxRal, step, options = {}) {
	const lo = Math.max(0, Number.isFinite(minRal) ? minRal : 0);
	const hi = Math.max(lo, Number.isFinite(maxRal) ? maxRal : lo);
	const stride = Number.isFinite(step) && step > 0 ? step : 1000;
	const points = [];
	for (let x = lo; x <= hi + 1e-9; x += stride) {
		const r = calculateByCountry(Math.round(x), countryId, options);
		points.push({ ral: Math.round(x), nettoAnno: r.nettoAnno, nettoMedioMensile: r.nettoMedioMensile });
	}
	return points;
}
