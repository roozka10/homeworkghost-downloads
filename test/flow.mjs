import { chromium } from "playwright-core";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
fs.mkdirSync("shots", { recursive: true });
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const screen = (n) => { try { execFileSync("pwsh", ["-File", "test/screen.ps1", n]); } catch (e) { console.log("screenshot failed", n); } };
await wait(3);
const log = fs.createWriteStream("shots/app.log");
const app = spawn(process.env.APP, ["--remote-debugging-port=9222", "--enable-logging"], {});
app.stdout.pipe(log); app.stderr.pipe(log);
app.on("exit", (c) => console.log("APP EXITED", c));
let browser;
for (let i = 0; i < 30 && !browser; i++) { await wait(1); browser = await chromium.connectOverCDP("http://127.0.0.1:9222").catch(() => undefined); }
if (!browser) { screen("no-app"); throw new Error("The app never opened"); }
const context = browser.contexts()[0], watched = new Set();
const watch = (p) => { if (watched.has(p)) return; watched.add(p);
  p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log("PAGE", m.type(), p.url(), m.text()));
  p.on("pageerror", (e) => console.log("PAGE CRASH", p.url(), e.message));
  p.on("requestfailed", (r) => console.log("REQUEST FAILED", r.url(), r.failure()?.errorText)); };
context.on("page", watch); context.pages().forEach(watch);
await wait(6);
console.log("windows:", context.pages().map((p) => p.url()));
const intro = context.pages().find((p) => p.url().includes("introduction.html"));
let failed = !intro;
if (!intro) console.log("NO INTRODUCTION WINDOW");
else for (let i = 1; i <= 12; i++) {
  await wait(2.5);
  const s = await intro.evaluate(() => ({ text: document.getElementById("page").innerText.replace(/\s+/g, " ").slice(0, 400), next: document.getElementById("next").innerText, disabled: document.getElementById("next").disabled, hidden: getComputedStyle(document.getElementById("next")).visibility === "hidden" || !document.getElementById("next").offsetParent }));
  console.log(`page ${i}:`, JSON.stringify(s));
  await intro.screenshot({ path: `shots/1${String(i).padStart(2, "0")}-intro.png` }).catch((e) => console.log("shot", e.message));
  const google = intro.locator("#google");
  if (await google.count()) {
    await google.click(); await wait(12); screen("20-after-login-click");
    console.log("after login click:", await intro.evaluate(() => window.ghost.ask("state")).then((x) => JSON.stringify({ account: x.account, microphone: x.microphoneProblem, version: x.version, canUpdate: x.canUpdate, voices: x.voices?.length })));
    await intro.screenshot({ path: "shots/21-login-waiting.png" }).catch(() => {});
  }
  if (s.disabled || s.hidden) { console.log("stopped: Next is not available"); break; }
  const before = s.text;
  await intro.click("#next", { timeout: 5000 }).catch((e) => console.log("next:", e.message.split("\n")[0]));
  await wait(1);
  if (intro.isClosed()) { console.log("introduction closed"); break; }
  if (before === await intro.evaluate(() => document.getElementById("page").innerText.replace(/\s+/g, " ").slice(0, 400))) { console.log("stopped: Next did not change the page"); break; }
}
// Opening the app a second time must show the settings window, not a second copy.
spawn(process.env.APP, [], { detached: true, stdio: "ignore" }).unref();
await wait(6);
const popup = context.pages().find((p) => p.url().includes("popup.html"));
console.log("second start opens settings:", Boolean(popup));
if (popup) { console.log("settings text:", (await popup.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 500)); await popup.screenshot({ path: "shots/30-settings.png" }).catch(() => {}); }
screen("31-desktop");
console.log("still running:", app.exitCode === null);
process.exit(failed || app.exitCode !== null ? 1 : 0);
