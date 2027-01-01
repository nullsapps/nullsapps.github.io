/* The logos, drawn live from text characters. Pass one picks a character for
   every cell from the logo's outline and the moving surface; pass two prints
   them. Touch and scrolling push waves through the surface. */
(() => {
  "use strict";
  const canvas = document.getElementById("field"), trip = document.getElementById("trip");
  if (!canvas || !trip) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const view = canvas.parentElement;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const GLYPHS = " .:*[]=^\"',_/\\-+";

  /* ---- Moving between the two apps ----
     `want` is where the page or the finger is, from 0 (Lineup) to 1 (NullSign).
     `pos` is what's drawn: it chases `want` without ever changing speed suddenly. */
  const apps = [...document.querySelectorAll("[data-app]")], names = [...document.querySelectorAll("[data-go]")], row = document.getElementById("names");
  let want = 0, aim = 0, pos = 0, speed = 0, visible = true, shown = -1, gliding = false, drag = null, centre = [0, 0];
  const stop = i => trip.offsetTop + i * (trip.offsetHeight - view.offsetHeight);
  const readScroll = () => { const r = trip.getBoundingClientRect(); if (!drag?.on) want = clamp(-r.top / Math.max(1, r.height - view.offsetHeight)); visible = r.bottom > 0; };
  const go = (i, quick) => {
    quick ||= still.matches;
    // From the app source the page really has to scroll. Between the apps the view never leaves the screen, so only the drawing moves
    if (!quick && scrollY > stop(1) + 4) return scrollTo({ top: stop(i), behavior: "smooth" });
    gliding = !quick; want = i; if (quick) { aim = pos = i; speed = 0; }
    scrollTo({ top: stop(i), behavior: "instant" });
  };
  const advance = dt => {
    if (still.matches) { pos = aim = want; speed = 0; return; }
    const w = drag?.on ? 34 : gliding ? 7.6 : 15;
    aim = drag?.on ? want : aim + (want - aim) * (1 - Math.exp(-w * dt));
    const x = pos - aim, k = (speed + w * x) * dt, e = Math.exp(-w * dt); pos = aim + (x + k) * e; speed = (speed - w * k) * e;
    if (Math.abs(pos - want) < .0003 && Math.abs(speed) < .003) { pos = aim = want; speed = 0; gliding = false; }
  };
  const measure = () => { centre = names.map(n => n.offsetLeft + n.offsetWidth / 2); drawn = null; };
  let drawn = null;
  const showApp = p => {
    if (p === drawn) return;
    drawn = p;
    const t = clamp(p), on = t > .5 ? 1 : 0;
    row.style.transform = `translate3d(${(-(centre[0] * (1 - p) + centre[1] * p)).toFixed(2)}px,0,0)`;
    names.forEach((n, i) => { const lit = i ? t : 1 - t; n.style.opacity = (.3 + .7 * lit).toFixed(3); n.style.transform = `scale(${(.8 + .2 * lit).toFixed(4)})`; });
    apps.forEach((a, i) => { const far = i ? 1 - t : t; a.style.opacity = (1 - smooth(.04, .54, far)).toFixed(3); a.style.transform = `translate3d(${((i - p) * 72).toFixed(2)}px,0,0)`; });
    if (on === shown) return;
    shown = on;
    document.documentElement.dataset.active = on ? "nullsign" : "lineup";
    apps.forEach((a, i) => a.inert = i !== on);
    names.forEach((n, i) => n.setAttribute("aria-current", String(i === on)));
  };
  names.forEach((n, i) => n.addEventListener("click", () => go(i)));
  const fromHash = () => { const i = ["#lineup", "#nullsign"].indexOf(location.hash); if (i >= 0) go(i, true); };
  // One turn of a mouse wheel, or one push on a trackpad, moves one stop: Lineup, NullSign, app source
  let wheelAt = 0, movedAt = -1e4, size0 = 0, sum = 0;
  addEventListener("wheel", e => {
    if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY) || document.querySelector("dialog[open]")) return;
    e.preventDefault();
    const now = performance.now(), d = e.deltaY * (e.deltaMode ? 30 : 1), fresh = now - wheelAt > 140 || Math.abs(d) > size0 * 1.6; wheelAt = now; size0 = Math.abs(d);
    if (now - movedAt < (fresh ? 420 : 1100)) { sum = 0; return; }
    sum = Math.sign(d) === Math.sign(sum) ? sum + d : d; if (Math.abs(sum) < 24) return;
    const stops = [stop(0), stop(1), document.documentElement.scrollHeight - innerHeight];
    const next = d > 0 ? stops.findIndex(s => s > scrollY + 8) : stops.findLastIndex(s => s < scrollY - 8); sum = 0;
    if (next < 0) return;
    movedAt = now; if (next < 2) go(next); else scrollTo({ top: stops[2], behavior: still.matches ? "instant" : "smooth" });
  }, { passive: false });
  // A sideways swipe carries the logos along with the finger, and lets go at the speed it was moving
  view.addEventListener("touchstart", e => { const t = e.touches[0]; if (drag?.on) return; drag = e.touches.length === 1 && scrollY < stop(1) + 4 ? { x: t.clientX, y: t.clientY, on: false } : null; }, { passive: true });
  view.addEventListener("touchmove", e => {
    if (!drag) return;
    const t = e.touches[0], x = t.clientX, dx = x - drag.x, dy = t.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      drag = { on: true, x, from: pos, was: pos, at: e.timeStamp, v: 0 }; finger = null; gliding = false; aim = pos;
    }
    const p = drag.from - (x - drag.x) / (view.clientWidth * .82), dt = (e.timeStamp - drag.at) / 1000;
    want = p < 0 ? p * .22 : p > 1 ? 1 + (p - 1) * .22 : p;
    if (dt > 0) { drag.v += ((want - drag.was) / dt - drag.v) * (1 - Math.exp(-dt / .04)); drag.was = want; drag.at = e.timeStamp; }
  }, { passive: true });
  const letGo = e => { if (!drag?.on) { drag = null; return; } const v = e.timeStamp - drag.at > 90 ? 0 : drag.v, i = Math.abs(v) > .45 ? +(v > 0) : +(want > .5); drag = null; go(i); };
  for (const k of ["touchend", "touchcancel"]) view.addEventListener(k, letGo, { passive: true });
  addEventListener("scroll", readScroll, { passive: true });
  addEventListener("hashchange", fromHash);
  let finger = null;
  readScroll(); aim = pos = want; measure(); showApp(pos); fromHash();
  new ResizeObserver(measure).observe(row);

  /* ---- A still version for window titles, and for browsers without WebGL2 ---- */
  const LOOK = [["#fc3345"], ["#3f83ff", "#2fdcb5"]];
  let sheet = null;
  const still2D = (el, app, w, h, across, fine = 4.2) => {
    const d = Math.min(devicePixelRatio || 1, 3), c = Math.round(fine * d), r = Math.round(c * 1.2), fs = c / .602, x = el.getContext("2d"), n = sheet.width;
    el.width = Math.round(w * d); el.height = Math.round(h * d); el.style.width = w + "px"; el.style.height = h + "px";
    x.font = `600 ${fs}px ui-monospace, "SF Mono", Menlo, "Cascadia Mono", Consolas, monospace`; x.textAlign = "center";
    const near = (i, j, k) => { const q = sheet.data[(clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)) * 4 + k] / 255 * 2 - 1; return 12 * q / Math.max(1 - Math.abs(q), .004); };
    const at = (u, v, k) => { const X = (u / 200 + .5) * n - .5, Y = (v / 200 + .5) * n - .5, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j; return (near(i, j, k) * (1 - a) + near(i + 1, j, k) * a) * (1 - b) + (near(i, j + 1, k) * (1 - a) + near(i + 1, j + 1, k) * a) * b; };
    const s = across / w / d, W = el.width, H = el.height;
    // The logo is cut to its exact outline, however few characters fit inside it
    const ink = document.createElement("canvas"); ink.width = W; ink.height = H; const y = ink.getContext("2d"), px = y.createImageData(W, H), fill = y.createImageData(W, H), rgb = LOOK[app].map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
    for (let j = 0, o = 0; j < H; j++) for (let i = 0; i < W; i++, o += 4) { const u = (i + .5 - W / 2) * s, v = (j + .5 - H / 2) * s, q = at(u, v, app), cover = clamp(.5 - q / s); if (!cover) continue; const c = rgb[app && at(u, v, 2) < 0 ? 1 : 0]; for (let k = 0; k < 3; k++) { px.data[o + k] = c[k]; fill.data[o + k] = c[k]; } px.data[o + 3] = cover * 255; fill.data[o + 3] = cover * (q > -1.3 ? 235 : 74); }
    y.font = x.font; y.textAlign = "center"; y.fillStyle = "#fff";
    for (let j = 0; j * r < H; j++) for (let i = 0; i * c < W; i++) {
      const X = (i + .5) * c, Y = (j + .5) * r, q = at((X - W / 2) * s, (Y - H / 2) * s, app), m = (i + 2 * (j % 2)) % 4;
      if (q < r * s) y.fillText(m === 0 ? "[" : m === 2 ? "]" : "*", X, Y + fs * .35);
      if (q > r * s * .6) { const t = Math.exp(-q / 26) * (.5 + .5 * Math.sin(q * .62)); if (i % 2) continue; x.globalAlpha = .1 + .6 * t; x.fillStyle = LOOK[app][0]; x.fillText(t > .2 ? ":" : ".", X, Y + fs * .35); }
    }
    const solid = document.createElement("canvas"); solid.width = W; solid.height = H; const z = solid.getContext("2d");
    z.putImageData(px, 0, 0); y.globalCompositeOperation = "source-in"; y.drawImage(solid, 0, 0); z.putImageData(fill, 0, 0);
    x.globalAlpha = 1; x.drawImage(solid, 0, 0); x.drawImage(ink, 0, 0);
    x.globalAlpha = 1; x.globalCompositeOperation = "destination-in"; const fade = x.createLinearGradient(0, 0, el.width, 0); fade.addColorStop(0, "transparent"); fade.addColorStop(.3, "#000"); if (el.dataset.both) { fade.addColorStop(.7, "#000"); fade.addColorStop(1, "transparent"); } x.fillStyle = fade; x.fillRect(0, 0, el.width, el.height); x.globalCompositeOperation = "source-over";
  };
  const marks = () => document.querySelectorAll("[data-mark]").forEach(el => still2D(el, +el.dataset.mark, 210, 138, 168, 3.4));
  let flat = null;
  const drawFlat = () => { if (!flat || !sheet) return; const r = hole.getBoundingClientRect(), h = Math.max(120, r.height), w = Math.min(r.width, h * 1.5); still2D(flat, shown, w, h, Math.max(122, 104 * w / h)); };
  const hole = document.getElementById("hole");

  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  const plain = () => {
    canvas.hidden = true; flat = document.createElement("canvas"); flat.dataset.both = "1"; hole.append(flat);
    let was = -1, then = performance.now();
    const loop = now => { requestAnimationFrame(loop); advance(Math.min(.05, (now - then) / 1000)); then = now; showApp(pos); if (shown !== was) { was = shown; drawFlat(); } flat.style.opacity = smooth(.06, .9, Math.abs(clamp(pos) * 2 - 1)).toFixed(3); };
    new ResizeObserver(() => { readScroll(); if (shown >= 0) drawFlat(); }).observe(hole); requestAnimationFrame(loop);
  };

  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D shape, wave; uniform vec2 res, cell, mid, grid; uniform float unit, front, span, time, born; uniform vec2 dir;
vec2 apart;
float un(float v) { v = v * 2. - 1.; return 12. * v / max(1. - abs(v), .004); }
// Height of the moving surface at a pixel
float lift(vec2 p) { return texture(wave, p / res).r; }
float pass(vec2 w) { return smoothstep(-span, span, front - dot(w, dir)); }
// Distance to the outline, in logo units; the two logos melt into each other where the wave passes.
// "apart" keeps the distance to each logo by itself
float dist(vec2 p, out float g) {
  vec2 w = (p - mid) * unit; float h = lift(p); w += h * .28 * vec2(sin(w.y * .09 + time), cos(w.x * .09 - time));
  g = pass(w); vec2 q = vec2(w.x, -w.y) / 200. + .5, c = clamp(q, .002, .998); vec4 t = texture(shape, c);
  apart = vec2(un(t.r), un(t.g)) + length(q - c) * 200. - h * .55; return mix(apart.x, apart.y, g); }
float rnd(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
  const VERT = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.), 0, 1); }`;
  // One texel per character: the one leaving and the one arriving, how far along that is, how bright, how white.
  // Nothing switches on the spot: each character fades into the next
  const PICK = HEAD + `uniform sampler2D old; uniform float dt, cut; out vec4 o;
void main() {
  vec2 id = floor(gl_FragCoord.xy), p = (id + .5) * cell; float g, a; float d = dist(p, g); vec2 two = max(apart, 0.); float c = cell.y * unit, h = lift(p);
  vec2 n = normalize(vec2(dist(p + vec2(cell.x, 0), a) - dist(p - vec2(cell.x, 0), a), dist(p + vec2(0, cell.y), a) - dist(p - vec2(0, cell.y), a)) / cell + 1e-5);
  float k = 0., lit = 0., white = 0., r = rnd(id);
  float x = mod(id.x + 2. * mod(id.y, 2.), 4.);
  float edge = .62 * mix(cell.x * unit, c, abs(n.y));
  if (d < -edge) { k = x < .5 ? 4. : x > 1.5 && x < 2.5 ? 5. : 3.; lit = .84 + .07 * sin(id.x * .11 + id.y * .07 - time * .8) + h * .045; white = clamp(h * .07, 0., .45); }
  else if (d < edge) {
    vec2 m = abs(n); float s = d / edge;
    if (m.y > .88) k = n.y > 0. ? (s > .35 ? 11. : s > -.3 ? 6. : 3.) : (s > .35 ? 8. : s > -.3 ? 7. : 3.);
    else if (m.x > .93) k = n.x < 0. ? 4. : 5.;
    else k = s < -.55 ? 3. : n.x * n.y > 0. ? 13. : 12.;
    float sweep = .5 + .5 * dot(n, vec2(cos(time * .5 + 1.9), sin(time * .5 + 1.9))); lit = 1.; white = .18 + .72 * sweep * sweep; }
  else {
    // Rings of dots travelling out from the logo
    vec2 rings = (.5 + .5 * sin(two * .62 - time * 1.35)) * exp(-two / 30.); float v = mix(rings.x, rings.y, g) + max(h, 0.) * .085 + max(-h, 0.) * .03;
    k = v > .2 ? 2. : 1.; if (mod(id.x, 2.) > .5) k = v > .42 ? 2. : 0.;
    lit = .07 + .62 * v; white = clamp(h * .06 - .1, 0., .5); }
  // First drawing: types itself outward from the middle
  float when = length((p - mid) * unit) / 150. + r * .16, on = smoothstep(when, when + .03, born); if (on < .5 && born > when - .12 && d < 4.) { k = 1. + floor(r * 14.); lit = .35; on = 1.; }
  vec4 m = texelFetch(old, ivec2(id), 0); float code = floor(m.r * 255. + .5), arriving = mod(code, 16.), leaving = floor(code / 16.), b = min(1., m.g + dt / .17);
  if (k == leaving && k != arriving) { leaving = arriving; arriving = k; b = 1. - b; }
  else if (k != arriving && b >= 1.) { leaving = arriving; arriving = k; b = 0.; }
  vec2 to = vec2(clamp(lit * on, 0., 1.), white), gap = to - m.ba, by = gap * (1. - exp(-dt * 13.)); by = sign(gap) * max(abs(by), min(abs(gap), vec2(1. / 255.)));
  o = cut > .5 ? vec4(k * 17. / 255., 1., to) : vec4((leaving * 16. + arriving) / 255., b, m.ba + by); }`;
  const PRINT = HEAD + `uniform sampler2D page, type; uniform vec2 glyph; uniform float count; uniform vec3 colA, colB, colDot; out vec4 o;
vec3 lin(vec3 c) { return c * c; }
void main() {
  vec2 p = gl_FragCoord.xy, id = floor(p / cell); vec3 c = vec3(0); float g; float d = dist(p, g);
  vec2 w = (p - mid) * unit; vec4 t = texture(shape, clamp(vec2(w.x, -w.y) / 200. + .5, .002, .998)); float dot1 = un(t.b); vec3 base = mix(colA, mix(colB, colDot, smoothstep(1.2, -.4, dot1)), g);
  // Each character is taller than its row, so look at the rows above and below too
  for (int j = -1; j <= 1; j++) { vec2 q = id + vec2(0, j); vec4 m = texelFetch(page, ivec2(clamp(q, vec2(0), grid - 1.)), 0); float code = floor(m.r * 255. + .5), k = mod(code, 16.);
    vec2 l = p - (q + .5) * cell; l.y = glyph.y * .5 - l.y; l.x += cell.x * .5; if (l.y < 0. || l.y >= glyph.y) continue;
    float ink = texelFetch(type, ivec2(int(k) * int(glyph.x) + int(l.x), int(l.y)), 0).r;
    if (m.g < .999) ink = mix(texelFetch(type, ivec2(int(floor(code / 16.)) * int(glyph.x) + int(l.x), int(l.y)), 0).r, ink, smoothstep(0., 1., m.g));
    c += lin(mix(base, vec3(1., .96, .96), m.a)) * ink * m.b * m.b; }
  // The logo's true shape, faint behind the characters
  float up = smoothstep(.2, 1., born);
  c += lin(base) * (.05 * smoothstep(.5, -.5, d) + .0075 * exp(-max(d, 0.) / 12.)) * up;
  c += vec3(.0016, .0016, .002); c = sqrt(c); o = vec4(c + (rnd(p) - .5) / 255., 1); }`;
  const program = f => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); } return { p, u };
  };
  const texture = (unit, filter) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of ["MIN_FILTER", "MAG_FILTER"]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], filter); for (const k of ["WRAP_S", "WRAP_T"]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], gl.CLAMP_TO_EDGE); return t; };

  let pick, print, tShape, tWave, pages, tType, turn = 0, cut = 1, W, H, cw, chh, gw, gh, cols, rows, gx, gy, hgt, vel, out, unit, mid, css = 1, ready = false, clock = 0, covered = 0, started = 0, last = 0, left = 0;
  const build = image => {
    pick = program(PICK); print = program(PRINT);
    tShape = texture(0, gl.LINEAR); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, image);
    tWave = texture(1, gl.LINEAR); pages = [0, 1].map(() => ({ tex: texture(2, gl.NEAREST), fbo: gl.createFramebuffer() })); tType = texture(3, gl.NEAREST); W = 0; size();
  };
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 3), w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const nw = Math.round(w * d), nh = Math.round(h * d); css = d;
    // Whole pixels per character keeps every letter sharp
    const cwide = w < 720 ? Math.max(4.2 * d, 8) : Math.max(5.4 * d, 7);
    if (nw !== W || nh !== H) {
      canvas.width = W = nw; canvas.height = H = nh; cw = Math.round(cwide); chh = Math.round(cw * 1.2); cols = Math.ceil(W / cw); rows = Math.ceil(H / chh);
      // Print the alphabet once, in the device's own coding font
      gw = cw; gh = chh * 2; const a = document.createElement("canvas"); a.width = gw * GLYPHS.length; a.height = gh; const x = a.getContext("2d"), fs = cw / .602; x.fillStyle = "#000"; x.fillRect(0, 0, a.width, a.height); x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "alphabetic"; x.font = `600 ${fs}px ui-monospace, "SF Mono", Menlo, "Cascadia Mono", Consolas, monospace`;
      [...GLYPHS].forEach((g, i) => { x.save(); x.beginPath(); x.rect(i * gw, 0, gw, gh); x.clip(); x.fillText(g, (i + .5) * gw, gh / 2 + fs * (g === "*" ? .36 : .34)); x.restore(); });
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tType); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, a);
      gl.activeTexture(gl.TEXTURE2); cut = 1;
      for (const g of pages) { gl.bindTexture(gl.TEXTURE_2D, g.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, g.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, g.tex, 0); }
      const s = w < 720 ? 7 : 10; gx = Math.ceil(w / s) + 2; gy = Math.ceil(h / s) + 2; hgt = new Float32Array(gx * gy); vel = new Float32Array(gx * gy); out = new Float32Array(gx * gy);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tWave); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, gx, gy, 0, gl.RED, gl.FLOAT, null);
    }
    const r = hole.getBoundingClientRect(), v = canvas.getBoundingClientRect(), pad = .68;
    // The bigger logo is 81 units across and 78 tall
    const fit = Math.max(81 / (r.width * pad), 78 / (r.height * (w < 720 ? .84 : .72)), 81 / 430) / d;
    // Nudged so every Lineup bar (21.65 apart) starts on the middle of a row and all three look the same
    unit = 21.65 / chh / Math.max(1, Math.floor(21.65 / chh / fit)); mid = [(r.left + r.width / 2 - v.left) * d, H - (r.top + r.height / 2 - v.top) * d]; mid[1] = (Math.round((mid[1] + 8.3 / unit) / chh - .5) + .5) * chh - 8.3 / unit;
  };
  const step = dt => {
    if (finger) { const i0 = finger.x * (gx - 1), j0 = finger.y * (gy - 1), R = 3.4; for (let j = Math.max(1, Math.floor(j0 - 9)); j <= Math.min(gy - 2, j0 + 9); j++) for (let i = Math.max(1, Math.floor(i0 - 9)); i <= Math.min(gx - 2, i0 + 9); i++) { const q = ((i - i0) ** 2 + (j - j0) ** 2) / (R * R); if (q < 5) { const o = j * gx + i, g = Math.exp(-q); vel[o] += (10 * g - hgt[o]) * 240 * g * dt; vel[o] *= 1 - 5 * g * dt; } } }
    const C = 560 * dt, damp = Math.exp(-1.5 * dt), K = 6 * dt;
    for (let j = 1; j < gy - 1; j++) for (let i = 1, o = j * gx + 1; i < gx - 1; i++, o++) vel[o] = (vel[o] + (hgt[o - 1] + hgt[o + 1] + hgt[o - gx] + hgt[o + gx] - 4 * hgt[o]) * C * .5 - hgt[o] * K) * damp;
    for (let o = 0; o < hgt.length; o++) hgt[o] = clamp(hgt[o] + vel[o] * dt, -9, 9);
  };
  const draw = (now, p) => {
    const dt = Math.min(.05, (now - last) / 1000 || .016); left = Math.min(left + dt, .05); while (left >= 1 / 120) { step(1 / 120); left -= 1 / 120; }
    const tall = W < H, t = clamp(p), dir = tall ? [.34, -.94] : [.95, -.3], wu = W * unit, hu = H * unit, spanU = 46;
    // The front starts and ends just outside the logo, wherever that sits on screen
    const far = 58 + spanU, front = -far + 2 * far * t, swell = still.matches ? 0 : 5.5 * Math.sin(Math.PI * t) ** 2;
    const time = still.matches ? 2 : clock, sx = wu / (gx - 1), sy = hu / (gy - 1), mx = mid[0] * unit, my = mid[1] * unit;
    if (swell < .001) out.set(hgt); else for (let j = 0, o = 0; j < gy; j++) for (let i = 0; i < gx; i++, o++) { const x = i * sx - mx, y = j * sy - my, f = (x * dir[0] + y * dir[1] - front) / 26; out[o] = hgt[o] + swell * Math.exp(-f * f); }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tWave); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gx, gy, gl.RED, gl.FLOAT, out);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tShape); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tType); gl.activeTexture(gl.TEXTURE2);
    const born = still.matches ? 2 : (now - started) / 1000 * .95;
    const common = P => { gl.useProgram(P.p); const u = P.u; gl.uniform1i(u.shape, 0); gl.uniform1i(u.wave, 1); gl.uniform2f(u.res, W, H); gl.uniform2f(u.cell, cw, chh); gl.uniform2f(u.mid, mid[0], mid[1]); gl.uniform2f(u.grid, cols, rows); gl.uniform1f(u.unit, unit); gl.uniform1f(u.front, front); gl.uniform1f(u.span, spanU); gl.uniform1f(u.time, time % 1000); gl.uniform1f(u.born, born); gl.uniform2fv(u.dir, dir); return u; };
    const from = pages[turn], onto = pages[turn ^= 1];
    gl.bindTexture(gl.TEXTURE_2D, from.tex); gl.bindFramebuffer(gl.FRAMEBUFFER, onto.fbo); gl.viewport(0, 0, cols, rows); const v = common(pick); gl.uniform1i(v.old, 2); gl.uniform1f(v.dt, dt); gl.uniform1f(v.cut, still.matches ? 1 : cut); cut = 0; gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, onto.tex); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); const u = common(print); gl.uniform1i(u.page, 2); gl.uniform1i(u.type, 3); gl.uniform2f(u.glyph, gw, gh); gl.uniform3f(u.colA, .99, .2, .27); gl.uniform3f(u.colB, .16, .47, 1.); gl.uniform3f(u.colDot, .16, .86, .68); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const tick = now => {
    requestAnimationFrame(tick); if (!ready || document.hidden) { last = now; return; }
    advance(Math.min(.05, (now - last) / 1000)); showApp(pos);
    // Nothing is drawn while the field is off screen or a window covers it
    const gap = Math.min(.05, (now - last) / 1000); covered = document.querySelector("dialog[open]") ? covered + gap : 0;
    if (visible && covered < .5) { clock += gap; draw(now, pos); }
    last = now;
  };
  const move = e => { if (drag?.on) return; const r = canvas.getBoundingClientRect(); finger = { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height }; };
  view.addEventListener("pointermove", move, { passive: true }); view.addEventListener("pointerdown", move, { passive: true });
  view.addEventListener("touchmove", e => move(e.touches[0]), { passive: true });
  for (const k of ["pointerleave", "touchend", "touchcancel"]) view.addEventListener(k, () => { finger = null; }, { passive: true });
  view.addEventListener("pointerup", e => { if (e.pointerType !== "mouse") finger = null; });
  const image = new Image();
  const begin = () => { try { build(image); ready = true; } catch (error) { console.error(error); ready = false; plain(); } };
  image.onload = () => {
    const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = c.height = image.width; x.drawImage(image, 0, 0); sheet = x.getImageData(0, 0, c.width, c.height); marks();
    if (!gl) return plain();
    begin(); started = performance.now(); requestAnimationFrame(tick); }; image.onerror = () => { canvas.hidden = true; addEventListener("scroll", () => { pos = want; showApp(pos); }, { passive: true }); }; image.src = canvas.dataset.shapes;
  new ResizeObserver(() => { if (ready) size(); readScroll(); }).observe(view); new ResizeObserver(() => { if (ready) size(); }).observe(hole); document.fonts?.ready.then(() => { if (ready) size(); });
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); ready = false; }); canvas.addEventListener("webglcontextrestored", begin);
})();
