# Photo first mountain investigation validation

## Desktop captures

Each screenshot is from an isolated fixture that replaces browser storage with memory only. The Act 1 entry advances through its authored scene card to the cave; Act 3 enters the T00 mountain road photo. These are visual review fixtures, not full progression replays.

| Scene | 1280×800 | 1440×900 |
| --- | --- | --- |
| Act 1 cave entry | [PNG](screenshots/a1-cave-1280x800.png) | [PNG](screenshots/a1-cave-1440x900.png) |
| Act 3 mountain entry | [PNG](screenshots/a3-mountain-1280x800.png) | [PNG](screenshots/a3-mountain-1440x900.png) |

The images were captured in headless Chrome at the stated viewport sizes with reduced motion enabled. The browser interaction pass also checked Act 3 T04 detail opening/closing, mouse and keyboard hotspot activation, the 20 second transient hint, and its existing detail photo. Act 1 cave hotspot opening and return focus were checked in a local browser with an isolated fixture.

## Automated checks

- `npm ci --offline --ignore-scripts` — passed.
- `npm run build` — passed (existing Vite large chunk advisory).
- `npm run build:offline` — passed, 279 files packaged.
- `npm run test:offline` — passed both passes, including save/reload, Act 3 T00–T07, Act 4, and offline asset/network checks.
- `npm run test:browser` — passed; Chrome mounted the offline desktop with local assets.
- Focused photo/navigation Vitest suite — passed, 6 files / 55 tests.
- Act 2 acceptance and startup files — passed when rerun individually, 2 files / 11 tests.
- Earlier full Vitest run: 133 files and 712 tests passed; six failures were reported. The two photo-related failures were corrected and now pass in the focused suite. The Act 2 acceptance and startup files pass individually; the two App integration tests still exceed a 30 second timeout when run alone. The complete suite therefore remains not fully green.

## Scope and safeguards

Changes are on the local review branch only. No main branch, ZIP, upload, or saved-game state was changed. The visual fixtures write only to memory storage. No save fields or resource IDs were added.
