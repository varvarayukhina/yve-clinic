// Леопардовый плюш: срезы объёма ворса просчитываются от кончиков к корням.
(() => {
  const canvas = document.querySelector('.fur');
  if (!canvas) return;
  const hero = canvas.parentElement;
  const hint = hero.querySelector('.fur-hint');
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, stencil: false
  });
  if (!gl) {
    if (hint) hint.hidden = true;
    return;
  }

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const TILE = 520;
  const FIBER_SIZE = 512;
  const FIBER_REPEAT = 230;
  const BRUSH_RADIUS = 73;
  const RELAX_TIME = 5500;

  const vertexSource = `#version 300 es
  out vec2 uv;
  void main() {
    vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
    uv = vec2(p.x, 1.0 - p.y);
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  }`;

  const fragmentSource = `#version 300 es
  precision highp float;
  in vec2 uv;
  out vec4 color;
  uniform sampler2D coat, fibers, flow, groom;
  uniform vec2 size;
  uniform float time, tile, fiberRepeat, pixelSize;
  const int SHELLS = 48;
  const vec3 HALF = vec3(-.36, -.40, .84);

  void main() {
    vec2 p = uv * size;
    vec4 comb = texture(flow, uv);
    vec2 brushed = (comb.rg * 255.0 - 128.0) / 127.0;
    float laid = comb.b;
    vec4 tuftMap = texture(groom, uv);
    vec2 nap = tuftMap.rg * 2.0 - 1.0;
    vec2 across = vec2(-nap.y, nap.x);
    float tuft = tuftMap.b * 2.0 - 1.0;
    float diffuse = tuftMap.a;
    vec2 lean = nap * (1.0 - laid) + brushed * 1.16;
    vec2 curl = across * ((1.4 + tuft * 2.3) * (1.0 - laid));
    float lengthPx = (15.3 + tuft * 6.6) * (1.0 - laid * .20);
    float wave = sin(time * 1.08 + dot(p, vec2(.012, .009)));
    float sway = wave * .86 * min(time * 2.0, 1.0) * (1.0 - laid);
    vec2 lift = vec2(-2.35, 3.4) + across * sway;
    vec2 taper = lean * lengthPx + curl;

    // Интегрируем только видимую часть объёма. Маска хранит профиль,
    // разброс высоты и цвет отдельных волокон.
    float remaining = 1.0;
    float depth = 0.0, variation = 0.0, glint = 0.0;
    vec2 meanRoot = vec2(0.0);
    float edge = max(.13, pixelSize * .24);
    for (int i = 0; i < SHELLS; ++i) {
      float h = (float(SHELLS - i) - .5) / float(SHELLS);
      vec2 root = p - h * (lift + h * taper);
      vec4 fiber = textureLod(fibers, root / fiberRepeat, 0.0);
      float tip = .47 + .53 * fiber.g;
      float radius = .60 - .40 * h;
      float coverage = 1.0 - smoothstep(radius - edge, radius + edge, fiber.r);
      float opacity = coverage * clamp((tip - h) * 21.0, 0.0, 1.0) * .76;
      float weight = remaining * opacity;
      depth += h * weight;
      variation += fiber.b * weight;
      glint += fiber.a * weight;
      meanRoot += root * weight;
      remaining *= 1.0 - opacity;
      if (remaining < .025) break;
    }

    float fill = max(1.0 - remaining, .001);
    float h = depth / fill;
    vec2 root = mix(p, meanRoot / fill, fill);
    vec2 dye = root + across * (2.4 * tuft);
    vec3 pigment = texture(coat, dye / tile).rgb;
    vec3 dyeEdge = texture(coat, (dye + lean * (2.0 + (1.0 - h) * 5.0)) / tile).rgb;
    pigment = mix(pigment, dyeEdge, .19);

    // Более высокие волокна перехватывают свет, идущий сбоку.
    vec2 towardLight = vec2(-.65, -.76) * (2.3 + 4.0 * (1.0 - h));
    vec4 blocker = texture(fibers, (root + towardLight) / fiberRepeat);
    float occlusion = (1.0 - blocker.r) * smoothstep(h - .08, h + .14, .47 + .53 * blocker.g);
    float shadow = smoothstep(.20, .90, h);
    float clumpShade = .92 + .12 * tuft;
    float fiberTone = variation / fill;
    float rootShade = (.39 + .68 * shadow) * clumpShade;
    vec3 tangent = normalize(vec3(lean * (.36 + h * 1.20) + across * (.11 * tuft), .82 - laid * .25));
    float alignment = dot(tangent, HALF);
    float spec = max(0.0, 1.0 - alignment * alignment);
    spec *= spec;
    spec *= spec;
    float filament = glint / fill;
    float spun = (.39 + .61 * shadow) * (.53 + .47 * filament);
    float rim = (1.0 - diffuse) * (1.0 - diffuse) * (.22 + .78 * h);
    vec3 lit = pigment * (rootShade * (.77 + .64 * diffuse * (1.0 - .31 * occlusion)) * (.79 + .38 * fiberTone));
    lit += vec3(1.0, .88, .72) * ((.16 + .092 * laid) * spec * spun + .060 * rim * fill);
    lit *= 1.0 + laid * .13;
    vec3 undercoat = pigment * (.45 + .28 * diffuse);
    vec2 vignette = (uv - vec2(.37, .34)) * vec2(.85, 1.0);
    float softbox = 1.05 - .35 * dot(vignette, vignette) + .05 * (1.0 - uv.y);
    color = vec4(mix(undercoat, lit, fill) * softbox, 1.0);
  }`;

  const image = new Image();
  let program, uniforms, vao, coatTexture, fiberTexture, flowTexture, groomTexture;
  let width = 0, height = 0, columns = 0, rows = 0, flowData, flowBytes;
  let visible = false, ready = false, dirty = true, raf = 0;
  let lastFrame = 0, clock = 0, lastStroke = -Infinity, flowTime = 0;
  let visibleTime = 0, demoDone = motion.matches, demoPoint = null;
  let lastPointer = null, contact = null, overCard = false, pending = [];
  let quality = 1, frameSum = 0, frameCount = 0;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const error = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(error);
    }
    return shader;
  }

  function createProgram() {
    const vertex = compile(gl.VERTEX_SHADER, vertexSource);
    let fragment;
    let result;
    try {
      fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
      result = gl.createProgram();
      gl.attachShader(result, vertex);
      gl.attachShader(result, fragment);
      gl.linkProgram(result);
      if (!gl.getProgramParameter(result, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(result));
      }
      return result;
    } catch (error) {
      if (result) gl.deleteProgram(result);
      throw error;
    } finally {
      gl.deleteShader(vertex);
      if (fragment) gl.deleteShader(fragment);
    }
  }

  function texture(unit, repeat, mipmap) {
    const target = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, target);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return target;
  }

  // Прерывистая маска корней. У каждого волокна свой радиус,
  // длина, оттенок и блик на выпуклой стороне.
  function fiberMask() {
    let state = 987654321;
    function random() {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    }
    const n = FIBER_SIZE;
    const data = new Uint8Array(n * n * 4);
    data.fill(255);
    for (let i = 0; i < 37000; i++) {
      const x = random() * n;
      const y = random() * n;
      const radius = 1.55 + random() * 1.19;
      const tip = Math.round(255 * (.16 + .84 * random()));
      const tone = Math.round(255 * random());
      for (let j = Math.ceil(y - radius); j <= y + radius; j++) {
        for (let k = Math.ceil(x - radius); k <= x + radius; k++) {
          const dx = (k - x) / radius;
          const dy = (j - y) / radius;
          const distance = dx * dx + dy * dy;
          const index = ((j & (n - 1)) * n + (k & (n - 1))) * 4;
          if (distance >= 1 || distance * 255 >= data[index]) continue;
          data[index] = Math.round(distance * 255);
          data[index + 1] = tip;
          data[index + 2] = tone;
          data[index + 3] = Math.round(255 * Math.max(0, 1 - Math.abs(dx + .32)));
        }
      }
    }
    return data;
  }

  function initialize() {
    program = createProgram();
    gl.useProgram(program);
    uniforms = Object.fromEntries(
      ['coat', 'fibers', 'flow', 'groom', 'size', 'time', 'tile', 'fiberRepeat', 'pixelSize']
        .map(name => [name, gl.getUniformLocation(program, name)])
    );
    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const albedo = document.createElement('canvas');
    albedo.width = albedo.height = TILE * 2;
    albedo.getContext('2d').drawImage(image, 0, 0, albedo.width, albedo.height);
    coatTexture = texture(0, true, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, albedo);
    gl.generateMipmap(gl.TEXTURE_2D);
    fiberTexture = texture(1, true, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, FIBER_SIZE, FIBER_SIZE, 0,
      gl.RGBA, gl.UNSIGNED_BYTE, fiberMask());
    gl.uniform1i(uniforms.coat, 0);
    gl.uniform1i(uniforms.fibers, 1);
    gl.uniform1i(uniforms.flow, 2);
    gl.uniform1i(uniforms.groom, 3);
    gl.uniform1f(uniforms.tile, TILE);
    gl.uniform1f(uniforms.fiberRepeat, FIBER_REPEAT);
    ready = dirty = true;
    schedule();
  }

  function resizeBackingStore() {
    const budget = width < 700 ? 520000 : 1450000;
    const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(budget / (width * height))) * quality;
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(uniforms.pixelSize, width / canvas.width);
  }

  // Плавный рисунок прядей и освещение складок считаются при изменении размера.
  function groomMap() {
    const data = new Uint8Array(columns * rows * 4);
    for (let y = 0, i = 0; y < rows; y++) {
      const py = (y + .5) * height / rows;
      const offset = 19 * Math.sin(py * .013);
      for (let x = 0; x < columns; x++, i += 4) {
        const px = (x + .5) * width / columns;
        const u = px + offset;
        const v = py + 21 * Math.sin(px * .010);
        const fold = .015 * u - .019 * v + 1.1 * Math.sin(.007 * u + .014 * v);
        const lock = .045 * u - .035 * v + 1.4 * Math.sin(.023 * u + .044 * v);
        const small = .087 * u + .063 * v + 1.3 * Math.sin(lock);
        const tuft = .54 * Math.sin(lock) + .25 * Math.sin(small) + .21 * Math.sin(fold);
        const angle = 1.12 + .60 * Math.sin(fold) + .43 * Math.sin(lock) + .13 * Math.sin(small);
        const nx = -.40 * Math.cos(fold) - .18 * Math.cos(lock) + .10 * Math.cos(small);
        const ny = .38 * Math.cos(fold) + .24 * Math.cos(lock) - .16 * Math.cos(small);
        const light = (.45 - .60 * nx - .66 * ny) / Math.hypot(nx, ny, 1);
        data[i] = Math.round(127.5 * (1 + Math.cos(angle)));
        data[i + 1] = Math.round(127.5 * (1 + Math.sin(angle)));
        data[i + 2] = Math.round(127.5 * (1 + tuft));
        data[i + 3] = Math.round(255 * Math.min(1, Math.max(0, light)));
      }
    }
    return data;
  }

  function rebuild(w, h) {
    width = w;
    height = h;
    const spacing = Math.max(8, width / 240, height / 180);
    columns = Math.ceil(width / spacing);
    rows = Math.ceil(height / spacing);
    flowData = new Float32Array(columns * rows * 3);
    flowBytes = new Uint8Array(columns * rows * 4);
    if (groomTexture) gl.deleteTexture(groomTexture);
    groomTexture = texture(3, false, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, columns, rows, 0,
      gl.RGBA, gl.UNSIGNED_BYTE, groomMap());
    if (flowTexture) gl.deleteTexture(flowTexture);
    flowTexture = texture(2, false, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, columns, rows, 0,
      gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.uniform2f(uniforms.size, width, height);
    lastStroke = -Infinity;
    lastPointer = demoPoint = null;
    quality = 1;
    frameSum = frameCount = 0;
    resizeBackingStore();
    uploadFlow();
  }

  function uploadFlow() {
    for (let i = 0, j = 0; i < flowData.length; i += 3, j += 4) {
      flowBytes[j] = Math.round(128 + 127 * flowData[i]);
      flowBytes[j + 1] = Math.round(128 + 127 * flowData[i + 1]);
      flowBytes[j + 2] = Math.round(255 * flowData[i + 2]);
    }
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, flowTexture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, columns, rows,
      gl.RGBA, gl.UNSIGNED_BYTE, flowBytes);
  }

  // Каждая ячейка получает направление ближайшей точки всего отрезка.
  function brush(from, to) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const distance = Math.hypot(dx, dy);
    if (distance < .75) return false;
    const dirX = dx / distance;
    const dirY = dy / distance;
    const radius = Math.min(BRUSH_RADIUS, width * .16);
    const reach = radius * radius;
    const cellW = width / columns;
    const cellH = height / rows;
    const x0 = Math.max(0, Math.floor((Math.min(from.x, to.x) - radius) / cellW));
    const y0 = Math.max(0, Math.floor((Math.min(from.y, to.y) - radius) / cellH));
    const x1 = Math.min(columns - 1, Math.floor((Math.max(from.x, to.x) + radius) / cellW));
    const y1 = Math.min(rows - 1, Math.floor((Math.max(from.y, to.y) + radius) / cellH));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = (x + .5) * cellW - from.x;
        const py = (y + .5) * cellH - from.y;
        const along = Math.max(0, Math.min(distance, px * dirX + py * dirY));
        const d2 = (px - dirX * along) ** 2 + (py - dirY * along) ** 2;
        if (d2 >= reach) continue;
        const falloff = 1 - d2 / reach;
        const weight = falloff * falloff * .79;
        const i = (y * columns + x) * 3;
        flowData[i] += (dirX - flowData[i]) * weight;
        flowData[i + 1] += (dirY - flowData[i + 1]) * weight;
        flowData[i + 2] += (1 - flowData[i + 2]) * weight;
      }
    }
    return true;
  }

  function updateFlow(now) {
    const wasCombed = lastStroke > -Infinity;
    if (wasCombed) {
      if (now - lastStroke > RELAX_TIME) {
        flowData.fill(0);
        lastStroke = -Infinity;
      } else {
        const decay = Math.exp(-(now - flowTime) / 1320);
        for (let i = 0; i < flowData.length; i++) flowData[i] *= decay;
      }
    }
    flowTime = now;
    let applied = false;
    for (const [from, to] of pending) applied = brush(from, to) || applied;
    pending = [];
    if (applied && hint && !hint.classList.contains('gone')) hint.classList.add('gone');
    if (!demoDone && visibleTime >= 400) {
      const t = Math.min(1, (visibleTime - 400) / 1150);
      const point = {
        x: width * (.06 + .88 * t),
        y: height * (width < 700
          ? .081 + .035 * Math.sin(t * Math.PI)
          : .77 + .12 * Math.sin(t * Math.PI) - .16 * t)
      };
      if (demoPoint) applied = brush(demoPoint, point) || applied;
      demoPoint = point;
      demoDone = t === 1;
    }
    if (applied) lastStroke = now;
    if (wasCombed || applied) uploadFlow();
  }

  function schedule() {
    if (!raf && ready && visible && !document.hidden) raf = requestAnimationFrame(draw);
  }

  function stop() {
    cancelAnimationFrame(raf);
    raf = lastFrame = frameSum = frameCount = 0;
    lastPointer = null;
    pending = [];
  }

  function draw(now) {
    raf = 0;
    if (!ready || !visible || document.hidden) return;
    if (dirty) {
      const w = hero.clientWidth;
      const h = hero.clientHeight;
      if (!w || !h) return;
      rebuild(w, h);
      dirty = false;
      lastFrame = 0;
    }
    if (lastFrame) {
      const dt = now - lastFrame;
      clock += Math.min(dt, 34) * .001;
      visibleTime += dt;
      frameSum += dt;
      frameCount++;
      // Снижаем разрешение, если видеокарта не успевает за экраном.
      if (frameCount >= 28) {
        const mobile = width < 700;
        if (frameSum / frameCount > (mobile ? 31 : 19.5) && quality > .50) {
          quality = Math.max(.50, quality * .82);
          resizeBackingStore();
        }
        frameSum = frameCount = 0;
      }
    }
    lastFrame = now;
    updateFlow(now);
    gl.uniform1f(uniforms.time, motion.matches ? 0 : clock);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!canvas.classList.contains('ready')) canvas.classList.add('ready');
    if (!motion.matches || lastStroke > -Infinity) schedule();
    else lastFrame = 0;
  }

  function pointerDown(event) {
    if (!event.isPrimary) return;
    contact = event.pointerId;
    overCard = Boolean(event.target.closest('.tag'));
    lastPointer = null;
    if (!overCard) pointerMove(event);
  }

  function pointerMove(event) {
    if (!event.isPrimary || !ready || !visible || !width || (contact === null && event.pointerType !== 'mouse')) return;
    if ((contact === event.pointerId && overCard) || event.target.closest('.tag')) {
      lastPointer = null;
      return;
    }
    const rect = hero.getBoundingClientRect();
    const samples = event.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [event]) {
      const point = { x: sample.clientX - rect.left, y: sample.clientY - rect.top };
      if (!lastPointer) lastPointer = point;
      if (Math.hypot(point.x - lastPointer.x, point.y - lastPointer.y) < .75) continue;
      pending.push([lastPointer, point]);
      lastPointer = point;
    }
    if (pending.length) schedule();
  }

  function pointerEnd(event) {
    if (!event.isPrimary) return;
    contact = null;
    overCard = false;
    lastPointer = null;
  }

  hero.addEventListener('pointerdown', pointerDown, { passive: true });
  hero.addEventListener('pointermove', pointerMove, { passive: true });
  hero.addEventListener('pointerleave', () => { lastPointer = null; }, { passive: true });
  window.addEventListener('pointerup', pointerEnd, { passive: true });
  window.addEventListener('pointercancel', pointerEnd, { passive: true });

  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) schedule();
    else stop();
  });
  intersection.observe(hero);
  const resize = new ResizeObserver(() => { dirty = true; schedule(); });
  resize.observe(hero);
  window.addEventListener('resize', () => { dirty = true; schedule(); }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else schedule();
  });
  motion.addEventListener('change', () => {
    if (motion.matches) demoDone = true;
    schedule();
  });

  function fallback(error) {
    stop();
    ready = false;
    canvas.classList.remove('ready');
    if (hint) hint.hidden = true;
    for (const target of [coatTexture, fiberTexture, flowTexture, groomTexture]) {
      if (target) gl.deleteTexture(target);
    }
    if (vao) gl.deleteVertexArray(vao);
    if (program) gl.deleteProgram(program);
    coatTexture = fiberTexture = flowTexture = groomTexture = vao = program = null;
    if (error) console.error('Не удалось запустить мех WebGL2:', error);
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    fallback();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (!image.naturalWidth) return;
    start();
  });

  function start() {
    try {
      initialize();
      if (hint) hint.hidden = false;
    } catch (error) {
      fallback(error);
    }
  }

  image.src = new URL('leopard-plush.svg', document.currentScript.src).href;
  image.decode().then(start, fallback);
})();
