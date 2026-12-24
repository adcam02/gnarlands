// Godot tells WebGL everything anew for every single thing it draws: 35 000 commands for one picture of the town, half of which change nothing.
// A PC's driver shrugs that off; a browser packs up each one and sends it to another process, and that is what made the game slow.
// So this layer, under all the others, remembers how things stand and passes on only what changes. Switches that are thrown to and fro
// between two drawings are looked at when something is drawn. Everything it does not know by name first gets things as Godot believes them to be.
{
  const G = WebGL2RenderingContext.prototype, R = {}, N = 16; // R: the real ones
  for (const n of Object.getOwnPropertyNames(G)) { const d = Object.getOwnPropertyDescriptor(G, n); if (typeof d.value === 'function' && n !== 'constructor') R[n] = d.value; }
  let M = null; // only the game's own picture; any other context is left alone
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, how) { const c = get.call(this, kind, how); if (c && kind === 'webgl2' && this.id === 'canvas') M = c; return c; };
  const off = /[?&]plain\b/.test(location.search); // for comparing
  const fresh = () => ({ dirty: false, on: new Uint8Array(N), ron: new Uint8Array(N), div: new Uint32Array(N), rdiv: new Uint32Array(N), p: Array.from({ length: N }, () => ({ buf: undefined, a: 0, b: 0, c: 0, d: 0, e: 0 })), elem: null });
  const plain = fresh(); // the vertex array nobody named
  let V = plain, v = null, rv = null, A = null, ra = null, U = 0x84C0, ru = 0x84C0, prog; // capital: as Godot believes, small r: as it really is
  const tex = new Map(), gen = Array.from({ length: N }, () => ['', 0, 0, 0, 0]), caps = new Map();
  const array = () => { if (rv !== v) { R.bindVertexArray.call(M, v); rv = v; } };
  const buffer = () => { if (ra !== A && !(A && A.corners)) { R.bindBuffer.call(M, 0x8892, A); ra = A; } };
  const unit = () => { if (ru !== U) { R.activeTexture.call(M, U); ru = U; } };
  const inputs = () => { V.dirty = false; const s = V; for (let i = 0; i < N; i++) {
    if (s.on[i] !== s.ron[i]) { if (s.on[i]) R.enableVertexAttribArray.call(M, i); else R.disableVertexAttribArray.call(M, i); s.ron[i] = s.on[i]; }
    if (s.div[i] !== s.rdiv[i]) { R.vertexAttribDivisor.call(M, i, s.div[i]); s.rdiv[i] = s.div[i]; } } };
  const settle = () => { array(); if (V.dirty) inputs(); buffer(); unit(); };
  window.gnarlState = { check: 0, wrong: 0 };

  const own = { // what is known by name
    bindVertexArray(o) { v = o || null; V = v ? v.gnarl || (v.gnarl = fresh()) : plain; },
    deleteVertexArray(o) { if (o) { if (v === o) { v = null; V = plain; } if (rv === o) rv = null; } R.deleteVertexArray.call(M, o); },
    enableVertexAttribArray(i) { V.on[i] = 1; if (!V.ron[i]) V.dirty = true; },
    disableVertexAttribArray(i) { V.on[i] = 0; if (V.ron[i]) V.dirty = true; },
    vertexAttribDivisor(i, d) { V.div[i] = d; if (V.rdiv[i] !== d) V.dirty = true; },
    vertexAttribPointer(i, size, type, norm, stride, at) { const p = V.p[i], n = norm ? 1 : 0; if (p.buf === A && p.a === size && p.b === type && p.c === n && p.d === stride && p.e === at) return;
      array(); buffer(); R.vertexAttribPointer.call(M, i, size, type, norm, stride, at); p.buf = A; p.a = size; p.b = type; p.c = n; p.d = stride; p.e = at; },
    vertexAttribIPointer(i, size, type, stride, at) { const p = V.p[i]; if (p.buf === A && p.a === size && p.b === type && p.c === 2 && p.d === stride && p.e === at) return;
      array(); buffer(); R.vertexAttribIPointer.call(M, i, size, type, stride, at); p.buf = A; p.a = size; p.b = type; p.c = 2; p.d = stride; p.e = at; },
    bindBuffer(t, o) { o = o || null; if (t === 0x8892) { A = o; return; } if (t === 0x8893) { if (o) o.corners = true; if (V.elem === o) return; array(); V.elem = o; } R.bindBuffer.call(M, t, o); },
    // When a Polygon2D gets new points (the tails of the speech bubbles, every frame) Godot writes its list of corners as if it were a list of points. WebGL
    // refuses that for good reason and the old corners stay; so it is written as what it is.
    bufferSubData(t, at, data, from, len) { if (t !== 0x8892 || !A || !A.corners) { settle(); R.bufferSubData.call(M, t, at, data, from, len); return; }
      array(); const was = V.elem || null; if (was !== A) R.bindBuffer.call(M, 0x8893, A); R.bufferSubData.call(M, 0x8893, at, data, from, len); if (was !== A) R.bindBuffer.call(M, 0x8893, was); gnarlState.corners = (gnarlState.corners || 0) + 1; },
    deleteBuffer(o) { if (o) { array(); if (A === o) A = null; if (ra === o) ra = null; if (V.elem === o) V.elem = null; for (const p of V.p) if (p.buf === o) p.buf = undefined; } R.deleteBuffer.call(M, o); },
    activeTexture(u) { U = u; },
    bindTexture(t, o) { o = o || null; const k = (U - 0x84C0) * 65536 + t; if (tex.get(k) === o) return; unit(); R.bindTexture.call(M, t, o); tex.set(k, o); },
    deleteTexture(o) { if (o) for (const [k, x] of tex) if (x === o) tex.set(k, null); R.deleteTexture.call(M, o); },
    useProgram(p) { p = p || null; if (prog === p) return; R.useProgram.call(M, p); prog = p; },
    enable(c) { if (caps.get(c) === true) return; caps.set(c, true); R.enable.call(M, c); },
    disable(c) { if (caps.get(c) === false) return; caps.set(c, false); R.disable.call(M, c); },
    getUniformLocation(p, name) { const all = p.gnarl || (p.gnarl = new Map()), k = name.replace(/\[0\]$/, ''); let l = all.get(k); if (l === undefined) { l = R.getUniformLocation.call(M, p, name); all.set(k, l); if (l) { l.free = k.includes('['); l.had = null; } } return l; }, // one place, one memory
    linkProgram(p) { p.gnarl = null; R.linkProgram.call(M, p); },
  };
  // Godot copies depth and stencil about after drawing the 3D picture, and nearly all of that is for nothing (27 of 59 ms at the table on a weak chip):
  // with the colours (1), stretched to the screen below 100 % sharpness (2), and the stencil along with the depth that shaders read (4); no shader of
  // ours uses the stencil. gnarlState.depths says which of them to let through all the same; ?depths in the address: all, to compare on a phone.
  gnarlState.depths = /[?&]depths\b/.test(location.search) ? 7 : 0;
  own.blitFramebuffer = (x0, y0, x1, y1, u0, v0, u1, v1, mask, how) => { const let_ = gnarlState.depths;
    if (mask & 0x4000) { if (!(let_ & 1)) mask = 0x4000; }
    else if (!(let_ & 2) && (Math.abs(x1 - x0) !== Math.abs(u1 - u0) || Math.abs(y1 - y0) !== Math.abs(v1 - v0))) return;
    else if (!(let_ & 4) && mask === 0x500) mask = 0x100;
    R.blitFramebuffer.call(M, x0, y0, x1, y1, u0, v0, u1, v1, mask, how); };
  for (const fn of ['vertexAttrib4f', 'vertexAttribI4ui', 'vertexAttribI4i']) own[fn] = (i, a, b, c, d) => { const g = gen[i]; if (g[0] === fn && g[1] === a && g[2] === b && g[3] === c && g[4] === d) return; g[0] = fn; g[1] = a; g[2] = b; g[3] = c; g[4] = d; R[fn].call(M, i, a, b, c, d); };
  for (const fn of ['vertexAttrib1f', 'vertexAttrib2f', 'vertexAttrib3f', 'vertexAttrib1fv', 'vertexAttrib2fv', 'vertexAttrib3fv', 'vertexAttrib4fv', 'vertexAttribI4iv', 'vertexAttribI4uiv']) own[fn] = (i, ...a) => { gen[i][0] = ''; R[fn].call(M, i, ...a); };
  for (const n of [1, 2, 3, 4]) for (const kind of ['f', 'i', 'ui']) {
    const one = R['uniform' + n + kind], many = R['uniform' + n + kind + 'v'];
    own['uniform' + n + kind] = (l, a, b, c, d) => { if (!l) return; if (!l.free) { const h = l.had; if (h && h.length === n && h[0] === a && (n < 2 || h[1] === b) && (n < 3 || h[2] === c) && (n < 4 || h[3] === d)) return; l.had = [a, b, c, d].slice(0, n); }
      if (n === 1) one.call(M, l, a); else if (n === 2) one.call(M, l, a, b); else if (n === 3) one.call(M, l, a, b, c); else one.call(M, l, a, b, c, d); };
    own['uniform' + n + kind + 'v'] = (l, data, from, len) => row(l, n, many, false, data, from, len);
  }
  const row = (l, n, f, mat, data, from, len) => { // several numbers: one vector or matrix is remembered, a list of them never
    if (!l) return; from = from || 0; const many = len || data.length - from;
    if (!l.free && many === n) { let h = l.had; if (h && h.length === n) { let i = 0; while (i < n && h[i] === data[from + i]) i++; if (i === n) return; } else h = l.had = new Array(n); for (let i = 0; i < n; i++) h[i] = data[from + i]; } else l.had = null;
    if (mat) f.call(M, l, false, data, from, many); else f.call(M, l, data, from, many); };
  for (const [m, n] of [['2', 4], ['3', 9], ['4', 16], ['2x3', 6], ['3x2', 6], ['2x4', 8], ['4x2', 8], ['3x4', 12], ['4x3', 12]]) { const f = R['uniformMatrix' + m + 'fv']; own['uniformMatrix' + m + 'fv'] = (l, turn, data, from, len) => { if (turn) { if (l) l.had = null; from = from || 0; f.call(M, l, turn, data, from, len || data.length - from); } else row(l, n, f, true, data, from, len); }; }
  const ready = () => { array(); if (V.dirty) inputs(); if (gnarlState.check) check(); };
  for (const fn of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) { const f = R[fn]; own[fn] = (a, b, c, d, e, g) => { ready(); switch (f.length) { case 3: return f.call(M, a, b, c); case 4: return f.call(M, a, b, c, d); case 5: return f.call(M, a, b, c, d, e); default: return f.call(M, a, b, c, d, e, g); } }; }
  for (const fn of ['bindBufferBase', 'bindBufferRange', 'beginTransformFeedback']) own[fn] = (a, b, c, d, e) => { buffer(); if (fn === 'bindBufferRange') R[fn].call(M, a, b, c, d, e); else if (fn === 'bindBufferBase') R[fn].call(M, a, b, c); else R[fn].call(M, a); }; // what sparks are written into may not hang anywhere else
  const loose = new Set([...'blendFunc blendFuncSeparate blendEquation blendEquationSeparate blendColor depthFunc depthMask depthRange cullFace frontFace colorMask stencilFunc stencilFuncSeparate stencilMask stencilOp stencilOpSeparate viewport scissor clearColor clearDepth clearStencil clear clearBufferfv clearBufferiv clearBufferuiv clearBufferfi bindFramebuffer blitFramebuffer drawBuffers readBuffer invalidateFramebuffer fenceSync deleteSync getSyncParameter endTransformFeedback getProgramParameter checkFramebufferStatus bindSampler flush'.split(' ')]); // none of these looks at what is held back

  if (!off) for (const n of Object.keys(R)) {
    const f = R[n], mine = own[n];
    if (mine) G[n] = mine.length > 6 ? function (...a) { return this === M ? mine(...a) : f.apply(this, a); } : function (a, b, c, d, e, g) { return this === M ? mine(a, b, c, d, e, g) : f.apply(this, arguments); };
    else if (!loose.has(n)) G[n] = function () { if (this === M) settle(); return f.apply(this, arguments); };
  }

  const said = new Set(), told = (what, is, want) => { gnarlState.wrong++; if (!said.has(what)) { said.add(what); console.error('STATE WRONG', what, 'is', String(is), 'should be', String(want)); } };
  function check() { // our tests: does WebGL really stand where we think? (slow)
    const q = x => R.getParameter.call(M, x), n = gnarlState.check++;
    if (q(0x85B5) !== v) told('vertex array', q(0x85B5), v); if (q(0x8B8D) !== prog) told('program', q(0x8B8D), prog); if (q(0x8895) !== V.elem) told('elements', q(0x8895), V.elem);
    for (let i = 0; i < N; i++) { const g = x => R.getVertexAttrib.call(M, i, x), p = V.p[i];
      if (g(0x8622) !== !!V.on[i]) told('input on ' + i, g(0x8622), V.on[i]); if (g(0x88FE) !== V.div[i]) told('divisor ' + i, g(0x88FE), V.div[i]);
      if (V.on[i] && p.buf !== undefined) { if (g(0x889F) !== p.buf) told('input buffer ' + i, g(0x889F), p.buf); if (R.getVertexAttribOffset.call(M, i, 0x8645) !== p.e) told('input place ' + i, R.getVertexAttribOffset.call(M, i, 0x8645), p.e); if (g(0x8624) !== p.d) told('input stride ' + i, g(0x8624), p.d); } }
    if (n % 7 === 0) { for (const [k, o] of tex) { R.activeTexture.call(M, 0x84C0 + Math.floor(k / 65536)); const t = k % 65536, r = q(t === 0x0DE1 ? 0x8069 : t === 0x806F ? 0x806A : t === 0x8C1A ? 0x8C1D : 0x8514); if (r !== o) told('texture ' + k, r, o); } R.activeTexture.call(M, ru);
      for (const [c, on] of caps) if (R.isEnabled.call(M, c) !== on) told('switch ' + c, !on, on); }
    if (n % 40 === 0 && prog && prog.gnarl) for (const [name, l] of prog.gnarl) if (l && l.had) { const r = R.getUniform.call(M, prog, l), h = l.had; for (let i = 0; i < h.length; i++) { const x = typeof r === "object" ? r[i] : +r; if (Math.fround(x) !== Math.fround(h[i]) && !(Number.isInteger(x) && Number.isInteger(h[i]) && x >>> 0 === h[i] >>> 0) && !(x !== x && h[i] !== h[i])) { told('value ' + name, r, h); break; } } }
  }
}
