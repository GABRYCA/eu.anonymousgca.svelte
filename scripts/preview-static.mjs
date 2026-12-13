/**
 * Minimal static server for the Docker runtime image (primary hosting is
 * Cloudflare Pages). Serves the adapter-static output in build/ with the
 * semantics the site is built for:
 * - directory pages are stored as <route>/index.html (trailingSlash always),
 *   and a slash-less request redirects to the directory URL so relative
 *   asset and link paths resolve correctly;
 * - unknown paths serve the branded 404.html shell with a real 404 status
 *   (the SvelteKit router renders the error page client-side from there).
 *
 * No dependencies: Bun.file infers the MIME type from the extension.
 */

import { existsSync, statSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const BUILD = join(ROOT, 'build');
const PORT = Number(process.env.PORT ?? 3000);

function fileResponse(filePath, status = 200) {
	return new Response(Bun.file(filePath), { status });
}

const server = Bun.serve({
	port: PORT,
	hostname: '0.0.0.0',
	fetch(req) {
		const url = new URL(req.url);
		let pathname;
		try {
			pathname = decodeURIComponent(url.pathname);
		} catch {
			return new Response('Bad request', { status: 400 });
		}
		// Normalize and reject anything that would escape the build dir.
		const clean = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
		const target = join(BUILD, clean);

		if (existsSync(target) && statSync(target).isFile()) {
			return fileResponse(target);
		}

		const indexFile = join(target, 'index.html');
		if (existsSync(indexFile)) {
			if (!pathname.endsWith('/')) {
				return Response.redirect(new URL(`${pathname}/${url.search}`, url.origin), 301);
			}
			return fileResponse(indexFile);
		}

		const notFound = join(BUILD, '404.html');
		if (existsSync(notFound)) return fileResponse(notFound, 404);
		return new Response('Not found', { status: 404 });
	}
});

console.log(`Serving build/ on http://0.0.0.0:${server.port}`);
