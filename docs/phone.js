// The game's pictures are packed the way phones like them (ETC2). Computers' graphics cards can't read that, so there they are unpacked here.
{
  const G = WebGL2RenderingContext.prototype;
  const MOD = [[2, 8, -2, -8], [5, 17, -5, -17], [9, 29, -9, -29], [13, 42, -13, -42], [18, 60, -18, -60], [24, 80, -24, -80], [33, 106, -33, -106], [47, 183, -47, -183]];
  const DIST = [3, 6, 11, 16, 23, 32, 41, 64];
  const EAC = [[-3, -6, -9, -15, 2, 5, 8, 14], [-3, -7, -10, -13, 2, 6, 9, 12], [-2, -5, -8, -13, 1, 4, 7, 12], [-2, -4, -6, -13, 1, 3, 5, 12], [-3, -6, -8, -12, 2, 5, 7, 11], [-3, -7, -9, -11, 2, 6, 8, 10], [-4, -7, -8, -11, 3, 6, 7, 10], [-3, -5, -8, -11, 2, 4, 7, 10], [-2, -6, -8, -10, 1, 5, 7, 9], [-2, -5, -8, -10, 1, 4, 7, 9], [-2, -4, -8, -10, 1, 3, 7, 9], [-2, -5, -7, -10, 1, 4, 6, 9], [-3, -4, -7, -10, 2, 3, 6, 9], [-1, -2, -3, -10, 0, 1, 2, 9], [-4, -6, -8, -9, 3, 5, 7, 8], [-3, -5, -7, -9, 2, 4, 6, 8]];
  const c8 = v => v < 0 ? 0 : v > 255 ? 255 : v, x4 = v => v * 17, x5 = v => v << 3 | v >> 2, x6 = v => v << 2 | v >> 4, x7 = v => v << 1 | v >> 6, s3 = v => v > 3 ? v - 8 : v;
  const px = new Uint8Array(64); // one block, rgba, row by row
  function colour(b, o, punch) {
    const a = b[o], g = b[o + 1], c = b[o + 2], d = b[o + 3], lo = b[o + 6] << 8 | b[o + 7], hi = b[o + 4] << 8 | b[o + 5];
    const diff = punch || d & 2, clear = punch && !(d & 2);
    const at = (x, y) => { const i = x * 4 + y; return (hi >> i & 1) << 1 | lo >> i & 1; };
    const set = (x, y, r, gg, bb) => { const i = (y * 4 + x) * 4; px[i] = c8(r); px[i + 1] = c8(gg); px[i + 2] = c8(bb); };
    const none = (x, y) => { const i = (y * 4 + x) * 4; px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0; };
    let r1, g1, b1, r2, g2, b2, mode = 0;
    if (!diff) { r1 = x4(a >> 4); r2 = x4(a & 15); g1 = x4(g >> 4); g2 = x4(g & 15); b1 = x4(c >> 4); b2 = x4(c & 15); }
    else {
      const R = a >> 3, Gr = g >> 3, B = c >> 3, R2 = R + s3(a & 7), G2 = Gr + s3(g & 7), B2 = B + s3(c & 7);
      if (R2 < 0 || R2 > 31) mode = 1; else if (G2 < 0 || G2 > 31) mode = 2; else if (B2 < 0 || B2 > 31) mode = 3;
      r1 = x5(R); g1 = x5(Gr); b1 = x5(B); r2 = x5(R2 & 31); g2 = x5(G2 & 31); b2 = x5(B2 & 31);
    }
    if (mode === 3) { // a plane
      const RO = x6(a >> 1 & 63), GO = x7((a & 1) << 6 | g >> 1 & 63), BO = x6((g & 1) << 5 | (c >> 3 & 3) << 3 | (c & 3) << 1 | d >> 7);
      const RH = x6((d >> 2 & 31) << 1 | d & 1), GH = x7(b[o + 4] >> 1), BH = x6((b[o + 4] & 1) << 5 | b[o + 5] >> 3), RV = x6((b[o + 5] & 7) << 3 | b[o + 6] >> 5), GV = x7((b[o + 6] & 31) << 2 | b[o + 7] >> 6), BV = x6(b[o + 7] & 63);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) set(x, y, x * (RH - RO) + y * (RV - RO) + 4 * RO + 2 >> 2, x * (GH - GO) + y * (GV - GO) + 4 * GO + 2 >> 2, x * (BH - BO) + y * (BV - BO) + 4 * BO + 2 >> 2);
      return;
    }
    if (mode) { // four paints
      let P;
      if (mode === 1) { r1 = x4((a >> 3 & 3) << 2 | a & 3); g1 = x4(g >> 4); b1 = x4(g & 15); r2 = x4(c >> 4); g2 = x4(c & 15); b2 = x4(d >> 4); const D = DIST[(d >> 2 & 3) << 1 | d & 1]; P = [[r1, g1, b1], [r2 + D, g2 + D, b2 + D], [r2, g2, b2], [r2 - D, g2 - D, b2 - D]]; }
      else { const p = [a >> 3 & 15, (a & 7) << 1 | g >> 4 & 1, g & 8 | (g & 3) << 1 | c >> 7, c >> 3 & 15, (c & 7) << 1 | d >> 7, d >> 3 & 15];
        const D = DIST[d & 4 | (d & 1) << 1 | ((p[0] << 8 | p[1] << 4 | p[2]) >= (p[3] << 8 | p[4] << 4 | p[5]) ? 1 : 0)]; [r1, g1, b1, r2, g2, b2] = p.map(x4);
        P = [[r1 + D, g1 + D, b1 + D], [r1 - D, g1 - D, b1 - D], [r2 + D, g2 + D, b2 + D], [r2 - D, g2 - D, b2 - D]]; }
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const k = at(x, y); if (clear && k === 2) none(x, y); else set(x, y, P[k][0], P[k][1], P[k][2]); }
      return;
    }
    const t1 = MOD[d >> 5], t2 = MOD[d >> 2 & 7], flip = d & 1;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const second = flip ? y > 1 : x > 1, k = at(x, y);
      if (clear && k === 2) { none(x, y); continue; }
      const m = clear && k === 0 ? 0 : (second ? t2 : t1)[k];
      second ? set(x, y, r2 + m, g2 + m, b2 + m) : set(x, y, r1 + m, g1 + m, b1 + m);
    }
  }
  function single(b, o, put, eleven) { // one channel of 8 bytes
    const base = b[o], mul = b[o + 1] >> 4, t = EAC[b[o + 1] & 15];
    const top = b[o + 2] << 16 | b[o + 3] << 8 | b[o + 4], low = b[o + 5] << 16 | b[o + 6] << 8 | b[o + 7];
    for (let i = 0; i < 16; i++) { const k = i < 8 ? top >> 21 - i * 3 & 7 : low >> 21 - (i - 8) * 3 & 7;
      put((i & 3) * 4 + (i >> 2), c8(eleven ? (base * 8 + 4 + (mul ? t[k] * mul * 8 : t[k])) / 8 : base + t[k] * mul)); }
  }
  const KIND = { 0x9270: [1, 8], 0x9272: [2, 16], 0x9274: [4, 8], 0x9275: [4, 8], 0x9276: [4, 8], 0x9277: [4, 8], 0x9278: [4, 16], 0x9279: [4, 16] };
  function unpack(f, w, h, b) {
    const [n, size] = KIND[f], out = new Uint8Array(w * h * n), punch = f === 0x9276 || f === 0x9277; let o = 0;
    for (let Y = 0; Y < h; Y += 4) for (let X = 0; X < w; X += 4, o += size) {
      if (n === 4) { px.fill(255); if (size === 16) { colour(b, o + 8, false); single(b, o, (i, v) => { px[i * 4 + 3] = v; }, false); } else colour(b, o, punch); }
      else { single(b, o, (i, v) => { px[i * n] = v; }, true); if (n === 2) single(b, o + 8, (i, v) => { px[i * n + 1] = v; }, true); }
      const W = Math.min(4, w - X), H = Math.min(4, h - Y);
      for (let y = 0; y < H; y++) { const to = ((Y + y) * w + X) * n, from = y * 4 * n; for (let k = 0; k < W * n; k++) out[to + k] = px[from + k]; }
    }
    return out;
  }
  window.gnarlPacked = () => { const g = document.getElementById('canvas').getContext('webgl2'); return g ? ['etc', 'astc', 's3tc', 'pvrtc'].filter(k => (g.getSupportedExtensions() || []).some(e => e.endsWith('compressed_texture_' + k))).join('+') || 'NOTHING PACKED' : '?'; }; // (fps.js)
  const etc = g => g._etc === undefined ? g._etc = !!g.getExtension('WEBGL_compressed_texture_etc') : g._etc;
  const like = (g, f) => { const n = KIND[f][0]; return [n === 1 ? g.R8 : n === 2 ? g.RG8 : f === 0x9275 || f === 0x9277 || f === 0x9279 ? g.SRGB8_ALPHA8 : g.RGBA8, n === 1 ? g.RED : n === 2 ? g.RG : g.RGBA]; };
  const part = (data, from, size) => from === undefined ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : new Uint8Array(data.buffer, data.byteOffset + from, size || data.byteLength - from);
  const loose = (g, go) => { const was = g.getParameter(g.UNPACK_ALIGNMENT); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); go(); g.pixelStorei(g.UNPACK_ALIGNMENT, was); };
  const real3 = G.compressedTexImage3D, real3s = G.compressedTexSubImage3D, real = G.compressedTexImage2D;
  G.compressedTexImage3D = function (target, level, f, w, h, d, border, data, from, size) {
    if (etc(this) || !KIND[f]) return real3.apply(this, arguments);
    const [inside, out] = like(this, f), full = data && typeof data === 'object' ? part(data, from, size) : null; let all = null;
    if (full) { const [n] = KIND[f], one = full.length / d; all = new Uint8Array(w * h * n * d); for (let i = 0; i < d; i++) all.set(unpack(f, w, h, full.subarray(i * one, (i + 1) * one)), i * w * h * n); }
    loose(this, () => this.texImage3D(target, level, inside, w, h, d, 0, out, this.UNSIGNED_BYTE, all));
  };
  G.compressedTexSubImage3D = function (target, level, x, y, z, w, h, d, f, data, from, size) {
    if (etc(this) || !KIND[f]) return real3s.apply(this, arguments);
    const full = part(data, from, size), one = full.length / d;
    for (let i = 0; i < d; i++) loose(this, () => this.texSubImage3D(target, level, x, y, z + i, w, h, 1, like(this, f)[1], this.UNSIGNED_BYTE, unpack(f, w, h, full.subarray(i * one, (i + 1) * one))));
  };
  G.compressedTexImage2D = function (target, level, f, w, h, border, data, from, size) {
    if (this._etc === undefined) this._etc = !!this.getExtension('WEBGL_compressed_texture_etc');
    if (this._etc || !KIND[f]) return real.apply(this, arguments);
    const bytes = from === undefined ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : new Uint8Array(data.buffer, data.byteOffset + from, size || data.byteLength - from);
    const n = KIND[f][0], srgb = f === 0x9275 || f === 0x9277 || f === 0x9279, was = this.getParameter(this.UNPACK_ALIGNMENT);
    this.pixelStorei(this.UNPACK_ALIGNMENT, 1);
    this.texImage2D(target, level, n === 1 ? this.R8 : n === 2 ? this.RG8 : srgb ? this.SRGB8_ALPHA8 : this.RGBA8, w, h, 0, n === 1 ? this.RED : n === 2 ? this.RG : this.RGBA, this.UNSIGNED_BYTE, unpack(f, w, h, bytes));
    this.pixelStorei(this.UNPACK_ALIGNMENT, was);
  };
}

// The web renderer adds a light that throws shadows to the finished, screen-ready picture instead of to the light before it: everything
// in the sun comes out far too bright. The two are added here first and made ready for the screen after, as the PC does it.
{
  const first = /frag_color\.rgb \*= exposure;/, tail = /additive_light_color \*= exposure;[\s\S]*?frag_color\.rgb \+= additive_light_color;/;
  window.gnarlFix = t => {
    // no lights shaped like a plate in this game; leaving them out makes every shader ready four times sooner on Windows
    if (t.includes('DISABLE_LIGHT_AREA')) t = t.replace(/(#version 300 es\s*\n)/, '$1#define DISABLE_LIGHT_AREA\n');
    // the glow comes from a picture that is smooth already: one look at it instead of eight (0.3 ms, at most 13 of 255 differ)
    if (t.includes('vec4 get_glow_color(vec2 uv) {')) t = t.replace(/(vec4 get_glow_color\(vec2 uv\) \{)[\s\S]*?return color \/ 12\.0;/, '$1\n\tvec4 color = textureLod(glow_color, uv, 0.0);\n#ifdef USE_LUMINANCE_MULTIPLIER\n\tcolor = color / luminance_multiplier;\n#endif\n\treturn color;');
    // and what that last step does to the colours (into light, the tone curve, out of light again, a little more colour) is looked up in a cube that
    // programs.js works out beforehand (0.6 ms). gnarl_k is 0 until the cube is there: then it works it out as ever.
    if (/^#define USE_BCS\s*$/m.test(t) && t.includes('uniform float luminance_multiplier;') && !/^#define (USE_SSAO|USE_COLOR_CORRECTION|USE_MULTIVIEW)/m.test(t)) {
      const a = t.lastIndexOf('color.rgb = srgb_to_linear(color.rgb);'), b = t.indexOf('frag_color = color;', a);
      if (a > 0 && b > 0) t = (t.slice(0, a) + 'if (gnarl_k > 0.0) { color.rgb = max(color.rgb, 0.0); color.rgb = textureLod(gnarl_cube, color.rgb / (color.rgb + 1.0) * gnarl_k + 0.5 / float(textureSize(gnarl_cube, 0).x), 0.0).rgb * 1.5 - 0.25; } else {\n' + t.slice(a, b) + '}\n' + t.slice(b))
        .replace('uniform float luminance_multiplier;', 'uniform float luminance_multiplier;\nuniform highp sampler3D gnarl_cube;\nuniform float gnarl_k;'); }
    if (tail.test(t)) t = t.replace(first, 'vec3 ph_base = frag_color.rgb;\n\tfrag_color.rgb *= exposure;').replace(tail, `
#ifdef APPLY_TONEMAPPING
#define PH_SHOW(c) linear_to_srgb(apply_tonemapping((c) * exposure))
#else
#define PH_SHOW(c) linear_to_srgb((c) * exposure)
#endif
#if defined(BASE_PASS) && !defined(MODE_UNSHADED)
	frag_color.rgb = PH_SHOW(ph_base + additive_light_color);
#else
	{ // on its own, over what is already there: as much as it would have added, by a guess at what that is
		vec3 ph_d = vec3(0.0), ph_s = vec3(0.0);
#if !defined(USE_VERTEX_LIGHTING)
		for (uint i = uint(0); i < scene_data_block.data.directional_light_count; i++) ph_d += max(dot(normal, normalize(directional_lights[i].direction)), 0.0) * directional_lights[i].color * directional_lights[i].energy * 0.31831;
#endif
		if (scene_data_block.data.use_ambient_light) ph_d += scene_data_block.data.ambient_light_color_energy.rgb * ao;
		vec3 ph_b = ph_d * albedo * (1.0 - metallic) + emission;
#ifndef FOG_DISABLED
		ph_b = mix(ph_b, fog.rgb, fog.a);
#endif
		frag_color.rgb += max(PH_SHOW(ph_b + additive_light_color) - PH_SHOW(ph_b), vec3(0.0));
	}
#endif`);
    return t;
  };
}

// Words that come whole and not as keys (dictation, the emoji panel, a keyboard's suggestion): on a phone the engine has a real text field for them, on a
// computer it only listens to words being put together. So they are told as such. (Ordinary keys never get here: the engine takes them first.)
document.addEventListener('beforeinput', e => {
  const i = e.target;
  if (i.className !== 'ime' || e.isComposing || !e.data || !/^insert(Text|ReplacementText)$/.test(e.inputType)) return;
  e.preventDefault();
  for (const kind of ['compositionstart', 'compositionend']) i.dispatchEvent(new CompositionEvent(kind, { data: e.data }));
}, true);
