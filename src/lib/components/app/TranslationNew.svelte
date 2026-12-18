<script lang="ts">
	import Activity from "@lucide/svelte/icons/activity";
	import LoaderCircle from "@lucide/svelte/icons/loader-circle";
	import Play from "@lucide/svelte/icons/play";
	import { apiRequest, errorMessage, showToast } from "$lib/client";

	type Estimate = {
		words: number;
		pages: number;
		blocks: number;
		price: number;
		currency: string;
		billing_mode: string;
		provider_connection: string;
		model_identifier: string;
	};

	let {
		csrfToken = "",
		estimateUrl = "/app/translations/estimate",
		createUrl = "/app/translations",
		formId = "translate-form"
	}: {
		csrfToken?: string;
		estimateUrl?: string;
		createUrl?: string;
		formId?: string;
	} = $props();

	let estimate = $state<Estimate | null>(null);
	let error = $state("");
	let loadingEstimate = $state(false);
	let submitting = $state(false);

	function formElement(): HTMLFormElement | null {
		return document.getElementById(formId) as HTMLFormElement | null;
	}

	function formData(): FormData {
		const form = formElement();
		return form ? new FormData(form) : new FormData();
	}

	async function runEstimate() {
		if (loadingEstimate) return;
		loadingEstimate = true;
		error = "";
		try {
			const data = formData();
			const result = await apiRequest<{ ok?: boolean; estimate?: Estimate }>(estimateUrl, {
				body: data
			});
			if (!result.data?.estimate) throw new Error("Could not estimate this book.");
			estimate = result.data.estimate;
		} catch (caught) {
			estimate = null;
			error = errorMessage(caught);
		} finally {
			loadingEstimate = false;
		}
	}

	async function submitTranslation() {
		if (submitting) return;
		submitting = true;
		error = "";
		try {
			const data = formData();
			if (!data.get("csrf_token") && csrfToken) data.set("csrf_token", csrfToken);
			const result = await apiRequest<{ ok?: boolean; redirect?: string }>(createUrl, {
				body: data
			});
			const redirect = result.data?.redirect;
			if (typeof redirect === "string" && redirect) {
				window.location.assign(redirect);
				return;
			}
			showToast("Translation started.", "success");
		} catch (caught) {
			error = errorMessage(caught);
			showToast(error, "error");
		} finally {
			submitting = false;
		}
	}

	$effect(() => {
		const form = formElement();
		if (!form) return;
		const onSubmit = (event: SubmitEvent) => {
			event.preventDefault();
			void submitTranslation();
		};
		form.addEventListener("submit", onSubmit);
		return () => form.removeEventListener("submit", onSubmit);
	});
</script>

<div class="bf-estimate-aside">
	<div class="bf-card bf-card-pad">
		<h2 class="bf-estimate-title">Run this translation</h2>
		<p class="bf-lead" style="margin-top:0.5rem;font-size:0.8125rem">
			Estimate the book first, then start. Your configuration is used exactly as shown.
		</p>
		<div class="bf-stack-sm" style="margin-top:1rem">
			<button
				type="button"
				class="btn-bf btn-bf-outline w-full"
				disabled={loadingEstimate}
				onclick={runEstimate}
			>
				{#if loadingEstimate}
					<LoaderCircle class="size-4 bf-spin" strokeWidth={1.8} />
					Estimating…
				{:else}
					<Activity class="size-4" strokeWidth={1.8} />
					Estimate
				{/if}
			</button>
			<button
				type="button"
				class="btn-bf btn-bf-primary w-full"
				disabled={submitting}
				onclick={submitTranslation}
			>
				{#if submitting}
					<LoaderCircle class="size-4 bf-spin" strokeWidth={1.8} />
					Starting…
				{:else}
					<Play class="size-4" strokeWidth={1.8} />
					Start translation
				{/if}
			</button>
		</div>
	</div>

	{#if error}
		<div class="bf-alert is-error" role="alert">
			<span>{error}</span>
		</div>
	{/if}

	{#if estimate}
		<div class="bf-estimate-card">
			<div class="bf-estimate-head">
				<span class="bf-icon-box bf-icon-box-sm"><Activity class="size-4" strokeWidth={1.8} /></span>
				<h2 class="bf-estimate-title">Estimated book</h2>
			</div>
			<dl class="bf-estimate-grid">
				<div>
					<dt>Source words</dt>
					<dd>~ {estimate.words}</dd>
				</div>
				<div>
					<dt>Estimated pages</dt>
					<dd>~ {estimate.pages}</dd>
				</div>
				<div>
					<dt>Provider</dt>
					<dd>{estimate.provider_connection || "Auto"}</dd>
				</div>
				<div>
					<dt>Model</dt>
					<dd class="font-mono text-[0.78rem]">{estimate.model_identifier || "auto"}</dd>
				</div>
			</dl>
			<div class="bf-estimate-foot">
				{#if estimate.billing_mode === "own_api"}
					<p class="flex flex-wrap items-center gap-2">
						<span class="bf-badge">Your own API</span>
						Free with your key — no Book Fork charge.
					</p>
				{:else}
					<p>
						Book price
						<span class="bf-price ms-1">${Math.round(estimate.price)}</span>
						<span class="bf-mono ms-1">{estimate.currency}</span>
					</p>
					<p class="bf-price-note">
						Flat per book up to 1,000 pages{estimate.blocks > 1
							? ` · ${estimate.blocks} blocks for this book`
							: ""}.
					</p>
				{/if}
				<p class="bf-price-note" style="opacity:0.75">Estimates are approximate and may vary with content.</p>
			</div>
		</div>
	{/if}
</div>
