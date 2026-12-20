# Dealer Inquiry | Mixed platforms

**0 of 10 receipts confirmed.** The target was 5. The tool dispatched 0 sales requests and 0 form initialization requests.

I used the ten homepages in the default v16 Mixed platforms list. The selection covered seven providers and excluded the two previous test groups. No dealer was substituted. The assessment team selects its own test sites.

Six dealers reached a new vehicle detail page. Four had no supported form, one required additional consent and one had an unavailable submit button. In the other four runs, two inventory pages yielded no identifiable listing, one run stopped at the site access rules check and one homepage returned HTTP 403.

## Where the runs stopped

| Website | Platform | Last step | Sales request | Result |
| --- | --- | --- | --- | --- |
| [Antelope Valley Nissan](https://www.avnissan.com/) | Fox Dealer | form | No | Could not locate a supported inquiry form |
| [Bob Ruth Ford](https://bobruthford.com/) | Overfuel | form | No | Could not locate a supported inquiry form |
| [Burien Toyota](https://www.burientoyota.com/) | Dealer Alchemist | inventory | No | Could not identify a new listing |
| [GMC of Madras](https://www.chevroletgmcofmadras.com/) | DealerOn | form | No | Could not locate a supported inquiry form |
| [Mercedes-Benz of Boise](https://www.mercedesbenzofboise.com/) | Dealer Tower | form | No | Additional consent required |
| [BMW of Ramsey](https://www.bmwramsey.com/) | Dealer.com | home | No | Site access rules could not be satisfied |
| [Mercedes-Benz of Coral Gables](https://www.mbcoralgables.com/) | Dealer Inspire | home | No | HTTP 403 on page load |
| [Bill Robertson Nissan](https://www.billrobertsonnissan.com/) | Fox Dealer | send | No | Submit control unavailable |
| [California Chrysler Dodge Jeep Ram](https://www.californiachrysler.com/) | Overfuel | form | No | Could not locate a supported inquiry form |
| [Courtesy Acura](https://www.courtesyacuralittleton.com/) | Dealer Alchemist | inventory | No | Could not identify a new listing |

## Verification

There were 19 live-mode runs across the ten domains, including nine additional runs before a sales request could be issued. Two other checks were read-only. Only the ten unique dealers count toward the score.

The first pass used the same Auto Inquiry workflow as the v16 CLI. It made 0 sales requests. I ran supplemental checks on 7 sites that stopped before any submission action. An exclusive local record prevented a second sales request per domain. The separate inspection checks for Bill Robertson Nissan and Mercedes-Benz of Boise allowed only GET and HEAD requests.

GMC of Madras returned HTTP 301 on its original homepage. I followed the same dealer’s public redirect to its www homepage for supplemental testing. Mercedes-Benz of Boise stopped for a consent notice on the first pass. The later run permitted only previously authorized marketing contact tied to submission. No consent boxes or separate terms were accepted.

An HTTP 200 on a vehicle page only indicates that the page loaded. No sales response was available to check for HTTP 401. The earlier authorization issue remains unresolved.

See the [structured log](live-results-3.json) for UTC timestamps, listing links, navigation restarts and distinct page, setup and submission outcomes.
