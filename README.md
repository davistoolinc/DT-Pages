# DT-Pages — Davis Tool, Inc. Redesign

Website redesign for **Davis Tool, Inc.** (Spokane Valley, WA) featuring an integrated desktop hero showcase, responsive AVIF/WebP imagery, WCAG-compliant navigation and contrast, and a Cloudflare Worker contact backend.

## Project Checklist

- [x] Show products better (integrated showcase carousel + slideshow lightbox inspection)
- [x] Better SEO for CIM, MIM, Torlon® PAI, and MIM sintering (title, meta, Open Graph, JSON-LD `ManufacturingBusiness` schema, spec cards)
- [x] SEO P2: XML `sitemap.xml` & `robots.txt`
- [ ] ~~SEO P2: Dedicated capability sub-pages (`/torlon-molding`, `/mim-sintering`, `/cim`)~~
  - Client decided on a Single Page Site
- [x] Contact form UI, accessible live validation & underlined click-to-call / map links
- [x] Honeypot spam protection (`website_url_hp` in form & Cloudflare Worker)
- [ ] Live email delivery on form submission (Cloudflare Email Sending implemented in `workers/contact-worker.js` and wired to `/api/contact` in `wrangler.jsonc`; onboard your sending domain, verify both recipient addresses, and set `SENDER_EMAIL` & `RECIPIENT_EMAILS` in Cloudflare Dashboard)

---

## Client Revisions Implemented

### Hero, Branding & Background
- **Prominent Hero Seal & Nameplate (`>= 768px`):** Added an enlarged circular seal logo badge (`.hero-logo-badge`) beside the `Davis Tool, Inc.` nameplate, Spokane Valley location line, `Worthy of Our Family's Reputation` headline, updated `84+ countries` specialty copy, and `Explore Capabilities` / `Get in Touch` CTAs.
- **Evenly Spaced Animated Motto Ring:** Rendered the circular `"QUALITY · SERVICE · VALUE"` ring (`#hero-motto-circle`) dynamically around the hero emblem via `initHeroMottoRing()` so words and separator dots remain evenly distributed.
- **Readable Hero Accents:** Replaced clashing orange eyebrow and headline highlights with crisp white, underlined styling and a darker translucent card around the company nameplate.
- **Fixed Building Backdrop & Upscaled Visual Polish:** Affixed the building photograph (`.site-bg` / `.site-bg-image`) while content sections scroll over it cleanly, calibrated aspect-ratio `object-position` breakpoints so the **D-A-V-I-S** pylon sign stays visible across desktop/ultrawide screens, deblocked/upscaled responsive `800w`–`3600w` AVIF/WebP variants, and replaced `contrast(1.15)` with `blur(1.2px)`, `scale(1.02)`, and repeating `.site-bg-overlay::after` SVG grain to reduce sky pixelation and banding.

### Navigation & Responsive Header
- **Always-Visible Desktop Navbar Down to `768px`:** Kept the horizontal desktop navigation bar (`.large-nav` and `.cta-btn`) active from `768px` upward without falling back to the hamburger menu across `768px`–`991px`.
- **Readable Tablet-Desktop Logo & Single-Line Links (`768px`–`991px`):** Increased `--header-height` (`clamp(78px, 11dvh, 96px)`) and `.header-logo-link` size (up to `88×88px`) so `"DAVIS TOOL, INC."` stays readable in the navbar while locking header items to a single non-wrapping row.
- **Mobile Drawer & Floating CTA (`< 768px`):** Kept the compact hamburger menu dropdown and floating `Contact Us` pill button scoped strictly below `768px`.
- **Single-Link Scrollspy & Hero Logo Dock:** Replaced multi-highlighting `:target-current` rules with single incoming-section scrollspy (`initScrollSpy()`) and calibrated scroll hysteresis (`initLogoTransition()`) so scrolling down transitions the hero badge cleanly into the sticky navbar and scrolling back up restores it reliably.

### Showcase Gallery Slideshow & Lightbox
- **Integrated Desktop Hero Slideshow (`>= 992px`):** Placed `#hero-showcase` directly inside `.hero-landing-stage` above the fold with a seamless translucent background matching `.hero-banner` (no dark horizontal divider seam).
- **Left Fly-In Entrance & Continuous Right-to-Left Auto-Scroll:** Opening visible slides fly in sequentially from off-screen left (`heroSlideFlyIn`, respecting `prefers-reduced-motion: no-preference`), then transition smoothly into continuous `requestAnimationFrame` right-to-left scrolling (`initCarousel()`). Auto-scroll pauses cleanly on hover, keyboard `:focus-visible` focus, pointer drag, open lightbox, hidden tab, or off-screen scroll.
- **Minimal Desktop Controls:** Removed the Play/Pause button across viewports and hid carousel selector arrows (`.carousel-btn`) and dot indicators (`.carousel-indicators`) on `>= 992px` desktop while keeping arrows and dots active below `992px`.
- **Copy Consolidation & Interaction Fix:** Consolidated *"Zero post-ops done to enhance the parts shown — these items are not AI created or enhanced"* into `.carousel-sub`, refined the 6 real-part slide cards, and prevented sticky transition locks and ghost click-after-drag behavior.
- **Slideshow-Only Lightbox Inspection:** Scoped the native `<dialog id="photo-lightbox">` zoom modal exclusively to showcase slideshow cards, adding modal `#lightbox-prev` / `#lightbox-next` buttons, keyboard `ArrowLeft`/`ArrowRight` navigation, `1 of 6` live counter, synchronous image decoding (`decoding="sync"`), adjacent slide preloading, fixed-height media/caption framing, and click-outside/`Esc` dismissal.

### Content Sections, Capabilities & Contact
- **Who We Are & Stats:** Styled the live-computed `elapsed-clock` (`32+ years` since Sept 1994) inline with paragraph text, updated the third stat card to `"OUR NAME IS ON THE DOOR"`, and streamlined the penny and US stamp captions.
- **Markets & Facility Images:** Removed overlay badges/captions from the three Markets photo cards and Facility impeller image for clean visual presentation, and added `"Full service production/inspection"` to the facility capabilities list.
- **Capabilities Cards & Uniform Photo Height:** Updated descriptions, bullets, and specs across all six capabilities (`Torlon® PAI`, `MIM`, `CIM`, `Full-Service Toolroom`, `Inspection & Quality`, `Molding & Stamping`), updated the Torlon® preview to the high-temp polymer parts on a dime photo, and enforced a uniform `200px` preview height with `object-fit: contain` so no component details are cropped out.
- **Contact Us Section:** Updated intro copy, styled Phone, Address, and Driving Directions headings in gold accent color, underlined both the `tel:` phone link and Google Maps address link to make clickability clear, and implemented client-side validation states with live required-field feedback.

### Build, Performance & Accessibility
- **Responsive Asset Pipeline:** Added pre-generated AVIF and WebP sizes under `Pictures/responsive/`, excluded `.avif` assets from text comment stripping in `build/build.mjs`, and removed unused legacy `markets.html`.
- **Accessibility & Performance Tuning:** Adjusted dark-theme text tokens (`--text-muted`, `--text-secondary`, `--text-primary`) for WCAG AA contrast, upgraded carousel and lightbox touch targets, fixed heading outline order, added explicit image `width`/`height` attributes and responsive `<picture>` sizing, and verified `build/output` with Lighthouse (`Performance: 95–97`, `Accessibility: 100`, `Best Practices: 100`, `SEO: 100`).

---

## Build & Deployment

- **Local development & contact form testing:**
  ```sh
  npm run dev
  ```
  Opens the site + `/api/contact` Worker together at `http://127.0.0.1:8787` using local values from `.env` (or `.dev.vars`, both gitignored).
  - **Simulated mode (default, no Cloudflare login required):** Submitting the form validates the payload in Cloudflare's local Workers runtime and writes the rendered `.html` and `.txt` emails to `.wrangler/tmp/email/` (paths are printed in the terminal so you can open the HTML directly in your browser to check styling).
  - **Live email mode from localhost:** Run `npx wrangler login`, put your real onboarded `SENDER_EMAIL` and verified `RECIPIENT_EMAILS` in `.env` (or `.dev.vars`), uncomment `"remote": true` under `send_email` in `wrangler.jsonc`, and run `npm run dev` (use `npm run dev -- --local` to switch back to simulated mode anytime).
- **Build static distribution (`build/output/`):**
  ```sh
  npm run build
  ```
- **Contact Form Email Setup & Cloudflare Deployment (`wrangler.jsonc` + `workers/contact-worker.js`):**
  The root `wrangler.jsonc` deploys both the static site and `POST /api/contact` as a single Cloudflare Worker (`dt-pages`) using the native `SEND_EMAIL` binding, so the frontend works on any domain (localhost, branch previews, or `davistoolinc.com`) with no URL changes.
  1. **Connect Workers Builds in Cloudflare Dashboard** to `davistoolinc/DT-Pages`:
     - **Build command:** `npm run build`
     - **Deploy command:** `npx wrangler deploy`
  2. **Attach Custom Domains** under **Workers & Pages → `dt-pages` → Settings → Domains & Routes**:
     - Add `davistoolinc.com` and `www.davistoolinc.com` (recommended: redirect `www.davistoolinc.com` to `https://davistoolinc.com/`).
  3. **Onboard `davistoolinc.com` for Email Sending** in Cloudflare Dashboard → **Compute → Email Service → Email Sending → Onboard Domain** (adds `cf-bounce` MX/SPF, DKIM, and optional DMARC without touching root `MX` records).
  4. **Verify all recipient emails** under **Compute → Email Service → Email Routing → Destination Addresses** (required for free sending on the Workers Free plan).
  5. **Set runtime variables / secrets** in Cloudflare Dashboard → **Workers & Pages → `dt-pages` → Settings → Variables and Secrets** (preserved across deploys via `"keep_vars": true`, and also configurable under **Previews Base** for branch previews), or upload `.env` in bulk via `npx wrangler secret bulk .env`:
     - `SENDER_EMAIL` — e.g. `contact@davistoolinc.com`
     - `RECIPIENT_EMAILS` — comma-separated list of verified destination addresses (`samsdevbiz@gmail.com` for the test branch; `neal@davistool.com,brad@davistool.com` for production)
     - `SENDER_NAME` *(optional)* — defaults to `Davis Tool Website`
     - `SITE_DOMAIN` *(optional)* — overrides the domain displayed in the email header (defaults to the request hostname)
