# Handoff

**Last updated:** 2026-12-02 by Claude Code

Any AI tool can read this and carry on. Keep it short, and replace old state rather than adding to it.

## What this is

Tony's shared portfolio "database": one file per piece of work, feeding both anthonyrosen.com and tonyissolid.com.

## Where things stand

- 40 entries. `personal` (36): the 13 work samples, plus the 23 Kepro and Science pieces from the old anthonyrosen.com portfolio with all their images (about 76 MB in `media/`). `solid` (37): the 4 tonyissolid.com case studies plus 33 pieces of work that back them (all but the three Instagram/no-image Bivy pieces). Each case study lists its pieces in `overrides.solid.work`. Text was copied as-is from the sites and from Tony's "two-way index" design.
- 2026-12-02: tonyissolid.com's new agency-style Work pages (case study pages + deliverables gallery) read these. Branch `claude/project-thread-kdrx1i`, PR open; merge it before or with the solid site PR.
- anthonyrosen.com's work samples and new portfolio page, and tonyissolid.com's case studies, read from here (pull requests open on both sites).
- `media/` also holds images no entry uses yet (RxExplorer, two Science images). They're kept on purpose.

## Where work stopped

Website pictures are done: 12 captures (desktop, tablet, phone for the four website entries), taken on Tony's Mac and checked by eye. See "Website pictures" in `README.md` for what they are, how to retake them and the problems already fixed. All on branch `claude/project-thread-7bonld`, not yet on `main`.

Open: Tony saw a double scroll (the page scrolls, and the picture scrolls inside its own box). Fix it in the site that shows the pictures: show the picture at full height with no inner scroll box (README, "Showing the pictures on a site").

## Next steps

1. Decide which entries should show on both sites (for example the Bivy work).
2. Fill in `year`, `hat` and `client` where Tony confirms them. The Bivy Instagram and YouTube samples were placed under "Bivy · ACR Electronics" following Tony's design. Confirm that.
3. Add Bivy and side-project pieces once their files exist (the design lists packaging, labeling and app screens).
4. Optional: add a free Git-based editor (Decap CMS) so Tony can add entries with a form.

## Waiting on Tony

- Add the Vercel deploy hooks as repository secrets so pushes rebuild the sites (see `.github/workflows/check-and-rebuild.yml`).

## Watch out for

- Website pictures go stale when a site changes. Retake them with `tools/capture-sites.mjs` (README, "Website pictures"). It needs a computer with internet; Claude's cloud sandbox can't reach those sites.
- Sites keep a committed copy of what they last pulled (`src/data/portfolio.json`), so a build never breaks if GitHub is unreachable. It may be a step behind until the next build.
