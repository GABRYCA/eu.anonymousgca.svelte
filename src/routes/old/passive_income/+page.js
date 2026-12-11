export const load = async ({}) => {
	return {
		// Legacy page: kept reachable by direct link, excluded from search
		// indexes (same intent as robots.txt Disallow and the sitemap).
		index: false,
		title: 'Passive Income - AnonymousGCA',
		description:
			"Passive Income ideas: There're many ways to get a passive income, my favourite one is to sell unused bandwidth.",
		keywords:
			'AnonymousGCA, Passive Income, EarnApp, Peer2Profit, IPRoyal, TraffMonetizer, HoneyGain, PacketStream, Bitping'
	};
};
