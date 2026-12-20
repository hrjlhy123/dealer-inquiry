# Dealer Inquiry

The tool starts with one dealer homepage, follows new inventory links, selects a new vehicle and opens its detail page. Playwright fills the sales form and checks for an acknowledgement. It uses no LLM, fixed dealer routes or inventory API.

## Run

Use Node.js 22.13 or later and Chrome or Edge. Run `npm ci` first. If needed, install Chromium with `npx playwright-core install chromium`.

Run the following command with a homepage authorized for a live test. It can send a genuine sales inquiry. Replace the placeholder before running.

```sh
node scripts/inquire.js "https://YOUR-AUTHORIZED-DEALER"
```

The test profile uses Test Lead and the assessment contact details. The program looks up the dealer ZIP if needed. No further input is required. The optional `--allow-contact` flag permits contact linked to an inquiry, including a VIN-specific request for a text response. Use it only when the contact owner has authorized this. By default no consent box is selected. Only `--allow-contact --allow-inquiry-updates` together allow a required Dealer Tower checkbox with the recognized inquiry text-update notice. That separate permission must cover the notice. Optional marketing boxes and separate agreements remain untouched.

Progress goes to stderr and the JSON result goes to stdout. Exit 0 requires a successful form request and a new visible receipt. Exit 1 indicates that receipt was not confirmed. Exit 2 indicates invalid input. `submitted` records a request attempt. Do not retry an uncertain outcome.

Use `node scripts/inquire.js --inspect URL` to inspect only. This cannot earn a confirmed result. Run `npm test` for offline Chromium tests.

## Website compatibility

The tool reads the provider credit from each site. It ranks links already present in the page and falls back to generic discovery when the provider is unknown.

| Provider | Inventory and form handling |
| --- | --- |
| DealerOn | New inventory cards, vehicle-specific quote dialogs and filtering of price alerts |
| Dealer.com | Published widget links, vehicle metadata and embedded lead forms |
| Dealer Inspire | JSON-LD lists, visible vehicle links and inquiry dialogs |
| Fox Dealer | Responsive availability controls, active slide-out forms and a second model if no form opens |
| Overfuel | New inventory and vehicle detail links, public form configuration and availability drawers |
| Dealer Tower | Availability dialogs and separately authorized inquiry update notices |
| Dealer Alchemist | Published vehicle sitemaps, sale status checks and VIN-specific contact forms |

An automatic inquiry sends at most one contact-bearing request per invocation. A successful HTTP status alone cannot earn a receipt. The tool stops on access restrictions, missing permissions, mismatched vehicle identities and unverified submission destinations. Before sending an automatic test, the program atomically records a hash of the dealer domain in `.cache/inquiry-sent/`. A later run in the same installation stops with `duplicate` even if the response was lost. The ledger is local to that installation. Keep it across upgrades and check prior logs before testing from another machine. Inspection mode does not send requests with contact information or consume a claim.

## Form initialization update

After both live tests, I reproduced a compatibility problem with an offline sales form. The browser was blocking the form's initial POST. The updated workflow allows a limited set of same-origin preparation calls on the detail page before entering contact information. It waits for those calls and for delayed form controls. Only a single contact-bearing sales request can be dispatched per run. The optional `formSetup` output records preparation separately from the sales response. Inspection mode still blocks every POST.

Offline tests cover initialization, failed initialization, delayed dialogs, duplicate requests and HTTP 401. The original cause of the live failures remains unverified. The first live test of the updated workflow stopped before dispatch on all ten sites.

## Ranked screening

Seven provider adapters and a general page parser remain available to the single-homepage CLI. Before the ranked run, 55 distinct dealer domains in the assessment history had produced 19 confirmed website receipts. Ten came from Dealer Alchemist and nine from Overfuel. The ranked batch uses a narrower set of combinations that worked without additional permissions.

| Priority | Provider | Inquiry purpose |
| --- | --- | --- |
| 1 | Overfuel | Confirm availability |
| 2 | Dealer Alchemist | Check availability |
| 3 | Dealer Alchemist | Request a price |
| 4 | Dealer Alchemist | Vehicle contact |

Priority resolves competition between eligible sites. Ties follow input order. An inline form and a dialog are two ways to present a form. Both checks must see the same presentation. The procedure excludes prior assessment sites and VINs, consumes the local claim before the final click and never tries a different submission after that click. A failed trial, unrecognized route, changed vehicle, access refusal or missing permission stops the site.

The local runner used the project directory to narrow 96 candidates to 24 based on provider credits. Eleven passed the first inspection. A second inspection timed out at one site, leaving ten selected sites with the same provider. All ten displayed new acknowledgements. The [ranked report](live-results-9.md) and [screening log](live-results-9.json) record this selection. The test does not isolate the effect of the code from the effect of choosing sites. It does not establish an independent 10/10 pass rate.

## Live results

### Fixed third group in the README, December 20, 2026

**Four of ten sites confirmed receipt.** The ten domains were selected from historical inventory links before form inspection. None appeared in the earlier 45 sites. Seven use Dealer Alchemist, which accounted for all four receipts. All four used default settings. This group missed the five-receipt target.

Six sites had one sales dispatch each. Northwood Hyundai returned HTTP 401. Toyota of DeKalb timed out after dispatch. Both remain unconfirmed. The other four sites had no sales dispatch. No dealer was replaced or sent a second inquiry. See the [report](live-results-8.md) and [structured log](live-results-8.json).

For a standalone vehicle price dialog, `--allow-contact` also covers the recognized notice about the dealer collecting the supplied contact details. The tool checks that the dialog still belongs to the same VIN, chooses email and stops on separate agreements or validation errors. The website must still return a successful response and display a new acknowledgement.

### Checked forms

**Checked forms, December 20, 2026 • 9 confirmed receipts out of 10.** Each site received one submission attempt. Nine sites returned HTTP 200 and displayed a new acknowledgement. Toyota Marin timed out after dispatch. Its delivery status is unknown and it was never retried. No site returned HTTP 401 in this group.

The ten sites passed two read-only checks before selection. Six use Dealer Alchemist and four use Overfuel. The four Overfuel dealerships belong to Gregg Young. This group met the five-receipt threshold on a selected sample. The evaluator chooses an independent sample. See the [per-site results](live-results-7.md) and [timestamps and evidence](live-results-7.json). Avoid sending further tests to these sites. The archive excludes local duplicate-prevention records.

### Earlier Mixed platforms sample, v19

**Original Mixed platforms sample • 2 confirmed receipts out of 10.** The target was 5. One receipt came from Burien Toyota in this follow-up. The other came from California Chrysler in the earlier mixed run. No substitute dealer or repeated sales request was counted.

This follow-up checked seven sites without contacting any of the three with a prior sales request or an earlier locked action. Two new sales requests left the browser. Burien Toyota displayed a receipt and GMC of Madras returned HTTP 401. At that point the tool had observed six acknowledgements from 35 distinct sites. Only the original ten determine the mixed score. See the [fixed-sample results](live-results-6.md) and [submission log](live-results-6.json).

### Supplementary checks, v18

In the follow-up I selected six dealer sites after read-only checks. Five sent sales requests and four displayed a new receipt. The remaining request returned HTTP 200 without an acknowledgement. At that stage, all five confirmed receipts came from Overfuel and three were from separate Gregg Young locations. See the [five receipts and follow-up failures](live-results-5.md) and [structured log](live-results-5.json).

### Third group, v17 retest

On December 20, 2026 (US Central), I ran the same ten Mixed platforms homepages once each. The v16 log showed no sales dispatches for these dealers. Six runs verified a new vehicle. California Chrysler returned HTTP 200 and displayed a new receipt. The other nine sites received no sales request. The single response cannot establish that previous HTTP 401 failures are fixed. See the [per-dealer report](live-results-4.md) and [structured log](live-results-4.json).

The three original groups covered 30 distinct dealers before the supplementary checks. The evaluator will choose its own sites. No group reached five receipts. The first two groups ran on December 19, 2026 (US Central), before the initialization update.

### Third group, v16 Mixed platforms

On December 20, 2026 (US Central), I ran the ten default candidates from seven providers. Six runs reached vehicle details. Four could not find a supported form, one required additional consent and one could not activate the submit button. The remaining four stopped during site access or inventory discovery. The audit recorded **0 sales requests and 0 of 10 receipts**. No form initialization POST was observed. This run could not establish whether the earlier HTTP 401 issue persists. See the [per-dealer report](live-results-3.md) and [structured log](live-results-3.json) for the initial and supplemental checks.

### Second group

All ten dealers passed two read-only checks before the live run. The tool sent one form request per site. All ten responses were HTTP 401, with **0 of 10 receipts confirmed**. Three sites needed a fresh page load after a timeout before any form request. No submission was repeated. See the [per-dealer report](live-results-2.md) and [request and response times](live-results-2.json).

### First group

An earlier inventory search identified ten Ford dealers. Nine runs attempted a form request and none confirmed receipt. The [first run log](live-results.json) includes UTC times, discovered URLs and earlier checks that stopped before dispatch.

| Dealer | Request attempted | Outcome |
| --- | --- | --- |
| [awesomeford.com](https://www.awesomeford.com/) | No | Additional consent required |
| [joehallford.net](https://www.joehallford.net/) | Yes | Request refused (HTTP 401) |
| [whitescanyonford.com](https://www.whitescanyonford.com/) | Yes | Request refused (HTTP 401) |
| [capitolfordsantafe.com](https://www.capitolfordsantafe.com/) | Yes | Request refused (HTTP 401) |
| [jonesfordverdevalley.com](https://www.jonesfordverdevalley.com/) | Yes | Request refused (HTTP 401) |
| [storyford.com](https://www.storyford.com/) | Yes | Request refused (HTTP 401) |
| [billknightford.com](https://www.billknightford.com/) | Yes | Request refused (HTTP 401) |
| [sarcoxieford.com](https://www.sarcoxieford.com/) | Yes | No receipt observed |
| [hublerford.com](https://www.hublerford.com/) | Yes | Request refused (HTTP 401) |
| [davisfordsales.com](https://www.davisfordsales.com/) | Yes | Request refused (HTTP 401) |

## Troubleshooting

**1. MarketCheck registration.** Both sign-in methods returned HTTP 400. I removed that dependency, discovered links on the dealer sites and checked inventory and vehicle URLs in the run log.

**2. Blocked submit button.** A privacy banner covered the submit button on Joe Hall Ford. I added a check for visible close or reject controls and centered the button in a taller window. I verified clickability offline, then observed an HTTP 401 during the live submission. The tool did not count it as a receipt.

**3. HTTP 401.** Eight requests in the first group returned 401. I preserved page-generated headers on same-origin form requests and extended the receipt wait from 10 to 15 seconds before testing the second group. The refusals persisted. Their cause remains unknown. An offline regression test checks that a 401 containing success text is never counted or retried.

**4. Empty inventory and form drawers.** Two Dealer Alchemist pages initially contained templates. Their linked vehicle sitemaps yielded new detail links. I verified the selected vehicle on the loaded page. On Overfuel, the public form definition was blocked by the asset policy. I limited that read to known public configuration paths before contact entry. The California Chrysler test then produced one website receipt. Each provider also has an offline Chromium test.
