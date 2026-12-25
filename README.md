# spotify-project

A portfolio project: it shows my favourite bands from Spotify and will suggest music I don't know yet.

**Live:** https://spotify-project.levsavranskiy.workers.dev

Built with SvelteKit (Svelte 5, TypeScript) and hosted on Cloudflare Workers.

## Run locally

Needs Node 22.19 or newer.

```sh
npm install
npm run dev
```

## Settings

Copy `.dev.vars.example` to `.dev.vars` and fill it in. It needs a Spotify app, a free
[Last.fm API key](https://www.last.fm/api/account/create) and, for the LLM locally,
`npx cf auth login` with `REMOTE_AI=true`.

## How similar artists work

Click a band: Last.fm and an LLM each suggest artists. Every name is checked with Spotify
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
- [x] Similar artists: Last.fm against a free LLM (Workers AI)
