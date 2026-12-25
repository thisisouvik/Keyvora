# Keyvora · Motion and interface design

**Phase 6 UI revision** · Stellar testnet · [Review criteria](../plan/12-delivery.md)

## Current interface

### Navigation and motion

The homepage keeps the full story and original meadow and sphere animation. Header and footer links open dedicated pages at `/how-it-works`, `/recovery-drill`, `/developers` and `/faq`. Each page shares its content with the corresponding homepage section. The Keyvora logo returns home. Account checks and receipts open in place. Keep the content readable with reduced motion enabled.

The revised page follows the landscape, contrasting type and inline action in the owner's second design direction, `ref.mp4`. [Desktop](../engineering/web-review.md#local-screenshots) and [mobile](../engineering/web-review.md#local-screenshots) show the implemented layout. The [walkthrough](../engineering/web-review.md) covers interaction and testing.

- An [original panoramic landscape](../../apps/web/public/dawn.webp) sits behind animated grass strokes and drifting points of light. Scroll down to gather the light into the rotating sphere alongside Bind, Prove and Seal. Pause persists for the session. Reduced motion keeps a resting sphere and removes the scroll animation.
- Geist sets headings and body text. [Instrument Serif Italic](../assets/InstrumentSerif-Italic.ttf) accents one phrase per heading. [License](../assets/InstrumentSerif-OFL.txt). Keep ledger values in Geist Mono. The action gradient moves from pale lavender to pink and peach against near-black.
- The first screen accepts a public address. Navigation also links directly to the recovery comparison, developer request example and FAQ. A request example uses the same live endpoint as the lookup. On mobile the menu supports Tab and Escape.
- The cutoff ruler highlights the corresponding seal on hover or keyboard focus. Narrow layouts place both ledger numbers in the row. The receipt explains the observed result and links to confirmed transactions.

## Earlier design study

The original sphere-first proposal below is preserved for reference. The current interface above supersedes its layout and timing.

[Play the motion study](../assets/keyvora-motion.webp) · [Opening frame](../assets/hero.png) · [Drill frame](../assets/drill.png)

## The first seven seconds

A slowly rotating shell of light sits behind the words **Prove your key before the cutoff.** One cluster warms to coral. As the visitor scrolls forward, the camera passes through the shell. The points spread into a fine mesh. The heading changes to **Four ledgers early.** The next action opens the three results from the recorded Keyvora recovery drill.

The sphere represents the key commitment. Its movement illustrates the story. Only the labeled ledger values and receipts describe actual network activity.

![Animated study of the Keyvora sphere opening into a ledger mesh](../assets/keyvora-motion.webp)

The study plays automatically for review. In the website the visitor controls the transition. The headline and **Check account** action work immediately. Keep the page silent.

## Reference analysis

The supplied `ref2.mp4` is a 1440 × 900 capture at 60 fps. It is the primary visual reference for [Recordmee design 151](https://recordmee.com/?design=151). The timestamps below come from the clip. How the original site handles input is unconfirmed.

| Clip time | Observed movement | Keyvora direction |
|---|---|---|
| 0–0.5 s | A luminous point cloud is already in motion | Start with depth and a faint blue reflection at the bottom edge. Keep the header stationary. |
| 0.5–1.1 s | Large white typography appears across the sphere | Bring the two-line headline up 8 px. Let the supporting line follow. |
| 1.1–4.6 s | Cool facets brighten locally and red light travels across the shell | Let a coral pulse trace a short path near the rim. On pointer movement, pull the nearest cluster gently toward the pointer. |
| 4.6–5.35 s | The shell expands, a bright contour passes the camera and a triangular mesh fills the screen | Preserve this camera move. Fade out the first heading before revealing the result. Keep the central area quiet. |
| 5.35–6.9 s | The second message holds over a slowly moving network | Show the cutoff, result and one blue action. Align the network with the ledger comparison below. |

## Composition

At 1440 × 900, use a near-black full viewport. Place the Keyvora wordmark 40 px from the left, **Stellar testnet** centered and **Check account ↗** on the right. Keep a labeled pause control within reach. The header is 72 px tall. Put a skip link first in keyboard order.

Center the sphere at 50% horizontally and 49% vertically. Its resting diameter is about 49% of viewport height. The headline spans the sphere and extends well beyond its edges. Set a maximum width of 13 em and break after “key”. Keep the supporting sentence near 84% of the viewport height. Reserve the last 10% for **Explore the drill ↓** and the horizon glow. Avoid panels around the hero, navigation pills and extra statistics.

| Role | Specification |
|---|---|
| Background and receipt surface | #030406 and #141417. Use #30323A for fine separators. |
| Headline | Geist Sans 400, clamp 40–96 px, line height 1.01, tracking −0.055 em. White #FAFAFA. |
| Body | Geist Sans 400, 16–20 px, line height 1.45, #D4D9E3. Limit explanatory text to 52 characters per line. |
| Evidence | Geist Mono 14–16 px, tabular figures, #B8CAFF. Group ledger digits. Copy the raw value. |
| Actions | #324FFA with white text, 48 px minimum height and 6 px corners. Focus ring #B8CAFF with a 3 px offset. |
| Light | #C2D6FF points, #344CFF horizon, #FF8E86 pulse. Use shape and written outcomes alongside color. |

On screens under 768 px use 20 px gutters, a 56 px header and a sphere up to 78vw wide. Move the network label below the header if space is tight. At 320 px allow a third line. For short landscape screens, replace fixed positioning with a flowing section so controls stay reachable. Test at 200% zoom.

## Motion rules

1. **Idle.** Use a single decorative WebGL canvas behind semantic HTML. Place roughly 1,350 points on a Fibonacci sphere with stable neighbor links. Rotate at 0.24 radians per second. Modulate radius by up to 5%, fade the rear hemisphere and soften the edge with small additive sprites. Darken the region immediately behind the text. Keep the closest points sharp.
2. **Input.** Use the local D3 Motion Pro spring presets with unit mass. Follow the pointer with stiffness 900 and damping 50. Cap displacement at 12 px. Settle at 280 and 22 on exit. Keep link hit areas stationary. Touch scrolling always belongs to the browser.
3. **Traversal.** Use a sticky scene over 180svh, with normalized progress across 80svh of native scroll. From 0 to 0.35 increase camera speed and brighten the contour. From 0.35 to 0.65 pass through the sphere, fading the headline to zero. From 0.65 to 1 settle the projected vertices into a sparse triangular field and reveal the drill text. Reverse cleanly on upward scroll. **Explore the drill** reaches the same destination in 750 ms or instantly with reduced motion.
4. **Comparison.** On entry draw one cutoff rule in 360 ms. Reveal the seal markers in ledger order, 90 ms apart. Keep the ledger values fixed and readable throughout. Selecting an outcome opens the evidence sheet with the D3 soft preset at 260 and 24.
5. **Control.** Pause freezes autonomous movement and disables pointer attraction. Remember the choice for the session. Reduced motion removes pinning, zoom and pulsing. Render both sections in reading order with the resting illustration. Stop rendering offscreen and in hidden tabs. Keep the content accessible after context loss or without JavaScript.

## The proof behind the animation

**Recorded drill · cutoff 6,417,679**  
**Four ledgers early.**  
One claim paid 1 test XLM. Two others were rejected in simulation.  
**Compare all three →**

Use [the recorded run](../../evidence/phase4/drill.json). Show a single horizontal ledger scale on desktop with a vertical cutoff. On mobile put the seal and cutoff side by side in each stacked row. Keep the missing case outside the scale. A seal must precede the cutoff strictly.

| Account | Seal ledger | Cutoff | Visible result |
|---|---:|---:|---|
| Early | 6,417,675 | 6,417,679 | Four ledgers early · 1 test XLM paid |
| Missing | No seal | 6,417,679 | No qualifying record · simulation rejected |
| Late | 6,417,681 | 6,417,679 | Two ledgers late · simulation rejected |

Only the paid outcome gets a claim transaction link. Both rejected simulations show the reason and simulation ledger. Separate possession of a key from eligibility under this particular vault policy. No wallet signing controls in Phase 6.

## Lookup and receipts

- **Check account** focuses a labeled Stellar public address field. Use shadcn Field, Input and Button behavior. Accept keyboard submission and pasted public addresses. Show an inline checksum error before making a request. Keep the prior result hidden when the address changes.
- **Checking** keeps the form in place. Announce completion once. Give direct Stellar verification priority over [indexed history](../api/08-data.md). Label every result as live testnet, indexed history, recorded drill or synthetic example. Retain the indexed-through ledger and UTC time when stale.
- **Pending** explains that proof of possession remains outstanding. **Sealed** shows the seal ledger. Only a direct lookup can report **No enrollment found**. A gap, unknown projection or outage offers **Retry** and clearly dated history when available. Never infer a failed claim from an unavailable service.
- **View receipt** opens a keyboard-accessible Sheet on desktop and a full-width view on mobile. Include network, public address, commitment, revision, bound and seal ledgers, UTC time and verified explorer links. Show full wrapping values on demand. Copy the full value, announce success and restore focus on close. Preserve the selected receipt through refresh and direct navigation.
- Keep motion local to the changing control. A copy icon can turn into a check for 1.5 seconds. Ledger digits never count through fictitious values.

## Assets and component decisions

| Resource | Use |
|---|---|
| [Original animated WebP](../assets/keyvora-motion.webp) | Timing and composition preview only. The implementation should draw the geometry in real time so it follows scroll, touch and pointer input. The preview uses system type as a stand-in. |
| [Geist Sans](../assets/geist-latin.woff2) and [Geist Mono](../assets/geist-mono-latin.woff2) | Local Latin fonts from the installed Next distribution. Retain the [Geist license](../assets/Geist-OFL.txt). |
| [Lucide](https://lucide.dev/icons/arrow-right) | Arrow, copy, check, pause and play glyphs. Use consistent 1.5 px strokes and accessible names. |
| [shadcn Sheet](https://ui.shadcn.com/docs/components/base/sheet) | Receipt focus, dismissal and return behavior. Use the existing project styling and semantic tokens. |
| [21st Interactive Globe Explorer](https://docs.21st.dev/%40support_596fe4b8/components/interactive-globe-explorer) and [Timeline](https://mcp.21st.dev/%40manuarora700/components/timeline) | Public catalog leads for sphere interaction and ledger progression. Only listings were available. No component source or third-party artwork was copied. |

Prefer native scroll progress, requestAnimationFrame and one small geometry renderer. Use the local D3 Motion Pro timing and spring guidance. No paid media service, hosted animation dependency or new UI framework is required for the design.

## Approval checks for the build

- Capture 1440 × 900 and 390 × 844 at rest, during traversal and on the drill. Check the first frame, 0.5 s, mid-cycle, 50% scroll, reverse scroll and the end hold. Confirm repeatable geometry when seeking out of order.
- Target 60 fps on desktop. Cap device pixel ratio at 1.5. Start mobile at 600 points and reduce links before dropping below 30 fps. No idle rendering in a hidden tab. Load neither the review WebP nor the annotated frames in the production hero.
- Verify visible focus, native scrolling, keyboard-only navigation, pause, reduced motion, long identifiers and readable contrast at the brightest pulse. Never require a pointer to reveal evidence.
- Exercise all [Phase 6 states](../plan/12-delivery.md), the equal-ledger rejection boundary, wrong-network links, missing history, direct receipt URLs and a database outage. Collect browser evidence before requesting approval for wallet enrollment.
