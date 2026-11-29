# Load More Anything — Codex Implementation Sprint Prompts (Sprints 1–4)

> **How to use this file:** Hand Codex one sprint at a time (e.g., *"Implement Sprint 1 from `docs/codex-sprint-prompts.md`"*), review and test the uncommitted diff, commit when satisfied, then move to the next sprint.
> **Repos covered:**
> - **Free:** `/Users/akshuvo/Local Sites/grid-master/app/public/wp-content/plugins/ajax-load-more-anything`
> - **Pro:** `/Users/akshuvo/Local Sites/grid-master/app/public/wp-content/plugins/load-more-anything-pro`

---

## Global Rules (Apply to Every Sprint)

1. Read `AGENTS.md` and `docs/integrations.md` in Free and `AGENTS.md` in Pro before making edits.
2. Verify `git rev-parse --show-toplevel`, `git branch --show-current`, and `git status --short` separately in both repos.
3. **Never commit, push, or publish** unless explicitly requested—leave all changes uncommitted in the working tree.
4. **Never rename `ajax-load-div.php`** or break backward compatibility with existing `ald_options` keys, legacy migration, WPML domain (`'Load More Anyting'`), or public frontend classes/events (`.loadMoreBtn`, `.ald-ajax-btn`, `.ald-count`, `ald_ajax_content_ready`, `ald_ajax_content_loaded`, `ald_ajax_content_success`).
5. Enforce WordPress security & coding standards: `ABSPATH` guard in every PHP file, `current_user_can( 'manage_options' )` + `wp_verify_nonce()` on all admin AJAX/REST mutations, `wp_unslash()` + strict sanitization on all input, context-appropriate escaping on all output, text domain `'ajax-load-more-anything'` (Free) and `'load-more-anything-pro'` (Pro), and keep admin UI/JS/CSS strictly scoped to `toplevel_page_ald_setting`.
6. Never test licensing against production (`https://portal.addonmaster.com`); use `http://portal-addonmaster.local/` only.
7. Update `docs/` and `../load-more-anything-pro/AGENTS.md` whenever hooks, options, or runtime behavior change.

---

## Sprint 1 — Phase A Quick Wins (Free `3.3.11`: Reliability, Onboarding, WP.org SEO, Playground Preview & In-Admin CRO)

**Target Repo:** `ajax-load-more-anything` (verify compatibility with `load-more-anything-pro` active; do **not** unlock Pro's `custom_button` in Free yet).

### Scope
1. **Fix Live `404` Links & Admin CSS Specificity Bugs:**
   - Replace dead `https://addonmaster.com/submit-a-ticket/` (HTTP 404) with `https://addonmaster.com/contact/` in `admin/Menu.php` (line ~185) and `README.txt` (line ~49).
   - Replace the 5 dead `plugins.addonmaster.com/...` demo links in `README.txt` (lines ~39–43) with clean links under `https://addonmaster.com/demo/load-more-anything/`.
   - Fix 4 verified CSS bugs in `assets/admin.css` (and rebuild `assets/admin.min.css` if present):
     - Scope `.ald-input, .ald-select` (lines 868–881) under `body.wp-core-ui .ald-app` so WP Core `forms.css` doesn't override `border-radius` or truncate `<select>` to `400px` (`max-width: 25rem`).
     - Scope `.ald-input:focus, .ald-select:focus` (lines 897–901) under `body.wp-core-ui .ald-app` so the focus ring isn't stripped by WP Core.
     - Scope `.ald-select[disabled]` (lines 903–908) under `body.wp-core-ui .ald-app select.ald-select[disabled]` using `background-color: var(--ald-surface-subtle);` (not `background:` shorthand, which wipes the SVG chevron).
     - Put `-webkit-appearance: none; -moz-appearance: none;` before `appearance: none;` on `select.ald-select` and split background properties cleanly.
     - Add `flex: 1 1 0; min-width: 0;` to `.ald-card__head > div` so the `Pro` badge does not wrap under descriptions.

2. **Eliminate First-2-Minute Disappearing-Content & Layout Bugs:**
   - **Fail-open General DOM hiding (`inc/ald-functions.php` + `assets/scripts.js`):** Remove unconditional `<head>` `{load_selector} { display: none; }` (`inc/ald-functions.php` line ~502). Hide items via JS-applied `.ald-item-hidden { display: none !important; }` ONLY after confirming both container and repeated items exist. Removing `.ald-item-hidden` preserves native `grid`/`flex`/`table-row` display automatically when `display_type === 'default'` and fixes `:hidden` counter bugs inside collapsed tabs (count `.ald-item-hidden` instead of `:hidden`). Keep Pro's explicit `display_type` overrides working.
   - **Accessible, zero-gap hidden Ajax pagination (`inc/ald-functions.php` line ~513):** Replace `{ visibility: hidden; }` on `wrapper_to_hide` with visually-hidden `.ald-sr-only` clip styles so whitespace collapses to `0` while links remain Google-crawlable, screen-reader accessible, and observable by `IntersectionObserver` (verify `IntersectionObserver` triggers cleanly).
   - **General Button Placement (`assets/scripts.js` + `admin/functions.php`):** Add per-wrapper `button_placement` (`'inside'` default for existing wrappers; `'after'` available and used for Flex/Grid presets) so `.loadMoreBtn` can be inserted after a Flex/Grid container inside `.ald-btn-wrap`.
   - **Admin-only Selector Diagnostic Hint:** For logged-in `manage_options` users only, log a clear browser console warning when an active wrapper's selector matches `0` elements on the current page.

3. **Upgrade Presets, Active-Stack Auto-Detection & Wrapper Controls:**
   - Make Overview Quick-Start Recipe chips (`admin/Menu.php` lines 266–271) clickable to jump to the relevant tab and pre-populate/add that preset.
   - Add server-side **Active-Stack Auto-Detection** on Overview (detect WooCommerce, Elementor, Block Theme `wp_is_block_theme()`, Post Grid Master `GRIDMASTER_VERSION`, Astra, Kadence, GeneratePress, Blocksy, Storefront, Divi, Bricks) showing tailored 1-click preset pills.
   - Fix `wp_blog` Ajax preset (`admin/functions.php` line ~156) so it doesn't self-nest pagination when appending to `.site-main`.
   - Add Ajax presets for **WooCommerce Product Collection (Block Theme)** (`.wc-block-product-template` + `.wp-block-query-pagination-next` / `.wp-block-query-pagination`), **Astra**, **Kadence**, **GeneratePress**, **Bricks**, and **Divi**.
   - Add per-wrapper **Enable/Disable toggle** (`enabled`, default `'yes'`) and **Duplicate** button for General and Ajax wrappers.

4. **In-Admin Conversion Funnel Fixes (Strictly Scoped to `page=ald_setting`):**
   - Replace single `ALD_GOPRO_URL` (`ajax-load-div.php` line ~94) with `ald_get_pro_url( $surface = 'general' )` appending `utm_source=dashboard&utm_medium={surface}&utm_campaign=wpuser` across all upgrade CTAs.
   - Upgrade `ald_plugin_pro_modal()` (`admin/functions.php` lines 788–862) + `assets/admin.js` so each locked trigger displays a **contextual headline, description, and CTA URL**.
   - Add visible `.ald-pro-lock` modal triggers on silent-disabled Pro `<option>`s (`admin/functions.php` lines ~427, 648, 656: `Item Display Type`, `Update Browser URL?`, `Update Page Title?`).
   - Fix `assets/admin.js` (line ~496): when a Free user clicks `custom_button` and closes the Pro modal, restore their **previous** `event_type` instead of resetting to `selectors_click`.
   - Add two clean cards strictly inside `page=ald_setting`: (a) **Post Grid Master Cross-Sell Card** in Overview, and (b) **Milestone Review Card** (shown only after ≥14 days since install timestamp AND ≥1 saved wrapper, permanently dismissible via nonce + `manage_options` user meta).

5. **WP.org Listing (`README.txt`) & First-Mover Playground Live Preview:**
   - Update `README.txt`:
     - Title: `=== Load More Anything – Infinite Scroll & Ajax Pagination ===` (keep `Plugin Name: Load More Anything` in `ajax-load-div.php`).
     - Tags: `infinite scroll, load more, ajax load more, ajax pagination, woocommerce`.
     - Short description: `Add Infinite Scroll, Load More buttons & Ajax pagination to WordPress posts, WooCommerce products, Gutenberg Query Loop, Elementor, comments & lists.`
     - Refresh Description + add high-intent FAQ entries (Gutenberg Query Loop & WooCommerce Product Collection, SEO/crawlability & Back button, Zero deactivation lock-in, Elementor/Bricks/Divi/Astra/Kadence).
   - Extend `scripts/release.py` (`listing_assets()`, `LISTING_ASSET_RE`, `LISTING_ASSET_MIME`) and `tests/test_release.py` to allow `.wordpress/blueprints/blueprint.json` (`application/json`).
   - Create `.wordpress/blueprints/blueprint.json` activating `ajax-load-more-anything`, seeding paginated blog posts, a long comment thread, and a table/list page with pre-configured wrappers.

### Verification
- `php -l`, `node --check`, `"$HOME/.config/composer/vendor/bin/phpcs"`, `python3 -B -m unittest discover -s tests -p 'test_release.py' -v`, and `wp plugin check ajax-load-more-anything --include-experimental`.
- Test both **Free alone** and **Free + Pro** on `http://grid-master.local/` (admin UI, contextual modals, enable/disable & duplicate, fail-open General DOM, Flex/Grid `after` placement, `.ald-sr-only` Ajax Infinite Scroll).

---

## Sprint 2 — Phase B1 + B2 (Free `3.4.0` + Pro `1.3.0`: 0 KB jQuery Vanilla JS Engine, Gutenberg Interactivity Fix, Per-Page/Device Display Conditions & In-Admin Live Selector Tester)

**Target Repos:** `ajax-load-more-anything` AND `load-more-anything-pro`.

### Scope
1. **0 KB jQuery Vanilla JS Frontend Runtime (Free + Pro):**
   - Rewrite `assets/scripts.js` (Free) and `js/lma-pro.js` (Pro) to pure ES6+ (`fetch`, `DOMParser`, `IntersectionObserver`, `CustomEvent`) with **zero jQuery dependency** on the frontend.
   - Remove `'jquery'` from `wp_enqueue_script( 'ald-scripts', ... )` dependencies in Free (and Pro's `lma-pro` script, keeping `'ald-scripts'` dependency). Retain `disable_jquery_dep` option gracefully for backward compatibility without breaking saved settings.
   - **Backward-Compatible Event Bridge:** Dispatch native `CustomEvent`s (`ald_ajax_content_ready`, `ald_ajax_content_loaded`, `ald_ajax_content_success`, `ald_ajax_content_error`, `ald_general_content_loaded`) on `document` **AND**, if `window.jQuery` is present on the page, also mirror them via `window.jQuery(document).trigger(...)` with identical argument signatures so existing user Custom JS callbacks and third-party listeners continue working seamlessly.
   - **Capture-Phase Gutenberg `enhancedPagination` Coexistence:** Attach Ajax click listeners in the **capture phase** (`document.addEventListener('click', handler, true)`) when targeting Gutenberg Query Loop pagination links so ALMA cleanly intercepts and prevents Gutenberg's Interactivity API full-page swap without race conditions.
   - **Multi-Container Scoping Guard:** Harden `applyHtmlToTarget()` so pages with multiple matching loops don't collide or overwrite unrelated containers.

2. **Per-Wrapper Display Conditions & Server-Side Zero-Footprint Filtering (Free + Pro):**
   - Add a `display_conditions` schema per General and Ajax wrapper (default `'all'` for existing saved wrappers so upgrades never break):
     - **Free:** `Entire Site`, `Blog / Archives Only`, `WooCommerce Shop / Product Archives`, `Specific Pages / Posts` (IDs or picker).
     - **Pro:** Advanced `Custom Post Types`, `Taxonomies / Terms`, `URL Contains / URL Excludes` patterns, and `Device Target` (`All`, `Desktop Only`, `Mobile Only`).
   - Evaluate server-side conditions in `ald_get_active_general_wrappers()` / `ald_get_active_ajax_wrappers()` so pages with **0 matching wrappers enqueue zero frontend CSS/JS**.

3. **In-Admin Live Selector Tester + Admin-Only Frontend Preview Sandbox (Free + Pro):**
   - Inside every General and Ajax wrapper card in `page=ald_setting`, add a **"Test on Page URL"** bar (dropdown pre-filled with Home/Blog, Shop if WooCommerce active, Latest Post, or custom same-origin URL) + **"Run Test"** button.
   - Client-side same-origin `fetch(url)` → `DOMParser` diagnostics (zero server load):
     - *General:* Report `Button Container` match count, `Repeated Items` match count, and simulated batch breakdown (`Shows 6 → 2 clicks of 6`), warning clearly if `0` matches.
     - *Ajax:* Report `Click/Next Selector` match + resolved Page 2 URL, each `Data Implement Target` match count, plus a **"Simulate Page 2 Fetch"** button that fetches Page 2 and verifies new items exist. Warn if the user targets a Post Grid Master grid (`.gm-v2-grid` / `.am_ajax_post_grid_wrap`) to prevent double pagination.
   - **Pro — Admin Frontend Preview HUD (`?ald_preview=1&_wpnonce=...`, `manage_options` only):** Opens the target URL with an isolated Shadow DOM HUD highlighting container (blue), items (green), and next link (amber) and streaming live lifecycle events (`ald_ajax_content_ready → +12 items`).

4. **Agency JSON Import / Export (Pro):**
   - In `Settings & Code` (Pro), add **Export Settings (JSON)** and **Import Settings (JSON)** with strict schema validation, nonce + `manage_options` checks, and `wp_unslash()` + full sanitization before saving into `ald_options`.

### Verification
- `php -l`, `node --check`, `phpcs` in **both** Free and Pro, `test_release.py`, `wp plugin check`.
- Test on `http://grid-master.local/` with **jQuery completely dequeued** on a block theme (Twenty Twenty-Four/Five) AND on a classic theme with jQuery loaded; verify **Free alone**, **Free + Pro**, and **Pro alone (Free deactivated)**; verify zero console errors, zero frontend assets on non-matching pages, Gutenberg Query Loop with `enhancedPagination` enabled, Live Selector Tester, and JSON Import/Export.

---

## Sprint 3 — Phase B3 + B4 + B5 + B6 (Free `3.5.0` + Pro `1.4.0`: Visual Button & Skeleton Designer, Baymard Hybrid Mode, True Back-Button Scroll Memory, Ecosystem Auto-Reinit Pack & Safe Paywall Rebalance)

**Target Repos:** `ajax-load-more-anything` AND `load-more-anything-pro`.

### Scope
1. **No-Code Visual Button Designer, Skeleton Shimmers, Progress Bar & "Show Less" (Free + Pro):**
   - **Free:**
     - Add General **"Show Less / Collapse"** toggle (optional `show_less_enabled`, `show_less_label` defaulting to `'Show Less'`).
     - **Safe Paywall Rebalance (ship ONLY together with the Pro upgrades below):** Unlock basic unstyled Ajax **Load More Button** (`custom_button`) for Free's **1** active Ajax wrapper (unlimited Ajax wrappers remain Pro).
   - **Pro:**
     - **Visual Button Designer** (live preview in `page=ald_setting`, outputs sanitized CSS custom properties—no raw unescaped CSS): background, text, hover background/text, border radius, padding, font size/weight, alignment (`left`/`center`/`right`/`full-width`), and built-in **Loading Spinner Presets** (`Dots`, `Ring`, `Pulse`, `Top Progress Bar`).
     - **Skeleton / Shimmer Card Placeholders:** Toggleable animated shimmer placeholders matching the grid's column structure while Ajax fetches the next page.
     - **Item Progress Bar & Counter:** Optional `"Showing {shown} of {total} items"` counter + visual progress bar above the Load More button.

2. **Baymard Hybrid Scroll Mode & Desktop/Mobile Trigger Split (Pro):**
   - Add `event_type === 'hybrid_scroll'` (**"Auto-load N pages, then show Load More button"**) with configurable `hybrid_auto_pages` (default `2`) so shoppers can always reach the footer after initial auto-loading.
   - Add optional **Desktop vs. Mobile trigger override** (e.g., Hybrid Scroll on Desktop, Load More Button on Mobile).

3. **True Back-Button & Scroll-Position Restoration + GA4 / Ad Injection (Pro):**
   - Upgrade Pro's URL sync (`js/lma-pro.js` lines 107–147):
     - Replace hardcoded `history.pushState` + `window.location.reload()` with configurable **History Mode**: `replaceState` (**default — eliminates the Back-Button Trap**) vs. `pushState`.
     - Add **Back-Button Scroll & Batch Restoration** (`history.scrollRestoration = 'manual'` + `sessionStorage` keyed by canonical base URL): when a visitor clicks into Product #34 on Page 3 and presses Back, automatically rehydrate Pages 2–3 and smoothly restore their exact `scrollY` position.
   - Add **GA4 / GTM Virtual Pageview Tracking** (`gtag('event', 'page_view', ...)` / `window.dataLayer.push(...)` on each Ajax page load) and **Promo / Ad HTML Injection** (insert sanitized shortcode/HTML block after every N loaded pages).

4. **Turnkey Ecosystem Auto-Reinit Engine + Next-Page Hover/Viewport Prefetch (Free + Pro):**
   - Refactor `reinitEcosystem($target, newNodes)` to pass **strictly newly appended DOM nodes** so existing cards are never double-initialized.
   - **Free (always-on core):** `post-load` event, core lazy-image refresh (`data-src` / `lazyLoadInstance?.update()`), and Elementor widget init (`runReadyTrigger` + removing `.elementor-invisible`).
   - **Pro (toggleable Auto-Reinit Pack):**
     - **Masonry / Isotope:** `msnry.appended(newEls)` + `imagesLoaded` layout reflow.
     - **WooCommerce Pack:** `.variations_form` → `.wc_variation_form()`, `wc_fragment_refresh`, `woo_variation_swatches_pro_init`, `yith_wcwl_init`, `yith-infs-added-elem`.
     - **WPForms & Gravity Forms:** Guarded with `data-ald-wpf-init` / `data-ald-gf-init`; WPForms `wpforms.initialize?.()`/`wpforms.init?.()` + `wpformsReady`; Gravity Forms `gform.initCondLogic?.()`, `gformInitPriceFields?.()`, `gform_post_render` (jQuery + `gform/post_render` native `CustomEvent`), `.gform-datepicker`; re-render empty `.cf-turnstile:empty` / `.g-recaptcha:empty` on both Ajax append and General reveal; plus optional Pro PHP toggle to pre-enqueue WPForms/GF frontend assets on paginated pages when forms only appear on Page 2+.
     - **Filter Coexistence:** Native `document.addEventListener('facetwp-refresh' / 'facetwp-loaded')` for FacetWP, delegated `sf:ajaxstart` / `sf:ajaxfinish` for Search & Filter v2/v3, and `gridmaster:rendered` + `window.gridmasterInit?.()` for Post Grid Master.
   - **Pro — Next-Page Hover / Viewport Prefetch:** Prefetch & cache the next page's HTML in memory when the user hovers/focuses the Load More button or approaches within `2×` viewport height, making clicks feel instantaneous (`0ms` perceived latency).

### Verification
- `php -l`, `node --check`, `phpcs` in **both** Free and Pro, `test_release.py`, `wp plugin check`.
- End-to-end tests on `http://grid-master.local/` (Free alone, Free + Pro, Pro alone): Visual Button Designer CSS output, Skeleton shimmer, Hybrid mode switching to button after Page 2, Back-button scroll restoration returning from a single post/product, Prefetch cache hit in Network tab, and Auto-Reinit hooks.

---

## Sprint 4 — Phase C Big Differentiators (Free `3.6.0` + Pro `1.5.0`: Frontend Visual Point-and-Click Selector Picker + Native Gutenberg Query Loop & WooCommerce Product Collection Block Inspector)

**Target Repos:** `ajax-load-more-anything` AND `load-more-anything-pro`.

### Scope
1. **Frontend Visual Point-and-Click Selector Picker (Free 1st Wrapper / Pro Unlimited):**
   - Add a **"Pick Visually on Site →"** button inside every General and Ajax wrapper card in `page=ald_setting`.
   - Opens the target site URL with a signed admin-only query param (`?ald_picker=1&mode=general|ajax&wrapper_key=...&_wpnonce=...`), strictly gated behind `is_user_logged_in() && current_user_can( 'manage_options' ) && wp_verify_nonce(...)` so visitors never load picker assets.
   - Render an isolated **Shadow DOM** floating HUD + hover outline overlay (immune to theme CSS):
     - **General Mode:** User clicks one repeating item → algorithm computes a clean, stable repeating sibling selector (e.g., `ol.comment-list > li.comment`, stripping volatile IDs like `.post-123` or dynamic hash classes) + parent `btn_selector`, shows live match count (`18 items found`), and lets user click **"Use These Selectors"**.
     - **Ajax Mode:** User clicks the **"Next Page"** link → auto-fills `click_selector`, parent `wrapper_to_hide` + `Replace Data` target, and auto-infers the primary sibling loop container (`ul.products`, `.wp-block-post-template`, `.elementor-loop-container`, etc.) for `Insert After (Append)`, with live match counts (`12 products · Next: /shop/page/2/`).
   - Send chosen selectors back to the admin tab via same-origin `window.opener.postMessage` (with `localStorage` fallback + REST save option).
   - **Free vs. Pro:** Free enables Visual Picker for the 1st General & 1st Ajax wrapper; Pro unlocks Visual Picker across unlimited wrappers + live Ajax Page-2 dry-run preview inside the HUD.

2. **Native Gutenberg Query Loop & WooCommerce Product Collection Block Inspector (Free + Pro):**
   - Enqueue a lightweight block-editor extension script (`enqueue_block_editor_assets`) that adds a clean **"Load More Anything"** `InspectorControls` panel to `core/query` and `woocommerce/product-collection` blocks—zero CSS selectors required:
     - **Free:** `Pagination Mode`: `Theme Default` / `Load More Button` / `Infinite Scroll`, plus `Button Label`.
     - **Pro:** `Hybrid Scroll (Auto-load N pages → Button)`, `Skeleton Placeholders`, `Progress Bar`, `Back-Button URL & Scroll Restoration`, and `Next-Page Prefetch`.
   - Persist block attributes cleanly (or register block supports / server-side `render_block` wrapper data attributes) so:
     - When enabled on a Query Loop block, ALMA automatically disables conflicting `enhancedPagination` or intercepts cleanly in capture phase, injects the scoped config directly into `ald_params`, and leaves native server-rendered `<a href>` pagination intact for SEO and zero lock-in on deactivation.

### Verification
- `php -l`, `node --check`, `phpcs` in **both** Free and Pro, `test_release.py`, `wp plugin check`.
- Test Visual Selector Picker on `http://grid-master.local/` (Blog, WooCommerce Shop, Comments, HTML Table) as admin AND verify logged-out users receive zero picker assets even when passing `?ald_picker=1`.
- Test Gutenberg Block Editor (`core/query` and `woocommerce/product-collection`): add block, toggle Load More / Infinite Scroll / Hybrid (Pro), save, verify frontend behavior, and verify deactivating the plugin leaves standard WordPress pagination working cleanly.
