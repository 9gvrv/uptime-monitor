---
name: uptime-design-system
description: Required for any UI, page, component, styling, or visual-design work in the web app. Enforces the Uptime Monitor tokens and interface rules.
---

# Uptime Monitor design system

## Design precedence

`frontend-design` decides how pages look and are composed: hierarchy, typography, spacing rhythm, and polish. This skill supplies the palette, fonts, radius, status colors, and shadcn conventions. Outside those values, `frontend-design` wins.

## Marketing pages

Use this display scale only on marketing pages; app screens retain the existing type scale below:

- Hero headline: `text-4xl sm:text-6xl lg:text-7xl font-semibold tracking-tight leading-[1.05] text-balance`
- Section heading: `text-3xl md:text-4xl font-semibold tracking-tight`
- Lead paragraph: `text-lg md:text-xl text-muted-foreground`

Marketing layout uses `mx-auto w-full max-w-[1400px] px-4 sm:px-8 lg:px-12`, with section spacing `py-20 md:py-28`. Use spacing instead of divider lines between marketing sections.

One decorative exception is permitted: a very subtle, token-based radial gradient behind the hero and product preview only, using the primary accent at no more than 10% opacity in dark mode and less in light mode. No other glows, no gradient text, and no additional gradients.

## Tokens

Use CSS variables from `src/app/globals.css` through semantic Tailwind classes only.

| Token              | Dark      | Light     |
| ------------------ | --------- | --------- |
| background         | `#000000` | `#FFFFFF` |
| card, popover      | `#0A0A0A` | `#FFFFFF` |
| secondary, muted   | `#141414` | `#F5F5F5` |
| border             | `#262626` | `#E5E5E5` |
| input              | `#1F1F1F` | `#E5E5E5` |
| foreground         | `#F5F5F5` | `#0A0A0A` |
| muted-foreground   | `#A3A3A3` | `#525252` |
| primary, ring      | `#76B900` | `#5B46E5` |
| primary-foreground | `#000000` | `#FFFFFF` |
| sidebar            | `#000000` | `#FAFAFA` |
| status-up          | `#76B900` | `#387C00` |
| status-down        | `#EF4444` | `#D02424` |
| status-paused      | `#F59E0B` | `#B15109` |

Light status values are slightly darkened so their text remains at least 4.5:1 against the corresponding 10% status tint. Light status-up is darkened from proposed `#3F8F00`; dark and light body text and primary accents meet 4.5:1 contrast. Radius token is `0.5rem`; cards use `rounded-xl`, controls `rounded-lg`.

## Enforceable rules

1. **Tokens only:** no hardcoded color values or arbitrary color utilities in components. Use semantic classes such as `bg-background`, `bg-card`, `text-muted-foreground`, `border-border`, and `text-status-up`.
2. **shadcn first:** use or extend shadcn components; define variants with `cva`. Do not ad hoc restyle components in pages.
3. **Depth:** 1px token border and a small surface step only. No shadows or glows.
4. **Accent:** `primary` is the one action/active/focus/link accent per theme. Status colors are only for status.
5. **Type:** Geist Sans for UI; Geist Mono for URLs, IDs, durations, and numbers with `tabular-nums`. Page title: `text-2xl font-semibold tracking-tight`; section: `text-base font-medium`; body: `text-sm`; caption: `text-xs text-muted-foreground`. End page titles with an accent-colored period.
6. **Spacing:** 4px Tailwind scale only. Cards `p-5`, card gaps `gap-4`, page gutters `px-4 lg:px-6`.
7. **Layout:** full viewport width; no narrow centered containers except single-form pages. Dashboard shell, when built: ~240px fixed left sidebar, flexible main, ~320px fixed right rail.
8. **Icons:** lucide-react only; 16px default, 1.5–2 stroke, `currentColor`.
9. **Motion:** 150ms ease on color, background, and border only. Respect `prefers-reduced-motion`.
10. **States:** interactive elements need hover, focus-visible ring-token, and disabled states. Data views need Skeleton loading, empty, and error states.
11. **Accessibility:** semantic HTML; icon-only buttons have accessible names. Never communicate status with color alone; pair it with text or an icon.
12. **Theme parity:** verify every UI change in dark and light themes.
