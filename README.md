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
| `media` | no | Images or video: `[{ "src": "bivy/cover.jpg", "alt": "What it shows" }]`. `src` is a path inside `media/`, or a full URL for files hosted elsewhere (like Cloudflare R2). Add `"group": "MassHealth Reports"` to sort a big set into labelled runs. The first image is the thumbnail. Items with `"kind": "capture"` are website pictures made by the capture tool (see below). |
| `caseStudy` | no | The full story: `situation`, `did` (a list), `result`, and an optional `stat` (`value` and `label`). |
| `overrides` | no | Per-site wording. Anything under `overrides.solid` replaces the shared field on tonyissolid.com only, and the same for `personal`. Site-only fields go here too: Solid's `area` and `areaHref`, and on a case study `work`, a list of entry ids that prove it (they show on that case study's page on tonyissolid.com, and need `solid` in their own `sites`). |

## Website pictures (captures)

When an entry links to a website, the portfolio doesn't show the live site (it would bring cookie banners, chat bubbles and clickable links with it). It shows a **still, full-page picture** of the site instead, at three sizes: desktop, tablet and phone. Visitors can scroll the picture, but nothing in it can be clicked.

The pictures are made by `tools/capture-sites.mjs`. It visits each `web` or `writing` entry's `url` (YouTube and Instagram links are skipped, they play in their own players), blocks pop-up and chat services, scrolls so lazy images load, and saves:

- `media/captures/<id>.jpg` (desktop, 1280 wide)
- `media/captures/<id>-tablet.jpg` (820 wide)
- `media/captures/<id>-mobile.jpg` (390 wide, sharp on phones)

It also adds them to the entry's `media`, first in the list, as `{ "kind": "capture", "device": "desktop" | "tablet" | "mobile" }`, so the desktop picture doubles as the thumbnail. Don't edit those three items by hand; rerun the tool.

**Retake the pictures** whenever a site changes or you add a new site entry. It needs a computer with internet (it can't run in Claude's cloud sandbox):

```
npm install --no-save playwright
npx playwright install chromium
node tools/capture-sites.mjs              # every website entry
node tools/capture-sites.mjs <id> <id>    # just these
npm run check
```

Then look at the new pictures in `media/captures/`. If one still shows a pop-up, add the service's name to `BLOCK` (or a CSS selector to `HIDE_CSS`) at the top of the tool and run it again for that id. Commit and push.

What to look for in each picture: no cookie banner, chat bubble, accessibility button or sign-up pop-up, and no blank blocks where images or cards should be. Whole pages are kept, up to 20,000 px (the Alzheimer's for Amateurs newsletter is about 16,900 px at phone size). A picture is at most 16,000 real pixels tall, so a long page at phone size is taken at a lower sharpness rather than cut off. If a page is longer than 20,000 px, the tool prints a warning and that picture is cut off at the bottom.

Already handled in the tool, so you don't have to rediscover them:

- **Substack** (the newsletter): its "Discover more from…" sign-up pop-up, the contents tab on the left and the like/share bar that floats over phone pictures are hidden in `HIDE_CSS`.
- **Blank blocks on long pages** (seen on the Bivy blog at phone size): the tool makes the browser window as tall as the page before taking the picture, which makes the browser draw everything.

**Showing the pictures on a site:** put the picture in the page at its full height, with no scroll box of its own, so the page's scroll is the only one. A fixed-height box that scrolls inside a scrolling page gives visitors two scrollbars.

Easiest way: ask Claude to "retake the portfolio site pictures on my Mac". It runs these steps there for you.

## Check your entries

```
npm run check
```

It prints what's wrong in plain words, like `entries/foo.json: "sites" must list at least one of: personal, solid`. The same check runs on GitHub for every change.

## When media gets big

Images are fine in this repo up to a few hundred MB. When video or size outgrows that, put the files in a Cloudflare R2 bucket (free for this size) and use the full URL as `src`. Nothing else changes.

## The sync script

`tools/sync-portfolio.mjs` is the master copy. Both sites keep an identical copy at `scripts/sync-portfolio.mjs`. Change it here first, then copy it to the sites.
