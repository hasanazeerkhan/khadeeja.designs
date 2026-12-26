# SEO record and plan: khadeejadesigns.in

The one SEO file for this site: what has been done, what was measured, what is still open and who does it.
Last updated **27 December 2026**. It replaces `SEO-IMPLEMENTATION-REPORT.md` (Oct–Nov 2026) and
`SEO-LOCAL-PLAN-Jan-2027.md` (tasks L-1 to L-10), which were merged in here and removed.
How the site is built is in `README.md` and `CLAUDE.md`.

**Status words:** *Live* = committed on `master`. *Ready* = built and passing on the owner's computer, not committed yet.
*Open* = not done.

## 1. Where things stand

- The local SEO plan (L-1 to L-10) is built, except for the owner's answers and accounts in section 6.
- The conversion, homepage film, speed and accessibility work of 26–27 December is **Ready**, not live.
- Biggest remaining levers are outside the code: the Google Business Profile, listings, and links from local
  businesses. The site is already about the 4th website result for the main Trichy search, but not in the map box.

## 2. Search Console baseline (14–20 December 2026, web search)

Compare against these numbers after the next deploy.

| What | Number | What it told us |
|---|---|---|
| Clicks, whole site | 26, up from 14 the week before | Growing from a small base |
| `/blog/aari-work-blouse-price-guide/` | 10 clicks, position 5.2 | Top page |
| `/aari-work-trichy/` | 142 impressions (double), 3 clicks, position about 10.6 | Bottom of page 1 |
| "aari work blouse shop in trichy", "trichy aari work blouse shop", "aari work in trichy" | positions 8–10 | Main local target |
| "aari work price", "price list", "starting price", "cost" | positions 4–7, 0 clicks | Titles did not answer the price question |
| `/blog/aari-vs-maggam-vs-zardosi/` | 313 impressions, position 6, 2 clicks | Title did not match "difference between…" |
| சிம்பிள் ஆரி ஒர்க் டிசைன் | 36 impressions | Real Tamil demand |
| Google "Translated results" | 144 impressions | Same |

- For "aari work blouse shop in trichy", the map box and AI Overview showed 3 competitors only, all listed as
  **Tailor**, with 95 to 836 reviews. We have 10 reviews at 5.0.
- About 87% of visitors are on a phone.

## 3. Keywords and the page for each

No search-volume source was available, so none is claimed.

| Theme | Intent | Page | Priority |
|---|---|---|---|
| Aari work blouse shop in Trichy, aari work in Trichy | Local, ready to buy | `/aari-work-trichy/` | High |
| Aari work blouse in Trichy (brand and general) | Local | `/` | High |
| Aari work blouse price, price list, starting price, cost | Buying research | `/blog/aari-work-blouse-price-guide/` | High |
| Aari work blouse designs with prices | Ready to buy | `/explore/` and design pages | High |
| Bridal Aari blouse, bridal blouse embroidery in Trichy | Ready to buy | `/bridal-aari-blouse/` | High |
| Custom Aari blouse design, colour combinations | Planning | `/design-your-aari-work-blouse/`, `/contact/` | High |
| ஆரி வேலை பிளவுஸ், ஆரி ஒர்க், திருச்சி, விலை | Local, Tamil | `/ta/`, `/ta/aari-work-trichy/`, `/ta/blog/aari-work-blouse-price-guide/` | High |
| Aari vs Maggam vs Zardosi; vs kundan; hand vs computer or machine | Research | The four comparison posts | Medium |
| Zardosi blouse designs | Ready to buy | `/explore/designs/bridal-royal-zardosi/` | Medium |
| Aari work for silk or Kanchipuram sarees, saree colours | Research | Kanchipuram and saree colour posts | Medium |
| Jhumka back designs, simple or daily-wear designs, motifs | Research | Matching posts | Medium |
| How to wash and care for Aari work | Research | Care guide | Medium |
| How long does Aari work take | Planning | Timeline post | Medium |

Don't make a separate page for each area of Trichy. The areas list stays as text on the Trichy page only.

## 4. Work done

### October–November 2026: foundations (Live)
- Clean static page for every design; old `/product` links and legacy query URLs redirect (301). `.in` is the only
  domain: the `www` and Netlify addresses redirect to it.
- Explore cards, prices, images and links moved into static HTML, so nothing depends on JavaScript.
- Article, Product, LocalBusiness and WebSite schema; breadcrumbs; useful links in place of `#` placeholders.
- Responsive WebP images. Explore cards went from 1.55 MB to about 486 KB; blog images from 993 KB to about 730 KB.
- Placeholder analytics IDs removed.
- **Screaming Frog crawl, 5 November:** 48 URLs, 0 issues, 4 warnings, 4 opportunities. It flagged a noindex page
  (on purpose), images over 100 KB, missing image *titles* (not a ranking need), missing security headers (since
  added; the content security policy is report-only), several H2s per page (normal), one thin and one hard-to-read page.

### 25–26 November 2026: website audit K-1 to K-24 (Live)
- Production deploys only from a GitHub commit; `/version.json` shows which one (K-1).
- One source of truth: facts in JSON, HTML written by the build, checks that block a bad deploy.
- Policies page, bridal landing page, real price bands in the price guide, static testimonials, share images.
- Trichy page created; full address in every footer; the city's spellings (Trichy, Tiruchirappalli,
  Tiruchchirappalli, Tiruchi) in the business schema.
- Search Console fixes: availability is `InStock` (MadeToOrder was rejected), free delivery to 620 PIN codes in the
  shipping details, return policy added.
- `/about/` merged into `/contact/` with a redirect.

### 13–14 December 2026 (Live)
- Blouse planner and colour chart page, new comparison posts, blog posts credited to Khadeeja (hand Aari
  embroiderer since 2018), 3D hero, first homepage story.
- Design images renamed to describe what they show, each with its own alt text; old image URLs redirect.

### 24–25 December 2026: local SEO plan L-1 to L-10 (Live)

| Task | Result |
|---|---|
| L-1 Starting price | "From ₹999" everywhere; ₹1,999 is only Midnight Grace's price and the bottom of the listed range. Joined-word bug ("₹1,999hand") fixed. Range in schema: ₹999–₹8,499 |
| L-2 Trichy page | Answer-first opening, map, directions, price table, 8 photos, reviews, 5 ordering steps, areas, 8 FAQs, 3 reel links that don't load Instagram, LocalBusiness, FAQ and breadcrumb schema |
| L-3 Tamil | 3 pages, self-hosted Tamil fonts, hreflang (en, ta, x-default), EN / தமிழ் switch, every string listed in `TAMIL-REVIEW.md` |
| L-4 Click-through | New titles, descriptions and direct answers on the price guide and the Aari vs Maggam vs Zardosi post |
| L-5 AI answers | Answer-first openings, Organization schema linked to the business, `llms.txt` and `llms-full.txt`, AI crawlers allowed in `robots.txt` |
| L-6 Shopping | Complete Product schema; `/merchant-feed.xml` rebuilt from the product files on every build |
| L-7 Images | ImageObject schema with caption, creator and copyright; image sitemap entries; share image per page |
| L-8 Sitemap | 32 URLs with honest last-changed dates, hreflang and images; canonicals point to themselves |
| L-9 Tracking | WhatsApp, call, directions, reel and review clicks tracked with page, placement and language |
| L-10 QA | Build checks pass. Lighthouse in section 5. Google's Rich Results Test still to be run on the live pages (section 6) |

**Changed from the plan:** the plan said "walk-ins welcome". The site now says visits are **by appointment**
everywhere, in English and Tamil. The Google Business Profile must say the same.

### 26–27 December 2026: conversion, film, speed (Ready)
- **Enquiries:** one clear action, "Get a quote", in the menu; "Get my quote on WhatsApp" plus the enquiry form on
  design pages; trust points beside the enquiry buttons (price agreed first, advance and rework terms, matching the policies page); a WhatsApp
  and Call bar on phones for the main pages, which hides when a page's own button is in view; ready-written WhatsApp messages.
- **Design pages:** related designs now show photos and prices.
- **Prices in page copy** are filled in from the product files, so they can't go out of date.
- **Titles and descriptions** rewritten where they undersold the page (home, Explore and others in `seo-meta.json`).
- **Homepage film:** a 27-second drawn film of a motif being framed, traced, stitched, beaded and finished on the
  real blouse photo. Step text appears one step at a time as the film reaches it, and all four stay in the HTML for
  search engines. Visitors with reduced motion see the photo and the full list.
- **Speed:** the reviews slider no longer stalls loading; the WhatsApp icon went from 28 KB to 2 KB.
- **Accessibility:** spoken button names now match the words on the buttons, in English and Tamil.
- **Tamil wording** reviewed on all three pages: wrong or unclear words replaced, spelling of word endings made
  consistent, both main headings reordered to read naturally. Rules saved in `.claude/skills/tamil-copy/`.
- **Sitemap dates** now change only when a page's own content changes.

## 5. Lighthouse (27 December 2026)

Measured on a local copy of the Ready version with Lighthouse 13.9, simulated phone. Live scores will differ a little.

| Page | Speed | Accessibility | Best practices | SEO | Main image shown |
|---|---|---|---|---|---|
| Home | 99–100 | 100 | 100 | 100 | 1.3–1.4 s |
| Trichy | 98 | 100 | 100 | 100 | 1.3 s |
| Trichy, Tamil | 97 | 100 | 100 | 100 | 2.5 s |
| Price guide | 98 | 100 | 100 | 100 | 2.0 s |
| Explore | 100 | 100 | 100 | 100 | 1.3 s |
| Midnight Grace | 99 | 100 | 100 | 100 | 1.8 s |
| Contact, planner, bridal, FAQ, Tamil home | not measured | 100 | 100 | 100 | not measured |

No page measured for speed moves while loading. The home page scored 89–90 before this round. Lighthouse still suggests heavier photo
compression (about 118 KB on the home page); left alone to keep the embroidery sharp.

Target: speed 90 or more, the other three 100. Rerun after changes to images, scripts or layout.

## 6. Still to do

### Owner: Google Business Profile (biggest effect on the map box and AI Overview)
- [ ] Website link: `https://khadeejadesigns.in/aari-work-trichy/?utm_source=google&utm_medium=organic&utm_campaign=gbp`
- [ ] Phone number +91 86674 54391 (Google flagged it as missing)
- [ ] Finish the profile: description, services "from ₹999", the 7 designs with photos and prices, WhatsApp booking link,
      attributes (women-owned; visits by appointment)
- [ ] Extra categories if true: Fashion designer, Dressmaker, Boutique. Current: Embroidery service, Tailor
- [ ] Weekly: 1 post (reuse the week's reel) and 3–5 real photos. Reply to every review
- Reviews: the plan aimed for 30–50. The owner chose **not** to start a review drive for now (27 December). If that
  changes: a WhatsApp link after delivery and a QR card in the parcel, asking every customer. Never write, buy or filter reviews

### Owner: other places
- [ ] Same name, address, phone, hours and ₹999 starting price on Justdial, Sulekha, Bing Places, Apple Business Connect
      and a Facebook page
- [ ] Links from Trichy bridal makeup artists, wedding photographers and silk saree shops to the Trichy page
- [ ] Instagram: allow public posts in search engine results; keep Trichy in the first line of reel captions
- [ ] Merchant Center: free account, verify the domain, add `/merchant-feed.xml` as a scheduled feed. Google may reject
      made-to-order items that can't be bought on the page, so treat it as a free test

### Owner: answers the site is waiting for (`TODO(owner)` in the files)
- [ ] Do you alter blouses, and is it charged? (Trichy page FAQ, English and Tamil)
- [ ] Another landmark near the studio, and parking (Trichy page, English and Tamil)
- [ ] Confirm the areas served: Trichy, Srirangam, Thillai Nagar, KK Nagar, Woraiyur, Cantonment
- [ ] Confirm "by appointment" (site) or "walk-ins welcome" (the plan)
- [ ] Dates of the 10 Google reviews in `site-config.json`, and that each customer agreed to be shown
- [ ] Review count: `googleReviewCount` is 0, which hides the number; the plan says 10
- [ ] A native Tamil speaker's check of `TAMIL-REVIEW.md` (first review and corrections done 27 December)
- [ ] Real close-up photos: hand Aari next to kundan, computer and machine work, including the reverse side; studio photos
- [ ] Check the jhumka care tips in the jhumka post

### After the next deploy
1. Compare `https://khadeejadesigns.in/version.json` with the latest commit.
2. Run PageSpeed Insights on the home, Trichy and price guide pages, and Google's Rich Results Test on one page of each type:
   home, Trichy (English and Tamil), a design page, a blog post, FAQ.
3. In Search Console, submit `sitemap.xml` and request indexing for:
   - `/`, `/aari-work-trichy/`, `/ta/`, `/ta/aari-work-trichy/`
   - `/blog/aari-work-blouse-price-guide/`, `/ta/blog/aari-work-blouse-price-guide/`, `/blog/aari-vs-maggam-vs-zardosi/`
   - `/explore/`, `/bridal-aari-blouse/`, `/design-your-aari-work-blouse/`
   - `/explore/designs/` + `bridal-royal-zardosi/`, `emerald-jhumka-elegance/`, `magenta-midnight-bloom/`,
     `midnight-gold-vine/`, `midnight-grace/`, `sunset-garden/`, `violet-gold-vine/`
4. After 2 and 4 weeks, compare with section 2: Trichy page position, price-search clicks, clicks on the comparison post, Tamil
   impressions. Being in the sitemap doesn't prove a page is indexed, so check with URL Inspection.
5. Check that visits tagged `utm_campaign=gbp` arrive on the Trichy page (after the profile link is changed).

### Later ideas (not started)
- Move the content security policy from report-only to enforced once the browser console stays clean.
- Refresh the price guide's year and prices when they change; bump the post's modified date.

## 7. Decisions to respect

- **Starting price is ₹999** (24 December), for light or accent work. Listed designs run ₹1,999–₹8,499.
- **Copy stays embroidery-only** (27 December): the customer supplies the blouse, even though some reviews mention stitching and fabric.
- **GA4 and Meta Pixel stay off** (27 December). Microsoft Clarity is the only analytics; click tracking for the others starts when IDs are added.
- **No review drive for now** (27 December).
- **No rating or review schema.** The reviews are about the studio, not a design, and marking up your own reviews breaks Google's rules.
- No invented facts, numbers, reviews or studio photos; no stock or AI images; no religious or festival framing in our own copy.
