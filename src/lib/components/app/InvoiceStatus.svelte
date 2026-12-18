<script lang="ts">
	import CreditCard from "@lucide/svelte/icons/credit-card";
	import LoaderCircle from "@lucide/svelte/icons/loader-circle";
	import RefreshCw from "@lucide/svelte/icons/refresh-cw";
	import { apiRequest, errorMessage, showToast } from "$lib/client";
	import StatusBadge from "./StatusBadge.svelte";

	type Invoice = {
		id: string;
		status: string;
		reference: string;
		amount: number;
		currency: string;
		provider: string;
		provider_reference?: string | null;
		paid_amount?: number | null;
		failure_reason?: string | null;
		checkout_url?: string | null;
	};

	let {
		invoice,
		billingEnabled = false,
		pollUrl = null,
		initialError = ""
	}: {
		invoice: Invoice;
		billingEnabled?: boolean;
		pollUrl?: string | null;
		initialError?: string;
		jobId?: string | null;
	} = $props();

	// svelte-ignore state_referenced_locally
	let inv = $state<Invoice>({ ...invoice });
	// svelte-ignore state_referenced_locally
	let error = $state(initialError);
	let busy = $state<"checkout" | "reconcile" | "">("");

	const OPEN = new Set(["pending", "awaiting_payment", "partially_paid", "review"]);
	const status = $derived((inv.status || "").toLowerCase());
	const isOpen = $derived(OPEN.has(status));

	$effect(() => {
		if (!isOpen || !pollUrl) return;
		const url = pollUrl;
		const timer = setInterval(async () => {
			try {
				const result = await apiRequest<{ ok?: boolean; invoice?: Invoice }>(url, {
					method: "GET"
				});
				if (result.data?.invoice) inv = { ...inv, ...result.data.invoice };
			} catch {
				/* Transient poll failure; retry on the next tick. */
			}
		}, 5000);
		return () => clearInterval(timer);
	});

	async function checkout() {
		if (busy) return;
		busy = "checkout";
		error = "";
		try {
			const result = await apiRequest<{ ok?: boolean; redirect?: string }>(
				`/app/settings/billing/invoices/${inv.id}/checkout`,
				{ body: new FormData() }
			);
			const redirect = result.data?.redirect;
			if (typeof redirect === "string" && redirect) {
				window.location.assign(redirect);
				return;
			}
			showToast("Checkout could not be opened.", "error");
		} catch (caught) {
			const message = errorMessage(caught);
			error = message;
			showToast(message, "error");
		} finally {
			busy = "";
		}
	}

	async function reconcile() {
		if (busy) return;
		busy = "reconcile";
		error = "";
		try {
			const result = await apiRequest<{
				ok?: boolean;
				invoice?: Invoice;
				error?: string | null;
			}>(`/app/settings/billing/invoices/${inv.id}/reconcile`, { body: new FormData() });
			if (result.data?.invoice) inv = { ...inv, ...result.data.invoice };
			error = result.data?.error ?? "";
			if (result.data?.error) showToast(result.data.error, "error");
			else showToast("Status checked.", "success");
		} catch (caught) {
			const message = errorMessage(caught);
			error = message;
			showToast(message, "error");
		} finally {
			busy = "";
		}
	}
</script>

<div id="invoice-status" class="bf-invoice-status">
	<div class="bf-invoice-top">
		<div class="bf-invoice-top-left">
			<StatusBadge status={inv.status} />
			<span class="bf-mono">{inv.reference}</span>
		</div>
		<span class="bf-invoice-amount">${Number(inv.amount).toFixed(2)}</span>
	</div>

	{#if error}
		<div class="bf-alert is-warning" role="alert">
			<p>{error}</p>
		</div>
	{/if}

	{#if inv.failure_reason && status !== "cancelled" && status !== "failed"}
		<p class="bf-invoice-copy" style="color:var(--warning)">{inv.failure_reason}</p>
	{/if}

	{#if status === "paid"}
		{#if inv.provider !== "free"}
			<span
				hidden
				data-analytics-event="purchase_completed"
				data-analytics-once={`purchase-${inv.id}`}
			></span>
		{/if}
		<div class="bf-alert is-success" role="status">
			<div>
				<p class="bf-alert-title">Payment confirmed</p>
				<p class="bf-alert-body" style="margin-top:0.2rem">
					{#if inv.provider === "free"}
						This book was covered by your free managed allowance.
					{:else}
						The book has been queued for translation.
					{/if}
				</p>
			</div>
		</div>
	{:else if status === "refunded"}
		<p class="bf-invoice-copy">
			This payment was refunded. A book already delivered stays available; no new book starts from
			this invoice.
		</p>
	{:else if status === "cancelled" || status === "failed"}
		<p class="bf-invoice-copy">This payment was {status}. Start a new translation to try again.</p>
	{:else if status === "review"}
		<div class="bf-alert" role="status">
			<p class="bf-alert-body">
				This payment needs a manual check. Support will confirm it; you will not be charged twice.
			</p>
		</div>
	{:else if status === "partially_paid"}
		<p class="bf-invoice-copy">
			Part of the amount has arrived (${Number(inv.paid_amount || 0).toFixed(2)} of ${Number(
				inv.amount
			).toFixed(2)}). The book starts translating once the full amount is confirmed.
		</p>
	{:else}
		<p class="bf-invoice-copy">
			{#if inv.checkout_url}
				Complete the payment on Gumroad, then come back. This page refreshes while Book Fork
				verifies the sale; success is shown only after that verification.
			{:else}
				Continue to Gumroad to pay for this book.
			{/if}
		</p>
	{/if}

	{#if isOpen}
		<div class="bf-invoice-actions">
			{#if billingEnabled}
				<button
					type="button"
					class="btn-bf btn-bf-primary bf-btn-sm"
					disabled={busy !== ""}
					onclick={checkout}
				>
					{#if busy === "checkout"}
						<LoaderCircle class="size-3.5 bf-spin" strokeWidth={1.8} />
					{:else}
						<CreditCard class="size-3.5" strokeWidth={1.8} />
					{/if}
					{inv.checkout_url ? "Reopen checkout" : "Continue to payment"}
				</button>
			{/if}
			<button
				type="button"
				class="btn-bf btn-bf-outline bf-btn-sm"
				disabled={busy !== ""}
				onclick={reconcile}
			>
				<RefreshCw class={`size-3.5 ${busy === "reconcile" ? "bf-spin" : ""}`} strokeWidth={1.8} />
				Check status
			</button>
		</div>
	{/if}
</div>
