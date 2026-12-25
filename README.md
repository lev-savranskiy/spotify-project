# spotify-project

A portfolio project: it shows my favourite bands from Spotify and will suggest music I don't know yet.

**Live:** https://spotify-project.levsavranskiy.workers.dev

Built with SvelteKit (Svelte 5, TypeScript) and hosted on Cloudflare Workers.

## Compare your taste

Visitors type a band on the home page. The suggestions mark, with ♥, the bands already in my
library. Band pictures are fetched once with `npm run pictures`. To read the library again, log in locally and run
`npm run sync`. Both need `npm run dev` running; the live site has no sync.

## Run locally

Needs Node 22.19 or newer.

```sh
npm install
npm run dev
```

## Settings

Copy `.dev.vars.example` to `.dev.vars` and fill it in. It needs a Spotify app and,
for the LLM locally,
`npx cf auth login` with `REMOTE_AI=true`.

## How similar artists work

Click a band: ListenBrainz (real listening data, no key needed) and an LLM each suggest artists. Every name is checked with Spotify
search, so invented ones drop out, and bands I already have are hidden. Results are cached in
KV for a week.

## Scripts

| Command          | What it does                   |
| ---------------- | ------------------------------ |
| `npm run check`  | Type-check                     |
| `npm run lint`   | Prettier and ESLint            |
| `npm test`       | Unit tests                     |
| `npm run build`  | Production build               |
| `npm run deploy` | Build and deploy to Cloudflare |

## Roadmap

- [x] SvelteKit app on Cloudflare Workers
- [x] Spotify login (PKCE), owner only
- [x] Followed bands and bands from saved albums
- [x] Similar artists: ListenBrainz against a free LLM (Workers AI)
