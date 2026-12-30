# Design Direction: RedPen Desk (紅筆作文批改站)

## Identity & Mood
- **Product**: Standalone desktop workstation for teachers grading photographed or scanned student essays using custom rubrics and web AI (ChatGPT, Claude, Gemini).
- **Personality**: Editorial, calm, tactile, paper-and-ink clarity. Feels like a teacher's organized grading desk rather than a generic SaaS dashboard.
- **Dials**: `ENERGY 2 / RHYTHM 2 / MOTION 1` (focused desktop productivity tool; crisp hover and focus states only, zero decorative loops or glow).

## Palette
- **Base surface (desk)**: `#F4F1EA` (warm archival paper)
- **Elevated sheet (cards / panels)**: `#FFFFFF` with `1px solid #DFDAD0` hairline border
- **Subtle inset surface**: `#FAF8F4`
- **Primary ink**: `#1E1D1A` (high-contrast charcoal, >13:1 on white)
- **Secondary ink**: `#57534A` (>6.8:1 on white)
- **Primary accent (teacher's red pen)**: `#B83227` (hover `#9A281F`, text on accent `#FFFFFF`, contrast >5.7:1). Used strictly for primary actions and active step indicator.
- **Semantic annotation inks (canvas overlays & error tags only)**:
  - `spelling`: `#C93326` (vermilion)
  - `grammar`: `#B85D00` (amber ink)
  - `semantic`: `#1B5E9E` (cobalt ink)
  - `praise`: `#1C7447` (forest ink)

## Typography
- **UI & Chinese/English prose**: `-apple-system, BlinkMacSystemFont, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", "Segoe UI", sans-serif` (chosen for sharp Traditional Chinese and English legibility on both macOS and Windows).
- **Scores & coordinates**: Same sans family with `font-variant-numeric: tabular-nums` so columns and totals align cleanly.
- **No decorative monospace headings, no em dashes in UI copy, no decorative emoji.**

## Layout & Radii
- **Structure**: Purpose-built 3-zone grading workstation:
  1. Compact top bar (app title, 4-step workflow indicator, bridge status indicator, extension setup guide trigger).
  2. Left workflow drawer (Step 1 Rubric & Weights, Step 2 Essay Images, Step 3 AI Web Bridge & manual fallback).
  3. Main workspace: center interactive essay image canvas (with zoom, drag/resize annotation boxes, draw new box) + right synced Rubric Scorecard & Annotation Inspector.
- **Radii**: `6px` for inputs and buttons, `8px` for panels, `4px` for compact category tags. No pill-everything styling.
- **Shadows**: Flat by default; subtle `0 1px 2px rgba(30, 29, 26, 0.06)` only on floating canvas toolbar and modals to signal elevation.
