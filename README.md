# Dealer Inquiry

Give the CLI a dealership homepage. It follows links to new inventory, selects a new vehicle, opens its detail page, submits one Test Lead inquiry and checks for a new on-page acknowledgement. Playwright runs the workflow without further input or LLM calls.

## Run

Use Node.js 22.13+ and Chrome or Edge. Run `npm ci` in this folder. If neither browser is installed, run `npx playwright-core install chromium`.

**This command can send a real inquiry.** Replace the placeholder with an authorized dealer homepage.

```sh
node scripts/inquire.js "https://DEALER-HOMEPAGE"
```

The tool uses the supplied test profile and looks up the dealer ZIP when required. It prints JSON to stdout and progress to stderr. Only `confirmed: true` with exit code 0 counts. Check `step` and `code` for failures. A timeout after dispatch leaves delivery unknown. Avoid retrying it. The local duplicate log lives in `.cache/inquiry-sent/` and is excluded from the repository.

Run `npm test` for offline tests. Use `node scripts/inquire.js --inspect URL` for a read-only check.

## Screen a list before submitting

Put one authorized dealer homepage per line in a local text file. Previewing a list sends no inquiries.

```sh
node scripts/inquire.js --ranked sites.txt
```

The ranked workflow checks the same VIN, detail URL, form purpose and field layout twice. The browser disconnects before trial entry. Only the four [provider and form combinations](TESTING.md#ranked-screening) with prior website receipts qualify. These are priority rules, not estimated probabilities.

**The next command can send up to ten real inquiries.** Use it only when the entire input list is authorized. It repeats screening on the current listings, fixes the top ten or fewer, and rechecks each before a single click. A failed site is never replaced. Use the JSON fields `selected`, `sent`, `receipts` and `results` to distinguish the outcomes.

```sh
node scripts/inquire.js --ranked --submit sites.txt
```

## Live results - December 20, 2026

| Sample | Confirmed | Outcome |
| --- | --- | --- |
| [Mixed platforms](live-results-6.md) | 2/10 | Burien Toyota and California Chrysler confirmed. Other sites blocked access, lacked a usable form or returned no receipt. |
| [Checked forms](live-results-7.md) | 9/10 | Nine sites returned HTTP 200 and displayed a new acknowledgement. Toyota Marin timed out after dispatch. |
| [Fixed third group](live-results-8.md) | 4/10 | Six inquiries went out. Four sites acknowledged receipt, one returned HTTP 401 and one timed out after dispatch. Four sites had no sales dispatch. |
| [Ranked forms](live-results-9.md) | 10/10 | Of 96 homepage candidates, 24 reached detailed screening and 10 passed both checks. All ten selected sites used Dealer Alchemist. |

Longhorn Nissan, Umansky Chevrolet, Elk Grove Toyota, Shottenkirk Toyota of Quincy, St. Cloud Toyota and four Gregg Young stores confirmed in the second group. The [dealer list](live-results-7.md) links each location and vehicle.

The second group passed two read-only checks before selection and covered two providers. Four sites belong to Gregg Young. These results do not predict performance on an independently selected set.

The third group used ten different sites selected before form inspection. All four receipts came from Dealer Alchemist sites with default settings. The sample fell short of the five-receipt target. No dealer was replaced and no inquiry was repeated.

The [second group log](live-results-7.json), [third group log](live-results-8.json) and [ranked group log](live-results-9.json) include vehicle URLs, VINs, UTC times and receipt text. [Testing history](TESTING.md) covers earlier groups, limitations and optional flags.

## Troubleshooting empty inventory pages

Some inventory pages showed empty templates. I followed the vehicle sitemap linked by the dealer, then checked the VIN and new-car status on the detail page. An [offline test](tests/inquiry-platforms.test.js) reproduced the empty page, included both used and new vehicles in the sitemap and verified a single inquiry for the new vehicle. The live run recorded the inventory URL, detail URL and VIN for each of the ten checked sites.
