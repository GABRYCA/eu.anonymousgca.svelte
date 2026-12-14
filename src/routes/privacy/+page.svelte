<script>
	import LegalPage from '#lib/components/LegalPage.svelte';
	import * as legalDocument from '#lib/legal/privacy.js';
</script>

<LegalPage doc={legalDocument} current="privacy" />
