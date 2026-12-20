<script>
	import { fromAction } from 'svelte/attachments';
	import Skill from '#lib/components/Skill.svelte';
	import CircularLink from '#lib/components/CircularLink.svelte';
	import RuleBand from '#lib/components/RuleBand.svelte';
	import favicon from '#lib/images/favicon.webp';
	import { resolve } from '$app/paths';
	import { scrollAnimation } from '#lib/actions/scrollAnimation.js';
	import { tooltip } from 'svelte-tooltip-gca';
	import { primaryTooltipTheme } from '#lib/tooltipThemes.js';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();

	const codeLines = [
		"import { tooltip } from 'svelte-tooltip-gca';",
		"import { fromAction } from 'svelte/attachments';",
		"import { primaryTooltipTheme } from '#lib/tooltipThemes.js';",
		'',
		'<a href="https://github.com/GABRYCA"',
		'  {@attach fromAction(tooltip, () => ({',
		"    content: 'Open Github',",
		"    placement: 'right',",
		'    theme: primaryTooltipTheme',
		'  }))}>',
		'  Github',
		'</a>'
	];

	/**
	 * @param {string} date
	 * @returns {string}
	 */
	function formatDay(date) {
		return new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', {
			day: 'numeric',
			month: 'short',
			timeZone: 'UTC'
		});
	}

	/**
	 * @param {number} value
	 * @returns {string}
	 */
	function formatPrice(value) {
		return `${Math.round(value)} EUR/MWh`;
	}

	const chartGeometry = $derived.by(() => {
		const home = data.energyHome;
		const points = home?.points ?? [];
		if (!home || points.length === 0) return null;

		const width = 720;
		const height = 260;
		const padLeft = 64;
		const padRight = 18;
		const padTop = 18;
		const padBottom = 36;
		const innerWidth = width - padLeft - padRight;
		const innerHeight = height - padTop - padBottom;
		const bottom = padTop + innerHeight;

		const values = points.map((point) => point.avg);
		const rawMin = Math.min(...values);
		const rawMax = Math.max(...values);
		const rawSpan = rawMax - rawMin;
		const padding = rawSpan > 0 ? rawSpan * 0.08 : 1;
		const lo = rawMin - padding;
		const hi = rawMax + padding;

		/**
		 * @param {number} index
		 * @returns {number}
		 */
		const xAt = (index) =>
			padLeft + (points.length === 1 ? innerWidth / 2 : (index / (points.length - 1)) * innerWidth);

		/**
		 * @param {number} value
		 * @returns {number}
		 */
		const yAt = (value) => padTop + (1 - (value - lo) / (hi - lo)) * innerHeight;

		const linePath = points
			.map((point, index) => `${index === 0 ? 'M' : 'L'}${xAt(index).toFixed(2)},${yAt(point.avg).toFixed(2)}`)
			.join(' ');
		const areaPath = `${linePath} L${xAt(points.length - 1).toFixed(2)},${bottom} L${xAt(0).toFixed(2)},${bottom} Z`;

		const tickIds = ['top', 'middle', 'bottom'];
		const ticks = [0, 0.5, 1].map((fraction, index) => {
			const value = hi - fraction * (hi - lo);
			return {
				id: tickIds[index] ?? `tick-${index}`,
				value: Math.round(value),
				y: padTop + fraction * innerHeight
			};
		});

		const minFoundIndex = points.findIndex((point) => point.date === home.minDay.date);
		const maxFoundIndex = points.findIndex((point) => point.date === home.maxDay.date);
		const minIndex = minFoundIndex >= 0 ? minFoundIndex : 0;
		const maxIndex = maxFoundIndex >= 0 ? maxFoundIndex : 0;
		const midIndex = Math.floor((points.length - 1) / 2);
		const firstPoint = points[0];
		const middlePoint = points[midIndex];
		const lastPoint = points[points.length - 1];

		const labels = [
			{ id: 'first', text: firstPoint ? formatDay(firstPoint.date) : '', x: xAt(0), anchor: 'start' },
			{
				id: 'middle',
				text: middlePoint ? formatDay(middlePoint.date) : '',
				x: xAt(midIndex),
				anchor: 'middle'
			},
			{
				id: 'last',
				text: lastPoint ? formatDay(lastPoint.date) : '',
				x: xAt(points.length - 1),
				anchor: 'end'
			}
		];

		return {
			areaPath,
			linePath,
			ticks,
			labels,
			gridLeft: padLeft,
			gridRight: width - padRight,
			minPoint: { x: xAt(minIndex), y: yAt(home.minDay.avg) },
			maxPoint: { x: xAt(maxIndex), y: yAt(home.maxDay.avg) },
			meanText: formatPrice(home.mean30),
			minText: `${formatDay(home.minDay.date)} ${formatPrice(home.minDay.avg)}`,
			maxText: `${formatDay(home.maxDay.date)} ${formatPrice(home.maxDay.avg)}`,
			summaryText: `Daily electricity prices, last 30 days ending ${formatDay(home.lastDate)}. Mean ${formatPrice(home.mean30)}, cheapest ${formatDay(home.minDay.date)} at ${formatPrice(home.minDay.avg)}, priciest ${formatDay(home.maxDay.date)} at ${formatPrice(home.maxDay.avg)}.`
		};
	});
</script>

<div class="home-page">
	<section class="home-hero row justify-content-center align-items-center pb-5 pb-md-0" aria-labelledby="home-title">
		<div
			class="col-12 col-lg-5 portrait-col"
			{@attach fromAction(scrollAnimation, () => ({ animation: 'ink-up', duration: 900 }))}
		>
			<figure
				class="portrait-plate"
				{@attach fromAction(tooltip, () => ({
					content: 'Hover to see it in color',
					placement: 'top',
					theme: primaryTooltipTheme
				}))}
			>
				<img
					src={favicon}
					alt="Illustrated portrait of GCA"
					width="460"
					height="460"
					fetchpriority="high"
					decoding="async"
				/>
				<span class="portrait-plate__wash" aria-hidden="true"></span>
			</figure>
		</div>
		<div class="col-12 col-lg-7 text-center text-lg-start ps-lg-5">
			<h1 class="home-hero__title" id="home-title">
				<span class="kinetic-line"><span class="kinetic-word" style="--i: 0;">Hi! I'm</span></span>
				<span class="kinetic-line"
					><span
						class="kinetic-word animate-text"
						style="--i: 1;"
						{@attach fromAction(tooltip, () => ({
							content: 'Gabriele Caretti, also known as AnonymousGCA',
							placement: 'top',
							theme: primaryTooltipTheme
						}))}>GABRYCA</span
					></span
				>
			</h1>
			<p
				class="home-hero__lead"
				{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 700, delay: 250 }))}
			>
				BSc graduate in Computer Science with experience on web and mobile development, Full-Stack.
			</p>
			<div
				class="home-hero__actions"
				aria-label="Homepage actions"
				{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 700, delay: 380 }))}
			>
				<a class="home-hero__action home-hero__action--primary" href={resolve('/projects')}>Explore my projects</a>

				<a class="home-hero__action" href={resolve('/contacts')}>Get in touch</a>
			</div>
		</div>
	</section>

	<RuleBand />

	<section
		class="home-section home-band"
		aria-labelledby="skills-title"
		{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 400 }))}
	>
		<div class="section-head container">
			<h2 class="section-head__title" id="skills-title">I am:</h2>
			<span class="section-head__rule" aria-hidden="true"></span>
		</div>

		<div class="container">
			<div class="row justify-content-around gy-4 px-2 px-md-0">
				<Skill
					title="A Graduate in Computer Science"
					icon="fas fa-graduation-cap"
					tip="BSc Computer Science, University of Insubria"
				/>
				<Skill title="A Mobile Developer" icon="fas fa-code" tip="Kotlin Multiplatform, Compose, Firebase" />
				<Skill
					title="A Full-Stack Developer"
					icon="fas fa-layer-group"
					tip="Frontend, Backend and everything around them"
				/>
				<Skill
					title="A SvelteKit Enthusiast"
					icon="fas fa-bolt"
					tip="This site runs on Svelte 5, SvelteKit 3 and Bun"
				/>
			</div>
		</div>
	</section>

	<section class="home-section home-band" aria-labelledby="contact-title">
		<div class="section-head container">
			<h2 class="section-head__title" id="contact-title">Contact me:</h2>
			<span class="section-head__rule" aria-hidden="true"></span>
		</div>
		<div class="container">
			<div
				class="row justify-content-center text-center mt-4"
				{@attach fromAction(scrollAnimation, () => ({ animation: 'zoom-in', duration: 350 }))}
			>
				<CircularLink link="https://discord.gg/RSp2CSuMny" icon="fab fa-discord" title="Open Discord" />

				<CircularLink
					link="https://www.linkedin.com/in/gabriele-caretti-046408270/"
					icon="fab fa-linkedin"
					title="Open Linkedin"
				/>
				<CircularLink link="mailto:anonymousgca@anonymousgca.eu" icon="fas fa-envelope" title="Send Email" />
			</div>
		</div>
	</section>

	<section class="home-section home-band" aria-labelledby="social-title">
		<div class="section-head container">
			<h2 class="section-head__title" id="social-title">Socials and Development:</h2>
			<span class="section-head__rule" aria-hidden="true"></span>
		</div>
		<div class="container">
			<div
				class="row justify-content-center text-center mt-4"
				{@attach fromAction(scrollAnimation, () => ({ animation: 'zoom-in', duration: 350 }))}
			>
				<CircularLink link="https://github.com/GABRYCA" icon="fab fa-github" title="Open Github" />

				<CircularLink
					link="https://www.youtube.com/channel/UCJgmoEFd6b9oOj2OvafuezQ"
					icon="fab fa-youtube"
					title="Open Youtube"
				/>
				<CircularLink link="https://ud.me/anonymousgca.crypto" icon="fas fa-globe" title="Open UD - Crypto - Web3" />
				<CircularLink link="https://www.reddit.com/u/AnonymousGCA" icon="fab fa-reddit" title="Open Reddit" />
			</div>
		</div>
	</section>

	<section
		class="home-section home-work"
		aria-labelledby="work-title"
		{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 450 }))}
	>
		<div class="section-head container">
			<h2 class="section-head__title" id="work-title">Selected work:</h2>
			<span class="section-head__rule" aria-hidden="true"></span>
		</div>
		<div class="container">
			<ol class="work-list">
				<li>
					<a class="work-row" href="https://mzeyfilms.com" target="_blank" rel="noopener noreferrer">
						<span class="work-row__num">01</span>
						<span class="work-row__title">MZEYFILMS</span>
						<span class="work-row__meta">
							<span>Live website</span>
							<span class="work-row__meta-stack">SvelteKit and PocketBase</span>
						</span>
						<span
							class="work-row__badge"
							{@attach fromAction(tooltip, () => ({
								content: 'Visit the live site',
								placement: 'top',
								theme: primaryTooltipTheme
							}))}>live</span
						>
						<i class="fas fa-arrow-up-right-from-square work-row__arrow" aria-hidden="true"></i>
					</a>
				</li>
				<li>
					<a
						class="work-row"
						href="https://www.npmjs.com/package/svelte-tooltip-gca"
						target="_blank"
						rel="noopener noreferrer"
					>
						<span class="work-row__num">02</span>
						<span class="work-row__title">svelte-tooltip-gca</span>
						<span class="work-row__meta">
							<span>npm package</span>
							<span class="work-row__meta-stack">Svelte 5 action</span>
						</span>
						<span
							class="work-row__badge"
							{@attach fromAction(tooltip, () => ({
								content: 'Published on npm',
								placement: 'top',
								theme: primaryTooltipTheme
							}))}>npm</span
						>
						<i class="fas fa-arrow-up-right-from-square work-row__arrow" aria-hidden="true"></i>
					</a>
				</li>
				<li>
					<a class="work-row" href="https://github.com/GABRYCA/MelanomaTNM" target="_blank" rel="noopener noreferrer">
						<span class="work-row__num">03</span>
						<span class="work-row__title">MelanomaTNM</span>
						<span class="work-row__meta">
							<span>Mobile app</span>
							<span class="work-row__meta-stack">Kotlin Multiplatform and Firebase</span>
						</span>
						<span
							class="work-row__badge"
							{@attach fromAction(tooltip, () => ({
								content: 'Exam grade: 30/30',
								placement: 'top',
								theme: primaryTooltipTheme
							}))}>30/30</span
						>
						<i class="fas fa-arrow-up-right-from-square work-row__arrow" aria-hidden="true"></i>
					</a>
				</li>
				<li>
					<a
						class="work-row"
						href="https://github.com/GABRYCA/ArtigianatoOnline"
						target="_blank"
						rel="noopener noreferrer"
					>
						<span class="work-row__num">04</span>
						<span class="work-row__title">ArtigianatoOnline</span>
						<span class="work-row__meta">
							<span>Full-stack marketplace</span>
							<span class="work-row__meta-stack">Node, Express, PostgreSQL, Docker</span>
						</span>
						<span
							class="work-row__badge"
							{@attach fromAction(tooltip, () => ({
								content: 'Exam grade: 30 e lode',
								placement: 'top',
								theme: primaryTooltipTheme
							}))}>30 e lode</span
						>
						<i class="fas fa-arrow-up-right-from-square work-row__arrow" aria-hidden="true"></i>
					</a>
				</li>
				<li>
					<a class="work-row" href="https://github.com/GABRYCA/baan-c-vscode" target="_blank" rel="noopener noreferrer">
						<span class="work-row__num">05</span>
						<span class="work-row__title">baan-c-vscode</span>
						<span class="work-row__meta">
							<span>VS Code extension</span>
							<span class="work-row__meta-stack">1,100+ API completions</span>
						</span>
						<span
							class="work-row__badge"
							{@attach fromAction(tooltip, () => ({
								content: 'Visual Studio Code extension',
								placement: 'top',
								theme: primaryTooltipTheme
							}))}>extension</span
						>
						<i class="fas fa-arrow-up-right-from-square work-row__arrow" aria-hidden="true"></i>
					</a>
				</li>
			</ol>
			<div class="work-more">
				<a class="work-more__link" href={resolve('/projects')}>
					All projects
					<i class="fas fa-arrow-right" aria-hidden="true"></i>
				</a>
				<a
					class="work-more__link"
					href="https://github.com/GABRYCA?tab=repositories"
					target="_blank"
					rel="noopener noreferrer"
				>
					More on GitHub
					<i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i>
				</a>
			</div>
		</div>
	</section>

	<section
		class="home-section home-band"
		aria-labelledby="proof-title"
		{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 450 }))}
	>
		<div class="section-head container">
			<h2 class="section-head__title" id="proof-title">Proof:</h2>
			<span class="section-head__rule" aria-hidden="true"></span>
		</div>
		<div class="container">
			<div class="row gy-4 align-items-start">
				<div class="col-12 col-lg-6">
					<div class="proof-code">
						<div class="proof-code__head">
							<span class="proof-code__file">svelte-tooltip-gca, in use on this site</span>
							<span
								class="proof-code__badge"
								{@attach fromAction(tooltip, () => ({
									content: 'MIT licensed, published on npm',
									placement: 'top',
									theme: primaryTooltipTheme
								}))}>npm</span
							>
						</div>
						<pre class="proof-code__body"><code
								>{#each codeLines as line, index (index)}<span class={['code-line', { 'code-line--import': index < 3 }]}
									>{line === '' ? '\u00A0' : line}</span
								>{/each}</code
							></pre>
					</div>
					<p class="proof-code__caption">
						Shipped on npm and used on this page, tooltips included.
						<a
							class="proof-code__link"
							href="https://www.npmjs.com/package/svelte-tooltip-gca"
							target="_blank"
							rel="noopener noreferrer"
						>
							View it on npm
							<i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i>
						</a>
					</p>
				</div>
				<div class="col-12 col-lg-6">
					<ol class="proof-stats">
						<li>
							<a
								class="proof-stat"
								href="https://github.com/PrisonTeam/Prison"
								target="_blank"
								rel="noopener noreferrer"
							>
								<span
									class="proof-stat__num"
									{@attach fromAction(tooltip, () => ({
										content: '557 contributions counted on GitHub, Dec 2026',
										placement: 'top',
										theme: primaryTooltipTheme
									}))}>500+</span
								>
								<span class="proof-stat__body">
									<span class="proof-stat__title">Contributions to PrisonTeam/Prison</span>
									<span class="proof-stat__sub">Second top contributor on the project</span>
								</span>
								<i class="fas fa-arrow-up-right-from-square proof-stat__arrow" aria-hidden="true"></i>
							</a>
						</li>
						<li>
							<a
								class="proof-stat"
								href="https://www.npmjs.com/package/svelte-tooltip-gca"
								target="_blank"
								rel="noopener noreferrer"
							>
								<span class="proof-stat__num">2</span>
								<span class="proof-stat__body">
									<span class="proof-stat__title">npm packages published</span>
									<span class="proof-stat__sub">svelte-tooltip-gca and svelte-elevenlabs, MIT licensed</span>
								</span>
								<i class="fas fa-arrow-up-right-from-square proof-stat__arrow" aria-hidden="true"></i>
							</a>
						</li>
						<li>
							<a class="proof-stat" href={resolve('/projects')}>
								<span class="proof-stat__num">3</span>
								<span class="proof-stat__body">
									<span class="proof-stat__title">Exam projects at 30 or above</span>
									<span class="proof-stat__sub">Several 30/30 with lode, University of Insubria</span>
								</span>
								<i class="fas fa-arrow-right proof-stat__arrow" aria-hidden="true"></i>
							</a>
						</li>
					</ol>
				</div>
			</div>
		</div>
	</section>

	<RuleBand />

	<section
		class="home-section home-utilities"
		aria-labelledby="utilities-title"
		{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 450 }))}
	>
		<div class="section-head container">
			<h2 class="section-head__title" id="utilities-title">Utilities:</h2>
			<span class="section-head__rule" aria-hidden="true"></span>
		</div>
		<div class="container">
			<div class="row gy-4">
				<div class="col-12 col-lg-8">
					<div class="energy-plate">
						<div class="energy-head">
							<span class="energy-head__title">
								<i class="fas fa-bolt energy-head__icon" aria-hidden="true"></i>
								Energia
							</span>
							<span class="energy-head__meta">IT North, EUR/MWh, last 30 days</span>
						</div>
						{#if data.energyHome && chartGeometry}
							<svg class="energy-chart" viewBox="0 0 720 260" aria-hidden="true" focusable="false">
								{#each chartGeometry.ticks as tick (tick.id)}
									<line
										class="energy-chart__grid"
										x1={chartGeometry.gridLeft}
										x2={chartGeometry.gridRight}
										y1={tick.y}
										y2={tick.y}
									/>
									<text class="energy-chart__tick-label" x="56" y={tick.y + 4} text-anchor="end">
										{tick.value}
									</text>
								{/each}
								<path class="energy-chart__area" d={chartGeometry.areaPath} />
								<path class="energy-chart__line" d={chartGeometry.linePath} />
								<circle
									class="energy-chart__dot--min"
									cx={chartGeometry.minPoint.x}
									cy={chartGeometry.minPoint.y}
									r="5"
								/>
								<circle
									class="energy-chart__dot--max"
									cx={chartGeometry.maxPoint.x}
									cy={chartGeometry.maxPoint.y}
									r="5"
								/>
								{#each chartGeometry.labels as label (label.id)}
									<text class="energy-chart__date-label" x={label.x} y="246" text-anchor={label.anchor}>
										{label.text}
									</text>
								{/each}
							</svg>
							<p class="visually-hidden">{chartGeometry.summaryText}</p>
							<div class="energy-foot">
								<p class="energy-foot__facts">
									<span>Mean {chartGeometry.meanText}</span>
									<span>Cheapest {chartGeometry.minText}</span>
									<span>Priciest {chartGeometry.maxText}</span>
								</p>
								<a class="energy-foot__link" href={resolve('/utility/energy')}>
									Open the live chart
									<i class="fas fa-arrow-right" aria-hidden="true"></i>
								</a>
							</div>
						{:else}
							<div class="energy-fallback">
								<p class="energy-fallback__text">
									{data.energyHome?.totalDays ?? 400} days of baked price history
								</p>
								<a class="energy-foot__link" href={resolve('/utility/energy')}>
									Open the live chart
									<i class="fas fa-arrow-right" aria-hidden="true"></i>
								</a>
							</div>
						{/if}
					</div>
				</div>
				<div class="col-12 col-lg-4">
					<div class="utility-links">
						<a class="utility-link" href={resolve('/utility/universita')}>
							<i class="fas fa-graduation-cap utility-link__icon" aria-hidden="true"></i>
							<span class="utility-link__body">
								<span class="utility-link__name">Università</span>
								<span class="utility-link__sub">180 CFU, weighted average simulator</span>
							</span>
							<i class="fas fa-arrow-right utility-link__arrow" aria-hidden="true"></i>
						</a>
						<a class="utility-link" href={resolve('/utility/ade')}>
							<i class="fas fa-microchip utility-link__icon" aria-hidden="true"></i>
							<span class="utility-link__body">
								<span class="utility-link__name">ADE</span>
								<span class="utility-link__sub">Bit, memory and cache calculators</span>
							</span>
							<i class="fas fa-arrow-right utility-link__arrow" aria-hidden="true"></i>
						</a>
						<a class="utility-link" href={resolve('/utility/stipendio')}>
							<i class="fas fa-coins utility-link__icon" aria-hidden="true"></i>
							<span class="utility-link__body">
								<span class="utility-link__name">Stipendio</span>
								<span class="utility-link__sub">RAL to net pay calculator</span>
							</span>
							<i class="fas fa-arrow-right utility-link__arrow" aria-hidden="true"></i>
						</a>
						<a class="utility-link" href={resolve('/utility/game')}>
							<i class="fas fa-gamepad utility-link__icon" aria-hidden="true"></i>
							<span class="utility-link__body">
								<span class="utility-link__name">Neon Grove</span>
								<span class="utility-link__sub">Three level pixel RPG in the browser</span>
							</span>
							<i class="fas fa-arrow-right utility-link__arrow" aria-hidden="true"></i>
						</a>
					</div>
				</div>
			</div>
		</div>
	</section>

	<section
		class="home-section home-band"
		aria-labelledby="timeline-title"
		{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 450 }))}
	>
		<div class="section-head container">
			<h2 class="section-head__title" id="timeline-title">Since 2018:</h2>
			<span class="section-head__rule" aria-hidden="true"></span>
		</div>
		<div class="container">
			<ol class="timeline">
				<li class="timeline__item">
					<span class="timeline__tick" aria-hidden="true"></span>
					<span class="timeline__year">2018</span>
					<span class="timeline__label">GitHub opens as GABRYCA</span>
				</li>
				<li class="timeline__item">
					<span class="timeline__tick" aria-hidden="true"></span>
					<span class="timeline__year">2023</span>
					<span class="timeline__label">Diploma in Computer Science and Telecommunications</span>
				</li>
				<li class="timeline__item">
					<span class="timeline__tick" aria-hidden="true"></span>
					<span class="timeline__year">2026</span>
					<span class="timeline__label">BSc Computer Science, University of Insubria</span>
				</li>
				<li class="timeline__item">
					<span class="timeline__tick" aria-hidden="true"></span>
					<span class="timeline__year">2026</span>
					<span class="timeline__label">Two npm packages published for Svelte 5</span>
				</li>
				<li class="timeline__item">
					<span class="timeline__tick timeline__tick--gold" aria-hidden="true"></span>
					<span class="timeline__year">Now</span>
					<span class="timeline__label">Open to work</span>
				</li>
			</ol>
		</div>
	</section>

	<RuleBand />

	<section
		class="home-section home-closing"
		aria-labelledby="cta-title"
		{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 500 }))}
	>
		<div class="container">
			<div class="closing-plane">
				<h2 class="closing-plane__title" id="cta-title">Open to work</h2>
				<p class="closing-plane__sub">Full-Stack web and mobile developer, based in Italy</p>
				<div class="closing-plane__actions">
					<a class="closing-action closing-action--solid" href={resolve('/contacts')}> Get in touch </a>
					<a class="closing-action closing-action--ghost" href="mailto:anonymousgca@anonymousgca.eu">
						anonymousgca@anonymousgca.eu
					</a>
				</div>
			</div>
		</div>
	</section>
</div>

<style>
	.portrait-col {
		display: flex;
		justify-content: center;
	}

	.portrait-plate {
		position: relative;
		width: min(21rem, 72vw);
		margin: 0;
		isolation: isolate;
	}

	.portrait-plate img {
		display: block;
		width: 100%;
		height: auto;
		border: 1px solid var(--line);
		filter: grayscale(1) contrast(1.08);
		transition: filter 0.5s ease;
	}

	.portrait-plate__wash {
		position: absolute;
		inset: 1px;
		background: var(--azure);
		mix-blend-mode: color;
		opacity: 0.88;
		pointer-events: none;
		transition: opacity 0.5s ease;
	}

	.portrait-plate::before {
		content: '';
		position: absolute;
		inset: 0.85rem -0.85rem -0.85rem 0.85rem;
		border: 1px solid var(--azure-line);
		z-index: -1;
		transition:
			transform 0.45s var(--ease-out-expo),
			border-color 0.45s ease;
	}

	.portrait-plate::after {
		content: '';
		position: absolute;
		left: -0.4rem;
		top: -0.4rem;
		width: 0.85rem;
		height: 0.85rem;
		background: var(--gold);
	}

	.portrait-plate:hover img {
		filter: grayscale(0) contrast(1);
	}

	.portrait-plate:hover .portrait-plate__wash {
		opacity: 0;
	}

	.portrait-plate:hover::before {
		transform: translate(0.35rem, 0.35rem);
		border-color: var(--gold-line);
	}

	.kinetic-line {
		display: block;
		overflow: hidden;
	}

	.kinetic-word {
		display: inline-block;
		transform: translateY(110%);
		animation: kinetic-in 0.85s var(--ease-out-expo) both;
		animation-delay: calc(var(--i) * 110ms + 80ms);
	}

	@keyframes kinetic-in {
		to {
			transform: translateY(0);
		}
	}

	.section-head {
		display: flex;
		align-items: center;
		gap: 1.25rem;
		margin-bottom: 2rem;
		min-width: 0;
	}

	.section-head__title {
		margin: 0;
		min-width: 0;
		max-width: 100%;
		font-size: clamp(1.6rem, 3.4vw, 2.5rem);
		font-weight: 800;
		font-variation-settings: 'wdth' 115;
		text-transform: uppercase;
		letter-spacing: -0.025em;
		color: var(--ink);
		white-space: nowrap;
	}

	.section-head__rule {
		flex: 1;
		height: 1px;
		background: var(--line);
	}

	.home-page {
		overflow-x: hidden;
		overflow-x: clip;
	}

	.home-band {
		padding-block: clamp(2rem, 5vw, 4rem);
		background: var(--surface);
		border-block: 1px solid var(--line);
		overflow-x: hidden;
		overflow-x: clip;
	}

	.home-band + .home-band {
		border-top: 0;
	}

	.home-work,
	.home-utilities {
		padding-block: clamp(2rem, 5vw, 4rem);
	}

	.work-list {
		margin: 0;
		padding: 0;
		list-style: none;
		border-bottom: 1px solid var(--line);
	}

	.work-row {
		display: grid;
		grid-template-columns: 3.25rem minmax(0, 1fr) minmax(10rem, 14rem) auto 1.75rem;
		align-items: center;
		column-gap: clamp(0.75rem, 2vw, 1.5rem);
		min-width: 0;
		padding-block: clamp(1.1rem, 2.5vw, 1.75rem);
		padding-inline: clamp(0.5rem, 1.5vw, 1rem);
		border-top: 1px solid var(--line);
		color: var(--ink);
		text-decoration: none;
		transition:
			background-color 0.25s ease,
			color 0.2s ease;
	}

	.work-row:hover,
	.work-row:focus-visible {
		background-color: var(--azure-soft);
	}

	.work-row:focus-visible {
		outline: 2px solid var(--azure);
		outline-offset: -2px;
	}

	.work-row__num {
		font-family: var(--font-mono);
		font-size: 0.95rem;
		font-variant-numeric: tabular-nums;
		color: var(--ink-faint);
		transition: color 0.2s ease;
	}

	.work-row__title {
		min-width: 0;
		overflow-wrap: break-word;
		font-family: var(--font-display);
		font-size: clamp(1.4rem, 2.9vw, 2.4rem);
		font-weight: 800;
		font-variation-settings: 'wdth' 115;
		line-height: 1.02;
		letter-spacing: -0.02em;
		text-transform: uppercase;
		color: var(--ink);
		transition:
			transform 0.3s var(--ease-out-expo),
			color 0.2s ease;
	}

	.work-row__meta {
		min-width: 0;
		text-align: right;
		font-family: var(--font-mono);
		font-size: 0.82rem;
		line-height: 1.55;
		font-variant-numeric: tabular-nums;
		color: var(--ink-soft);
	}

	.work-row__meta > span {
		display: block;
		overflow-wrap: break-word;
	}

	.work-row__meta-stack {
		color: var(--ink-faint);
	}

	.work-row__badge {
		padding: 0.2rem 0.55rem;
		border: 1px solid var(--gold-line);
		border-radius: var(--radius-card);
		font-family: var(--font-mono);
		font-size: 0.72rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--gold);
		white-space: nowrap;
	}

	.work-row__arrow {
		justify-self: end;
		color: var(--ink-soft);
		transition: color 0.2s ease;
	}

	.work-row:hover .work-row__title,
	.work-row:focus-visible .work-row__title {
		transform: translateX(6px);
	}

	.work-row:hover .work-row__num,
	.work-row:focus-visible .work-row__num,
	.work-row:hover .work-row__arrow,
	.work-row:focus-visible .work-row__arrow {
		color: var(--gold);
	}

	.work-more {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 2rem;
		margin-top: 1.25rem;
	}

	.work-more__link {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.5rem;
		border-bottom: 1px solid var(--line-strong);
		font-family: var(--font-mono);
		font-size: 0.9rem;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
		text-decoration: none;
		transition:
			color 0.2s ease,
			border-color 0.2s ease;
	}

	.work-more__link:hover,
	.work-more__link:focus-visible {
		border-color: var(--gold);
		color: var(--gold);
	}

	.work-more__link:focus-visible {
		outline: 2px solid var(--azure);
		outline-offset: 3px;
	}

	.work-more__link i {
		font-size: 0.75rem;
	}

	.proof-code {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: var(--radius-card);
		background: var(--bg);
		overflow: hidden;
		transition: border-color 0.25s ease;
	}

	.proof-code:hover,
	.proof-code:focus-within {
		border-color: var(--azure-line);
	}

	.proof-code__head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.6rem 0.9rem;
		border-bottom: 1px solid var(--line);
		background: var(--surface-2);
	}

	.proof-code__file {
		min-width: 0;
		overflow-wrap: break-word;
		font-family: var(--font-mono);
		font-size: 0.8rem;
		line-height: 1.5;
		font-variant-numeric: tabular-nums;
		color: var(--ink-soft);
	}

	.proof-code__badge {
		flex: none;
		padding: 0.2rem 0.55rem;
		border: 1px solid var(--gold-line);
		border-radius: var(--radius-card);
		font-family: var(--font-mono);
		font-size: 0.72rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--gold);
		white-space: nowrap;
	}

	.proof-code__body {
		margin: 0;
		padding: 1.1rem;
		overflow-x: auto;
		font-family: var(--font-mono);
		font-size: 0.82rem;
		line-height: 1.7;
		font-variant-numeric: tabular-nums;
		color: var(--ink-soft);
	}

	.code-line {
		display: block;
		white-space: pre;
	}

	.code-line--import {
		color: var(--azure-bright);
	}

	.proof-code__caption {
		margin: 0.9rem 0 0;
		overflow-wrap: break-word;
		font-family: var(--font-mono);
		font-size: 0.8rem;
		line-height: 1.6;
		font-variant-numeric: tabular-nums;
		color: var(--ink-faint);
	}

	.proof-code__link {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		margin-left: 0.35rem;
		color: var(--azure);
		text-decoration: none;
		transition: color 0.2s ease;
	}

	.proof-code__link i {
		font-size: 0.72rem;
	}

	.proof-code__link:hover,
	.proof-code__link:focus-visible {
		color: var(--gold);
	}

	.proof-code__link:focus-visible {
		outline: 2px solid var(--azure);
		outline-offset: 3px;
	}

	.proof-stats {
		margin: 0;
		padding: 0;
		list-style: none;
		border-bottom: 1px solid var(--line);
	}

	.proof-stat {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 1rem;
		min-width: 0;
		padding-block: 1.1rem;
		padding-inline: 0.75rem;
		border-top: 1px solid var(--line);
		color: var(--ink);
		text-decoration: none;
		transition: background-color 0.25s ease;
	}

	.proof-stat__num {
		font-family: var(--font-display);
		font-size: clamp(2.3rem, 5vw, 3.6rem);
		font-weight: 800;
		font-variation-settings: 'wdth' 115;
		letter-spacing: -0.02em;
		line-height: 1;
		color: var(--ink);
		transition: color 0.2s ease;
	}

	.proof-stat__body {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		min-width: 0;
	}

	.proof-stat__title {
		min-width: 0;
		overflow-wrap: break-word;
		font-family: var(--font-display);
		font-size: 1.05rem;
		font-weight: 700;
		line-height: 1.25;
		text-transform: uppercase;
		color: var(--ink);
	}

	.proof-stat__sub {
		min-width: 0;
		overflow-wrap: break-word;
		font-family: var(--font-mono);
		font-size: 0.78rem;
		line-height: 1.55;
		font-variant-numeric: tabular-nums;
		color: var(--ink-faint);
	}

	.proof-stat__arrow {
		color: var(--ink-soft);
		transition:
			transform 0.3s var(--ease-out-expo),
			color 0.2s ease;
	}

	.proof-stat:hover,
	.proof-stat:focus-visible {
		background-color: var(--azure-soft);
	}

	.proof-stat:hover .proof-stat__num,
	.proof-stat:focus-visible .proof-stat__num {
		color: var(--azure);
	}

	.proof-stat:hover .proof-stat__arrow,
	.proof-stat:focus-visible .proof-stat__arrow {
		transform: translateX(4px);
		color: var(--gold);
	}

	.proof-stat:focus-visible {
		outline: 2px solid var(--azure);
		outline-offset: -2px;
	}

	.energy-plate {
		height: 100%;
		min-width: 0;
		padding: clamp(1rem, 2.5vw, 1.5rem);
		border: 1px solid var(--azure-line);
		border-radius: var(--radius-card);
		background: var(--surface);
	}

	.energy-head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		margin-bottom: 1rem;
		min-width: 0;
	}

	.energy-head__title {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		min-width: 0;
		font-family: var(--font-display);
		font-size: 1.4rem;
		font-weight: 800;
		letter-spacing: -0.01em;
		line-height: 1.15;
		text-transform: uppercase;
		color: var(--ink);
		overflow-wrap: break-word;
	}

	.energy-head__icon {
		flex: none;
		font-size: 1.05rem;
		color: var(--azure);
	}

	.energy-head__meta {
		min-width: 0;
		text-align: right;
		overflow-wrap: break-word;
		font-family: var(--font-mono);
		font-size: 0.78rem;
		line-height: 1.5;
		font-variant-numeric: tabular-nums;
		color: var(--ink-faint);
	}

	.energy-chart {
		display: block;
		width: 100%;
		height: auto;
		min-width: 0;
	}

	.energy-chart__grid {
		stroke: var(--line);
		stroke-width: 1;
	}

	.energy-chart__area {
		fill: var(--azure-soft);
		stroke: none;
	}

	.energy-chart__line {
		fill: none;
		stroke: var(--azure);
		stroke-width: 2.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.energy-chart__tick-label,
	.energy-chart__date-label {
		fill: var(--ink-faint);
		font-family: var(--font-mono);
		font-size: 11px;
	}

	.energy-chart__dot--min,
	.energy-chart__dot--max {
		stroke: var(--bg);
		stroke-width: 1.5;
	}

	.energy-chart__dot--min {
		fill: var(--azure-bright);
	}

	.energy-chart__dot--max {
		fill: var(--gold);
	}

	.energy-foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.65rem 1.5rem;
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid var(--line);
		font-family: var(--font-mono);
		font-size: 0.8rem;
		line-height: 1.6;
		font-variant-numeric: tabular-nums;
		color: var(--ink-soft);
	}

	.energy-foot__facts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1.25rem;
		margin: 0;
		min-width: 0;
	}

	.energy-foot__facts span {
		overflow-wrap: break-word;
	}

	.energy-foot__link {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		margin-left: auto;
		min-height: 2.5rem;
		font-family: var(--font-mono);
		font-size: 0.82rem;
		font-variant-numeric: tabular-nums;
		color: var(--azure-bright);
		text-decoration: none;
		transition: color 0.2s ease;
	}

	.energy-foot__link i {
		font-size: 0.72rem;
		transition: transform 0.3s var(--ease-out-expo);
	}

	.energy-foot__link:hover,
	.energy-foot__link:focus-visible {
		color: var(--gold);
	}

	.energy-foot__link:hover i,
	.energy-foot__link:focus-visible i {
		transform: translateX(4px);
	}

	.energy-foot__link:focus-visible {
		outline: 2px solid var(--azure);
		outline-offset: 3px;
	}

	.energy-fallback {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		justify-content: center;
		gap: 1.25rem;
		padding-block: 2rem;
	}

	.energy-fallback .energy-foot__link {
		margin-left: 0;
	}

	.energy-fallback__text {
		margin: 0;
		overflow-wrap: break-word;
		font-family: var(--font-mono);
		font-size: clamp(1.4rem, 3vw, 2rem);
		line-height: 1.35;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
	}

	.utility-links {
		display: flex;
		flex-direction: column;
		height: 100%;
		min-width: 0;
	}

	.utility-link {
		display: flex;
		flex: 1 1 auto;
		align-items: center;
		gap: 1rem;
		min-width: 0;
		padding-block: 1rem;
		padding-inline: 0.75rem;
		border-top: 1px solid var(--line);
		color: var(--ink);
		text-decoration: none;
		transition: background-color 0.25s ease;
	}

	.utility-link:last-child {
		border-bottom: 1px solid var(--line);
	}

	.utility-link__icon {
		flex: none;
		width: 1.5rem;
		text-align: center;
		font-size: 1.15rem;
		color: var(--azure);
	}

	.utility-link__body {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 0.2rem;
		min-width: 0;
	}

	.utility-link__name {
		min-width: 0;
		overflow-wrap: break-word;
		font-family: var(--font-display);
		font-size: 1.3rem;
		font-weight: 800;
		letter-spacing: -0.015em;
		line-height: 1.15;
		text-transform: uppercase;
		color: var(--ink);
		transition: color 0.2s ease;
	}

	.utility-link__sub {
		min-width: 0;
		overflow-wrap: break-word;
		font-family: var(--font-mono);
		font-size: 0.78rem;
		line-height: 1.5;
		font-variant-numeric: tabular-nums;
		color: var(--ink-faint);
	}

	.utility-link__arrow {
		flex: none;
		color: var(--ink-soft);
		transition:
			transform 0.3s var(--ease-out-expo),
			color 0.2s ease;
	}

	.utility-link:hover,
	.utility-link:focus-visible {
		background-color: var(--surface);
	}

	.utility-link:hover .utility-link__name,
	.utility-link:focus-visible .utility-link__name {
		color: var(--azure);
	}

	.utility-link:hover .utility-link__arrow,
	.utility-link:focus-visible .utility-link__arrow {
		transform: translateX(4px);
		color: var(--gold);
	}

	.utility-link:focus-visible {
		outline: 2px solid var(--azure);
		outline-offset: -2px;
	}

	.timeline {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 1.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
		border-top: 1px solid var(--line);
	}

	.timeline__item {
		position: relative;
		min-width: 0;
		padding-top: 1.25rem;
	}

	.timeline__tick {
		position: absolute;
		top: -0.31rem;
		left: 0;
		width: 0.6rem;
		height: 0.6rem;
		background: var(--azure);
	}

	.timeline__tick--gold {
		background: var(--gold);
	}

	.timeline__year {
		display: block;
		min-width: 0;
		overflow-wrap: break-word;
		font-family: var(--font-display);
		font-size: clamp(1.6rem, 3vw, 2.4rem);
		font-weight: 800;
		letter-spacing: -0.02em;
		line-height: 1.05;
		text-transform: uppercase;
		color: var(--ink);
	}

	.timeline__label {
		display: block;
		max-width: 12rem;
		margin-top: 0.5rem;
		min-width: 0;
		overflow-wrap: break-word;
		font-size: 0.95rem;
		line-height: 1.5;
		color: var(--ink-soft);
	}

	@media (max-width: 991.98px) {
		.timeline {
			grid-template-columns: minmax(0, 1fr);
			border-top: 0;
			border-left: 1px solid var(--line);
			padding-left: 1.5rem;
		}

		.timeline__item {
			display: grid;
			grid-template-columns: minmax(4.6rem, auto) minmax(0, 1fr);
			column-gap: 0.9rem;
			align-items: baseline;
			padding-top: 0;
			padding-bottom: 1.5rem;
		}

		.timeline__item:last-child {
			padding-bottom: 0;
		}

		.timeline__tick {
			top: 0.55rem;
			left: -1.8rem;
		}

		.timeline__label {
			max-width: none;
			margin-top: 0;
		}
	}

	@media (max-width: 767.98px) {
		.work-row {
			grid-template-columns: 2.75rem minmax(0, 1fr) auto;
			row-gap: 0.45rem;
			column-gap: 0.75rem;
		}

		.work-row__num {
			grid-column: 1;
			grid-row: 1;
		}

		.work-row__title {
			grid-column: 2;
			grid-row: 1;
			font-size: clamp(1.05rem, 5vw, 1.35rem);
		}

		.work-row__meta {
			grid-column: 2;
			grid-row: 2;
			text-align: left;
		}

		.work-row__badge {
			grid-column: 3;
			grid-row: 2;
			justify-self: end;
		}

		.work-row__arrow {
			grid-column: 3;
			grid-row: 1;
		}
	}

	@media (max-width: 575.98px) {
		.energy-foot__link {
			margin-left: 0;
		}

		.energy-head__meta {
			text-align: left;
		}
	}

	.home-closing {
		padding-bottom: clamp(3rem, 6vw, 5rem);
	}

	.closing-plane {
		padding: clamp(2rem, 6vw, 4rem);
		border-radius: var(--radius-card);
		background: var(--azure);
		color: #000;
		text-align: center;
	}

	.closing-plane__title {
		margin: 0;
		overflow-wrap: break-word;
		font-family: var(--font-display);
		font-size: clamp(2.5rem, 8vw, 5.5rem);
		font-weight: 800;
		font-variation-settings: 'wdth' 118;
		letter-spacing: -0.035em;
		line-height: 0.96;
		text-transform: uppercase;
		color: #000;
	}

	.closing-plane__sub {
		margin: 1rem auto 0;
		overflow-wrap: break-word;
		font-family: var(--font-mono);
		font-size: clamp(0.85rem, 2vw, 1rem);
		line-height: 1.6;
		font-variant-numeric: tabular-nums;
		color: rgba(0, 0, 0, 0.75);
	}

	.closing-plane__actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.75rem;
		margin-top: 1.75rem;
	}

	.closing-action {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 2.9rem;
		max-width: 100%;
		padding: 0.7rem 1.25rem;
		border-radius: var(--radius-card);
		overflow-wrap: anywhere;
		font-size: 0.95rem;
		font-weight: 700;
		line-height: 1.35;
		text-align: center;
		text-decoration: none;
		transition:
			transform 0.25s var(--ease-out-expo),
			background-color 0.2s ease,
			border-color 0.2s ease,
			color 0.2s ease;
	}

	.closing-action--solid {
		border: 1px solid #000;
		background: #000;
		color: var(--ink);
	}

	.closing-action--solid:hover {
		background: var(--gold);
		color: #000;
	}

	.closing-action--ghost {
		border: 1px solid #000;
		background: transparent;
		color: #000;
	}

	.closing-action--ghost:hover {
		border-color: #000;
		background: var(--gold);
		color: #000;
	}

	.closing-action:hover {
		transform: translateY(-2px);
	}

	.closing-action:focus-visible {
		outline: 2px solid #000;
		outline-offset: 3px;
	}

	@media (max-width: 991.98px) {
		.home-hero {
			padding-top: clamp(1.5rem, 6vw, 2.5rem);
		}

		.portrait-plate {
			width: min(17rem, 62vw);
			margin-bottom: 2.5rem;
		}

		.section-head {
			justify-content: center;
		}

		.section-head__title {
			white-space: normal;
			text-align: center;
			text-wrap: balance;
			overflow-wrap: break-word;
		}

		.section-head__rule {
			display: none;
		}
	}

	@media (max-width: 575.98px) {
		.section-head__title {
			font-size: clamp(1.35rem, 7vw, 1.6rem);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.kinetic-word {
			transform: none;
			animation: none;
		}

		.portrait-plate img,
		.portrait-plate__wash,
		.portrait-plate::before,
		.work-row,
		.work-row__title,
		.work-row__num,
		.work-row__arrow,
		.work-more__link,
		.proof-code,
		.proof-code__link,
		.proof-stat,
		.proof-stat__num,
		.proof-stat__arrow,
		.energy-foot__link,
		.energy-foot__link i,
		.utility-link,
		.utility-link__name,
		.utility-link__arrow,
		.closing-action {
			transition: none;
		}

		.work-row:hover .work-row__title,
		.work-row:focus-visible .work-row__title,
		.energy-foot__link:hover i,
		.energy-foot__link:focus-visible i,
		.utility-link:hover .utility-link__arrow,
		.utility-link:focus-visible .utility-link__arrow,
		.proof-stat:hover .proof-stat__arrow,
		.proof-stat:focus-visible .proof-stat__arrow,
		.closing-action:hover {
			transform: none;
		}
	}
</style>
