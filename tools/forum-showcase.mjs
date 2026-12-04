#!/usr/bin/env node
// npm run forum:showcase -- [ids…] [--game http://localhost:5314] [--shots] [--perf [phone]] [--post --authors <file>] [--unpost --forum <server> --authors <file>] [--cheer <plan.json> --forum <server>]
//
// The showcase towns for Global Village (server/showcase.ts).
//   (no flag)  builds the towns and writes their codes to .context/showcase/towns.json
//   --shots    opens each in the game at --game and saves what the camera sees to .context/showcase/<id>.png
//   --post     posts each through the game's own "Post my town" (so the picture is the game's), as its author
//              (a player of their own, kept in --authors), to whatever forum server the game at --game talks to
//   --unpost   takes those posts down again; --cheer adds an audience's likes and comments from a plan file
// Owner: Forum.

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { loadModule, parseArgs, ROOT } from './lib/vite.mjs';

const { flags, positional } = parseArgs(process.argv.slice(2));
const OUT = path.join(ROOT, '.context', 'showcase');
fs.mkdirSync(OUT, { recursive: true });
const game = String(flags.game ?? 'http://localhost:5314').replace(/\/+$/, '');
const settle = Number(flags.settle ?? 9000);

const { mod, close } = await loadModule('/server/showcase.ts');
let towns;
try {
  towns = mod.showcase(positional);
} finally {
  await close();
}
for (const t of towns) console.log(`${t.id.padEnd(14)} ${(t.author ?? '').padEnd(12)} ${t.title.padEnd(10)} ${String(t.blocks).padStart(5)} blocks  code ${t.code.length} chars`);
if (positional.length === 0) fs.writeFileSync(path.join(OUT, 'towns.json'), JSON.stringify(towns, null, 1));

const ARGS = ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal'];
const address = (t) => `${game}/?season=${t.season ?? 'summer'}&weather=${t.weather ?? 'clear'}&settle=1&dots=off#t=${t.code}`;

async function ready(page, t) {
  await page.waitForFunction(() => globalThis.__lc?.view && globalThis.__lc.world().blocks, null, { timeout: 120_000 });
  if (t.time) await page.evaluate((time) => globalThis.__lc.signals.hold(time), t.time);
  await page.evaluate((camera) => globalThis.__lc.view.setCamera(camera), t.camera);
  await page.waitForTimeout(settle);
  await page.evaluate((camera) => globalThis.__lc.view.setCamera(camera), t.camera);
  await page.waitForTimeout(400);
}

if (flags.shots) {
  const browser = await chromium.launch({ headless: true, args: ARGS });
  const jobs = Number(flags.jobs ?? 4);
  const queue = [...towns];
  const work = async () => {
    for (let t = queue.shift(); t; t = queue.shift()) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
      await ctx.addInitScript(() => globalThis.localStorage.setItem('lc:welcomed', '1'));
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      try {
        await page.goto(address(t), { waitUntil: 'load' });
        await ready(page, t);
        const stats = await page.evaluate(() => ({ blocks: globalThis.__lc.world().blocks.size, quality: globalThis.__lc.quality?.() ?? null }));
        await page.screenshot({ path: path.join(OUT, `${t.id}${flags.tag ? `-${flags.tag}` : ''}.png`) });
        console.log(`shot ${t.id}: ${stats.blocks} blocks on screen${errors.length ? `, ERRORS: ${errors.join(' | ')}` : ''}`);
      } catch (err) {
        console.error(`shot ${t.id} failed: ${err}`);
      }
      await ctx.close();
    }
  };
  await Promise.all(Array.from({ length: jobs }, work));
  await browser.close();
}

if (flags.perf) {
  // One town at a time, so the numbers are each town's own: time to open, then five seconds of frames.
  const browser = await chromium.launch({ headless: true, args: ARGS });
  const phone = flags.perf === 'phone';
  for (const t of towns) {
    const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => globalThis.localStorage.setItem('lc:welcomed', '1'));
    const page = await ctx.newPage();
    if (phone) {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    }
    const t0 = Date.now();
    await page.goto(address(t), { waitUntil: 'load' });
    await page.waitForFunction(() => globalThis.__lc?.view && globalThis.__lc.world().blocks, null, { timeout: 180_000 });
    const opened = Date.now() - t0;
    await page.waitForTimeout(12_000);
    const r = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const gaps = [];
          let last = globalThis.performance.now();
          const end = last + 5000;
          const tick = (now) => {
            gaps.push(now - last);
            last = now;
            if (now < end) globalThis.requestAnimationFrame(tick);
            else {
              gaps.sort((a, b) => a - b);
              resolve({ frames: gaps.length, median: gaps[gaps.length >> 1], p95: gaps[Math.floor(gaps.length * 0.95)], worst: gaps[gaps.length - 1], quality: globalThis.__lc.quality?.() ?? null });
            }
          };
          globalThis.requestAnimationFrame(tick);
        }),
    );
    console.log(`perf ${t.id.padEnd(10)} opened ${String(opened).padStart(6)} ms  median ${r.median.toFixed(1)}  p95 ${r.p95.toFixed(1)}  worst ${r.worst.toFixed(0)} ms  quality ${JSON.stringify(r.quality?.level ?? r.quality)}`);
    await ctx.close();
  }
  await browser.close();
}

// Who posts: each town has an author (server/showcase.ts FEED), and each author is a player of their own on
// the forum. Their identities (the game's lc:forum value: id, secret, name) are kept in one file per server,
// --authors <file>, a map from name to identity. The secret is what deletes that player's posts.
const where = new URL(game).port || 'live';
const authorsFile = flags.authors ? String(flags.authors) : path.join(OUT, `authors-${where}.json`);
const readAuthors = () => (fs.existsSync(authorsFile) ? JSON.parse(fs.readFileSync(authorsFile, 'utf8')) : {});
const writeAuthors = (all) => fs.writeFileSync(authorsFile, JSON.stringify(all, null, 1), { mode: 0o600 });
const postedFile = path.join(OUT, `posted-${where}.json`);
const readPosted = () => (fs.existsSync(postedFile) ? JSON.parse(fs.readFileSync(postedFile, 'utf8')) : {});

if (flags.unpost) {
  // Takes down every post this tool made on the server behind --game (--forum is that server's address), each
  // as the player who made it. For re-posting a set with new pictures, titles or authors. Posts made before
  // authors were kept are the one player's in --identity.
  const posted = readPosted();
  const authors = readAuthors();
  const old = flags.identity ? JSON.parse(fs.readFileSync(String(flags.identity), 'utf8')) : null;
  const forum = String(flags.forum).replace(/\/+$/, '');
  for (const [town, entry] of Object.entries(posted)) {
    if (positional.length > 0 && !positional.includes(town)) continue;
    const id = typeof entry === 'string' ? entry : entry.id;
    const who = typeof entry === 'string' ? old : authors[entry.author];
    if (!who) {
      console.log(`unpost ${town}: nobody to delete it as`);
      continue;
    }
    const r = await globalThis.fetch(`${forum}/v1/posts/${id}`, { method: 'DELETE', headers: { authorization: `Bearer ${who.secret}` } });
    console.log(`unpost ${town}: ${id} ${r.status}`);
    if (r.ok || r.status === 404) delete posted[town];
  }
  fs.writeFileSync(postedFile, JSON.stringify(posted, null, 1));
}

if (flags.post) {
  const posted = readPosted();
  // Each town opens in a browser of its own, as a first visit, so the town in the address is the player's
  // own town; its author's identity is put in that browser's storage first (none yet: the first post makes it).
  const browser = await chromium.launch({ headless: true, args: ARGS });
  for (const t of towns) {
    if (posted[t.id]) {
      console.log(`post ${t.id}: already posted as ${posted[t.id].id ?? posted[t.id]}`);
      continue;
    }
    const author = t.author ?? String(flags.name ?? 'Little City');
    const who = readAuthors()[author];
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    await ctx.addInitScript((identity) => {
      globalThis.localStorage.setItem('lc:welcomed', '1');
      if (identity && !globalThis.localStorage.getItem('lc:forum')) globalThis.localStorage.setItem('lc:forum', identity);
    }, who ? JSON.stringify(who) : null);
    const page = await ctx.newPage();
    try {
      await page.goto(address(t), { waitUntil: 'load' });
      await ready(page, t);
      await page.click('[data-ui="forum"]');
      await page.waitForSelector('[data-ui="forum-sheet"]:not([hidden])');
      await page.click('[data-forum="post-mine"]', { timeout: 10_000 });
      await page.waitForSelector('[data-forum="publish"]');
      await page.fill('[data-forum="pub-name"]', author);
      await page.fill('[data-forum="pub-caption"]', t.title);
      await page.click('[data-forum="pub-post"]');
      await page.waitForSelector('[data-forum="publish"]', { state: 'detached', timeout: 30_000 });
      await page.waitForSelector('[data-forum="grid"] [data-post]');
      const id = await page.locator('[data-forum="grid"] [data-post]').first().getAttribute('data-post');
      posted[t.id] = { id, author };
      fs.writeFileSync(postedFile, JSON.stringify(posted, null, 1));
      const now = await page.evaluate(() => globalThis.localStorage.getItem('lc:forum'));
      if (now && now !== 'null') writeAuthors({ ...readAuthors(), [author]: JSON.parse(now) });
      console.log(`post ${t.id}: ${id} by ${author}`);
    } catch (err) {
      console.error(`post ${t.id} failed: ${String(err).split('\n')[0]}`);
      await page.screenshot({ path: path.join(OUT, `post-${t.id}-failed.png`) }).catch(() => {});
    }
    await ctx.close();
  }
  await browser.close();
}

if (flags.cheer) {
  // Likes and comments from an audience, from a file { "<town id>": { likes: n, comments: [{ name, text }] } }
  // (--forum is the server's address). The audience are players of their own, made here through the server's
  // public API and kept with the authors; a town's own author never likes or comments on it. Run once per set:
  // a second run adds the comments again (a like is one per player and cannot double).
  const plan = JSON.parse(fs.readFileSync(String(flags.cheer), 'utf8'));
  const forum = String(flags.forum).replace(/\/+$/, '');
  const posted = readPosted();
  const call = async (method, route, secret, body) => {
    const r = await globalThis.fetch(forum + route, {
      method,
      headers: { ...(secret ? { authorization: `Bearer ${secret}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`${method} ${route}: ${r.status} ${JSON.stringify(json)}`);
    return json;
  };
  const player = async (name) => {
    const all = readAuthors();
    if (all[name]) return all[name];
    const made = await call('POST', '/v1/players');
    if (!name.startsWith('~')) await call('PUT', '/v1/me', made.secret, { name });
    const who = { id: made.id, secret: made.secret, name };
    writeAuthors({ ...readAuthors(), [name]: who });
    return who;
  };
  const most = Math.max(...Object.values(plan).map((p) => p.likes ?? 0));
  // The crowd that only likes: nameless players, "~1" to "~n".
  const crowd = [];
  for (let i = 1; i <= most; i++) crowd.push(await player(`~${i}`));
  for (const [town, p] of Object.entries(plan)) {
    const entry = posted[town];
    if (!entry) {
      console.log(`cheer ${town}: not posted`);
      continue;
    }
    // A different part of the crowd for each town, so no one player has liked everything.
    const from = [...town].reduce((n, c) => n + c.charCodeAt(0), 0) % crowd.length;
    for (let i = 0; i < (p.likes ?? 0); i++) await call('PUT', `/v1/posts/${entry.id}/like`, crowd[(from + i) % crowd.length].secret);
    for (const c of p.comments ?? []) {
      if (c.name === entry.author) continue;
      await call('POST', `/v1/posts/${entry.id}/comments`, (await player(c.name)).secret, { text: c.text });
    }
    console.log(`cheer ${town}: ${p.likes ?? 0} likes, ${(p.comments ?? []).length} comments`);
  }
}
process.stdout.write('', () => process.exit(0));
