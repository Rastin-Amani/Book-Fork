<script lang="ts">
	import Download from "@lucide/svelte/icons/download";
	import LoaderCircle from "@lucide/svelte/icons/loader-circle";
	import RefreshCw from "@lucide/svelte/icons/refresh-cw";
	import { apiRequest, errorMessage, showToast } from "$lib/client";
	import StatusBadge from "./StatusBadge.svelte";

	type DownloadItem = { format: string; label: string; url: string };
	type Job = {
		id: string;
		status: string;
		progress: number;
		completed_segments: number;
		total_segments: number;
		failed_segments: number;
		error_message: string | null;
		active: boolean;
		invoice_id: string | null;
		downloads: DownloadItem[];
		status_url: string;
		cancel_url: string;
		retry_url: string;
	};

	let { job, csrfToken = "" }: { job: Job; csrfToken?: string } = $props();

	// svelte-ignore state_referenced_locally
	let current = $state<Job>({ ...job });
	let busy = $state<"cancel" | "retry" | "">("");
	let actionError = $state("");

	const ACTIVE = new Set([
		"queued",
		"preparing",
		"parsing",
		"segmenting",
		"translating",
		"finalizing",
		"cancelling"
	]);
	const active = $derived(ACTIVE.has((current.status || "").toLowerCase()));
	const percent = $derived(Math.max(0, Math.min(100, Math.round(current.progress || 0))));


	$effect(() => {
		const status = current.status;
		if (!ACTIVE.has((status || "").toLowerCase())) return;
		const timer = setInterval(async () => {
			try {
				const result = await apiRequest<{ ok?: boolean; job?: Job }>(current.status_url, {
					method: "GET"
				});
				if (result.data?.job) current = { ...current, ...result.data.job };
			} catch {
				/* Keep polling through transient blips; the next tick retries. */
			}
		}, 2000);
		return () => clearInterval(timer);
	});

	async function act(kind: "cancel" | "retry") {
		if (busy) return;
		busy = kind;
		actionError = "";
		try {
			const url = kind === "cancel" ? current.cancel_url : current.retry_url;
			const result = await apiRequest<{ ok?: boolean; job?: Job }>(url, { body: new FormData() });
			if (result.data?.job) current = { ...current, ...result.data.job };
			showToast(kind === "cancel" ? "Cancellation requested." : "Retrying failed translation.", "success");
		} catch (caught) {
			const message = errorMessage(caught);
			actionError = message;
			showToast(message, "error");
		} finally {
			busy = "";
		}
	}
</script>

<input id="job-active" type="hidden" value={active ? "1" : "0"} />
<div class="bf-job-status">
	<div class="bf-job-status-head">
		<div class="bf-job-status-meta">
			<StatusBadge status={current.status} />
			<span>
				{current.completed_segments || 0}/{current.total_segments || 0} segments{#if current.failed_segments}
					· <span style="color:var(--destructive)">{current.failed_segments} failed</span>
				{/if}
			</span>
		</div>
		<span class="bf-job-percent">{percent}%</span>
	</div>

	<div class="bf-progress" aria-hidden="true">
		<span style={`width:${percent}%`}></span>
	</div>

	{#if current.status === "awaiting_payment"}
		<div class="bf-alert is-warning" role="status">
			<div>
				<p class="bf-alert-title">Payment required</p>
				<p class="bf-alert-body" style="margin-top:0.2rem">
					This managed book starts translating as soon as its payment is confirmed.
				</p>
				{#if current.invoice_id}
					<a
						class="btn-bf btn-bf-primary bf-btn-sm"
						style="margin-top:0.75rem"
						href={`/app/settings/billing/invoices/${current.invoice_id}`}
						>Complete payment</a
					>
				{/if}
			</div>
		</div>
	{/if}

	{#if current.error_message || actionError}
		<div class="bf-alert is-error" role="alert">
			<span>{current.error_message || actionError}</span>
		</div>
	{/if}

	<div class="bf-job-actions">
		{#if active}
			<button
				type="button"
				class="btn-bf btn-bf-outline bf-btn-sm"
				disabled={busy !== ""}
				onclick={() => act("cancel")}
			>
				{#if busy === "cancel"}
					<LoaderCircle class="size-3.5 bf-spin" strokeWidth={1.8} />
				{/if}
				Cancel
			</button>
		{/if}
		{#if (current.status || "").toLowerCase() === "failed"}
			<button
				type="button"
				class="btn-bf btn-bf-primary bf-btn-sm"
				disabled={busy !== ""}
				onclick={() => act("retry")}
			>
				<RefreshCw class={`size-3.5 ${busy === "retry" ? "bf-spin" : ""}`} strokeWidth={1.8} />
				Retry failed
			</button>
		{/if}
		{#each current.downloads as item (item.format)}
			<a
				class="btn-bf btn-bf-outline bf-btn-sm"
				href={item.url}
				download
				data-umami-event="translation_downloaded"
				data-umami-event-format={item.format}
			>
				<Download class="size-3.5" strokeWidth={1.8} />
				{item.label}
			</a>
		{/each}
	</div>
</div>
