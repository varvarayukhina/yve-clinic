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

/* ---------- C. Направления: «от … ₽», фото меняется под строкой; сами — каждые 3,5 с, пока не тронули ---------- */
const links = [...document.querySelectorAll('.c-list a')];
const photos = [...document.querySelectorAll('.c-photos img')];
links.forEach(a => {
  const items = ALL.filter(i => a.dataset.cats.split(' ').includes(i.cat) && !isAddon(i));
  if (items.length) a.querySelector('small').textContent = 'от ' + rub(Math.min(...items.map(i => i.p)));
});
let cur = 0, timer = 0;
const show = i => {
  cur = i;
  links.forEach((a, k) => a.classList.toggle('on', k === i));
  photos.forEach((p, k) => p.classList.toggle('on', k === i));
};
links.forEach((a, i) => ['mouseenter', 'focus'].forEach(ev => a.addEventListener(ev, () => { clearInterval(timer); show(i); })));
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => show((cur + 1) % links.length), 3500);
