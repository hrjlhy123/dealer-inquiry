# Dealer Inquiry • Supplementary live results

**Five distinct dealer websites acknowledged a test inquiry.** Four acknowledgements came from this follow-up and one from the [previous mixed group](live-results-4.md). The original mixed group remains at **1 of 10**. The evaluator chooses ten sites independently. These results do not establish five confirmations on that test.

Across all recorded groups, the tool ran on 35 distinct dealer domains, attempted 25 sales requests and observed five website receipts. All five confirmations came from Overfuel. Three sites represent separate Gregg Young dealerships. No email inbox or internal CRM was checked.

## Confirmed on December 20, 2026

| Dealership | New vehicle | Response time (UTC) | Sales HTTP | Website evidence |
| --- | --- | --- | --- | --- |
| [California Chrysler Dodge Jeep Ram](https://www.californiachrysler.com/) | [2027 Jeep Grand Cherokee Limited Reserve](https://www.californiachrysler.com/inventory/new-2027-jeep-grand-cherokee-limited-reserve-1c4rjhbr9vc606482-in-california-mo) | 06:36:32.994 | 200 | Receipt matched the received rule in the previous log |
| [Gregg Young Chevrolet GMC of Columbus](https://www.greggyoungchevygmccolumbus.com/) | [2026 Chevrolet Trax LT](https://www.greggyoungchevygmccolumbus.com/inventory/new-2026-chevrolet-trax-lt-kl77lhep4tc341850-in-columbus-ne) | 06:45:30.471 | 200 | “We've received your inquiry” |
| [Gregg Young Abrams Chrysler Dodge Jeep Ram](https://www.greggyoungabramscdjr.com/) | [2027 Chrysler Pacifica Select](https://www.greggyoungabramscdjr.com/inventory/new-2027-chrysler-pacifica-select-2c4rc1bg0vr648241-in-abrams-wi) | 06:45:49.564 | 200 | “We've received your inquiry” |
| [Roger Williams Chrysler Dodge Jeep Ram](https://www.rogerwilliams.com/) | [2027 Ram 1500 Express](https://www.rogerwilliams.com/inventory/new-2027-ram-1500-express-3c6srfgp3v4524453-in-weatherford-tx) | 06:50:16.011 | 200 | “We've received your inquiry” |
| [Gregg Young of Newton](https://www.gycdjrnewton.com/) | [2026 Jeep Compass Latitude](https://www.gycdjrnewton.com/inventory/new-2026-jeep-compass-latitude-3c4njdbn3tt167558-in-newton-ia) | 06:50:53.426 | 200 | “We've received your inquiry” |

## Follow-up sample

I checked public forms without submitting, then tested six selected dealer homepages in live mode. Five sales requests went out. Four sites acknowledged receipt, one response was inconclusive and one dealer never reached a submission. Testing stopped at the fifth cumulative receipt.

| Dealer | Sales request | Result |
| --- | --- | --- |
| [Bob Ruth Ford](https://bobruthford.com/) | One, HTTP 200 | No new receipt on the page. No retry |
| [Gregg Young Chevrolet GMC of Columbus](https://www.greggyoungchevygmccolumbus.com/) | One, HTTP 200 | Confirmed |
| [Gregg Young Abrams Chrysler Dodge Jeep Ram](https://www.greggyoungabramscdjr.com/) | One, HTTP 200 | Confirmed |
| [Roger Williams Chrysler Dodge Jeep Ram](https://www.rogerwilliams.com/) | One, HTTP 200 | Confirmed after an earlier page load stopped before submission |
| [Pat Clemons Inc.](https://patclemons.com/) | None | The inquiry form did not load during the live run |
| [Gregg Young of Newton](https://www.gycdjrnewton.com/) | One, HTTP 200 | Confirmed |

## Troubleshooting and verification

A previously inspected form could move when a dialog appeared. I added stable form identifiers, visible button names and a longer wait for interactive controls. When a related car opened a question dialog on the wrong model, I added a check against an explicit vehicle prompt. The website still controls whether the form loads.

The tool starts from the homepage, reads the public inventory and checks the new vehicle before filling a form. It preserves separate consent boxes. A site can require contact permission through the submit action. These tests used the authorized contact option. The application recorded each dealer before attempting its sales request. I checked the logs for repeated domains across all groups. Roger Williams required another page load after the form failed to appear. Only one sales request was sent there.

The five new sales responses were HTTP 200. Bob Ruth Ford did not display a verified receipt, so it earned no credit. Earlier HTTP 401 responses came from different sites and remain unresolved. The [structured results](live-results-5.json) contain timestamps, discovered links, VINs and receipt evidence.
