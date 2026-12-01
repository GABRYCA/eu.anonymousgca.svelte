import { t } from './localize.js';

/** @type {import('./localize.js').Localized} */
export const updated = t('Last updated: 1 December 2026', 'Ultimo aggiornamento: 1 dicembre 2026');

/** @type {import('./localize.js').Localized} */
export const title = t('Privacy Policy', 'Informativa sulla privacy');

/** @type {import('./localize.js').Localized[]} */
export const lead = [
	t(
		'This notice explains what personal data is handled when you visit anonymousgca.eu, why, and what rights you have. It is written for a personal website operated from Italy under the EU General Data Protection Regulation (GDPR) and the Italian Data Protection Code.',
		'La presente informativa spiega quali dati personali vengono trattati quando visiti anonymousgca.eu, per quali finalità e quali diritti hai. È redatta per un sito personale gestito in Italia ai sensi del Regolamento generale sulla protezione dei dati (GDPR) e del Codice privacy italiano.'
	)
];

/**
 * @typedef {{id: string, heading: import('./localize.js').Localized, paragraphs?: import('./localize.js').Localized[], list?: import('./localize.js').Localized[], rows?: {term: import('./localize.js').Localized, detail: import('./localize.js').Localized}[], note?: import('./localize.js').Localized}} LegalSection
 * @type {LegalSection[]}
 */
export const sections = [
	{
		id: 'in-brief',
		heading: t('In brief', 'In sintesi'),
		paragraphs: [
			t(
				'This is a personal portfolio, not a commercial service. There are no accounts, contact forms, newsletters, advertising networks or analytics scripts here. We do not sell personal data and we do not build advertising profiles.',
				'Questo è un portfolio personale, non un servizio commerciale. Non ci sono account, moduli di contatto, newsletter, reti pubblicitarie o script di analisi. Non vendiamo dati personali e non creiamo profili pubblicitari.'
			),
			t(
				'Only the technical data needed to serve a static page is processed, plus anything you choose to send us by email. The utility pages keep their state in your browser only.',
				'Vengono trattati solo i dati tecnici necessari a servire una pagina statica, oltre a ciò che scegli di inviarci via email. Le pagine utility conservano il loro stato solo nel tuo browser.'
			)
		]
	},
	{
		id: 'controller',
		heading: t('Who is responsible', 'Chi è il titolare del trattamento'),
		paragraphs: [
			t(
				'The data controller is G.C. (AnonymousGCA, GABRYCA, GCA), based in Italy. For anything related to privacy or your personal data, write to anonymousgca@anonymousgca.eu. There is no separate data protection officer for this personal site.',
				'Il titolare del trattamento è G.C. (AnonymousGCA, GABRYCA, GCA), residente in Italia. Per qualsiasi questione relativa alla privacy o ai tuoi dati personali, scrivi a anonymousgca@anonymousgca.eu. Per questo sito personale non è nominato un responsabile della protezione dei dati.'
			)
		]
	},
	{
		id: 'data',
		heading: t('What data is handled', 'Quali dati vengono trattati'),
		paragraphs: [
			t(
				'You are not asked to register, subscribe, fill in a form or upload a file, so we do not collect names, addresses, phone numbers, payment details or other identifying information through this site.',
				'Non ti viene chiesto di registrarti, iscriverti, compilare un modulo o caricare un file: quindi non raccogliamo nomi, indirizzi, numeri di telefono, dati di pagamento o altre informazioni identificative tramite il sito.'
			),
			t('The following categories may be processed:', 'Possono essere trattate le seguenti categorie:')
		],
		list: [
			t(
				'Technical request data: IP address, browser user agent, requested URL, referrer, date and time, response status and bytes transferred. Your browser generates them and Cloudflare handles them to deliver and protect the site.',
				'Dati tecnici della richiesta: indirizzo IP, user agent del browser, URL richiesta, referrer, data e ora, stato della risposta e byte trasferiti. Sono generati dal tuo browser e gestiti da Cloudflare per servire e proteggere il sito.'
			),
			t(
				'Email correspondence: if you write to us, we receive your email address and the content of the message and use them to reply to you.',
				'Corrispondenza email: se ci scrivi, riceviamo il tuo indirizzo email e il contenuto del messaggio e li usiamo per risponderti.'
			),
			t(
				'On-device storage: the university grade simulator, the Neon Grove game and the energy page keep progress, exam entries and preferences in your browser. These values stay on your device and are never sent to us.',
				'Archiviazione sul dispositivo: il simulatore di laurea, il gioco Neon Grove e la pagina energia conservano progressi, esami e preferenze nel tuo browser. Questi valori restano sul tuo dispositivo e non ci vengono mai inviati.'
			),
			t(
				'Third-party requests: the energy page reads day-ahead prices from energy-charts.info (official source GME) directly from your browser. Those services may see your IP address.',
				'Richieste a terzi: la pagina energia legge i prezzi del giorno prima da energy-charts.info (fonte ufficiale GME) direttamente dal tuo browser. Questi servizi possono vedere il tuo indirizzo IP.'
			),
			t(
				'External links: GitHub, LinkedIn, YouTube, Reddit, Discord, the Web3 profile, public transport timetables and, on a legacy page, affiliate links to bandwidth-sharing services. Their operators handle data under their own notices once you leave this site.',
				'Link esterni: GitHub, LinkedIn, YouTube, Reddit, Discord, il profilo Web3, gli orari dei trasporti pubblici e, in una pagina storica, link di affiliazione a servizi di condivisione della banda. I loro gestori trattano i dati secondo le proprie informative quando esci dal sito.'
			)
		]
	},
	{
		id: 'purposes',
		heading: t('Purposes and legal bases', 'Finalità e basi giuridiche'),
		paragraphs: [
			t(
				'We process the categories above only for the purposes below, under Article 6 of the GDPR:',
				'Trattiamo le categorie sopra solo per le finalità seguenti, ai sensi dell’articolo 6 del GDPR:'
			)
		],
		rows: [
			{
				term: t('Serve and protect the site', 'Servire e proteggere il sito'),
				detail: t(
					'Technical request data. Legal basis: legitimate interest in operating a secure, working public website (Art. 6(1)(f)).',
					'Dati tecnici della richiesta. Base giuridica: interesse legittimo a gestire un sito pubblico sicuro e funzionante (art. 6, par. 1, lett. f).'
				)
			},
			{
				term: t('Reply to your emails', 'Rispondere alle tue email'),
				detail: t(
					'Email address and message content. Legal basis: legitimate interest in answering requests you send us (Art. 6(1)(f)), or steps taken at your request (Art. 6(1)(b)).',
					'Indirizzo email e contenuto del messaggio. Base giuridica: interesse legittimo a rispondere alle richieste che ci invii (art. 6, par. 1, lett. f) o misure adottate su tua richiesta (art. 6, par. 1, lett. b).'
				)
			},
			{
				term: t('Remember tool settings', 'Ricordare le impostazioni degli strumenti'),
				detail: t(
					'Browser storage values. These are strictly necessary for features you deliberately use, so no consent is required under the ePrivacy rules.',
					'Valori memorizzati nel browser. Sono strettamente necessari per funzionalità che usi volontariamente, quindi non è richiesto il consenso ai sensi della direttiva ePrivacy.'
				)
			}
		],
		note: t(
			'No data is used for profiling, automated decision-making, advertising or marketing.',
			'Nessun dato viene usato per profilazione, decisioni automatiche, pubblicità o marketing.'
		)
	},
	{
		id: 'cookies',
		heading: t('Cookies and similar technologies', 'Cookie e tecnologie simili'),
		paragraphs: [
			t(
				'This site sets no analytics, advertising or profiling cookies. To see the full list of browser storage we use and how to remove it, read the Cookie Policy.',
				'Questo sito non imposta cookie di analisi, pubblicità o profilazione. Per l’elenco completo dell’archiviazione nel browser e per come rimuoverla, leggi l’Informativa sui cookie.'
			),
			t(
				'Cloudflare may set a strictly necessary security cookie when its bot-management features are active. Cloudflare Web Analytics is not enabled on this site.',
				'Cloudflare può impostare un cookie di sicurezza strettamente necessario quando sono attive le sue funzioni di gestione dei bot. Cloudflare Web Analytics non è attivo su questo sito.'
			)
		]
	},
	{
		id: 'recipients',
		heading: t('Who receives your data', 'Chi riceve i tuoi dati'),
		paragraphs: [
			t(
				'Cloudflare, Inc. acts as our hosting and CDN provider and processes request data on our behalf. It may transfer data outside the European Union, for example to the United States, under the EU–US Data Privacy Framework or Standard Contractual Clauses.',
				'Cloudflare, Inc. è il nostro fornitore di hosting e CDN e tratta i dati delle richieste per nostro conto. Può trasferire dati al di fuori dell’Unione europea, ad esempio negli Stati Uniti, ai sensi dell’accordo EU–US Data Privacy Framework o delle clausole contrattuali standard.'
			),
			t(
				'Third parties reached through links or browser-side requests, such as social platforms, energy data providers and affiliate programmes, act as independent controllers under their own privacy notices. We do not sell, rent or trade personal data, and we have no databases or third-party analytics, email-marketing or advertising processors.',
				'I terzi raggiunti tramite link o richieste dal browser, come le piattaforme social, i fornitori di dati energetici e i programmi di affiliazione, agiscono come titolari autonomi ai sensi delle proprie informative. Non vendiamo, affittiamo o scambiamo dati personali e non abbiamo database né processori terzi per analisi, email marketing o pubblicità.'
			)
		]
	},
	{
		id: 'retention',
		heading: t('How long data is kept', 'Per quanto tempo i dati sono conservati'),
		list: [
			t(
				'Technical logs are kept by Cloudflare for the limited period set by its retention policy and then deleted automatically. We do not keep separate server logs.',
				'I log tecnici sono conservati da Cloudflare per il periodo limitato previsto dalla sua policy di ritenzione e poi eliminati automaticamente. Non teniamo log del server separati.'
			),
			t(
				'Browser storage stays on your device until you clear it, or until you use the Erase button in the game.',
				'L’archiviazione nel browser resta sul tuo dispositivo finché non la cancelli o non usi il pulsante Cancella nel gioco.'
			),
			t(
				'Email messages are kept only as long as needed to handle the conversation and any follow-up.',
				'I messaggi email sono conservati solo per il tempo necessario a gestire la conversazione e gli eventuali follow-up.'
			)
		]
	},
	{
		id: 'rights',
		heading: t('Your rights', 'I tuoi diritti'),
		paragraphs: [
			t(
				'Under the GDPR you may ask for access to your personal data, rectification, erasure, restriction of processing, portability, and object to processing based on legitimate interest. You may also withdraw consent where it was given and are not subject to decisions based solely on automated processing.',
				'Ai sensi del GDPR puoi chiedere l’accesso ai tuoi dati personali, la rettifica, la cancellazione, la limitazione del trattamento, la portabilità e opporti al trattamento basato su interesse legittimo. Puoi anche revocare il consenso dove è stato prestato e non sei soggetto a decisioni basate esclusivamente su trattamenti automatizzati.'
			),
			t(
				'To exercise a right, email anonymousgca@anonymousgca.eu. We reply within the time limits set by the GDPR, normally within one month.',
				'Per esercitare un diritto, scrivi a anonymousgca@anonymousgca.eu. Rispondiamo entro i termini previsti dal GDPR, normalmente entro un mese.'
			),
			t(
				'If you believe your rights have been infringed, you can complain to the Garante per la protezione dei dati personali (Italian Data Protection Authority, garanteprivacy.it) or to the supervisory authority of your EU country of residence.',
				'Se ritieni che i tuoi diritti siano stati violati, puoi presentare un reclamo al Garante per la protezione dei dati personali (garanteprivacy.it) o all’autorità di controllo del Paese dell’Unione in cui risiedi.'
			)
		]
	},
	{
		id: 'children',
		heading: t('Children', 'Minori'),
		paragraphs: [
			t(
				'This site is not directed at children under 16 and we do not knowingly collect their personal data. If you believe a child has sent us personal data, contact us and we will delete it.',
				'Questo sito non è rivolto a minori di 16 anni e non raccogliamo consapevolmente loro dati personali. Se ritieni che un minore ci abbia inviato dati personali, contattaci e li cancelleremo.'
			)
		]
	},
	{
		id: 'changes',
		heading: t('Changes to this notice', 'Modifiche alla presente informativa'),
		paragraphs: [
			t(
				'This notice may be updated when the site or the applicable law changes. The revision date at the top of the page always indicates the current version.',
				'Questa informativa può essere aggiornata quando cambia il sito o la normativa applicabile. La data di revisione in cima alla pagina indica sempre la versione corrente.'
			)
		]
	},
	{
		id: 'contact',
		heading: t('Contact', 'Contatti'),
		paragraphs: [
			t(
				'Questions about this notice or about how your data is handled can be sent to anonymousgca@anonymousgca.eu.',
				'Domande su questa informativa o sul trattamento dei tuoi dati possono essere inviate a anonymousgca@anonymousgca.eu.'
			)
		]
	}
];
