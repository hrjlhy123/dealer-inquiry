# Ranked inquiries · December 20, 2026

**10 of 10 selected dealers displayed a new receipt.** Each site returned HTTP 200 and displayed “Thank you for your request” after a single Test Lead submission. The test did not verify inbox or CRM delivery.

## Selection

The initial pool consisted of 96 new domains. Prior readable inventory links, dealership names and provider records informed the selection. None of the previous 55 assessment domains was included. The homepage check identified 24 sites using a provider with prior receipts. Of these, 11 qualified for a second read-only check and 10 remained eligible. The list was fixed at 16:50:23 UTC before the first live action. No sites were replaced.

Both inspections had to verify the same website, vehicle page, VIN and form type. The browser disconnected before entering the test profile, checked the field values and tested button actionability without submitting. The live pass repeated the verification and stopped on any change. The runner used the CLI engine with an additional independent log of clicks, requests and responses.

All ten used Dealer Alchemist, the dealer’s linked vehicle sitemap and an inline form. Two had price forms and eight had contact forms. Three sites were Shottenkirk stores. This selected sample cannot estimate the pass rate on independently chosen dealers. The earlier [fixed cohort](live-results-8.md) had four receipts in ten.

| Rank | Dealer | Form | Vehicle | Response in UTC | HTTP | Receipt |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | [Modesto Toyota](https://www.modestotoyota.com/) | price | [New 2026 Toyota Crown Signia XLE](https://www.modestotoyota.com/vehicle/New/2026/Toyota/Crown-Signia/JTDACAAJ5T3048606/) | 16:50:55 | 200 | Yes |
| 2 | [Banister Nissan of Norfolk](https://www.banisternissanofnorfolk.com/) | price | [New 2026 Nissan Frontier SV Crew Cab](https://www.banisternissanofnorfolk.com/vehicle/New/2026/Nissan/Frontier/1N6ED1EK8TN679742/) | 16:51:03 | 200 | Yes |
| 3 | [Max Motors](https://www.maxmotors.com/) | contact | [New 2026 Chrysler Pacifica Select](https://www.maxmotors.com/vehicle/New/2026/Chrysler/Pacifica/2C4RC3BG1TR256121/) | 16:51:10 | 200 | Yes |
| 4 | [Shottenkirk Honda of Davis](https://www.shottenkirkdavishonda.com/) | contact | [New 2026 Honda Ridgeline TrailSport+](https://www.shottenkirkdavishonda.com/vehicle/New/2026/Honda/Ridgeline/5FPYK3F76TB004005/) | 16:51:19 | 200 | Yes |
| 5 | [South Coast Toyota](https://www.southcoasttoyota.com/) | contact | [New 2026 Toyota Tacoma SR5 Double Cab 5-ft bed](https://www.southcoasttoyota.com/vehicle/New/2026/Toyota/Tacoma/3TMKB5FN6TM079789/) | 16:51:33 | 200 | Yes |
| 6 | [Gregg Young Toyota of Columbus](https://www.greggyoungtoyotacolumbus.com/) | contact | [New 2026 Toyota 4Runner TRD Sport Premium](https://www.greggyoungtoyotacolumbus.com/vehicle/New/2026/Toyota/4Runner/JTEVA5BR8T5149111/) | 16:51:42 | 200 | Yes |
| 7 | [Toyota of Glendora](https://www.toyotaofglendora.com/) | contact | [New 2026 Toyota Tundra SR5 6.5' Bed](https://www.toyotaofglendora.com/vehicle/New/2026/Toyota/Tundra/5TFLA5BCXTX003935/) | 16:51:55 | 200 | Yes |
| 8 | [Toyota of Waco](https://www.toyotaofwaco.com/) | contact | [New 2026 Toyota Tundra i-FORCE MAX Limited Crewmax 5.5-Ft.](https://www.toyotaofwaco.com/vehicle/New/2026/Toyota/Tundra/5TFWC5DB8TX137290/) | 16:52:02 | 200 | Yes |
| 9 | [Shottenkirk Acura Huntsville](https://www.shottenkirkacurahuntsville.com/) | contact | [New 2026 Acura RDX SH-AWD with Advance Package](https://www.shottenkirkacurahuntsville.com/vehicle/New/2026/Acura/RDX/5J8TC2H74TL013520/) | 16:52:12 | 200 | Yes |
| 10 | [Shottenkirk CDJR Granbury](https://www.shottenkirkcdjrgranbury.com/) | contact | [New 2026 Jeep Grand Cherokee Laredo X](https://www.shottenkirkcdjrgranbury.com/vehicle/New/2026/Jeep/Grand-Cherokee/1C4RJGAG4TC230104/) | 16:52:21 | 200 | Yes |

The [structured record](live-results-9.json) contains the screening outcomes, VINs, stages, timestamps and receipt excerpts. All sites that received a request remain excluded from future ranked batches.
