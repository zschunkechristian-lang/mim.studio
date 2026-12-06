# mim.studio

Portfolio site of mim.studio. React + [Vike](https://vike.dev) (prerendered), GSAP/Lenis for motion, content in JSON,
hosted on Cloudflare. Rebuilt without Webstudio; same architecture as colourful.pictures.

```bash
npm install
npm run dev          # http://localhost:3010, press "Edit" (bottom right) to edit content in the page
npm run build        # prerender into dist/client
npm test             # schema, editor API, Worker and contact form tests
```

| Where | What |
| --- | --- |
| `site/content/` | all content: `site.json` (project grid, contact), `pages/` (home, playground), `projects/<slug>.json` |
| `site/lib/schema.ts` | the content schema (zod): single source of truth, also validates every editor save |
| `site/components/`, `site/styles/` | the page components and styles |
| `site/editor/` | the in-page editor (dev server and the edit build only; never shipped in the public build) |
| `worker/public.ts` | the public Worker: static assets + `POST /api/contact` |
| `worker/index.ts` | the edit Worker (`edit.mim.studio`, behind Cloudflare Access) |
| `docs/deploy.md`, `docs/remote-editing.md` | setup and day-to-day |

Media is served from `assets.mim.studio` and is not in this repository.
