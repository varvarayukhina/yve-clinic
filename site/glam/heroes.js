// Три первых экрана на выбор: A — зоны лица, C — направления с фото. B (мех) рисует fur.js.
const CATALOG = window.CATALOG || [];
const rub = n => n.toLocaleString('ru-RU') + ' ₽';
const esc = s => s.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const norm = s => s.toLowerCase().replaceAll('ё', 'е');
const isAddon = i => /(^|\s)1 (линия|единица)/i.test(i.n) || i.n.startsWith('Сыворотка');
const ALL = CATALOG.flatMap(c => c.items.map(i => ({ ...i, cat: c.id })));

/* ---------- A. Зоны лица: процедуры, в описании которых зона упоминается ---------- */
const ZONES = {
  hair: ['Волосы', /кож[аи] головы|волосист|hair/, 'epilyaciya'],
  forehead: ['Лоб и межбровье', /лоб|межбров|мимич/],
  eyes: ['Вокруг глаз', /глаз|век|периорб/],
  skin: ['Тон и рельеф кожи', /пигмент|тон кожи|ровный тон|пор[ыа]|сияни|акне|рубц|рельеф/],
  lips: ['Губы', /губ/],
  oval: ['Овал лица', /овал|подбород|лифтинг|smas|подтяж/],
  neck: ['Шея и декольте', /(?:^|[^а-я])ше[яеию]|декольт/],
};
const sheet = document.querySelector('.hero-a .sheet');
const zoneButtons = document.querySelectorAll('.zones button');
zoneButtons.forEach(b => b.setAttribute('aria-pressed', 'false'));
document.querySelector('.zones').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const [name, rx, skip] = ZONES[b.dataset.zone];
  const hits = ALL.filter(i => i.cat !== skip && rx.test(norm(i.n + ' ' + i.d)));
  zoneButtons.forEach(z => z.setAttribute('aria-pressed', String(z === b)));
  sheet.querySelector('.sheet-body').innerHTML = `<h2>${name}</h2>` + (hits.length
    ? `<ul>${hits.slice(0, 6).map(i => `<li><span>${esc(i.n)}</span><b>${rub(i.p)}</b></li>`).join('')}</ul>`
    : '<p>В прайсе нет процедур с этой зоной в описании — спросите врача на консультации.</p>')
    + '<p class="note">Что подойдёт именно вам, врач решит на консультации: 40 минут, 4 000 ₽.</p>';
  sheet.hidden = false;
});
sheet.querySelector('.x').addEventListener('click', () => {
  sheet.hidden = true;
  zoneButtons.forEach(z => z.setAttribute('aria-pressed', 'false'));
});

/* ---------- C. Направления: справа — что входит, процедуры и цены; сами переключаются каждые 4,5 с, пока не тронули ---------- */
const links = [...document.querySelectorAll('.c-list a')];
const panel = document.querySelector('.c-panel');
const itemsOf = a => ALL.filter(i => a.dataset.cats.split(' ').includes(i.cat) && !isAddon(i));
links.forEach(a => {
  const items = itemsOf(a);
  if (items.length) a.querySelector('small').textContent = 'от ' + rub(Math.min(...items.map(i => i.p)));
});
let cur = 0, timer = 0;
const show = i => {
  cur = i;
  links.forEach((a, k) => a.classList.toggle('on', k === i));
  const a = links[i], items = itemsOf(a);
  panel.innerHTML = `<h2>${a.firstChild.textContent}</h2><p class="what">${esc(a.dataset.desc)}</p>
    <ul>${items.slice(0, 5).map(it => `<li><span>${esc(it.n)}</span><b>${rub(it.p)}</b></li>`).join('')}</ul>
    <a class="all" href="${a.href}">Все цены направления — ${items.length}&nbsp;→</a>`;
};
show(0);
links.forEach((a, i) => ['mouseenter', 'focus'].forEach(ev => a.addEventListener(ev, () => { clearInterval(timer); show(i); })));
// на телефоне наведения нет: первое касание показывает направление, второе — открывает цены
links.forEach((a, i) => a.addEventListener('click', e => {
  if (matchMedia('(hover: none)').matches && cur !== i) { e.preventDefault(); clearInterval(timer); show(i); }
}));
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => show((cur + 1) % links.length), 4500);

/* ---------- D. Запотевшее зеркало: палец выводит подпись YVE, запотевание стирается и медленно возвращается ---------- */
(() => {
  const hero = document.querySelector('.hero-d');
  const canvas = hero && hero.querySelector('.fog');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const img = hero.querySelector('.d-photo');
  const hint = hero.querySelector('.d-hint');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const K = 4; // маска запотевания в 4 раза мельче экрана — края стёртого выходят мягкими
  const fog = document.createElement('canvas'), mask = document.createElement('canvas');
  const f = fog.getContext('2d'), m = mask.getContext('2d');
  let W = 0, H = 0, dpr = 1, last = null, visible = true, raf = 0;

  function build() {
    W = hero.clientWidth; H = hero.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = fog.width = Math.round(W * dpr); canvas.height = fog.height = Math.round(H * dpr);
    mask.width = Math.ceil(W / K); mask.height = Math.ceil(H / K);
    // запотевание: то же фото, размытое и высветленное, как у object-fit: cover; 50% 30%
    // как у .d-photo: object-fit: contain, прижато к низу; по бокам — тот же бежевый фон
    // на телефоне (≤760 px) — как object-fit: cover; 50% 18%
    const narrow = W <= 760;
    const k = (narrow ? Math.max : Math.min)(W / img.naturalWidth, H / img.naturalHeight), iw = img.naturalWidth * k, ih = img.naturalHeight * k;
    f.setTransform(dpr, 0, 0, dpr, 0, 0);
    f.fillStyle = '#e5c3a2';
    f.fillRect(0, 0, W, H);
    f.filter = 'blur(22px) saturate(.55) brightness(1.18)';
    f.drawImage(img, (W - iw) * .5, narrow ? (H - ih) * .18 : H - ih, iw, ih);
    f.filter = 'none';
    f.fillStyle = 'rgba(250, 244, 238, .52)';
    f.fillRect(0, 0, W, H);
    // капли конденсата
    for (let i = 0, n = (W * H) / 900; i < n; i++) {
      const x = Math.random() * W, y = Math.random() * H, r = Math.random() < .93 ? .6 + Math.random() * 1.6 : 2 + Math.random() * 4;
      f.fillStyle = 'rgba(255, 255, 255, .55)';
      f.beginPath(); f.arc(x, y, r, 0, 7); f.fill();
      f.fillStyle = 'rgba(120, 90, 80, .18)';
      f.beginPath(); f.arc(x + r * .35, y + r * .45, r * .7, 0, 7); f.fill();
    }
    m.globalCompositeOperation = 'source-over';
    m.fillStyle = '#000';
    m.fillRect(0, 0, mask.width, mask.height);
    draw();
  }

  function wipe(x0, y0, x1, y1, r = 46) {
    const d = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(1, Math.ceil(d / (r / 3)));
    m.globalCompositeOperation = 'destination-out';
    for (let s = 0; s <= steps; s++) {
      const x = (x0 + (x1 - x0) * s / steps) / K, y = (y0 + (y1 - y0) * s / steps) / K, rr = r / K;
      const g = m.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(.6, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      m.fillStyle = g;
      m.beginPath(); m.arc(x, y, rr, 0, 7); m.fill();
    }
    start();
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(fog, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(mask, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-over';
  }

  // зеркало запотевает обратно: примерно за 15 секунд
  function tick() {
    m.globalCompositeOperation = 'source-over';
    m.fillStyle = 'rgba(0, 0, 0, .005)';
    m.fillRect(0, 0, mask.width, mask.height);
    draw();
    raf = visible && !document.hidden ? requestAnimationFrame(tick) : 0;
  }
  const start = () => { if (!raf && visible) raf = requestAnimationFrame(tick); };

  // подпись YVE пальцем: точки берём из той же линии, что в заставке старой главной
  function signature() {
    const svg = hero.querySelector('.d-sig'), paths = [...svg.querySelectorAll('path')];
    const sc = Math.min(W * (W <= 760 ? .8 : .5) / 163, H * .42 / 124), ox = (W - 163 * sc) / 2, oy = H * (W <= 760 ? .3 : .38) - 124 * sc / 2;
    const pts = paths.map(p => { const L = p.getTotalLength(), n = Math.ceil(L / 1.5); return Array.from({ length: n + 1 }, (_, i) => p.getPointAtLength(L * i / n)); });
    let pi = 0, i = 0, prev = null;
    const step = () => {
      for (let k = 0; k < 6 && pi < pts.length; k++) {
        const q = pts[pi][i], x = ox + q.x * sc, y = oy + q.y * sc;
        if (prev) wipe(prev.x, prev.y, x, y, Math.max(16, sc * 5.5)); else wipe(x, y, x, y, Math.max(16, sc * 5.5));
        prev = { x, y };
        if (++i >= pts[pi].length) { pi++; i = 0; prev = null; }
      }
      if (pi < pts.length) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  hero.addEventListener('pointermove', e => {
    if (!e.isPrimary || !W || e.target.closest('.d-foot, .bar')) { last = null; return; }
    const b = hero.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    if (last) wipe(last.x, last.y, x, y);
    last = { x, y };
    hint.classList.add('gone');
  }, { passive: true });
  ['pointerleave', 'pointercancel', 'pointerup'].forEach(t => hero.addEventListener(t, () => { last = null; }, { passive: true }));
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(hero);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });

  img.decode().then(() => {
    build();
    let size = `${W}x${H}`;
    new ResizeObserver(() => { if (`${hero.clientWidth}x${hero.clientHeight}` !== size) { build(); size = `${W}x${H}`; } }).observe(hero);
    if (!reduce) setTimeout(signature, 500);
    start();
  }, err => console.error('Фото для зеркала не загрузилось:', err));
})();
