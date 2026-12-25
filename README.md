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
- [ ] Spotify login (PKCE)
- [ ] Favourite bands and "known artists" exclusion set
- [ ] New music suggestions
