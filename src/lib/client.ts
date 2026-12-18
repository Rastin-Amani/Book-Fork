// Small fetch/JSON client shared by the Svelte islands and enhanced forms.

export class ApiError extends Error {
	status: number;

	constructor(message: string, status: number) {
		super(message);
		this.name = "ApiError";
		this.status = status;
	}
}

export function csrfToken(): string {
	const meta = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]');
	return meta?.content ?? "";
}

export function showToast(message: string, type: "info" | "success" | "error" = "info"): void {
	window.dispatchEvent(new CustomEvent("show-toast", { detail: { message, type } }));
}

/** Forward a server-confirmed analytics event to Umami, retrying briefly while
 * the deferred tracker script finishes loading. Analytics is best-effort. */
export function trackEvent(
	name: string,
	data?: Record<string, unknown>,
	retries = 24
): void {
	if (!name) return;
	const umami = (window as Window & {
		umami?: { track: (event: string, payload?: Record<string, unknown>) => void };
	}).umami;
	try {
		if (umami && typeof umami.track === "function") {
			if (data && Object.keys(data).length) umami.track(name, data);
			else umami.track(name);
			return;
		}
	} catch {
		/* Analytics must never break the page. */
	}
	if (retries > 0) {
		setTimeout(() => trackEvent(name, data, retries - 1), 125);
	}
}

export function consumeAnalyticsHeader(response: Response): void {
	const raw = response.headers.get("X-Analytics-Event");
	if (!raw) return;
	try {
		const payload = JSON.parse(raw) as { name?: unknown; data?: Record<string, unknown> };
		if (typeof payload.name === "string") {
			trackEvent(payload.name, payload.data);
		}
	} catch {
		/* Ignore malformed headers. */
	}
}

export type ApiResponse<T = Record<string, unknown>> = {
	data: T | null;
	response: Response;
};

export async function apiRequest<T = Record<string, unknown>>(
	url: string,
	options: {
		method?: string;
		body?: FormData | URLSearchParams | string | null;
		headers?: Record<string, string>;
	} = {}
): Promise<ApiResponse<T>> {
	const headers = new Headers(options.headers ?? {});
	headers.set("Accept", "application/json");
	headers.set("X-Requested-With", "fetch");
	const token = csrfToken();
	if (token) headers.set("X-CSRF-Token", token);

	const method = (options.method ?? "POST").toUpperCase();
	let response: Response;
	try {
		response = await fetch(url, {
			method,
			body: method === "GET" || method === "HEAD" ? undefined : (options.body ?? new FormData()),
			headers,
			credentials: "same-origin"
		});
	} catch {
		throw new ApiError("Network error. Check your connection and try again.", 0);
	}

	consumeAnalyticsHeader(response);

	let data: unknown = null;
	const contentType = response.headers.get("content-type") ?? "";
	if (contentType.includes("application/json")) {
		try {
			data = await response.json();
		} catch {
			data = null;
		}
	}

	if (response.status === 401) {
		window.location.assign("/login");
		throw new ApiError("Your session expired. Sign in again.", 401);
	}
	if (!response.ok) {
		const record = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
		const message =
			typeof record.message === "string" && record.message
				? record.message
				: `Request failed (${response.status}).`;
		throw new ApiError(message, response.status);
	}
	return { data: (data as T | null) ?? null, response };
}

export function errorMessage(error: unknown): string {
	if (error instanceof Error && error.message) return error.message;
	return "Something went wrong. Please try again.";
}
