# Checked forms • Live inquiry results

**9 of 10 dealer websites acknowledged the test inquiry.** The target was five. The program attempted 10 sales submissions and confirmed 9 website receipts. No dealership received a repeat attempt.

The ten homepages were fixed before testing on December 20, 2026. All had already passed two read-only form checks. The sample includes six Dealer Alchemist sites (5 confirmed) and four Overfuel sites (4 confirmed). The four Overfuel dealerships belong to Gregg Young. This selected sample cannot establish a success rate for a random set of dealerships. The [original Mixed platforms result](live-results-6.md) remains 2 of 10.

## Results by dealership

| Dealer | Vehicle detail page | Sales attempt (UTC) | Sales HTTP | Confirmed | Website response or outcome |
| --- | --- | --- | --- | --- | --- |
| [Longhorn Nissan](https://www.longhornnissan.com/) | [New 2026 Nissan Murano Platinum](https://www.longhornnissan.com/vehicle/New/2026/Nissan/Murano/5N1AZ3DS8TC112874/) | 15:05:42.370 | 200 | Yes | “Thank you for your request” |
| [Toyota Marin](https://www.toyotamarin.com/) | [New 2026 Toyota RAV4 Plug-in Hybrid SE](https://www.toyotamarin.com/vehicle/New/2026/Toyota/RAV4-Plug-in-Hybrid/JTM7ERAVXTJ056900/) | 15:05:49.495 | — | No | Timed out after dispatch. Delivery unknown. |
| [Umansky Chevrolet](https://www.umanskychevrolet.com/) | [New 2026 Chevrolet Tahoe High Country](https://www.umanskychevrolet.com/vehicle/New/2026/Chevrolet/Tahoe/1GNS6TKL2TR205407/) | 15:06:07.383 | 200 | Yes | “Thank you for your request” |
| [Elk Grove Toyota](https://www.elkgrovetoyota.com/) | [New 2026 Toyota Tundra 1794 Edition CrewMax 5.5-Ft.](https://www.elkgrovetoyota.com/vehicle/New/2026/Toyota/Tundra/5TFMA5DB7TX447461/) | 15:06:15.574 | 200 | Yes | “Thank you for your request” |
| [Gregg Young Chevrolet](https://gychevy.com/) | [2026 Chevrolet Trax ACTIV](https://www.gychevy.com/inventory/new-2026-chevrolet-trax-activ-kl77lkep4tc339836-in-omaha-ne) | 15:06:23.766 | 200 | Yes | “We've received your inquiry” |
| [Gregg Young Chevrolet GMC](https://www.greggyoungatlantic.com/) | [2026 Chevrolet Trax ACTIV](https://www.greggyoungatlantic.com/inventory/new-2026-chevrolet-trax-activ-kl77lkep6tc341829-in-atlantic-ia) | 15:06:31.132 | 200 | Yes | “We've received your inquiry” |
| [Gregg Young Chevrolet of Norwalk, INC.](https://www.gychevynorwalk.com/) | [2026 Chevrolet TrailBlazer LT](https://www.gychevynorwalk.com/inventory/new-2026-chevrolet-trailblazer-lt-kl79mpsl7tb306131-in-norwalk-ia) | 15:06:38.774 | 200 | Yes | “We've received your inquiry” |
| [Gregg Young Chrysler Dodge Jeep Ram](https://www.greggyoungcdjratlantic.com/) | [2026 Jeep Compass Latitude](https://www.greggyoungcdjratlantic.com/inventory/new-2026-jeep-compass-latitude-3c4njdbn6tt265399-in-atlantic-ia) | 15:06:46.212 | 200 | Yes | “We've received your inquiry” |
| [Shottenkirk Toyota of Quincy](https://www.shottenkirktoyota.com/) | [New 2026 Toyota Tacoma TRD Off-Road Double cab 6-ft bed](https://www.shottenkirktoyota.com/vehicle/New/2026/Toyota/Tacoma/3TMLB5JN1TM263842/) | 15:06:53.385 | 200 | Yes | “Thank you for your request” |
| [St. Cloud Toyota](https://www.stcloudtoyota.com/) | [New 2026 Toyota Tacoma i-FORCE MAX Limited Double Cab 5-ft bed](https://www.stcloudtoyota.com/vehicle/New/2026/Toyota/Tacoma-i-FORCE-MAX/3TYLC5LNXTT083919/) | 15:07:00.711 | 200 | Yes | “Thank you for your request” |

## Verification

The runner processed homepages sequentially and selected one new vehicle on each site. It used the Test Lead profile without opting into additional communications. It left access controls in place. A confirmed receipt required a successful response to the sales request and a new acknowledgement on the page. The check does not establish email or CRM delivery.

The checks found no overlap with the 35 prior domains. A local record was written before each sales request. The audit compared request times, VINs, response codes, receipt text and both local duplicate-prevention records. No site was retried or replaced. HTTP 401 responses in this group totaled 0.

The [structured results](live-results-7.json) contain the observed URLs, VINs and UTC timestamps.
