# Web app agent guidance

## UI work

Before any UI work in this app, read both:

- `.agents/skills/uptime-design-system/SKILL.md`
- `.agents/skills/frontend-design/SKILL.md`

**Precedence:** `frontend-design` decides how pages look and are composed, including hierarchy, typography, spacing rhythm, and polish. `uptime-design-system` supplies the palette, fonts, radius, status colors, and shadcn conventions. Outside those values, `frontend-design` wins. Never introduce a new visual language per page.

**Marketing-only display scale:** hero headlines use `text-4xl sm:text-6xl lg:text-7xl font-semibold tracking-tight leading-[1.05] text-balance`; section headings use `text-3xl md:text-4xl font-semibold tracking-tight`; lead paragraphs use `text-lg md:text-xl text-muted-foreground`. App screens keep the existing scale.

**Marketing layout:** use `mx-auto w-full max-w-[1400px] px-4 sm:px-8 lg:px-12` and `py-20 md:py-28` section spacing. Use spacing instead of divider lines. The only decorative exception is one very subtle token-based radial gradient behind the hero and product preview (primary accent at 10% opacity or less in dark mode and less in light mode); no other glows or gradient text.

## Next.js guidance

This app uses Next.js 16.5.0, which includes breaking changes from earlier versions. Read the relevant guide in `node_modules/next/dist/docs/` before using unfamiliar APIs or conventions, and follow its deprecation notices.

Next.js upgrade reminders emitted during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow them while respecting user instructions declining upgrades.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
