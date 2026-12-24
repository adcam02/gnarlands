// The game is one big pack to Godot, but it lies on the server in small packed pieces. This file is that pack: it hands out what is here, brings
// what the game says it will want soon (want(): people ahead, cards in the deck), and gets a piece at once when the game asks for one that hasn't
// come yet. Nothing is ever just missing. site.py cuts the pieces and writes the list; sw.js hands them out unpacked when nobody can wait.
class Pieces {
  constructor(list) {
    Object.assign(this, list); // size, piece, steps [bytes], names {who: [pieces]}, lands {id: [pieces]}, pieces [names], engine
    this.here = new Map(); this.coming = new Map(); this.trace = []; this.late = 0; this.first = []; this.busy = 0;
    this.fixed = new Set(list.stay || []); // scripts and lists: never thrown out
    this.phone = matchMedia('(pointer: coarse)').matches;
    this.room = (this.phone ? 112 : 700) << 20; // how much stays in memory unpacked; the browser keeps the rest on disk
  }
  upTo(n) { return [...Array(Math.ceil(this.steps[n] / this.piece)).keys()]; }
  bytes(n) { return this.upTo(n).reduce((a, i) => a + this.long(i), 0); }
  url(i) { return 'p/' + this.pieces[i] + '.bin'; }
  long(i) { return Math.min(this.piece, this.size - i * this.piece); }
  keep(i, bytes) { this.here.delete(i); this.here.set(i, bytes); if (this.here.size * this.piece > this.room) for (const k of this.here.keys()) if (!this.fixed.has(k)) { this.here.delete(k); if (this.here.size * this.piece <= this.room) break; } return bytes; }
  async store() { try { return this.box ??= await caches.open('gnarlands'); } catch { return null; } } // no box in a private window: then the browser's own memory has to do
  // One piece, from this device if it is there. told(bytes) hears how it is going. hold = false: only onto the disk.
  bring(i, told, hold = true) {
    if (this.here.has(i)) { if (hold) this.keep(i, this.here.get(i)); return Promise.resolve(told && told(this.long(i))); }
    const was = this.coming.get(i); if (was && (was.hold || !hold)) return was.then(() => told && told(this.long(i)));
    const p = (async () => {
      if (was) await was.catch(() => {});
      const box = await this.store(), url = this.url(i); let r = box && await box.match(url);
      if (r && !hold) return;
      for (let go = 0; ; go++) try {
        const mine = !r; if (mine) { r = await fetch(url); if (r.status === 404) await this.gone(); if (!r.ok) throw new Error(url + ': ' + r.status); }
        const packed = await r.arrayBuffer(), bytes = hold || mine ? new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : null;
        if (bytes && bytes.length !== this.long(i)) { if (box) box.delete(url); throw new Error(url + ': cut short'); }
        if (mine && box) box.put(url, new Response(packed)).catch(() => {}); // a full disk is no reason to stop
        if (hold) this.keep(i, bytes);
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
    let all = true; const list = [];
    for (const w of words.split(' ')) for (const i of this.names[w] || []) { const b = this.here.get(i); if (b) this.keep(i, b); else { all = false; list.push(i); } }
    if (list.length) { this.first = [...new Set([...list, ...this.first])]; this.go(); }
    return all;
  }
  go() { while (this.busy < 4 && this.first.length) { const i = this.first.shift(); if (this.here.has(i)) continue; this.busy++; this.bring(i).catch(() => {}).finally(() => { this.busy--; this.go(); }); } }
  // While you play, one at a time and only onto the disk: first what everybody comes to, then the lands, the nearest first. Not on a line one pays for.
  async rest() {
    const calm = () => new Promise(ok => window.requestIdleCallback ? requestIdleCallback(ok, { timeout: 2000 }) : setTimeout(ok, 200)), sleep = ms => new Promise(ok => setTimeout(ok, ms));
    const net = navigator.connection || {}, done = new Set(), dear = net.saveData || net.type === 'cellular';
    const next = () => { const own = this.upTo(this.steps.length - 1).find(i => !done.has(i)); if (own !== undefined) return own;
      if (dear) return; for (const l of [this.land, ...(this.around || []), ...Object.keys(this.lands)]) { const i = (this.lands[l] || []).find(i => !done.has(i)); if (i !== undefined) return i; }
      if (!this.phone) for (let i = 0; i < this.pieces.length; i++) if (!done.has(i)) return i; };
    for (let i; (i = next()) !== undefined;) {
      while (document.hidden || this.busy) await sleep(400);
      if (this.phone) { await sleep(150); await calm(); }
      try { await this.bring(i, null, !this.phone); done.add(i); } catch { if (this.old) return; await sleep(5000); }
    }
    this.full = true;
    const box = await this.store(), mine = new Set(this.pieces); // what an older version of the game left behind
    if (box) for (const q of await box.keys()) if (!mine.has(q.url.match(/(\w+)\.bin$/)?.[1])) box.delete(q);
  }
  // A piece that isn't on the server any more: there is a newer game. This one goes on with what it has, and says so.
  async gone() { if (this.old) return; try { const r = await fetch('pieces.json', { cache: 'no-store' }); if (r.ok && (await r.json()).version !== this.version) { this.old = true; gnarl.renew(); } } catch { } }
  now(i) { // the game stands still until it is here
    let b = this.here.get(i);
    if (b) return this.keep(i, b);
    for (let go = 0; ; go++) { const x = new XMLHttpRequest(); x.open('GET', this.url(i) + '?now', false); x.overrideMimeType('text/plain; charset=x-user-defined');
      try { x.send(); } catch { }
      const s = x.status === 200 ? x.responseText : ''; // sw.js puts an empty byte in front (or FF FE would be taken for another alphabet); without it the packed piece comes
      if (s.length === this.long(i) + 1) { b = Pieces.raw(s, 1); break; }
      if (s.charCodeAt(0) === 0x1f) { b = Pieces.unpack(Pieces.raw(s, 0), this.long(i)); break; }
      if (go === 5) { this.gone(); throw new Error('piece ' + i + ': ' + x.status); } }
    this.late++; if (window.tracing) console.log('LATE', i);
    return this.keep(i, b);
  }
  static raw(s, from) { const n = s.length - from, b = new Uint8Array(n); for (let k = 0; k < n; k++) b[k] = s.charCodeAt(k + from); return b; }
  // gzip by hand, for when nobody can wait and sw.js isn't there (private windows, the first minute)
  static unpack(z, size) {
    const out = new Uint8Array(size); let p = 10, o = 0, bits = 0, n = 0;
    if (z[3] & 8) { while (z[p++]); }
    const need = k => { while (n < k) { bits |= z[p++] << n; n += 8; } }, get = k => { if (!k) return 0; need(k); const v = bits & (1 << k) - 1; bits >>>= k; n -= k; return v; };
    const tree = lens => { const count = new Uint16Array(16), at = new Uint16Array(16), sym = new Uint16Array(lens.length); for (const l of lens) count[l]++; count[0] = 0; for (let i = 1; i < 16; i++) at[i] = at[i - 1] + count[i - 1]; lens.forEach((l, i) => { if (l) sym[at[l]++] = i; }); return [count, sym]; };
    const read = ([count, sym]) => { let code = 0, first = 0, at = 0; for (let l = 1; l < 16; l++) { if (!n) { bits = z[p++]; n = 8; } code |= bits & 1; bits >>>= 1; n--; const c = count[l]; if (code - c < first) return sym[at + code - first]; at += c; first = first + c << 1; code <<= 1; } throw new Error('unpack'); };
    const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
    const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = DB.map((_, i) => i < 4 ? 0 : (i >> 1) - 1), ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
    for (let last = 0; !last;) { last = get(1); const kind = get(2);
      if (!kind) { bits = n = 0; const len = z[p] | z[p + 1] << 8; p += 4; out.set(z.subarray(p, p + len), o); p += len; o += len; continue; }
      let L, D; if (kind === 1) { L = tree(Array.from({ length: 288 }, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)); D = tree(Array(30).fill(5)); }
      else { const nl = get(5) + 257, nd = get(5) + 1, nc = get(4) + 4, cl = Array(19).fill(0); for (let i = 0; i < nc; i++) cl[ORDER[i]] = get(3); const C = tree(cl), lens = [];
        while (lens.length < nl + nd) { const s = read(C); if (s < 16) lens.push(s); else { const v = s === 16 ? lens[lens.length - 1] : 0; for (let k = s === 16 ? 3 + get(2) : s === 17 ? 3 + get(3) : 11 + get(7); k--;) lens.push(v); } }
        L = tree(lens.slice(0, nl)); D = tree(lens.slice(nl)); }
      for (let s; (s = read(L)) !== 256;) if (s < 256) out[o++] = s; else { const len = LB[s - 257] + get(LX[s - 257]), d = read(D), far = DB[d] + get(DX[d]); for (let k = 0; k < len; k++, o++) out[o] = out[o - far]; } }
    return out;
  }
  mount(FS, name) {
    const node = FS.createFile('/', name, {}, true, false), me = this;
    Object.defineProperty(node, 'usedBytes', { get: () => me.size });
    node.contents = new Uint8Array(0);
    node.stream_ops = { ...node.stream_ops, mmap: undefined, read(stream, into, at, n, from) {
      n = Math.max(0, Math.min(n, me.size - from)); let done = 0;
      if (window.tracing && n) { const t = me.trace, l = t[t.length - 1]; if (l && l[0] + l[1] === from) l[1] += n; else t.push([from, n]); }
      while (done < n) { const i = Math.floor((from + done) / me.piece), o = from + done - i * me.piece, k = Math.min(n - done, me.piece - o); into.set(me.now(i).subarray(o, o + k), at + done); done += k; }
      return n; } };
  }
}
