# Rangga Chandra Nugraha — Portfolio

Bilingual (English / Bahasa Indonesia) professional portfolio of Rangga Chandra Nugraha —
Quality Control, IT Infrastructure and IT Support, Tangerang / Jakarta, Indonesia.

- Stack: Vue 3 + TypeScript + Vite, GSAP reveal animations, plain CSS (dark, minimal).
- Language toggle EN ⇄ ID, persisted in `localStorage` (`portfolio-locale`), default EN.
  Content lives in `src/content/en.ts` and `src/content/id.ts` with identical structure.
- Phone number is shown **only** as a WhatsApp button (wa.me link target) — never as visible text.

## Run locally

```bash
npm install
npm run dev      # dev server on http://localhost:3030 (strictPort)
npm run build    # typecheck (vue-tsc) + production build to dist/
npm run preview  # serve the production build on http://localhost:3030
```

Local dev/preview port is **3030**.

## Deploy — Cloudflare Pages (from this GitHub repo)

Deployment is via Cloudflare Pages connected to this repository — no Cloudflare API
token or GitHub Actions workflow is required; Pages builds on push.

Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git →
select `ngampus/portfolio`, then use these build settings:

| Setting | Value |
|---|---|
| Framework preset | Vite |
| Root directory | `/` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Production branch | `main` |

### Custom domain: my.portfolio.ai.id

1. In the Pages project → **Custom domains** → **Set up a custom domain**.
2. Enter `my.portfolio.ai.id` and confirm. Cloudflare automatically creates the
   required CNAME record in the `portfolio.ai.id` zone (the zone must be on the same
   Cloudflare account) and provisions the TLS certificate.
3. Wait for the domain status to become **Active**, then open https://my.portfolio.ai.id.

## Attribution

Design inspired by David Heckhoff's portfolio-2025 —
[https://david-hckh.com](https://david-hckh.com) ·
[github.com/davidhckh/portfolio-2025](https://github.com/davidhckh/portfolio-2025).
This site is a fresh implementation written for Rangga Chandra Nugraha; no code or
assets from the original project are reused.

© 2026 Rangga Chandra Nugraha.
