---
name: tamil-copy
description: Write, edit or review the Tamil wording on the Khadeeja Designs site (the /ta/ pages, shared Tamil labels, Tamil titles and descriptions, TAMIL-REVIEW.md). Use for any Tamil text change, a Tamil review, or when an English page that has a Tamil version changes.
---

# Tamil copy for Khadeeja Designs

Readers are women in and around Trichy choosing Aari work for a wedding or function, mostly on a phone.
Write as the studio would speak to them on WhatsApp: warm, clear, respectful. Not a word-for-word translation.

## Voice and spelling

- Sentences: light spoken Tamil with respectful verbs: வாங்க, அனுப்புங்க, சொல்லுங்க, உங்க, இல்லைனா.
- Headings, labels and table text: standard forms: உங்கள், எங்கள், வாடிக்கையாளர்கள்.
- Spell word endings in full everywhere: கூரியரில், WhatsApp-ல், இந்தியாவில், எழுத்தில், ஸ்டுடியோவில், கையால், எதனால்.
  Not கூரியர்ல, இந்தியாவுல, எழுத்துல, கையால.
- Buttons: a polite request or a plain action, never a bare order: "வழி பார்க்க", not "வழி காட்டு".
- Put the place first, as Tamil does: "திருச்சியில் … கடை", not "… கடை திருச்சியில்" (page titles written for search may differ).
- Keep in English: design names, customer reviews, the street address, WhatsApp, Pinterest, Google Maps. Give the English
  search word in brackets once per page: ஆரி வேலை (Aari work), திருச்சி (Trichy).

## Words to use

| Meaning | Use | Avoid, and why |
|---|---|---|
| Medallion motif | வட்ட மோட்டிஃப் | பதக்கம்: a sports medal |
| Sleeve | ஸ்லீவ் | கை on its own: also "hand", so கை வேலை reads as handwork |
| Ivory | ஐவரி நிறம் | வெள்ளை: plain white |
| Blouse not included | பிளவுஸ் விலை இதில் சேராது | பிளவுஸ் சேர்க்கவில்லை: "we didn't add the blouse" |
| Light Aari work | லைட் ஆரி வேலை, சிம்பிள் | லைட் வேலை on its own: sounds like electrical work |
| Motif detail | மோட்டிஃப் நுணுக்கம் | சிக்கல்: trouble |
| Customer reviews | கருத்துகள் (reviews) | விமர்சனங்கள்: also "criticism" |
| Chain stitch | சங்கிலித் தையல் (chain stitch) | |
| By appointment | முன்பதிவு செய்து / முன்பதிவில் | நேரில் வரலாம் with no mention of booking |
| Starting price | ஆரம்ப விலை ₹999 | ₹999 முதல் ஆரம்ப விலை: says "from" twice |
| Bridal blouse | மணப்பெண் பிளவுஸ் | |
| Event | விசேஷம் | |

## Where the text lives

- Page text: `ta/index.html`, `ta/aari-work-trichy/index.html`, `ta/blog/aari-work-blouse-price-guide/index.html`,
  outside the `<!-- name:start -->` blocks.
- Nav, footer, price table, reviews heading, gallery and reel labels: `tools/sync-site.js`.
- Ordering steps and hours: `site-config.json` (`trichyOrderingStepsTa`, `studioHoursTa`).
- Titles and descriptions: `seo-meta.json` (title up to 60 characters, description 140–155).
- Menu labels on phones: `shared-nav.js`.

## Steps

1. Read the English and Tamil side by side. Facts must match exactly: prices, days, hours, terms, and visits by appointment.
2. Read each Tamil line alone. Ask: would someone in Trichy say this? Can any word mean something else?
3. Edit the sources above. Make the same change in the matching row of `TAMIL-REVIEW.md`, keeping the row number.
4. If the price guide text changed, update its `article:modified_time`. Its headline is also in the hand-written `data-article` schema.
5. Run `node tools/build.js --no-dist`, then look at the pages at 375px: Tamil words are long and can overflow buttons.
6. Don't call the Tamil "approved" until a native speaker has checked it. Record that in `SEO.md`.
