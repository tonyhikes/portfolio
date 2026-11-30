#!/usr/bin/env node
/**
 * Takes a full-page picture of each entry's website, so the sites can show
 * a still copy of it (scrollable, no links, no pop-ups) instead of the live
 * page.
 *
 *   node tools/capture-sites.mjs            capture every web/writing entry with a url
 *   node tools/capture-sites.mjs <id> ...   capture just these entries
 *
 * Each site is captured at three sizes: desktop, tablet and phone, saved as
 * media/captures/<id>.jpg, <id>-tablet.jpg and <id>-mobile.jpg, and added to
 * the entry's media as { "kind": "capture", "device": ... } (desktop first,
 * so it doubles as the thumbnail).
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
	[class*="subscribeDialog" i], button[class*="trigger-"][class*="fixed-"], [class*="mobile-footer-ufi"], /* Substack: subscribe pop-up, contents tab, phone like/share bar */
	iframe[src*="chat" i], iframe[title*="chat" i] { display: none !important; visibility: hidden !important; }
	html, body { overflow: visible !important; }
`;
// Each size: window width and height, and pixel density. Whole pages are
// kept, up to MAX (CSS px). A picture can't be taller than LIMIT real
// pixels, so a long page at phone size is taken at a lower density instead
// of being cut off.
const MAX = 16000;
const LIMIT = 16000;
const DEVICES = [
	{ device: "desktop", suffix: "", width: 1280, height: 800, scale: 1, mobile: false },
	{ device: "tablet", suffix: "-tablet", width: 820, height: 1180, scale: 1, mobile: true },
	{ device: "mobile", suffix: "-mobile", width: 390, height: 844, scale: 2, mobile: true },
];
const DESKTOP_UA =
	"Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const MOBILE_UA =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const TABLET_UA =
	"Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";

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
	let failed = 0;
	for (const { file, entry } of todo) {
		const host = new URL(entry.url).hostname.replace(/^www\./, "");
		const shots = [];
		for (const d of DEVICES) {
			let scale = d.scale;
			for (let attempt = 0; attempt < 2; attempt++) {
				const context = await browser.newContext({
					viewport: { width: d.width, height: d.height },
					deviceScaleFactor: scale,
					isMobile: d.mobile,
					hasTouch: d.mobile,
					reducedMotion: "reduce",
					userAgent: d.device === "mobile" ? MOBILE_UA : d.device === "tablet" ? TABLET_UA : DESKTOP_UA,
				});
				await context.route("**/*", (route) => {
					const u = route.request().url().toLowerCase();
					return BLOCK.some((b) => u.includes(b)) ? route.abort() : route.continue();
				});
				const page = await context.newPage();
				try {
					await page.goto(entry.url, { waitUntil: "networkidle", timeout: 45000 }).catch(() => {});
					await page.addStyleTag({ content: HIDE_CSS });
					// Scroll down and back so lazy images load.
					await page.evaluate(async (max) => {
						const step = 500;
						for (let y = 0; y < Math.min(document.body.scrollHeight, max); y += step) {
							window.scrollTo(0, y);
							await new Promise((r) => setTimeout(r, 150));
						}
						window.scrollTo(0, 0);
					}, MAX);
					await page.waitForTimeout(800);
					const pageHeight = () => page.evaluate(() => document.documentElement.scrollHeight);
					// Make the window as tall as the page before the picture. A plain
					// full-page shot can leave parts of long pages unpainted (blank
					// grey blocks on the Bivy blog at phone size).
					const full = Math.min(await pageHeight(), MAX);
					// Too tall for this density: start again at a lower one.
					if (full * scale > LIMIT && attempt === 0) {
						scale = Math.max(1, Math.floor((LIMIT / full) * 10) / 10);
						continue;
					}
					await page.setViewportSize({ width: d.width, height: full });
					await page.waitForTimeout(1500);
					const height = Math.min(await pageHeight(), MAX);
					if (await page.evaluate((m) => document.documentElement.scrollHeight > m, MAX)) {
						console.warn(`! ${entry.id} ${d.device}: page is longer than ${MAX}px, the bottom is cut off`);
					}
					const rel = `captures/${entry.id}${d.suffix}.jpg`;
					await page.screenshot({
						path: join(root, "media", rel),
						type: "jpeg",
						quality: 70,
						clip: { x: 0, y: 0, width: d.width, height },
						fullPage: true,
					});
					const label = d.device === "desktop" ? "" : ` on a ${d.device === "mobile" ? "phone" : "tablet"}`;
					shots.push({ src: rel, alt: `Full-page picture of ${host}${label}`, kind: "capture", device: d.device });
					console.log(`✓ ${entry.id} ${d.device} (${height}px at ${scale}x)`);
					break;
				} catch (err) {
					failed++;
					console.error(`✗ ${entry.id} ${d.device}: ${err.message}`);
					break;
				} finally {
					await context.close();
				}
			}
		}
		if (shots.length) {
			const media = (entry.media ?? []).filter((m) => m.kind !== "capture");
			entry.media = [...shots, ...media];
			writeFileSync(file, JSON.stringify(entry, null, "\t") + "\n");
		}
	}
	await browser.close();
	if (failed) process.exitCode = 1;
}

main();
