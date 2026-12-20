<script>
	import { onMount } from 'svelte';
	import { scrollAnimation } from '#lib/actions/scrollAnimation.js';
	import { fromAction } from 'svelte/attachments';

	let exams = $state([]);
	let currentExam = $state({
		name: '',
		cfu: '',
		grade: '',
		hasLode: false
	});

	// Stats
	let totalCfu = $derived(exams.reduce((sum, exam) => sum + exam.cfu, 0));
	let totalLode = $derived(exams.filter((exam) => exam.hasLode).length);
	let weightedSum = $derived(exams.reduce((sum, exam) => sum + exam.grade * exam.cfu, 0));
	let currentAverage = $derived(totalCfu > 0 ? weightedSum / totalCfu : 0);
	let baseScore = $derived(currentAverage > 0 ? (currentAverage * 110) / 30 : 0);
	let lodeBonus = $derived(totalLode * 0.33);
	// The final score is the base score plus the lode bonus, as documented below.
	let currentFinalScore = $derived(baseScore + lodeBonus);
	let currentCanBeLode = $derived(baseScore >= 110);
	let remainingCfu = $derived(Math.max(0, 180 - totalCfu));
	let maxProjectedSum = $derived(weightedSum + remainingCfu * 30);
	let maxProjectedAverage = $derived(maxProjectedSum / Math.max(180, totalCfu));
	let maxProjectedBase = $derived((maxProjectedAverage * 110) / 30);

	// Calculate estimated remaining exams (assuming average 6 CFU per exam)
	let averageCfuPerExam = $derived(exams.length > 0 && totalCfu > 0 ? totalCfu / exams.length : 6);
	let estimatedRemainingExams = $derived(
		remainingCfu > 0 && averageCfuPerExam > 0 ? Math.ceil(remainingCfu / averageCfuPerExam) : 0
	);
	let maxPossibleLode = $derived(totalLode + estimatedRemainingExams);
	let maxFinalScore = $derived(maxProjectedBase + maxPossibleLode * 0.33);
	let canReach110Lode = $derived(maxProjectedBase >= 110);
	let minProjectedSum = $derived(weightedSum + remainingCfu * 18);
	let minProjectedAverage = $derived(minProjectedSum / Math.max(180, totalCfu));
	let minProjectedBase = $derived((minProjectedAverage * 110) / 30);
	let minFinalScore = $derived(minProjectedBase + lodeBonus);
	let minCanReach110Lode = $derived(minProjectedBase >= 110);

	// Form validation: whole CFU between 1 and 30, whole grade between 18 and 30.
	let isFormValid = $derived(
		currentExam.name.trim() !== '' &&
			Number.isInteger(Number(currentExam.cfu)) &&
			Number(currentExam.cfu) >= 1 &&
			Number(currentExam.cfu) <= 30 &&
			Number.isInteger(Number(currentExam.grade)) &&
			Number(currentExam.grade) >= 18 &&
			Number(currentExam.grade) <= 30
	);

	// Only persist after the saved exams have been loaded, so the initial empty
	// state can never overwrite them regardless of mount/effect ordering.
	let loaded = $state(false);

	/**
	 * Keep only well-formed exam entries from untrusted persisted JSON.
	 * @param {unknown} value
	 * @returns {{id: string, name: string, cfu: number, grade: number, hasLode: boolean}[]}
	 */
	function sanitizeExams(value) {
		if (!Array.isArray(value)) return [];
		const seen = new Set();
		const clean = [];
		for (const entry of value) {
			if (!entry || typeof entry !== 'object') continue;
			const cfu = Number(entry.cfu);
			const grade = Number(entry.grade);
			const name = typeof entry.name === 'string' ? entry.name.trim() : '';
			if (!name || !Number.isInteger(cfu) || cfu < 1 || cfu > 30) continue;
			if (!Number.isInteger(grade) || grade < 18 || grade > 30) continue;
			let id = typeof entry.id === 'string' || typeof entry.id === 'number' ? String(entry.id) : '';
			if (!id || seen.has(id)) id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${clean.length}`;
			seen.add(id);
			clean.push({ id, name, cfu, grade, hasLode: entry.hasLode === true && grade === 30 });
		}
		return clean;
	}

	onMount(() => {
		try {
			const savedExams = localStorage.getItem('university-exams');
			if (savedExams) exams = sanitizeExams(JSON.parse(savedExams));
		} catch {
			// Storage unavailable (private mode, blocked cookies): start empty.
		} finally {
			loaded = true;
		}
	});

	$effect(() => {
		if (!loaded) return;
		try {
			localStorage.setItem('university-exams', JSON.stringify(exams));
		} catch {
			// Quota or blocked storage: keep working in memory only.
		}
	});

	/**
	 * Adds a new exam to the list
	 * @param event
	 */
	function addExam(event) {
		event?.preventDefault();
		if (!isFormValid) return;

		const grade = Number(currentExam.grade);
		const newExam = {
			id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
			name: currentExam.name.trim(),
			cfu: Number(currentExam.cfu),
			grade,
			hasLode: currentExam.hasLode && grade === 30
		};

		exams = [...exams, newExam];

		// Reset form
		currentExam = {
			name: '',
			cfu: '',
			grade: '',
			hasLode: false
		};
	}

	/**
	 * Removes an exam by ID
	 * @param examId
	 */
	function removeExam(examId) {
		exams = exams.filter((exam) => exam.id !== examId);
	}

	/**
	 * Clears all exams from the list
	 */
	function clearAllExams() {
		if (confirm('Sei sicuro di voler cancellare tutti gli esami?')) {
			exams = [];
		}
	}

	/**
	 * Formats the score for display
	 * @param score
	 * @param canBeLode - whether this score can actually achieve "e lode"
	 */
	function formatScore(score, canBeLode = false) {
		if (score >= 110 && canBeLode) return '110 e lode';
		if (score >= 110) return '110';
		return Math.round(score * 100) / 100;
	}

	const cfuProgress = $derived(Math.min(100, (totalCfu / 180) * 100));
	const progressCircumference = 2 * Math.PI * 52;
	const progressOffset = $derived(progressCircumference - (cfuProgress / 100) * progressCircumference);
</script>

<div class="university-page">
	<div class="container-xxl mt-4 mt-md-5">
		<div class="row justify-content-center">
			<div class="col-12">
				<section
					class="page-hero text-center mb-4 mb-md-5"
					{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 350 }))}
				>
					<h1 class="university-title page-hero__title mb-3">Simulatore Laurea Università</h1>
					<p class="page-hero__lead mx-auto">
						Calcolatore e simulatore di media ponderata e voto di laurea finale. I dati restano solo sul tuo
						dispositivo.
					</p>

					<div class="hero-metrics" aria-label="Riepilogo rapido">
						<div class="cfu-ring" aria-hidden={totalCfu === 0}>
							<svg viewBox="0 0 120 120" class="cfu-ring__svg">
								<circle class="cfu-ring__track" cx="60" cy="60" r="52"></circle>
								<circle
									class="cfu-ring__value"
									cx="60"
									cy="60"
									r="52"
									stroke-dasharray={progressCircumference}
									stroke-dashoffset={progressOffset}
								></circle>
							</svg>
							<div class="cfu-ring__label">
								<span class="cfu-ring__num">{totalCfu}</span>
								<span class="cfu-ring__den">/180 CFU</span>
							</div>
						</div>
						<div class="hero-metric-cards">
							<div class="hero-metric-card">
								<span class="hero-metric-card__value">{exams.length}</span>
								<span class="hero-metric-card__label">Esami</span>
							</div>
							<div class="hero-metric-card">
								<span class="hero-metric-card__value text-accent">
									{totalCfu > 0 ? currentAverage.toFixed(2) : '—'}
								</span>
								<span class="hero-metric-card__label">Media</span>
							</div>
							<div class="hero-metric-card">
								<span class="hero-metric-card__value text-warning">{totalLode}</span>
								<span class="hero-metric-card__label">Lodi</span>
							</div>
						</div>
					</div>
				</section>

				<!-- Instructions Section -->
				<div class="col-12 mb-4" {@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 350 }))}>
					<div class="card border-custom bg-dark bg-opacity-75 info-panel">
						<div class="card-header bg-transparent border-bottom-0 pt-3">
							<h2 class="h5 mb-0">
								<i class="fas fa-info-circle me-2 text-accent" aria-hidden="true"></i>
								Informazioni Utili
							</h2>
						</div>
						<div class="card-body">
							<div class="row gy-3">
								<div class="col-12 col-md-6">
									<div class="info-section">
										<h3 class="h6 text-accent mb-2">
											<i class="fas fa-calculator me-2"></i>
											Media Ponderata (Italia)
										</h3>
										<p class="mb-0 text-light opacity-75">
											Calcoliamo la <strong>media ponderata</strong> secondo il sistema universitario italiano, nello specifico
											quello dell'Università degli Studi dell'Insubria.
										</p>
									</div>
								</div>
								<div class="col-12 col-md-6">
									<div class="info-section">
										<h3 class="h6 text-accent mb-2">
											<i class="fas fa-crown me-2"></i>
											Lode
										</h3>
										<p class="mb-0 text-light opacity-75">
											La nostra "lode" vale come un normale <strong>30 </strong>, ma aggiunge
											<strong>0.33 punti bonus</strong>
											al voto finale (ogni singola lode aggiunge 0.33 punti indipendentemente dal peso dell'esame a livello
											di CFU).
										</p>
									</div>
								</div>
								<div class="col-12">
									<div class="info-section">
										<h3 class="h6 text-accent mb-2">
											<i class="fas fa-graduation-cap me-2"></i>
											Altri dettagli
										</h3>
										<p class="mb-2 text-light opacity-75">Alcuni dettagli (componenti dei calcoli):</p>
										<ul class="text-light opacity-75 mb-0 ps-3">
											<li><strong>Base:</strong> (Media Ponderata × 110) ÷ 30</li>
											<li><strong>Bonus Lodi:</strong> Numero di lodi × 0.33 punti</li>
											<li><strong>Massimo:</strong> 110 e lode (se base ≥ 110)</li>
											<li><strong>CFU Totali:</strong> 180 CFU</li>
										</ul>
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>

		<div class="row gy-4">
			<!-- Form (fade-up: vertical motion never pushes past the viewport edge,
                 unlike horizontal slides which caused x-overflow on mobile) -->
			<div
				class="col-12 col-lg-6"
				{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 350 }))}
			>
				<div class="card border-custom bg-dark bg-opacity-75 h-100">
					<div class="card-header bg-transparent border-bottom-0 pt-3">
						<h2 class="h4 mb-0">
							<i class="fas fa-plus-circle me-2 text-accent" aria-hidden="true"></i>
							Aggiungi Esame
						</h2>
					</div>
					<div class="card-body">
						<form onsubmit={addExam}>
							<div class="mb-3">
								<label for="examName" class="form-label fw-bold">
									<i class="fas fa-book me-2"></i>Esame
								</label>
								<input
									type="text"
									class="form-control form-control-custom"
									id="examName"
									bind:value={currentExam.name}
									placeholder="es. Matematica I"
									required
								/>
							</div>

							<div class="row">
								<div class="col-6">
									<label for="examCfu" class="form-label fw-bold">
										<i class="fas fa-weight-hanging me-2"></i>CFU
									</label>
									<input
										type="number"
										class="form-control form-control-custom"
										id="examCfu"
										bind:value={currentExam.cfu}
										min="1"
										max="30"
										placeholder="6"
										required
									/>
								</div>
								<div class="col-6">
									<label for="examGrade" class="form-label fw-bold">
										<i class="fas fa-star me-2"></i>Voto
									</label>
									<input
										type="number"
										class="form-control form-control-custom"
										id="examGrade"
										bind:value={currentExam.grade}
										min="18"
										max="30"
										placeholder="30"
										required
									/>
								</div>
							</div>

							<div class="mb-4 mt-3">
								<div class="form-check">
									<input
										class="form-check-input"
										type="checkbox"
										id="examLode"
										bind:checked={currentExam.hasLode}
										disabled={Number(currentExam.grade) !== 30}
									/>
									<label class="form-check-label fw-bold" for="examLode">
										<i class="fas fa-crown me-2 text-warning"></i>
										Con Lode (solo per voto 30)
									</label>
								</div>
							</div>

							<div class="d-grid">
								<button type="submit" class="btn btn-custom btn-lg" disabled={!isFormValid}>
									<i class="fas fa-plus me-2"></i>
									Aggiungi Esame
								</button>
							</div>
						</form>
					</div>
				</div>
			</div>

			<!-- Statistics (fade-up: see note above) -->
			<div
				class="col-12 col-lg-6"
				{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 350 }))}
			>
				<div class="card border-custom bg-dark bg-opacity-75 h-100">
					<div class="card-header bg-transparent border-bottom-0 pt-3">
						<h2 class="h4 mb-0">
							<i class="fas fa-chart-line me-2 text-accent" aria-hidden="true"></i>
							Statistiche
						</h2>
					</div>
					<div class="card-body">
						<div class="row gy-3">
							<div class="col-6">
								<div class="stat-card text-center">
									<div class="stat-value">{totalCfu}</div>
									<div class="stat-label">CFU Acquisiti</div>
									<small class="text-muted">su 180 totali</small>
								</div>
							</div>
							<div class="col-6">
								<div class="stat-card text-center">
									<div class="stat-value">{exams.length}</div>
									<div class="stat-label">Esami</div>
									<small class="text-muted">sostenuti</small>
								</div>
							</div>
							<div class="col-6">
								<div class="stat-card text-center">
									<div class="stat-value text-accent">{currentAverage.toFixed(2)}</div>
									<div class="stat-label">Media Ponderata</div>
									<small class="text-muted">su 30</small>
								</div>
							</div>
							<div class="col-6">
								<div class="stat-card text-center">
									<div class="stat-value text-warning">{totalLode}</div>
									<div class="stat-label">Lodi</div>
									<small class="text-muted">+{lodeBonus.toFixed(2)} bonus</small>
								</div>
							</div>
						</div>
						{#if totalCfu > 0}
							<div class="mt-4 pt-4 border-top border-custom rounded-3">
								<h3 class="h5 projection-title ms-3">
									<i class="fas fa-trophy me-2" aria-hidden="true"></i>
									Proiezione Voto di Laurea
								</h3>

								<div class="projection-section border-top-0 rounded-0">
									<div class="current-score-card mb-4">
										<div class="score-header">
											<i class="fas fa-chart-line me-2"></i>
											<span class="score-label">Voto Attuale</span>
										</div>
										<div class="score-value current-score">
											{formatScore(currentFinalScore, currentCanBeLode)}<span class="score-max">/110</span>
										</div>
										<div class="score-details">
											<small class="text-light opacity-75">
												Basato su {totalCfu} CFU completati
												{#if totalLode > 0}
													<br />Hai {totalLode} lod{totalLode === 1 ? 'e' : 'i'}
													(+{lodeBonus.toFixed(2)} punti)
												{/if}
											</small>
										</div>
									</div>

									{#if remainingCfu > 0}
										<div class="scenarios-grid">
											<div class="scenario-card best-scenario">
												<div class="scenario-header">
													<i class="fas fa-arrow-trend-up me-2"></i>
													<span class="scenario-label">Scenario Migliore</span>
												</div>
												<div class="scenario-score best-score">
													{formatScore(maxFinalScore, canReach110Lode)}<span class="score-max">/110</span>
												</div>
												<div class="scenario-details">
													<small>
														Tutti 30 nei restanti ~{estimatedRemainingExams} esami
														<br />Potenziali lodi: {maxPossibleLode}
														(+{(maxPossibleLode * 0.33).toFixed(2)} punti extra)
													</small>
												</div>
											</div>
											<div class="scenario-card worst-scenario">
												<div class="scenario-header">
													<i class="fas fa-arrow-trend-down me-2"></i>
													<span class="scenario-label">Scenario Peggiore</span>
												</div>
												<div class="scenario-score worst-score">
													{formatScore(minFinalScore, minCanReach110Lode)}<span class="score-max">/110</span>
												</div>
												<div class="scenario-details">
													<small>
														Tutti 18 nei restanti ~{estimatedRemainingExams} esami
														{#if totalLode > 0}
															<br />Con le tue {totalLode} lod{totalLode === 1 ? 'e' : 'i'}
															attuali
														{/if}
													</small>
												</div>
											</div>
										</div>
									{/if}
								</div>
							</div>
						{/if}
					</div>
				</div>
			</div>
		</div>

		<!-- Exams -->
		{#if exams.length > 0}
			<div class="row mt-4">
				<div class="col-12" {@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 350 }))}>
					<div class="card border-custom bg-dark bg-opacity-75">
						<div
							class="card-header bg-transparent border-bottom-0 pt-3 d-flex justify-content-between align-items-center"
						>
							<h2 class="h4 mb-0">
								<i class="fas fa-list me-2 text-accent" aria-hidden="true"></i>
								I Tuoi Esami ({exams.length})
							</h2>
							<button class="btn btn-outline-danger btn-sm" onclick={clearAllExams}>
								<i class="fas fa-trash me-2"></i>
								Cancella Tutti
							</button>
						</div>
						<div class="card-body p-0">
							<div class="table-responsive p-2">
								<table class="table table-dark table-hover mb-0 exams-table">
									<thead class="table-header">
										<tr>
											<th scope="col" class="exam-name-col">
												<i class="fas fa-book me-2"></i>Esame
											</th>
											<th scope="col" class="text-center cfu-col">
												<i class="fas fa-weight-hanging me-2"></i>CFU
											</th>
											<th scope="col" class="text-center grade-col">
												<i class="fas fa-star me-2"></i>Voto
											</th>
											<th scope="col" class="text-center lode-col">
												<i class="fas fa-crown me-2"></i>Lode
											</th>
											<th scope="col" class="text-center weight-col">
												<i class="fas fa-calculator me-2"></i>Peso
											</th>
											<th scope="col" class="text-center actions-col">
												<i class="fas fa-cog me-2"></i>Azioni
											</th>
										</tr>
									</thead>
									<tbody>
										{#each exams as exam (exam.id)}
											<tr class="exam-row">
												<td class="exam-name fw-bold">{exam.name}</td>
												<td class="text-center">
													<span class="cfu-badge">{exam.cfu}</span>
												</td>
												<td class="text-center">
													<span
														class="grade-badge grade-{exam.grade >= 27
															? 'excellent'
															: exam.grade >= 24
																? 'good'
																: 'passing'}"
													>
														{exam.grade}
													</span>
												</td>
												<td class="text-center lode-cell">
													{#if exam.hasLode}
														<i class="fas fa-crown lode-icon" aria-hidden="true"></i>
														<span class="visually-hidden">con lode</span>
													{:else}
														<span class="no-lode">-</span>
													{/if}
												</td>
												<td class="text-center weight-cell">
													<span class="weight-value">{exam.grade * exam.cfu}</span>
												</td>
												<td class="text-center">
													<button
														class="btn btn-delete"
														onclick={() => removeExam(exam.id)}
														aria-label={`Rimuovi esame ${exam.name}`}
													>
														<i class="fas fa-trash" aria-hidden="true"></i>
													</button>
												</td>
											</tr>
										{/each}
									</tbody>
								</table>
							</div>
						</div>
					</div>
				</div>
			</div>
		{/if}

		<!-- Disclaimer -->
		<div class="row mt-4">
			<div class="col-12">
				<div
					class="disclaimer-section text-center"
					{@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up', duration: 350 }))}
				>
					<small class="text-muted disclaimer-text">
						<i class="fas fa-exclamation-triangle me-1"></i>
						I calcoli e le proiezioni mostrate sono puramente indicativi e possono contenere errori. Non si assumono responsabilità
						per eventuali inesattezze o differenze rispetto ai calcoli ufficiali dell'ateneo. Nessun genere di informazione
						sui dati inseriti viene salvata o condivisa, lo strumento funziona totalmente sul dispositivo dell'utente finale.
					</small>
				</div>
			</div>
		</div>
	</div>
</div>

<style>
	.university-page {
		/* Guard against any residual horizontal overflow on narrow
           viewports (e.g. pre-animation reveal offsets). */
		overflow-x: hidden;
		overflow-x: clip;
	}

	.bg-dark {
		background-color: var(--surface) !important;
	}

	.hero-metrics {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 1.25rem 1.75rem;
		margin-top: 1.75rem;
	}

	.cfu-ring {
		position: relative;
		width: 7.5rem;
		height: 7.5rem;
		flex-shrink: 0;
	}

	.cfu-ring__svg {
		width: 100%;
		height: 100%;
		transform: rotate(-90deg);
	}

	.cfu-ring__track,
	.cfu-ring__value {
		fill: none;
		stroke-width: 8;
	}

	.cfu-ring__track {
		stroke: var(--line);
	}

	.cfu-ring__value {
		stroke: var(--azure);
		stroke-linecap: round;
		transition: stroke-dashoffset 0.6s var(--ease-out-expo);
	}

	.cfu-ring__label {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		line-height: 1.1;
	}

	.cfu-ring__num {
		font-size: 1.45rem;
		font-weight: 800;
		color: var(--text-color-light);
	}

	.cfu-ring__den {
		font-size: 0.72rem;
		color: var(--text-soft);
		margin-top: 0.15rem;
	}

	.hero-metric-cards {
		display: flex;
		flex-wrap: wrap;
		gap: 0.65rem;
		justify-content: center;
	}

	.hero-metric-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		min-width: 5.5rem;
		padding: 0.7rem 0.9rem;
		border-radius: var(--radius-card);
		border: 1px solid var(--azure-line);
		background: var(--surface);
	}

	.hero-metric-card__value {
		font-size: 1.25rem;
		font-weight: 800;
		line-height: 1.1;
	}

	.hero-metric-card__label {
		margin-top: 0.2rem;
		font-size: 0.78rem;
		color: var(--text-soft);
	}

	.info-panel {
		box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
	}

	@media (prefers-reduced-motion: reduce) {
		.cfu-ring__value {
			transition: none;
		}
	}
</style>
