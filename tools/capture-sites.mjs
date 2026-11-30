#!/usr/bin/env node
/**
 * Takes a full-page picture of each entry's website, so the sites can show
 * a still copy of it (scrollable, no links, no pop-ups) instead of the live
 * page.
 *
 *   node tools/capture-sites.mjs            capture every web/writing entry with a url
 *   node tools/capture-sites.mjs <id> ...   capture just these entries
 *
 * Each picture is saved to media/captures/<id>.jpg and added to the entry's
 * media as { "kind": "capture" } (first, so it doubles as the thumbnail).
 * YouTube and Instagram links are skipped: those play in their own players.
 *
 * Needs Playwright with Chromium. The "Capture sites" GitHub Action runs this
 * for you; to run it on a computer: npm i -D playwright && npx playwright install chromium
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const entriesDir = join(root, "entries");
const capturesDir = join(root, "media", "captures");

// Pop-ups and widgets that shouldn't be in the picture. Requests to these
// are blocked outright, which stops most cookie banners, chat bubbles and
// accessibility buttons from ever loading.
const BLOCK = [
	"intercom", "drift.com", "driftt", "hubspot", "hs-scripts", "hs-banner", "usemessages",
	"zendesk", "zdassets", "livechat", "tawk.to", "crisp.chat", "tidio", "olark", "gorgias",
	"userway", "accessibe", "acsbapp", "equalweb", "audioeye", "userlike", "freshchat",
	"onetrust", "cookielaw", "cookiebot", "termly", "iubenda", "osano", "cookieyes",
	"usercentrics", "trustarc", "quantcast", "complianz", "klaviyo", "privy", "optinmonster",
	"googletagmanager", "google-analytics", "hotjar", "clarity.ms", "facebook.net",
];
// Anything that slips through, hidden by look rather than by source.
const HIDE_CSS = `
	[id*="cookie" i], [class*="cookie" i], [id*="consent" i], [class*="consent" i],
	[id*="gdpr" i], [class*="gdpr" i], [class*="cmp-" i], [id*="onetrust" i],
	[id*="intercom" i], [class*="intercom" i], [id*="chat-widget" i], [class*="chat-widget" i],
	[class*="livechat" i], [id*="hubspot-messages" i], [class*="userway" i], [id*="userway" i],
	[class*="accessibility-widget" i], [aria-label*="accessibility" i][role="button"],
	[class*="newsletter-popup" i], [class*="popup-overlay" i], [class*="modal-backdrop" i],
	iframe[src*="chat" i], iframe[title*="chat" i] { display: none !important; visibility: hidden !important; }
	html, body { overflow: visible !important; }
`;
const MAX_HEIGHT = 7000; // px of page, at 1280 wide

const skip = (url) => /(^|\.)(youtube\.com|youtu\.be|instagram\.com)$/.test(new URL(url).hostname);

async function main() {
	let chromium;
	try {
		({ chromium } = await import("playwright"));
	} catch {
		console.error("Playwright isn't installed. Run: npm i -D playwright && npx playwright install chromium");
		process.exit(1);
	}
	const only = process.argv.slice(2);
	const files = readdirSync(entriesDir).filter((f) => f.endsWith(".json"));
	const todo = files
		.map((f) => ({ file: join(entriesDir, f), entry: JSON.parse(readFileSync(join(entriesDir, f), "utf8")) }))
		.filter(({ entry }) => entry.url && !skip(entry.url))
		.filter(({ entry }) => (only.length ? only.includes(entry.id) : ["web", "writing"].includes(entry.type)));

	if (!todo.length) return console.log("Nothing to capture.");
	mkdirSync(capturesDir, { recursive: true });

	const browser = await chromium.launch();
	const context = await browser.newContext({
		viewport: { width: 1280, height: 800 },
		deviceScaleFactor: 1,
		reducedMotion: "reduce",
		userAgent:
			"Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
	});
	await context.route("**/*", (route) => {
		const u = route.request().url().toLowerCase();
		return BLOCK.some((b) => u.includes(b)) ? route.abort() : route.continue();
	});

	let failed = 0;
	for (const { file, entry } of todo) {
		const page = await context.newPage();
		try {
			await page.goto(entry.url, { waitUntil: "networkidle", timeout: 45000 }).catch(() => {});
			await page.addStyleTag({ content: HIDE_CSS });
			// Scroll down and back so lazy images load.
			await page.evaluate(async (max) => {
				const step = 600;
				for (let y = 0; y < Math.min(document.body.scrollHeight, max); y += step) {
					window.scrollTo(0, y);
					await new Promise((r) => setTimeout(r, 150));
				}
				window.scrollTo(0, 0);
			}, MAX_HEIGHT);
			await page.waitForTimeout(800);
			const height = Math.min(await page.evaluate(() => document.documentElement.scrollHeight), MAX_HEIGHT);
			const rel = `captures/${entry.id}.jpg`;
			await page.screenshot({
				path: join(root, "media", rel),
				type: "jpeg",
				quality: 72,
				clip: { x: 0, y: 0, width: 1280, height },
				fullPage: true,
			});
			const host = new URL(entry.url).hostname.replace(/^www\./, "");
			const media = (entry.media ?? []).filter((m) => m.kind !== "capture");
			entry.media = [{ src: rel, alt: `Full-page picture of ${host}`, kind: "capture" }, ...media];
			writeFileSync(file, JSON.stringify(entry, null, "\t") + "\n");
			console.log(`✓ ${entry.id} (${height}px)`);
		} catch (err) {
			failed++;
			console.error(`✗ ${entry.id}: ${err.message}`);
		} finally {
			await page.close();
		}
	}
	await browser.close();
	if (failed) process.exitCode = 1;
}

main();
