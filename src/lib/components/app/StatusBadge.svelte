<script lang="ts">
	let { status = "" }: { status?: string | null } = $props();

	const SUCCESS = new Set([
		"completed",
		"validated",
		"approved",
		"active",
		"enabled",
		"connected",
		"paid",
		"fulfilled"
	]);
	const ERROR = new Set(["failed", "error", "cancelled", "forbidden", "disabled", "refunded"]);
	const WARNING = new Set(["partially_paid", "review", "awaiting_payment", "archived"]);
	const INFO = new Set([
		"queued",
		"preparing",
		"parsing",
		"segmenting",
		"translating",
		"finalizing",
		"cancelling",
		"draft",
		"pending",
		"running",
		"in_progress"
	]);

	const raw = $derived((status ?? "unknown").toLowerCase());
	const label = $derived(raw.replaceAll("_", " "));
	const tone = $derived(
		SUCCESS.has(raw)
			? "is-success"
			: ERROR.has(raw)
				? "is-error"
				: WARNING.has(raw)
					? "is-warning"
					: INFO.has(raw)
						? "is-info"
						: ""
	);
</script>

<span class={`bf-badge ${tone}`}>{label}</span>
