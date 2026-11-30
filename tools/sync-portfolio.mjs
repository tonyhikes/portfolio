#!/usr/bin/env node
/**
 * sync-portfolio.mjs: pull Tony's shared portfolio into a site at build time.
 *
 * The canonical copy lives in the tonyhikes/portfolio repo at
 * tools/sync-portfolio.mjs. Each site keeps an identical copy in its own
 * scripts/ folder and runs it before dev and build. Change it here first,
 * then copy it to the sites.
 *
 * Usage
 *   node scripts/sync-portfolio.mjs <site>     e.g. personal or solid
 *   node tools/sync-portfolio.mjs --check      validate entries (portfolio repo)
 *
 * What it does for a site
 *   1. Gets the portfolio: PORTFOLIO_DIR (a local folder) if set, otherwise a
 *      shallow git clone of PORTFOLIO_REPO (default tonyhikes/portfolio).
 *   2. Validates every entries/*.json file and stops on mistakes.
 *   3. Keeps the entries whose "sites" list includes <site>, merges that
 *      site's "overrides" over the shared fields, and sorts by "order".
 *   4. Copies media the kept entries use from the portfolio's media/ folder
 *      into public/portfolio-media/, and points "src" at /portfolio-media/....
 *      Full URLs (for example Cloudflare R2) are left as they are.
 *   5. Writes src/data/portfolio.json. That file is committed, so if the
 *      portfolio can't be reached the build keeps the last good copy.
 *
 * Environment
 *   PORTFOLIO_REPO   owner/name or a git URL (default tonyhikes/portfolio)
 *   PORTFOLIO_REF    branch or tag (default main)
 *   PORTFOLIO_DIR    use this local folder instead of cloning
 *   PORTFOLIO_TOKEN  GitHub token, only needed if the repo is private
 *
 * No dependencies: Node 18+ and git.
 */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const SITES = ["personal", "solid"];
export const TYPES = [
	"case-study",
	"proposal",
	"infographic",
	"report",
	"print",
	"presentation",
	"campaign",
	"video",
	"packaging",
	"web",
	"writing",
	"social",
	"other",
];

const isString = (v) => typeof v === "string" && v.trim().length > 0;
const isUrl = (v) => /^https?:\/\//.test(v);

/** Return a list of problems with one entry. An empty list means it's fine. */
export function validateEntry(entry, fileId, mediaDir) {
	const problems = [];
	const need = (cond, msg) => cond || problems.push(msg);

	need(entry && typeof entry === "object" && !Array.isArray(entry), "must be a JSON object");
	if (problems.length) return problems;

	need(entry.id === fileId, `"id" must match the file name ("${fileId}")`);
	need(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(entry.id ?? ""), `"id" must be lowercase words joined by dashes`);
	need(isString(entry.title), `"title" is required`);
	need(TYPES.includes(entry.type), `"type" must be one of: ${TYPES.join(", ")}`);
	need(
		Array.isArray(entry.sites) && entry.sites.length > 0 && entry.sites.every((s) => SITES.includes(s)),
		`"sites" must list at least one of: ${SITES.join(", ")}`,
	);
	need(Number.isFinite(entry.order), `"order" must be a number (lower shows first)`);
	if (entry.url !== undefined) need(isString(entry.url) && isUrl(entry.url), `"url" must start with http`);
	if (entry.year !== undefined) need(Number.isInteger(entry.year), `"year" must be a whole number like 2024`);
	if (entry.tags !== undefined) need(Array.isArray(entry.tags) && entry.tags.every(isString), `"tags" must be a list of words`);
	for (const key of ["client", "collection", "hat", "role", "summary"]) {
		if (entry[key] !== undefined) need(isString(entry[key]), `"${key}" must be text`);
	}

	if (entry.media !== undefined) {
		need(Array.isArray(entry.media), `"media" must be a list`);
		for (const [i, m] of (Array.isArray(entry.media) ? entry.media : []).entries()) {
			need(isString(m?.src), `media ${i + 1} needs a "src"`);
			need(isString(m?.alt), `media ${i + 1} needs "alt" text describing it`);
			if (m?.group !== undefined) need(isString(m.group), `media ${i + 1}: "group" must be text`);
			if (isString(m?.src) && !isUrl(m.src) && mediaDir) {
				need(existsSync(join(mediaDir, m.src)), `media ${i + 1}: media/${m.src} doesn't exist`);
			}
		}
	}

	if (entry.caseStudy !== undefined) {
		const c = entry.caseStudy;
		need(isString(c?.situation), `"caseStudy.situation" is required`);
		need(Array.isArray(c?.did) && c.did.length > 0 && c.did.every(isString), `"caseStudy.did" must list what you did`);
		need(isString(c?.result), `"caseStudy.result" is required`);
		if (c?.stat !== undefined) need(isString(c.stat?.value) && isString(c.stat?.label), `"caseStudy.stat" needs "value" and "label"`);
	}

	if (entry.overrides !== undefined) {
		need(
			entry.overrides && typeof entry.overrides === "object" && Object.keys(entry.overrides).every((s) => SITES.includes(s)),
			`"overrides" keys must be site names: ${SITES.join(", ")}`,
		);
	}
	return problems;
}

/** Read and validate every entry in a portfolio folder. Throws on any problem. */
export function loadEntries(portfolioDir) {
	const entriesDir = join(portfolioDir, "entries");
	const mediaDir = join(portfolioDir, "media");
	const files = readdirSync(entriesDir).filter((f) => f.endsWith(".json")).sort();
	const errors = [];
	const entries = [];
	for (const file of files) {
		const id = file.replace(/\.json$/, "");
		let entry;
		try {
			entry = JSON.parse(readFileSync(join(entriesDir, file), "utf8"));
		} catch (err) {
			errors.push(`entries/${file}: not valid JSON (${err.message})`);
			continue;
		}
		const problems = validateEntry(entry, id, mediaDir);
		if (problems.length) errors.push(...problems.map((p) => `entries/${file}: ${p}`));
		else entries.push(entry);
	}
	if (errors.length) throw new Error(`Portfolio has ${errors.length} problem(s):\n  - ${errors.join("\n  - ")}`);
	return entries;
}

/** The entries one site shows, with its overrides applied, in display order. */
export function entriesForSite(entries, site) {
	return entries
		.filter((e) => e.sites.includes(site))
		.map(({ overrides, ...shared }) => ({ ...shared, ...(overrides?.[site] ?? {}) }))
		.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

function fetchPortfolio(cacheDir) {
	if (process.env.PORTFOLIO_DIR) return resolve(process.env.PORTFOLIO_DIR);
	const repo = process.env.PORTFOLIO_REPO || "tonyhikes/portfolio";
	const ref = process.env.PORTFOLIO_REF || "main";
	const token = process.env.PORTFOLIO_TOKEN;
	let url = /^(https?:|git@)/.test(repo) ? repo : `https://github.com/${repo}.git`;
	if (token && url.startsWith("https://github.com/")) {
		url = url.replace("https://", `https://x-access-token:${token}@`);
	}
	rmSync(cacheDir, { recursive: true, force: true });
	mkdirSync(dirname(cacheDir), { recursive: true });
	execFileSync("git", ["clone", "--quiet", "--depth", "1", "--branch", ref, url, cacheDir], {
		stdio: ["ignore", "ignore", "pipe"],
		env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
	});
	return cacheDir;
}

function syncSite(site) {
	if (!SITES.includes(site)) {
		throw new Error(`Unknown site "${site}". Use one of: ${SITES.join(", ")}`);
	}
	const root = process.cwd();
	const outFile = join(root, "src/data/portfolio.json");
	const publicMedia = join(root, "public/portfolio-media");
	const cacheDir = join(root, "node_modules/.cache/portfolio");

	let portfolioDir;
	try {
		portfolioDir = fetchPortfolio(cacheDir);
	} catch (err) {
		const reason = String(err.stderr || err.message).trim().split("\n")[0];
		if (existsSync(outFile)) {
			console.warn(`[portfolio] Couldn't reach the portfolio (${reason}). Using the last saved copy.`);
			return;
		}
		throw new Error(`[portfolio] Couldn't reach the portfolio and there's no saved copy: ${reason}`);
	}

	const entries = entriesForSite(loadEntries(portfolioDir), site);

	rmSync(publicMedia, { recursive: true, force: true });
	for (const entry of entries) {
		for (const m of entry.media ?? []) {
			if (isUrl(m.src)) continue;
			const dest = join(publicMedia, m.src);
			mkdirSync(dirname(dest), { recursive: true });
			cpSync(join(portfolioDir, "media", m.src), dest);
			m.src = `/portfolio-media/${m.src}`;
		}
	}

	mkdirSync(dirname(outFile), { recursive: true });
	const next = JSON.stringify(entries, null, "\t") + "\n";
	const prev = existsSync(outFile) ? readFileSync(outFile, "utf8") : "";
	if (next !== prev) writeFileSync(outFile, next);
	console.log(`[portfolio] ${entries.length} entries for "${site}"${next === prev ? " (no changes)" : ""}.`);
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
	try {
		const arg = process.argv[2];
		if (arg === "--check") {
			const dir = resolve(process.argv[3] || ".");
			const entries = loadEntries(dir);
			for (const site of SITES) console.log(`${site}: ${entriesForSite(entries, site).length} entries`);
			console.log(`All ${entries.length} entries look good.`);
		} else {
			syncSite(arg);
		}
	} catch (err) {
		console.error(err.message);
		process.exit(1);
	}
}
