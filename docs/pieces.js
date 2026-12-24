// The game is one big pack to Godot, but it lies on the server in small pieces. This file is that pack: it hands out what is here, fetches the
// rest quietly in a sensible order, and gets a piece at once when the game asks for one that hasn't come yet. Nothing is ever just missing.
class Pieces {
  constructor(list) {
    Object.assign(this, list); // size, piece, steps, pieces, engine
    this.here = new Map(); this.coming = new Map(); this.trace = []; this.late = 0; this.got = 0;
    this.room = (matchMedia('(pointer: coarse)').matches ? 160 : 700) << 20; // how much stays in memory; the browser keeps the rest on disk
  }
  url(i) { return 'p/' + this.pieces[i] + '.bin'; }
  keep(i, bytes) { this.here.delete(i); this.here.set(i, bytes); while (this.here.size * this.piece > this.room) this.here.delete(this.here.keys().next().value); return bytes; }
  async store() { try { return this.box ??= await caches.open('gnarlands'); } catch { return null; } } // no box in a private window: then the browser's own memory has to do
  long(i) { return Math.min(this.piece, this.size - i * this.piece); }
  // Every piece has an empty byte in front: read as text (now()), a piece that happens to begin with FF FE would be taken for another alphabet.
  // One piece, from this device if it is there. told(bytes) hears how it is going.
  bring(i, told, hold = true) {
    if (this.here.has(i)) return Promise.resolve();
    if (!this.coming.has(i)) this.coming.set(i, (async () => {
      const box = await this.store(), url = this.url(i); let r = box && await box.match(url), bytes;
      if (!r) for (let go = 0; ; go++) try {
        r = await fetch(url); if (!r.ok) throw new Error(url + ': ' + r.status);
        bytes = new Uint8Array(await r.arrayBuffer()); if (bytes.length !== this.long(i) + 1) throw new Error(url + ': cut short');
        if (box) box.put(url, new Response(bytes)).catch(() => {});
        break;
      } catch (e) { if (go === 3) throw e; await new Promise(ok => setTimeout(ok, 700 * 3 ** go)); }
      else if (hold) bytes = new Uint8Array(await r.arrayBuffer());
      if (bytes && hold) this.keep(i, bytes.subarray(1));
    })().finally(() => this.coming.delete(i)));
    return this.coming.get(i).then(() => told && told(this.long(i)));
  }
  async step(n, told) { // everything up to the end of step n
    const last = Math.ceil(this.steps[n] / this.piece), todo = [...Array(last).keys()]; let now = 0;
    await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) await this.bring(todo.shift(), b => told(now += b)); }));
  }
  async rest() { // while you play, one at a time
    for (let i = 0; i < this.pieces.length; i++) { while (document.hidden) await new Promise(ok => setTimeout(ok, 1000));
      try { await this.bring(i, null, this.room > this.size || i * this.piece < this.room / 2); } catch { await new Promise(ok => setTimeout(ok, 5000)); i--; } }
    this.full = true;
    const box = await this.store(), mine = new Set(this.pieces); // what an older version of the game left behind
    if (box) for (const q of await box.keys()) if (!mine.has(q.url.match(/(\w+)\.bin$/)?.[1])) box.delete(q);
  }
  now(i) { // the game stands still until it is here
    let b = this.here.get(i);
    if (b) return this.keep(i, b);
    for (let go = 0; ; go++) { const x = new XMLHttpRequest(); x.open('GET', this.url(i), false); x.overrideMimeType('text/plain; charset=x-user-defined');
      try { x.send(); } catch { }
      const s = x.status === 200 ? x.responseText : '';
      if (s.length === this.long(i) + 1) { b = new Uint8Array(s.length - 1); for (let k = 1; k < s.length; k++) b[k - 1] = s.charCodeAt(k); break; }
      if (go === 5) throw new Error('piece ' + i + ': ' + x.status); }
    this.late++; if (window.tracing) console.log('LATE', i);
    return this.keep(i, b);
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
