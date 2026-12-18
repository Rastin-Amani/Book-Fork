<script lang="ts">
	import ChevronRight from "@lucide/svelte/icons/chevron-right";
	import LogOut from "@lucide/svelte/icons/log-out";
	import MenuIcon from "@lucide/svelte/icons/menu";
	import Plus from "@lucide/svelte/icons/plus";
	import X from "@lucide/svelte/icons/x";
	import * as Sheet from "$lib/components/ui/sheet";

	type NavItem = { label: string; href: string; active?: boolean };

	let {
		navItems = [],
		email = "",
		csrfToken = "",
		initialOpen = false
	}: {
		navItems?: NavItem[];
		email?: string;
		csrfToken?: string;
		initialOpen?: boolean;
	} = $props();

	// svelte-ignore state_referenced_locally
	let open = $state(initialOpen);

	const initial = $derived((email || "?").slice(0, 1).toUpperCase());
</script>

<Sheet.Root bind:open>
	<Sheet.Trigger>
		{#snippet child({ props })}
			<button
				{...props}
				type="button"
				class="nav-icon-btn nav-burger lg:hidden"
				aria-label="Open menu"
			>
				<MenuIcon class="size-5" strokeWidth={1.8} />
			</button>
		{/snippet}
	</Sheet.Trigger>
	<Sheet.Content
		side="right"
		showCloseButton={false}
		class="mobile-sheet w-[min(23rem,92vw)] gap-0 border-s border-border bg-background p-0 sm:max-w-[23rem]"
	>
		<div class="bf-mobile-head">
			<Sheet.Title class="bf-mobile-title">
				<span class="brand-seal" aria-hidden="true">
					<svg viewBox="3 3 26 26" fill="currentColor">
						<path
							d="M5,4 H10 V15.25 A1.75,1.75 0 0 0 13.5,15.25 V4 H18.5 V15.25 A1.75,1.75 0 0 0 22,15.25 V4 H27 V26 Q27,28 25,28 H7 Q5,28 5,26 Z"
						/>
					</svg>
				</span>
				Book Fork
			</Sheet.Title>
			<Sheet.Description class="sr-only">Workspace navigation</Sheet.Description>
			<button
				type="button"
				class="nav-icon-btn"
				style="border: 1px solid var(--border); color: var(--foreground);"
				aria-label="Close menu"
				onclick={() => (open = false)}
			>
				<X class="size-4" strokeWidth={1.9} />
			</button>
		</div>

		<nav class="mobile-sheet-nav" aria-label="Primary">
			<ul class="grid gap-0.5">
				{#each navItems as item, index (item.href)}
					<li>
						<a
							href={item.href}
							class={`mobile-nav-link ${item.active ? "is-active" : ""}`}
							aria-current={item.active ? "page" : undefined}
							onclick={() => (open = false)}
						>
							<span class="mobile-nav-index" aria-hidden="true"
								>{String(index + 1).padStart(2, "0")}</span
							>
							<span>{item.label}</span>
							<ChevronRight
								class={`ms-auto size-4 ${item.active ? "text-primary" : "opacity-35"}`}
								strokeWidth={1.8}
							/>
						</a>
					</li>
				{/each}
			</ul>

			{#if email}
				<div class="bf-mobile-account">
					<div class="bf-mobile-account-card">
						<span class="bf-avatar" aria-hidden="true">{initial}</span>
						<div class="min-w-0 flex-1">
							<p class="bf-menu-email">{email}</p>
							<p class="bf-menu-note">Signed in</p>
						</div>
					</div>
					<div class="grid grid-cols-3 gap-0.5">
						<a href="/app/settings" class="mobile-sheet-links" style="margin:0;padding:0;border:0">
							<span class="mobile-nav-link" style="padding:0.55rem 0.5rem;font-size:0.8125rem"
								>Settings</span
							>
						</a>
					</div>
				</div>
			{/if}
		</nav>

		<div class="mobile-sheet-actions">
			<a href="/app/translations/new" class="btn-bf btn-bf-primary w-full justify-between" onclick={() => (open = false)}>
				<span>New translation</span>
				<Plus class="size-4" strokeWidth={2} />
			</a>
			{#if email}
				<form method="post" action="/auth/logout" data-enhance-form>
					<input type="hidden" name="csrf_token" value={csrfToken} />
					<button type="submit" class="btn-bf btn-bf-outline w-full justify-between">
						<span>Log out</span>
						<LogOut class="size-4 opacity-65" strokeWidth={1.8} />
					</button>
				</form>
			{/if}
		</div>
	</Sheet.Content>
</Sheet.Root>
