# Project rules

These rules are for any AI tool working in this project.

## First

1. Read Tony's library rules at `/Users/arosen/projects/library/AGENTS.md`. If you can't reach that path, use `AGENTS.md` in the private GitHub repo `tonyhikes/library`.
2. Read `HANDOFF.md` in this folder to see where the last session stopped.
3. Update `HANDOFF.md` and commit it before you stop.

## This project

The shared content store for Tony's portfolio: one JSON file per piece of work in `entries/`, images in `media/`. anthonyrosen.com and tonyissolid.com read it at build time with `scripts/sync-portfolio.mjs`. See `README.md` for the fields.

- Check entries: `npm run check` (Node 18+, no install needed).
- Publishing: a push to `main` runs the check, then calls the Vercel deploy hooks for both sites.
- Website pictures: `tools/capture-sites.mjs` takes desktop, tablet and phone captures of each website entry (README, "Website pictures"). Run it on a machine with internet, such as Tony's Mac, whenever a site changes or a new site entry is added.

## Rules for this project

- Never invent facts in an entry: clients, years, numbers and roles come from Tony or from copy he already approved. Leave a field out rather than guess.
- Tony approves all public-facing copy. When adding or rewording an entry, show him the text.
- `tools/sync-portfolio.mjs` is the master copy. If you change it, copy it to `scripts/sync-portfolio.mjs` in both site repos in the same piece of work.
- Adding a site: add its name to `SITES` in the sync script, then copy the script to every site.
