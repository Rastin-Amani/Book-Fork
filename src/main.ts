import "./app.css";
import type { Component } from "svelte";
import { consumeAnalyticsHeader, csrfToken, trackEvent } from "$lib/client";

type IslandModule = { default: Component<any> };
type IslandName =
	| "toast"
	| "account-menu"
	| "mobile-nav"
	| "translation-new"
	| "job-status"
	| "review-segments"
	| "providers-table"
	| "glossary-terms"
	| "invoice-status";

// Each island is its own chunk, fetched only when its mount point exists.
// The server-rendered markup stays usable (native <details>, ordinary forms)
// until the chunk arrives.
const loaders: Record<IslandName, () => Promise<IslandModule>> = {
	toast: () => import("$lib/components/app/Toast.svelte"),
	"account-menu": () => import("$lib/components/app/AccountMenu.svelte"),
	"mobile-nav": () => import("$lib/components/app/MobileNav.svelte"),
	"translation-new": () => import("$lib/components/app/TranslationNew.svelte"),
	"job-status": () => import("$lib/components/app/JobStatus.svelte"),
	"review-segments": () => import("$lib/components/app/ReviewSegments.svelte"),
	"providers-table": () => import("$lib/components/app/ProvidersTable.svelte"),
	"glossary-terms": () => import("$lib/components/app/GlossaryTerms.svelte"),
	"invoice-status": () => import("$lib/components/app/InvoiceStatus.svelte")
};

const loaded = new Map<IslandName, Promise<IslandModule>>();
const mounted = new WeakSet<HTMLElement>();

function load(name: IslandName): Promise<IslandModule> {
	let pending = loaded.get(name);
	if (!pending) {
		pending = loaders[name]();
		loaded.set(name, pending);
	}
	return pending;
}

function parseProps(target: HTMLElement): Record<string, unknown> {
	try {
		return JSON.parse(target.dataset.props || "{}") as Record<string, unknown>;
	} catch {
		// A malformed island payload must never take the rest of the page down.
		return {};
	}
}

function hydrateOnce(target: HTMLElement, name: IslandName, extra: Record<string, unknown> = {}) {
	if (mounted.has(target)) return;
	mounted.add(target);
	void (async () => {
		try {
			const [mod, svelte] = await Promise.all([load(name), import("svelte")]);
			const props = { ...parseProps(target), ...extra };
			target.replaceChildren();
			svelte.mount(mod.default, { target, props });
		} catch (error) {
			console.error(`Failed to mount island "${name}"`, error);
		}
	})();
}

// Wait for at least one painted frame, then use idle time. Hydration chunks
// never compete with the first paint / LCP.
function afterPaint(callback: () => void) {
	if (typeof requestAnimationFrame === "function" && document.visibilityState === "visible") {
		requestAnimationFrame(() => requestAnimationFrame(callback));
	} else {
		setTimeout(callback, 0);
	}
}

function hydrateAfterPaint(
	target: HTMLElement,
	name: IslandName,
	extra: Record<string, unknown> = {}
) {
	afterPaint(() => {
		const idle = (
			window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }
		).requestIdleCallback;
		if (idle) {
			idle(() => hydrateOnce(target, name, extra), { timeout: 600 });
		} else {
			setTimeout(() => hydrateOnce(target, name, extra), 50);
		}
	});
}

// Menus ship a working native <details> fallback. Hover/focus preloads the
// chunk; activating the fallback replaces it with the Svelte menu/sheet in
// its open state.
function setupOverlayIsland(target: HTMLElement, name: IslandName) {
	const details = target.querySelector<HTMLDetailsElement>("details");
	if (!details) {
		hydrateOnce(target, name);
		return;
	}

	const mountFromFallback = () => hydrateOnce(target, name, { initialOpen: details.open });

	target.addEventListener(
		"pointerenter",
		(event) => {
			if ((event as PointerEvent).pointerType !== "mouse") return;
			void load(name).then(mountFromFallback, () => {});
		},
		{ passive: true }
	);
	target.addEventListener("pointerdown", () => void load(name).catch(() => {}), { passive: true });
	target.addEventListener("focusin", () => void load(name).catch(() => {}), { passive: true });
	details.addEventListener("toggle", () => {
		if (details.open) mountFromFallback();
	});
}

function initIslands(): void {
	for (const target of document.querySelectorAll<HTMLElement>("[data-island]")) {
		const name = target.dataset.island as IslandName | undefined;
		if (!name || !(name in loaders)) continue;

		if (name === "account-menu" || name === "mobile-nav") {
			setupOverlayIsland(target, name);
		} else {
			hydrateAfterPaint(target, name);
		}
	}
}

// ── Enhanced forms ─────────────────────────────────────────────────────────
// Ordinary forms keep working without JavaScript via 303 redirects. With JS,
// `form[data-enhance-form]` posts with the JSON fetch contract, forwards
// server analytics headers, shows error toasts and follows the JSON redirect.

function formErrorMessage(data: unknown, status: number): string {
	if (data && typeof data === "object") {
		const record = data as Record<string, unknown>;
		if (typeof record.message === "string" && record.message) return record.message;
		if (typeof record.error === "string" && record.error) return record.error;
	}
	return `Request failed (${status}).`;
}

async function enhanceSubmit(form: HTMLFormElement, event: SubmitEvent): Promise<void> {
	if (form.dataset.enhancing === "1") return;
	if (form.dataset.confirm && !window.confirm(form.dataset.confirm)) return;
	form.dataset.enhancing = "1";
	form.setAttribute("aria-busy", "true");

	const submitter = event.submitter;
	const data = new FormData(form);
	if (
		(submitter instanceof HTMLButtonElement || submitter instanceof HTMLInputElement) &&
		submitter.name
	) {
		data.append(submitter.name, submitter.value);
	}
	const token = csrfToken();
	if (token && !data.has("csrf_token")) data.set("csrf_token", token);

	const headers = new Headers({ Accept: "application/json", "X-Requested-With": "fetch" });
	if (token) headers.set("X-CSRF-Token", token);

	try {
		const response = await fetch(form.action || window.location.href, {
			method: (form.method || "POST").toUpperCase(),
			body: data,
			headers,
			credentials: "same-origin"
		});
		consumeAnalyticsHeader(response);

		if (response.status === 401) {
			window.location.assign("/login");
			return;
		}

		let payload: unknown = null;
		const contentType = response.headers.get("content-type") ?? "";
		if (contentType.includes("application/json")) {
			try {
				payload = await response.json();
			} catch {
				payload = null;
			}
		}

		if (!response.ok) {
			window.dispatchEvent(
				new CustomEvent("show-toast", {
					detail: { message: formErrorMessage(payload, response.status), type: "error" }
				})
			);
			return;
		}

		const record =
			payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
		if (record && record.ok === false) {
			window.dispatchEvent(
				new CustomEvent("show-toast", {
					detail: { message: formErrorMessage(payload, response.status), type: "error" }
				})
			);
			return;
		}

		const redirect = record && typeof record.redirect === "string" ? record.redirect : "";
		if (redirect) {
			window.location.assign(redirect);
			return;
		}

		// Successful mutation without a navigation target: refresh this view.
		window.location.reload();
	} catch {
		window.dispatchEvent(
			new CustomEvent("show-toast", {
				detail: {
					message: "Network error. Check your connection and try again.",
					type: "error"
				}
			})
		);
	} finally {
		delete form.dataset.enhancing;
		form.removeAttribute("aria-busy");
	}
}

function initForms(): void {
	document.addEventListener("submit", (event) => {
		const target = event.target;
		if (!(target instanceof HTMLFormElement)) return;
		if (!target.matches("form[data-enhance-form]")) return;
		if (event.defaultPrevented) return;
		event.preventDefault();
		void enhanceSubmit(target, event as SubmitEvent);
	});
}

// ── Analytics ──────────────────────────────────────────────────────────────
// One production-scoped tracker. The script tags live inert in
// <template id="umami-tags">; we inject them only on allowed hostnames for
// visitors who did not opt out (DNT/GPC). Server-confirmed events arrive as
// X-Analytics-Event headers forwarded by fetch calls or as data-analytics-event
// markers inserted by islands.

type UmamiWindow = Window & {
	umami?: { track: (event: string, payload?: Record<string, unknown>) => void };
	umamiBeforeSend?: (type: string, payload: unknown) => unknown;
};

function initAnalytics(): void {
	const config = document.getElementById("umami-config");
	if (!config) return;

	const privacyOptOut =
		navigator.doNotTrack === "1" ||
		(window as Window & { doNotTrack?: string }).doNotTrack === "1" ||
		Boolean((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl);

	(window as UmamiWindow).umamiBeforeSend = (_type, payload) =>
		privacyOptOut ? false : payload;

	const domains = (config.dataset.domains || "")
		.split(",")
		.map((value) => value.trim())
		.filter(Boolean);
	const hostAllowed = domains.length === 0 || domains.includes(location.hostname);

	// A brand-new OAuth account lands on /app?welcome=1. Strip the flag before
	// the tracker reads the URL so the pageview and signup event agree.
	let signupCompleted = false;
	try {
		const url = new URL(window.location.href);
		if (url.searchParams.get("welcome") === "1") {
			url.searchParams.delete("welcome");
			window.history.replaceState(null, "", url.pathname + url.search + url.hash);
			signupCompleted = true;
		}
	} catch {
		/* Ignore a malformed location; tracking simply stays off. */
	}

	const track = (name: string, retries = 80) => trackEvent(name, undefined, retries);

	function trackMarked(root: ParentNode): void {
		const nodes: Element[] = [];
		if (root instanceof Element && root.matches("[data-analytics-event]")) nodes.push(root);
		if ("querySelectorAll" in root) {
			nodes.push(...Array.from(root.querySelectorAll("[data-analytics-event]")));
		}
		for (const element of nodes) {
			if (!(element instanceof HTMLElement)) continue;
			if (element.dataset.analyticsTracked === "1") continue;
			const name = element.dataset.analyticsEvent;
			if (!name) continue;
			element.dataset.analyticsTracked = "1";
			const onceKey = element.dataset.analyticsOnce;
			if (onceKey) {
				try {
					if (localStorage.getItem(onceKey)) continue;
					localStorage.setItem(onceKey, "1");
				} catch {
					/* Storage may be blocked; fall back to once per page view. */
				}
			}
			track(name);
		}
	}

	if (hostAllowed && !privacyOptOut) {
		const template = document.getElementById("umami-tags");
		if (template instanceof HTMLTemplateElement) {
			const scripts = Array.from(template.content.querySelectorAll("script"));
			for (const source of scripts) {
				const script = document.createElement("script");
				for (const attribute of Array.from(source.attributes)) {
					script.setAttribute(attribute.name, attribute.value);
				}
				script.async = false;
				document.head.appendChild(script);
			}
			template.remove();
		}

		// Session replay + heatmaps: not on previews, not for DNT/GPC visitors.
		if (config.dataset.recorderUrl) {
			const recorder = document.createElement("script");
			recorder.id = "umami-recorder";
			recorder.defer = true;
			recorder.src = config.dataset.recorderUrl;
			if (config.dataset.websiteId) recorder.dataset.websiteId = config.dataset.websiteId;
			document.head.appendChild(recorder);
		}
	}

	if (signupCompleted) {
		const fire = () => track("signup_completed");
		if (document.readyState === "complete") fire();
		else window.addEventListener("load", fire, { once: true });
	}

	trackMarked(document);
	const observer = new MutationObserver((mutations) => {
		for (const mutation of mutations) {
			for (const node of mutation.addedNodes) {
				if (node.nodeType === Node.ELEMENT_NODE) trackMarked(node as Element);
			}
		}
	});
	if (document.body) {
		observer.observe(document.body, { childList: true, subtree: true });
	}
}

function init(): void {
	initAnalytics();
	initIslands();
	initForms();
}

if (document.readyState === "loading") {
	document.addEventListener(
		"readystatechange",
		() => {
			if (document.readyState !== "loading") init();
		},
		{ once: true }
	);
} else {
	init();
}
