<script lang="ts">
	import Check from "@lucide/svelte/icons/check";
	import List from "@lucide/svelte/icons/list";
	import LoaderCircle from "@lucide/svelte/icons/loader-circle";
	import { apiRequest, errorMessage, showToast } from "$lib/client";

	type Segment = {
		id: string;
		source_text: string;
		translated_text: string;
		status: string;
	};
	type Row = Segment & {
		draft: string;
		approved: boolean;
		saving: boolean;
		error: string;
	};

	let {
		jobId,
		segments = [],
		updateBase = "",
		csrfToken = ""
	}: {
		jobId: string;
		segments?: Segment[];
		updateBase?: string;
		csrfToken?: string;
	} = $props();

	// svelte-ignore state_referenced_locally
	let rows = $state<Row[]>(
		segments.map((segment) => ({
			...segment,
			draft: segment.translated_text || "",
			approved: segment.status === "validated",
			saving: false,
			error: ""
		}))
	);
	const base = $derived(updateBase || `/app/translations/${jobId}/segments/`);

	async function saveRow(index: number) {
		const row = rows[index];
		if (!row || row.saving) return;
		rows[index] = { ...row, saving: true, error: "" };
		try {
			const data = new FormData();
			data.set("translated_text", row.draft);
			if (row.approved) data.set("approve", "1");
			data.set("csrf_token", csrfToken);
			const result = await apiRequest<{ ok?: boolean; segment?: Segment }>(`${base}${row.id}`, {
				body: data
			});
			const updated = result.data?.segment;
			rows[index] = {
				...rows[index],
				saving: false,
				status: updated?.status ?? rows[index].status,
				translated_text: updated?.translated_text ?? rows[index].draft,
				approved: (updated?.status ?? rows[index].status) === "validated"
			};
			showToast("Segment saved.", "success");
		} catch (caught) {
			const message = errorMessage(caught);
			rows[index] = { ...rows[index], saving: false, error: message };
			showToast(message, "error");
		}
	}
</script>

{#if rows.length === 0}
	<div class="bf-card">
		<div class="bf-empty">
			<span class="bf-icon-box"><List class="size-5" strokeWidth={1.7} /></span>
			<h2 class="bf-empty-title">Nothing to review yet</h2>
			<p class="bf-empty-text">
				Segments appear here once the worker starts producing translations.
			</p>
		</div>
	</div>
{:else}
	<div class="bf-review-list">
		{#each rows as row, index (row.id)}
			<div id={`segment-${row.id}`} class="bf-review-card">
				<div class="bf-review-source">
					<p class="bf-review-label">Original</p>
					<p class="bf-review-text">{row.source_text}</p>
				</div>
				<form
					class="bf-review-form"
					onsubmit={(event) => {
						event.preventDefault();
						void saveRow(index);
					}}
				>
					<p class="bf-review-label" style="margin-bottom:0">Translation</p>
					<textarea
						class="bf-textarea"
						name="translated_text"
						rows="3"
						aria-label="Translation"
						bind:value={rows[index].draft}
					></textarea>
					<div class="bf-review-meta">
						<button
							type="submit"
							class="btn-bf btn-bf-primary bf-btn-sm"
							disabled={rows[index].saving}
						>
							{#if rows[index].saving}
								<LoaderCircle class="size-3.5 bf-spin" strokeWidth={1.8} />
							{/if}
							Save
						</button>
						<label class="bf-check">
							<input type="checkbox" bind:checked={rows[index].approved} /> Approved
						</label>
						{#if row.status === "validated"}
							<span class="bf-validated">
								<Check class="size-3.5" strokeWidth={2.2} /> validated
							</span>
						{:else}
							<span class="bf-mono" style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.06em"
								>{row.status}</span
							>
						{/if}
					</div>
					{#if row.error}
						<p class="bf-field-error" role="alert">{row.error}</p>
					{/if}
				</form>
			</div>
		{/each}
	</div>
{/if}
