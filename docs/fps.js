// .../gnarlands/?fps : how the game really runs on this device, big enough for a photo of the screen. Loaded only then, before everything else.
// Five lines: speed; the longest stop of the last ten seconds and what was going on in it; memory; the device and the version.
{
  const M = { t: [], stops: [], reads: [], last: 0, worst: 0 }, box = document.createElement('div'), raf = window.requestAnimationFrame.bind(window);
  box.style = 'position:fixed;left:50%;top:2px;transform:translateX(-50%);z-index:8;pointer-events:none;white-space:pre;text-align:center;font:700 11px/1.2 ui-monospace,Menlo,Consolas,monospace;color:#fff;text-shadow:0 0 3px #000,0 0 3px #000,0 1px 2px #000;background:#0006;border-radius:6px;padding:3px 7px';
  document.body.appendChild(box);
  let where = null; fetch('where.gz').then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()).then(w => { where = w; }).catch(() => { }); // [names, starts] of the files in the pack
  const file = from => { if (!where) return ''; let a = 0, b = where[1].length - 1; while (a < b) { const m = a + b + 1 >> 1; if (where[1][m] <= from) a = m; else b = m - 1; } return where[0][a]; };
  window.gnarlFile = file; window.gnarlFps = { read(from) { const l = M.reads; if (l.length < 400 && l[l.length - 1] !== from) l.push(from); }, late: 0, near: 0, added: '', says: {} };
  let shaders = 0;
  window.requestAnimationFrame = f => raf(t => {
    const made = window.gnarlShaders ? gnarlShaders.made : 0, from = performance.now(); f(t); const now = performance.now(), work = now - from, gap = M.last ? now - M.last : 0; M.last = now;
    const same = t === M.at && M.t.length; M.at = t; // programs.js asks for every picture too: two calls, one picture
    if (gap > 0 && !document.hidden) { if (same) { const l = M.t[M.t.length - 1]; l[0] = now; l[1] += gap; l[2] += work; } else M.t.push([now, gap, work]); if (gap > 60) {
      const n = [...new Set(M.reads.map(file).filter(Boolean).map(x => x.split('/').pop().replace(/\.(remap|import)$/, '').replace(/-[0-9a-f]{32}/, '')))], what = [];
      if (n.length) what.push('read ' + n[0] + (n.length > 1 ? ' +' + (n.length - 1) : '')); if (gnarlFps.late) what.push(gnarlFps.late + ' LATE'); if (gnarlFps.near) what.push(gnarlFps.near + ' from disk'); if (window.gnarlShaders && gnarlShaders.made > made) what.push(gnarlShaders.made - made + ' shaders'); if (gnarlFps.added) what.push('new ' + gnarlFps.added);
      M.stops.push([now, gap, what.join(', ') || '-', !!(window.gnarl && gnarl.up)]); } }
    M.reads.length = 0; gnarlFps.late = gnarlFps.near = 0; gnarlFps.added = '';
  });
  const MB = x => Math.round((x || 0) / 1048576);
  setInterval(() => {
    const now = performance.now(), s = gnarlFps.says; M.t = M.t.filter(x => now - x[0] < 2000); M.stops = M.stops.filter(x => now - x[0] < 10000);
    const fps = M.t.length ? 1000 * M.t.length / M.t.reduce((a, x) => a + x[1], 0) : 0, open = M.stops.filter(x => !x[3]), worst = (open.length ? open : M.stops).reduce((a, x) => x[1] > a[1] ? x : a, [0, 0, 'none']);
    const mid = M.t.map(x => x[2]).sort((a, b) => a - b)[M.t.length >> 1] || 0; // what the game itself did in a usual picture, without the chip: near 1000 / fps, and the chip isn't what we wait for
    const heap = window.gnarlMemory ? gnarlMemory() : 0, larder = window.pack && pack.here ? [...pack.here.values()].reduce((a, b) => a + b.byteLength, 0) : 0, c = document.getElementById('canvas'); let etc = '?';
    if (window.gnarlPacked) etc = gnarlPacked(); M.worst = Math.max(M.worst, heap + larder + (s.pictures || 0) + (s.shapes || 0) + (window.gnarlSounds || 0));
    box.textContent = `${fps.toFixed(0)} fps  game ${mid.toFixed(0)} ms  ${s.draws ?? '-'} draws  sharp ${s.sharp ?? '-'}%  ${s.screen ?? 'loading'}\n10 s: longest ${Math.round(worst[1])} ms, ${open.length} over 60, late ever ${window.pack ? pack.late + '+' + pack.near : '-'}\n${worst[2].slice(0, 62)}\nMB: game ${MB(heap)}  larder ${MB(larder)}  pictures ${MB(s.pictures)}  shapes ${MB(s.shapes)}  sounds ${MB(window.gnarlSounds)}  most ${MB(M.worst)}\n${window.gnarlShaders ? gnarlShaders.warm.size + gnarlShaders.made + gnarlShaders.ready : 0} shaders  ${etc}  ${c.width}x${c.height}${typeof tight !== 'undefined' && tight.n ? ' tight ' + tight.n : ''}  v ${gnarlVersion.slice(0, 6)}`;
  }, 500);
}
