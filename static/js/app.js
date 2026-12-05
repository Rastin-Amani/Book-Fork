// Book Fork client bootstrap.
// Responsibilities: inject the CSRF header into HTMX requests and surface
// HTMX error responses as toasts. No application logic belongs here.

document.body.addEventListener("htmx:configRequest", (event) => {
  const meta = document.querySelector('meta[name="csrf-token"]');
  if (meta && meta.content) {
    event.detail.headers["X-CSRF-Token"] = meta.content;
  }
});

document.body.addEventListener("htmx:responseError", (event) => {
  const status = event.detail.xhr.status;
  // Dispatch on window: the toast listens via @show-toast.window, and a
  // non-bubbling custom event on body would never reach it.
  window.dispatchEvent(
    new CustomEvent("show-toast", {
      detail: { message: `Request failed (${status}).`, type: "error" },
    })
  );
});

// Umami: pageviews are the tracker's job (it patches history.pushState, which
// HTMX boosted navigation uses). This block only strips the one-shot signup
// marker, mounts the recorder on production hosts, and forwards server-confirmed
// events. Analytics must never break the page: every path is best-effort.
(function () {
  const config = document.getElementById("umami-config");
  if (!config) return;

  const privacyOptOut =
    navigator.doNotTrack === "1" ||
    window.doNotTrack === "1" ||
    Boolean(navigator.globalPrivacyControl);
  // The tracker calls this before every send. Returning false drops the event.
  window.umamiBeforeSend = function (type, payload) {
    return privacyOptOut ? false : payload;
  };

  const domains = (config.dataset.domains || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const hostAllowed = domains.length === 0 || domains.includes(location.hostname);

  function track(name, data) {
    try {
      if (!name || !window.umami || typeof window.umami.track !== "function") return;
      if (data && Object.keys(data).length) window.umami.track(name, data);
      else window.umami.track(name);
    } catch (error) {
      /* Analytics is best-effort; a blocked script must not surface. */
    }
  }

  // A brand-new OAuth account lands on /app?welcome=1. Strip the flag before
  // the deferred tracker reads the URL, so the pageview and the event agree.
  let signupCompleted = false;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get("welcome") === "1") {
      url.searchParams.delete("welcome");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      signupCompleted = true;
    }
  } catch (error) {
    /* Ignore a malformed location; tracking simply stays off. */
  }

  // Session replay + heatmaps: not on previews, not for DNT/GPC visitors.
  if (hostAllowed && !privacyOptOut && config.dataset.recorderUrl) {
    const recorder = document.createElement("script");
    recorder.id = "umami-recorder";
    recorder.defer = true;
    recorder.src = config.dataset.recorderUrl;
    recorder.dataset.websiteId = config.dataset.websiteId;
    document.head.appendChild(recorder);
  }

  function trackMarkedElements(root) {
    const scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll("[data-analytics-event]").forEach((element) => {
      const name = element.dataset.analyticsEvent;
      if (!name) return;
      const onceKey = element.dataset.analyticsOnce;
      if (onceKey) {
        try {
          if (localStorage.getItem(onceKey)) return;
          localStorage.setItem(onceKey, "1");
        } catch (error) {
          /* Storage may be blocked; fire once per page view instead. */
        }
      }
      track(name);
    });
  }

  window.addEventListener(
    "load",
    () => {
      if (signupCompleted) track("signup_completed");
      trackMarkedElements(document);
    },
    { once: true }
  );

  // Mutations return an `analytics-event` HX-Trigger entry: {name, data}.
  document.addEventListener("analytics-event", (event) => {
    const detail = event.detail || {};
    track(detail.name, detail.data);
  });

  // Paid invoice markers can arrive through an HTMX fragment swap.
  document.addEventListener("htmx:afterSettle", (event) => {
    trackMarkedElements(event.detail.elt || document);
  });
})();

