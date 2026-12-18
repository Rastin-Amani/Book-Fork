<script lang="ts">
	import X from "@lucide/svelte/icons/x";

	type Toast = { id: number; message: string; type: "info" | "success" | "error" };

	let toasts = $state<Toast[]>([]);
	let nextId = 0;

	function dismiss(id: number) {
		toasts = toasts.filter((toast) => toast.id !== id);
	}

	$effect(() => {
		const onShow = (event: Event) => {
			const detail = (event as CustomEvent).detail as
				| { message?: unknown; type?: unknown }
				| undefined;
			const message = typeof detail?.message === "string" ? detail.message.trim() : "";
			if (!message) return;
			const type =
				detail?.type === "error" ? "error" : detail?.type === "success" ? "success" : "info";
			const id = ++nextId;
			toasts = [...toasts, { id, message, type }];
			setTimeout(() => dismiss(id), 4200);
		};
		window.addEventListener("show-toast", onShow);
		return () => window.removeEventListener("show-toast", onShow);
	});
</script>

<div class="bf-toast-root" aria-live="polite">
	{#each toasts as toast (toast.id)}
		<div class={`bf-toast is-${toast.type}`} role={toast.type === "error" ? "alert" : "status"}>
			<span class="bf-toast-dot" aria-hidden="true"></span>
			<p class="bf-toast-text">{toast.message}</p>
			<button
				type="button"
				class="bf-toast-close"
				aria-label="Dismiss"
				onclick={() => dismiss(toast.id)}
			>
				<X class="size-3.5" strokeWidth={2} />
			</button>
		</div>
	{/each}
</div>
