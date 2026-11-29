# Studio UI brief

User-provided design brief for the 0.6 native Studio interface. The strict compositing rule takes precedence over the earlier suggestion to animate button width; buttons reserve their width instead. The branding track is decorative, not a measurement of background work.

Build a complete, high-craft UI shell, splash screen, loading system, and Framer Motion choreography for a dark-mode Studio web application using a **Matte Charcoal & Electric Lime** design system.

## 1. Visual Design System & Tokens
- **Canvas Background:** `#0D0E0D` (Deep Matte Charcoal)
- **Elevated Surface / Rail / Cards:** `#141614` (Carbon Slate)
- **Hairline Borders & Dividers:** `#232623` (`1px solid` crisp structural strokes)
- **Primary Electric Lime Accent:** `#D9F99D` (Pill CTAs, brand mark badge, active toggles) & `#BEF264` (inline action links `→`, active progress indicators, focus states)
- **Hover / Peak Accent:** `#A3E635` (Vibrant Acid Green)
- **Subtle Lime Glass Tint:** `rgba(190, 242, 100, 0.10)` (active nav item background, shimmer highlights)
- **Typography:**
  - Display & Primary Text: `#F4F4F5` (Crisp Off-White, tight tracking `-0.02em` on headings)
  - Body & Muted Copy: `#8E928E` (Neutral Slate)
  - Section Overlines: `#6E736E` (`11px`, uppercase, `0.08em` letter-spacing)
  - Button Label on Lime: `#0D0E0D` (Deep Charcoal, medium-semibold)

## 2. Splash Screen & Initial App Boot Sequence
Create a fast, non-blocking, GPU-accelerated splash screen (`<SplashScreen />`) that plays on initial cold load (`~1100ms` total duration) before seamlessly revealing the workspace:
1. **Backdrop:** Full-viewport `#0D0E0D` canvas with a faint `1px` `#232623` subtle grid vignette at `30%` opacity.
2. **Center Emblem Choreography:**
   - A `44px × 44px` rounded-square (`rounded-xl`) `#D9F99D` brand mark scales in from `0.85` to `1.0` with `opacity: 0 -> 1` over `320ms` (`cubic-bezier(0.16, 1, 0.3, 1)`), with crisp `#0D0E0D` monogram typography inside.
   - Directly beneath it, a slim `140px × 2px` `#232623` progress track fills left-to-right with `#BEF264` (`transform: scaleX(0 -> 1)`, `transform-origin: left`) over `650ms` using an ease-in-out curve.
   - A subtle monospace status kicker (`INITIALIZING WORKSPACE...`) in `#6E736E` fades in and resolves cleanly.
3. **Exit Transition:** Once ready, the splash container fades out (`opacity: 1 -> 0`) with a subtle `scale(1 -> 1.02)` over `240ms`, triggering a staggered entrance of the app shell.

## 3. Studio App Shell & Layout Choreography
- **Staggered Entrance (Post-Splash):**
  - Left sidebar (`240px`, `#141614`, `1px` right border `#232623`) slides in `translateX(-12px -> 0)` with `opacity: 0 -> 1` (`260ms`).
  - Top breadcrumb header (`48px` height) fades down `translateY(-8px -> 0)` (`220ms`, `60ms` delay).
  - Main workspace hero card and content grid stagger upward `translateY(12px -> 0)` (`280ms`, `120ms` delay, `40ms` stagger per child card).
- **Navigation Micro-Interactions:**
  - Sidebar items use a shared Framer Motion `layoutId="active-nav-pill"` background (`rgba(190, 242, 100, 0.10)` with a `2px` `#BEF264` left indicator bar) so switching sections glides smoothly between items (`220ms` spring, `stiffness: 380, damping: 32`).
  - Inline action links (e.g., `Set up your workspace →`) shift the arrow `translateX(0 -> 4px)` over `160ms` on hover.

## 4. Loading States, Skeletons & Async Feedback
- **Zero-CLS Skeleton Screens:**
  - Build matching skeleton primitives (`<SkeletonCard />`, `<SkeletonRow />`, `<SkeletonMetric />`) on `#141614` surfaces with `#1C1F1C` placeholder blocks.
  - Animate a diagonal/horizontal shimmer overlay using `transform: translateX(-100% -> 100%)` on a `1.5s` infinite linear loop with a subtle `#2A2E2A` / `rgba(217, 249, 157, 0.06)` highlight—never animating layout properties.
  - Crossfade (`200ms` ease-out) from skeleton placeholders to live content when data resolves.
- **Interactive Button & Action States:**
  - Primary pill CTAs (`#D9F99D` background, `#0D0E0D` text):
    - **Hover:** `scale(1.02)` + background shift to `#A3E635` (`160ms` `cubic-bezier(0.2, 0, 0, 1)`).
    - **Active / Tap:** `scale(0.97)` (`90ms`).
    - **Loading:** Smoothly morph width, lock pointer events, and show a `14px` `#0D0E0D` thin-stroke spinner.
    - **Success:** Briefly show an animated SVG checkmark (`pathLength: 0 -> 1`, `220ms`) before resetting.
- **Toast & Status Notifications:**
  - Slide in from top-right (`translateX(16px -> 0)`, `opacity: 0 -> 1`, `220ms` ease-out) as `#141614` cards with `1px solid #232623` border, a glowing `#BEF264` status dot, and a thin bottom countdown bar (`scaleX(1 -> 0)` over `4000ms`).

## 5. Performance & Accessibility Rules (Strict)
1. **GPU-Composited Only:** Animate strictly `transform`, `opacity`, and SVG `pathLength`—never `width`, `height`, `top`, `left`, or `margin`.
2. **Reduced Motion Support:** Wrap all spatial translations, splash scale effects, and infinite shimmers in `@media (prefers-reduced-motion: reduce)` / Framer Motion `useReducedMotion()`, falling back to instant `150ms` opacity crossfades.
3. **Reusable Motion Primitives:** Export clean, typed components (`<SplashScreen />`, `<PageTransition />`, `<StaggerContainer />`, `<StaggerItem />`, `<StudioButton />`, `<StudioSkeleton />`, `<StudioToast />`) ready to wrap any view.
