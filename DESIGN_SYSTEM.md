# CivicCare Design System

CivicCare uses a centered white rounded shell (`max-w-[1320px]`) floating over a soft cool-grey backdrop in **Light** (primary) mode and a deep navy backdrop in **Dark** mode, paired with pale-aqua hero panels, geometric headings, condensed tabular stats, pastel gradient icon tiles, and an orange-red accent reserved strictly for primary actions, active indicators, and decorative glow.

## 1. Color Tokens (`src/index.css`)

| Role | Light (`:root`) | Dark (`.dark`) | Usage |
| --- | --- | --- | --- |
| `--backdrop` | `linear-gradient(160deg, #dfe5ec 0%, #f2f5f9 100%)` | `#0a0f18` | Page background behind shell |
| `--shell` | `#ffffff` | `#131b2a` | App shell & primary card surfaces |
| `--surface-2` | `#f5f7fa` | `#1a2436` | Inputs, tracks, inner tiles, pill tracks |
| `--hero-tint` | `#e3f4f8` → `#eef8fb` | `#14303a` → `#173a46` | Pale-aqua / deep-teal hero panels |
| `--border` | `#e6eaf0` | `rgba(255, 255, 255, 0.08)` | Hairline borders & dividers |
| `--text` | `#131a2e` | `#eef2f8` | Primary headings & body text |
| `--text-muted` | `#5b6475` | `#9aa7bd` | Secondary labels & metadata (≥4.5:1 AA) |
| `--accent` | `#ff4d1c` | `#ff4d1c` | Active nav dot, glows, map pin, decorative highlights |
| `--accent-solid` | `#d93a0b` | `#d93a0b` | Solid CTA fill paired with `#ffffff` text (≥4.6:1 contrast) |
| `--accent-soft` | `#ffe9e1` | `rgba(255, 77, 28, 0.16)` | Focus halos, subtle active fills, text-link underline band |

### Semantic Status Tokens (Icon + Text Always)
Orange (`#ff4d1c` / `#d93a0b`) is never used for status badges, errors, or body text.

- **Submitted / Info**: `--rgb-info` (`#2563eb` Light, `#60a5fa` Dark)
- **Assigned / In Progress**: `--rgb-indigo` (`#6d28d9` Light, `#a78bfa` Dark)
- **Resolved / On Track**: `--rgb-success` (`#15803d` Light, `#4ade80` Dark)
- **Warning (75% SLA)**: `--rgb-amber` (`#a16207` Light, `#facc15` Dark)
- **Urgent (90% SLA)**: `--rgb-urgent` (`#b45309` Light, `#fb923c` Dark)
- **Breached / Escalated / Danger**: `--rgb-crimson` (`#c81e3a` Light, `#fb7185` Dark)
- **Paused**: `--rgb-paused` (`#64748b` Light, `#94a3b8` Dark)

## 2. Typography

- **Display headings (`font-display`)**: `Outfit` (700–800, `-0.02em` tracking) with `Plus Jakarta Sans Variable` & `Noto Sans Tamil` fallbacks.
- **Body (`15px`, `line-height: 1.6`)**: `Plus Jakarta Sans Variable`, `Noto Sans Tamil` (`html[lang='ta']` uses `line-height: 1.65`).
- **Stat numerals (`font-stat`)**: `Barlow Condensed` (600–700, `tabular-nums`) for KPI tiles, SLA ring centers, and OTP boxes.
- **Monospace (`font-ticket`)**: `JetBrains Mono Variable` for ticket numbers, coordinates, and timestamps.
- **Hero taglines (`.civic-tagline`)**: `11px`, weight `600`, tracking `0.14em`, controlled via `--tagline-transform`.

## 3. Shape & Component Recipes

- **Radius scale**: Shell `32px` desktop / `24px` top mobile (`24px` hero panels, `22px` cards, `16px` inner tiles, `14px` icon tiles, `rounded-full` buttons/inputs/tabs).
- **Buttons (`src/components/ui/Button.tsx`)**:
  - `primary`: `--accent-solid` pill (`48px` md), white label, trailing `28px` white-bordered arrow circle (`3px` hover nudge, spinner while loading).
  - `secondary`: white/`--shell` pill with `1px` border.
  - `danger`: danger outline that fills on hover.
- **Gradient Icon Tiles**: `.civic-tile-coral`, `.civic-tile-mint`, `.civic-tile-sky`, `.civic-tile-lavender`, `.civic-tile-sun`, and `.civic-tile-accent` (`#ff6a42` → `#d93a0b`).
- **Tabs & Segmented Controls (`AdminTabs`, `SegmentedControl`)**: `--surface-2` pill track with a sliding `--shell` card thumb and a `#ff4d1c` dot before active main tabs.

## 4. Accessibility & Motion

- Focus indicator: `2px solid var(--text)` outline + `3px` `--accent-soft` glow ring on `:focus-visible`.
- Respects `prefers-reduced-motion`: springs, staggers, count-ups, and ambient tile drifts degrade cleanly to instant transitions or fades (`src/tokens/motion.ts`).
- Color & theme switches crossfade cleanly over `250ms`.
