import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			adapter: adapter({ precompress: true, fallback: '404.html' }),
			prerender: {
				// Fail the build on broken internal links or dead anchors
				// instead of shipping them with only a console warning.
				handleHttpError: ({ path, referrer, message }) => {
					throw new Error(`Broken link while prerendering: ${message} - ${path} (referenced from ${referrer})`);
				},
				handleMissingId: ({ path, id, referrers, message }) => {
					throw new Error(
						`Missing anchor while prerendering: ${message} - ${id} in ${path} (referenced from ${referrers})`
					);
				}
			},
			paths: { origin: 'https://anonymousgca.eu' }
		})
	],
	server: {
		warmup: {
			clientFiles: ['./src/routes/+layout.svelte', './src/routes/+page.svelte']
		}
	},
	optimizeDeps: {
		include: ['bootstrap/dist/css/bootstrap.min.css']
	},
	build: {
		cssMinify: 'lightningcss',
		target: 'esnext'
	}
});
