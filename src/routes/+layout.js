export const prerender = true;

// Directory-style URLs (/contacts/ instead of /contacts): with the default
// relative asset paths, links only resolve correctly from the exact URL the
// page was built for, and a trailing-slash URL would point every relative
// link one level too deep. trailingSlash 'always' emits index.html files
// so the served URL and the relative paths always agree. Canonicals and
// the sitemap derive from the pathname, so they follow automatically.
export const trailingSlash = 'always';

export const load = async ({ url }) => {
	return {
		title: 'AnonymousGCA - Official',
		twitter: true,
		openGraph: true,
		schemaOrg: true,
		locale: 'en_US',
		description:
			'AnonymousGCA - Web Developer, Mobile Developer, Full-Stack Developer, Graduate in Computer Science, SvelteKit enthusiast',
		siteName: 'AnonymousGCA - Official',
		socials: [
			'https://github.com/GABRYCA',
			'https://www.linkedin.com/in/gabriele-caretti-046408270/',
			'https://www.youtube.com/@anonymousgca5331',
			'https://www.reddit.com/u/AnonymousGCA',
			'https://discord.gg/RSp2CSuMny',
			'https://ud.me/anonymousgca.crypto'
		],
		//imageURL: `${url.origin}/favicon.webp`,
		//logo: `${url.origin}/favicon.webp`,
		imageURL: `https://avatars.githubusercontent.com/u/39743848?v=4`,
		logo: `https://avatars.githubusercontent.com/u/39743848?v=4`,
		author: 'AnonymousGCA',
		name: 'AnonymousGCA',
		canonical: 'https://anonymousgca.eu' + url.pathname,
		keywords:
			'AnonymousGCA, Developer, Web Development, App Development, Svelte, SvelteKit, Graduate in Computer Science'
	};
};
