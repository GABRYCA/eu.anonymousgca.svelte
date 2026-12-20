<script>
	import { fromAction } from 'svelte/attachments';
	import { tooltip } from 'svelte-tooltip-gca';
	import { darkTooltipTheme } from '#lib/tooltipThemes.js';

	/**
	 * @typedef {{icona: string, nome: string, oraPartenza: string, oraArrivo: string, luogoPartenza: string, luogoArrivo: string}} Leg
	 * @typedef {{andata: {normale: Leg[], anticipatario: Leg[]}, ritorno: {normale: Leg[], anticipatario: Leg[]}}} Viaggio
	 */

	/** @type {{title: string, viaggio: Viaggio, topNote?: string, midNote?: string, showAndataNormale?: boolean}} */
	let { title, viaggio, topNote = '', midNote = '', showAndataNormale = true } = $props();

	/**
	 * Minutes since midnight for an HH:MM wall-clock time.
	 * @param {string} time
	 */
	function toMinutes(time) {
		const [hours, minutes] = time.split(':').map(Number);
		return hours * 60 + minutes;
	}

	/**
	 * Ride duration in minutes, rolling over midnight when needed.
	 * @param {Leg} leg
	 */
	function durationMin(leg) {
		let diff = toMinutes(leg.oraArrivo) - toMinutes(leg.oraPartenza);
		if (diff < 0) diff += 1440;
		return diff;
	}

	/**
	 * Waiting time before the next leg, 0 for the last one.
	 * @param {Leg[]} legs
	 * @param {number} index
	 */
	function waitMin(legs, index) {
		if (index < 0 || index >= legs.length - 1) return 0;
		let diff = toMinutes(legs[index + 1].oraPartenza) - toMinutes(legs[index].oraArrivo);
		if (diff < 0) diff += 1440;
		return diff;
	}
</script>

{#snippet tripTable(legs, note)}
	{#if note}
		<p class="text-center text-danger-emphasis">{note}</p>
	{/if}
	<table class="table table-hover table-striped shadow mt-3">
		<thead>
			<tr>
				<th scope="col">Mezzo</th>
				<th scope="col">Partenza</th>
				<th scope="col">Arrivo</th>
				<th scope="col">Durata</th>
				<th scope="col">Att. tra mezzi</th>
			</tr>
		</thead>
		<tbody>
			{#each legs as mezzo, i (`${mezzo.nome}-${mezzo.oraPartenza}-${i}`)}
				<tr>
					<td
						><i class="fa fa-{mezzo.icona}" aria-hidden="true"></i>
						{mezzo.nome}</td
					>
					<td
						{@attach fromAction(tooltip, () => ({
							content: mezzo.luogoPartenza,
							placement: 'top',
							theme: darkTooltipTheme
						}))}
					>
						{mezzo.oraPartenza}<span class="small d-block opacity-75">{mezzo.luogoPartenza}</span>
					</td>
					<td
						{@attach fromAction(tooltip, () => ({
							content: mezzo.luogoArrivo,
							placement: 'top',
							theme: darkTooltipTheme
						}))}
					>
						{mezzo.oraArrivo}<span class="small d-block opacity-75">{mezzo.luogoArrivo}</span>
					</td>
					<td>{durationMin(mezzo)} min</td>
					<td>{waitMin(legs, i)} min</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/snippet}

{#snippet sectionHeading(text, tone)}
	<div class="row justify-content-center mt-4">
		<div class="col-auto">
			<h2 class="shadow px-5 pt-1 pb-1 rounded bg-{tone} bg-opacity-10">{text}</h2>
		</div>
	</div>
{/snippet}

<div class="row text-center rounded-5 border border-light-subtle pt-5 pb-5 mx-1 mb-4 shadow">
	<div class="col text-white">
		<h1 class="h2 shadow px-5 pt-1 pb-1 rounded bg-success bg-opacity-10">{title}</h1>

		{@render sectionHeading('Normale Andata:', 'success')}
		{#if showAndataNormale}
			{@render tripTable(viaggio.andata.normale, topNote)}
		{/if}

		{#if midNote}
			<p class="h3 text-danger-emphasis bg-light-subtle bg-opacity-25 pt-1 pb-2 rounded-4 mt-3">
				{midNote}
			</p>
		{/if}

		{@render sectionHeading('Normale Ritorno:', 'success')}
		<p class="h3 text-danger-emphasis bg-light-subtle bg-opacity-25 pt-1 pb-2 rounded-4 mt-4">
			Sul momento, <span class="text-primary-emphasis">ormai abbiamo imparato!</span>
		</p>

		<hr class="mt-5 mb-5" />

		<div class="row justify-content-center">
			<div class="col-auto">
				<h2 class="shadow px-5 pt-1 pb-1 rounded bg-primary bg-opacity-10">
					Anticipatario Andata <strong class="text-danger-emphasis">(NO)</strong>:
				</h2>
			</div>
		</div>
		{@render tripTable(viaggio.andata.anticipatario, '')}

		<div class="row justify-content-center mt-4">
			<div class="col-auto">
				<h2 class="shadow px-5 pt-1 pb-1 rounded bg-primary bg-opacity-10">
					Anticipatario Ritorno <strong class="text-danger-emphasis">(NO)</strong>:
				</h2>
			</div>
		</div>
		{@render tripTable(viaggio.ritorno.anticipatario, '')}
	</div>
</div>

<style>
	.row.rounded-5,
	.rounded-4 {
		border-radius: var(--radius-card) !important;
	}

	.fa-bus {
		color: var(--color-bus) !important;
	}
	.fa-train {
		color: var(--color-train) !important;
	}
	.fa-ship {
		color: var(--color-ship) !important;
	}
</style>
