# UX-LIBRARY-FLOW-20261111 implementation

## Shipped nodes

- `45cdf5b` — panorama hover, direct T03 note action, and same-volume transition.
- `02f9461` — physical paper-leaf turn animation and cleanup.

## Changes

- Scoped the panorama consult hotspot hover/focus to a transparent surface with a soft brass outline glow; the shelf spine hover keeps its warm paper color over the generic button hover rule.
- The 《补母志》 page action now records the existing excerpt entry directly and stays on the page with a persistent “已记录” label. The reader toolbar retains a secondary “阅读笔记与关键词” drawer entry, including the original optional keywords and note action. Removed the separate T03 continue action/card. Turning the target page forward enters the same volume’s endmatter; after setting T04 stage, it acknowledges the existing `TRANSITION_A2_T04` so the transition card is not pending.
- Page turns now show a single right/left paper leaf rotating over the new spread for 400 ms. The pseudo-element is excluded from the measurement book. Rapid flips replace the existing timer; closing the reader, changing books, direct TOC jumps, unmount, and switching to reduced motion clear the effect. Reduced motion skips the page-leaf animation.

## Verification

- `src/scenes/act2/LibraryResearch.test.tsx`: 21 tests passed, including direct note save, same-page confirmation, secondary drawer/keyword access, direct endmatter entry, T04 acknowledged/not pending, both page-turn directions, rapid flip timer, close cleanup, and reduced-motion behavior.
- Node 24.15.0 `npm run build`: passed. Vite emitted its existing large-chunk advisory.
- `git diff --check`: passed.
- Parent reviewer owns real-browser hover/animation review and the complete quality/offline gate; those are not claimed complete here.
