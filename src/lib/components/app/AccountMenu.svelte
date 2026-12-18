<script lang="ts">
	import CreditCard from "@lucide/svelte/icons/credit-card";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import LogOut from "@lucide/svelte/icons/log-out";
	import Plug from "@lucide/svelte/icons/plug";
	import Settings from "@lucide/svelte/icons/settings";
	import Shield from "@lucide/svelte/icons/shield";
	import * as DropdownMenu from "$lib/components/ui/dropdown-menu";

	let {
		email = "",
		csrfToken = "",
		initialOpen = false
	}: { email?: string; csrfToken?: string; initialOpen?: boolean } = $props();

	// svelte-ignore state_referenced_locally
	let open = $state(initialOpen);

	const links = [
		{ href: "/app/settings", label: "Settings", icon: Settings },
		{ href: "/app/settings/billing", label: "Billing", icon: CreditCard },
		{ href: "/app/providers", label: "Providers", icon: Plug },
		{ href: "/admin", label: "Admin", icon: Shield }
	];

	const initial = $derived((email || "?").slice(0, 1).toUpperCase());
</script>

<DropdownMenu.Root bind:open>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<button
				{...props}
				type="button"
				class="bf-account-trigger"
				aria-label="Account menu"
			>
				<span class="bf-avatar" aria-hidden="true">{initial}</span>
				<ChevronDown class="size-3.5 opacity-55" strokeWidth={2} />
			</button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" sideOffset={10} class="bf-menu">
		<div class="bf-menu-head">
			<p class="bf-menu-email">{email}</p>
			<p class="bf-menu-note">Signed in</p>
		</div>
		<DropdownMenu.Separator class="my-1 h-px bg-border" />
		{#each links as item (item.href)}
			<DropdownMenu.Item>
				{#snippet child({ props })}
					<a {...props} href={item.href} class="bf-menu-link">
						<item.icon class="size-4" strokeWidth={1.8} />
						{item.label}
					</a>
				{/snippet}
			</DropdownMenu.Item>
		{/each}
		<DropdownMenu.Separator class="my-1 h-px bg-border" />
		<form method="post" action="/auth/logout" data-enhance-form>
			<input type="hidden" name="csrf_token" value={csrfToken} />
			<button type="submit" class="bf-menu-link">
				<LogOut class="size-4" strokeWidth={1.8} />
				Log out
			</button>
		</form>
	</DropdownMenu.Content>
</DropdownMenu.Root>
