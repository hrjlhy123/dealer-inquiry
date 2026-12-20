# Dealer Inquiry

This Playwright CLI takes a dealership homepage, finds new inventory, opens a new vehicle’s detail page and submits one Test Lead inquiry. It runs without further input or LLM calls.

## Run one dealership

Use Node.js 22.13+ and Chrome or Edge. Run `npm ci` in the repository root. If neither browser is installed, run `npx playwright-core install chromium`.

**This command can send a real inquiry.** Replace the placeholder with an authorized homepage.

```sh
node scripts/inquire.js "https://DEALER-HOMEPAGE"
```

The CLI uses the supplied profile and the dealer’s ZIP when required. It prints JSON to stdout and progress to stderr. Exit code 0 and `confirmed: true` require a successful response and a new on-page acknowledgment. Check `step` and `code` for failures. Avoid retrying a timeout after dispatch.

Use `node scripts/inquire.js --inspect URL` for a read-only check or `npm test` for offline tests.

## Live results · December 20, 2026

| Group | Confirmed | Outcome |
| --- | ---: | --- |
| [1. Mixed platforms](live-results-6.md) | 2/10 | Burien Toyota and California Chrysler confirmed. |
| [2. Checked forms](live-results-7.md) | 9/10 | Toyota Marin timed out after dispatch. |
| [3. Fixed before form inspection](live-results-8.md) | 4/10 | Six requests went out. One returned HTTP 401 and one timed out. |
| [4. Ranked forms](live-results-9.md) | **10/10** | All ten returned HTTP 200 and displayed “Thank you for your request.” |

### How I selected group 4

1. **96 candidates → 24 inspections.** I checked homepage credits and selected 23 Dealer Alchemist sites and one Overfuel site. Both providers had produced receipts in earlier tests.
2. **24 → 11 first passes.** The browser went offline before entering the profile and checking button usability. The [ranking rules](scripts/inquiry-ranking.js) prioritize Overfuel availability forms, then Dealer Alchemist availability, price and vehicle contact forms.
3. **11 → 10 selected.** One site timed out. The other ten matched on VIN, detail URL, form purpose and layout across two checks. I fixed the list before the live run. The tool rechecked each form and submitted once per dealer, with no replacements.

All ten used Dealer Alchemist, including three Shottenkirk stores. Two used price forms and eight used contact forms. **This screened result does not predict performance on independently chosen sites.** The [log](live-results-9.json) records website acknowledgments. Inbox delivery was not verified.

## Optional ranked mode

Put one homepage per line in `sites.txt`. Preview with `node scripts/inquire.js --ranked sites.txt`. No inquiries are sent.

**For a fully authorized list**, `node scripts/inquire.js --ranked --submit sites.txt` repeats screening and can contact up to ten dealers. Ranked mode excludes previous assessment sites and VINs. Keep the local duplicate log in `.cache/inquiry-sent/`.

## Troubleshooting empty inventory pages

Some inventory pages loaded empty templates. I followed the dealer’s linked vehicle sitemap and verified the VIN and new-car status on the detail page. An [offline test](tests/inquiry-platforms.test.js) mixed used and new vehicles in the sitemap and verified one inquiry for the new vehicle. All ten [group 4 records](live-results-9.md) used this route. See [testing history](TESTING.md) for earlier trials and limitations.
