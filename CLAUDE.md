# CLAUDE.md

Working notes for Claude on the Khadeeja Designs website (https://khadeejadesigns.in), a static
site for a hand Aari embroidery studio in Trichy (Tiruchirappalli), Tamil Nadu. `README.md` is the
owner-facing manual. This file covers what you need to change the site safely.

## The one rule: data files are the source of truth, HTML is generated

Most of the HTML is written by build scripts from JSON. **Never hand-edit content between
`<!-- name:start -->` and `<!-- name:end -->` markers.** The next build overwrites it, and CI
fails if the committed HTML differs from what the build produces. Change the data or the
generator instead, then rebuild.

| To change… | Edit… |
|---|---|
| Phone/WhatsApp, hours, address, reply window, policy numbers (advance %, turnaround, rework days), analytics IDs, ordering steps, testimonials, business JSON-LD | `site-config.json` |
| A design's price, images, alts, FAQs, copy, specs, SEO title/description | `explore/designs/<id>/product.json` |
| Which designs exist, and their order | `explore/designs/index.json` |
| Page `<title>` / meta description (non-design pages) | `seo-meta.json` |
| Nav, footer, `<head>` shared block, schema shapes, product page sections, blog TOC/continue/CTA blocks | `tools/sync-site.js` |
| Contact/product WhatsApp + Call buttons, `data-reply-window` / `data-studio-hours` text | `tools/sync-reply-window.js` |
| Site URL, catalogue loading, escaping, WhatsApp URL builder, `setBlock` | `tools/lib/site.js` (shared; don't duplicate these in individual tools) |
| Order/advance/refund terms | `policies/index.html` (hand-written) |
| Redirects, headers, CSP, build command | `netlify.toml` |

Generated blocks you'll see: `site-head`, `site-nav`, `site-footer` (every page);
`product-*`, `faq-schema` (design pages); `article-toc`, `article-schema`, `article-continue`,
`article-contact-bar`, `article-cta` (blog posts); `testimonials`, `ordering-steps`,
`price-table`, `price-cta-*`, `contact-quick-links`, `contact-mobile-bar`, and `thread-vine` (the
decorative gold thread SVG; any number per page, each inside a hand-written
`<div class="vine vine--hero|divider|inline …" aria-hidden="true">` that places it; the footer,
article CTA and "Continue reading" blocks include one automatically). Styles are in `shared.css`
(THREAD VINE); `shared-nav.js` draws it in on scroll.

Content **outside** markers is hand-written and safe to edit directly: article bodies, page
copy, `explore/index.html` design cards, `blog/index.html` cards, `llms.txt`.

## Commands

No `package.json`, no npm dependencies: plain Node (CI and Netlify use Node 20; local is newer).

```bash
node tools/build.js --no-dist   # sync all generated blocks + run every checker. Run after ANY change.
node tools/build.js             # same, plus copy public files to dist/ (what Netlify runs)
node seo-compliance.js --only=products,schema   # one checker group (head, content, products, sitemap, links, schema, a11y, config, contact)
node tools/generate-sitemap.js  # preview sitemap only
```

Image tools need Pillow. On this Windows machine `python`/`python3` are Store stubs; use `py`:

```bash
py tools/make-og-images.py        # og.jpg (1200x630) per design/post + _240w.webp gallery thumbs
py tools/make-image-variants.py   # missing _240w/_360w design WebPs (--force to rebuild all)
py tools/make-story-images.py <cutout.png>   # hero sizes + plain/mask images for the homepage story
```

After the build, `git status` should show only the files you intended plus the generated
blocks they affect. Commit the generated HTML together with the data change. `sitemap.xml`
and `llms-full.txt` are regenerated each build (sitemap `lastmod` comes from git commit dates,
so they may churn).

## Build pipeline (`tools/build.js`)

1. **Generate:** `scripts/sync-meta.js` → `tools/sync-reply-window.js` → `tools/sync-site.js` →
   `tools/generate-sitemap.js` → `tools/generate-llms-full.js`. Order matters (reply-window
   blocks must exist before sync-site inserts around them).
2. **Gate (any error blocks the deploy):** `scripts/check-meta.js`, `seo-compliance.js`,
   `tools/check-html-standards.js` (`<meta charset>` must be the first tag in `<head>`),
   `tools/check-references.js` (every href/src/srcset/url()/#anchor/redirect target must exist),
   `tools/check-analytics-config.js` (no placeholder IDs), `scripts/check-prices.js` (price in
   product.json = Explore card = product page = Product JSON-LD).
3. **Publish:** copies public web files to `dist/`, skipping tools, scripts, README, JSON config
   and hidden folders (except `.well-known`). Writes `dist/version.json` with the commit.

Production builds refuse to run with uncommitted changes (audit K-1). Deploys happen only by
pushing to `master`; never use Netlify drag-and-drop or `netlify deploy --prod`. The
`ignore` rule in `netlify.toml` skips builds for README/.github-only changes.

CI (`.github/workflows/seo-compliance.yml`) runs the full build, fails if the committed HTML is
out of sync, then crawls `dist/` with linkinator for broken links.

## Layout

```
index.html, 404.html               home, not-found
explore/index.html                 design grid (cards hand-written; price checked against product.json)
explore/designs/<id>/              index.html shell + product.json + images + og.jpg
blog/index.html, blog/<slug>/      blog listing; each post is index.html + hero images + og.jpg
blog/article.css, archive.js, article-navigation.js
bridal-aari-blouse/, aari-work-trichy/   SEO landing pages
design-your-aari-work-blouse/      SEO landing page + the blouse planner and colour-combination chart
contact/ faq/ policies/ privacy/ thankyou/
shared.css                         design system (tokens in :root: --gold, --black, --serif, --sans…)
product-page.css                   design-page styles
shared-nav.js                      browser behaviour only (menu, gallery, zoom, front/back compare, reviews,
                                   card→design photo transition, UTM carry-over, events, kdTrack → Clarity)
home.css, home-motion.js           homepage only: scroll story ("making": silk is cut on a table and sewn into the hero blouse, which stands up in 3D and turns while it is traced, stitched,
                                   beaded and finished), pinned design gallery, planner teaser
hero-3d.js                         depth for a hero photo in figure[data-depth] (home, bridal and Trichy heroes): rises, sways, leans to the mouse
images/hero/                       hero blouse cut-out (home, bridal and Trichy heroes) and its plain/mask story images
planner.css, planner.js            the blouse planner on /design-your-aari-work-blouse/ (chart "Try it" presets too)
aari-motif.js                      motif artwork the planner draws
fonts/                             self-hosted Cormorant Garamond + DM Sans WOFF2 (keep OFL files)
.well-known/                       ai-catalog.json, ard.json
llms.txt (hand-written), llms-full.txt (generated)
```

Clean URLs: every page is `<folder>/index.html` and internal links end with `/`
(e.g. `/explore/designs/midnight-grace/`). The checker warns on links without a trailing slash.

`shared-nav.js` must not inject content that crawlers need. Nav, footer, schema, galleries and
alt text are all static HTML by design; keep it that way.

## Adding a design

1. Create `explore/designs/<id>/` (kebab-case). Copy an existing design's `index.html` and
   `product.json` (e.g. `midnight-grace`) and edit the JSON.
2. `product.json` needs both `price` (number) and `newPrice` (`"INR 1,999"`) and they must agree.
   `category` is `bridal` or `designer`. One `imageAlts` entry per `images` entry, same order
   (build fails otherwise). For a sale, set `originalPrice` and a future `offerEndsOn`.
   `seoTitle` ≤ 60 chars, `seoDescription` 70–160.
3. Images: `<id>-aari-blouse-<view>.png` + same-stem `.webp`, plus `_480w`, `_720w`, `_960w`
   WebPs, then run `py tools/make-image-variants.py` and `py tools/make-og-images.py`. Full-size
   WebP should stay under 200 KB.
4. Add the id to `explore/designs/index.json` and a hand-written card to `explore/index.html`
   (copy a neighbour; price must match).
5. Update the price range / design count in `llms.txt` if it changed.
6. `node tools/build.js --no-dist`, review the diff, commit.

If you rename or remove an image or page, add a 301 in `netlify.toml` (see the
`design-image-redirects` block). `check-references.js` validates redirect targets.

## Adding a blog post

Follow README "How to add a new blog post". Key points: copy an existing post folder; set
`article:published_time` and `article:modified_time` (BlogPosting schema is built from these,
the `<h1>`, meta description and the largest hero WebP); add title/description to
`seo-meta.json` (title 53–59 chars, description 140–155); add a card to `blog/index.html`; link
the post to at least two internal pages including `/contact/`. Every product and post page
must be linked from some other page's static HTML or the build errors (`links/orphan`). When you
edit an existing article's text, bump its `article:modified_time`.

## Gotchas

- **Homepage motion is decoration only.** `home-motion.js` pins sections only when the visitor allows
  motion (it sets `html.motion-ready`); everything must still read as a normal page without it.
  The planner's day counts (`data-work-days`, `data-courier-days`, `data-brief-days` on
  `#plan` in `design-your-aari-work-blouse/index.html`) repeat the turnaround in
  `site-config.json`: update both. That page's colour chart and level cards also name designs
  and prices by hand; update them if a design is renamed, removed or repriced.
- **Facts are duplicated in hand-written places.** `llms.txt`, `policies/`, `privacy/`, `faq/`
  and landing-page copy repeat prices, hours, turnaround and policy terms. When a fact in
  `site-config.json` or a price changes, grep for the old value across the repo.
- **Business model:** the customer supplies the blouse/saree and couriers it to the studio; the
  price is for embroidery only. 50% advance. Delivery within Trichy (620xxx) is free, elsewhere
  quoted. Copy must not imply the studio sells ready-made blouses.
- **Testimonials:** only add entries with customer permission (the checker warns as a reminder).
- **Analytics:** Clarity is on; GA4 and Meta Pixel IDs stay empty until the owner supplies real
  ones. Scripts load lazily on first interaction from an inline head snippet in `site-head`.
- **CSP is report-only** in `netlify.toml`. New third-party origins must be added there.
- Contact form posts to Formspree (endpoint in `contact/index.html`).
- `noindex` pages: `/thankyou/`, `/privacy/`, `/404.html`. Don't add them to the sitemap.
- Write generator output with `esc()` / `jsonLd()` from `tools/lib/site.js`; JSON-LD must escape `<`.
- Tool code style: CommonJS, `'use strict'`, `node:` built-ins, zero dependencies.
- Windows checkout: keep line endings as they are; don't reformat whole files.

## Git workflow

Branch off `master` for changes and open a PR; merging to `master` deploys to production.
Run `node tools/build.js --no-dist` and make sure it passes before committing.
