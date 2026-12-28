# Theme & Styling Guide

This project uses a **minimal, coherent architectural styling system** built on Tailwind CSS. Every component must use our shared design tokens—never hardcode hex values, arbitrary drop shadows, or physical `left`/`right` classes inside components.

## 1. Where the Theme Lives

- **Tailwind v4:** `src/styles/globals.css` (uses `@theme`, `@layer base`, and `@layer components`)
---

## 2. Core Principles

- **60-30-10 Color Rule:**
  - **60% Neutral Surfaces:** Crisp white (`bg`) and soft off-white (`surface-subtle`) backgrounds.
  - **30% Structure & Typography:** Dark ink text (`ink`), hairline dividers (`border`), and grounded header/footer chrome.
  - **10% Complementary Accents:** `primary` (Deep Teal) for brand elements and links; `accent` (Warm Terracotta) strictly for main conversion CTAs.
- **Zero-Shadow Policy:** Do not use `shadow-*` utilities on cards, buttons, or inputs. Use `1px` hairline borders (`border border-border`) for separation and subtle background shifts (`bg-surface-subtle`) for hover states.
- **Single Source of Truth:** Always use theme tokens (`bg-primary`, `text-ink-muted`, `border-border`) instead of hardcoded hex codes.
- **Bilingual / RTL Ready:** Always use CSS logical properties / Tailwind logical utilities so English (LTR) and Arabic (RTL) mirror automatically.

---

## 3. Color Palette

| Role | Tailwind Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **Canvas (60%)** | `bg` | `#FFFFFF` | Main page background, card surfaces, form inputs |
| **Subtle Surface** | `surface-subtle` | `#F6F7F8` | Page headers, alternating bands, sidebar summary boxes, image placeholders |
| **Border / Divider** | `border` | `#DDE2E5` | `1px` hairlines for cards, accordions, inputs, and section dividers |
| **Ink / Primary Text (30%)** | `ink` | `#0F171A` | Headings, body copy, top utility bar, dark footer background |
| **Muted Text** | `ink-muted` | `#526066` | Breadcrumbs, metadata, secondary descriptions, helper text |
| **Primary (Brand)** | `primary` | `#0F5C66` | Brand mark, section eyebrows, active nav underline, inline links, key stats, checkmarks |
| **Primary Hover** | `primary-hover` | `#0B464E` | Hover state for primary links and controls |
| **Accent (Complementary)** | `accent` | `#C4532D` | High-priority conversion CTAs (`Apply now`, `Search`, `Register`), full-width promo banners |
| **Accent Hover** | `accent-hover` | `#A64222` | Hover state for accent CTA buttons |

> **Rule:** Use `bg-accent` **at most once** per viewport section so primary actions stand out clearly.

---

## 4. Typography

- **LTR Font:** `Inter`
- **RTL Font:** `IBM Plex Sans Arabic` (switches automatically via `[dir="rtl"]`)

| Element | Size | Weight | Line Height | Tracking | Color |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Eyebrow / Category Label** | `11px–12px` (uppercase) | `700` | — | `0.08em` | `text-primary` |
| **Page Title (`H1`)** | `clamp(2rem, 4vw, 3rem)` | `700` | `1.1` | `-0.02em` | `text-ink` |
| **Section Heading (`H2`)** | `clamp(1.5rem, 2.5vw, 2rem)` | `700` | `1.2` | — | `text-ink` |
| **Card Title (`H3`)** | `1.125rem` (`18px`) | `700` | `1.3` | — | `text-ink` |
| **Body (Prose)** | `1rem` (`16px`) | `400` | `1.55` | — | `text-ink` or `text-ink-muted` |
| **Body (Cards / Lists)** | `0.875rem` (`14px`) | `400` | `1.55` | — | `text-ink-muted` |
| **Meta / Tag Pill** | `12px` | `600` | — | — | `text-ink` on `bg-surface-subtle` |

---

## 5. Spacing, Layout & Shape Rules

- **Base Rhythm:** `8px` increments (`4px` micro-gaps only inside badges or icon-label pairs).
- **Page Container:** Max width `1200px–1280px`, centered, horizontal padding `24px` mobile (`px-6`) / `32px` desktop (`md:px-8`). Use `.container-page`.
- **Section Padding:** `40px` mobile (`py-10`) / `64px–80px` desktop (`md:py-16 lg:py-20`). Use `.section-band`.
- **Grid Gaps:** `24px` (`gap-6`) between cards and columns.
- **Border Radius:** `0px` (`rounded-none`) on cards, containers, banners, and images; `2px` max (`rounded-[2px]`) on buttons, inputs, and tags.
- **Inputs & Focus:** Height `44px` (`h-[44px]`), horizontal padding `12px` (`px-3`), and visible focus ring (`2px solid var(--color-primary)` with `outline-offset: 0`).

---

## 6. RTL / LTR Tailwind Cheat Sheet

Always use logical utilities instead of physical left/right ones:

| Avoid (Physical) | Use Instead (Logical) |
| :--- | :--- |
| `ml-*` / `mr-*` | `ms-*` / `me-*` |
| `pl-*` / `pr-*` | `ps-*` / `pe-*` |
| `text-left` / `text-right` | `text-start` / `text-end` |
| `left-*` / `right-*` | `start-*` / `end-*` |
| `border-l` / `border-r` | `border-s` / `border-e` |
| Static arrow `→` | `<span aria-hidden="true" className="rtl:rotate-180">→</span>` |

---

## 7. Reusable Component Classes & Examples

### Buttons
```tsx
{/* Primary Conversion CTA (at most once per viewport section) */}
<button className="btn-accent">Apply now</button>

{/* Secondary / Outline */}
<button className="btn-outline">Download brochure</button>

{/* Text Action Link */}
<a href="/programs" className="btn-link">
  Explore programs <span aria-hidden="true" className="rtl:rotate-180">→</span>
</a>
