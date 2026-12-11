<script>
	import InsubriaDay from '#lib/components/InsubriaDay.svelte';
	import { viaggio } from '#lib/insubria/mercoledi.js';
</script>

<InsubriaDay
	title="Mercoledì: orari traghetto, treno e autobus"
	{viaggio}
	showAndataNormale={false}
	midNote="Nessuna lezione? Per ora..."
/>
