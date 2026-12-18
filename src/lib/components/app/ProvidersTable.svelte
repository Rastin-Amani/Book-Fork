<script lang="ts">
	import LoaderCircle from "@lucide/svelte/icons/loader-circle";
	import { apiRequest, errorMessage, showToast } from "$lib/client";

	type Connection = {
		id: string;
		name: string;
		base_url: string | null;
		billing_mode: string;
		enabled: boolean;
	};
	type Row = Connection & {
		testing: boolean;
		testResult: { ok: boolean; status: string; message: string } | null;
		keyOpen: boolean;
		keyValue: string;
		savingKey: boolean;
		busy: boolean;
	};

	let {
		connections = [],
		baseUrl = "/app/providers"
	}: { connections?: Connection[]; baseUrl?: string; csrfToken?: string } = $props();

	// svelte-ignore state_referenced_locally
	let rows = $state<Row[]>(
		connections.map((connection) => ({
			...connection,
			testing: false,
			testResult: null,
			keyOpen: false,
			keyValue: "",
			savingKey: false,
			busy: false
		}))
	);

	async function testRow(index: number) {
		const row = rows[index];
		if (!row || row.testing) return;
		rows[index] = { ...row, testing: true };
		try {
			const result = await apiRequest<{
				ok?: boolean;
				result?: { ok: boolean; status: string; message: string };
			}>(`${baseUrl}/${row.id}/test`, { body: new FormData() });
			rows[index] = { ...rows[index], testing: false, testResult: result.data?.result ?? null };
		} catch (caught) {
			const message = errorMessage(caught);
			rows[index] = {
				...rows[index],
				testing: false,
				testResult: { ok: false, status: "error", message }
			};
			showToast(message, "error");
		}
	}

	async function saveKey(index: number) {
		const row = rows[index];
		if (!row || row.savingKey) return;
		if (!row.keyValue.trim()) {
			showToast("API key is required.", "error");
			return;
		}
		rows[index] = { ...row, savingKey: true };
		try {
			const data = new FormData();
			data.set("api_key", row.keyValue);
			const result = await apiRequest<{ ok?: boolean; connection?: Connection }>(
				`${baseUrl}/${row.id}/credential`,
				{ body: data }
			);
			const updated = result.data?.connection;
			rows[index] = {
				...rows[index],
				...(updated ?? {}),
				keyValue: "",
				keyOpen: false,
				savingKey: false
			};
			showToast("API key saved.", "success");
		} catch (caught) {
			const message = errorMessage(caught);
			rows[index] = { ...rows[index], savingKey: false };
			showToast(message, "error");
		}
	}

	async function toggleRow(index: number) {
		const row = rows[index];
		if (!row || row.busy) return;
		rows[index] = { ...row, busy: true };
		try {
			const result = await apiRequest<{ ok?: boolean; connection?: Connection }>(
				`${baseUrl}/${row.id}/toggle`,
				{ body: new FormData() }
			);
			const enabled = result.data?.connection?.enabled ?? !row.enabled;
			rows[index] = { ...rows[index], enabled, busy: false };
		} catch (caught) {
			const message = errorMessage(caught);
			rows[index] = { ...rows[index], busy: false };
			showToast(message, "error");
		}
	}

	async function removeRow(index: number) {
		const row = rows[index];
		if (!row || row.busy) return;
		if (!window.confirm("Delete this provider?")) return;
		rows[index] = { ...row, busy: true };
		try {
			await apiRequest(`${baseUrl}/${row.id}/delete`, { body: new FormData() });
			rows = rows.filter((item) => item.id !== row.id);
			showToast("Provider deleted.", "success");
		} catch (caught) {
			rows[index] = { ...rows[index], busy: false };
			showToast(errorMessage(caught), "error");
		}
	}
</script>

<div class="bf-card">
	<div class="bf-table-wrap">
		<table class="bf-table">
			<thead>
				<tr>
					<th>Name</th>
					<th class="hidden md:table-cell">Base URL</th>
					<th class="hidden sm:table-cell">Billing</th>
					<th>Status</th>
					<th><span class="sr-only">Actions</span></th>
				</tr>
			</thead>
			<tbody>
				{#each rows as row, index (row.id)}
					<tr id={`provider-${row.id}`}>
						<td class="font-medium">{row.name}</td>
						<td class="hidden max-w-[18rem] truncate font-mono text-xs text-muted-foreground md:table-cell">
							{row.base_url || "—"}
						</td>
						<td class="hidden sm:table-cell">
							{#if row.billing_mode === "own_api"}
								<span class="bf-badge">Your API</span>
							{:else}
								<span class="bf-badge is-info">Managed</span>
							{/if}
						</td>
						<td>
							{#if row.enabled}
								<span class="bf-status-dot is-on">Enabled</span>
							{:else}
								<span class="bf-status-dot is-off">Disabled</span>
							{/if}
						</td>
						<td>
							<div class="actions">
								{#if row.testResult}
									<span
										class={`bf-test-result ${row.testResult.ok ? "is-ok" : "is-fail"}`}
										title={row.testResult.message}
									>
										<span class="dot" aria-hidden="true"></span>{row.testResult.status}
									</span>
								{/if}
								<button
									type="button"
									class="btn-bf btn-bf-ghost bf-btn-xs"
									disabled={row.testing}
									onclick={() => testRow(index)}
								>
									{#if row.testing}
										<LoaderCircle class="size-3 bf-spin" strokeWidth={1.8} />
									{/if}
									Test
								</button>
								<button
									type="button"
									class="btn-bf btn-bf-ghost bf-btn-xs"
									onclick={() => (rows[index] = { ...rows[index], keyOpen: !row.keyOpen })}
								>
									Key
								</button>
								<button
									type="button"
									class="btn-bf btn-bf-ghost bf-btn-xs"
									disabled={row.busy}
									onclick={() => toggleRow(index)}
								>
									{row.enabled ? "Disable" : "Enable"}
								</button>
								<button
									type="button"
									class="btn-bf btn-bf-ghost btn-bf-danger bf-btn-xs"
									disabled={row.busy}
									onclick={() => removeRow(index)}
								>
									Delete
								</button>
							</div>
						</td>
					</tr>
					{#if row.keyOpen}
						<tr>
							<td colspan="5" style="background:var(--muted);padding:0.65rem 1rem">
								<form
									class="flex flex-wrap items-center gap-2"
									onsubmit={(event) => {
										event.preventDefault();
										void saveKey(index);
									}}
								>
									<input
										class="bf-input bf-input-mono"
										style="width:min(20rem,70vw);min-height:2rem;padding:0.3rem 0.55rem"
										type="password"
										name="api_key"
										autocomplete="new-password"
										placeholder="New API key"
										aria-label="New API key"
										required
										bind:value={rows[index].keyValue}
									/>
									<button
										type="submit"
										class="btn-bf btn-bf-primary bf-btn-xs"
										disabled={row.savingKey}
									>
										{#if row.savingKey}
											<LoaderCircle class="size-3 bf-spin" strokeWidth={1.8} />
										{/if}
										Save
									</button>
								</form>
							</td>
						</tr>
					{/if}
				{/each}
			</tbody>
		</table>
	</div>
</div>
