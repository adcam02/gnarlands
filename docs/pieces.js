// The game is one big pack to Godot, but it lies on the server in small packed pieces. This file is that pack: it hands out what is here, brings
// what the game says it will want soon (want(): people ahead, cards in the deck), and gets a piece at once when the game asks for one that hasn't
// come yet. Nothing is ever just missing. site.py cuts the pieces and writes the list.

// The page's own files (origin private file system): one for each piece, unpacked, with an empty byte in front (FF FE at the start would be taken for
// another alphabet). A file has an address that can be asked for while the page stands still, which nothing else on the device has.
class Disk {
  static async open() {
    try {
      const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('pieces', { create: true }), d = new Disk(); d.dir = dir; d.at = new Map(); d.jobs = new Map(); d.writing = new Map(); d.n = 0; d.lost = 0;
      d.worker = new Worker(URL.createObjectURL(new Blob([`let dir; const held = new Set(); onmessage = async ({ data: [id, name, bytes] }) => { let h, f; try {
        dir ??= await (await navigator.storage.getDirectory()).getDirectoryHandle('pieces', { create: true });
        f = await dir.getFileHandle(name, { create: true }); held.add(f); h = await f.createSyncAccessHandle(); await h.truncate(0); let n = h.write(new Uint8Array(1), { at: 0 }); n += h.write(bytes, { at: 1 }); await h.flush(); await h.close(); h = null;
        if (n !== bytes.length + 1) throw 'full'; postMessage([id, true]); } catch (e) { try { if (h) { await h.close(); await dir.removeEntry(name); } } catch { } postMessage([id, e && e.name === 'NoModificationAllowedError' ? null : false, String(e)]); } held.delete(f); }`])));
      d.worker.onmessage = ({ data: [id, ok, why] }) => { if (ok === false && !d.told) { d.told = true; console.warn('disk', why); } d.jobs.get(id)(ok); d.jobs.delete(id); };
      const try1 = new Uint8Array([255, 254, 7]); if (!await d.put('try', try1, true)) return null; // does it write, and can it be asked for while standing still?
      const s = Pieces.ask(d.at.get('try')); if (s.length !== 4 || (s.charCodeAt(1) & 255) !== 255 || s.charCodeAt(3) !== 7) return null;
      for await (const [name, h] of dir.entries()) if (!d.at.has(name)) d.at.set(name, h); // what is here from last time; its address when it is quiet
      (async () => { for (const [name, h] of [...d.at]) if (typeof h !== 'string') await d.know(name, h); })();
      return d;
    } catch { return null; }
  }
  async know(name, h) { try { const f = await h.getFile(); if (f.size > 1) this.at.set(name, URL.createObjectURL(f)); else this.at.delete(name); } catch { this.at.delete(name); } }
  has(name) { return this.at.has(name); }
  where(name) { const a = this.at.get(name); return typeof a === 'string' ? a : null; }
  async get(name, long) { try { const b = await (await (await this.dir.getFileHandle(name)).getFile()).arrayBuffer(); if (b.byteLength === long + 1) return new Uint8Array(b, 1); } catch { } this.at.delete(name); return null; }
  // One writer at a time for each piece: one that is on its way may be asked for at once as well (now()), and a file open twice is an error. The second waits,
  // and writes only if the first could not (names say what is inside, so both have the same). The worker holds on to each file (held): Chrome threw away 3 of
  // 100 while they were being opened, and never answered. Nobody waits longer than half a minute for a writer in any case; should it come later, the file is known then.
  async put(name, bytes, again) { for (let w; (w = this.writing.get(name));) if (await w) return true; if (this.at.has(name) && !again) return true;
    const w = this.write(name, bytes).catch(() => false).finally(() => this.writing.delete(name)); this.writing.set(name, w); return w; }
  async patience() { for (let k = 0; k < 60; k++) await new Promise(ok => setTimeout(ok, 500)); } // in steps: while the page stands still no answer can come in either
  async write(name, bytes) {
    for (let go = 0; ; go++) { const id = ++this.n, said = new Promise(ok => { this.jobs.set(id, ok); this.worker.postMessage([id, name, bytes]); }), know = async () => { await this.know(name, await this.dir.getFileHandle(name)); return this.at.has(name); };
      const ok = await Promise.race([said, this.patience()]);
      if (ok) return know(); if (ok === undefined) { this.lost++; said.then(ok => ok && know()).catch(() => {}); return false; }
      if (ok === false || go === 5) return false; await new Promise(ok => setTimeout(ok, 200)); } } // null: open in another window
  async only(names) { for (const [name, a] of [...this.at]) if (!names.has(name) && name !== 'try') { this.at.delete(name); if (typeof a === 'string') URL.revokeObjectURL(a); try { await this.dir.removeEntry(name); } catch { } } }
}

class Pieces {
  constructor(list) {
    Object.assign(this, list); // size, piece, steps [bytes], names {who: [pieces]}, lands {id: [pieces]}, pieces [names], engine
    this.here = new Map(); this.coming = new Map(); this.trace = []; this.late = 0; this.near = 0; this.first = []; this.busy = 0; this.going = new Set(); this.rests = new Map(); this.mute = new Set(); // (mute: asked for, and nothing at all has come for 10 s)
    // who holds one of the four places, and who is left alone for a moment because it could not be had
    this.disk = Disk.open(); // a promise: where the pieces lie unpacked on this device; null where the browser has no such thing
    this.disk.then(d => { this.shelf = d; });
    this.fixed = new Set(list.stay || []); // scripts and lists: never thrown out
    this.phone = matchMedia('(pointer: coarse)').matches;
    this.used = new Map(); // piece -> how much of it the game has read
    this.home = new Set(); // the pieces of the screen we are on ("@match")
    this.asked = new Map(); // piece -> when somebody last asked for it: whoever waits for several must not see one push out the other
    if (this.phone) setInterval(() => this.sweep(), 1000);
    this.room = (this.phone ? 112 : 700) << 20; // how much stays in memory unpacked; the browser keeps the rest on disk
  }
  upTo(n) { return [...Array(Math.ceil(this.steps[n] / this.piece)).keys()]; }
  bytes(n) { return this.upTo(n).reduce((a, i) => a + this.long(i), 0); }
  url(i) { return 'p/' + this.pieces[i] + '.bin'; }
  long(i) { return Math.min(this.piece, this.size - i * this.piece); }
  // Too much? First goes what the game has read, then what belongs to the title and the town while we are elsewhere, then what isn't of this place, then the oldest. What was asked for just now and hasn't been read stays through all but the last.
  keep(i, bytes) {
    if (!this.here.has(i) && this.eaten(i)) this.used.delete(i); // back again: it will be read again
    this.here.delete(i); this.here.set(i, bytes); const home = this.home, end = this.steps[this.steps.length - 1] / this.piece, now = performance.now(), due = k => now - this.asked.get(k) < 3000;
    const eaten = k => this.eaten(k), any = () => true;
    for (const goes of [eaten, k => home.size && k < end && !home.has(k), k => !home.has(k), any]) for (const k of this.here.keys()) { if (this.here.size * this.piece <= this.room) return bytes; if (k !== i && !this.fixed.has(k) && goes(k) && (goes === eaten || goes === any || !due(k))) this.here.delete(k); }
    return bytes;
  }
  // What the game has read of piece i. When that was all of it, a phone lets it go after two seconds (sweep): the game keeps what it made of it.
  read(i, o, k) { let u = this.used.get(i); if (!u) this.used.set(i, u = { got: new Uint8Array(this.long(i) + 4095 >> 12), n: 0, at: 0 }); // by 4 KB: the head of a file is often read twice
    const last = this.long(i) - 1; u.at = performance.now(); for (let b = o >> 12; b < u.got.length; b++) { const end = Math.min((b << 12) + 4095, last); if (end >= o + k) break; if (!u.got[b]) { u.got[b] = 1; u.n++; } } }
  eaten(i) { const u = this.used.get(i); return !!u && u.n === u.got.length; }
  sweep() { const now = performance.now(); for (const i of [...this.here.keys()]) if (!this.fixed.has(i) && this.eaten(i) && now - this.used.get(i).at > 2000) this.here.delete(i); }
  settle() { if (this.phone) { this.room = 88 << 20; } } // after loading
  async store() { try { return this.box ??= await caches.open('gnarlands'); } catch { return null; } } // no box in a private window: then the browser's own memory has to do
  // One piece, from this device if it is there. told(bytes) hears how it is going. hold = false: only onto the disk.
  bring(i, told, hold = true) {
    if (this.here.has(i)) { if (hold) this.keep(i, this.here.get(i)); return Promise.resolve(told && told(this.long(i))); }
    const was = this.coming.get(i); if (was && (was.hold || !hold)) return was.then(() => told && told(this.long(i)));
    const p = (async () => {
      if (was) await was.catch(() => {});
      const name = this.pieces[i], disk = await this.disk; let bytes = null;
      if (disk && disk.has(name)) { if (!hold) return; bytes = await disk.get(name, this.long(i)); if (bytes) return this.keep(i, bytes); }
      const box = await this.store(), url = this.url(i); let r = box && await box.match(url);
      if (r && !hold && !disk) return;
      for (let go = 0; ; go++) try {
        const mine = !r; let packed; if (mine) { [r, packed] = await this.fetch(url, i); if (r.status === 404) await this.gone(); if (!r.ok) throw new Error(url + ': ' + r.status); }
        else packed = await r.arrayBuffer(); bytes = new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
        if (bytes.length !== this.long(i)) { if (box) box.delete(url); throw new Error(url + ': cut short'); }
        this.mute.delete(i); if (hold) this.keep(i, bytes);
        const kept = (disk ? disk.put(name, bytes) : Promise.resolve(false)).then(ok => { if (ok && box && !mine) box.delete(url); // an older version of the game kept them packed
          else if (!ok && mine && box) return box.put(url, new Response(packed)); }).catch(() => {}); // a full disk is no reason to stop
        if (!hold) await kept;
        break;
      } catch (e) { r = null; if (go === 3 || this.old) throw e; await new Promise(ok => setTimeout(ok, 700 * 3 ** go)); }
    })().finally(() => { if (this.coming.get(i) === p) this.coming.delete(i); });
    p.hold = hold; p.catch(() => {}); this.coming.set(i, p);
    return p.then(() => told && told(this.long(i)));
  }
  async step(n, told) { // everything up to the end of step n
    const todo = this.upTo(n); let now = 0;
    await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) await this.bring(todo.shift(), b => told && told(now += b)); }));
  }
  // The game will want these soon ("who who ...": people, cards, s/sounds, m/music, step names; words the list doesn't know are here already).
  // True when all of it is here. Costs nothing to ask again and again; asking keeps them from being thrown out.
  want(words) {
    let all = true; const list = [], now = performance.now();
    for (const w of words.split(' ')) { const screen = w[0] === '@'; if (screen && this.names[w]) this.home = new Set(this.names[w]);
      for (const i of this.names[w] || []) { this.asked.set(i, now); if (!this.phone && w.startsWith('door/')) this.fixed.add(i); // a computer keeps what lies behind the doors: they open at once, however long ago it was
        const b = this.here.get(i); if (b) this.keep(i, b);
        else if (this.phone && this.eaten(i) && (screen || now - this.used.get(i).at < 30000)) continue; // read already: the game has made something of it, and holds that
        else { all = false; if (!(this.rests.get(i) > now)) list.push(i); } } }
    if (list.length) { this.first = [...new Set([...list, ...this.first])]; this.go(); }
    return all;
  }
  go() { while (this.busy < 4 && this.first.length) { const i = this.first.shift(); if (this.here.has(i) || this.going.has(i)) continue; this.busy++; this.going.add(i);
    this.bring(i).then(() => this.rests.delete(i), () => this.rests.set(i, performance.now() + 8000)).finally(() => { this.busy--; this.going.delete(i); this.go(); }); } }
  // While you play, one at a time and only onto the disk: first what everybody comes to, then the lands, the nearest first. Not on a line one pays for.
  async rest() {
    const calm = () => new Promise(ok => window.requestIdleCallback ? requestIdleCallback(ok, { timeout: 2000 }) : setTimeout(ok, 200)), sleep = ms => new Promise(ok => setTimeout(ok, ms));
    const net = navigator.connection || {}, done = new Set(), bad = new Set(), dear = net.saveData || net.type === 'cellular';
    const next = () => { const own = this.upTo(this.steps.length - 1).find(i => !done.has(i)); if (own !== undefined) return own;
      if (dear) return; for (const l of [this.land, ...(this.around || []), ...Object.keys(this.lands)]) { const i = (this.lands[l] || []).find(i => !done.has(i)); if (i !== undefined) return i; }
      if (!this.phone) for (let i = 0; i < this.pieces.length; i++) if (!done.has(i)) return i; };
    for (let i; (i = next()) !== undefined;) {
      while (document.hidden || this.busy) await sleep(400);
      if (this.phone) { await sleep(150); await calm(); }
      try { await this.bring(i, null, !this.phone); done.add(i); } catch { if (this.old) return; if (bad.has(i)) done.add(i); else bad.add(i); await sleep(5000); } // twice in vain: on to the next. Whoever wants it asks for it
    }
    this.full = true;
    const box = await this.store(), mine = new Set(this.pieces), disk = await this.disk; // what an older version of the game left behind
    if (disk) disk.only(mine);
    if (box) for (const q of await box.keys()) if (!mine.has(q.url.match(/(\w+)\.bin$/)?.[1])) box.delete(q);
  }
  // A piece that isn't on the server any more: there is a newer game. This one goes on with what it has, and says so.
  async gone() { if (this.old) return; try { const r = await fetch('pieces.json', { cache: 'no-store' }); if (r.ok && (await r.json()).version !== this.version) { this.old = true; gnarl.renew(); } } catch { } }
  now(i, o) { // the game stands still until it is here. null: it can't be had
    let b = this.here.get(i), near = false; const vain = this.rests.get(i) > performance.now(); // asked for in vain a moment ago: once more, not six times
    if (b) return this.keep(i, b);
    const lies = this.shelf && this.shelf.where(this.pieces[i]); if (lies) { const s = Pieces.ask(lies); if (s.length === this.long(i) + 1) { b = Pieces.raw(s, 1); near = true; this.near++; if (window.gnarlFps) gnarlFps.near++; } else this.shelf.at.delete(this.pieces[i]); } // from this device: some 20 ms
    // A browser asks nobody else (not sw.js, not the box) when a page stands still for something: over the line, or out of the browser's own memory.
    const mute = this.mute.has(i); // a question that stops the page has no end of its own: it would stand still for good
    for (let go = 0; !b; go++) { const s = mute ? '' : Pieces.ask(this.url(i));
      if (s.charCodeAt(0) === 0x1f) { b = Pieces.unpack(Pieces.raw(s, 0), this.long(i)); if (this.shelf) this.shelf.put(this.pieces[i], b); break; }
      if (go === 5 || vain || mute) { this.gone(); this.rests.set(i, performance.now() + 8000); console.warn('piece', i, 'cannot be had', window.gnarlFile ? gnarlFile(i * this.piece + o) : ''); return null; } }
    if (!near) { this.late++; if (window.gnarlFps) gnarlFps.late++; } if (window.tracing) console.log(near ? 'NEAR' : 'LATE', i, window.gnarlFile ? gnarlFile(i * this.piece + o) : '');
    return this.keep(i, b);
  }
  // Over the line, and not for ever: when nothing at all has come for 20 s the question is dropped, and bring() asks again. Counted in steps of a second:
  // while the page stands still or lies in the background nothing can come in either, and then only one step goes by.
  async fetch(url, i) {
    const stop = new AbortController(), got = []; let still = 0; const clock = setInterval(() => { if (++still === 10) this.mute.add(i); if (still === 20) stop.abort(); }, 1000);
    try { const r = await fetch(url, { signal: stop.signal, headers: { 'x-piece': '1' } }); still = 0; this.mute.delete(i); if (!r.ok) return [r];
      for (const from = r.body.getReader(); ;) { const { done, value } = await from.read(); if (done) return [r, await new Blob(got).arrayBuffer()]; got.push(value); still = 0; this.mute.delete(i); }
    } finally { clearInterval(clock); } }
  static ask(url) { const x = new XMLHttpRequest(); try { x.open('GET', url, false); x.overrideMimeType('text/plain; charset=x-user-defined'); x.send(); return x.status === 200 ? x.responseText : ''; } catch { return ''; } }
  static raw(s, from) { const n = s.length - from, b = new Uint8Array(n); for (let k = 0; k < n; k++) b[k] = s.charCodeAt(k + from); return b; }
  // gzip by hand, for when nobody can wait: a browser asks nobody (not sw.js either) when a page stands still for something. Tables, 10 and 9 bits at once.
  static unpack(z, size) {
    const out = new Uint8Array(size); let p = 10, o = 0, bits = 0, n = 0;
    if (z[3] & 8) { while (z[p++]); }
    const get = k => { while (n < k) { bits |= z[p++] << n; n += 8; } const v = bits & (1 << k) - 1; bits >>>= k; n -= k; return v; };
    const table = (lens, w) => { // [what << 4 | length] for every w bits that can come; longer codes: a second table behind it, [where << 5 | 16 | its bits]
      const count = new Uint16Array(16), next = new Uint16Array(16); let most = 0; for (const l of lens) if (l) { count[l]++; if (l > most) most = l; }
      for (let l = 1, c = 0; l < 16; l++) { c = c + count[l - 1] << 1; next[l] = c; } if (most < w) w = Math.max(most, 1);
      const x = Math.max(0, most - w), t = [...new Array(1 << w).fill(0)];
      for (let i = 0; i < lens.length; i++) { const l = lens[i]; if (!l) continue; let c = next[l]++, r = 0; for (let k = 0; k < l; k++) { r = r << 1 | c & 1; c >>= 1; }
        if (l <= w) for (let k = r; k < 1 << w; k += 1 << l) t[k] = i << 4 | l;
        else { const low = r & (1 << w) - 1; if (!t[low]) { t[low] = -(t.length + 1); for (let k = 0; k < 1 << x; k++) t.push(0); } const from = -t[low] - 1; for (let k = r >> w; k < 1 << x; k += 1 << l - w) t[from + k] = i << 4 | l; } }
      return { t: Int32Array.from(t), w: (1 << w) - 1, s: w, x: (1 << x) - 1 }; };
    const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
    const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = DB.map((_, i) => i < 4 ? 0 : (i >> 1) - 1), ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
    const read = T => { while (n < 15) { bits |= z[p++] << n; n += 8; } let e = T.t[bits & T.w]; if (e < 0) e = T.t[-e - 1 + (bits >>> T.s & T.x)]; const l = e & 15; if (!l) throw new Error('unpack'); bits >>>= l; n -= l; return e >> 4; };
    for (let last = 0; !last;) { last = get(1); const kind = get(2);
      if (!kind) { p -= n >> 3; bits = n = 0; const len = z[p] | z[p + 1] << 8; p += 4; out.set(z.subarray(p, p + len), o); p += len; o += len; continue; }
      let L, D; if (kind === 1) { L = table(Array.from({ length: 288 }, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8), 10); D = table(Array(30).fill(5), 9); }
      else { const nl = get(5) + 257, nd = get(5) + 1, nc = get(4) + 4, cl = Array(19).fill(0); for (let i = 0; i < nc; i++) cl[ORDER[i]] = get(3); const C = table(cl, 7), lens = [];
        while (lens.length < nl + nd) { const s = read(C); if (s < 16) lens.push(s); else { const v = s === 16 ? lens[lens.length - 1] : 0; for (let k = s === 16 ? 3 + get(2) : s === 17 ? 3 + get(3) : 11 + get(7); k--;) lens.push(v); } }
        L = table(lens.slice(0, nl), 10); D = table(lens.slice(nl), 9); }
      for (let s; (s = read(L)) !== 256;) if (s < 256) out[o++] = s; else { const len = LB[s - 257] + get(LX[s - 257]), d = read(D), far = DB[d] + get(DX[d]); if (far >= len) out.copyWithin(o, o - far, o - far + len), o += len; else for (let k = 0; k < len; k++, o++) out[o] = out[o - far]; } }
    return out;
  }
  mount(FS, name) {
    const node = FS.createFile('/', name, {}, true, false), me = this;
    Object.defineProperty(node, 'usedBytes', { get: () => me.size });
    node.contents = new Uint8Array(0);
    node.stream_ops = { ...node.stream_ops, mmap: undefined, read(stream, into, at, n, from) {
      n = Math.max(0, Math.min(n, me.size - from)); let done = 0;
      if (window.tracing && n) { const t = me.trace, l = t[t.length - 1]; if (l && l[0] + l[1] === from) l[1] += n; else t.push([from, n]); }
      while (done < n) { const i = Math.floor((from + done) / me.piece), o = from + done - i * me.piece, k = Math.min(n - done, me.piece - o); const b = me.now(i, o); if (!b) return done; // the file ends early: Godot says so and goes on without it. An error thrown in here would be the end of the game
        into.set(b.subarray(o, o + k), at + done); me.read(i, o, k); done += k; }
      if (window.gnarlFps) gnarlFps.read(from);
      return n; } };
  }
}
