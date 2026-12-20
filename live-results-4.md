# Dealer Inquiry • Mixed platforms retest

**1 of 10 sites confirmed receipt. The target was 5.** One sales request was dispatched and nine runs stopped before dispatch. No site received a second request.

The December 20, 2026 run started at 06:34:20 UTC and finished at 06:36:44 UTC. I used the same ten homepages as the [previous run](live-results-3.md). The previous log contained no sales requests for these ten dealers. Each run started with one homepage and the fixed test profile. The evaluator will choose a separate set of sites.

## Live results

| Dealer | Website provider | Last step | Sales HTTP | Receipt | Outcome |
| --- | --- | --- | --- | --- | --- |
| [Antelope Valley Nissan](https://www.avnissan.com/) | Fox Dealer | form | Not sent | No | No supported, visible inquiry form |
| [Bob Ruth Ford](https://bobruthford.com/) | Overfuel | inventory | Not sent | No | Timed out at the inventory step |
| [Burien Toyota](https://www.burientoyota.com/) | Dealer Alchemist | detail | Not sent | No | The vehicle identity, new condition or availability could not be verified |
| [GMC of Madras](https://chevroletgmcofmadras.com/) | DealerOn | form | Not sent | No | No supported, visible inquiry form |
| [Mercedes-Benz of Boise](https://www.mercedesbenzofboise.com/) | Dealer Tower | form | Not sent | No | Separate consent required |
| [BMW of Ramsey](https://www.bmwramsey.com/) | Dealer.com | home | Not sent | No | The site access rules check stopped the run |
| [Mercedes-Benz of Coral Gables](https://www.mbcoralgables.com/) | Dealer Inspire | home | Not sent | No | Page returned HTTP 403 |
| [Bill Robertson Nissan](https://www.billrobertsonnissan.com/) | Fox Dealer | form | Not sent | No | No supported, visible inquiry form |
| [California Chrysler Dodge Jeep Ram](https://www.californiachrysler.com/) | Overfuel | receipt | 200 | **Yes** | The website displayed a receipt |
| [Courtesy Acura](https://www.courtesyacuralittleton.com/) | Dealer Alchemist | receipt | Not sent | No | The sales form tried to send contact details outside the verified dealer origin. The tool did not forward them |

## Confirmed inquiry

[California Chrysler Dodge Jeep Ram](https://www.californiachrysler.com/) led to [new inventory](https://www.californiachrysler.com/new-inventory) and the [2027 Jeep Grand Cherokee Limited Reserve](https://www.californiachrysler.com/inventory/new-2027-jeep-grand-cherokee-limited-reserve-1c4rjhbr9vc606482-in-california-mo). The browser requested the public form definition and submitted one sales inquiry at 2026-12-20T06:36:32.331Z. The site returned HTTP 200 at 2026-12-20T06:36:32.994Z and displayed a new message matching the receipt rule `received`. No inbox or dealership CRM was checked.

## What changed

The tool ranks published inventory links using the provider credit on each page. It also recognizes provider-specific vehicle cards, form launchers and visible dialogs. It checks VIN and condition before filling the selected vehicle form. For template-only Dealer Alchemist pages, it follows the site’s linked vehicle sitemap and verifies the resulting detail page.

Six runs verified a new vehicle and two reached the submission control. The Courtesy Acura form attempted to send contact data outside the verified dealer origin. The network guard stopped it before dispatch. The remaining submission was the confirmed California Chrysler inquiry.

The sole sales response was HTTP 200. Zero sales responses returned HTTP 401. This sample does not establish whether the earlier refusals were resolved. The HTTP 403 at Mercedes-Benz of Coral Gables occurred during navigation. The Dealer.com and Dealer Inspire form paths could only be tested with offline fixtures.

## Verification

Each dealer had one live run, with a separate per-domain record created before forwarding a sales request. No fallback dealer, challenge bypass or second submission was used. No form initialization POST was dispatched. The tool required a successful response and a new visible receipt. Offline fixtures, read-only form checks and successful page loads earned no credit.

See the [structured log](live-results-4.json) for timestamps, the last observed page status, discovered inventory and vehicle URLs, request counts and outcomes. Query parameters, fragments, form values, headers and cookies are omitted.
