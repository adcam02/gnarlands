// Shaders. Godot asks for two or three of every kind and draws with one, and waits for each. Here a shader is only made when something is drawn
// with it; and the ones we know will be wanted (warm.json, from our own test runs) are begun while the game is still coming down the line,
// several at once, so they are ready when it asks. To Godot it looks as if every shader were done at once.
{
  const G = WebGL2RenderingContext.prototype, R = {}; // the real ones
  for (const n of Object.getOwnPropertyNames(G)) if (!['canvas'].includes(n)) { const d = Object.getOwnPropertyDescriptor(G, n); if (typeof d.value === 'function') R[n] = d.value; }
  const text = new WeakMap(), told = new WeakMap(), warm = new Map(), names = new Map(), local = location.hostname === '127.0.0.1';
  let cur = null, made = 0, ready = 0;
  window.gnarlShaders = { drawn: [], get made() { return made; }, get ready() { return ready; }, warm };
  const P = p => { let i = told.get(p); if (!i) told.set(p, i = { p, shaders: [], tf: null, real: null, wait: [], blocks: [], binds: [] }); return i; };
  const sum = s => { let a = 0x811c9dc5, b = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length; };
  const build = (gl, i) => { // starts it, without waiting
    const p = i.p; for (const [kind, t] of i.src) { const s = R.createShader.call(gl, kind); R.shaderSource.call(gl, s, t); R.compileShader.call(gl, s); R.attachShader.call(gl, p, s); R.deleteShader.call(gl, s); (i.live ??= []).push(s); }
    for (const [n, name] of i.binds) R.bindAttribLocation.call(gl, p, n, name);
    if (i.tf) R.transformFeedbackVaryings.call(gl, p, ...i.tf);
    R.linkProgram.call(gl, p);
  };
  window.gnarlWarm = (gl, list) => { // [[vertex, fragment, tf or null]]
    for (const [v, f, tf] of list) { const i = { p: R.createProgram.call(gl), src: [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]], binds: [], tf }; build(gl, i); warm.set(i.key = sum(v + f), i); i.src = null; }
    return list.map(([v, f]) => sum(v + f));
  };
  window.gnarlDrop = (gl, k) => { const i = warm.get(k); if (!i) return false; warm.delete(k); R.deleteProgram.call(gl, i.p); return true; }; // only one that nobody draws with
  window.gnarlBusy = gl => { let n = 0; for (const i of warm.values()) if (!i.done && !(i.done = R.getProgramParameter.call(gl, i.p, 0x91B1) !== false)) n++; return n; }; // COMPLETION_STATUS
  // One that was made beforehand belongs to the first who asks; two of a kind never share (one would change the other's numbers, or take it along when it
  // goes). Whoever goes leaves his behind for the next of the kind: coming home from a match, the world's shaders are all still there.
  const claim = (gl, i) => { if (!i.w) { const w = warm.get(i.key); if (w) { warm.delete(i.key); i.w = w; } else { build(gl, i); i.w = i; } } return i.w; };
  const real = (gl, i) => { // now it has to be there
    if (i.real) return i.real;
    const w = claim(gl, i); i.real = w.p; if (w === i) made++; else ready++;
    if (local) { const t = performance.now(); if (!R.getProgramParameter.call(gl, i.real, gl.LINK_STATUS)) console.error('SHADER', R.getProgramInfoLog.call(gl, i.real), ...(i.live || []).map(s => R.getShaderInfoLog.call(gl, s)));
      const ms = performance.now() - t; if (window.tracing) { gnarlShaders.drawn.push([i.src[0][1], i.src[1][1], i.tf]); if (ms > 250) console.log('WAITED' + (ms > 1000 ? ' LONG' : ''), w !== i ? 'warm' : 'cold', Math.round(ms), 'ms', '#' + (gnarlShaders.drawn.length - 1), [...new Set([...i.src[1][1].matchAll(/^\w+ m_(\w+)\(/gm)].map(x => x[1]))].slice(0, 8).join()); } }
    R.useProgram.call(gl, i.real); i.src = null;
    for (const [idx, bind] of i.blocks) { const n = R.getUniformBlockIndex.call(gl, i.real, i.u.blocks[idx]); if (n !== gl.INVALID_INDEX) R.uniformBlockBinding.call(gl, i.real, n, bind); }
    for (const [fn, loc, a] of i.wait) { const l = where(gl, loc); if (l) R[fn].call(gl, l, ...a); }
    i.wait = null; return i.real;
  };
  const where = (gl, l) => l.real === undefined ? l.real = R.getUniformLocation.call(gl, l.i.real, l.name) : l.real;
  const uniforms = i => { // what the text declares; more than is used, which does no harm
    const key = i.src.map(x => x[1].length).join() + i.key; let u = names.get(key); if (u) return u;
    u = { list: [], blocks: [] }; const have = new Set(), all = i.src.map(x => x[1]).join('\n');
    const size = s => { if (s === undefined) return 1; if (/^\d+u?$/.test(s)) return parseInt(s); const m = all.match(new RegExp('(?:#define\\s+' + s + '\\s+|const\\s+(?:highp\\s+|mediump\\s+|lowp\\s+)?u?int\\s+' + s + '\\s*=\\s*)\\(?(?:u?int\\()?(\\d+)')); return m ? parseInt(m[1]) : 64; };
    for (const m of all.matchAll(/^[ \t]*(?:layout\s*\([^)]*\)\s*)?uniform\s+(?:(?:lowp|mediump|highp)\s+)?(\w+)\s+(\w+)\s*(?:\[\s*(\w+)\s*\])?\s*;/gm)) if (!have.has(m[2])) { have.add(m[2]); const n = size(m[3]); u.list.push({ name: m[3] === undefined ? m[2] : m[2] + '[0]', size: n, type: 0x1406 }); }
    for (const m of all.matchAll(/^[ \t]*(?:layout\s*\([^)]*\)\s*)?uniform\s+(\w+)\s*(?:\/\/[^\n]*)?\s*\{/gm)) if (!u.blocks.includes(m[1])) u.blocks.push(m[1]);
    u = JSON.parse(JSON.stringify(u)); names.set(key, u); return u; // (copied: a word cut out of a text keeps the whole text in memory)
  };
  G.shaderSource = function (s, t) { text.set(s, gnarlFix(t)); };
  G.getShaderSource = function (s) { return text.get(s) ?? null; };
  G.compileShader = function () { };
  G.getShaderParameter = function (s, n) { return n === this.COMPILE_STATUS ? true : R.getShaderParameter.call(this, s, n); };
  G.getShaderInfoLog = () => '';
  const kinds = new WeakMap(); // asking the card what kind a shader is makes the page wait until every picture on its way is drawn (43 to 78 ms on a slow one)
  G.createShader = function (k) { const s = R.createShader.call(this, k); if (s) kinds.set(s, k); return s; };
  G.attachShader = function (p, s) { P(p).shaders.push([kinds.get(s) ?? R.getShaderParameter.call(this, s, this.SHADER_TYPE), s]); };
  G.detachShader = function () { };
  G.transformFeedbackVaryings = function (p, v, mode) { P(p).tf = [[...v], mode]; };
  G.bindAttribLocation = function (p, n, name) { P(p).binds.push([n, name]); };
  G.linkProgram = function (p) { const i = P(p); i.src = i.shaders.map(([k, s]) => [k, text.get(s)]).sort((a, b) => b[0] - a[0]); i.shaders = []; i.key = sum(i.src[0][1] + i.src[1][1]); i.u = uniforms(i); };
  G.getProgramInfoLog = () => '';
  G.getProgramParameter = function (p, n) { const i = P(p); if (n === this.LINK_STATUS) return true; if (n === this.ACTIVE_UNIFORMS) return i.u.list.length; return R.getProgramParameter.call(this, real(this, i), n); };
  G.getActiveUniform = function (p, k) { return P(p).u.list[k]; };
  G.getUniformLocation = function (p, name) { return { i: P(p), name }; };
  G.getUniformBlockIndex = function (p, name) { const n = P(p).u.blocks.indexOf(name); return n < 0 ? this.INVALID_INDEX : n; };
  G.uniformBlockBinding = function (p, idx, bind) { const i = P(p); if (idx === this.INVALID_INDEX) return; if (!i.real) i.blocks.push([idx, bind]); else { const n = R.getUniformBlockIndex.call(this, i.real, i.u.blocks[idx]); if (n !== this.INVALID_INDEX) R.uniformBlockBinding.call(this, i.real, n, bind); } };
  G.getAttribLocation = function (p, name) { return R.getAttribLocation.call(this, real(this, P(p)), name); };
  G.useProgram = function (p) { cur = p ? P(p) : null; if (!p || cur.real) R.useProgram.call(this, p ? cur.real : null); };
  G.deleteProgram = function (p) { const i = p && told.get(p); if (!i) return R.deleteProgram.call(this, p); told.delete(p); const g = i.real || i.w && i.w.p;
    if (cur === i) cur = null;
    if (g && !warm.has(i.key)) { warm.set(i.key, { p: g, key: i.key, done: !!i.real || i.w.done }); if (g === p) return; } else if (g && g !== p) R.deleteProgram.call(this, g);
    R.deleteProgram.call(this, p); };
  for (const fn of Object.keys(R).filter(n => /^uniform(\d|Matrix)/.test(n))) {
    const f = R[fn], v = fn.endsWith('v'), mat = fn.startsWith('uniformMatrix');
    G[fn] = function (l, a, b, c, d) {
      if (!l) return;
      const i = l.i;
      if (i.real) { const w = l.real === undefined ? where(this, l) : l.real; if (w) switch (arguments.length) { case 2: return f.call(this, w, a); case 3: return f.call(this, w, a, b); case 4: return f.call(this, w, a, b, c); default: return f.call(this, w, a, b, c, d); } return; }
      let x = [...arguments].slice(1);
      if (v) { const k = mat ? 1 : 0, data = x[k], from = x[k + 1] || 0, n = x[k + 2] || data.length - from; x = mat ? [x[0], data.slice(from, from + n)] : [data.slice(from, from + n)]; }
      i.wait.push([fn, l, x]);
    };
  }
  // The ones that move sparks and dust can take Windows ten seconds. Nobody stands still for those: they begin to fly when they are ready.
  let resting = false;
  const later = (gl, i) => { const w = claim(gl, i), t = performance.now(); if (w.done) return false; if (t < (w.next || 0)) return true; w.next = t + 100; return !(w.done = R.getProgramParameter.call(gl, w.p, 0x91B1) !== false); }; // asked four times a second: every question makes the page wait
  G.beginTransformFeedback = function (mode) { if (cur && !cur.real) { if (later(this, cur)) { resting = true; return; } real(this, cur); } R.beginTransformFeedback.call(this, mode); };
  G.endTransformFeedback = function () { if (resting) resting = false; else R.endTransformFeedback.call(this); };
  // Nor for anything else that comes into view with a shader we didn't know: it appears when its shader is ready, a moment later. Only on what is painted
  // anew every frame: a picture that is taken once (a card, a portrait) must have everything on it, so there we do wait.
  let frame = 0; const runs = new WeakMap(); { const tick = () => { frame++; requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
  const painted = f => { if (!f) return; let s = runs.get(f); if (!s) runs.set(f, s = [frame, 0]); if (s[0] !== frame) { s[1] = frame - s[0] === 1 ? s[1] + 1 : 0; s[0] = frame; } };
  const steady = () => { const f = at[0x8CA9], s = f && runs.get(f); return !!s && s[1] > 5; };
  for (const fn of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) { const f = R[fn]; G[fn] = function () { if (resting) return; if (cur && !cur.real) { if (window.gnarl && gnarl.up === false && arguments[fn.startsWith('drawArrays') ? 2 : fn === 'drawRangeElements' ? 3 : 1] > 12 && steady() && later(this, cur)) return; real(this, cur); } return f.apply(this, arguments); }; }

  // Two questions Godot puts every frame. The answer never changes, but asking makes the page stand still until the graphics card has caught up
  // (on a PC 17 ms of 22). So they are answered from memory, and forgotten as soon as anything happens that could change them.
  let scissor = false, count = 0; const at = { 0x8CA8: null, 0x8CA9: null }, parts = new WeakMap(), facts = new WeakMap(), whole = new Set(); // read, draw
  const fact = o => { let f = facts.get(o); if (!f) facts.set(o, f = { id: ++count, made: 0, from: 0, to: 1000 }); return f; }; // what decides whether a picture can be drawn on
  for (const [fn, on] of [['enable', true], ['disable', false]]) G[fn] = function (c) { if (c === 0x0C11) scissor = on; R[fn].call(this, c); };
  const twice = /[?&]twice\b/.test(location.search); // for comparing: Godot asks who draws, and draws everything twice for a stranger
  G.getParameter = function (n) { return n === 0x0C11 ? scissor : twice && n === 0x1F01 ? 'somebody' : R.getParameter.call(this, n); };
  G.bindFramebuffer = function (t, f) { if (t === 0x8D40) at[0x8CA8] = at[0x8CA9] = f; else at[t] = f; if (t !== 0x8CA8) painted(f); R.bindFramebuffer.call(this, t, f); };
  G.deleteFramebuffer = function (f) { for (const k in at) if (at[k] === f) at[k] = null; R.deleteFramebuffer.call(this, f); };
  const slot = t => at[t === 0x8D40 ? 0x8CA9 : t];
  for (const [fn, k] of [['framebufferTexture2D', 3], ['framebufferTextureLayer', 2], ['framebufferRenderbuffer', 3]]) G[fn] = function (...a) {
    const f = slot(a[0]); if (f) { let p = parts.get(f); if (!p) parts.set(f, p = new Map()); if (a[k]) p.set(a[1], [fact(a[k]), a.filter((x, n) => n > 1 && n !== k).join()]); else p.delete(a[1]); } return R[fn].apply(this, a); };
  const bound = (gl, t) => R.getParameter.call(gl, t === 0x0DE1 ? 0x8069 : t === 0x806F ? 0x806A : t === 0x8C1A ? 0x8C1D : t === 0x8D41 ? 0x8CA7 : 0x8514); // the browser knows this one itself: no waiting
  for (const fn of ['texImage2D', 'texImage3D', 'texStorage2D', 'texStorage3D', 'compressedTexImage2D', 'compressedTexImage3D', 'copyTexImage2D', 'renderbufferStorage', 'renderbufferStorageMultisample']) { const f = G[fn]; G[fn] = function (t) { const o = bound(this, t); if (o) fact(o).made = ++count; return f.apply(this, arguments); }; }
  for (const fn of ['deleteTexture', 'deleteRenderbuffer']) G[fn] = function (o) { if (o) { const f = fact(o); for (const k in at) { const p = at[k] && parts.get(at[k]); if (p) for (const [n, v] of p) if (v[0] === f) p.delete(n); } f.made = ++count; } R[fn].call(this, o); };
  G.texParameteri = function (t, n, v) { if (n === 0x813C || n === 0x813D) { const o = bound(this, t); if (o) fact(o)[n === 0x813C ? 'from' : 'to'] = v; } R.texParameteri.call(this, t, n, v); };
  G.checkFramebufferStatus = function (t) {
    const f = slot(t), p = f && parts.get(f); if (!p) return R.checkFramebufferStatus.call(this, t);
    let k = ''; for (const [n, [o, more]] of p) k += n + ':' + o.id + '.' + o.made + '.' + o.from + '.' + o.to + '.' + more + ' ';
    if (whole.has(k)) return 0x8CD5;
    const r = R.checkFramebufferStatus.call(this, t); if (r === 0x8CD5) { if (whole.size > 3000) whole.clear(); whole.add(k); } return r;
  };
}
