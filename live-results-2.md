# Dealer Inquiry | Second live test

**0 of 10 receipts confirmed. The target was 5 of 10.** Each site returned HTTP 401 to its only form request.

I used the ten dealers in the local example picker. All had passed two read-only form checks. These were selected examples, separate from the hiring team’s evaluation set. The first live group and the alternate dealer were excluded.

Each test began with the dealer homepage and used the same Auto Inquiry workflow as the CLI. A separate local log reserved one outgoing form request per domain. I checked the logs against ten distinct domains, ten vehicle identifiers, ten outgoing form requests and ten HTTP responses. The results do not establish the reason for the refusals.

## Per-dealer results

All request times are UTC on December 20, 2026. In US Central time the tests took place on December 19. The VIN links open the vehicle pages discovered during the run.

| Dealer | Vehicle VIN | Request time | Form POSTs | HTTP | Receipt |
| --- | --- | --- | ---: | ---: | --- |
| [Auffenberg Nissan](https://www.auffenbergnissan.com/) | [3N8AP6DA9TL320905](https://www.auffenbergnissan.com/new-Shiloh-2026-Nissan-Kicks-SR-3N8AP6DA9TL320905) | 05:38:21 | 1 | 401 | Unconfirmed |
| [Bergstrom Kia of Appleton](https://www.bergstromkiaappleton.com/) | [3KPFT4DE4TE386870](https://www.bergstromkiaappleton.com/new-Appleton-2026-Kia-K4-LXS+Sedan-3KPFT4DE4TE386870) | 05:38:27 | 1 | 401 | Unconfirmed |
| [Bommarito Honda](https://www.bommaritohonda.com/) | [2HGFE2F86VH507882](https://www.bommaritohonda.com/new-Hazelwood-2027-Honda-Civic+Sedan-Sport-2HGFE2F86VH507882) | 05:38:35 | 1 | 401 | Unconfirmed |
| [Bommarito Volkswagen of Hazelwood](https://www.bommaritovwhazelwood.com/) | [3VW5W7BU8VM007325](https://www.bommaritovwhazelwood.com/new-Hazelwood-2027-Volkswagen-Jetta-15T+S-3VW5W7BU8VM007325) | 05:40:33 | 1 | 401 | Unconfirmed |
| [Grubbs Cadillac of Wichita Falls](https://www.grubbscadillacwichitafalls.com/) | [1G6DC5RK8S0120757](https://www.grubbscadillacwichitafalls.com/new-Wichita+Falls-2025-Cadillac-CT4-Sport-1G6DC5RK8S0120757) | 05:40:40 | 1 | 401 | Unconfirmed |
| [Nissan Of Lawton](https://www.nissanoflawton.com/) | [3N1AB9BV7VY259077](https://www.nissanoflawton.com/new-Lawton-2027-Nissan-Sentra-S-3N1AB9BV7VY259077) | 05:39:22 | 1 | 401 | Unconfirmed |
| [Speck Buick GMC of Tri-Cities](https://www.speckbuickgmc.com/) | [1GTVUCE87TZ293616](https://www.speckbuickgmc.com/new-Pasco-2026-GMC-Sierra+1500-Elevation-1GTVUCE87TZ293616) | 05:39:29 | 1 | 401 | Unconfirmed |
| [Speck Ford of Prosser](https://www.speckford.com/) | [1FT8W3BM2TEE94890](https://www.speckford.com/new-Prosser-2026-Ford-F+350-LARIAT-1FT8W3BM2TEE94890) | 05:39:38 | 1 | 401 | Unconfirmed |
| [Team Chevrolet Las Vegas](https://www.teamchevroletlv.com/) | [KL77LHEP9TC312232](https://www.teamchevroletlv.com/new-Las+Vegas-2026-Chevrolet-Trax-LT-KL77LHEP9TC312232) | 05:41:00 | 1 | 401 | Unconfirmed |
| [University Volkswagen](https://www.universityvw.com/) | [3VW7W7BUXVM015810](https://www.universityvw.com/new-Seattle-2027-Volkswagen-Jetta-15T+SE-3VW7W7BUXVM015810) | 05:40:03 | 1 | 401 | Unconfirmed |

## Initial navigation timeouts

Seven sites reached submission on the first pass. The three listed below timed out before the form opened. The log showed zero form requests for those sites, so I restarted navigation from their homepages. Each then issued its first and only form request. No form submission was retried.

- Bommarito Volkswagen of Hazelwood — inventory page
- Grubbs Cadillac of Wichita Falls — homepage
- Team Chevrolet Las Vegas — homepage

See the [structured log](live-results-2.json) for the inventory and vehicle links, timestamps, response codes and earlier navigation failures.
