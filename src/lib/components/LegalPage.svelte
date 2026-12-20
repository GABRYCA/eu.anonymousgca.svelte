<script>
	import { fromAction } from 'svelte/attachments';
	import { resolve } from '$app/paths';
	import { scrollAnimation } from '#lib/actions/scrollAnimation.js';

	/**
	 * @typedef {import('#lib/legal/localize.js').Localized} Localized
	 * @typedef {{id: string, heading: Localized, paragraphs?: Localized[], list?: Localized[], rows?: {term: Localized, detail: Localized}[], note?: Localized}} LegalSection
	 * @typedef {{title: Localized, lead: Localized[], updated: Localized, sections: LegalSection[]}} LegalDocument
	 */

	/** @type {{doc: LegalDocument, current: 'privacy' | 'cookies'}} */
	let { doc, current } = $props();

	/** @type {'en' | 'it'} */
	let lang = $state('en');

	// Keep the document language in sync with the visible translation so
	// screen readers pronounce the selected text correctly.
	// The legal prop is named doc, not document, so it never shadows the global document used below.
	$effect(() => {
		document.documentElement.lang = lang;
	});

	/** @param {Localized} value */
	const text = (value) => value[lang];

	const tocLabel = $derived(lang === 'en' ? 'On this page' : 'In questa pagina');
	const langLabel = $derived(lang === 'en' ? 'Language' : 'Lingua');
	const legalLabel = $derived(lang === 'en' ? 'Legal' : 'Note legali');
	const privacyLabel = $derived(lang === 'en' ? 'Privacy Policy' : 'Informativa sulla privacy');
	const cookiesLabel = $derived(lang === 'en' ? 'Cookie Policy' : 'Informativa sui cookie');
</script>

<div class="legal-page">
	<div class="container-xxl mt-4 mt-md-5 mb-5">
		<section
			class="page-hero legal-hero"
			{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 400 }))}
		>
			<p class="label legal-hero__eyebrow">{legalLabel}</p>
			<h1 class="page-hero__title">{text(doc.title)}</h1>
			{#each doc.lead as paragraph, i (`lead-${i}`)}
				<p class="page-hero__lead legal-hero__lead">{text(paragraph)}</p>
			{/each}
			<div class="legal-hero__meta">
				<span class="text-mono">{text(doc.updated)}</span>
				<div class="lang-switch" role="group" aria-label={langLabel}>
					<button
						type="button"
						class={[lang === 'en' && 'active']}
						aria-pressed={lang === 'en'}
						onclick={() => (lang = 'en')}>EN</button
					>
					<button
						type="button"
						class={[lang === 'it' && 'active']}
						aria-pressed={lang === 'it'}
						onclick={() => (lang = 'it')}>IT</button
					>
				</div>
			</div>
		</section>

		<nav class="legal-toc" aria-label={tocLabel}>
			<span class="label">{tocLabel}</span>
			<ol>
				{#each doc.sections as section (section.id)}
					<li><a href={`#${section.id}`}>{text(section.heading)}</a></li>
				{/each}
			</ol>
		</nav>

		<div class="legal-body">
			{#each doc.sections as section (section.id)}
				<section class="legal-section" id={section.id} aria-labelledby={`${section.id}-heading`}>
					<h2 class="legal-section__title" id={`${section.id}-heading`}>{text(section.heading)}</h2>
					{#if section.paragraphs}
						{#each section.paragraphs as paragraph, i (`${section.id}-p-${i}`)}
							<p class="legal-section__p">{text(paragraph)}</p>
						{/each}
					{/if}
					{#if section.list}
						<ul class="legal-section__list">
							{#each section.list as item, i (`${section.id}-li-${i}`)}
								<li>{text(item)}</li>
							{/each}
						</ul>
					{/if}
					{#if section.rows}
						<div class="legal-table-wrap">
							<table class="legal-table">
								<thead>
									<tr>
										<th scope="col">{lang === 'en' ? 'Item' : 'Voce'}</th>
										<th scope="col">{lang === 'en' ? 'Detail' : 'Dettaglio'}</th>
									</tr>
								</thead>
								<tbody>
									{#each section.rows as row, i (`${section.id}-row-${i}`)}
										<tr>
											<th scope="row" class="text-mono">{text(row.term)}</th>
											<td>{text(row.detail)}</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					{/if}
					{#if section.note}
						<p class="legal-section__note">{text(section.note)}</p>
					{/if}
				</section>
			{/each}
		</div>

		<nav class="legal-related" aria-label={lang === 'en' ? 'Related legal pages' : 'Pagine legali correlate'}>
			<a
				href={resolve('/privacy')}
				class={[current === 'privacy' && 'current']}
				aria-current={current === 'privacy' ? 'page' : undefined}>{privacyLabel}</a
			>
			<a
				href={resolve('/cookies')}
				class={[current === 'cookies' && 'current']}
				aria-current={current === 'cookies' ? 'page' : undefined}>{cookiesLabel}</a
			>
		</nav>
	</div>
</div>

<style>
	.legal-hero__eyebrow {
		margin: 0 0 0.85rem;
	}

	.legal-hero__meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1rem;
		margin-top: 1.4rem;
		color: var(--ink-faint);
		font-size: 0.78rem;
	}

	.lang-switch {
		display: inline-flex;
		border: 1px solid var(--line);
		border-radius: var(--radius-card);
		overflow: hidden;
	}

	.lang-switch button {
		padding: 0.35rem 0.75rem;
		border: 0;
		background: transparent;
		color: var(--ink-soft);
		font-family: var(--font-mono);
		font-size: 0.72rem;
		letter-spacing: 0.08em;
		cursor: pointer;
		transition:
			color 0.2s ease,
			background-color 0.2s ease;
	}

	.lang-switch button:hover {
		color: var(--ink);
		background: var(--surface-2);
	}

	.lang-switch button.active {
		background: var(--azure);
		color: #000;
	}

	.lang-switch button:focus-visible {
		outline: 2px solid var(--azure);
		outline-offset: -2px;
	}

	.legal-toc {
		margin: 2rem 0 1rem;
		padding: 1.1rem 1.25rem;
		background: var(--surface);
		border: 1px solid var(--line);
		border-left: 3px solid var(--azure);
		border-radius: var(--radius-card);
	}

	.legal-toc .label {
		color: var(--azure-bright);
	}

	.legal-toc ol {
		display: flex;
		flex-wrap: wrap;
		column-gap: 1.25rem;
		row-gap: 0.4rem;
		margin: 0.65rem 0 0;
		padding-left: 1.1rem;
	}

	.legal-toc li {
		font-size: 0.88rem;
		color: var(--ink-soft);
	}

	.legal-toc a {
		color: var(--ink-soft);
		text-decoration: none;
		border-bottom: 1px solid transparent;
	}

	.legal-toc a:hover,
	.legal-toc a:focus-visible {
		color: var(--azure-bright);
		border-color: var(--azure-line);
	}

	.legal-body {
		max-width: 60rem;
	}

	.legal-section {
		padding: 1.75rem 0 0.5rem;
		border-top: 1px solid var(--line);
		scroll-margin-top: 5rem;
	}

	.legal-section__title {
		margin: 0 0 0.9rem;
		font-size: clamp(1.25rem, 2.2vw, 1.6rem);
		font-weight: 700;
		color: var(--ink);
	}

	.legal-section__p {
		margin: 0 0 0.9rem;
		line-height: 1.75;
		color: var(--ink-soft);
	}

	.legal-section__list {
		margin: 0 0 0.9rem;
		padding-left: 1.2rem;
		color: var(--ink-soft);
		line-height: 1.75;
	}

	.legal-section__list li {
		margin-bottom: 0.55rem;
	}

	.legal-section__list li::marker {
		color: var(--azure);
	}

	.legal-section__note {
		margin: 0.9rem 0 0;
		padding: 0.85rem 1rem;
		border-left: 2px solid var(--azure);
		background: var(--azure-soft);
		color: var(--ink);
		font-size: 0.92rem;
	}

	.legal-table-wrap {
		overflow-x: auto;
		margin: 0.5rem 0 1.1rem;
		border: 1px solid var(--line);
		border-radius: var(--radius-card);
	}

	.legal-table {
		width: 100%;
		min-width: 34rem;
		border-collapse: collapse;
		font-size: 0.9rem;
	}

	.legal-table th,
	.legal-table td {
		padding: 0.8rem 0.95rem;
		border-bottom: 1px solid var(--line);
		text-align: left;
		vertical-align: top;
		line-height: 1.6;
	}

	.legal-table thead th {
		background: var(--surface-2);
		color: var(--ink-soft);
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
	}

	.legal-table tbody th {
		width: 32%;
		color: var(--azure-bright);
		font-weight: 500;
		white-space: nowrap;
	}

	.legal-table tbody td {
		color: var(--ink-soft);
	}

	.legal-table tbody tr:last-child th,
	.legal-table tbody tr:last-child td {
		border-bottom: 0;
	}

	.legal-related {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-top: 2.5rem;
		padding-top: 1.25rem;
		border-top: 1px solid var(--line);
	}

	.legal-related a {
		display: inline-flex;
		align-items: center;
		padding: 0.55rem 1rem;
		border: 1px solid var(--line);
		border-radius: var(--radius-card);
		background: var(--surface);
		color: var(--ink);
		font-size: 0.85rem;
		font-weight: 600;
		text-decoration: none;
		transition:
			border-color 0.2s ease,
			color 0.2s ease,
			background-color 0.2s ease;
	}

	.legal-related a:hover,
	.legal-related a:focus-visible {
		border-color: var(--azure-line);
		background: var(--surface-2);
		color: var(--azure-bright);
	}

	.legal-related a.current {
		border-color: var(--azure-line);
		color: var(--azure-bright);
	}

	@media (max-width: 575.98px) {
		.legal-table {
			min-width: 30rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.lang-switch button,
		.legal-related a {
			transition: none;
		}
	}
</style>
