# poya.kaalam website

A free, static site — no build step, no paid services. Open `index.html` or upload the folder to any free host
(GitHub Pages, Netlify Drop, Cloudflare Pages).

## What to edit
- `config.js` — WhatsApp number, Instagram link, and your list of reels.
- `i18n.js` — every sentence on the site, in English and Malayalam.
- `reels/` — put `reel1.mp4`, `reel1.jpg` (thumbnail), `reel2.mp4`, … here. Missing files show a "coming soon" frame.
  Tip: keep each video under ~15 MB (H.264 mp4) so it loads fast on phones.
- To add a reel: copy one block in `REELS` inside `config.js`.

## After you publish
Open `index.html`, find `YOUR-SITE-ADDRESS` (the og:image line) and replace it with your real address,
so WhatsApp/Instagram link previews show `assets/og-image.png`.

## Notes
- Fonts are included in `assets/fonts` (no Google Fonts request).
- Requests are sent via a WhatsApp link, so the customer presses Send themselves. The message is always written in English.
- Please have a Malayalam speaker proofread the Malayalam text in `i18n.js`.
- The FAQ answers are general placeholders; edit them to match your real process and pricing.
