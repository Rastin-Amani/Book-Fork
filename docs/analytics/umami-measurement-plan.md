# Umami measurement plan

## Purpose

One question drives this setup: **where do interested readers stop moving — on
the marketing site, on the journal, at signup, before their first translation,
or before a managed book is paid for?**

The marketing site (`bookfork.space`), the journal (`bookfork.space/blog`) and
the product app (`app.bookfork.space`) share one website entity so a visitor who
reads a post, opens pricing and later signs in is one journey rather than three
silos.

## Website model

- Website: **Bookfork** (`d57e95de-fac6-42ff-b9cd-852f972020e3`)
- Tracker: `https://metrics.rastin.cloud/script.js` (self-hosted Umami)
- Recorder: `https://metrics.rastin.cloud/recorder.js`
- Tracked hosts: `bookfork.space`, `www.bookfork.space`, `app.bookfork.space`
  (`data-domains` allow-list)
- Excluded: localhost, preview and staging hosts

The journal is a WordPress theme served under `bookfork.space/blog`, so its
pageviews are naturally part of the same entity. No separate website is needed.

Self-hosted Book Fork installs send nothing: with `UMAMI_WEBSITE_ID` empty the
tracker is not rendered and no event is emitted.

## Tracker and privacy

- Cookieless pageviews and events; no cross-site identifier.
- `data-do-not-track="true"` and `data-before-send`: Do Not Track and Global
  Privacy Control visitors send nothing.
- Session replay and heatmaps are enabled, sampled at **15%**, with
  `maskLevel=strict` and `maxDuration=300000` ms.
- Blocked from replay/heatmaps website-wide:
  `#provider-form, #translate-form, .review-segment-form,
  form[hx-post="/app/glossaries"], form[hx-post^="/app/glossaries/"],
  form[action^="/admin/"], form[hx-post^="/admin/"]`.
  Provider keys, uploaded documents, review edits, glossaries and admin records
  never enter a replay.
- The privacy policy discloses analytics, replay and heatmaps, and the DNT/GPC
  behaviour.

## Event dictionary

All names are lowercase `snake_case` and under Umami's 50-character limit.

| Event | Fires when | Source | Safe properties | Decision it supports |
| --- | --- | --- | --- | --- |
| `app_cta_click` | Visitor clicks a marketing or journal link that opens the app's signup | Client, `data-umami-event` | `placement` (`nav`, `mobile_nav`, `hero`, `pricing_hero`, `pricing`, `cta_band`, `split`, `footer`, `footer_links`, `blog_header`, `blog_footer`, `blog_footer_links`, `blog_cta_band`) | Which pages and placements create account intent |
| `app_login_click` | Returning visitor opens the app login | Client, `data-umami-event` | `placement` (same set) | Whether acquisition pages also serve returning users |
| `signup_completed` | PocketBase created a brand-new account during the OAuth callback | Client, `?welcome=1` marker stripped by `app.js` | — | Is login converting into new accounts? |
| `translation_created` | A translation job was created successfully (queued or awaiting payment) | Client, HX-Trigger on `POST /app/translations` | `billing` (`own_api`, `managed`), `quality` (profile id or `default`) | Do new accounts start a first book? |
| `provider_connected` | A bring-your-own-model connection was saved | Client, HX-Trigger on `POST /app/providers` | `provider` (provider id) | Is the account ready to translate on its own key? |
| `translation_downloaded` | A finished translation file is downloaded | Client, `data-umami-event` on the job download links | `format` (`pdf`, `epub`, `default`) | Does a started book reach a delivered result? |
| `checkout_started` | A managed-book checkout was created and the browser is sent to Gumroad | Client, HX-Trigger on the invoice checkout route | — | Do activated users reach payment? |
| `purchase_completed` | A **provider-confirmed** paid invoice is rendered (free-allowance invoices excluded), once per invoice per browser (local flag) | Client, marker in the invoice status fragment | — | Does activation turn into revenue? |

No emails, names, API keys, document titles/bodies, prompts, translations,
glossary terms, amounts or raw URLs are sent as properties. Payment success is
never inferred from a return URL; the invoice must already be reconciled as
paid.

## Goals

Saved in Umami and verified by reading them back through the API:

| Goal | Event |
| --- | --- |
| App CTA click | `app_cta_click` |
| App login click | `app_login_click` |
| Signup completed | `signup_completed` |
| Translation created | `translation_created` |
| Provider connected | `provider_connected` |
| Translation downloaded | `translation_downloaded` |
| Checkout started | `checkout_started` |
| Purchase completed | `purchase_completed` |

## Funnels

Saved in Umami and verified by reading them back through the API.

| Funnel | Ordered steps | Window | Question |
| --- | --- | --- | --- |
| Blog & marketing → Signup | `app_cta_click` → `signup_completed` | 7 days | Does a CTA on the marketing site or journal become a new account? |
| Pricing → Signup (EN) | path `/en/pricing` → `signup_completed` | 7 days | Does pricing create accounts or hesitation? |
| Signup → First translation | `signup_completed` → `translation_created` | 7 days | Where do new accounts stall before their first book? |
| First translation → Download | `translation_created` → `translation_downloaded` | 7 days | How many started books reach a result? |
| Bring your own key → Translation | `provider_connected` → `translation_created` | 7 days | Does connecting a provider lead to a first translation? |
| Activation → Paid | `translation_created` → `checkout_started` → `purchase_completed` | 30 days | Does a first translation convert to a paid managed book? |

Funnel path steps match one exact path in this Umami version. The pricing
funnel covers `/en/pricing`; duplicate it for `/es/`, `/ru/`, `/tr/` and `/hy/`
if locale-level comparison matters. Event-based funnels are locale-agnostic.

## Reports worth opening

- **Hostname** — marketing/journal vs app. App pageviews measure return usage,
  not acquisition.
- **Path and landing page** — which feature, comparison, use-case and journal
  posts bring people in.
- **Referrers and UTM source/medium/campaign** — which channels bring readers
  who act, not just traffic.
- **`app_cta_click` by `placement`** — which page and button does the selling.
- **Funnel step drop-off** — the leak the event taxonomy exists to find.
- **Retention on `translation_created`** once there are four or more weeks of
  data — the closest proxy for repeated product value.
- **Replays/heatmaps** only to explain a drop-off found in the numbers.

## Caveats

- Cookieless, anonymous sessions: shared networks merge visitors and a browser
  change splits one person in two. Treat counts as sessions, not people.
- Ad blockers drop the tracker, so event counts are a floor.
- DNT/GPC visitors are absent by design.
- Replays cover 15% of visits; a missing replay may simply not have been sampled.
- Blocked forms do not appear in heatmaps, so their interaction comes only from
  event counts.
- `purchase_completed` is a conversion signal, not the billing ledger. Gumroad
  sales and the invoice records remain the source of truth.
- Preview and localhost traffic is excluded; verify production after deploy.
- Small samples: do not compare placements or locales until each has enough
  events to make the difference meaningful.

## Validation checklist

1. Deploy all three surfaces; open `https://bookfork.space/en/` and
   `https://app.bookfork.space/login` with DevTools → Network.
2. Confirm `script.js` loads once and `recorder.js` loads only on production
   hosts with DNT/GPC off.
3. Confirm one pageview POST to `https://metrics.rastin.cloud/api/send`.
4. Click a marketing CTA: `app_cta_click` appears with the expected `placement`.
5. Click a journal CTA: `app_cta_click` with `blog_header`/`blog_footer`.
6. Sign in with a brand-new OAuth account: `signup_completed` appears and the
   address bar shows `/app` without `?welcome=1`.
7. Create a translation: `translation_created` appears with `billing`.
8. Download a completed result: `translation_downloaded` with `format`.
9. Save a provider connection: `provider_connected` once.
10. Start a checkout and complete a test sale: `checkout_started`, then
    `purchase_completed` after the invoice is reconciled paid. Refreshing does
    not repeat it in the same browser session.
11. Open Umami → Replays/Heatmaps: inputs masked, provider/upload/review/admin
    forms absent.
12. Confirm all eight goals and six funnels are present under Goals and Funnels.
