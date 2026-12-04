// Derek's admin page, /admin (Global Village design, "Derek's admin page"). Owner: Forum.
//
// Behind one password (ADMIN_PASSWORD on the server; empty turns the page off). Signing in sets a
// session cookie (HttpOnly, SameSite=Strict, Secure over HTTPS, 12 hours); every action is a form
// POST carrying the session's own token as well. The password is compared in constant time, and
// sign-in tries are limited per address. English only, plain HTML, no script; every player's text
// is escaped (html.ts).
//
// The page: totals (players, posts, comments, likes: today and ever), then three lists, each searchable
// and paged: posts (newest or most liked first; set the like and copy counts, edit the caption, set when
// it says it was posted, see and moderate its comments, comment on it as any name, delete, block the
// poster), comments (all of them or one post's or one player's; edit, delete, delete many at once,
// block), and players (rename, block or unblock, delete everything they posted).

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Refusal } from './errors';
import { esc, PAGE_HEADERS } from './html';
import { readBody } from './http';
import { Limiter } from './limits';
import { COMMENT_ID, PLAYER_ID, POST_ID, type Store } from './store';
import { cleanText } from './text';

const SESSION_MS = 12 * 60 * 60 * 1000;
const COOKIE = 'lc_admin';
const PAGE = 50;
const HOUR = 60 * 60 * 1000;
/** Text as typed in a box, made well-formed and cut to a length in characters (a Chinese character is one). */
const clipTo = (s: string, n: number): string => [...cleanText(s)].slice(0, n).join('');
/** Where to go after an action: the list the form was on (only ever a page of this admin). */
const backTo = (s: string | null): string => (s && /^\/admin(\?[^\s]*)?$/.test(s) ? s : '/admin');

interface Session {
  expires: number;
  csrf: string;
}

const sha = (s: string): Buffer => createHash('sha256').update(s, 'utf8').digest();

export class Admin {
  private sessions = new Map<string, Session>();
  private tries = new Limiter(10, 15 * 60 * 1000);

  constructor(
    private readonly store: Store,
    private readonly opts: { password: string; secureCookie: boolean; now: () => number; forget: () => void },
  ) {}

  sweep(t: number): void {
    for (const [k, s] of this.sessions) if (s.expires < t) this.sessions.delete(k);
    this.tries.sweep(t);
  }

  private passwordOk(given: string): boolean {
    return timingSafeEqual(sha(given), sha(this.opts.password)) && this.opts.password.length > 0;
  }

  private session(req: IncomingMessage): Session | null {
    const cookies = req.headers.cookie ?? '';
    const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]{43})(?:;|$)`).exec(cookies);
    if (!m) return null;
    const s = this.sessions.get(m[1]!);
    if (!s || s.expires < this.opts.now()) return null;
    return s;
  }

  async handle(req: IncomingMessage, res: ServerResponse, method: string, path: string, address: string): Promise<void> {
    if (!this.opts.password) return page(res, 404, 'Not set up', '<p>The admin page is off: ADMIN_PASSWORD is not set on the server.</p>');
    const s = this.session(req);

    if (path === '/admin/login' && method === 'POST') {
      const form = await readForm(req);
      if (!this.tries.take(address, this.opts.now())) return loginPage(res, 429, 'Too many tries. Wait a quarter of an hour.');
      if (!this.passwordOk(form.get('password') ?? '')) return loginPage(res, 403, 'That is not the password.');
      const token = randomBytes(32).toString('base64url');
      this.sessions.set(token, { expires: this.opts.now() + SESSION_MS, csrf: randomBytes(24).toString('base64url') });
      const cookie = `${COOKIE}=${token}; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=${SESSION_MS / 1000}${this.opts.secureCookie ? '; Secure' : ''}`;
      res.writeHead(303, { Location: '/admin', 'Set-Cookie': cookie, 'Cache-Control': 'no-store' });
      return void res.end();
    }

    if (!s) {
      if (method === 'GET' || method === 'HEAD') return loginPage(res, path === '/admin' ? 200 : 403, '');
      await readBody(req, 4096).catch(() => undefined);
      return loginPage(res, 403, 'Sign in first.');
    }

    let m: RegExpExecArray | null;
    if ((m = /^\/admin\/pics\/([0-9a-z]{10})\.jpg$/.exec(path)) && (method === 'GET' || method === 'HEAD')) {
      try {
        const bytes = await readFile(this.store.picPath(m[1]!));
        res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': bytes.length, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
        return void res.end(bytes);
      } catch {
        return page(res, 404, 'Not found', '<p>Not found.</p>');
      }
    }

    if (path === '/admin' && (method === 'GET' || method === 'HEAD')) return this.dashboard(res, s, new URL(req.url ?? '/admin', 'http://admin.invalid').searchParams);

    if (method === 'POST') {
      const form = await readForm(req);
      const csrf = form.get('csrf') ?? '';
      if (csrf.length !== s.csrf.length || !timingSafeEqual(Buffer.from(csrf), Buffer.from(s.csrf))) return page(res, 403, 'Refused', '<p>That form is out of date. <a href="/admin">Back</a></p>');
      const id = form.get('id') ?? '';
      let done: boolean;
      if (path === '/admin/logout') {
        for (const [k, v] of this.sessions) if (v === s) this.sessions.delete(k);
        res.writeHead(303, { Location: '/admin', 'Set-Cookie': `${COOKIE}=; Path=/admin; Max-Age=0`, 'Cache-Control': 'no-store' });
        return void res.end();
      }
      const num = (k: string): number | null => {
        const v = Number((form.get(k) ?? '').trim());
        return (form.get(k) ?? '').trim() !== '' && Number.isFinite(v) ? v : null;
      };
      const st = this.store;
      if (path === '/admin/delete-post' && POST_ID.test(id)) done = st.deletePost(id);
      else if (path === '/admin/delete-comment' && COMMENT_ID.test(id)) done = st.deleteComment(id);
      else if (path === '/admin/block' && PLAYER_ID.test(id)) done = st.setBlocked(id, true);
      else if (path === '/admin/unblock' && PLAYER_ID.test(id)) done = st.setBlocked(id, false);
      else if ((path === '/admin/set-likes' || path === '/admin/set-copies') && POST_ID.test(id) && num('n') !== null)
        done = st.setCount(id, path === '/admin/set-likes' ? 'likes' : 'copies', Math.max(0, Math.min(1_000_000, Math.round(num('n')!))));
      else if (path === '/admin/set-caption' && POST_ID.test(id)) done = st.setCaption(id, clipTo(form.get('text') ?? '', 140));
      else if (path === '/admin/set-time' && POST_ID.test(id) && num('hours') !== null)
        done = st.setPostTime(id, Math.round(this.opts.now() - Math.max(0, Math.min(24 * 365 * 10, num('hours')!)) * HOUR));
      else if (path === '/admin/set-comment' && COMMENT_ID.test(id)) {
        const text = clipTo(form.get('text') ?? '', 280).trim();
        done = text ? st.setCommentText(id, text) : st.deleteComment(id);
      } else if (path === '/admin/rename' && PLAYER_ID.test(id)) {
        const name = clipTo(form.get('name') ?? '', 20).trim();
        done = name !== '' && st.player(id) !== undefined;
        if (done) st.setName(id, name);
      } else if (path === '/admin/comment-as' && POST_ID.test(id)) {
        const name = clipTo(form.get('name') ?? '', 20).trim();
        const text = clipTo(form.get('text') ?? '', 280).trim();
        if (!name || !text || !st.post(id)) done = false;
        else {
          // The newest player of that name says it (so a name Derek uses again stays one person); else a new one.
          const who = st.adminPlayers({ q: name, limit: 200, offset: 0 }).rows.find((p) => p.name === name)?.id ?? st.addPlayer(this.opts.now()).id;
          st.setName(who, name);
          st.addComment(id, who, text, this.opts.now());
          done = true;
        }
      } else if (path === '/admin/delete-comments') {
        done = false;
        for (const c of form.getAll('ids')) if (COMMENT_ID.test(c) && st.deleteComment(c)) done = true;
      } else if (path === '/admin/delete-everything' && PLAYER_ID.test(id)) {
        const n = st.deleteEverythingBy(id);
        done = n.posts + n.comments > 0;
      } else return page(res, 404, 'Not found', '<p>No such action. <a href="/admin">Back</a></p>');
      if (done) this.opts.forget();
      res.writeHead(303, { Location: backTo(form.get('back')), 'Cache-Control': 'no-store' });
      return void res.end();
    }

    return page(res, 404, 'Not found', '<p>Not found. <a href="/admin">Back</a></p>');
  }

  private dashboard(res: ServerResponse, s: Session, query: URLSearchParams): void {
    const t = this.opts.now();
    const midnight = t - (t % (24 * HOUR));
    const totals = this.store.totals(midnight);
    const view = query.get('view') === 'comments' ? 'comments' : query.get('view') === 'players' ? 'players' : 'posts';
    const q = (query.get('q') ?? '').trim().slice(0, 100);
    const pageNo = Math.max(1, Math.min(10_000, Math.floor(Number(query.get('page')) || 1)));
    const here = (over: Record<string, string | number | null>): string => {
      const p = new URLSearchParams(query);
      for (const [k, v] of Object.entries(over)) {
        if (v === null || v === '') p.delete(k);
        else p.set(k, String(v));
      }
      const str = p.toString();
      return `/admin${str ? `?${str}` : ''}`;
    };
    const back = here({});
    const hidden = (id: string) => `<input type="hidden" name="csrf" value="${esc(s.csrf)}"><input type="hidden" name="id" value="${esc(id)}"><input type="hidden" name="back" value="${esc(back)}">`;
    const button = (action: string, id: string, label: string, cls = '') =>
      `<form method="post" action="/admin/${action}">${hidden(id)}<button${cls ? ` class="${cls}"` : ''}>${esc(label)}</button></form>`;
    const field = (action: string, id: string, input: string, label: string) => `<form method="post" action="/admin/${action}">${hidden(id)}${input}<button>${esc(label)}</button></form>`;
    const when = (ms: number) => `${esc(new Date(ms).toISOString().slice(0, 16).replace('T', ' '))} <small>(${esc(((t - ms) / HOUR).toFixed(1))} h ago)</small>`;
    const who = (name: string | null, id: string, blocked: number) =>
      `<a href="/admin?view=players&amp;q=${esc(id)}">${esc(name ?? '(no name)')}</a> <small>${esc(id)}</small>${blocked ? ' <b>blocked</b>' : ''}`;
    const pager = (total: number) => {
      const pages = Math.max(1, Math.ceil(total / PAGE));
      return `<p class="pager">${esc(total)} in all · page ${esc(pageNo)} of ${esc(pages)}${pageNo > 1 ? ` · <a href="${esc(here({ page: pageNo - 1 }))}">← newer</a>` : ''}${pageNo < pages ? ` · <a href="${esc(here({ page: pageNo + 1 }))}">older →</a>` : ''}</p>`;
    };
    const search = (placeholder: string, extra = '') => `<form method="get" action="/admin" class="search"><input type="hidden" name="view" value="${view}">${extra}<input type="search" name="q" value="${esc(q)}" placeholder="${esc(placeholder)}"><button>Search</button>${q ? ` <a href="${esc(here({ q: null, page: null }))}">clear</a>` : ''}</form>`;
    const tab = (v: string, label: string) => (v === view ? `<b>${esc(label)}</b>` : `<a href="/admin?view=${v}">${esc(label)}</a>`);
    const total = (label: string, k: keyof typeof totals) => `<tr><th>${label}</th><td>${esc(totals[k].today)}</td><td>${esc(totals[k].ever)}</td></tr>`;
    const offset = (pageNo - 1) * PAGE;

    let body: string;
    if (view === 'posts') {
      const sort = query.get('sort') === 'top' ? 'top' : 'new';
      const { rows, total: n } = this.store.adminPosts({ q, sort, limit: PAGE, offset });
      const list = rows.map((p) => `<tr>
<td><a href="/p/${esc(p.id)}"><img src="/admin/pics/${esc(p.id)}.jpg" alt="" width="160" height="100" loading="lazy"></a><small>${esc(p.id)}</small></td>
<td class="text">${field('set-caption', p.id, `<textarea name="text" rows="2" cols="34" maxlength="140">${esc(p.caption)}</textarea>`, 'Save caption')}
<div>${who(p.name, p.player, p.player_blocked)}</div><div>${when(p.created)}</div>${field('set-time', p.id, `<input type="number" name="hours" step="0.1" min="0" value="${esc(((t - p.created) / HOUR).toFixed(1))}" class="n">`, 'h ago: set')}</td>
<td>${field('set-likes', p.id, `♥ <input type="number" name="n" min="0" value="${esc(p.likes)}" class="n">`, 'Set likes')}<br>
${field('set-copies', p.id, `⧉ <input type="number" name="n" min="0" value="${esc(p.copies)}" class="n">`, 'Set copies')}<br>
<a href="/admin?view=comments&amp;post=${esc(p.id)}">${esc(p.comments)} comments →</a></td>
<td><form method="post" action="/admin/comment-as">${hidden(p.id)}<input name="name" maxlength="20" placeholder="name" size="10"><br><textarea name="text" rows="2" cols="22" maxlength="280" placeholder="comment as that name"></textarea><br><button>Comment</button></form></td>
<td>${button('delete-post', p.id, 'Delete post', 'danger')}${p.player_blocked ? button('unblock', p.player, 'Unblock poster') : button('block', p.player, 'Block poster')}</td></tr>`);
      body = `<h2>${sort === 'new' ? 'Newest posts' : 'Most liked posts'}</h2>
<p>Order: ${sort === 'new' ? '<b>newest</b>' : `<a href="${esc(here({ sort: null, page: null }))}">newest</a>`} · ${sort === 'top' ? '<b>most liked</b>' : `<a href="${esc(here({ sort: 'top', page: null }))}">most liked</a>`}</p>
${search('caption, name, post or player id', sort === 'top' ? '<input type="hidden" name="sort" value="top">' : '')}${pager(n)}
<table>${list.join('') || '<tr><td>None.</td></tr>'}</table>${pager(n)}`;
    } else if (view === 'comments') {
      const post = POST_ID.test(query.get('post') ?? '') ? query.get('post')! : undefined;
      const player = PLAYER_ID.test(query.get('player') ?? '') ? query.get('player')! : undefined;
      const { rows, total: n } = this.store.adminComments({ post, player, q, limit: PAGE, offset });
      const target = post ? this.store.post(post) : undefined;
      const list = rows.map((c) => `<tr>
<td><input type="checkbox" name="ids" value="${esc(c.id)}" form="bulk"></td>
<td class="text">${field('set-comment', c.id, `<textarea name="text" rows="2" cols="40" maxlength="280">${esc(c.text)}</textarea>`, 'Save')}</td>
<td>${who(c.name, c.player, c.blocked)}<div>${when(c.created)}</div></td>
<td><a href="/admin?view=comments&amp;post=${esc(c.post)}">${esc(c.caption ?? c.post)}</a></td>
<td>${button('delete-comment', c.id, 'Delete', 'danger')}${c.blocked ? button('unblock', c.player, 'Unblock') : button('block', c.player, 'Block')}</td></tr>`);
      body = `<h2>${post ? `Comments on “${esc(target?.caption ?? post)}”` : player ? 'Comments by one player' : 'All comments'}</h2>
${post || player ? `<p><a href="/admin?view=comments">← all comments</a>${post ? ` · <a href="/p/${esc(post)}">the post</a>` : ''}</p>` : ''}
${post && target ? `<form method="post" action="/admin/comment-as">${hidden(post)}<input name="name" maxlength="20" placeholder="name" size="12"> <input name="text" maxlength="280" placeholder="add a comment as that name" size="50"> <button>Comment</button></form>` : ''}
${search('text or name', `${post ? `<input type="hidden" name="post" value="${esc(post)}">` : ''}${player ? `<input type="hidden" name="player" value="${esc(player)}">` : ''}`)}${pager(n)}
<form method="post" action="/admin/delete-comments" id="bulk"><input type="hidden" name="csrf" value="${esc(s.csrf)}"><input type="hidden" name="back" value="${esc(back)}"><button class="danger">Delete the ticked comments</button></form>
<table>${list.join('') || '<tr><td>None.</td></tr>'}</table>${pager(n)}`;
    } else {
      const { rows, total: n } = this.store.adminPlayers({ q, limit: PAGE, offset });
      const list = rows.map((p) => `<tr>
<td>${field('rename', p.id, `<input name="name" maxlength="20" size="14" value="${esc(p.name ?? '')}">`, 'Rename')}<small>${esc(p.id)}</small>${p.blocked ? ' <b>blocked</b>' : ''}</td>
<td>${when(p.created)}</td>
<td><a href="/admin?view=posts&amp;q=${esc(p.id)}">${esc(p.posts)} posts</a> · <a href="/admin?view=comments&amp;player=${esc(p.id)}">${esc(p.comments)} comments</a> · ${esc(p.likes)} likes given</td>
<td>${p.blocked ? button('unblock', p.id, 'Unblock') : button('block', p.id, 'Block')}${p.posts + p.comments > 0 ? button('delete-everything', p.id, 'Delete all their posts and comments', 'danger') : ''}</td></tr>`);
      body = `<h2>Players</h2>
<p>A blocked player can still read, but not post, comment or like; their posts and comments are hidden from everyone else.</p>
${search('name or player id')}${pager(n)}<table>${list.join('') || '<tr><td>Nobody.</td></tr>'}</table>${pager(n)}`;
    }

    page(res, 200, 'Global Village admin', `
<header><h1>Global Village admin</h1>${button('logout', '', 'Sign out')}</header>
<table class="totals"><tr><th></th><th>Today (UTC)</th><th>Ever</th></tr>
${total('Players', 'players')}${total('Posts', 'posts')}${total('Comments', 'comments')}${total('Likes', 'likes')}</table>
<nav>${tab('posts', 'Posts')} · ${tab('comments', 'Comments')} · ${tab('players', 'Players')}</nav>
${body}`);
  }
}

async function readForm(req: IncomingMessage): Promise<URLSearchParams> {
  try {
    return new URLSearchParams((await readBody(req, 64 * 1024)).toString('utf8'));
  } catch (e) {
    if (e instanceof Refusal) return new URLSearchParams();
    throw e;
  }
}

function loginPage(res: ServerResponse, status: number, message: string): void {
  page(res, status, 'Sign in', `<h1>Global Village admin</h1>
${message ? `<p class="msg">${esc(message)}</p>` : ''}
<form method="post" action="/admin/login"><label>Password <input type="password" name="password" autocomplete="current-password" autofocus></label> <button>Sign in</button></form>`);
}

function page(res: ServerResponse, status: number, title: string, body: string): void {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(title)}</title>
<style>
body{font:14px/1.4 system-ui,sans-serif;margin:1.5em;color:#222}
header{display:flex;gap:1em;align-items:center}
table{border-collapse:collapse;margin-bottom:1.5em}
td,th{border-bottom:1px solid #ddd;padding:4px 8px;vertical-align:top;text-align:left}
td.text{max-width:28em;white-space:pre-wrap;overflow-wrap:anywhere}
form{display:inline-block;margin:0 4px 4px 0}
small{color:#888;display:block}.msg{color:#a00}
nav{margin:1em 0;font-size:16px}input.n{width:6em}button.danger{color:#a00}.search{display:block;margin:.5em 0}.pager{color:#555}
textarea{font:inherit}
img{display:block;background:#eee}
</style></head><body>${body}</body></html>`;
  res.writeHead(status, { ...PAGE_HEADERS, 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(html) });
  res.end(html);
}
