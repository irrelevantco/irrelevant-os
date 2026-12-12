# iRRELEVANT OS motion and interaction specification

Applies to the Next.js workspace: Overview, persistent iR Agent, sidebar, Studio and shared controls. CSS owns focus/press; the existing Motion library owns reversible presence, springs and FLIP. No additional animation framework is introduced.

## A. Motion audit

| Interaction | Purpose / frequency | Verdict | Reason |
|---|---|---|---|
| Startup mark/title | Confirm launch / once per session | Tone down | Short opacity entrance, no zoom, staged slogan or invented progress percentage. Skip on interaction; failure must leave navigation usable. |
| Cold shell and card entrances | First paint / every load | Kill | Still controls are easier to target; no cascading KPI/card choreography. |
| Card hover scaling and button bounce | Routine pointer use | Kill | They move targets without explaining a state. Buttons confirm press through opacity. |
| Input border/glow | Identify edit target / every focus | Keep | Immediate border carries focus; a delayed soft glow adds emphasis without moving the field. |
| Per-character pop | Optional expressive chat entry / each insertion | Tone down | Device opt-in, off by default; never CRM, password, paste, IME or programmatic updates. |
| Toggle and checkbox | Confirm a binary state / explicit changes | Keep | Small physical movement stays inside the hit target; no spring on the whole label. |
| KPI number roll | Connect two real values / data changes | Keep | Starts at the initial database value, never fictitious zero; no decorative replay on refresh. |
| Tooltip | Connect contextual help to its control / occasional | Keep | Intent delay avoids incidental flashing; immediate keyboard focus. |
| Dialog and sidebar | Preserve spatial context / user initiated | Keep | Small modal scale or edge travel; shorter exits and focus restoration. |
| Dropdown | Show a temporary choice / user initiated | Keep | Pure fade, no scale or travel. |
| Toast stack | Confirm actual saved/held result / event driven | Keep | Position-only FLIP, bounded stack, pausable expiry; no fabricated success. |
| Route transition | Preserve continuity / navigation | Tone down | 120 ms shallow opacity change with no travel; persistent controls stay still. No delayed outgoing copy of stale data. |
| Workflow/tab pill | Show current section / selection | Keep | One shared indicator behind fixed controls, no overshoot. |
| Studio gallery | Reveal one of three module destinations / hover, focus or tap | Tone down | FLIP transforms after a discrete layout choice, rather than continuously animating flex-grow. No autoplay. Overview KPIs stay above it. |
| Agent starter carousel | Reveal three optional prompts / explicit arrows | Keep | Horizontal transform only, newest selection interrupts; no timed rotation. |
| Auto-hiding top bar | Proposed scroll effect / every scroll | Kill | No existing hide-on-scroll behavior needs animation. Keeping identity/actions visible is clearer. |

## B. Motion language

Personality: calm, precise tools with a small physical response when the user changes a state.

- Default ease-out: `cubic-bezier(0.16, 1, 0.3, 1)`; routine feedback 90–200 ms, route content 120 ms, larger surfaces 250–300 ms, explicit gallery 400 ms.
- CSS transitions for focus, press and glow. Presence/FLIP uses Motion with cancellation on new input.
- Springs only for toggle thumb (500/28), modal (500/32), toast (500/35), shared tab pill (500/40) and real numeric updates (100/20): stiffness/damping, mass 1. Toggle/modal settling is capped at 300 ms. No button/card bounce.
- Sidebar labels, tab strips, initial KPI values, form geometry, page identity and the initial shell stay still.
- `prefers-reduced-motion` is observed reactively, including changes while the app is open. Spatial/scale motion becomes instant; presence may use an 80–100 ms opacity fade. Letter pop is disabled regardless of its saved preference.

## C. Primary interaction specs

| Interaction / trigger and states | Properties and timing | Interruptibility / reduced motion |
|---|---|---|
| Text field focus → blur | Border becomes brand accent immediately; `box-shadow: 0 0 0 4px rgb(190 242 100 / .15)` blooms for 200 ms ease-out. Blur removes both with 0 ms transition. Separate 2 px `focus-visible` outline, offset 3 px. No size/position change. | CSS retargets on every focus/blur. Reduced: immediate border and shadow. Shadow is the deliberate bounded paint exception to transform/opacity. |
| Chat letter insertion | Newly inserted grapheme: opacity 0→1, scale .2→1, Y 2→0 px, 220 ms `cubic-bezier(.34,1.56,.64,1)`. Stable prefix/suffix IDs prevent replay. Native transparent input retains caret, selection and keyboard. | Delete immediately. Paste, programmatic updates, IME and RTL use native/instant entry. Reduced: instant. Existing glyphs do not animate. |
| Toggle flip | Thumb X 0↔16 px; spring 500/28; snap at 300 ms maximum. Track color changes immediately. | New target stops the previous control. Reduced: X snaps. Label and hit target remain fixed. |
| Checkbox selection | Tick opacity 0→1 and scale .7→1, 180 ms ease-out. Uncheck immediately. Native input remains semantic/focusable. | Retargetable; reduced: immediate tick. |
| Tooltip enter/leave | Pointer intent 200 ms; keyboard focus no delay. Above: opacity 0→1, Y 6→0 px; below mirrors. Enter 160 ms ease-out; exit opacity only 100 ms. Fixed anchored wrapper, no pointer events. | Escape, blur, scroll, resize or leave dismisses. Reduced: opacity only, preserving pointer delay. |
| KPI receives a changed value | Motion value old→new, spring 100/20; integer formatting, tabular figures; money input is cents. Accessible label exposes final value immediately. | Retarget on update. First paint shows actual value; reduced: immediate final number. |
| Modal open/close | Panel opacity 0→1, scale .92→1, spring 500/32 capped 300 ms. Backdrop to 50% black over 200 ms. Exit scale 1→.96 + fade 150 ms; backdrop 200 ms. | DOM/native modal remains through exit; outgoing content inert. Escape/outside/cancel/confirm use same exit; focus returns through native dialog. Reduced: 100 ms fade, no scale. |
| Mobile sidebar open/close | Edge X −100%→0 (right-hand variant +100%); opacity 0→1; 300 ms `.32,.72,0,1`. Close 250 ms. Backdrop about 40% black. | Reversal cancels existing animation. Native focus trap, scroll lock and return. Resize/unmount safety closes immediately. Reduced: in-place fade. |
| Menu open/close | Opacity only: 150 ms in, 100 ms out. No scale/travel; trigger-relative positioning unchanged. | Retain through exit, outgoing menu inert. Arrow/Home/End/Escape and focus return. Reduced: 80/60 ms fade. |
| New toast/dismiss | Newest first: X 16→0 px, scale .95→1, opacity 0→1, spring 500/35. Existing items position-FLIP. Dismiss X→16, fade 150 ms. At most three. | Four-second timeout pauses on hover/focus. Reduced: fade, no spatial travel/countdown movement. Status copy reflects actual result. |
| Workspace route change | New content opacity .94→1 over 120 ms ease-out; no translation. Initial render has no entrance. Sidebar stays fixed; Agent launcher opens only on request. | Cancel on newer route or interaction cleanup; never keep stale outgoing controls focusable. Reduced: instant. No artificial fixed page height: long CRM pages scroll naturally. |
| Workflow/tab selection | Shared pill spring 500/40; labels and hit areas stay still. Model/Memory/Motion content uses a 150 ms opacity fade with minimum 260 px area. | Retarget to newest selection; reduced: snap pill and instant content. Native selects remain OS-managed. |
| Gallery focus/hover/tap | Three fixed-container panels choose equal shares or expanded 3:1:1. Discrete layout selection followed by FLIP position/scale over 400 ms ease-out; captions fade 200 ms. No fetched sample/client imagery. | New choice interrupts. Keyboard focus/touch also expands; reduced: layout snaps. Cards are module shortcuts, not fabricated projects. |
| Agent starter arrows | Both panels move together horizontally, transform only, 320 ms ease-out; previous mirrors next. | No autoplay. Newest index interrupts, inactive slides inert; reduced: instant swap. |

The implementation intentionally does not add a moving hide-on-scroll banner, arbitrary hover scale, animated native select menus, or an outgoing route snapshot. These would add noise or retain stale application controls.

## D. Implementation checklist

1. Establish a reactive reduced-motion hook and static server snapshot; apply it to CSS and Motion. Keep initial controls still.
2. Apply immediate focus border and independent keyboard outline; verify border/glow does not change the bounding box. Primary controls have at least 44×44 px hit areas.
3. Keep native input, checkbox and dialog semantics. Test caret/selection/IME/delete; letter pop is explicit opt-in only.
4. Add reversible shared controls; cancel timers/animations on new state and unmount. Keep outgoing overlays mounted and inert until exit; restore focus.
5. Add anchored tooltip intent and pure-fade menus with Escape and keyboard navigation. Help is never available only on hover.
6. Animate changed real numbers and event-driven toast positions; preserve final accessible values and pause toast expiry on focus/hover.
7. Put Command center first, retain persistent composer state across navigation; default to the compact Agent launcher and reserve bottom space/keyboard-safe inset for final actions.
8. Connect actual streaming, saved history and explicit proposal actions. Keep action execution disabled until a turn finishes; do not autoscroll someone reading older messages.
9. Test desktop and phone, rapid selection/reversal, reduced-motion changes, cross-organization isolation, failed save, partial stream/Stop and existing manual workflows. Inspect at slow speed for target movement and flicker.

## E. Do / Don't

| Do | Don't |
|---|---|
| Show the current database KPI on first paint. | Roll from a fake zero or hardcode 1,407. |
| Let a new selection interrupt an old animation. | Queue animations behind rapid clicks. |
| Keep the focus border instantaneous and visible. | Make a delayed glow the only focus indicator. |
| Label guide, local model and paid API honestly. | Call retrieval trained weights or simulate model token streaming. |
| Confirm saved outcomes and preserve review gates. | Animate success before persistence or execute model proposals automatically. |

## December 12 usability refinement

The decorative startup handoff now finishes in about 200 ms after hydration (80 ms offset plus 120 ms fade), immediately under reduced motion, and immediately on interaction. CSS also fails open after 1 second plus a 120 ms fade if JavaScript never hydrates; it does not represent readiness or progress.

The on-demand Agent panel enters with opacity and 4 px translation over 120 ms ease-out. Closing is instant, returns focus to its launcher and preserves the unsent draft. Reduced motion removes the entrance. Native section disclosures open instantly with no height animation; content remains in document order. The route fade is interruptible, does not delay navigation, and never retains an outgoing interactive snapshot.
