<script>
	import LegalPage from '#lib/components/LegalPage.svelte';
	import * as legalDocument from '#lib/legal/cookies.js';
</script>

<LegalPage doc={legalDocument} current="cookies" />
