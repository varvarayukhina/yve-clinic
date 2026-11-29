// Мех из настоящей фотографии леопардовой шубы. WebGL2 сминает ворс по ходу руки:
// под пальцем или курсором шерсть тянется и ложится, приглаженная полоса блестит,
// потом за несколько секунд поднимается обратно. В покое мех чуть дышит.
// Без WebGL2 остаётся та же фотография фоном .hero — просто без поглаживания.
(() => {
  const canvas = document.querySelector('.fur');
  const hint = document.querySelector('.fur-hint');
  const gl = canvas && canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false });
  if (!gl) { if (hint) hint.hidden = true; return; }
  const hero = canvas.parentElement;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const CELL = 10;      // шаг сетки смятия, px
  const R = 70;         // радиус «ладони», px
  const MAX = 22;       // наибольший сдвиг ворса, px
  const RELAX = 1.8;    // сек: за это время смятие ослабевает в e раз

  const VS = `#version 300 es
  in vec2 pos; out vec2 uv;
  void main() { uv = vec2(pos.x, -pos.y) * .5 + .5; gl_Position = vec4(pos, 0, 1); }`;
  const FS = `#version 300 es
  precision highp float;
  in vec2 uv; out vec4 o;
  uniform sampler2D photo, flow;
  uniform vec2 res, scale, offset; uniform float time, sway, maxD;
  vec3 at(vec2 p) { return texture(photo, (p / res - .5) * scale + .5 + offset).rgb; }
  void main() {
    vec4 f = texture(flow, uv);
    vec2 d = (f.rg * 2. - 1.) * maxD;
    vec2 p = uv * res;
    vec2 s = sway * vec2(sin(p.y * .011 + time * .9) + sin(p.x * .007 - time * .6),
                         cos(p.x * .010 - time * .8) + sin(p.y * .008 + time * .5));
    vec2 disp = d + s;
    // ворс тянется за рукой: несколько выборок вдоль сдвига дают «прочёсанные» пряди
    vec3 c = vec3(0);
    for (int i = 0; i < 5; i++) c += at(p - disp * mix(1., .3, float(i) / 4.));
    c /= 5.;
    // приглаженный мех ровнее отражает свет
    c = mix(c, c * 1.16 + .035, f.b * .85);
    o = vec4(c, 1);
  }`;
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  try {
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) {
    console.error('Мех WebGL2 не запустился:', err);
    if (hint) hint.hidden = true;
    return;
  }
  gl.useProgram(prog);
  gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'pos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = name => gl.getUniformLocation(prog, name);
  const U = { res: u('res'), scale: u('scale'), offset: u('offset'), time: u('time'), sway: u('sway'), maxD: u('maxD') };
  gl.uniform1i(u('photo'), 0);
  gl.uniform1i(u('flow'), 1);
  gl.uniform1f(U.maxD, MAX);

  const texture = unit => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return t;
  };
  const photoTex = texture(0);
  const flowTex = texture(1);

  let W = 0, H = 0, gw = 0, gh = 0, imgW = 1, imgH = 1;
  let VX, VY, SH, bytes, raf = 0, last = null, visible = true, active = false, lastT = 0, drawn = false;

  function resize() {
    W = hero.clientWidth; H = hero.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.res, W, H);
    // как background-size: cover
    const k = Math.max(W / imgW, H / imgH);
    gl.uniform2f(U.scale, W / (imgW * k), H / (imgH * k));
    gl.uniform2f(U.offset, 0, 0);
    gw = Math.ceil(W / CELL) + 1; gh = Math.ceil(H / CELL) + 1;
    VX = new Float32Array(gw * gh); VY = new Float32Array(gw * gh); SH = new Float32Array(gw * gh);
    bytes = new Uint8Array(gw * gh * 4);
    upload();
    frame(performance.now());
  }

  function upload() {
    for (let i = 0, j = 0; i < VX.length; i++, j += 4) {
      bytes[j] = (VX[i] / MAX * .5 + .5) * 255;
      bytes[j + 1] = (VY[i] / MAX * .5 + .5) * 255;
      bytes[j + 2] = SH[i] * 255;
      bytes[j + 3] = 255;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
  }

  // Смять ворс вдоль отрезка от прошлой точки к текущей
  function comb(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
    if (len < .5) return;
    const ux = dx / len, uy = dy / len, push = Math.min(1, len / 12);
    const steps = Math.ceil(len / (R / 4));
    for (let s = 1; s <= steps; s++) {
      const cx = x0 + dx * s / steps, cy = y0 + dy * s / steps;
      const c0 = Math.max(0, Math.floor((cx - R) / CELL)), c1 = Math.min(gw - 1, Math.ceil((cx + R) / CELL));
      const r0 = Math.max(0, Math.floor((cy - R) / CELL)), r1 = Math.min(gh - 1, Math.ceil((cy + R) / CELL));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const d = Math.hypot(c * CELL - cx, r * CELL - cy);
        if (d >= R) continue;
        const f = (1 - d / R) ** 2 * push / steps * 4, i = r * gw + c;
        VX[i] = Math.max(-MAX, Math.min(MAX, VX[i] + ux * MAX * f));
        VY[i] = Math.max(-MAX, Math.min(MAX, VY[i] + uy * MAX * f));
        SH[i] = Math.min(1, SH[i] + f * .9);
      }
    }
    active = true;
    start();
  }

  function frame(now) {
    const dt = Math.min(.1, (now - (lastT || now)) / 1000);
    lastT = now;
    if (active) {
      const k = Math.exp(-dt / RELAX);
      let left = 0;
      for (let i = 0; i < VX.length; i++) {
        VX[i] *= k; VY[i] *= k; SH[i] *= k;
        left = Math.max(left, Math.abs(VX[i]) + Math.abs(VY[i]));
      }
      if (left < .05) { VX.fill(0); VY.fill(0); SH.fill(0); active = false; }
      upload();
    }
    gl.uniform1f(U.time, now / 1000);
    gl.uniform1f(U.sway, motion.matches ? 0 : 1.4);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!drawn) {
      drawn = true;
      if (gl.getError() === gl.NO_ERROR) canvas.classList.add('ready');
      else { console.error('Мех WebGL2: ошибка отрисовки'); return; }
    }
    raf = visible && !document.hidden && (active || !motion.matches) ? requestAnimationFrame(frame) : 0;
  }
  const start = () => { if (!raf && W) { lastT = 0; raf = requestAnimationFrame(frame); } };

  hero.addEventListener('pointermove', e => {
    if (!e.isPrimary || !W) return;
    if (e.target.closest('.hero-band')) { last = null; return; }
    const b = hero.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    if (last) comb(last.x, last.y, x, y);
    last = { x, y };
    if (hint) hint.classList.add('gone');
  }, { passive: true });
  ['pointerleave', 'pointercancel', 'pointerup'].forEach(t => hero.addEventListener(t, () => { last = null; }, { passive: true }));

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(hero);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
  motion.addEventListener('change', start);

  // Первый показ: невидимая рука проводит по меху волной — видно, что он живой
  function demo() {
    const t0 = performance.now(), dur = 1400;
    let px = W * .05, py = H * .75;
    const move = now => {
      const t = Math.min(1, (now - t0) / dur);
      const x = W * (.05 + .9 * t), y = H * (.75 - .5 * t) + Math.sin(t * Math.PI * 2) * H * .08;
      comb(px, py, x, y);
      px = x; py = y;
      if (t < 1) requestAnimationFrame(move);
    };
    requestAnimationFrame(move);
  }

  const img = new Image();
  img.src = innerWidth > 900 ? '../img/fur-leopard.webp' : '../img/fur-leopard-m.webp';
  img.decode().then(() => {
    imgW = img.naturalWidth; imgH = img.naturalHeight;
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    resize();
    let size = `${W}x${H}`;
    new ResizeObserver(() => {
      if (`${hero.clientWidth}x${hero.clientHeight}` === size) return;
      resize(); size = `${W}x${H}`;
    }).observe(hero);
    if (!motion.matches) setTimeout(demo, 500);
  }, err => console.error('Фото меха не загрузилось:', err));
})();
