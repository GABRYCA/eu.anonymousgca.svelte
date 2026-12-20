<script>
	import { onMount } from 'svelte';
	import { fromAction } from 'svelte/attachments';
	import { scrollAnimation } from '#lib/actions/scrollAnimation.js';
	import {
		calculateSalary,
		netCurve,
		formatEuro,
		formatEuroAxis,
		formatPct,
		gapVsMedia,
		LOMBARDIA_SLICES,
		REGIONALE_BASE_RATE,
		COMUNALE_BASE_RATE
	} from '#lib/salary/ral.js';
	import { MEDIA_NAZIONALE_RAL, MEDIA_NAZIONALE_FONTE, SECTOR_PRESETS, MACROAREA_RAL } from '#lib/salary/averages.js';
	import {
		COUNTRIES,
		countryById,
		countryMatches,
		normalizeForSearch,
		calculateByCountry,
		netCurveByCountry
	} from '#lib/salary/countries.js';
	import { tooltip } from 'svelte-tooltip-gca';
	import { primaryTooltipTheme } from '#lib/tooltipThemes.js';

	const nettoInfoText =
		'Stima annuale con unico datore di lavoro e nessun familiare a carico. Le detrazioni vengono concentrate sulle mensilità ordinarie: tredicesima e quattordicesima possono risultare più basse della media qui calcolata.';

	const CHART_MIN_RAL = 10000;
	const CHART_MAX_RAL = 120000;
	const SORTED_COUNTRIES = [...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name, 'it'));

	// State
	let ral = $state(30000);
	/** @type {12 | 13 | 14} */
	let mensilita = $state(13);
	/** @type {2025 | 2026} */
	let year = $state(2026);
	/** @type {'italia' | 'lombardia' | 'custom'} */
	let zona = $state('italia');
	let regCustom = $state(1.23);
	let comCustom = $state(0.8);
	/** @type {'mensile' | 'annuo'} */
	let chartMode = $state('mensile');
	/** @type {number | null} */
	let hoverIndex = $state(null);
	let loaded = $state(false);
	let sectorId = $state('');
	let countryId = $state('IT');
	let compareEnabled = $state(false);
	let compareCountryId = $state('DE');
	let countryQuery = $state('🇮🇹 Italia');
	let compareQuery = $state('🇩🇪 Germania');
	let countryOpen = $state(false);
	let compareOpen = $state(false);
	let countryActive = $state(0);
	let compareActive = $state(0);

	/**
	 * Clamp a percentage input to its legal range, with a safe fallback.
	 * @param {number} value
	 * @param {number} fallback
	 * @param {number} min
	 * @param {number} max
	 * @returns {number}
	 */
	function safePct(value, fallback, min, max) {
		const n = Number(value);
		if (!Number.isFinite(n)) return fallback;
		return Math.min(max, Math.max(min, n));
	}

	/**
	 * Format the gap versus the national average with an explicit sign.
	 * @param {number} pct value in percent units, may be negative
	 * @returns {string}
	 */
	function formatGapPct(pct) {
		if (!Number.isFinite(pct)) return formatPct(null);
		try {
			const sign = pct >= 0 ? '+' : '';
			const text = pct.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
			return `${sign}${text}%`;
		} catch {
			return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
		}
	}

	const calcOptions = $derived.by(() => {
		/** @type {{ mode: 'flat', rate: number } | { mode: 'slices', slices: { limit: number, rate: number }[] }} */
		const zone =
			zona === 'lombardia'
				? { mode: 'slices', slices: LOMBARDIA_SLICES }
				: {
						mode: 'flat',
						rate: zona === 'custom' ? safePct(regCustom, 1.23, 0, 3.33) / 100 : REGIONALE_BASE_RATE
					};
		return {
			year,
			mensilita,
			comunaleRate: zona === 'custom' ? safePct(comCustom, 0.8, 0, 1.2) / 100 : COMUNALE_BASE_RATE,
			zone
		};
	});

	const result = $derived(calculateSalary(Number(ral) || 0, calcOptions));
	const gap = $derived(gapVsMedia(result.ral, MEDIA_NAZIONALE_RAL));
	const isItaly = $derived(countryId === 'IT');
	const activeCountry = $derived(countryById(countryId) ?? COUNTRIES.find((c) => c.id === 'IT'));
	const grossAnnual = $derived(Number(ral) || 0);
	const normalizedPrimary = $derived(calculateByCountry(Number(ral) || 0, countryId, { italianOptions: calcOptions }));
	const normalizedCompare = $derived(
		compareEnabled ? calculateByCountry(Number(ral) || 0, compareCountryId, { italianOptions: calcOptions }) : null
	);
	const compareCountry = $derived(countryById(compareCountryId));
	const heroNet = $derived(isItaly ? result.nettoPerBusta : normalizedPrimary.nettoMedioMensile);
	const estimateTooltipText = $derived(
		isItaly
			? nettoInfoText
			: activeCountry?.note ||
					'Stima semplificata per lavoro dipendente a tempo pieno e annuo, senza familiari a carico né altri redditi.'
	);
	/**
	 * @param {string} query
	 * @param {string} selectedId
	 * @returns {boolean}
	 */
	function isSelectedDisplayQuery(query, selectedId) {
		const selected = countryById(selectedId);
		if (!selected) return false;
		return normalizeForSearch(query) === normalizeForSearch(countryDisplayText(selected));
	}

	const filteredCountries = $derived(
		isSelectedDisplayQuery(countryQuery, countryId)
			? SORTED_COUNTRIES
			: SORTED_COUNTRIES.filter((c) => countryMatches(c, countryQuery))
	);
	const filteredCompareCountries = $derived(
		isSelectedDisplayQuery(compareQuery, compareCountryId)
			? SORTED_COUNTRIES
			: SORTED_COUNTRIES.filter((c) => countryMatches(c, compareQuery))
	);
	const compareSummary = $derived.by(() => {
		const primaryNet = normalizedPrimary.nettoAnno;
		const compareNet = normalizedCompare ? normalizedCompare.nettoAnno : primaryNet;
		const diff = compareNet - primaryNet;
		const abs = Math.abs(diff);
		const winnerIsPrimary = primaryNet >= compareNet;
		const winner = winnerIsPrimary ? activeCountry : (compareCountry ?? activeCountry);
		const loser = winnerIsPrimary ? (compareCountry ?? activeCountry) : activeCountry;
		const loserNet = winnerIsPrimary ? compareNet : primaryNet;
		const pct = loserNet > 0 ? (abs / loserNet) * 100 : 0;
		return { diff, abs, pct, winner, loser };
	});
	const curve = $derived.by(() => {
		if (compareEnabled || !isItaly) {
			return netCurveByCountry(countryId, CHART_MIN_RAL, CHART_MAX_RAL, 1000, { italianOptions: calcOptions }).map(
				(p) => ({
					ral: p.ral,
					nettoAnno: p.nettoAnno,
					nettoPerBusta: p.nettoMedioMensile
				})
			);
		}
		return netCurve(CHART_MIN_RAL, CHART_MAX_RAL, 1000, calcOptions);
	});
	const compareCurveRaw = $derived(
		compareEnabled
			? netCurveByCountry(compareCountryId, CHART_MIN_RAL, CHART_MAX_RAL, 1000, { italianOptions: calcOptions })
			: null
	);

	const zonaNote = $derived(
		zona === 'lombardia'
			? 'Addizionale regionale a scaglioni: 1,23% fino a 15.000 euro, 1,58% fino a 28.000, 1,72% fino a 50.000, 1,73% oltre. Comunale stimata allo 0,8%.'
			: zona === 'custom'
				? 'Aliquote libere entro i limiti legali ordinari (regionale fino al 3,33%, comunale fino allo 1,2%).'
				: 'Stima nazionale: regionale 1,23% e comunale 0,8% sul reddito imponibile. Regioni e comuni applicano aliquote e soglie di esenzione diverse.'
	);

	// Breakdown rows for the detail table, in payslip order.
	const breakdownRows = $derived.by(() => {
		/** @type {{ id: string, label: string, sign: 1 | -1 | 0, value: number, kind: 'row' | 'subtotal' | 'total' | 'muted', note?: string }[]} */
		const rows = [
			{ id: 'ral', label: 'RAL lorda annua', sign: 0, value: result.ral, kind: 'row' },
			{ id: 'contributi', label: 'Contributi INPS (9,19%)', sign: -1, value: result.contributi, kind: 'row' },
			{
				id: 'reddito',
				label: 'Reddito complessivo imponibile',
				sign: 0,
				value: result.redditoComplessivo,
				kind: 'subtotal'
			},
			{ id: 'irpef-lorda', label: 'IRPEF lorda', sign: -1, value: result.irpefLorda, kind: 'row' }
		];
		if (result.detrazioneLavoro > 0)
			rows.push({
				id: 'detrazione',
				label: 'Detrazione lavoro dipendente',
				sign: 1,
				value: result.detrazioneLavoro,
				kind: 'row'
			});
		if (result.ulterioreDetrazione > 0)
			rows.push({
				id: 'ulteriore',
				label: 'Ulteriore detrazione (cuneo 2025/2026)',
				sign: 1,
				value: result.ulterioreDetrazione,
				kind: 'row'
			});
		rows.push(
			{ id: 'irpef-netta', label: 'IRPEF netta', sign: 0, value: result.irpefNetta, kind: 'subtotal' },
			{
				id: 'add-regionale',
				label: 'Addizionale regionale',
				sign: -1,
				value: result.addizionaleRegionale,
				kind: 'row'
			},
			{
				id: 'add-comunale',
				label: 'Addizionale comunale',
				sign: -1,
				value: result.addizionaleComunale,
				kind: 'row'
			}
		);
		if (result.sommaEsentasse > 0)
			rows.push({
				id: 'somma-esentasse',
				label: 'Somma esentasse (cuneo 2025/2026)',
				sign: 1,
				value: result.sommaEsentasse,
				kind: 'row'
			});
		if (result.trattamentoIntegrativo > 0)
			rows.push({
				id: 'trattamento',
				label: 'Trattamento integrativo',
				sign: 1,
				value: result.trattamentoIntegrativo,
				kind: 'row'
			});
		rows.push(
			{ id: 'netto-annuo', label: 'Netto annuo', sign: 0, value: result.nettoAnno, kind: 'total' },
			{
				id: 'tfr',
				label: 'TFR accantonato (stima)',
				sign: 0,
				value: result.tfrAnnuo,
				kind: 'muted',
				note: 'non sottratto dal netto'
			}
		);
		return rows;
	});

	const displayRows = $derived.by(() => {
		if (isItaly) return breakdownRows;
		return normalizedPrimary.rows.map((row) => ({
			id: row.id,
			label: row.label,
			sign: row.sign,
			value: row.value,
			kind: row.kind,
			note: undefined
		}));
	});

	// Sector comparison rows, sorted by average RAL descending.
	const sectorRows = $derived.by(() => {
		const sorted = [...SECTOR_PRESETS].sort((a, b) => b.ralMedia - a.ralMedia);
		return sorted.map((preset) => ({
			...preset,
			nettoPerBusta: calculateSalary(preset.ralMedia, calcOptions).nettoPerBusta
		}));
	});
	const maxSectorRal = $derived(Math.max(1, ...SECTOR_PRESETS.map((p) => p.ralMedia)));
	const closestSectorId = $derived.by(() => {
		let bestId = '';
		let bestDiff = Infinity;
		for (const preset of SECTOR_PRESETS) {
			const diff = Math.abs(preset.ralMedia - result.ral);
			if (diff < bestDiff) {
				bestDiff = diff;
				bestId = preset.id;
			}
		}
		return bestId;
	});

	// Chart geometry: fixed RAL domain, value domain from the displayed series.
	const chart = $derived.by(() => {
		const W = 720;
		const H = 260;
		const padL = 52;
		const padR = 14;
		const padT = 14;
		const padB = 30;
		const modeValue = (/** @type {{ nettoAnno: number, nettoPerBusta: number }} */ p) =>
			chartMode === 'mensile' ? p.nettoPerBusta : p.nettoAnno;
		const compareValue = (/** @type {{ nettoAnno: number, nettoMedioMensile: number }} */ p) =>
			chartMode === 'mensile' ? p.nettoMedioMensile : p.nettoAnno;
		const vals = curve.map((p) => modeValue(p));
		if (compareEnabled && compareCurveRaw) vals.push(...compareCurveRaw.map((p) => compareValue(p)));
		let lo = Math.min(...vals);
		let hi = Math.max(...vals);
		if (hi - lo < 1e-9) {
			lo -= 1;
			hi += 1;
		}
		const spanPad = (hi - lo) * 0.12;
		lo -= spanPad;
		hi += spanPad;
		const innerW = W - padL - padR;
		const innerH = H - padT - padB;
		const x = (/** @type {number} */ ralValue) =>
			padL + ((ralValue - CHART_MIN_RAL) / (CHART_MAX_RAL - CHART_MIN_RAL)) * innerW;
		const y = (/** @type {number} */ v) => padT + (1 - (v - lo) / (hi - lo)) * innerH;
		const pts = curve.map((p, i) => ({ i, ral: p.ral, v: modeValue(p), x: x(p.ral), y: y(modeValue(p)) }));
		const comparePts =
			compareEnabled && compareCurveRaw
				? compareCurveRaw.map((p, i) => ({ i, ral: p.ral, v: compareValue(p), x: x(p.ral), y: y(compareValue(p)) }))
				: [];
		const line = pts.map((p, k) => `${k === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
		const compareLine = comparePts.map((p, k) => `${k === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
		const first = pts[0];
		const last = pts[pts.length - 1];
		const area =
			line && first && last
				? `${line} L${last.x.toFixed(1)},${(padT + innerH).toFixed(1)} L${first.x.toFixed(1)},${(padT + innerH).toFixed(1)} Z`
				: '';
		const ticks = [0, 1, 2, 3].map((k) => {
			const v = lo + ((hi - lo) * k) / 3;
			return { v, y: y(v) };
		});
		const xLabels = [10000, 40000, 70000, 100000, 120000].map((ralValue) => ({ ral: ralValue, x: x(ralValue) }));
		const mediaResult = calculateSalary(MEDIA_NAZIONALE_RAL, calcOptions);
		const mediaValue = modeValue(mediaResult);
		const currentValue = chartMode === 'mensile' ? result.nettoPerBusta : result.nettoAnno;
		const showCurrent = result.ral >= CHART_MIN_RAL && result.ral <= CHART_MAX_RAL;
		let currentY = y(currentValue);
		if (compareEnabled || !isItaly) {
			let nearest = pts[0];
			let bestDiff = Infinity;
			for (const pt of pts) {
				const diff = Math.abs(pt.ral - result.ral);
				if (diff < bestDiff) {
					bestDiff = diff;
					nearest = pt;
				}
			}
			if (nearest) currentY = nearest.y;
		}
		return {
			W,
			H,
			padL,
			padR,
			padT,
			padB,
			innerW,
			innerH,
			pts,
			comparePts,
			line,
			compareLine,
			area,
			ticks,
			lo,
			hi,
			xLabels,
			mediaX: x(MEDIA_NAZIONALE_RAL),
			mediaY: y(mediaValue),
			currentX: x(Math.min(CHART_MAX_RAL, Math.max(CHART_MIN_RAL, result.ral))),
			currentY,
			showCurrent
		};
	});

	const hovered = $derived(hoverIndex !== null ? (chart.pts[hoverIndex] ?? null) : null);
	const hoveredCompare = $derived(
		compareEnabled && hoverIndex !== null ? (chart.comparePts[hoverIndex] ?? null) : null
	);
	/** Curve point closest to the current RAL, used when nothing is hovered. */
	const currentIndex = $derived.by(() => {
		let best = 0;
		let bestDiff = Infinity;
		chart.pts.forEach((p, i) => {
			const diff = Math.abs(p.ral - result.ral);
			if (diff < bestDiff) {
				bestDiff = diff;
				best = i;
			}
		});
		return best;
	});
	const sliderIndex = $derived(hoverIndex ?? currentIndex);
	const sliderPoint = $derived(chart.pts[sliderIndex] ?? chart.pts[currentIndex] ?? null);
	const sliderText = $derived(
		sliderPoint
			? `RAL ${formatEuroAxis(sliderPoint.ral)} €, netto ${formatEuro(sliderPoint.v)} ${chartMode === 'mensile' ? 'per busta' : 'annuo'}`
			: ''
	);

	/** @param {PointerEvent} event */
	function handlePointer(event) {
		const el = /** @type {HTMLElement} */ (event.currentTarget);
		const rect = el.getBoundingClientRect();
		if (rect.width <= 0) return;
		const px = ((event.clientX - rect.left) / rect.width) * chart.W;
		const frac = (px - chart.padL) / chart.innerW;
		const ralApprox = CHART_MIN_RAL + frac * (CHART_MAX_RAL - CHART_MIN_RAL);
		let best = 0;
		let bestDiff = Infinity;
		chart.pts.forEach((p, i) => {
			const diff = Math.abs(p.ral - ralApprox);
			if (diff < bestDiff) {
				bestDiff = diff;
				best = i;
			}
		});
		hoverIndex = best;
	}

	function clearHover() {
		hoverIndex = null;
	}

	/** @param {KeyboardEvent} event */
	function handleKeys(event) {
		const lastIndex = chart.pts.length - 1;
		if (lastIndex < 0) return;
		const base = sliderIndex;
		if (event.key === 'ArrowLeft') {
			event.preventDefault();
			hoverIndex = Math.max(0, base - 1);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			hoverIndex = Math.min(lastIndex, base + 1);
		} else if (event.key === 'Home') {
			event.preventDefault();
			hoverIndex = 0;
		} else if (event.key === 'End') {
			event.preventDefault();
			hoverIndex = lastIndex;
		}
	}

	/** @param {Event} event */
	function handleRalRange(event) {
		const input = /** @type {HTMLInputElement} */ (event.currentTarget);
		ral = Number(input.value);
	}

	/** @param {Event} event */
	function applySector(event) {
		const select = /** @type {HTMLSelectElement} */ (event.currentTarget);
		sectorId = select.value;
		const preset = SECTOR_PRESETS.find((p) => p.id === select.value);
		if (preset) ral = preset.ralMedia;
	}

	/**
	 * @param {{ flag: string, name: string } | undefined | null} country
	 * @returns {string}
	 */
	function countryDisplayText(country) {
		return country ? `${country.flag} ${country.name}` : '';
	}

	/** @param {string} kind */
	function getPickerQuery(kind) {
		return kind === 'primary' ? countryQuery : compareQuery;
	}

	/**
	 * @param {string} kind
	 * @param {string} value
	 */
	function setPickerQuery(kind, value) {
		if (kind === 'primary') countryQuery = value;
		else compareQuery = value;
	}

	/** @param {string} kind */
	function getPickerFiltered(kind) {
		return kind === 'primary' ? filteredCountries : filteredCompareCountries;
	}

	/** @param {string} kind */
	function getPickerOpen(kind) {
		return kind === 'primary' ? countryOpen : compareOpen;
	}

	/**
	 * @param {string} kind
	 * @param {boolean} value
	 */
	function setPickerOpen(kind, value) {
		if (kind === 'primary') countryOpen = value;
		else compareOpen = value;
	}

	/** @param {string} kind */
	function getPickerActive(kind) {
		return kind === 'primary' ? countryActive : compareActive;
	}

	/**
	 * @param {string} kind
	 * @param {number} value
	 */
	function setPickerActive(kind, value) {
		if (kind === 'primary') countryActive = value;
		else compareActive = value;
	}

	function syncCountryQueries() {
		const primary = countryById(countryId);
		if (primary) countryQuery = countryDisplayText(primary);
		const compare = countryById(compareCountryId);
		if (compare) compareQuery = countryDisplayText(compare);
	}

	/** @param {string} kind */
	function syncPickerActiveToSelected(kind) {
		const filtered = getPickerFiltered(kind);
		const selectedId = kind === 'primary' ? countryId : compareCountryId;
		const index = filtered.findIndex((c) => c.id === selectedId);
		setPickerActive(kind, index >= 0 ? index : 0);
	}

	/** @param {string} kind */
	function openCountryPicker(kind) {
		setPickerOpen(kind, true);
		syncPickerActiveToSelected(kind);
	}

	/** @param {string} kind */
	function closeCountryPicker(kind) {
		setPickerOpen(kind, false);
	}

	/** @param {string} kind */
	function resetPickerQueryOnBlur(kind) {
		const query = normalizeForSearch(getPickerQuery(kind));
		const match = SORTED_COUNTRIES.find((c) => {
			const candidates = [c.name, c.nameEn, c.id, countryDisplayText(c)];
			return candidates.some((candidate) => normalizeForSearch(candidate) === query);
		});
		if (match) {
			selectCountry(kind, match);
			return;
		}
		const selected = countryById(kind === 'primary' ? countryId : compareCountryId);
		if (selected) setPickerQuery(kind, countryDisplayText(selected));
	}

	/**
	 * @param {string} kind
	 * @param {FocusEvent} event
	 */
	function handleCountryFocusOut(kind, event) {
		const current = /** @type {HTMLElement} */ (event.currentTarget);
		const next = event.relatedTarget;
		if (next instanceof Node && current.contains(next)) return;
		closeCountryPicker(kind);
		resetPickerQueryOnBlur(kind);
	}

	/**
	 * @param {string} kind
	 * @param {Event} event
	 */
	function handleCountryInput(kind, event) {
		const input = /** @type {HTMLInputElement} */ (event.currentTarget);
		let value = input.value;
		const selected = countryById(kind === 'primary' ? countryId : compareCountryId);
		if (selected) {
			const display = countryDisplayText(selected);
			if (value.length > display.length && value.startsWith(display)) {
				value = value.slice(display.length).replace(/^\s+/, '');
			}
		}
		setPickerQuery(kind, value);
		setPickerOpen(kind, true);
		setPickerActive(kind, 0);
	}

	/**
	 * @param {string} kind
	 * @param {{ id: string, flag: string, name: string }} country
	 */
	function selectCountry(kind, country) {
		if (!country) return;
		if (kind === 'primary') {
			if (country.id === compareCountryId && country.id !== countryId) {
				const previousId = countryId;
				countryId = country.id;
				compareCountryId = previousId;
			} else {
				countryId = country.id;
			}
		} else {
			if (country.id === countryId && country.id !== compareCountryId) {
				const previousId = compareCountryId;
				compareCountryId = country.id;
				countryId = previousId;
			} else {
				compareCountryId = country.id;
			}
		}
		syncCountryQueries();
		closeCountryPicker(kind);
		setPickerActive(kind, 0);
	}

	/**
	 * @param {string} kind
	 * @param {KeyboardEvent} event
	 */
	function handleCountryKeydown(kind, event) {
		const filtered = getPickerFiltered(kind);
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			if (!getPickerOpen(kind)) openCountryPicker(kind);
			const nextIndex = Math.min(Math.max(0, filtered.length - 1), getPickerActive(kind) + 1);
			setPickerActive(kind, nextIndex);
			const activeItem = filtered[nextIndex];
			if (activeItem) {
				const prefix = kind === 'primary' ? 'country' : 'compare';
				document.getElementById(`${prefix}-option-${activeItem.id}`)?.scrollIntoView({ block: 'nearest' });
			}
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			if (!getPickerOpen(kind)) openCountryPicker(kind);
			const nextIndex = Math.max(0, getPickerActive(kind) - 1);
			setPickerActive(kind, nextIndex);
			const activeItem = filtered[nextIndex];
			if (activeItem) {
				const prefix = kind === 'primary' ? 'country' : 'compare';
				document.getElementById(`${prefix}-option-${activeItem.id}`)?.scrollIntoView({ block: 'nearest' });
			}
		} else if (event.key === 'Enter') {
			event.preventDefault();
			if (!getPickerOpen(kind)) {
				openCountryPicker(kind);
				return;
			}
			const item = filtered[getPickerActive(kind)];
			if (item) selectCountry(kind, item);
		} else if (event.key === 'Escape') {
			event.preventDefault();
			closeCountryPicker(kind);
			const selected = countryById(kind === 'primary' ? countryId : compareCountryId);
			if (selected) setPickerQuery(kind, countryDisplayText(selected));
			setPickerActive(kind, 0);
		} else if (event.key === 'Tab') {
			closeCountryPicker(kind);
			resetPickerQueryOnBlur(kind);
		}
	}

	/** @param {string} kind */
	function toggleCountryPicker(kind) {
		const wasOpen = getPickerOpen(kind);
		const inputId = kind === 'primary' ? 'countryInput' : 'compareInput';
		const input = document.getElementById(inputId);
		if (input) input.focus();
		if (wasOpen) closeCountryPicker(kind);
		else setPickerOpen(kind, true);
	}

	function toggleCompare() {
		compareEnabled = !compareEnabled;
		if (compareEnabled) {
			if (compareCountryId === countryId) {
				compareCountryId = countryId === 'IT' ? 'DE' : 'IT';
				const compare = countryById(compareCountryId);
				if (compare) compareQuery = countryDisplayText(compare);
			}
		} else {
			closeCountryPicker('compare');
			const compare = countryById(compareCountryId);
			if (compare) compareQuery = countryDisplayText(compare);
		}
	}

	/** @param {PointerEvent} event */
	function handleWindowPointerDown(event) {
		const target = event.target;
		if (!(target instanceof Node)) return;
		document.querySelectorAll('[data-country-picker]').forEach((wrapper) => {
			if (!wrapper.contains(target)) {
				const kind = wrapper.getAttribute('data-country-picker');
				if (kind === 'primary' || kind === 'compare') closeCountryPicker(kind);
			}
		});
	}

	onMount(() => {
		try {
			const savedRaw = localStorage.getItem('ral-stipendio-v1');
			if (savedRaw) {
				const saved = JSON.parse(savedRaw);
				if (saved && typeof saved === 'object') {
					if (Number.isFinite(Number(saved.ral))) ral = Math.min(200000, Math.max(0, Number(saved.ral)));
					if ([12, 13, 14].includes(saved.mensilita)) mensilita = saved.mensilita;
					if (saved.year === 2025 || saved.year === 2026) year = saved.year;
					if (saved.zona === 'italia' || saved.zona === 'lombardia' || saved.zona === 'custom') zona = saved.zona;
					if (Number.isFinite(Number(saved.regCustom)))
						regCustom = Math.min(3.33, Math.max(0, Number(saved.regCustom)));
					if (Number.isFinite(Number(saved.comCustom))) comCustom = Math.min(1.2, Math.max(0, Number(saved.comCustom)));
					if (typeof saved.countryId === 'string' && countryById(saved.countryId)) countryId = saved.countryId;
					if (typeof saved.compareCountryId === 'string' && countryById(saved.compareCountryId))
						compareCountryId = saved.compareCountryId;
					compareEnabled = saved.compareEnabled === true;
					if (compareEnabled && compareCountryId === countryId) compareEnabled = false;
				}
			}
		} catch {
			// Storage unavailable: keep the defaults.
		} finally {
			loaded = true;
		}
		syncCountryQueries();
		window.addEventListener('pointerdown', handleWindowPointerDown);
		return () => window.removeEventListener('pointerdown', handleWindowPointerDown);
	});

	$effect(() => {
		if (!loaded) return;
		try {
			localStorage.setItem(
				'ral-stipendio-v1',
				JSON.stringify({
					ral,
					mensilita,
					year,
					zona,
					regCustom,
					comCustom,
					countryId,
					compareCountryId,
					compareEnabled
				})
			);
		} catch {
			// Storage unavailable: keep working in memory only.
		}
	});
</script>

<div class="salary-page">
	<div class="container-xxl mt-4 mt-md-5">
		{#snippet countryPicker(kind, labelText)}
			{const isPrimaryPicker = $derived(kind === 'primary')}
			{const pickerPrefix = $derived(isPrimaryPicker ? 'country' : 'compare')}
			{const inputId = $derived(`${pickerPrefix}Input`)}
			{const listId = $derived(`${pickerPrefix}List`)}
			{const pickerQuery = $derived(isPrimaryPicker ? countryQuery : compareQuery)}
			{const pickerOpen = $derived(isPrimaryPicker ? countryOpen : compareOpen)}
			{const pickerActive = $derived(isPrimaryPicker ? countryActive : compareActive)}
			{const pickerFiltered = $derived(isPrimaryPicker ? filteredCountries : filteredCompareCountries)}
			{const pickerActiveItem = $derived(pickerFiltered[pickerActive] ?? null)}
			{const pickerSelectedId = $derived(isPrimaryPicker ? countryId : compareCountryId)}
			<label class="form-label fw-bold" for={inputId}>{labelText}</label>
			<div class="country-picker" data-country-picker={kind} onfocusout={(event) => handleCountryFocusOut(kind, event)}>
				<div class="country-input-wrap">
					<input
						id={inputId}
						type="text"
						class="form-control form-control-custom country-input"
						value={pickerQuery}
						placeholder="Cerca un paese"
						role="combobox"
						aria-autocomplete="list"
						aria-expanded={pickerOpen}
						aria-controls={listId}
						aria-activedescendant={pickerOpen && pickerActiveItem
							? `${pickerPrefix}-option-${pickerActiveItem.id}`
							: undefined}
						autocomplete="off"
						spellcheck="false"
						onfocus={(event) => {
							openCountryPicker(kind);
							event.currentTarget.select();
						}}
						onclick={(event) => {
							setPickerOpen(kind, true);
							event.currentTarget.select();
						}}
						oninput={(event) => handleCountryInput(kind, event)}
						onkeydown={(event) => handleCountryKeydown(kind, event)}
					/>
					<button
						type="button"
						class="country-chevron"
						aria-label="Mostra elenco paesi"
						tabindex="-1"
						onmousedown={(event) => event.preventDefault()}
						onclick={() => toggleCountryPicker(kind)}
					>
						<i class="fas fa-chevron-down" aria-hidden="true"></i>
					</button>
				</div>
				{#if pickerOpen}
					<ul id={listId} class="country-list" role="listbox" aria-label="Paesi disponibili">
						{#if pickerFiltered.length === 0}
							<!-- svelte-ignore a11y_role_supports_aria_props_implicit -->
							<li aria-disabled="true">Nessun paese trovato</li>
						{:else}
							{#each pickerFiltered as country, index (country.id)}
								<!-- svelte-ignore a11y_click_events_have_key_events -->
								<li
									id={`${pickerPrefix}-option-${country.id}`}
									role="option"
									aria-selected={country.id === pickerSelectedId}
									class={[index === pickerActive && 'is-active']}
									onmousedown={(event) => event.preventDefault()}
									onmouseenter={() => setPickerActive(kind, index)}
									onclick={() => selectCountry(kind, country)}
								>
									<span aria-hidden="true">{country.flag}</span>
									{country.name}
									<span class="country-code text-mono">{country.id}</span>
								</li>
							{/each}
						{/if}
					</ul>
				{/if}
			</div>
		{/snippet}

		<section
			class="page-hero text-center mb-4 mb-md-5"
			{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 350 }))}
		>
			<h1 class="salary-title page-hero__title mb-3">Stipendio</h1>
			<p class="page-hero__lead mx-auto">
				{#if isItaly}
					Da RAL a netto in Italia: quanto resta in busta paga ogni mese e alla fine dell’anno.
				{:else}
					Da lordo annuo a netto in {activeCountry.name}: quanto resta in busta paga ogni mese e alla fine dell’anno.
				{/if}
			</p>
			<div class="hero-badges">
				<span class="salary-badge">
					<span class="salary-badge__dot" aria-hidden="true"></span>
					{#if isItaly}
						Lavoro dipendente · anno intero
					{:else}
						Lavoro dipendente · anno intero · {activeCountry.flag} {activeCountry.name}
					{/if}
				</span>
				<span class="hero-price text-mono">{formatEuro(heroNet)}</span>
				<span class="hero-price-sub">
					{#if isItaly}
						netto per busta paga con {mensilita} mensilità
					{:else}
						netto medio mensile su 12 mesi
					{/if}
				</span>
			</div>
		</section>

		<section
			class="card salary-card country-bar mb-4"
			aria-label="Selezione del paese"
			{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 350 }))}
		>
			<div class="card-body country-bar__body">
				<div class="country-field">
					{@render countryPicker('primary', 'Paese')}
				</div>
				<button type="button" class="compare-toggle" aria-pressed={compareEnabled} onclick={toggleCompare}>
					<i class="fas fa-code-compare me-2" aria-hidden="true"></i>Confronta
				</button>
				{#if compareEnabled}
					<div class="country-field">
						{@render countryPicker('compare', 'Confronta con')}
					</div>
					<p class="country-hint small text-muted mb-0">Stesso lordo annuo in euro per entrambi i paesi.</p>
				{/if}
			</div>
		</section>

		{#if compareEnabled && normalizedCompare && compareCountry}
			<section
				class="card salary-card compare-strip mb-4"
				aria-label="Confronto a parità di lordo"
				{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 350 }))}
			>
				<div class="card-header salary-card__head">
					<h2 class="h5 mb-0">Confronto a parità di lordo</h2>
					<span class="text-mono">{formatEuro(Number(ral) || 0)} lordi annui</span>
				</div>
				<div class="card-body">
					<div class="row gy-3">
						<div class="col-md-6">
							<div class="salary-stat h-100 text-center">
								<p class="compare-name mb-2">
									<span aria-hidden="true">{activeCountry.flag}</span>
									{activeCountry.name}
								</p>
								<div class="stat-value text-mono">{formatEuro(normalizedPrimary.nettoAnno)}</div>
								<div class="stat-label">Netto annuo</div>
								<small class="text-muted d-block">
									Media mensile {formatEuro(normalizedPrimary.nettoMedioMensile)}
								</small>
								<small class="text-muted d-block">
									Trattenute {formatEuro(normalizedPrimary.trattenute)} ({formatPct(normalizedPrimary.quotaTrattenute)})
								</small>
							</div>
						</div>
						<div class="col-md-6">
							<div class="salary-stat h-100 text-center">
								<p class="compare-name mb-2">
									<span aria-hidden="true">{compareCountry.flag}</span>
									{compareCountry.name}
								</p>
								<div class="stat-value text-mono">{formatEuro(normalizedCompare.nettoAnno)}</div>
								<div class="stat-label">Netto annuo</div>
								<small class="text-muted d-block">
									Media mensile {formatEuro(normalizedCompare.nettoMedioMensile)}
								</small>
								<small class="text-muted d-block">
									Trattenute {formatEuro(normalizedCompare.trattenute)} ({formatPct(normalizedCompare.quotaTrattenute)})
								</small>
							</div>
						</div>
					</div>
					<p class="mt-3 mb-0" aria-live="polite">
						{#if compareSummary.diff !== 0 && compareSummary.winner && compareSummary.loser}
							{compareSummary.winner.flag}
							{compareSummary.winner.name} lascia {formatEuro(compareSummary.abs)} in più all’anno rispetto a {compareSummary
								.loser.flag}
							{compareSummary.loser.name} ({formatGapPct(compareSummary.pct)}).
						{:else}
							I due paesi lasciano lo stesso netto annuo a parità di lordo.
						{/if}
					</p>
				</div>
			</section>
		{/if}

		<!-- Chart card -->
		<section
			class="card salary-card mb-4"
			{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 350 }))}
			aria-label="Grafico del netto al crescere della RAL"
		>
			<div class="card-header salary-card__head">
				<h2 class="h5 mb-0">Rapporto Netto/RAL</h2>
				<div class="salary-toggle" role="group" aria-label="Valore mostrato nel grafico">
					<button
						type="button"
						class={[chartMode === 'mensile' && 'active']}
						aria-pressed={chartMode === 'mensile'}
						onclick={() => (chartMode = 'mensile')}>Per busta</button
					>
					<button
						type="button"
						class={[chartMode === 'annuo' && 'active']}
						aria-pressed={chartMode === 'annuo'}
						onclick={() => (chartMode = 'annuo')}>Annuo</button
					>
				</div>
			</div>

			<div class="card-body">
				<div
					class="chart-wrap"
					tabindex="0"
					role="slider"
					aria-label="Grafico del netto al crescere della RAL. Usa le frecce sinistra e destra, Home ed End per esplorare i valori."
					aria-valuemin={CHART_MIN_RAL}
					aria-valuemax={CHART_MAX_RAL}
					aria-valuenow={sliderPoint ? sliderPoint.ral : CHART_MIN_RAL}
					aria-valuetext={sliderText}
					onpointermove={handlePointer}
					onpointerleave={clearHover}
					onkeydown={handleKeys}
				>
					<svg viewBox="0 0 {chart.W} {chart.H}" class="chart" aria-hidden="true" focusable="false">
						{#each chart.ticks as t (t.v)}
							<line x1={chart.padL} x2={chart.W - chart.padR} y1={t.y} y2={t.y} class="grid"></line>
							<text x={chart.padL - 8} y={t.y + 4} text-anchor="end" class="tick">{formatEuroAxis(t.v)}</text>
						{/each}
						{#each chart.xLabels as label (label.ral)}
							<text x={label.x.toFixed(1)} y={chart.H - 10} text-anchor="middle" class="tick">
								{formatEuroAxis(label.ral)}
							</text>
						{/each}

						{#if chart.area}
							<path d={chart.area} class="chart-area"></path>
						{/if}

						{#if chart.line}
							<path d={chart.line} class="line" fill="none"></path>
						{/if}

						{#if compareEnabled && chart.compareLine}
							<path d={chart.compareLine} class="compare-line" fill="none"></path>
						{/if}

						{#if isItaly && !compareEnabled}
							<line
								x1={chart.mediaX.toFixed(1)}
								x2={chart.mediaX.toFixed(1)}
								y1={chart.padT}
								y2={chart.padT + chart.innerH}
								class="media-line"
							></line>
							<text x={(chart.mediaX + 6).toFixed(1)} y={chart.padT + 12} class="tick media-label">media</text>
						{/if}

						{#if chart.showCurrent}
							<line
								x1={chart.currentX.toFixed(1)}
								x2={chart.currentX.toFixed(1)}
								y1={chart.padT}
								y2={chart.padT + chart.innerH}
								class="current-line"
							></line>
						{/if}

						{#if hovered}
							<line x1={hovered.x} x2={hovered.x} y1={chart.padT} y2={chart.padT + chart.innerH} class="hover-line"
							></line>
						{/if}

						{#if chart.showCurrent}
							<circle cx={chart.currentX} cy={chart.currentY} r="5" class="dot dot--current"></circle>
						{/if}

						{#if hovered}
							<circle cx={hovered.x} cy={hovered.y} r="5" class="dot dot--hover"></circle>
						{/if}
					</svg>

					{#if hovered}
						<div
							class="chart-tip"
							style:left="{(hovered.x / chart.W) * 100}%"
							style:top="{(hovered.y / chart.H) * 100}%"
							role="status"
						>
							<strong>RAL {formatEuroAxis(hovered.ral)} €</strong>
							<span class="text-mono">{formatEuro(hovered.v)}</span>
							{#if compareEnabled && hoveredCompare && compareCountry}
								<span>
									<span aria-hidden="true">{compareCountry.flag}</span>
									{compareCountry.name}
									<span class="text-mono">{formatEuro(hoveredCompare.v)}</span>
								</span>
							{/if}
						</div>
					{/if}
				</div>

				<p class="chart-meta" aria-live="polite">
					{#if compareEnabled && compareCountry}
						Linea blu: {activeCountry.flag}
						{activeCountry.name}. Linea bianca tratteggiata: {compareCountry.flag}
						{compareCountry.name}. Pallino giallo: lordo impostato. Entrambi i paesi sullo stesso lordo annuo in euro.
					{:else if isItaly}
						Pallino giallo: RAL impostata. Linea blu: media nazionale ({formatEuro(MEDIA_NAZIONALE_RAL)}) ({MEDIA_NAZIONALE_FONTE}).
						Curva {year}, {mensilita} mensilità.
					{:else}
						Curva {activeCountry.name} 2026. La media mensile è il netto annuo diviso 12.
					{/if}
				</p>
			</div>
		</section>

		<!-- Stats -->
		<div class="row gy-3 mb-4" {@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 350 }))}>
			<div class="col-6 col-lg-3">
				<div class="salary-stat text-center h-100">
					<div class="stat-value text-mono">
						{formatEuro(isItaly ? result.nettoAnno : normalizedPrimary.nettoAnno)}
					</div>
					<div class="stat-label">Netto annuo</div>
					<small class="text-muted">
						{formatEuro(isItaly ? result.nettoMedio12 : normalizedPrimary.nettoMedioMensile)} al mese su 12 mesi
					</small>
				</div>
			</div>
			<div class="col-6 col-lg-3">
				<div class="salary-stat text-center h-100">
					{#if isItaly}
						<div class="stat-value text-mono">{formatEuro(result.nettoPerBusta)}</div>
						<div class="stat-label">Netto per busta paga</div>
						<small class="text-muted">{formatEuro(result.lordoPerBusta)} lordi al mese</small>
					{:else}
						<div class="stat-value text-mono">{formatEuro(normalizedPrimary.nettoMedioMensile)}</div>
						<div class="stat-label">Netto medio mensile</div>
						<small class="text-muted">{formatEuro(grossAnnual / 12)} lordi al mese su 12 mesi</small>
					{/if}
				</div>
			</div>
			<div class="col-6 col-lg-3">
				<div class="salary-stat text-center h-100">
					<div class="stat-value text-mono">
						{formatEuro(isItaly ? result.trattenute : normalizedPrimary.trattenute)}
					</div>
					<div class="stat-label">Contributi e tasse</div>
					<small class="text-muted">
						{#if isItaly}
							{formatPct(result.quotaTrattenute)} della RAL
						{:else}
							{formatPct(normalizedPrimary.quotaTrattenute)} del lordo
						{/if}
					</small>
				</div>
			</div>
			<div class="col-6 col-lg-3">
				<div class="salary-stat text-center h-100">
					{#if isItaly}
						<div class="stat-value text-mono">{formatEuro(result.tfrAnnuo)}</div>
						<div class="stat-label">TFR accantonato in un anno</div>
						<small class="text-muted">fuori dalla busta paga, circa 6,91% della RAL</small>
					{:else}
						<div class="stat-value text-mono">{formatEuro(normalizedPrimary.contributi)}</div>
						<div class="stat-label">Contributi dipendente</div>
						<small class="text-muted">
							{formatPct(grossAnnual > 0 ? normalizedPrimary.contributi / grossAnnual : 0)} del lordo
						</small>
					{/if}
				</div>
			</div>
		</div>

		<!-- Calculator and breakdown -->
		<div class="row gy-4 mb-4">
			<div
				class="col-12 col-lg-4"
				{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 350 }))}
			>
				<div class="card salary-card h-100">
					<div class="card-header salary-card__head">
						<h2 class="h5 mb-0">
							<i class="fas fa-coins me-2 text-accent" aria-hidden="true"></i>{#if isItaly}La tua RAL{:else}Il tuo lordo
								annuo{/if}
						</h2>
					</div>
					<div class="card-body">
						<label class="form-label fw-bold" for="ralInput">
							{#if isItaly}RAL (euro){:else}Lordo annuo (euro){/if}
						</label>
						<input
							id="ralInput"
							type="number"
							min="0"
							max="200000"
							step="500"
							class="form-control form-control-custom mb-3"
							bind:value={ral}
						/>
						<input
							type="range"
							class="ral-range"
							min="10000"
							max="120000"
							step="500"
							value={Math.max(10000, Math.min(120000, Number(ral) || 0))}
							oninput={handleRalRange}
							aria-label={isItaly
								? 'RAL annua lorda, trascina per valori da 10.000 a 120.000 euro'
								: 'Lordo annuo, trascina per valori da 10.000 a 120.000 euro'}
						/>
						<div class="d-flex justify-content-between small text-muted mb-3" aria-hidden="true">
							<span>10.000</span>
							<span>120.000</span>
						</div>
						{#if isItaly}
							<p class="small text-muted mb-3">
								Lordo annuo pagato in busta paga, tredicesima e quattordicesima incluse se previste. Il TFR accantonato
								resta escluso da questo importo.
							</p>
						{:else}
							<p class="small text-muted mb-3">
								Lordo annuo pagato in busta paga, convertito in euro per i paesi fuori dall’area euro.
							</p>
							<p class="small text-muted mb-3">{activeCountry.note}</p>
							{#if activeCountry.payslipsNote}
								<p class="small text-muted mb-3">
									<i class="fas fa-circle-info me-1" aria-hidden="true"></i>{activeCountry.payslipsNote}
								</p>
							{/if}
						{/if}

						{#if isItaly}
							<label class="form-label fw-bold" for="sectorSelect">RAL media del settore</label>
							<select
								id="sectorSelect"
								class="form-select form-control-custom mb-3"
								bind:value={sectorId}
								onchange={applySector}
							>
								<option value="">Scegli un settore</option>
								{#each SECTOR_PRESETS as preset (preset.id)}
									<option value={preset.id}>{preset.label}</option>
								{/each}
							</select>

							<div class="mb-3">
								<span class="form-label fw-bold d-block" id="mensilitaLabel">Mensilità</span>
								<div class="salary-toggle" role="group" aria-labelledby="mensilitaLabel">
									<button
										type="button"
										class={[mensilita === 12 && 'active']}
										aria-pressed={mensilita === 12}
										onclick={() => (mensilita = 12)}>12</button
									>
									<button
										type="button"
										class={[mensilita === 13 && 'active']}
										aria-pressed={mensilita === 13}
										onclick={() => (mensilita = 13)}>13</button
									>
									<button
										type="button"
										class={[mensilita === 14 && 'active']}
										aria-pressed={mensilita === 14}
										onclick={() => (mensilita = 14)}>14</button
									>
								</div>
							</div>

							<div class="mb-3">
								<span class="form-label fw-bold d-block" id="yearLabel">Anno delle regole</span>
								<div class="salary-toggle" role="group" aria-labelledby="yearLabel">
									<button
										type="button"
										class={[year === 2025 && 'active']}
										aria-pressed={year === 2025}
										onclick={() => (year = 2025)}>2025</button
									>
									<button
										type="button"
										class={[year === 2026 && 'active']}
										aria-pressed={year === 2026}
										onclick={() => (year = 2026)}>2026</button
									>
								</div>
							</div>

							<label class="form-label fw-bold" for="zonaSelect">Addizionali regionale e comunale</label>
							<select id="zonaSelect" class="form-select form-control-custom mb-3" bind:value={zona}>
								<option value="italia">Italia, aliquote base</option>
								<option value="lombardia">Lombardia, scaglioni regionali</option>
								<option value="custom">Aliquote personalizzate</option>
							</select>

							{#if zona === 'custom'}
								<div class="row gy-3 mb-3">
									<div class="col-6">
										<label class="form-label fw-bold" for="regCustomInput">Addizionale regionale (%)</label>
										<input
											id="regCustomInput"
											type="number"
											min="0"
											max="3.33"
											step="0.01"
											class="form-control form-control-custom"
											bind:value={regCustom}
										/>
									</div>
									<div class="col-6">
										<label class="form-label fw-bold" for="comCustomInput">Addizionale comunale (%)</label>
										<input
											id="comCustomInput"
											type="number"
											min="0"
											max="1.2"
											step="0.01"
											class="form-control form-control-custom"
											bind:value={comCustom}
										/>
									</div>
								</div>
							{/if}

							<p class="small text-muted">{zonaNote}</p>
						{/if}

						<div class="estimate-box text-center">
							<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
							<div
								class="estimate-label"
								tabindex="0"
								aria-label={isItaly
									? `Netto per busta paga. ${nettoInfoText}`
									: `Netto medio mensile. ${estimateTooltipText}`}
								{@attach fromAction(tooltip, () => ({
									content: estimateTooltipText,
									placement: 'top',
									theme: { ...primaryTooltipTheme, maxWidth: '320px' }
								}))}
							>
								{#if isItaly}
									Netto per busta paga<i class="fas fa-circle-info ms-1" aria-hidden="true"></i>
								{:else}
									Netto medio mensile<i class="fas fa-circle-info ms-1" aria-hidden="true"></i>
								{/if}
							</div>
							<div class="estimate-value text-mono">{formatEuro(heroNet)}</div>
							<small class="text-muted">
								{#if isItaly}
									{formatEuro(result.nettoAnno)} in un anno
								{:else}
									{formatEuro(normalizedPrimary.nettoAnno)} in un anno, media su 12 mesi
								{/if}
							</small>
						</div>
					</div>
				</div>
			</div>

			<div
				class="col-12 col-lg-8"
				{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 350 }))}
			>
				<div class="card salary-card h-100">
					<div class="card-header salary-card__head">
						<h2 class="h5 mb-0">
							<i class="fas fa-table-list me-2 text-accent" aria-hidden="true"></i>Dettaglio del calcolo
						</h2>
					</div>
					<div class="card-body p-0">
						<div class="table-responsive">
							<table class="table table-dark salary-table mb-0">
								<thead>
									<tr>
										<th scope="col">Voce</th>
										<th scope="col" class="text-end">Importo</th>
										<th scope="col"><span class="visually-hidden">Livello</span></th>
									</tr>
								</thead>
								<tbody>
									{#each displayRows as row (row.id)}
										<tr
											class={[
												row.kind === 'subtotal' && 'row-subtotal',
												row.kind === 'total' && 'row-total',
												row.kind === 'muted' && 'row-muted'
											]}
										>
											<th scope="row">
												{row.label}
												{#if row.note}
													<small class="d-block text-muted">{row.note}</small>
												{/if}
											</th>
											<td class="text-end text-mono amount">
												{row.sign === 1 ? '+ ' : ''}{row.sign === -1 ? '− ' : ''}{formatEuro(row.value)}
											</td>
											<td class="bar-cell">
												{#if grossAnnual > 0}
													<span
														class="bar"
														style:width={`${Math.max(4, Math.min(100, (row.value / grossAnnual) * 100)).toFixed(1)}%`}
													></span>
												{/if}
											</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
						{#if isItaly}
							<p class="small text-muted p-3 mb-0">
								Il TFR accantonato viene tassato separatamente quando viene erogato: qui è solo mostrato a titolo
								informativo.
							</p>
						{:else}
							<p class="small text-muted p-3 mb-0">
								{activeCountry.note}{#if activeCountry.payslipsNote}
									<i class="fas fa-circle-info ms-1 me-1" aria-hidden="true"></i>{activeCountry.payslipsNote}{/if}
							</p>
						{/if}
					</div>
				</div>
			</div>
		</div>

		{#if isItaly}
			<!-- Comparison -->
			<section
				class="card salary-card mb-4"
				{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 350 }))}
			>
				<div class="card-header salary-card__head">
					<h2 class="h5 mb-0">
						<i class="fas fa-arrow-trend-up me-2 text-accent" aria-hidden="true"></i>Dove sei rispetto alla media
					</h2>
				</div>
				<div class="card-body">
					<div class="row gy-3 text-center mb-3">
						<div class="col-12 col-md-4">
							<div class="salary-stat h-100">
								<div class="stat-value text-mono">{formatEuro(result.ral)}</div>
								<div class="stat-label">La tua RAL</div>
							</div>
						</div>
						<div class="col-12 col-md-4">
							<div class="salary-stat h-100">
								<div class="stat-value text-mono">{formatEuro(MEDIA_NAZIONALE_RAL)}</div>
								<div class="stat-label">Media nazionale</div>
								<small class="text-muted">dipendenti privati, {MEDIA_NAZIONALE_FONTE}</small>
							</div>
						</div>
						<div class="col-12 col-md-4">
							<div class="salary-stat h-100">
								<div class="stat-value text-mono">{gap.diff > 0 ? '+ ' : ''}{formatEuro(gap.diff)}</div>
								<div class="stat-label">Differenza</div>
								<small class="text-muted">{formatGapPct(gap.pct)} rispetto alla media</small>
							</div>
						</div>
					</div>

					<p aria-live="polite">
						{gap.diff >= 0
							? `La RAL impostata supera la media nazionale di ${formatEuro(gap.diff)}.`
							: `La RAL impostata è sotto la media nazionale di ${formatEuro(-gap.diff)}.`}
					</p>
					<p class="small text-muted">
						RAL media 2025 per area: {#each MACROAREA_RAL as area, i (area.id)}{#if i > 0},
							{/if}{area.label}
							{formatEuro(area.ralMedia)}{/each} (JobPricing).
					</p>

					<div class="table-responsive">
						<table class="table table-dark salary-table mb-0">
							<thead>
								<tr>
									<th scope="col">Settore</th>
									<th scope="col" class="text-end">RAL media</th>
									<th scope="col" class="text-end">Netto per busta stimato</th>
									<th scope="col"><span class="visually-hidden">Livello</span></th>
								</tr>
							</thead>
							<tbody>
								{#each sectorRows as preset (preset.id)}
									<tr class={[preset.id === closestSectorId && 'row-close']}>
										<th scope="row">
											{preset.label}
											{#if preset.id === closestSectorId}
												<span class="badge-close">più vicina alla tua RAL</span>
											{/if}
											<small class="d-block text-muted">{preset.fonte}, {preset.anno}</small>
										</th>
										<td class="text-end text-mono">{formatEuro(preset.ralMedia)}</td>
										<td class="text-end text-mono">{formatEuro(preset.nettoPerBusta)}</td>
										<td class="bar-cell">
											<span
												class="bar"
												style:width={`${Math.max(4, (preset.ralMedia / maxSectorRal) * 100).toFixed(1)}%`}
											></span>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					<p class="small text-muted mt-3 mb-0">
						Il netto stimato usa le tue impostazioni di mensilità, anno e addizionali. Le righe JobPricing usano la RAL
						fissa media 2025. Le righe ISTAT e INPS usano retribuzioni contrattuali a tempo pieno 2024, una definizione
						diversa indicata in tabella: il confronto resta indicativo.
					</p>
				</div>
			</section>
		{/if}

		<div class="row">
			<div class="col-12">
				<div
					class="disclaimer-section text-center"
					{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 350 }))}
				>
					<small class="text-muted disclaimer-text">
						<i class="fas fa-circle-info me-1" aria-hidden="true"></i>
						{#if isItaly}
							Stima a scopo informativo per lavoro dipendente a tempo pieno e annuo, senza familiari a carico né altri
							redditi. Non sostituisce la busta paga né una consulenza fiscale. Regole applicate: Agenzia delle Entrate
							per aliquote IRPEF e detrazioni, INPS per l’aliquota del 9,19%, NoiPA per il cuneo fiscale 2025 e 2026.
							Medie salariali: JobPricing JP Salary Outlook 2026 (dati 2025), ISTAT retribuzioni contrattuali 2024 e
							INPS Osservatori. La RAL è intesa come lordo erogato in busta paga, TFR accantonato escluso.
						{:else}
							Stima semplificata per lavoro dipendente a tempo pieno e annuo in {activeCountry.name}, senza familiari a
							carico né altri redditi. {activeCountry.note} Non sostituisce la busta paga né una consulenza fiscale. Per i
							paesi fuori dall’area euro le soglie sono convertite in euro ai tassi di riferimento BCE del 14 dicembre 2026.
							Le imposte locali strutturali sono modellate con un valore medio nazionale quando la nota del paese lo indica.
						{/if}
					</small>
				</div>
			</div>
		</div>
	</div>
</div>

<style>
	.salary-page {
		overflow-x: hidden;
		overflow-x: clip;
	}

	.salary-title {
		font-size: clamp(1.75rem, 4vw, 2.5rem);
		font-weight: 800;
		color: var(--ink);
	}

	.hero-badges {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.6rem 1rem;
		margin-top: 1.25rem;
	}

	.salary-badge {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.4rem 0.8rem;
		border-radius: var(--radius-card);
		border: 1px solid var(--azure-line);
		background: var(--azure-soft);
		font-size: 0.8rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--azure-bright);
	}

	.salary-badge__dot {
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: var(--azure);
	}

	.hero-price {
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
	}

	.hero-price-sub {
		font-size: 0.85rem;
		color: var(--ink-soft);
	}

	.salary-card {
		background: var(--surface);
		border: 1px solid var(--azure-line);
		border-radius: var(--radius-card);
		box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
	}

	.salary-card__head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		background: var(--azure-soft);
		border-bottom: 1px solid var(--azure-line);
		padding: 0.9rem 1rem;
	}

	.salary-card__head h2 {
		color: var(--ink);
	}

	.text-accent {
		color: var(--azure) !important;
	}

	.salary-toggle {
		display: inline-flex;
		border: 1px solid var(--line);
		border-radius: var(--radius-card);
		overflow: hidden;
	}

	.salary-toggle button {
		border: 0;
		background: transparent;
		color: var(--ink-soft);
		font-size: 0.8rem;
		font-weight: 700;
		padding: 0.45rem 0.75rem;
		transition:
			background-color 0.2s ease,
			color 0.2s ease;
	}

	.salary-toggle button + button {
		border-left: 1px solid var(--line);
	}

	.salary-toggle button.active {
		background: var(--azure);
		color: #000;
	}

	.chart-wrap {
		position: relative;
	}

	.chart {
		display: block;
		width: 100%;
		height: auto;
		touch-action: pan-y;
	}

	.chart-wrap:focus-visible {
		outline: 2px solid var(--azure);
		outline-offset: 4px;
	}

	.chart .grid {
		stroke: var(--line);
		stroke-width: 1;
	}

	.chart .tick {
		fill: var(--ink-faint);
		font-size: 11px;
		font-family: var(--font-mono);
	}

	.chart .media-label {
		fill: var(--azure-bright);
	}

	.chart .line {
		stroke: var(--azure);
		stroke-width: 2.5;
		stroke-linejoin: round;
		stroke-linecap: round;
	}

	.chart .chart-area {
		fill: var(--azure-soft);
	}

	.chart .media-line {
		stroke: var(--azure-bright);
		stroke-width: 1.5;
		stroke-dasharray: 5 4;
	}

	.chart .current-line {
		stroke: var(--gold);
		stroke-width: 1.5;
		stroke-dasharray: 5 4;
	}

	.chart .hover-line {
		stroke: var(--ink-soft);
		stroke-width: 1;
		stroke-dasharray: 3 3;
	}

	.chart .dot {
		fill: var(--azure);
	}

	.chart .dot--hover {
		fill: #fff;
		stroke: var(--azure);
		stroke-width: 2;
	}

	.chart .dot--current {
		fill: var(--gold);
		stroke: var(--surface);
		stroke-width: 1.5;
	}

	.chart-tip {
		position: absolute;
		transform: translate(-50%, -115%);
		padding: 0.45rem 0.65rem;
		border: 1px solid var(--azure-line);
		border-radius: var(--radius-card);
		background: rgba(4, 6, 10, 0.95);
		color: var(--ink);
		font-size: 0.8rem;
		white-space: nowrap;
		pointer-events: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.1rem;
		z-index: 2;
	}

	.chart-meta {
		margin-top: 0.75rem;
		margin-bottom: 0;
		font-size: 0.85rem;
		color: var(--ink-soft);
	}

	.salary-stat {
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: var(--radius-card);
		padding: 1rem;
		transition:
			border-color 0.25s ease,
			transform 0.25s var(--ease-out-expo);
	}

	.salary-stat:hover {
		border-color: var(--azure-line);
		transform: translateY(-2px);
	}

	.stat-value {
		font-size: 1.35rem;
		font-weight: 800;
		color: var(--ink);
	}

	.stat-label {
		font-size: 0.85rem;
		color: var(--azure);
		font-weight: 600;
		margin-top: 0.25rem;
	}

	.ral-range {
		width: 100%;
		accent-color: var(--azure);
	}

	.form-control-custom {
		background-color: var(--surface-2) !important;
		border: 1px solid var(--line) !important;
		color: var(--ink) !important;
	}

	.form-control-custom:focus {
		background-color: var(--surface-2) !important;
		border-color: var(--azure) !important;
		box-shadow: 0 0 0 0.2rem var(--azure-soft) !important;
		color: var(--ink) !important;
	}

	.estimate-box {
		border: 1px solid var(--gold-line);
		background: var(--gold-soft);
		border-radius: var(--radius-card);
		padding: 1rem;
		margin-top: 1rem;
	}

	.estimate-label {
		font-size: 0.78rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--ink-soft);
		cursor: help;
	}

	.estimate-label i {
		color: var(--azure-bright);
		font-size: 0.9em;
	}

	.estimate-value {
		font-size: 2rem;
		font-weight: 800;
		color: var(--gold);
	}

	.salary-table {
		--bs-table-bg: transparent;
	}

	.salary-table th,
	.salary-table td {
		padding: 0.55rem 0.75rem;
		border-bottom: 1px solid var(--line);
		vertical-align: middle;
	}

	.salary-table thead th {
		background: var(--surface-2);
		color: var(--ink-soft);
		font-size: 0.78rem;
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}

	.salary-table tbody tr:hover {
		background: var(--azure-soft);
	}

	.salary-table .row-subtotal {
		background: rgba(76, 141, 255, 0.07);
	}

	.salary-table .row-total {
		background: var(--gold-soft);
	}

	.salary-table .row-total .amount {
		color: var(--gold);
		font-weight: 700;
	}

	.salary-table .row-muted {
		color: var(--ink-faint);
	}

	.salary-table .row-close {
		background: var(--azure-soft);
	}

	.badge-close {
		display: inline-block;
		margin-left: 0.5rem;
		padding: 0.1rem 0.45rem;
		border-radius: var(--radius-card);
		background: var(--azure);
		color: #000;
		font-size: 0.68rem;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		white-space: nowrap;
	}

	.bar-cell {
		width: 32%;
		min-width: 5rem;
	}

	.bar {
		display: block;
		height: 0.45rem;
		border-radius: var(--radius-card);
		background: var(--azure);
	}

	.row-total .bar {
		background: var(--gold);
	}

	.disclaimer-section {
		padding-bottom: 1rem;
	}

	.disclaimer-text {
		line-height: 1.7;
	}

	/* Keep the open country list above the animated chart card below. */
	.country-bar {
		position: relative;
		z-index: 60;
	}

	.country-bar__body {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem 1.25rem;
		align-items: flex-end;
	}

	.country-field {
		flex: 1 1 240px;
		max-width: 400px;
		min-width: 0;
	}

	.country-picker {
		position: relative;
	}

	.country-input-wrap {
		position: relative;
	}

	.country-input {
		padding-right: 2.6rem;
	}

	.country-chevron {
		position: absolute;
		right: 0.35rem;
		top: 50%;
		transform: translateY(-50%);
		border: 0;
		background: transparent;
		color: var(--azure);
		padding: 0.35rem 0.5rem;
		line-height: 1;
	}

	.country-chevron:focus-visible {
		outline: 2px solid var(--azure);
		outline-offset: 2px;
	}

	.country-list {
		position: absolute;
		top: calc(100% + 4px);
		left: 0;
		right: 0;
		z-index: 40;
		max-height: 15rem;
		overflow-y: auto;
		margin: 0;
		padding: 0.25rem;
		list-style: none;
		background: var(--surface-2);
		border: 1px solid var(--azure-line);
		border-radius: var(--radius-card);
		box-shadow: 0 18px 40px rgba(0, 0, 0, 0.7);
	}

	.country-list li {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		padding: 0.45rem 0.6rem;
		border-radius: var(--radius-card);
		cursor: pointer;
		color: var(--ink);
	}

	.country-list li.is-active {
		background: var(--azure-soft);
	}

	.country-list li[aria-selected='true'] {
		color: var(--azure-bright);
		font-weight: 600;
	}

	.country-code {
		margin-left: auto;
		font-size: 0.72rem;
		color: var(--ink-faint);
	}

	.country-hint {
		flex-basis: 100%;
	}

	.compare-toggle {
		border: 1px solid var(--line);
		background: transparent;
		color: var(--ink-soft);
		border-radius: var(--radius-card);
		padding: 0.5rem 0.9rem;
		font-weight: 700;
		font-size: 0.85rem;
		transition:
			background-color 0.2s ease,
			color 0.2s ease,
			border-color 0.2s ease;
	}

	.compare-toggle[aria-pressed='true'] {
		background: var(--azure);
		color: #000;
		border-color: var(--azure);
	}

	.compare-toggle:focus-visible {
		outline: 2px solid var(--azure);
		outline-offset: 2px;
	}

	.chart .compare-line {
		stroke: var(--ink);
		stroke-width: 2;
		stroke-dasharray: 6 4;
		fill: none;
	}

	.compare-name {
		font-size: 1.05rem;
		font-weight: 700;
		color: var(--ink);
	}

	@media (max-width: 575.98px) {
		.stat-value {
			font-size: 1.1rem;
		}

		.estimate-value {
			font-size: 1.6rem;
		}

		.salary-card__head {
			flex-direction: column;
			align-items: stretch;
		}

		.country-field {
			flex-basis: 100%;
			max-width: none;
		}

		.country-bar__body {
			flex-direction: column;
			align-items: stretch;
		}

		.compare-toggle {
			align-self: flex-start;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.salary-stat,
		.salary-toggle button,
		.compare-toggle {
			transition: none;
		}

		.salary-stat:hover {
			transform: none;
		}
	}
</style>
