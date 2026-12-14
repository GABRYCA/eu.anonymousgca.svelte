import { t } from './localize.js';

/** @type {import('./localize.js').Localized} */
export const updated = t('Last updated: 14 December 2026', 'Ultimo aggiornamento: 14 dicembre 2026');

/** @type {import('./localize.js').Localized} */
export const title = t('Cookie Policy', 'Informativa sui cookie');

/** @type {import('./localize.js').Localized[]} */
export const lead = [
	t(
		'A plain-language explanation of what this site stores in your browser, why, and how to remove it. Under Italian and EU rules, cookies and similar technologies that are not strictly necessary require your consent: this site does not use any.',
		'Una spiegazione chiara di cosa questo sito memorizza nel tuo browser, perché e come rimuoverlo. Secondo la normativa italiana ed europea, cookie e tecnologie simili non strettamente necessari richiedono il consenso: questo sito non ne utilizza.'
	)
];

/**
 * @typedef {{id: string, heading: import('./localize.js').Localized, paragraphs?: import('./localize.js').Localized[], list?: import('./localize.js').Localized[], rows?: {term: import('./localize.js').Localized, detail: import('./localize.js').Localized}[], note?: import('./localize.js').Localized}} LegalSection
 * @type {LegalSection[]}
 */
export const sections = [
	{
		id: 'what',
		heading: t('What cookies are', 'Cosa sono i cookie'),
		paragraphs: [
			t(
				'Cookies are small text files a site can place on your device. Similar technologies, such as localStorage, work in a comparable way without being cookies. Both are covered by the ePrivacy rules as implemented in Italy.',
				'I cookie sono piccoli file di testo che un sito può inserire sul tuo dispositivo. Tecnologie simili, come localStorage, funzionano in modo paragonabile senza essere cookie. Rientrano entrambi nella disciplina della direttiva ePrivacy attuata in Italia.'
			)
		]
	},
	{
		id: 'what-we-use',
		heading: t('What this site uses', 'Cosa utilizza questo sito'),
		paragraphs: [
			t(
				'The site’s own code sets no cookies at all. There is no analytics, advertising, A/B testing or social tracking, so there is nothing non-essential to consent to and no cookie banner is shown.',
				'Il codice del sito non imposta alcun cookie. Non ci sono analisi, pubblicità, test A/B o tracciamento social: non esiste quindi nulla di non essenziale da accettare e non viene mostrato alcun banner cookie.'
			),
			t(
				'The following localStorage entries are written only when you open the relevant tool. They are strictly necessary for the feature you asked for, never sent to us, and never used to identify you to advertisers:',
				'Le seguenti voci di localStorage vengono scritte solo quando apri lo strumento corrispondente. Sono strettamente necessarie alla funzionalità che hai richiesto, non ci vengono mai inviate e non servono a identificarti presso inserzionisti:'
			)
		],
		rows: [
			{
				term: t('university-exams', 'university-exams'),
				detail: t(
					'Exams entered in the university grade simulator. Kept until you clear it.',
					'Esami inseriti nel simulatore di laurea. Conservati finché non li cancelli.'
				)
			},
			{
				term: t('neon-grove-save-v1', 'neon-grove-save-v1'),
				detail: t(
					'Neon Grove game progress. Kept until you clear it or use the in-game Erase button.',
					'Progressi del gioco Neon Grove. Conservati finché non li cancelli o non usi il pulsante Cancella nel gioco.'
				)
			},
			{
				term: t('pun-cache-v1', 'pun-cache-v1'),
				detail: t(
					'Recent day-ahead electricity prices cached by the energy page, so the chart loads faster. Up to about 30 days.',
					'Prezzi dell’energia del giorno prima memorizzati dalla pagina energia per velocizzare il grafico. Fino a circa 30 giorni.'
				)
			},
			{
				term: t('pun-trend-v1-*', 'pun-trend-v1-*'),
				detail: t(
					'Cached 7, 30 and 365-day price history for the energy charts (pun-trend-v1-7d, pun-trend-v1-30d, pun-trend-v1-365d).',
					'Cronologia dei prezzi a 7, 30 e 365 giorni per i grafici energia (pun-trend-v1-7d, pun-trend-v1-30d, pun-trend-v1-365d).'
				)
			},
			{
				term: t('pun-unit', 'pun-unit'),
				detail: t(
					'Your preferred price unit on the energy page (€/MWh or cents/kWh). Kept until you clear it.',
					'Unità di misura preferita nella pagina energia (€/MWh o centesimi/kWh). Conservata finché non la cancelli.'
				)
			},
			{
				term: t('ral-stipendio-v1', 'ral-stipendio-v1'),
				detail: t(
					'Settings entered in the salary calculator (RAL to net): gross annual salary, number of payslips, tax year, surtax zone, selected country and optional comparison country. Kept until you clear it.',
					'Impostazioni inserite nel calcolatore stipendio da RAL a netto: stipendio lordo annuo, numero di mensilità, anno delle regole, zona delle addizionali, paese selezionato ed eventuale paese di confronto. Conservate finché non le cancelli.'
				)
			}
		],
		note: t(
			'These entries are local to anonymousgca.eu in your browser. Other sites cannot read them.',
			'Queste voci sono locali ad anonymousgca.eu nel tuo browser. Altri siti non possono leggerle.'
		)
	},
	{
		id: 'cloudflare',
		heading: t('Hosting and security', 'Hosting e sicurezza'),
		paragraphs: [
			t(
				'The site is served by Cloudflare Pages. Depending on the security features enabled for the site, Cloudflare may set a strictly necessary bot-management cookie (for example __cf_bm) to tell human visitors apart from automated traffic. Cloudflare Web Analytics and advertising cookies are not enabled here.',
				'Il sito è servito da Cloudflare Pages. In base alle funzioni di sicurezza attive, Cloudflare può impostare un cookie di gestione dei bot strettamente necessario (ad esempio __cf_bm) per distinguere i visitatori umani dal traffico automatizzato. Cloudflare Web Analytics e i cookie pubblicitari non sono attivi.'
			)
		]
	},
	{
		id: 'third-party',
		heading: t('Third-party sites', 'Siti di terze parti'),
		paragraphs: [
			t(
				'Links to GitHub, LinkedIn, YouTube, Reddit, Discord, the Web3 profile, public transport timetables and affiliate services lead to sites with their own cookie policies. We do not control those cookies.',
				'I link a GitHub, LinkedIn, YouTube, Reddit, Discord, al profilo Web3, agli orari dei trasporti pubblici e ai servizi di affiliazione portano a siti con proprie informative cookie. Non controlliamo quei cookie.'
			),
			t(
				'Opening the energy page also requests prices from energy-charts.info and, when needed, public CORS mirrors. Those services may set their own cookies as described in their privacy notices.',
				'Aprire la pagina energia richiede inoltre i prezzi a energy-charts.info e, se necessario, a proxy CORS pubblici. Questi servizi possono impostare propri cookie come descritto nelle loro informative.'
			)
		]
	},
	{
		id: 'manage',
		heading: t('How to control or remove storage', 'Come gestire o rimuovere l’archiviazione'),
		list: [
			t(
				'Delete site data from your browser’s privacy settings: look for “Cookies and site data” or “Site data” and remove the data for anonymousgca.eu.',
				'Elimina i dati del sito dalle impostazioni privacy del browser: cerca “Cookie e dati dei siti” o “Dati dei siti” e rimuovi i dati di anonymousgca.eu.'
			),
			t(
				'Use the Erase button in Neon Grove for the game save, or the reset control in the grade simulator.',
				'Usa il pulsante Cancella in Neon Grove per il salvataggio del gioco o il comando di reset nel simulatore di laurea.'
			),
			t(
				'Blocking site storage stops those tools from remembering your input, but the rest of the site keeps working.',
				'Bloccare l’archiviazione del sito impedisce a questi strumenti di ricordare i tuoi dati, ma il resto del sito continua a funzionare.'
			)
		],
		note: t(
			'If we ever add non-essential cookies, we will ask for your consent before setting them and update this page.',
			'Se in futuro aggiungeremo cookie non essenziali, chiederemo il tuo consenso prima di impostarli e aggiorneremo questa pagina.'
		)
	},
	{
		id: 'more',
		heading: t('More information', 'Ulteriori informazioni'),
		paragraphs: [
			t(
				'For the wider picture on personal data, including your rights and how to contact the data controller, read the Privacy Policy. Questions can be sent to anonymousgca@anonymousgca.eu.',
				'Per il quadro completo sui dati personali, compresi i tuoi diritti e come contattare il titolare del trattamento, leggi l’Informativa sulla privacy. Puoi inviare domande a anonymousgca@anonymousgca.eu.'
			)
		]
	}
];
