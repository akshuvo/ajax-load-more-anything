# Codex sprint progress

Track implementation and verification here before moving to the next sprint. The sprint guide is [codex-sprint-prompts.md](codex-sprint-prompts.md).

| Sprint | Status | Checkpoint |
|---|---|---|
| 1 · Free 3.3.11 | Complete | Verified Free alone and Free + Pro, Storefront and Astra archives, and the packaged Playground preview. See the demo URL decision below. |
| 2 · Free 3.4.0 / Pro 1.3.0 | Complete | LocalWP passed the runtime and admin scenarios in Free alone, Free + Pro, and Pro alone. |
| 3 · Free 3.5.0 / Pro 1.4.0 | Complete | Passed Free, paired, and Pro-only LocalWP checks. Ecosystem integrations were verified with controlled adapters. |
| 4 · Free 3.6.0 / Pro 1.5.0 | Complete | Passed the visual picker, Query Loop and Product Collection editor workflows, and deactivation tests on LocalWP. |

## Sprint 1

- Free started on `dev` at `607877b` with CSS editor and dependency follow-up edits in the working tree. Pro started on `main` with its frontend compatibility follow-up in the working tree. Those changes are part of the starting state.
- The requested vendor demo index returned HTTP 404 and the contact page returned HTTP 200. The listing directs users to the WordPress.org Live Preview.
- The existing verification record is in [known-issues-and-testing.md](known-issues-and-testing.md#sprint-1-verification-2026-11-28).
- Reran `php -l` and `node --check` across both repositories, `"$HOME/.config/composer/vendor/bin/phpcs" --report=summary` in each, and `python3 -B -m unittest discover -s tests -p 'test_release.py' -v` (18 passed).
- Reran WordPress Plugin Check with `wp plugin check ajax-load-more-anything --include-experimental --format=json` through the LocalWP socket and the in-memory hook in the linked verification record. Findings remain in Appsero, development files, and the deliberate listing/header name difference.
- `/bin/bash /tmp/ald-sprint1-qa/run.sh` passed all LocalWP scenarios and restored the site. `python3 -B scripts/release.py build --output /tmp/ald-sprint1-311 --allow-untracked` and `python3 -B scripts/lint_package.py /tmp/ald-sprint1-311/ajax-load-more-anything` passed. `/bin/bash /tmp/ald-sprint1-qa/playground-test.sh` passed with that local ZIP.

## Sprint 2

- Free now uses the native runtime and optional jQuery event bridge. Pro consumes native events with Free 3.4.0 and supports legacy jQuery events with Free 3.3.x. Custom CSS and Pro JavaScript follow the active-wrapper requirement, and the legacy jQuery setting remains stored.
- Scoped Query Loop tests passed with two enhanced loops, on Twenty Twenty-Five without jQuery and Storefront with jQuery. Both Free and paired tests covered isolation, event arguments, request failure and retry, and pages with zero matching wrappers.
- PHP and JS syntax, WPCS and 18 release tests passed. Free and Pro packages built. Plugin Check reported the same findings as Sprint 1. The LocalWP rerun is recorded in `/tmp/ald-sprint2-qa/run.sh`.
- The LocalWP browser suite passed with `ALD_QA_QUICK=1 /bin/bash /tmp/ald-sprint2-qa/run.sh`. It covered General batch simulation, same-site URL restriction, Page 2 diagnostics, Pro preview highlighting and live events, guest preview gating, JSON round-trip, nonce enforcement, nested schema rejection, sanitization, and Pro alone. The full run also passed the Sprint 1 admin, General, infinite-scroll and Pro custom-button regression scenarios. The test restored the site.

## Sprint 3

- `/bin/bash /tmp/ald-sprint3-qa/run.sh` passed General Show Less, the single basic Free Ajax button, Pro appearance and preview, skeletons, item progress, hybrid and device triggers, prefetch network reuse, promo insertion, virtual pageview calls, and Back/Forward restoration with browser back-forward caching disabled. Pro alone passed and the site was restored.
- Ecosystem checks used controlled Masonry, Elementor, WPForms, Gravity Forms and CAPTCHA adapters. Full third-party plugin and GA4 delivery tests were outside this pass.
- PHP and JS syntax, WPCS in both repositories, 18 release tests, and Free and Pro ZIP builds passed. Plugin Check reported the same Appsero, development-file, and listing/header findings as Sprint 1.

## Sprint 4

- `/bin/bash /tmp/ald-sprint4-qa/run.sh` passed visual selection for the archive, WooCommerce Shop, comments and table. It verified Free limits, signed access, guest denial, wrapper-specific REST save, Pro next-page simulation and the local storage fallback.
- The browser run saved the block inspector settings for `core/query` and `woocommerce/product-collection`, exercised Load More, Infinite Scroll and Pro Hybrid, and checked that a second loop remained independent. It also deactivated Free and verified both blocks' native pagination. WordPress drops the final empty pagination markup when the loop only contains a Next link. The block scope now survives that response.
- Reran the Sprint 2, 3 and 4 LocalWP suites sequentially against the final working trees. Free alone, Free + Pro and Pro alone passed, and the site was restored. The consolidated output is in `/tmp/ald-final-localwp.log`.
- Final PHP and JS syntax and WPCS passed in both repositories. `python3 -B -m unittest discover -s tests -p 'test_release.py' -v` passed all 18 tests. The Free ZIP contains 28 runtime files and the Pro ZIP contains 19. The Free Playground showcase passed with the final ZIP.
- Updated `tests/smoke.php` for fail-open hiding and the dependency-free script. `python3 -B scripts/smoke_test.py /tmp/ald-final-release/ajax-load-more-anything.zip /tmp/ald-package-smoke.tV5cMO` passed with the LocalWP MySQL socket and a disposable WordPress 7.1.4 database.
- `python3 -B scripts/release.py stage --output /tmp/ald-final-release` validated the 28 Free runtime files and 10 listing assets against WordPress.org SVN r3831720 with zero unexplained deletions. This was a dry run.
- WordPress Plugin Check completed with the known Appsero, development-file and listing title findings. The local Licenser product metadata endpoint answered for the Pro slug. License activation and external analytics delivery were outside the test scope.
