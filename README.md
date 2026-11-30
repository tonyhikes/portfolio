# Portfolio

Tony Rosen's shared portfolio. Every piece of work lives here once, as one small file, and both websites read from it:

- **anthonyrosen.com** (personal) shows entries marked `personal`.
- **tonyissolid.com** (freelance) shows entries marked `solid`.

Add a piece once, mark where it goes, and it appears on those sites the next time they build.

## How it fits together

```
portfolio repo (this one)            each website
─────────────────────────            ────────────
entries/<id>.json   ──┐
media/<files>       ──┼── at build ──▶ scripts/sync-portfolio.mjs <site>
                      │                  ├─ keeps entries for that site
                      │                  ├─ applies that site's overrides
                      │                  ├─ copies the media it uses
                      │                  └─ writes src/data/portfolio.json
push to main ─▶ GitHub Action checks entries, then rebuilds both sites
```

Each site styles the entries its own way. The data is shared; the look isn't.

## Add a piece of work

1. Copy any file in `entries/`, rename it to a short id like `bivy-launch-video.json`, and change the `id` inside to match.
2. Fill in the fields below. Set `sites` to `["personal"]`, `["solid"]` or both.
3. Put any images in `media/` (a folder per piece is tidy, like `media/bivy-launch-video/cover.jpg`).
4. Commit to `main`. The check runs, and both sites rebuild.

Or just ask Claude: "add this to my portfolio, show it on both sites."

## Fields

| Field | Needed? | What it is |
| --- | --- | --- |
| `id` | yes | Same as the file name. Lowercase words joined by dashes. |
| `title` | yes | The name shown on the site. |
| `type` | yes | One of `case-study`, `proposal`, `infographic`, `report`, `print`, `presentation`, `campaign`, `video`, `packaging`, `web`, `writing`, `social`, `other`. The portfolio's "By type" view groups on this. |
| `sites` | yes | Where it shows: `personal`, `solid`, or both. |
| `order` | yes | Lower numbers show first. Steps of 10 leave room to slot things in. |
| `client` | no | Who it was for, like `ACR Electronics · Bivy`. |
| `collection` | no | The group it sits in on the portfolio's "By company" view, like `Kepro · Proposal`. Use the same spelling every time. |
| `hat` | no | Which hat you wore: `Marketing`, `Product`, `Design`, `Projects`, `Operations`. |
| `year` | no | A year, like `2024`. |
| `url` | no | Link to the live piece. |
| `role` | no | One or two sentences on what you did. |
| `summary` | no | A short description of the piece. |
| `tags` | no | Words for filtering later, like `["launch", "outdoor"]`. |
| `media` | no | Images or video: `[{ "src": "bivy/cover.jpg", "alt": "What it shows" }]`. `src` is a path inside `media/`, or a full URL for files hosted elsewhere (like Cloudflare R2). Add `"group": "MassHealth Reports"` to sort a big set into labelled runs. The first image is the thumbnail. |
| `caseStudy` | no | The full story: `situation`, `did` (a list), `result`, and an optional `stat` (`value` and `label`). |
| `overrides` | no | Per-site wording. Anything under `overrides.solid` replaces the shared field on tonyissolid.com only, and the same for `personal`. Site-only fields go here too (Solid's `area` and `areaHref`). |

## Check your entries

```
npm run check
```

It prints what's wrong in plain words, like `entries/foo.json: "sites" must list at least one of: personal, solid`. The same check runs on GitHub for every change.

## When media gets big

Images are fine in this repo up to a few hundred MB. When video or size outgrows that, put the files in a Cloudflare R2 bucket (free for this size) and use the full URL as `src`. Nothing else changes.

## The sync script

`tools/sync-portfolio.mjs` is the master copy. Both sites keep an identical copy at `scripts/sync-portfolio.mjs`. Change it here first, then copy it to the sites.
