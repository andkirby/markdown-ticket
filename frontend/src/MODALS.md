# Modals & Overlays

## Base Component

**All modals MUST use `<Modal>` from `frontend/src/components/ui/Modal.tsx`.**

```tsx
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/ui/Modal'
```

Do NOT hand-roll `fixed inset-0` overlays. The base Modal handles:
- Portal rendering via `createPortal`
- Backdrop — dim + blur (`bg-black/50` + `backdrop-blur-sm`, built in)
- Escape to close
- Click-outside to close (interactions inside Radix portal layers — dropdown/context menus — are exempt)
- Body scroll lock
- Focus management

Interactive Radix floating layers get the first outside pointer gesture. Modal
captures that ownership before Radix unmounts the layer, so the same gesture
cannot also close the reader through document mousedown or backdrop click.
A later backdrop gesture closes normally. Hover-only tooltips do not claim it.

**One close control (UAT r7 / MDT-248)**: every modal × renders `ModalCloseButton` (exported from `ui/Modal.tsx`) with the single `.modal__close` style — `ModalHeader`'s built-in ×, the ticket viewer's card-absolute ×, the side pane's ×. Never hand-roll a × button. Positioning variants only: `--absolute` (card corner), `--split` (legacy placement marker; the shared reader header keeps global Close at the card top-right in every layout, including compact mode).

## Vertical Positioning — No-Jump Architecture

Modals are **top-anchored** by default. The modal starts at a fixed offset from the top of the viewport (`10dvh`) and grows downward. When content shrinks (search filtering, tab switching), only the bottom edge retracts — the top never moves.

This prevents the "jump" that occurs with vertically-centered modals when their height changes dynamically.

### When content modals resize

Content modals have four layout modes:

**1. Free-growing (long content)** — unconstrained content modals

The modal extends below the viewport. The outer overlay (`.modal`) scrolls the whole dialog.
- Use `className="p-0"` on ModalBody
- No `flex-1` or `overflow-y-auto` on inner content — let it grow naturally
- No-jump guarantee: top-anchoring means only the bottom edge retracts when content shrinks

**2. Constrained (fixed chrome + scrollable list)** — Project Browser, Quick Search

The modal body is capped at 80dvh. Header stays pinned, inner content scrolls.

```tsx
<ModalBody className="modal__body--constrained">
  {/* Fixed header — stays pinned */}
  <ModalHeader title="..." onClose={close} />

  {/* Scrollable content — see STYLING.md "Scrollable Regions" for recipe */}
  <ScrollArea type="hover" scrollHideDelay={600}
    className="flex-1 min-h-0 overflow-hidden">
    <div className="p-4">...</div>
  </ScrollArea>
</ModalBody>
```

`.modal__body--constrained` sets `display: flex; flex-direction: column; height: 80dvh; overflow: hidden` and inherits the modal shell's border radius so its chrome stays inside the rounded corners. The ScrollArea fills the remaining space after the header.

Do NOT use this body-only height recipe for forms. Reader and Settings bound their whole surfaces, including chrome, as described below.

**3. Viewport-bounded reader (single / split / compact)** — Ticket Viewer (MDT-248)

The ticket reader is a viewport-bounded flex card in single, split and compact modes. Its whole card, including header, details, switch and toolbars, fits within `100dvh - 2 * var(--gap-md)`; fullscreen uses `100dvh`. `size="split"` widens the card (`min(94vw, 1560px)`); the body switches to a flex row where each column scrolls independently (`overscroll-behavior: contain`) and the outer overlay stops scrolling.

- Ownership: the modal system provides only the `split` width tier; the column layout belongs to the ticket viewer (`ticket-viewer-body--split`, spec: `docs/design/surfaces/ticket-side-doc.spec.md`).
- Pinned chrome: the shared header and pane toolbars stay outside body scrollers in every reader mode. Main retains the same internal scroller when reference opens/closes or fullscreen changes.
- Available reader width, measured by ResizeObserver, selects two columns at >=689px (340px each plus 9px divider). Below that, an explicit Main / Reference switch selects a full-width pane while both retain their scroll geometry and histories. Use reference as main remains accessible. This is not reference hide/discard.
- Each reader toolbar has an icon-only Contents control for its own rendered document. Its transient portaled outline follows existing Popover collision/focus rules; heading/Top selection closes it and scrolls only that pane. No persistent floating ToC covers the body. Viewer Close remains in the global header in compact mode. Other modal patterns retain their existing sizing/scroll behavior.

**4. Viewport Settings workspace (MDT-278)** — `SettingsWorkspace` uses the base
Modal with `size="full"` and component-owned `100dvh` geometry. Its header stays
outside independent navigation/content scrollers. At the accepted mobile
breakpoint, index and destination replace each other while search stays visible.
Focused compound editors use the same Modal with fixed header and bounded body;
their local Apply/Cancel actions remain reachable. Parent Settings is inert
while a child editor is active, and keyboard trapping excludes hidden/inert
controls. The existing project editor is portaled after Settings and uses
the base Modal's opt-in `focusWithin` boundary for this entry. Close uses
`ModalCloseButton`. Route-backed return focus belongs to
`useSettingsIntent`; standalone workspace/editor focus remains local. See
[Settings interactions](../../docs/design/surfaces/settings.interactions.md).

### Opt-in centering for static modals

Small static-content modals (alerts, confirms — Pattern C) can opt into vertical centering since their content never changes and won't jump:

```tsx
<Modal size="sm" overlayClassName="modal--center">
```

**Do NOT use `modal--center`** on modals whose content changes after opening.

## Required Behaviors

1. **Close on Escape** key
2. **Close on backdrop click** (click-outside)
3. **Prevent body scroll** when open
4. **Restore body scroll** when closed
5. **Trap focus** within modal (accessibility)
6. **Return focus** to trigger element on close (accessibility)
7. **ARIA attributes**: `role="dialog"`, `aria-modal="true"`, `aria-labelledby`

## z-Index

- Modals: `z-50`
- Toast notifications: `z-[100]`

## Sizes

| Size | Max width | Use for |
|------|-----------|---------|
| `sm` | `sm:max-w-lg` | Confirmations, alerts |
| `md` | `sm:max-w-xl` | Simple forms |
| `lg` | `sm:max-w-3xl` | Project forms |
| `xl` | `sm:max-w-5xl` | Default modal width, ticket viewer, search |
| `split` | `min(94vw, 1560px)` | Ticket viewer while the side reading pane is visible (MDT-248) |
| `full` | Component-owned | Viewport Settings workspace (MDT-278) |

The default modal width is `xl`. Use `sm`, `md`, or `lg` explicitly for dialogs that should stay narrower.

## Spacing Standard

All modals follow the **tight layout** (ticket viewer style):

| Component | Default padding | Border |
|-----------|----------------|--------|
| `ModalHeader` | `px-4 py-3` | `border-b border-gray-200 dark:border-gray-700` |
| `ModalBody` | `p-4` | none |
| `ModalFooter` | `px-4 py-3` | `border-t border-gray-200 dark:border-gray-700` |

**Do NOT** use `p-6` in any modal component. The tight layout keeps modals compact and visually consistent.

For content modals (Pattern B), use `className="modal__body--constrained"` which sets `p-0 flex flex-col` — header and tabs stay pinned, inner content scrolls. Sections manage their own padding:
- Compact bars: `px-4 py-3`
- Content areas: `px-4 py-4 sm:px-5`

## Layout Patterns

### Pattern A: Standard Form Modal (header + body + footer)

For: forms with explicit local actions.

```tsx
<Modal isOpen={show} onClose={close}>
  <ModalHeader title="Title" onClose={close} />
  <ModalBody>
    {/* Form content — padded by default p-4 */}
  </ModalBody>
  <ModalFooter>
    <Button onClick={close}>Cancel</Button>
    <Button onClick={submit}>Save</Button>
  </ModalFooter>
</Modal>
```

### Pattern B: Content Modal (no header, own close button)

For: ticket viewer, search — content-rich modals that manage their own chrome.

```tsx
<Modal isOpen={show} onClose={close} size="xl">
  <ModalBody className="p-0">
    {/* Long-document modal: grows freely, outer overlay scrolls */}
    {/* Close button: absolute right-3 top-3 z-20 */}
  </ModalBody>
</Modal>
```

For constrained modals with fixed chrome + scrollable content, use `modal__body--constrained`:

```tsx
<Modal isOpen={show} onClose={close} size="xl">
  <ModalBody className="modal__body--constrained">
    <ModalHeader title="..." onClose={close} />
    <div className="flex-1 overflow-y-auto">...</div>
  </ModalBody>
</Modal>
```

- Free-growing: `className="p-0"` — content grows, outer overlay scrolls
- Constrained: `className="modal__body--constrained"` — fixed chrome, internal scrolling, capped at 80dvh
- Close button: absolutely positioned `right-3 top-3 z-20`, 8×8 rounded button
- Content sections separated by `border-b border-gray-200 dark:border-gray-700`
- Each section manages its own padding (`px-4 py-3` etc.)

### Pattern C: Alert / Confirmation (small, centered)

For: error pages, confirm dialogs, one-prompt modals.

```tsx
<Modal isOpen={show} onClose={close} size="sm" overlayClassName="modal--center">
  <ModalBody>
    <div className="flex items-center space-x-3 mb-4">
      <AlertTriangle className="h-6 w-6 text-destructive" />
      <h1 className="modal__headline">Confirm Action</h1>
    </div>
    <p className="text-muted-foreground mb-4">{message}</p>
    <ModalFooter justify="end">
      <Button onClick={close}>Cancel</Button>
      <Button onClick={confirm}>Confirm</Button>
    </ModalFooter>
  </ModalBody>
</Modal>
```

- Uses ModalBody with default `p-4` padding
- Icon + title on one line, description below, actions at bottom
- No ModalHeader — the icon+title pair replaces it for small modals
- `overlayClassName="modal--center"` for vertical centering (safe because content is static)

## Headline — `.modal__headline`

Every modal title uses `<h1 className="modal__headline">` for consistent typography:

- **Element**: `<h1>` — semantic top-level heading inside the dialog
- **Class**: `.modal__headline` — `text-lg font-semibold leading-6 text-gray-900 dark:text-white` (18px)
- **Never** write inline font classes on modal titles — always use `.modal__headline`

### Via ModalHeader (Pattern A)

`ModalHeader` renders the `<h1>` automatically:

```tsx
<ModalHeader title="Settings" onClose={close} />
// → <h1 class="modal__headline">Settings</h1>
```

### Manual (Patterns B, C)

When composing headers manually, use the same class:

```tsx
<h1 className="modal__headline">Discard Changes?</h1>
```

Never use `<h2>`, `<h3>`, or inline font classes for modal titles.

## Close Button Styles

| Pattern | Style | Position |
|---------|-------|----------|
| Pattern A (ModalHeader) | Built into ModalHeader, `h-8 w-8` | Top-right of header |
| Pattern B (content) | `absolute right-3 top-3 z-20 h-8 w-8` | Overlays content |
| Pattern C (alert) | None (use footer Cancel button) | — |

## Content Section Rules

When using Pattern B (content modal), sections follow the ticket viewer style:

```text
┌─────────────────────────────────┐
│ Section 1 (border-b)       [×]  │  ← px-4 py-3 compact bar
├─────────────────────────────────┤
│ Section 2 (border-b)            │  ← px-4 py-2.5 secondary bar
├─────────────────────────────────┤
│ Section 3                       │  ← px-4 tab bar
├─────────────────────────────────┤
│ Content area                    │  ← px-4 py-4 sm:px-5
│                                 │  ← no border-b on last section
└─────────────────────────────────┘
```

- Separators: `border-b border-gray-200 dark:border-gray-700`
- Compact bars: `px-4 py-3`
- Secondary bars: `px-4 py-2.5`
- Content areas: `px-4 py-4 sm:px-5`
- Last section has no bottom border

## Backdrop

**ALL modals share one backdrop: `bg-black/50` + `backdrop-blur-sm`** — dim and blur ship together in the base Modal's `.modal-overlay` (see `ui/modal.css`). There is no opt-in: every modal rendered through `<Modal>` gets the frosted backdrop.

Do NOT pass `backdrop-blur-*` via `overlayClassName` — the blur is already applied, and a second filter on the modal root just doubles GPU work.

## Migration Guide

If you find a hand-rolled modal (`fixed inset-0` in component JSX):

1. Replace with `<Modal isOpen={...} onClose={...} size="...">`
2. Move content into `<ModalBody>` (or ModalHeader + ModalBody)
3. Remove manual backdrop, escape handler, body scroll lock
4. Remove manual `createPortal` call
5. Pick the right pattern (A, B, or C) for the modal's content

## Anti-Patterns

❌ **Hand-rolling `fixed inset-0 bg-black/50`** — use `<Modal>`
❌ **Different backdrop opacities** — always `bg-black/50`
❌ **Passing `backdrop-blur-*` via `overlayClassName`** — the base overlay already blurs
❌ **Using `p-6` padding** — always use tight `px-4 py-3` / `p-4`
❌ **Forgetting click-outside-to-close** — base Modal handles this
❌ **Manual `createPortal`** — base Modal handles this
❌ **Arbitrary z-index values** — base Modal uses `z-50`
❌ **Hardcoded `bg-white dark:bg-gray-800`** — use `bg-white dark:bg-slate-900` or just let Modal handle it
❌ **Inconsistent border colors** — always `border-gray-200 dark:border-gray-700`
❌ **Using `<h2>`, `<h3>` or inline font classes for modal titles** — always `<h1 className="modal__headline">`

## Quick Checklist

- [ ] Uses `<Modal>` from `ui/Modal.tsx` (no hand-rolled overlay)
- [ ] Correct pattern selected (A, B, or C)
- [ ] Tight spacing: `px-4 py-3` header/footer, `p-4` body (or `p-0` for content modals)
- [ ] Dimmed + blurred backdrop (handled by Modal)
- [ ] Escape to close (handled by Modal)
- [ ] Click outside to close (handled by Modal)
- [ ] Body scroll prevention (handled by Modal)
- [ ] `data-testid` on Modal root
- [ ] Border color: `border-gray-200 dark:border-gray-700`
