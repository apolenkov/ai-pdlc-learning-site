# Inventory of generated `video/*/film/kit/kit.js` copies

Sources: `video/_shared/build-kit.ts`, lane lists in `video/_shared/kit/targets/lane-*.txt`,
film settings in `video/_shared/kit/targets/films.json` and variants in `video/_shared/kit/variants/*.json`.
Git does not store `kit.js`. `npm run video:prepare` builds it from `video/_shared/kit/parts/*.js`
and line patches. `node video/_shared/build-kit.ts --check` verifies all copies.
`npm test` includes `scripts/video/kit/video-shared.test.ts`.

## Variants

Reference A combines the parts unchanged, with `REFERENCE_SHA256 = e82edd4b` for the body
without the banner line. Other variants apply line patches (`hunks`) to A. In both the variant
file and `films.json`, `bodySha256` hashes the published body without the banner.

| Variant | Copies | Changes to the reference                                                                |
| ------- | -----: | --------------------------------------------------------------------------------------- |
| A       |      1 | Reference without patches                                                               |
| B       |      7 | Short header labels from a1d1bb96, “Done” without a counter, “Step N”, “Part N ·”       |
| C       |      3 | Header revision C, “Done” without a counter and “Part N” without “·” only in parts mode |
| D       |      2 | B headers plus subtitle SUB_FIX to restore the spellings OpenSpec and origin            |
| E       |      2 | B headers without “·”, “Done” without a counter, “Step N”, “Part N”                     |
| F       |      1 | B headers and older subtitles without the NBSP fix or caption-zone on the window shadow |
| G       |      1 | B headers with Russian singular and plural forms of “part”                              |
| H       |      1 | Custom header split, “parts a–b”, older subtitle dictionary and backSub export          |
| I       |      1 | Comment names tools/scene.ts                                                            |
| J       |      1 | English part labels in the header, “Part N of M”                                        |

## Lanes and films

Lane lists determine which films receive a generated copy. A film without a `films.json` entry gets A.

| Film                 | Lane | Variant | Body sha256 (12) |
| -------------------- | ---- | ------- | ---------------: |
| `block-0`            | 4    | B       |   `8f0990c28d7f` |
| `block-0a`           | 6    | H       |   `282668ae3102` |
| `block-dark-factory` | 6    | F       |   `8811229f0ced` |
| `block-delivery`     | 4    | B       |   `8f0990c28d7f` |
| `block-i1`           | 6    | G       |   `90fc25ad1ab8` |
| `block-i2`           | 3    | C       |   `1c38647969e0` |
| `block-i3`           | 3    | C       |   `1c38647969e0` |
| `block-i4`           | 5    | C       |   `1c38647969e0` |
| `block-map`          | 2    | J       |   `495eaff0c306` |
| `block-p4`           | 5    | E       |   `b5003472a044` |
| `block-r1`           | 4    | B       |   `8f0990c28d7f` |
| `block-r2`           | 4    | B       |   `8f0990c28d7f` |
| `block-r3`           | 6    | D       |   `53be24eac909` |
| `block-r4`           | 5    | E       |   `b5003472a044` |
| `block-r4legacy`     | 5    | B       |   `8f0990c28d7f` |
| `block-r4new`        | 6    | D       |   `53be24eac909` |
| `block-sdd`          | 5    | B       |   `8f0990c28d7f` |
| `block-team`         | 4    | B       |   `8f0990c28d7f` |
| `intent-overview`    | 2    | A       |   `e82edd4ba7b4` |
| `landing-route`      | 6    | I       |   `d7271a570df2` |

Total films: 20. Full `bodySha256` values are in `kit/targets/films.json` and `kit/variants/<X>.json`.
Use `expectedBodySha` in `build-kit.ts` for verification. Keep single-film variants
(H for `block-0a`, I for `landing-route`, J for `block-map`) as patches. Do not edit shared parts.
