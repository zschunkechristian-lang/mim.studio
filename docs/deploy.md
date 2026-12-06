# Deploying mim.studio

The public site is a Cloudflare Worker with static assets (`wrangler.jsonc`): the prerendered pages
from `dist/client`, plus one dynamic route, `POST /api/contact`, for the message form
(`worker/public.ts`). Media is not part of this repository: it is served from
`assets.mim.studio` (an R2 bucket).

## One-time setup

1. **Connect the repository.** Cloudflare dashboard > Workers & Pages > Create > Import a repository >
   `zschunkechristian-lang/mim.studio`.
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
   - Production branch: `main`. Enable preview builds for other branches (the editor's `cms/edit` branch
     then gets a preview you can check before merging).
2. **Domain.** Workers & Pages > mim-studio > Settings > Domains: add `mim.studio` and `www.mim.studio`
   (custom domains). Do this only when you are ready to leave Webstudio: the DNS records move with it.
3. **Contact form.** The form mails through [Resend](https://resend.com):
   - add and verify the domain `mim.studio` in Resend (DNS records it shows you),
   - create an API key (sending access only),
   - `npx wrangler secret put RESEND_API_KEY` (or: Worker > Settings > Variables and Secrets).
   - `CONTACT_TO` (default `hi@mim.studio`) and `CONTACT_FROM` (`mim.studio <website@mim.studio>`) are in
     `wrangler.jsonc`. Without the key the form shows a "write to hi@mim.studio instead" message.
4. **Editor.** Follow [remote-editing.md](remote-editing.md) (second Worker, GitHub token, Cloudflare Access).

## Day to day

- Content lives in `site/content/` (JSON). Edit it in the browser (`edit.mim.studio`, see above) or locally
  with `npm run dev` and the **Edit** button in the bottom right corner; saving writes the JSON files.
- Media: upload to the bucket (rclone or the dashboard), then press **Refresh media** in the editor, or run
  `npm run manifest` locally (needs the `R2_*` values in `.env`, see `scripts/lib/r2-manifest.mjs`).
  Bucket layout: `website/headers/` (clips of the project tiles), `website/playground/`,
  `website/projects/<slug>/{video,stills}/`.
- Before pushing: `npm run typecheck && npm run check:content && npm test && npm run build` (CI runs the same).

## Moving off Webstudio

The old site is not touched by this repository. When the new site looks right on its `*.workers.dev`
address: attach the domains (step 2), then you can unpublish the Webstudio project. The `/work`, `/info`,
`/talk` and `/play` addresses are redirected (`public/_redirects`).
