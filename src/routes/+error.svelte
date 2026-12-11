<script>
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
</script>

<div class="error-page container-xxl">
	<p class="label">Error {page.status}</p>
	<h1 class="error-page__title">Page not found</h1>
	<p class="error-page__lead">
		The page you are looking for does not exist on this site. It may have been moved, or the address may contain a typo.
	</p>
	<a class="btn-plate btn-plate--solid" href={resolve('/')}>Back to the homepage</a>
</div>

<style>
	.error-page {
		padding-block: clamp(3rem, 10vw, 6rem);
		text-align: center;
	}

	.error-page__title {
		margin: 0.75rem 0 1rem;
		font-size: clamp(2rem, 6vw, 3.5rem);
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: -0.03em;
	}

	.error-page__lead {
		max-width: 36rem;
		margin: 0 auto 2rem;
		color: var(--ink-soft);
		line-height: 1.7;
	}
</style>
