// Пушистый леопард: десятки тысяч ворсинок на WebGL2. Курсор или палец приглаживает мех по ходу движения,
// приглаженное место блестит иначе и за несколько секунд медленно поднимается обратно.
// Без WebGL2 остаётся обычная леопардовая подложка .hero.
(() => {
  const cv = document.querySelector('.fur');
  const gl = cv && cv.getContext('webgl2', { antialias: true, premultipliedAlpha: true });
  const hint = document.querySelector('.fur-hint');
  if (!gl) { if (hint) hint.hidden = true; return; }
  const hero = cv.parentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TILE = 520; // как background-size у .hero, чтобы ворс совпадал с подложкой
  const PALETTE = [[227, 178, 124], [191, 122, 68], [58, 33, 22]]; // цвета leopard-plush.svg
  const R = 64; // радиус «ладони», px

  const VS = `#version 300 es
  in vec2 corner; in vec2 root; in float len; in vec3 col; in float ang;
  uniform vec2 res; uniform float width;
  out vec3 vCol; out float vSide;
  void main() {
    vec2 dir = vec2(cos(ang), sin(ang)), perp = vec2(-dir.y, dir.x);
    vec2 p = root + dir * corner.x * len + perp * corner.y * width * (1.0 - corner.x * .65) * .5;
    gl_Position = vec4(p / res * 2.0 - 1.0, 0, 1) * vec4(1, -1, 1, 1);
    float sheen = cos(ang + 2.3) * .5 + .5;          // свет сверху слева
    vCol = col * (.68 + .5 * sheen) * (.82 + .32 * corner.x); // кончики светлее
    vSide = corner.y;
  }`;
  const FS = `#version 300 es
  precision mediump float;
  in vec3 vCol; in float vSide; out vec4 o;
  void main() { float a = 1.0 - smoothstep(.55, 1.0, abs(vSide)); o = vec4(min(vCol, 1.0) * a, a); }`;

  const shader = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const attr = (name, size, data, divisor, usage = gl.STATIC_DRAW) => {
    const buf = gl.createBuffer(), loc = gl.getAttribLocation(prog, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(loc, divisor);
    return buf;
  };
  attr('corner', 2, new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]), 0);
  const uRes = gl.getUniformLocation(prog, 'res'), uWidth = gl.getUniformLocation(prog, 'width');

  let W = 0, H = 0, cols = 0, rows = 0, gap = 5, N = 0;
  let X, Y, A, A0, angBuf, raf = 0, last = null;
  const img = new Image();
  img.src = 'leopard-plush.svg';

  function build() {
    W = hero.clientWidth; H = hero.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(uRes, W, H);

    const pc = document.createElement('canvas');
    pc.width = W; pc.height = H;
    const p = pc.getContext('2d', { willReadFrequently: true });
    for (let y = 0; y < H; y += TILE) for (let x = 0; x < W; x += TILE) p.drawImage(img, x, y, TILE, TILE);
    const px = p.getImageData(0, 0, W, H).data;

    gap = W < 700 ? 4.5 : 5;
    gl.uniform1f(uWidth, gap * .62);
    cols = Math.ceil(W / gap) + 1; rows = Math.ceil(H / gap) + 1; N = cols * rows;
    X = new Float32Array(N); Y = new Float32Array(N); A = new Float32Array(N); A0 = new Float32Array(N);
    const root = new Float32Array(N * 2), len = new Float32Array(N), col = new Float32Array(N * 3);
    for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
      const x = c * gap + (Math.random() - .5) * gap, y = r * gap + (Math.random() - .5) * gap;
      X[i] = root[i * 2] = x; Y[i] = root[i * 2 + 1] = y;
      // мех растёт вниз-вправо, с мягкими завитками
      A0[i] = A[i] = 1.95 + Math.sin(x * .011 + y * .004) * .35 + Math.sin(y * .02) * .15 + (Math.random() - .5) * .35;
      len[i] = gap * 2.2 + Math.random() * gap * 1.4;
      const k = (Math.min(H - 1, Math.max(0, Math.round(y))) * W + Math.min(W - 1, Math.max(0, Math.round(x)))) * 4;
      let best = PALETTE[0], bd = Infinity;
      for (const pc of PALETTE) {
        const d = (px[k] - pc[0]) ** 2 + (px[k + 1] - pc[1]) ** 2 + (px[k + 2] - pc[2]) ** 2;
        if (d < bd) { bd = d; best = pc; }
      }
      const v = .92 + Math.random() * .16;
      col[i * 3] = best[0] / 255 * v; col[i * 3 + 1] = best[1] / 255 * v; col[i * 3 + 2] = best[2] / 255 * v;
    }
    attr('root', 2, root, 1);
    attr('len', 1, len, 1);
    attr('col', 3, col, 1);
    angBuf = attr('ang', 1, A, 1, gl.DYNAMIC_DRAW);
    draw();
  }

  function draw() {
    gl.bindBuffer(gl.ARRAY_BUFFER, angBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, A);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);
  }

  const diff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

  // Пригладить мех вдоль отрезка от прошлой точки к текущей
  function brush(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, dist = Math.hypot(dx, dy);
    if (dist < .5) return;
    const dir = Math.atan2(dy, dx), push = Math.min(1, dist / 14);
    const steps = Math.ceil(dist / (R / 3));
    for (let s = 1; s <= steps; s++) {
      const cx = x0 + dx * s / steps, cy = y0 + dy * s / steps;
      const c0 = Math.max(0, Math.floor((cx - R) / gap)), c1 = Math.min(cols - 1, Math.ceil((cx + R) / gap));
      const r0 = Math.max(0, Math.floor((cy - R) / gap)), r1 = Math.min(rows - 1, Math.ceil((cy + R) / gap));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const i = r * cols + c, d = Math.hypot(X[i] - cx, Y[i] - cy);
        if (d < R) A[i] -= diff(A[i], dir) * (1 - d / R) ** 2 * push * .85;
      }
    }
    if (!raf) raf = requestAnimationFrame(tick);
  }

  // Мех медленно поднимается обратно; когда всё улеглось — перерисовка останавливается
  function tick() {
    let moving = false;
    for (let i = 0; i < N; i++) {
      const d = diff(A0[i], A[i]);
      if (d > .004 || d < -.004) { A[i] += d * .018; moving = true; } else A[i] = A0[i];
    }
    draw();
    raf = moving ? requestAnimationFrame(tick) : 0;
  }

  hero.addEventListener('pointermove', e => {
    if (!N || e.target.closest('.tag')) { last = null; return; }
    const b = hero.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    if (last) brush(last.x, last.y, x, y);
    last = { x, y };
    if (hint) hint.classList.add('gone');
  });
  ['pointerleave', 'pointercancel', 'pointerup'].forEach(t => hero.addEventListener(t, () => { last = null; }));

  // Первый показ: невидимая ладонь проводит по меху волной — видно, что он живой
  function demo() {
    const t0 = performance.now(), dur = 1500;
    let px = W * .04, py = H * .8;
    const move = now => {
      const t = Math.min(1, (now - t0) / dur);
      const x = W * (.04 + .92 * t), y = H * (.8 - .55 * t) + Math.sin(t * Math.PI * 2) * H * .1;
      brush(px, py, x, y);
      px = x; py = y;
      if (t < 1) requestAnimationFrame(move);
    };
    requestAnimationFrame(move);
  }

  let built = '';
  const sizeKey = () => `${hero.clientWidth}x${Math.round(hero.clientHeight / 40)}`;
  img.decode().then(() => {
    built = sizeKey();
    build();
    if (!reduce) setTimeout(demo, 400);
    new ResizeObserver(() => { if (sizeKey() !== built) { built = sizeKey(); build(); } }).observe(hero);
  }, err => console.error('Мех не загрузился:', err));
})();
