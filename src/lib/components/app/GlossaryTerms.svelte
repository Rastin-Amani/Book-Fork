<script lang="ts">
	import LoaderCircle from "@lucide/svelte/icons/loader-circle";
	import Plus from "@lucide/svelte/icons/plus";
	import { apiRequest, errorMessage, showToast } from "$lib/client";

	type Term = {
		id: string;
		source_language: string;
		target_language: string;
		source_term: string;
		target_term: string;
		preferred: boolean;
		forbidden: boolean;
	};

	let {
		glossaryId,
		terms = []
	}: {
		glossaryId: string;
		terms?: Term[];
		csrfToken?: string;
	} = $props();

	// svelte-ignore state_referenced_locally
	let rows = $state<Term[]>(terms.map((term) => ({ ...term })));
	let deleting = $state<string>("");
	let adding = $state(false);
	let formError = $state("");
	let source_language = $state("en");
	let target_language = $state("fa");
	let source_term = $state("");
	let target_term = $state("");
	let preferred = $state(false);
	let forbidden = $state(false);

	async function addTerm() {
		if (adding) return;
		if (!source_language.trim() || !target_language.trim() || !source_term.trim() || !target_term.trim()) {
			formError = "Fill in both languages and both terms.";
			return;
		}
		adding = true;
		formError = "";
		try {
			const data = new FormData();
			data.set("source_language", source_language.trim());
			data.set("target_language", target_language.trim());
			data.set("source_term", source_term.trim());
			data.set("target_term", target_term.trim());
			if (preferred) data.set("preferred", "1");
			if (forbidden) data.set("forbidden", "1");
			const result = await apiRequest<{ ok?: boolean; term?: Term }>(
				`/app/glossaries/${glossaryId}/terms`,
				{ body: data }
			);
			if (result.data?.term) rows = [...rows, result.data.term];
			source_term = "";
			target_term = "";
			preferred = false;
			forbidden = false;
			showToast("Term added.", "success");
		} catch (caught) {
			const message = errorMessage(caught);
			formError = message;
			showToast(message, "error");
		} finally {
			adding = false;
		}
	}

	async function removeTerm(term: Term) {
		if (deleting) return;
		if (!window.confirm("Delete this term?")) return;
		deleting = term.id;
		try {
			await apiRequest(`/app/glossaries/${glossaryId}/terms/${term.id}/delete`, {
				body: new FormData()
			});
			rows = rows.filter((row) => row.id !== term.id);
			showToast("Term deleted.", "success");
		} catch (caught) {
			showToast(errorMessage(caught), "error");
		} finally {
			deleting = "";
		}
	}
</script>

<div class="bf-stack">
	<div class="bf-card">
		<div class="bf-table-wrap">
			<table class="bf-table">
				<thead>
					<tr>
						<th class="hidden sm:table-cell">Source</th>
						<th class="hidden sm:table-cell">Target</th>
						<th>Term</th>
						<th>Translation</th>
						<th class="hidden sm:table-cell">Flags</th>
						<th><span class="sr-only">Actions</span></th>
					</tr>
				</thead>
				<tbody>
					{#if rows.length === 0}
						<tr>
							<td colspan="6" class="cell-empty">No terms yet. Add the first one below.</td>
						</tr>
					{/if}
					{#each rows as term (term.id)}
						<tr id={`term-${term.id}`}>
							<td class="hidden font-mono text-xs uppercase sm:table-cell">{term.source_language}</td>
							<td class="hidden font-mono text-xs uppercase sm:table-cell">{term.target_language}</td>
							<td class="font-medium">{term.source_term}</td>
							<td class="font-medium">{term.target_term}</td>
							<td class="hidden sm:table-cell">
								<div class="bf-term-flags">
									{#if term.preferred}<span class="bf-badge is-info">preferred</span>{/if}
									{#if term.forbidden}<span class="bf-badge is-error">forbidden</span>{/if}
								</div>
							</td>
							<td class="text-end">
								<button
									type="button"
									class="btn-bf btn-bf-ghost btn-bf-danger bf-btn-xs"
									disabled={deleting === term.id}
									aria-label="Delete term"
									onclick={() => removeTerm(term)}
								>
									Delete
								</button>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>

	<form
		class="bf-card bf-inline-form"
		onsubmit={(event) => {
			event.preventDefault();
			void addTerm();
		}}
	>
		<h2>Add a term</h2>
		<div class="bf-form-grid bf-form-grid-2">
			<label>
				<span class="bf-label">Source language</span>
				<input class="bf-input bf-input-mono" name="source_language" placeholder="en" bind:value={source_language} required />
			</label>
			<label>
				<span class="bf-label">Target language</span>
				<input class="bf-input bf-input-mono" name="target_language" placeholder="fa" bind:value={target_language} required />
			</label>
			<label>
				<span class="bf-label">Source term</span>
				<input class="bf-input" name="source_term" placeholder="source term" bind:value={source_term} required />
			</label>
			<label>
				<span class="bf-label">Target term</span>
				<input class="bf-input" name="target_term" placeholder="target term" bind:value={target_term} required />
			</label>
		</div>
		{#if formError}
			<p class="bf-field-error" role="alert">{formError}</p>
		{/if}
		<div class="flex flex-wrap items-center gap-5">
			<label class="bf-check"><input type="checkbox" bind:checked={preferred} /> Preferred</label>
			<label class="bf-check"><input type="checkbox" bind:checked={forbidden} /> Forbidden</label>
			<button type="submit" class="btn-bf btn-bf-primary bf-btn-sm ms-auto" disabled={adding}>
				{#if adding}
					<LoaderCircle class="size-3.5 bf-spin" strokeWidth={1.8} />
				{:else}
					<Plus class="size-3.5" strokeWidth={2} />
				{/if}
				Add term
			</button>
		</div>
	</form>
</div>
