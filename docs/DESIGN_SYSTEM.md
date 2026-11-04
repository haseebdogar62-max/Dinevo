# CafeOS Design System

Status: **specified 2026-10-31, implemented in Phase 1 milestone 1B (web: built and tested; Flutter: compiled and tested in CI, not yet seen on a phone - see section 14).**
Applies to **all five applications**: Customer App, Customer Website, Restaurant Admin App, Restaurant Admin Dashboard, Super Admin Dashboard. It is **mandatory in every phase**, not a final-phase polish task.
Source: owner's "Premium Visual Design and Animation" requirements. Where this file and the original master prompt disagree on colours, **this file wins**. Architecture, security and the no-payment-gateway policy are unchanged.

## 1. Principles

1. Premium commercial product. No plain, generic or default-looking screens.
2. Colour carries meaning. The same action always has the same colour in all five apps.
3. Motion is purposeful, smooth and never distracting.
4. Beauty never beats readability: WCAG 2.2 AA is the floor.
5. Design system first, screens second. Screens are built only from system components.
6. Every screen is designed on its own. One generic layout is not reused for all modules.

## 2. Colour system

### 2.1 Palette and measured contrast

Contrast measured on 2026-10-31 (WCAG relative-luminance formula). "White" = label `#FFFFFF`, "Dark" = label `#111827`. AA needs 4.5:1 for normal text.

| Colour | Hex | White label | Dark label | Result |
|---|---|---|---|---|
| Purple | `#6C4CF1` | 5.33 | 3.33 | Passes with white |
| Violet | `#8B5CF6` | 4.23 | 4.19 | Fails both. Button fill uses `#8452F5` (white 4.66) |
| Pink | `#EC4899` | 3.53 | 5.03 | White fails. Button fill uses `#DD1779` (white 4.69) |
| Blue | `#2563EB` | 5.17 | 3.43 | Passes with white |
| Cyan | `#06B6D4` | 2.43 | 7.31 | Use **dark** label |
| Teal | `#0D9488` | 3.74 | 4.74 | White fails. Button fill uses `#0B8177` (white 4.75) |
| Green | `#16A34A` | 3.30 | 5.38 | White fails. Button fill uses `#12863D` (white 4.66) |
| Orange | `#F97316` | 2.80 | 6.33 | Use **dark** label |
| Yellow | `#EAB308` | 1.92 | 9.25 | Use **dark** label |
| Red | `#EF4444` | 3.76 | 4.71 | White fails. Button fill uses `#E71414` (white 4.66) |
| Indigo (added) | `#4F46E5` | 6.29 | 2.82 | Needed because "Dashboard: Indigo" is not in the palette |
| Grey (added) | `#64748B` | 4.76 | 3.73 | Needed for Cancel |
| Dark | `#111827` | | | Dark theme background, dark labels |
| Light | `#F8FAFC` | | | Light theme background |

**Rule (important):** the vivid colours stay as given for icons, accents, borders, charts, glows and large decorative areas. A **button fill that carries a small label** must pass 4.5:1, so it uses the deepened shade above, or a dark label on the light hues (Cyan, Orange, Yellow). The look stays colourful; the text stays readable. An automated test checks every fill/label pair.

### 2.2 Action colours (buttons)

Every button has an `intent`. The `Button` component has no default intent, so a button without a meaning cannot be built.

| Intent | Colour | Fill | Label | Ratio |
|---|---|---|---|---|
| save, confirm | Green | `#12863D` | white | 4.66 |
| add | Blue | `#2563EB` | white | 5.17 |
| edit | Orange | `#F97316` | dark | 6.33 |
| delete | Red | `#E71414` | white | 4.66 |
| print | Purple | `#6C4CF1` | white | 5.33 |
| search | Cyan | `#06B6D4` | dark | 7.31 |
| export | Teal | `#0B8177` | white | 4.75 |
| cancel | Grey | `#64748B` | white | 4.76 |
| dashboard | Indigo | `#4F46E5` | white | 6.29 |

Module accents (navigation, headers): Dashboard Indigo, Orders Blue, Inventory Teal, Reports Purple, Expenses Orange. Remaining modules (menu, customers, staff, delivery, POS, kitchen, tables, settings) get accents from the remaining hues. They are shown in the Phase 1 gallery for the owner's approval before use.
Extra intents needed later (accept order = green, reject = red, warning = yellow) follow the same hues. POS payment-method buttons (Cash at Counter, Cash on Delivery, Bank Transfer, JazzCash, Easypaisa) get distinct colours plus an icon and label. They are proposed in Phase 4 and shown to the owner first. **No card payment button exists.**

### 2.3 Status colours
Order and payment states are colour-coded, **always with an icon and a text label** (never colour alone): placed Blue, accepted Indigo, preparing Orange, ready Green, out for delivery Cyan, completed Teal, cancelled/rejected Red, pending verification Yellow, verified Green.

### 2.4 Gradients
| Name | Decorative stops | Button stops (small label) |
|---|---|---|
| brand | Purple `#6C4CF1` to Pink `#EC4899` | `#6C4CF1` to `#DD1779`, white label |
| ocean | Blue `#2563EB` to Teal `#0D9488` | `#2563EB` to `#0B8177`, white label |
| sunset | Orange `#F97316` to Red `#EF4444` | same stops, dark label (min 4.71) |
| royal | Purple `#6C4CF1` to Blue `#2563EB` | same stops, white label |

Vivid decorative stops are used only behind large text (3:1) or with a dark overlay. A test samples 10 points along every button gradient and fails if any point is under 4.5:1.

### 2.5 Neutrals (measured)
| Token | Light theme | Dark theme |
|---|---|---|
| Background | `#F8FAFC` | `#111827` |
| Text primary | `#111827` (16.96) | `#F8FAFC` (16.96) |
| Text secondary | `#475569` (7.24) | `#CBD5E1` (11.95) |
| Text muted | `#64748B` (4.55, only on `#F8FAFC` or white) | `#94A3B8` (6.92) |
Surfaces are layered (background, surface-1, surface-2, overlay) with subtle shadows in light theme and lighter surface tints in dark theme.

## 3. Typography
- Latin: **Plus Jakarta Sans** (proposed). Urdu: **Noto Nastaliq Urdu** (proposed). Both are open-licence fonts, bundled locally (Google Fonts is blocked in the dev sandbox). npm packages exist for both: `@fontsource/*` for web and `@expo-google-fonts/*` for Flutter TTF (TTF presence verified for Noto Nastaliq Urdu on 2026-10-31).
- Scale: 12 / 14 / 16 / 18 / 20 / 24 / 30 / 36 / 48. Body 16 (web 15 minimum in dense tables). Inputs 16 to avoid mobile zoom.
- Urdu needs more line height (about 1.9) and extra padding in buttons and table rows. Tested with real Urdu strings in every screenshot.
- Fonts are confirmed by the owner in the Phase 1 gallery before wide use.

## 4. Shape, elevation, glass
Radius 8 / 12 / 16 / 24. Spacing on a 4 px grid. Three shadow levels. **Glass** (backdrop blur) only over gradient headers and hero cards, always with a solid fallback and a contrast check on the text above it.

## 5. Motion

| Token | Duration | Use |
|---|---|---|
| instant | 100 ms | Press feedback |
| fast | 150 ms | Hover, focus, ripples |
| base | 220 ms | Dropdowns, fades, cards |
| slow | 300 ms | Modals, sidebar, page transitions |
| emphasized | 450 to 800 ms | Count-up, chart draw, success check, order status change |
| splash | 1,200 to 1,800 ms | Splash and welcome only |

Easing: decelerate for entering, accelerate for leaving, standard for moving. Ordinary interactions stay within 150 to 300 ms.
Required animations (all five apps where the element exists): splash, welcome, page transitions, fade/slide-in, button hover and press, mobile ripple, card hover, sidebar, dropdown, modal open/close, charts, progress bars, loaders, skeleton shimmer, notifications and toasts, success check, order status transitions, cart item add/remove, add-to-cart feedback, dashboard count-up.
**Reduced motion:** web honours `prefers-reduced-motion` (transitions become short fades, count-up jumps to the value, shimmer and parallax off). Flutter honours the system "remove animations" setting. Tested in CI by emulation.
**Performance:** animate `transform` and `opacity` only, no layout-thrashing animations, no animation that blocks input, 60 fps target on mid-range Android (checked on a real device by the owner).
Libraries (proposed): web CSS transitions plus Motion (`useReducedMotion`), Recharts for charts. Flutter implicit animations, `flutter_animate`, `fl_chart`.

## 6. Components

Built once in the design system, in two implementations from the same tokens: **web** (`packages/design-system`, React + Tailwind, shown in Storybook) and **Flutter** (`packages/mobile_core`, Material 3 base, shown in a gallery screen). Every component has these states designed and tested: default, hover, focus, pressed, disabled, loading, error, success where relevant.

| Group | Components |
|---|---|
| Buttons | Gradient button, animated button (hover, press, loading), icon button, floating action button |
| Surfaces | Dashboard card (icon, value with count-up, trend), glass card, content card, gradient header |
| Navigation | Modern top/navigation bar, animated sidebar (collapse, active indicator, module colours), tabs, breadcrumbs |
| Inputs | Search field, attractive dropdown/select with animation, text input, OTP input, date picker, switches, filter chips |
| Data | Modern table (sticky header, sorting, row hover, density, mobile card mode), status badge, charts (animated), progress indicators, order-status timeline |
| Feedback | Custom modal, confirmation dialog (coloured by intent), toast with animation, empty state (original illustration), loading skeleton with shimmer, success check animation |

Dead controls are not allowed: a component requires an action (`onPress`, `href` or form submit). Empty handlers are banned by lint.

## 7. Screen-by-screen direction

| App / module | Direction |
|---|---|
| Customer app and website | Premium food-delivery feel, large food imagery, attractive restaurant cards, rich product details, animated cart, beautiful checkout, order-tracking timeline |
| Restaurant Admin | Professional analytics dashboard, beautiful navigation, colourful action buttons, modern management tables, attractive forms, advanced filters |
| POS | Large colourful product buttons, clear billing area, fast touch-friendly controls, distinct payment buttons, animated cart and totals |
| Kitchen (KDS) | Clear order cards, colour-coded states, preparation timers, smooth status updates |
| Super Admin | Premium SaaS dashboard, revenue analytics, restaurant statistics, subscription cards, security monitoring screens |

Each screen gets its own layout brief before it is built. No fake data: dashboards show real data or a designed empty state, never invented charts.

### Visual deliverables by phase
| Phase | Visual deliverables |
|---|---|
| 1 | Tokens, full component library (web and Flutter), gallery, themes, RTL. Premium login, MFA, sessions, password reset, staff, tenant screens. Animated sidebar/header shells. Splash and welcome in both Flutter apps |
| 2 | Customer app and website experience (restaurant cards, product details, animated cart, checkout, tracking timeline), PWA, branded restaurant portals |
| 3 | Admin analytics dashboard with real data, management tables, forms, filters |
| 4 | POS, KDS, tables and QR, payment verification and refund screens |
| 5 | Inventory, expenses, HR, delivery screens |
| 6 | Notification centre, payment proof and verification UI |
| 7 | Super Admin SaaS dashboard, subscription cards, security monitoring |
| 8 | AI screens (generation previews, quotas, insights) |
| 9 | Full visual audit of all five apps, release builds |

## 8. Responsive, Android feel, RTL, accessibility

- Breakpoints: mobile under 640, tablet 640 to 1023, desktop 1024 and above. POS and KDS are designed for landscape tablets too.
- Android-native feel: Material 3 motion, ripples, predictive back, edge-to-edge, haptic feedback on key actions.
- English LTR and Urdu RTL: CSS logical properties, mirrored directional icons, Urdu fonts, mixed-direction numbers tested, long Urdu strings tested.
- Light and dark themes in every component and every screenshot.
- WCAG 2.2 AA: text 4.5:1, UI components and focus rings 3:1, visible focus on every control, full keyboard operation (focus trap in modals, arrow keys in menus), correct labels for screen readers, status never by colour alone, touch targets at least 48 dp (mobile) / 44 px (web), text scaling to 200% without overlap.

## 9. Icons and imagery
One icon set per platform (Lucide on web, a matching Lucide Flutter package or Material Symbols Rounded as fallback). No placeholder icons and no emoji used as icons. Illustrations are original SVGs written for CafeOS. Food photography in Phase 2 comes from the restaurant's own uploads or properly licensed images, never scraped. AI-generated food images arrive in Phase 8.

## 10. How it is built
- `packages/design-tokens`: single source of colours, type, spacing, motion. A generator creates the Tailwind preset and CSS variables for web and the Dart theme for Flutter. Generated files are never edited by hand, so web and Android cannot drift apart.
- Lint and CI: no raw hex colours outside tokens, `Button` requires `intent`, no empty handlers, contrast test for every fill/label pair and gradient.
- Storybook (web) and a gallery screen (Flutter) show every component in every state.

## 11. Design quality gate (every phase, before the phase can be called complete)

1. Inspect every screen visually.
2. Verify every button has a meaningful action.
3. Check button colours and consistency against section 2.2.
4. Test all animations.
5. Test responsive layouts (mobile, tablet, desktop).
6. Check light and dark themes.
7. Check Urdu RTL layouts.
8. Fix overlaps and visual defects.
9. No placeholder icons or unfinished components.
10. Keep the whole platform consistent.

Evidence for the gate is stored in `docs/test-reports/visual/phase-N/`: screenshot matrix (3 viewports x light/dark x LTR/RTL), accessibility scan output, reduced-motion check, and the signed checklist. A phase with a failing gate item is not complete.

## 12. What can and cannot be verified in the dev sandbox (checked 2026-10-31)

| Check | Where |
|---|---|
| Web screenshots, dark/light, RTL, reduced-motion emulation | Sandbox (Playwright Chromium verified) |
| Contrast calculations | Sandbox |
| Accessibility scan (axe) of web pages | Sandbox |
| Flutter golden tests, widget tests, APK builds | CI or owner's computer (Flutter cannot be installed here) |
| 60 fps smoothness, ripple/haptic feel, printer output | Real Android device (owner) |

## 13. Open decisions
1. Accept the contrast rule in section 2.1 (deepened fills, dark labels on Cyan, Orange, Yellow).
2. Accept the two added colours: Indigo `#4F46E5`, Grey `#64748B`.
3. Confirm fonts after seeing the Phase 1 gallery.
4. Approve module accent colours and (in Phase 4) payment-method colours when shown.

## 14. As built in Phase 1B (what changed from the specification, and what is where)

**Where things are.** `packages/design-tokens` (source of truth + generator + 68 tests) -> generated `tokens.css`, `tailwind-theme.css`, `tokens.json`, and `packages/mobile_core/lib/src/theme/generated/cafe_tokens.dart`. `packages/design-system` (React components, Storybook, 41 tests). `packages/mobile_core` (Flutter theme, components, auth client, shared screens). `packages/web-core` (BFF, i18n, shell glue for the three web apps).

**Decisions that differ from, or add to, the specification** (owner confirmation still wanted, see section 13):
1. **Muted text colour.** Light theme muted text is `#586579` (not `#64748B`) so that it reaches 4.5:1 on every surface, including the tinted ones. Dark muted text is `#94A3B8`.
2. **Fills and labels.** Deepened fills with white labels: green `#12863D`, red `#E71414`, teal `#0B8177`, pink end of the brand gradient `#DD1779`. Dark labels on cyan, orange, yellow. Measured: every button label, in rest, hover and pressed state, is at least 4.66:1 (both the TypeScript token tests and the Dart token tests assert this; the numbers were also recomputed independently for the Dart values).
3. **Breakpoints.** Tailwind v4 here has `sm 640`, `lg 1024`, `xl 1280` only (`md:` and `2xl:` do not exist). Mobile < 640, tablet 640-1023, desktop >= 1024, wide >= 1280.
4. **Fonts.** Plus Jakarta Sans (400, 600, 800) for Latin and Noto Nastaliq Urdu (400, 700) for Urdu, both SIL OFL 1.1, bundled (no runtime download). Latin glyphs keep Jakarta in Urdu text; Urdu glyphs fall back to Nastaliq. Urdu line height 1.9. Weights 500 and 700 are not bundled for Latin: the engine picks the nearest (600 / 800).
5. **Animation.** All 21 animations from section 5 exist in the catalogue with duration, curve and reduced-motion strategy. Keyframes use only `transform` and `opacity`; the one documented exception is the sidebar width collapse. With "reduce motion" on, count-ups jump to the final number, spinners and shimmer become still, and the rest become a 100 ms fade.
6. **Empty and unavailable values.** A number that is not available (no permission, request failed) is shown as an em dash with a spoken hint, never as `0`.
7. **Inputs.** Label always above the field; errors always with an icon and text; password show/hide; six-box one-time-code input that supports paste and autofill.

**Not yet done in 1B (honest list).**
- The Flutter gallery screen (every component in every state) is **not** built; Storybook covers the web side. The Flutter components are covered by 51 widget and unit tests, which pass in CI (2026-11-03). Nobody has looked at them on a real screen yet.
- Illustrations: the empty states use icons, not original illustrations.
- Visual-regression *baselines* (pixel comparison between runs) are not stored; the matrix produces screenshots, overflow, console and accessibility results for each run as evidence.


## 15. Mobile welcome screen, language switch and entry buttons (owner decision, 2026-11-04)

The owner installed the debug APK on a real phone (first real-device check) and asked for three changes: an Urdu option that can be found before signing in, an app that opens on an animated welcome screen, and one colour family for the entry buttons. Three designs were shown on a canvas (A "Aurora" dark glow, B "Steam" light cup with steam, C "Split" colour hero with a sheet); **the owner chose B**.

- **Welcome screen (B).** Language switch at the top; a soft disc with a coffee cup that drops in with a small bounce; three steam wisps; name, tagline and one sentence staggering in; "Sign in" (filled) and "Create account" (outlined, customer app only) pinned to the bottom. The picture shrinks on short screens instead of pushing the buttons off screen. Both themes use token colours only (module "dashboard" accent, its chip and ink colours); no colour is written by hand.
- **Motion.** Intro about 1.5 s. The steam rises **twice and then stops** (about 8 s in total): endless motion costs battery and is tiring for some readers, so this is a deliberate change from the canvas preview, where it looped. With "Remove animations" on the whole picture appears at once and the steam stays hidden. A widget test proves the animation ends by itself.
- **Language switch (`CafeLanguageToggle`).** "English | اردو" on the welcome, sign-in, two-step and register screens (before: only in Settings after sign-in, which a person who cannot sign in can never reach). Labels stay in their own script and on the same sides in both languages. Wired through `LanguageScope`, so screens need no extra parameters.
- **Entry buttons.** Sign in, Verify, Create account and the post-registration Sign in use the indigo `dashboard` intent (before: green for sign in, a different colour for create account, and a gradient on the welcome screen). The second action on the welcome screen is the new outlined `CafeSecondaryButton`, which uses the accent's readable ink so it passes contrast in dark mode too. The rule "colour tells the action" (section 2.2) still holds for everything inside the apps; the entry flow is treated as one action family.
- **Start-up.** The fixed 1.5 s splash is gone: a signed-out visitor lands on the animated welcome screen as soon as the saved session has been checked. The logo splash still shows while a saved session is being restored from the network.
- **Not changed.** The three web apps keep their own sign-in screens and button colours; align them if the owner wants the same indigo there.

Verified by CI (https://github.com/haseebdogar62-max/cafeos/actions/runs/41781828257): analyze no issues, 66 tests in `mobile_core` (15 new), debug APKs built. Not verified: how it looks on the phone after this change (the owner has to install the new APK).
