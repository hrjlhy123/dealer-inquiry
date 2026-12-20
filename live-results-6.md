# Dealer Inquiry • Fixed Mixed platforms sample

**2 of 10 confirmed. The target of 5 was missed.** This report keeps the original ten dealer domains and their order. One new receipt from Burien Toyota joins the earlier receipt from California Chrysler. No dealer from a different list contributes to this score.

## December 20, 2026 follow-up

Seven sites were checked. Three prior attempts were excluded from contact. Four of the seven reached an inquiry control. Two requests went to dealers, one returned HTTP 200 with an acknowledgement and the other returned HTTP 401. No site received a repeated sales request. The follow-up stopped before the 30-minute limit.

| Original dealer | Platform | Sales HTTP across runs | Receipt | What happened |
| --- | --- | --- | --- | --- |
| [Antelope Valley Nissan](https://www.avnissan.com/) | Fox Dealer | No dispatch | No | The mobile layout exposed the availability form. A click produced no outbound sales request. An offline replay showed a script error before dispatch. |
| [Bob Ruth Ford](https://bobruthford.com/) | Overfuel | 200 | No | Earlier sales response was HTTP 200 without a visible receipt. No repeat. |
| [Burien Toyota](https://www.burientoyota.com/) | Dealer Alchemist | 200 | **Yes** | The site displayed a new acknowledgement on the vehicle page after its VIN-specific Text Us form submitted. |
| [GMC of Madras](https://chevroletgmcofmadras.com/) | DealerOn | 401 | No | The dealer returned HTTP 401 to the only quote request. No retry. |
| [Mercedes-Benz of Boise](https://www.mercedesbenzofboise.com/) | Dealer Tower | No dispatch | No | The form loaded. Site access rules prevented dispatch to the form action. |
| [BMW of Ramsey](https://www.bmwramsey.com/) | Dealer.com | No dispatch | No | The access rules file returned HTTP 403. Navigation stopped. |
| [Mercedes-Benz of Coral Gables](https://www.mbcoralgables.com/) | Dealer Inspire | No dispatch | No | The homepage returned HTTP 403. Navigation stopped. |
| [Bill Robertson Nissan](https://www.billrobertsonnissan.com/) | Fox Dealer | No dispatch | No | Neither of two new vehicle pages exposed a usable inquiry control. The program left the hidden controls alone. |
| [California Chrysler Dodge Jeep Ram](https://www.californiachrysler.com/) | Overfuel | 200 | **Yes** | Earlier receipt on the selected vehicle. No repeat. |
| [Courtesy Acura](https://www.courtesyacuralittleton.com/) | Dealer Alchemist | No dispatch | No | Earlier click was held by the origin check. The previous attempt remained locked. |

## New receipt

At 2026-12-20T14:32:39.615Z the sales request from the [Burien Toyota vehicle page](https://www.burientoyota.com/vehicle/New/2026/Toyota/4Runner/JTEVA5BR2T5149492/) returned HTTP 200 after the submission. The page then displayed “Thank you for your request”. The form was specific to a new 2026 Toyota 4Runner SR5 and included the selected VIN JTEVA5BR2T5149492. The test used the authorized contact profile. No email or dealer CRM was checked.

## How the failures were checked

- Dealer Alchemist initially listed preorders and sale-pending vehicles first. The updated selection looks across the published vehicle sitemap, checks the status on the detail page and verifies the VIN in the visible contact form. A full-name field had also been misclassified as a surname.
- Fox Dealer used different visible controls on smaller screens. The availability topic worked on Antelope Valley Nissan, but the form did not dispatch. A disconnected replay reproduced a script failure. A second new model at Bill Robertson Nissan also lacked a visible inquiry control.
- DealerOn exposed a quote dialog and a separate price-watch control. The program selected the quote, then stopped on the single HTTP 401 response. No further attempt was made.
- Dealer Tower required consent to receive inquiry status texts. The test used separately authorized inquiry updates. The site rules prevented the form action from being sent.
- Dealer.com and Dealer Inspire link discovery passed offline tests. HTTP 403 prevented live validation of those two sites. No blocked path was bypassed.

## Audit

Earlier requests are preserved in the [original mixed log](live-results-4.json) and the [supplementary log](live-results-5.json). The [current structured report](live-results-6.json) distinguishes a click from a dispatch, shows failed page loads, and records confirmation evidence. The only repeated live steps were page loads after a timeout with no sales request.
