export const load = async ({}) => {
	return {
		// Legacy page: kept reachable by direct link, excluded from search
		// indexes (same intent as robots.txt Disallow and the sitemap).
		index: false,
		title: 'Gallery - AnonymousGCA',
		description: 'Gallery page of AnonymousGCA.',
		keywords: 'AnonymousGCA, Gallery, Art, AI, Dall-E'
	};
};
