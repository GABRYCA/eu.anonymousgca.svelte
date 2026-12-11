import * as sitemap from 'super-sitemap/sveltekit';

export const prerender = true;

export const GET = async () => {
	const res = await sitemap.response({
		origin: 'https://anonymousgca.eu',
		excludeRoutePatterns: [/^\/old(\/|$)/]
	});
	// The site uses trailingSlash 'always' (see the root layout), so sitemap
	// locs must carry the trailing slash to match the canonical URLs.
	const xml = (await res.text()).replace(/<loc>([^<]+)<\/loc>/g, (match, loc) =>
		loc.endsWith('/') ? match : `<loc>${loc}/</loc>`
	);
	return new Response(xml, { headers: res.headers });
};
