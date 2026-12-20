# Third group • Live inquiry results

**4 of 10 sites confirmed receipt.** The group fell short of the five-receipt target. The tool dispatched 6 inquiries. 4 sites had no outbound inquiry. The runner never repeated a sales request or replaced a dealer.

## Sample and scoring

The ten homepages were fixed on December 20, 2026 at 16:08:12 UTC, before inspecting forms. Selection used previously readable inventory links across eight states. None of the 45 earlier test domains was reused. Seven of these sites use Dealer Alchemist. This is a targeted compatibility test. An independent sample may perform differently.

Every site remained in the denominator. A success required a sales response and a new visible acknowledgement. Filled fields, blocked requests and HTTP status alone earned no credit. The checks did not verify dealer CRM or email delivery.

| Dealer | Provider | Vehicle | Sales HTTP | Confirmed | Evidence or reason |
| --- | --- | --- | --- | --- | --- |
| [Berge Toyota](https://www.bergetoyota.com/) | Dealer Alchemist | [New 2026 Toyota Tundra Platinum CrewMax 5.5-Ft.](https://www.bergetoyota.com/vehicle/New/2026/Toyota/Tundra/5TFNA5DB3TX433965/) | 200 | Yes | “Thank you for your request” |
| [Mauer Main Chevrolet](https://www.mauermainchev.com/) | Dealer Alchemist | [New 2026 Chevrolet Blazer LT](https://www.mauermainchev.com/vehicle/New/2026/Chevrolet/Blazer/3GNKBHR46TS191144/) | 200 | Yes | “Thank you for your request” |
| [Nissan of Redlands](https://www.nissanofredlands.com/) | Fox Dealer | [New 2026 Nissan Kicks FWD S For Sale in Redlands](https://www.nissanofredlands.com/inventory/New-2026-Nissan-Kicks-S-3N8AP6BEXTL346354/) | — | No | No usable vehicle inquiry form |
| [Banister Ford of Marlow Heights](https://www.banisterfordofmarlowheights.com/) | Dealer Alchemist | [New 2026 Ford Mustang Mach-E Premium](https://www.banisterfordofmarlowheights.com/vehicle/New/2026/Ford/Mustang-Mach-E/3FMTK3SU6TMA04964/) | 200 | Yes | “Thank you for your request” |
| [LeadCar Toyota Monroe](https://www.leadcartoyotamonroe.com/) | Dealer Alchemist | [New 2026 Toyota Tundra SR5 Crewmax 5.5-Ft.](https://www.leadcartoyotamonroe.com/vehicle/New/2026/Toyota/Tundra/5TFWA5DB5TX406822/) | 200 | Yes | “Thank you for your request” |
| [Acura of Springfield](https://www.acuraofspringfield.com/) | Unattributed | [New 2026 Acura Integra A-Spec Tech Package](https://www.acuraofspringfield.com/2026/Acura/Integra/19UDE4G72TA028167/) | — | No | No verified sales dispatch after the click |
| [Toyota Sunnyvale](https://www.toyotasunnyvale.com/) | Dealer Alchemist | [New 2026 Toyota Tundra i-FORCE MAX Platinum CrewMax 5.5-Ft.](https://www.toyotasunnyvale.com/vehicle/New/2026/Toyota/Tundra-i-FORCE-MAX/5TFNC5DB3TX142859/) | — | No | The local safety check stopped dispatch |
| [Mercedes-Benz of Eugene](https://www.mbeugene.com/) | Dealer Alchemist | [New 2026 Mercedes-benz GLS GLS 580](https://www.mbeugene.com/vehicle/New/2026/Mercedes-benz/GLS/4JGFF8FE3TB535225/) | — | No | The local safety check stopped dispatch |
| [Northwood Hyundai](https://www.northwoodhyundai.com/) | DealerOn | [2026 Hyundai VENUE SE Eureka CA  Northwood Hyundai KMHRB8A38TU446091](https://www.northwoodhyundai.com/new-Eureka-2026-Hyundai-Venue-SE-KMHRB8A38TU446091) | 401 | No | Access refused (HTTP 401) |
| [Toyota of DeKalb](https://www.dekalbtoyota.com/) | Dealer Alchemist | [New 2026 Toyota Tundra i-FORCE MAX TRD Pro CrewMax 5.5-Ft.](https://www.dekalbtoyota.com/vehicle/New/2026/Toyota/Tundra-i-FORCE-MAX/5TFPC5DB3TX144992/) | — | No | Timeout after dispatch, delivery unknown |

## Test conditions

Five of ten initial inspections completed an offline trial fill with the original default settings. No contact was sent during inspection. These checks cannot measure the improvement in live delivery. The first live pass returned four receipts. Two sites received further attention before their first submit action. No earlier run on either site had clicked Submit or dispatched an inquiry.

The runner called the same inquiry engine as the CLI, one homepage at a time. Each run used the supplied Test Lead profile. A local guard checked prior attempts and vehicle identities before dispatch. The contact permission option (`--allow-contact`) was enabled for Mercedes-Benz of Eugene, Northwood Hyundai, Toyota Sunnyvale and Acura of Springfield. No optional marketing boxes were selected. Of the confirmed receipts, 4 came from runs without optional contact flags.

Acura of Springfield returned an inaccessible detail page during inspection. Its recorded path included the dealership hostname twice. There was no verified HTTP 403. The tool now normalizes same-dealer links missing a scheme, tested on a local fixture. The corrected detail link returned HTTP 200 for the same VIN. The initial inspection had sent no contact data. The price dialog added a title and fragment to the vehicle URL and used a JavaScript button outside a native form. The adapter checks the VIN path, preserves the phone digits in the dealer’s mask and selects email. The dialog discloses collection of the supplied information by the dealer. The user authorized this test. The button was clicked once, but the runner recorded no outbound sales request. The reason is unknown.

Toyota Sunnyvale used a question link with whitespace before the JavaScript no-op. Correcting the link matcher opened its form. Safety checks stopped both Sunnyvale and Mercedes-Benz of Eugene before dispatch. At Nissan of Redlands a loading overlay obscured both inquiry buttons. A third-party script returned 403. No dealer sales request was sent there.

## Debugging and verification

At Northwood Hyundai the availability button changed its label to Submit as the form updated. A lookup using the old label timed out. The fix tracks the original button and checks its purpose and destination again. [Offline tests](tests/inquiry-compatibility.test.js) verify that a replacement button, a changed vehicle or a different submission destination stops the run.

The [inventory tests](tests/inquiry-inventory-links.test.js) check for distinct vehicle filters, window sticker links and a second listing when a first listing has no form. The [receipt tests](tests/inquiry-receipt.test.js) cover typographic apostrophes and reject conflicting errors. All 86 offline tests passed. The one-shot sales response timeout increased from 12 to 22 seconds. The browser watches for an acknowledgement for up to 25 seconds without resubmitting.

The [structured log](live-results-8.json) records timestamps in UTC, vehicle identifiers, submission status and acknowledgement text.
