# Lev's music taste

[![Checks](https://github.com/lev-savranskiy/spotify-project/actions/workflows/check.yml/badge.svg)](https://github.com/lev-savranskiy/spotify-project/actions/workflows/check.yml)

My Spotify library as a website. Pick a band I like and two very different sources suggest
what to hear next: **real listening data** (ListenBrainz) and **a language model** (Llama 4
Scout on Cloudflare Workers AI), side by side.

**[Live demo](https://spotify-project.levsavranskiy.workers.dev)** ·
[Portfolio](https://lev.js.org) · [LinkedIn](https://www.linkedin.com/in/levsavranskiy)

`SvelteKit` `Svelte 5` `TypeScript` `Cloudflare Workers` `KV` `Workers AI` `Vitest`

![The home page: a profile header, a box to enter a band, and the followed artists](docs/home.jpg)

![An artist page: suggestions from real listeners beside suggestions from a language model](docs/artist.jpg)

![The home and artist pages on a phone](docs/phone.jpg)

## Lighthouse

Scores for the [live home page](https://spotify-project.levsavranskiy.workers.dev), measured in
December 2026. They are estimates and vary between runs.

| Performance | Accessibility | Best practices | SEO |
| :---------: | :-----------: | :------------: | :-: |
|     99      |      100      |       96       | 100 |

The content is rendered on the server, Svelte ships little JavaScript, the home page shows 100
bands per list at first with pictures loading as you scroll, and there is no UI kit or web font.

## What you can do

- Browse the bands I follow and the ones whose albums I saved.
- Open a band and compare the two suggestion columns. Names found by both are highlighted.
- Play a 30-second preview of a suggested artist.
- Type **your own** band, typos included, and see how your taste overlaps with mine (♥).
- Follow suggestions from band to band, with a breadcrumb back, or press **Surprise me**.

## Why SvelteKit

I had not used it before, and wanted a real project to learn it on. It suited this one:

| Feature                                               | Where it is used                                                                                                                             |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Streaming from** `load`                             | The artist page appears at once. Each column is an un-awaited promise that fills in when its source answers, behind a skeleton (`{#await}`). |
| **Runes** (`$props`, `$state`, `$derived`, `$effect`) | Cross-column state, such as "both sources agree", without a state library.                                                                   |
| **Server routes and** `load`                          | Keys and Spotify calls stay on the server. There is no separate API project.                                                                 |
| **Scoped CSS**                                        | A Spotify-like dark theme for phone, tablet and desktop, with no UI kit.                                                                     |
| **Attachments** (`{@attach}`)                         | Starts a song preview when its audio element appears.                                                                                        |
| **Cloudflare adapter**                                | The same code runs locally and on Workers, with KV and AI bindings.                                                                          |

## Why Cloudflare KV

The app saves whole answers and reads them back by one key, such as "the suggestions for this
artist". It never searches or joins data, so a key-value store, the simplest kind of NoSQL, is
enough.

- **Fits the workload:** read often, written rarely. The free plan allows 100,000 reads a day
  and 1 GB, and my library is under 1 MB.
- **Nothing to run:** it is built into Workers, with no tables, migrations or separate account.
- **Expiry built in:** results worth retrying delete themselves.

| Trade-off                           | What it means here                                                     |
| ----------------------------------- | ---------------------------------------------------------------------- |
| 1,000 writes a day on the free plan | Heavy traffic could reach it, as each new lookup writes a few entries. |
| Eventual consistency                | A change can take a minute or more to reach other locations.           |
| No atomic counters                  | The daily limit and the AI allowance estimate are approximate.         |
| No queries                          | The library is one value, read whole.                                  |

### Downside: the same band is stored many times

Each saved list holds a full copy of every band in it, not a pointer. If Radiohead is suggested
for both Muse and Coldplay, there are two records:

```
similar:llm:<Muse>      -> [ {Radiohead, link, picture, why: "..."}, ... ]
similar:llm:<Coldplay>  -> [ {Radiohead, link, picture, why: "..."}, ... ]
```

The copies can drift apart:

- One list was saved while Spotify search worked, so Radiohead has a picture and a direct link.
  Another was saved while it was blocked, so it has only a "Search on Spotify" link.
- The same mismatch once stopped a band found by both sources from being highlighted, because
  one copy had a Spotify ID and the other did not. Bands are now matched by name.

With pointers, each band would be stored once:

```
artist:<Radiohead>      -> {Radiohead, link, picture}
similar:llm:<Muse>      -> [ {<Radiohead>, why: "..."}, ... ]
similar:llm:<Coldplay>  -> [ {<Radiohead>, why: "..."}, ... ]
```

I kept copies because a list then takes one read instead of about eleven, saving it takes no
extra writes (the scarce part of the free plan), and the repeated bytes are tiny next to the
1 GB allowance. If the app grew, two tables and a join in D1 would be the natural design.

**Alternatives:** D1 (SQL) if I add search or history, Durable Objects for exact counters. R2 is
for files, and I link to pictures without storing them. A document database such as MongoDB
would add a second service for searches the app does not make.

## How a suggestion is made

Each column is made and saved on its own, the same way:

```
Visitor opens a band
  │
  ├─ Column saved in KV? ── yes ──────────────────────────────────┐
  │     no                                                        │
  ├─ Under 200 lookups today? ── no ──> "try tomorrow"            │
  │     yes   (a new band uses two: one per column)               │
  │                                                               │
  │   ListenBrainz column             LLM column                  │
  │   artist ID:                      facts about the artist:     │
  │     saved with the band,            genres and country        │
  │     or asked of MusicBrainz         (saved or MusicBrainz),   │
  │        │                            Wikipedia, Apple genre    │
  │        v                                 │                    │
  │   ListenBrainz: similar artists          v                    │
  │        │                          Llama 4 Scout:              │
  │        │                          10 names with reasons       │
  │        └──────────────┬──────────────────┘                    │
  │                       v                                       │
  │         Check every name with Spotify search                  │
  │            │                          │                       │
  │         answers                  refuses (quota)              │
  │            │                          │                       │
  │    picture and link;           name and search link           │
  │    unknown names dropped              │                       │
  │            │                          │                       │
  │    save for good               save for 6 hours               │
  │    (7 days if empty)                  │                       │
  │            └────────────┬─────────────┘                       │
  │                         v                                     │
  └──────────> Hide the bands I have, or mark them ♥ <────────────┘
               for a visitor comparing tastes
```

## UML: opening a band

```mermaid
sequenceDiagram
    actor V as Visitor
    participant P as SvelteKit on Workers
    participant KV as Cloudflare KV
    participant LB as MusicBrainz and ListenBrainz
    participant AI as Workers AI
    participant S as Spotify search

    V->>P: GET /artist/{id}
    P->>KV: read library
    P-->>V: page HTML with skeletons
    par listeners column
        P->>KV: saved column?
        alt not saved
            P->>LB: similar artists for the saved ID
            P->>S: verify names
            P->>KV: save column
        end
        P-->>V: stream column data
        P->>AI: why would a fan like these (first time only)
        P-->>V: stream reasons
    and LLM column
        P->>KV: saved column?
        alt not saved
            P->>KV: saved genres and country
            P->>AI: prompt with facts about the artist
            P->>S: verify names
            P->>KV: save column
        end
        P-->>V: stream column data
    end
    Note over V: Svelte turns the data into cards
```

## UML: data model

KV does not enforce a schema. These shapes are the TypeScript types in
[types.ts](src/lib/types.ts).

```mermaid
classDiagram
    class Library {
        +string syncedAt
        +string taste
    }
    class Band {
        +string id
        +string name
        +string url
        +string image
        +string mbid
        +boolean appleTried
    }
    class AlbumBand {
        +number albums
    }
    class Facts {
        +string[] tags
        +string area
    }
    class Column {
        +number dropped
        +number found
        +boolean failed
        +boolean limited
        +boolean busy
    }
    class Suggestion {
        +number match
        +string why
        +boolean owned
        +boolean unchecked
    }
    Band <|-- AlbumBand
    Band <|-- Suggestion
    Library o-- Band : followed
    Library o-- AlbumBand : fromAlbums
    Band "1" ..> "0..1" Facts : by Spotify ID
    Column o-- Suggestion : suggestions
```

## Problems I had to solve

| Problem                                                                                         | Solution                                                                                                    |
| ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| The free Workers plan allows 50 outgoing requests per request, too few to read a large library. | The library is read once, locally, then uploaded to KV. Visitors never touch my Spotify login.              |
| Spotify blocked its API for about a day after a bulk picture download.                          | Pictures now come from the public oEmbed endpoint; search falls back to MusicBrainz and plain search links. |
| The model guessed genres from a band's name.                                                    | It now gets genre tags and a description first, and every name it returns is checked.                       |
| Strangers could use up the free AI allowance.                                                   | A daily cap, answers cached in KV, and visitors can only explore from a real band.                          |
| The AI allowance is not reported to the app.                                                    | It is estimated from each call's token count and shown on the page.                                         |
| Rendering about 1,500 bands risks the 10 ms CPU limit.                                          | 100 are rendered at first, the rest on request.                                                             |
| Visitors misspell names.                                                                        | If nothing matches, the model proposes a spelling, which is then verified.                                  |
| MusicBrainz, which supplies the ID that ListenBrainz needs, is often busy.                      | IDs, genres and countries are fetched once, many artists per request, and saved. Visits use the saved copy. |

## Continuous integration

Every push and pull request runs [this GitHub Actions workflow](.github/workflows/check.yml)
on a clean Linux machine:

| Step    | Command         | Catches                                         |
| ------- | --------------- | ----------------------------------------------- |
| Install | `npm ci`        | A lock file that does not match `package.json`  |
| Types   | `npm run check` | TypeScript and Svelte errors                    |
| Lint    | `npm run lint`  | Formatting and code rules                       |
| Tests   | `npm test`      | Broken behaviour, with outside services stubbed |
| Build   | `npm run build` | Anything that would stop a deploy               |

A pre-commit hook in `.githooks` formats committed files, switched on by `npm install`.

It needs no secrets. It reports, but does not block: Cloudflare builds the same push on its
own, so a failing check is a signal to fix or revert.

## Security

- Spotify login uses OAuth with PKCE and a `state` check, and only the owner is accepted.
- Calls to outside services have time limits, so a slow one cannot hold a page open.
- Secrets live in Cloudflare and in an uncommitted `.dev.vars`.
- Model output is treated as untrusted: parsed strictly, then verified.
- The sync, picture, ID and export routes answer 404 outside local development.

## Limitations

- Visitors cannot connect their own Spotify: apps in development mode are limited to a few
  approved accounts.
- ListenBrainz has no similar artists for some newer or smaller bands.
- The model can state wrong facts in its one-line reasons.
- A preview can be missing, or belong to a different artist with the same name.

## Run it locally

Needs Node 22.19 or newer, and a [Spotify app](https://developer.spotify.com/dashboard) with
the redirect URI `http://127.0.0.1:5173/callback`.

```sh
npm install
cp .dev.vars.example .dev.vars   # then fill it in
npx cf auth login                # for the LLM, with REMOTE_AI=true
npm run dev
```

To use your own app, change `SPOTIFY_CLIENT_ID` in `cloudflare.config.ts`. Then log in at
http://127.0.0.1:5173/login, and with the server still running:

```sh
npm run sync       # read your followed bands and saved albums
npm run pictures   # fetch band pictures (Apple album art as a fallback); safe to rerun
npm run ids        # fetch MusicBrainz IDs, genres and countries once; safe to rerun
```

| Command         | What it does        |
| --------------- | ------------------- |
| `npm run check` | Type-check          |
| `npm run lint`  | Prettier and ESLint |
| `npm test`      | Unit tests          |
| `npm run build` | Production build    |

Pushing to `main` deploys through Cloudflare Workers Builds.

## Next

- [ ] Browser tests for the main journeys
- [ ] Keep names and retry only the pictures after Spotify refuses

Band data and pictures from Spotify, listening data from ListenBrainz and MusicBrainz, artist IDs also from Wikidata, song
previews from Apple Music. Not affiliated with or endorsed by any of them.
