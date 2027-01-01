# Engineering Student Council · Website

> The front door for Berkeley engineers: club funding, Blue & Gold, E-Week, and student resources.

[![CI](https://github.com/Engineeringstudent-Council/EscWebsiteSp2026/actions/workflows/ci.yml/badge.svg)](https://github.com/Engineeringstudent-Council/EscWebsiteSp2026/actions/workflows/ci.yml)
![static site](https://img.shields.io/badge/stack-plain%20HTML%20%2B%20CSS%20%2B%20JS-002676)
![hosted on OCF](https://img.shields.io/badge/hosted%20on-OCF-FDB515)
![WCAG 2.2 AA](https://img.shields.io/badge/WCAG%202.2%20AA-0%20violations-3b7a57)

**Live:** <https://esc.studentorg.berkeley.edu> (`esc.berkeley.edu` redirects there)

`#berkeley` `#student-government` `#static-site` `#html` `#playwright` `#github-actions`

---

## Run it locally

No build step and no framework. The files in this repo are the website.

```bash
npm install        # dev tools only: linters, tests (the site itself has zero npm deps)
npm run serve      # → http://localhost:8080
```

To edit a page, open the `.html` file, change it, and refresh the browser. That's the whole workflow.

## How the site is put together

```
.
├── index.html                 Homepage (2026–27 redesign)
├── accessibility.html         Accessibility statement and how to report a barrier
├── *.html                     One file per page, all at the root
├── assets/
│   ├── css/main.css           Site-wide styles (HTML5 UP "Landed" base)
│   ├── css/theme.css          Dark mode and the bear toggle
│   ├── css/site-chrome.css    Styles for the new header and footer
│   ├── css/guide.css          Shared look for the newer content pages (Blue & Gold, FiComm, Sponsors)
│   ├── js/theme/theme.js      Applies the saved theme before first paint, mounts the toggle
│   ├── js/main-header.js      New header: Our Team, Blue & Gold, FiComm, Opportunities
│   ├── js/main-footer.js      New footer, used with main-header.js
│   ├── js/top-bar.js          Legacy nav, still on the older pages
│   ├── js/bottom-bar.js       Legacy footer
│   ├── js/site/a11y.js        Announces new-tab links (nav-a11y.js does the menus)
│   └── js/main.js             Dropdowns, mobile nav panel, parallax
├── docs/ACCESSIBILITY.md      What the accessibility tests check, and a page checklist
├── images/                    Photos and logos (keep each under 1 MB)
│   └── dark/                  Light-on-dark logo twins (`npm run build:logos`)
├── scripts/                   Dev tooling, never served to visitors
│   ├── serve.mjs              Local static server that mirrors production
│   ├── site-pages.mjs         Finds every live page by crawling from the nav
│   ├── build-og.mjs           Link preview cards and <meta> tags (see below)
│   ├── build-sitemap.mjs      Writes sitemap.xml from the live pages
│   ├── build-clubs.mjs        Writes the Blue & Gold directory from data/clubs.json
│   ├── build-dark-logos.mjs   Recolours the navy logos for dark mode
│   └── check-image-budget.mjs Blocks oversized images in PRs
├── tests/
│   ├── unit/                  node:test unit tests (`npm test`)
│   └── e2e/                   Playwright page, a11y, and mobile tests
└── .github/                   CI, link checker, preview deploys, templates
```

**Shared header and footer.** The site is moving to a smaller header with a few real tabs. Pages in the new style (the homepage, Our Team, Blue & Gold, FiComm, Sponsors, Opportunities) include `assets/js/main-header.js` at the top of `<body>`, `assets/js/main-footer.js` at the bottom, and `assets/css/site-chrome.css`. Older pages still use `assets/js/top-bar.js` and `assets/js/bottom-bar.js`. Either way, edit the script once and every page that uses it picks up the change.

**Blue & Gold directory.** The certified clubs on `blueandgold.html` come from `data/clubs.json`. Edit the JSON, run `npm run build:clubs`, and commit both files; see [docs/DATA.md](docs/DATA.md).

**Guide pages.** `assets/css/guide.css` holds the shared components for content pages in the new style: the hero, buttons, stat strip, section rail, cards, timelines, and expandable sections, all with dark mode built in. Wrap the content in `<div class="gd">` and copy markup from `ficomm.html`, which uses nearly every component. Styles only one page needs go in that page's own file, as `sponsors.css` does.

**What counts as "live".** `scripts/site-pages.mjs` crawls links from `index.html`, the nav, and the footer. Any page it can reach is live: it gets tested, audited, and link-checked. Orphaned pages drop out automatically. Run `node scripts/site-pages.mjs` to see the list.

**Sitemap and robots.txt.** `sitemap.xml` lists exactly the live pages, minus anything marked `<meta name="robots" content="noindex">` and Google's verification file. When you add or remove a page, run `npm run build:sitemap` and commit the result; a unit test fails if you forget. `robots.txt` points crawlers at the sitemap.

**Hosting.** Production is plain nginx on the [Open Computing Facility](https://www.ocf.berkeley.edu/). Files are served exactly as committed, so whatever works under `npm run serve` works live.

## Site search

Every page has a search palette. Press <kbd>⌘K</kbd> / <kbd>Ctrl K</kbd> or <kbd>/</kbd>, click **Search** in the nav, tap the 🔍 in the phone title bar, or use the search field on the homepage. Links like `/?search=funding` open it pre-filled.

```
HTML pages ──► scripts/build-search-index.mjs ──► assets/search/index.json ──► assets/js/search/ui.js
 + nav menu        crawl, split into sections,        ~150 records,                lazy-loads Fuse.js + index
 + data/search/    breadcrumbs, synonyms              one per line                 on first intent, renders palette
```

- **Index.** `npm run build:search` crawls every live page and records each page, each section (a heading plus its text), and each curated external link. Section results deep-link with [text fragments](https://developer.mozilla.org/en-US/docs/Web/URI/Fragment/Text_fragments), so a click on "CalFresh" scrolls to and highlights that heading. The nav menu supplies the breadcrumbs ("Students › Life Resources").
- **Editorial data** in `data/search/`:
  - `pages.json` fixes titles and breadcrumbs, and adds keywords and ranking boosts. `featured` pages show under "Popular".
  - `links.json` holds external destinations (forms, portals, email) in the `{ title, url, description, keywords }` format.
  - `synonyms.json` holds groups like `money ↔ funding ↔ grant` and `rso ↔ club ↔ org`.
- **Ranking** (`assets/js/search/core.js`): [Fuse.js](https://www.fusejs.io/) fuzzy-matches titles, keywords, and descriptions, so typos like "fnding" still work. Body text uses a fast exact-word pass, which is about 10× faster than fuzzy-matching long text. Long natural phrases ("money for my club") fall back to Fuse token search. Pages beat their own sections, and weak matches past the top three are dropped.
- **Address-bar search.** [`opensearch.xml`](opensearch.xml) is an [OpenSearch](https://developer.mozilla.org/en-US/docs/Web/XML/Guides/OpenSearch) description, linked from `index.html` (and added at runtime on other pages), so browsers can search the site from the address bar: in Chrome, type `esc.studentorg.berkeley.edu` then <kbd>Tab</kbd> once the homepage has been visited; in Firefox, pick **Add "ESC Berkeley"** from the search menu. Queries land on `/?search=…`, which opens the palette with results.
- **Accessibility.** The palette is a native `<dialog>` and follows the [WAI-ARIA combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/). It respects reduced motion and follows the site's light/dark toggle.
- **Zero-result telemetry (off by default).** An optional Cloudflare Worker in [`workers/search-telemetry/`](workers/search-telemetry/README.md) counts the searches that find nothing, so we can see what students look for and fill the gaps. It stores only the cleaned-up query and a daily count, never IPs or cookies. It turns on only when a page has the `esc-search-telemetry` meta tag.
- **You don't need to rebuild the index by hand.** [`search-index.yml`](.github/workflows/search-index.yml) rebuilds and commits it whenever HTML changes on `main`. PRs get a warning if the index is stale.

| Command                | What it does                                                                  |
| ---------------------- | ----------------------------------------------------------------------------- |
| `npm run build:search` | Rebuild `assets/search/index.json`                                            |
| `npm run check:search` | Exit 1 if the committed index is stale                                        |
| `npm run test:stress`  | Fuzzing (5,000 random queries), XSS payloads, and a 10k-record latency budget |
| `npm run vendor:fuse`  | Copy Fuse.js from `node_modules` after a Dependabot upgrade                   |

The golden relevance tests in `tests/unit/search-relevance.test.mjs` pin queries real students type ("free food", "b&g", "mental health") to the page they need. If one fails, fix the ranking or the data, not the test.

## Light and dark mode

The site is light by default, exactly as designed. The bear button at the end of the nav (Oski, awake) turns the lights out: Oski falls asleep, and the page goes to a deep Berkeley-navy dark theme with the same gold accents. It's a toggle on purpose, not the computer's brightness setting, so nobody gets dark mode by surprise. The choice is remembered on that device and syncs across open tabs.

![The about page in light and dark mode](docs/images/theme-desktop.jpg)

![Phone title bar and homepage in both themes](docs/images/theme-phone.jpg)

```
<head>: theme.css + theme.js ──► reads localStorage('esc-theme') ──► <html data-theme="dark">
         (first script, blocking)                                     before <body> is parsed: no white flash
DOMContentLoaded ──► bear button into the nav (or phone title bar, or homepage corner) + logo swap
click ──► View Transition: the new theme grows out of the bear as a circle (instant with reduced motion)
```

- **Where the styles live.** `assets/css/theme.css` holds the dark palette as `--theme-*` tokens and overrides the legacy template's hard-coded colours, including common inline `style="color:#000066"`. The search palette's dark variant lives in `assets/css/search.css`.
- **Logos.** Navy logos vanish on navy, so each one has a twin in `images/dark/` (navy turned soft white, gold kept). Run `npm run build:logos` after changing a logo. Partner logos that can't be recoloured get `class="esc-on-light"`, which puts them on a light plate in dark mode.
- **Contrast is tested.** Every live page is checked with axe-core in dark mode and must have zero contrast failures. If you add a page and the check fails, add an override to `theme.css`.

## Link previews

Paste any page into iMessage, Instagram, Slack, Discord, GroupMe, or LinkedIn and it unfurls as a branded card: Berkeley Blue, the Newton's cradle from our logo with the gold ball mid-swing, the page title in Source Serif, and its breadcrumb in gold.

![Link preview card for Finance Decisions & Initial Allocations](images/og/fin-decisions.png)

```
assets/search/index.json ──► scripts/build-og.mjs ──┬─► images/og/<page>.png     1200×630 card, rendered by Playwright
 (titles, descriptions,       (+ scripts/og/          │                            from scripts/og/template.html
  breadcrumbs)                 template.html)         └─► <!-- link-preview --> block in each page's <head>
```

- **Cards** come from one HTML template with locally bundled fonts (`@fontsource`) and the real logo, so they render the same on every machine. Long titles shrink to fit three lines. Each card is around 60 KB.
- **Tags.** Each live page gets Open Graph and Twitter tags plus `theme-color`, between `<!-- link-preview:start -->` and `<!-- link-preview:end -->`, on the line right after the viewport `<meta>`. Don't edit the block by hand; change the title, breadcrumb, or description in `data/search/pages.json` and rebuild.
- **Only changed cards re-render.** `images/og/manifest.json` fingerprints each card's text and the template, fonts, and logo, so rebuilding never churns images.
- **Skipped pages.** `execs.html` and `committees.html` are listed in `SKIP` in `scripts/lib/og.mjs` while they're being rewritten on another branch. Remove them from the list once that work merges.
- **You don't need to run this by hand.** The same workflow that rebuilds the search index regenerates link previews on `main`. CI fails a PR if a live page is missing its block or card.

| Command                       | What it does                                                      |
| ----------------------------- | ----------------------------------------------------------------- |
| `npm run build:og`            | Refresh every page's block and render any changed cards           |
| `npm run build:og -- --force` | Re-render every card (after a design change)                      |
| `npm run check:og`            | Exit 1 if a block is missing or stale, or a card image is missing |

To preview a card, open the PNG in `images/og/`. To check a deployed page, use a validator such as <https://www.opengraph.xyz>.

## Instant, animated page loads

Two progressive enhancements make moving around the site feel like an app. Browsers that don't support them load pages exactly as before.

- **Prerendering** (`assets/js/site/instant.js`). In Chromium browsers, [Speculation Rules](https://developer.mozilla.org/en-US/docs/Web/API/Speculation_Rules_API) prerender a page when you hover a link for a moment or start pressing it, so the click lands on a page that is already drawn. Other browsers prefetch the HTML on hover, touch, or keyboard focus instead. Both stay off for Data Saver and 2G connections. Links that open in a new tab, files, and anything marked `data-no-prerender` are left alone.
- **Page transitions** (end of `assets/css/main.css`). Cross-document [View Transitions](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API) cross-fade the content between pages while the header stays still. They're skipped for anyone who prefers reduced motion.

Every page carries a one-line inline `<style>` in `<head>` that opts in to transitions. It has to be inline: Chrome decides whether to animate an incoming page before an external stylesheet is reliably applied, so with only the rule in `main.css`, most transitions were silently dropped. Copying an existing page keeps the line, and a test fails if a live page loses it.

## Offline support and installing the site

A small service worker ([`sw.js`](sw.js)) keeps the site useful on bad connections:

- **Nothing is ever served stale.** Pages, scripts, and stylesheets always come from the network first. The saved copy is only used when the network is down or takes longer than 4 seconds.
- **Repeat visits are faster.** Images and fonts are served from cache and refreshed in the background. The search index is cached too, so search keeps working offline.
- **Offline, visited pages still open.** A page you never visited shows [`offline.html`](offline.html) instead: a friendly note, a list of pages still available, and an automatic reload once the network really answers.
- **The site can be installed.** `manifest.webmanifest` and the icons in `images/icons/` let phones add it to the home screen, with shortcuts to funding, Blue & Gold, events, and search. To change the icon, edit `images/icons/esc-icon.svg` and run `npm run build:icons`.

The worker only registers on the real site and Cloudflare previews, so local development never fights a cache. To try it locally, run `localStorage.setItem('esc-sw', 'on')` in the browser console and reload.

**If something ever goes wrong**, set `ENABLED = false` in `assets/js/site/offline.js` and deploy. Every page then unregisters the worker on its next visit. Bump `VERSION` in `sw.js` to throw away old caches.

## Quality gates

Every PR runs these checks in [`ci.yml`](.github/workflows/ci.yml):

| Check                  | What it catches                                                                                                                                                                                             |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Lint**               | ESLint + Prettier on modern code (scripts, tests, search). Legacy files are left alone on purpose.                                                                                                          |
| **Unit tests**         | `node --test` over `tests/unit/`.                                                                                                                                                                           |
| **Page smoke tests**   | Every live page loads with a 200, renders the header, and adds no new script errors or missing files.                                                                                                       |
| **Accessibility**      | Zero axe-core violations (WCAG 2.2 AA plus best practices) on every live page at desktop and phone sizes, plus focus, zoom, spacing, and motion checks. See [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md). |
| **Dark mode**          | The theme loads before first paint on every page, the toggle works by mouse, keyboard, and touch, and dark mode has zero contrast failures.                                                                 |
| **Phones and tablets** | Every live page on a Pixel 7 and a Galaxy Tab S4: fits the screen, and the menu and search work by touch.                                                                                                   |
| **Firefox & Safari**   | Keyboard navigation and search in Firefox and Safari (WebKit), plus the touch suite on iPhone 14, iPhone SE, iPad Pro, iPad Mini, and iPad in landscape.                                                    |
| **Lighthouse**         | Performance, accessibility, SEO, and layout-shift budgets on key pages. Reports are uploaded as artifacts.                                                                                                  |
| **Image budget**       | Rejects newly added images over 1 MB.                                                                                                                                                                       |

There are also scheduled or optional workflows:

- **[Screen readers](.github/workflows/screen-readers.yml)** walk the nav with real VoiceOver (macOS) and NVDA (Windows) whenever the nav changes, every Monday, and on demand. They check what is actually spoken: the skip link, the current page, and menu buttons that announce their state and move focus into the menu.
- **[Link check](.github/workflows/links.yml)** runs every Monday and keeps one "Broken links report" issue up to date.
- **[Preview deploys](.github/workflows/preview.yml)** give every PR its own Cloudflare Pages URL once a repo admin adds the Cloudflare secrets.
- **Dependabot** keeps dev tooling and Actions current.

### The ratchet, explained

The site is years old and has a backlog of broken assets and script errors. Blocking every PR on that backlog would stall everyone, and ignoring it lets it grow. So `tests/e2e/baselines/` records the current state of those two, and CI only fails on regressions. After you fix something, lock in the win:

```bash
npm run baseline:update
git add tests/e2e/baselines && git commit -m "Lower the error baseline"
```

The baseline should only ever shrink. Accessibility used to work this way too, with about 1,240 known problems. In October 2026 they were all fixed, so accessibility has no baseline: every page must pass outright.

## Contributing

Start with [CONTRIBUTING.md](CONTRIBUTING.md), which covers branches, commits, PRs, and how to get your first change merged. If you get stuck, ask in Slack or DM the tech lead.

## Contacts

- Tech Lead: Adriel Becerra · adbecerra@berkeley.edu || technical@esc.studentorg.berkeley.edu
- Presidents: president@esc.studentorg.berkeley.edu

<sub>Built and maintained by the ESC Tech Committee. Made with ☕ in Etcheverry.</sub>
