# Handoff

**Last updated:** 2026-11-30 by Claude Code

Any AI tool can read this and carry on. Keep it short, and replace old state rather than adding to it.

## What this is

Tony's shared portfolio "database": one file per piece of work, feeding both anthonyrosen.com and tonyissolid.com.

## Where things stand

- 17 entries: the 13 work samples from anthonyrosen.com's `/work-samples` page (`personal`) and the 4 case studies from the tonyissolid.com redesign (`solid`). Text was copied as-is from the sites.
- Both sites have a pull request that reads from this repo instead of their own hard-coded lists. Neither site looks different yet.

## Where work stopped

First version is done. No media is stored yet.

## Next steps

1. Move the anthonyrosen.com portfolio view (`PortfolioV2.astro` and its ~76 MB in `public/portfolio/`) into entries plus `media/`.
2. Decide which entries should show on both sites (for example the Bivy work).
3. Fill in `year` and `client` where Tony confirms them. Instagram and YouTube samples have no client set because it wasn't stated anywhere.
4. Optional: add a free Git-based editor (Decap CMS) so Tony can add entries with a form.

## Waiting on Tony

- Add the Vercel deploy hooks as repository secrets so pushes rebuild the sites (see `.github/workflows/check-and-rebuild.yml`).

## Watch out for

- Sites keep a committed copy of what they last pulled (`src/data/portfolio.json`), so a build never breaks if GitHub is unreachable. It may be a step behind until the next build.
