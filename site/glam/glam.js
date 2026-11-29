// YVE, гламурные варианты: направления с поиском, зоны лица, программы, меню процедур, корзина визита,
// «+1 инвестиция в себя», печать чека, онлайн-запись и заявка на перезвон (как на основной главной).
const CONFIG = {
  booking: 'https://n1676841.yclients.ru/company/1501872/personal/menu?o=',
  phone: '+79919882299',
  lead: '', // адрес приёма заявок на перезвон (POST, FormData: name, phone); пусто — черновик, заявка никуда не уходит
};
const CATALOG = window.CATALOG || [];
const byId = Object.fromEntries(CATALOG.map(c => [c.id, c]));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => s.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const num = n => n.toLocaleString('ru-RU').replace(/\s/g, ' ');
const rub = n => num(n) + ' ₽';
const pr = new Intl.PluralRules('ru');
const procs = n => `${n} ${{ one: 'процедура', few: 'процедуры', many: 'процедур' }[pr.select(n)]}`;

// Направления — как на основной главной (assets/app.js)
const DIRS = [
  { name: 'Консультации', cats: ['konsultacii', 'kompleksy'] },
  { name: 'Инъекционная косметология', cats: ['botulinoterapiya', 'konturnaya-plastika', 'biorevitalizaciya', 'kollagenostimulyaciya'] },
  { name: 'Аппаратная косметология', cats: ['tulievyj-lazer', 'smas-lifting', 'igolchatyj-rf', 'bipolyarnyj-rf', 'monopolyarnyj-rf', 'fototerapiya', 'fotodinamicheskaya-terapiya'] },
  { name: 'Эстетика лица', cats: ['estetika-lica'] },
  { name: 'Трихология', cats: ['trihologiya'] },
  { name: 'Капельницы', cats: ['kapelnicy'] },
  { name: 'Лазерная эпиляция', cats: ['epilyaciya'] },
];
const placed = new Set(DIRS.flatMap(d => d.cats));
const rest = CATALOG.filter(c => !placed.has(c.id)).map(c => c.id);
if (rest.length) DIRS.push({ name: 'Другое', cats: rest });
const BRAND = { INMODE: 'InMode', LASEMD: 'LaseMD', MPT: 'MPT', XL: 'XL', RF: 'RF' };
const TITLE = { kompleksy: 'Программы сезона' };
const splitTitle = c => {
  const m = c.title.match(/^(.*?)\s*\(([^)]+)\)$/);
  const dev = m ? m[2].split(' ').map(w => BRAND[w] || w[0] + w.slice(1).toLowerCase()).join(' ') : '';
  return [TITLE[c.id] || (m ? m[1] : c.title), dev];
};
// «1 единица», «1 линия» и сыворотки-добавки — не процедуры, в «от … ₽» их не считаем
const isAddon = i => /(^|\s)1 (линия|единица)/i.test(i.n) || i.n.startsWith('Сыворотка');
const ITEMS = new Map(CATALOG.flatMap(c => c.items.map((it, i) => [`${c.id}:${i}`, it])));

const ICON_PLUS = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M9 3v12M3 9h12"/></svg>';
const ICON_CHECK = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9.5l4 4 8-9"/></svg>';
const ICON_X = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>';

/* ---------- Меню процедур ---------- */
const cart = new Set();
const tabs = document.querySelector('.tabs');
const list = document.querySelector('.menu-list');
const addBtn = id => {
  const on = cart.has(id);
  return `<button class="add" type="button" data-id="${id}" aria-pressed="${on}" aria-label="${on ? 'Убрать из визита' : 'Добавить в визит'}: ${esc(ITEMS.get(id).n)}">${on ? ICON_CHECK + 'В визите' : ICON_PLUS + 'В визит'}</button>`;
};
const renderDir = d => {
  list.innerHTML = d.cats.map(id => byId[id]).filter(Boolean).map(c => {
    const [base, dev] = splitTitle(c);
    return `<div class="cat"><h3>${esc(base)}</h3>${dev ? `<p class="cat-dev">Аппарат ${esc(dev)}</p>` : ''}<ul class="items">${c.items.map((it, i) => `
      <li class="item"><div class="item-main"><p class="item-name">${esc(it.n)}</p>${it.d ? `<p class="item-desc">${esc(it.d)}</p>` : ''}</div>
      <p class="item-meta"><span class="item-price">${rub(it.p)}</span><span class="item-time">${esc(it.t)}</span></p>${addBtn(`${c.id}:${i}`)}</li>`).join('')}</ul></div>`;
  }).join('');
};
tabs.innerHTML = DIRS.map((d, i) => `<button class="tab" type="button" aria-pressed="${i === 0}" data-dir="${i}">${d.name}</button>`).join('');
renderDir(DIRS[0]);
const pickDir = i => {
  tabs.querySelectorAll('.tab').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.dir === String(i))));
  renderDir(DIRS[i]);
};
tabs.addEventListener('click', e => {
  const t = e.target.closest('.tab');
  if (t) pickDir(t.dataset.dir);
});

/* ---------- Корзина ---------- */
const bag = document.querySelector('.bag');
const bagN = bag.querySelector('.bag-n');
const bagSr = bag.querySelector('[data-bag-sr]');
const toast = document.querySelector('.toast');
const total = () => [...cart].reduce((s, id) => s + ITEMS.get(id).p, 0);
const syncBag = () => {
  bagN.textContent = cart.size;
  bagSr.textContent = `в визите ${procs(cart.size)}`;
};
const toggle = (id, from) => {
  const it = ITEMS.get(id);
  if (cart.has(id)) {
    cart.delete(id);
    toast.textContent = `Убрано из визита: ${it.n}`;
  } else {
    cart.add(id);
    toast.textContent = `Добавлено в визит: ${it.n}. +1 инвестиция в себя`;
    if (from) burst(from);
  }
  document.querySelectorAll(`.add[data-id="${id}"]`).forEach(b => { b.outerHTML = addBtn(id); });
  syncBag();
};
document.addEventListener('click', e => {
  const b = e.target.closest('.add');
  if (b) toggle(b.dataset.id, b.getBoundingClientRect());
});

// «+1 инвестиция в себя»: надпись взлетает от кнопки, искры разлетаются, корзина подпрыгивает
function burst(r) {
  const x = r.left + r.width / 2, y = r.top;
  const label = Object.assign(document.createElement('span'), { className: 'burst', textContent: '+1 инвестиция в себя' });
  label.setAttribute('aria-hidden', 'true');
  document.body.append(label);
  const w = label.offsetWidth;
  const left = Math.min(Math.max(x - w / 2, 8), innerWidth - w - 8);
  label.animate(reduce
    ? [{ opacity: 0, translate: `${left}px ${y - 40}px` }, { opacity: 1, offset: .2 }, { opacity: 0, translate: `${left}px ${y - 40}px` }]
    : [
      { opacity: 0, translate: `${left}px ${y}px`, scale: .6 },
      { opacity: 1, translate: `${left}px ${y - 46}px`, scale: 1.06, offset: .25 },
      { opacity: 1, translate: `${left}px ${y - 64}px`, scale: 1, offset: .7 },
      { opacity: 0, translate: `${left}px ${y - 84}px`, scale: .96 },
    ], { duration: reduce ? 900 : 1300, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished.then(() => label.remove());
  if (reduce) return;
  for (let i = 0; i < 10; i++) {
    const s = Object.assign(document.createElement('span'), { className: 'spark' });
    s.setAttribute('aria-hidden', 'true');
    document.body.append(s);
    const a = Math.PI * (1.05 + i / 9 * .9 + (Math.random() - .5) * .12), d = 46 + Math.random() * 40;
    s.animate([
      { translate: `${x}px ${y + 10}px`, scale: 0, rotate: '45deg' },
      { translate: `${x + Math.cos(a) * d}px ${y + 10 + Math.sin(a) * d}px`, scale: 1, rotate: '135deg', offset: .5 },
      { translate: `${x + Math.cos(a) * d * 1.3}px ${y + 30 + Math.sin(a) * d}px`, scale: 0, rotate: '225deg' },
    ], { duration: 800 + Math.random() * 300, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished.then(() => s.remove());
  }
  bag.classList.remove('bump');
  void bag.offsetWidth;
  bag.classList.add('bump');
}

/* ---------- Ритуал ---------- */
const ritualForm = document.querySelector('.ritual-form');
const ritual = () => !ritualForm ? [] : [...ritualForm.querySelectorAll('fieldset')].map(f => {
  const input = f.querySelector('input:checked');
  return [f.querySelector('legend').textContent, input.closest('label').textContent.trim().toLowerCase()];
});

/* ---------- Панель «Ваш визит» ---------- */
const panel = document.querySelector('.bag-panel');
const body = panel.querySelector('.bag-body');
const renderPanel = () => {
  if (!cart.size) {
    body.innerHTML = `<div class="bag-empty"><p>В визите пока пусто. Добавьте процедуру из меню — или начните с консультации: врач подберёт план под вашу кожу.</p>
      <button class="btn btn-main" type="button" data-add-consult>${ICON_PLUS}Консультация — 4 000 ₽</button>
      <a class="btn btn-line" href="#procedury" data-close>Открыть меню процедур</a></div>`;
    return;
  }
  body.innerHTML = `<ul class="bag-items">${[...cart].map(id => {
    const it = ITEMS.get(id);
    return `<li><span>${esc(it.n)}</span><span class="p">${rub(it.p)}</span><button class="x" type="button" data-remove="${id}" aria-label="Убрать: ${esc(it.n)}">${ICON_X}</button></li>`;
  }).join('')}</ul>
    <p class="bag-total"><span>Итого</span><span>${rub(total())}</span></p>
    <p class="bag-note">Цена предварительная: план процедур и итоговую стоимость врач подтвердит на консультации.</p>
    <button class="btn btn-main" type="button" data-checkout>Оформить визит</button>`;
};
document.addEventListener('click', e => {
  if (e.target.closest('[data-open-bag]')) { renderPanel(); panel.showModal(); }
});
panel.addEventListener('click', e => {
  if (e.target === panel || e.target.closest('[data-close]')) return panel.close();
  const rm = e.target.closest('[data-remove]');
  if (rm) { toggle(rm.dataset.remove); renderPanel(); return; }
  if (e.target.closest('[data-add-consult]')) {
    const id = [...ITEMS.keys()].find(k => /^Первичная консультация/.test(ITEMS.get(k).n));
    if (id && !cart.has(id)) toggle(id);
    renderPanel();
    return;
  }
  if (e.target.closest('[data-checkout]')) { panel.close(); printReceipt(); }
});

/* ---------- Чек на день для себя ---------- */
const printer = document.querySelector('.print');
const pre = printer.querySelector('.receipt');
const barcode = printer.querySelector('.barcode');
const actions = printer.querySelector('.print-actions');
const copyStatus = printer.querySelector('.copy-status');
let receiptText = '';
let typing = 0;

function receiptLines(W) {
  const line = ch => ch.repeat(W);
  const center = s => s.padStart(Math.floor((W + s.length) / 2)).padEnd(W).trimEnd();
  const wrap = s => s.split(' ').reduce((out, w) => {
    const last = out[out.length - 1];
    if (last && (last + ' ' + w).length <= W) out[out.length - 1] = last + ' ' + w;
    else out.push(w.length > W ? w.slice(0, W - 1) + '…' : w);
    return out;
  }, []);
  const row = (l, r) => {
    const ls = wrap(l), last = ls.pop(), dots = W - last.length - r.length - 2;
    return dots >= 1 ? [...ls, `${last} ${'.'.repeat(dots)} ${r}`] : [...ls, last, r.padStart(W)];
  };
  const now = new Date();
  const no = String(now.getHours()).padStart(2, '0') + String(now.getMinutes()).padStart(2, '0');
  return [
    center('YVE'),
    center('косметология · трихология'),
    center('Москва, ул. 1812 года, 8к1'),
    line('='),
    center('ЧЕК · ДЕНЬ ДЛЯ СЕБЯ'),
    ...row(`№ ${no}`, now.toLocaleDateString('ru-RU') + ' ' + now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })),
    line('-'),
    ...[...cart].flatMap(id => row(ITEMS.get(id).n.replace(/‑/g, '-'), num(ITEMS.get(id).p))),
    line('-'),
    ...(ritual().length ? [...ritual().flatMap(([k, v]) => row(k, v)), line('-')] : []),
    ...row('ИТОГО', rub(total())),
    ...row('Инвестиций в себя', `+${cart.size}`),
    line('='),
    ...wrap('Цены предварительные: план процедур врач подтвердит на консультации.'),
    '',
    ...wrap('Основательница и главный врач').map(center),
    center('Алина Андреевна Исмаилова'),
    '',
    center('Спасибо, что выбрали себя'),
  ];
}

function drawBarcode(seed) {
  let x = 0, s = seed, bars = '';
  while (x < 118) {
    s = (s * 9301 + 49297) % 233280;
    const w = 1 + (s % 3);
    if ((s >> 3) % 2) bars += `<rect x="${x}" y="0" width="${w}" height="28" fill="#1d1714"/>`;
    x += w + 1;
  }
  barcode.innerHTML = bars;
}

function printReceipt() {
  const W = innerWidth < 360 ? 24 : innerWidth < 420 ? 27 : 30;
  receiptText = receiptLines(W).join('\n');
  pre.textContent = '';
  barcode.classList.remove('on');
  actions.hidden = true;
  copyStatus.textContent = '';
  printer.showModal();
  drawBarcode(Date.now() % 233280);
  const done = () => {
    printer.classList.remove('is-printing');
    barcode.classList.add('on');
    actions.hidden = false;
  };
  if (reduce) { pre.textContent = receiptText; return done(); }
  printer.classList.add('is-printing');
  const t0 = performance.now(), dur = 3000; // печать за 3 секунды при любой длине чека
  cancelAnimationFrame(typing);
  const step = now => {
    const i = Math.min(receiptText.length, Math.ceil((now - t0) / dur * receiptText.length));
    pre.textContent = receiptText.slice(0, i);
    printer.scrollTop = printer.scrollHeight;
    if (i < receiptText.length) typing = requestAnimationFrame(step);
    else done();
  };
  typing = requestAnimationFrame(step);
}
printer.addEventListener('click', async e => {
  if (e.target === printer || e.target.closest('[data-close]')) {
    cancelAnimationFrame(typing);
    return printer.close();
  }
  if (e.target.closest('[data-copy]')) {
    try {
      await navigator.clipboard.writeText(receiptText);
      copyStatus.textContent = 'Чек скопирован — вставьте его в комментарий к записи';
    } catch (err) {
      console.error(err);
      copyStatus.textContent = 'Не получилось скопировать: выделите текст чека вручную';
    }
  }
});
printer.addEventListener('close', () => { cancelAnimationFrame(typing); printer.classList.remove('is-printing'); });

/* ---------- Направления: «от … ₽» из прайса; клик открывает направление в меню процедур ---------- */
const fromPrice = i => {
  const items = DIRS[i].cats.flatMap(id => byId[id]?.items || []).filter(it => !isAddon(it));
  return items.length ? 'от ' + rub(Math.min(...items.map(it => it.p))) : '';
};
document.querySelectorAll('.strip[data-dir]').forEach(a => {
  a.querySelector('.strip-price').textContent = fromPrice(a.dataset.dir);
  a.addEventListener('click', () => pickDir(a.dataset.dir));
});

/* ---------- Поиск по прайсу (как на основной главной): кириллица = латиница, «увеличение губ» найдёт губы ---------- */
const norm = s => s.toLowerCase().replaceAll('ё', 'е').replace(/[‐-―−]/g, '-');
const LAT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'iu', я: 'ia' };
const skel = s => [...s].map(ch => LAT[ch] ?? ch).join('').replace(/ph/g, 'f').replace(/x/g, 'ks').replace(/[cq]/g, 'k').replace(/w/g, 'v').replace(/y/g, 'i').replace(/[^a-z0-9]/g, '');
const SYN = { ботокс: 'ботулино', botox: 'ботулино', потлив: 'гипергидроз', потоотд: 'гипергидроз' };
const ALL = DIRS.flatMap(d => d.cats.map(id => byId[id]).filter(Boolean).flatMap(c => {
  const [base] = splitTitle(c);
  return c.items.map((it, i) => {
    const text = norm(`${it.n} ${it.d} ${c.title} ${base} ${d.name}`);
    return { id: `${c.id}:${i}`, it, base, q: text, sk: skel(text) };
  });
}));
const terms = q => norm(q).split(/[\s,.;:!?«»"]+/).filter(w => w.length > 1).map(w => {
  const stem = w.length > 5 ? w.slice(0, -2) : w.length > 3 ? w.slice(0, -1) : w;
  const syn = Object.entries(SYN).find(([k]) => stem.startsWith(k) || (stem.length > 3 && k.startsWith(stem)))?.[1];
  const sk = skel(w.length > 5 ? stem : w);
  return { stem, sk: sk.length > 2 ? sk : '', syn };
});
const search = q => {
  const t = terms(q);
  if (!t.length) return null;
  const score = ALL.map(a => t.filter(w => a.q.includes(w.stem) || (w.sk && a.sk.includes(w.sk)) || (w.syn && a.q.includes(w.syn))).length);
  const best = Math.max(...score);
  return best ? ALL.filter((_, k) => score[k] === best) : [];
};
const row = (id, sub) => {
  const it = ITEMS.get(id);
  return `<li class="hit"><span class="hit-name">${esc(it.n)}${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="hit-price">${rub(it.p)}</span>${addBtn(id)}</li>`;
};
const find = document.getElementById('find-q');
const found = document.querySelector('.find-results');
const runFind = () => {
  const raw = find.value.trim(), hits = search(raw);
  found.innerHTML = !hits ? '' : hits.slice(0, 6).map(h => row(h.id, h.base)).join('')
    + (hits.length > 6 ? `<li class="hit-more"><a class="link" href="../uslugi.html?q=${encodeURIComponent(raw)}">Показать все: ${hits.length}</a></li>` : '')
    + (!hits.length ? `<li class="hit-none">По запросу «${esc(raw)}» ничего нет. <button class="link" type="button" data-lead>Оставьте заявку</button> — подскажем.</li>` : '');
};
find.addEventListener('input', runFind);
document.querySelectorAll('.tag-q').forEach(b => b.addEventListener('click', () => { find.value = b.textContent; runFind(); }));

/* ---------- Зоны лица: процедуры, в тексте которых зона упоминается. Это навигация по прайсу, а не назначение ---------- */
const ZONES = {
  hair: ['Волосы', /кож[аи] головы|волосист|hair/, ['epilyaciya']],
  forehead: ['Лоб и межбровье', /лоб|межбров|мимич/],
  eyes: ['Вокруг глаз', /глаз|век|периорб/],
  skin: ['Тон и рельеф кожи', /пигмент|тон кожи|ровный тон|пор[ыа]|сияни|акне|рубц|рельеф/],
  lips: ['Губы', /губ/],
  oval: ['Овал лица', /овал|подбород|лифтинг|smas|подтяж/],
  neck: ['Шея и декольте', /ше[яи]|декольт/],
};
const zonePanel = document.querySelector('.zone-panel');
const showZone = key => {
  const [name, rx, skip = []] = ZONES[key];
  const ids = ALL.filter(a => !skip.includes(a.id.split(':')[0]) && rx.test(norm(`${a.it.n} ${a.it.d}`))).map(a => a.id);
  document.querySelectorAll('.zone').forEach(z => z.setAttribute('aria-pressed', String(z.dataset.zone === key)));
  zonePanel.innerHTML = `<h3>${name}</h3>` + (ids.length
    ? `<ul class="hits">${ids.slice(0, 8).map(id => row(id)).join('')}</ul>`
    : '<p>В прайсе нет процедур с этой зоной в описании — спросите врача на консультации.</p>');
};
document.querySelectorAll('.zone').forEach(z => z.addEventListener('click', () => showZone(z.dataset.zone)));
showZone('lips');

/* ---------- Программы сезона ---------- */
document.querySelectorAll('.offers[data-cat]').forEach(ul => {
  ul.innerHTML = (byId[ul.dataset.cat]?.items || []).map((it, i) => {
    const id = `${ul.dataset.cat}:${i}`;
    return `<li class="offer"><div><h3>${esc(it.n)}</h3><p>${esc(it.d)}</p></div><p class="offer-price">${rub(it.p)}<small>${esc(it.t)}</small></p>
      <div class="offer-actions">${addBtn(id)}<a class="link" href="${CONFIG.booking}" data-book data-svc="${esc(it.n)}">Записаться<span class="visually-hidden">: ${esc(it.n)}</span></a></div></li>`;
  }).join('');
});

/* ---------- Онлайн-запись YCLIENTS и заявка на перезвон в боковых панелях; «Назад» закрывает панель ---------- */
const closeIcon = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg>';
const phoneText = CONFIG.phone.replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/, '+7 ($1) $2-$3-$4');
const sidePanel = (cls, title, html) => {
  const d = document.createElement('dialog');
  d.className = 'bag-panel ' + cls;
  d.innerHTML = `<div class="panel-bar"><h2>${title}</h2><button class="x" type="button" data-close aria-label="Закрыть">${closeIcon}</button></div>${html}`;
  document.body.append(d);
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  d.addEventListener('close', () => { if (d.dataset.swap) delete d.dataset.swap; else if (history.state?.panel) history.back(); });
  return d;
};
const openSide = d => {
  const other = document.querySelector('dialog[open]');
  if (other) { other.dataset.swap = '1'; other.close(); } else history.pushState({ panel: 1 }, '');
  d.showModal();
};
addEventListener('popstate', () => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.swap = '1'; d.close(); }));

const book = sidePanel('book', 'Онлайн-запись', `<div class="book-body"><p class="book-wait">Загружаем онлайн-запись…</p><iframe title="Онлайн-запись YCLIENTS"></iframe></div>
  <p class="book-alt">Не загружается? <a class="link" href="${CONFIG.booking}" target="_blank" rel="noopener">Откройте запись в новой вкладке</a> или позвоните: <a class="link" href="tel:${CONFIG.phone}">${phoneText}</a>.</p>`);
const frame = book.querySelector('iframe');
frame.addEventListener('load', () => book.classList.add('loaded'));
document.addEventListener('click', e => {
  const a = e.target.closest('[data-book]');
  if (!a) return;
  e.preventDefault();
  book.querySelector('h2').textContent = a.dataset.svc ? 'Запись: ' + a.dataset.svc : 'Онлайн-запись';
  if (!frame.src) frame.src = CONFIG.booking;
  openSide(book);
});

const lead = sidePanel('lead', 'Хочу быть красивой, но&nbsp;не&nbsp;знаю, с&nbsp;чего начать', `<form class="lead-form">
    <p>Оставьте телефон — администратор перезвонит, ответит на вопросы и&nbsp;поможет выбрать первый шаг.</p>
    <label class="field">Имя<input name="name" autocomplete="given-name" required></label>
    <label class="field">Телефон<input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+7 900 000-00-00" required minlength="10"></label>
    <label class="consent"><input type="checkbox" name="consent" required><span>Даю <a class="link" href="../svedeniya.html#soglasie" target="_blank">согласие на обработку персональных данных</a></span></label>
    <button class="btn btn-main" type="submit">Перезвоните мне</button>
    <p class="lead-status" role="status"></p>
  </form>`);
const leadForm = lead.querySelector('form');
leadForm.addEventListener('submit', async e => {
  e.preventDefault();
  const btn = leadForm.querySelector('[type=submit]'), status = leadForm.querySelector('.lead-status');
  btn.disabled = true;
  status.textContent = 'Отправляем…';
  try {
    if (CONFIG.lead) {
      const r = await fetch(CONFIG.lead, { method: 'POST', body: new FormData(leadForm) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
    }
    leadForm.innerHTML = '<div class="lead-done"><p class="lead-done-title">Спасибо!</p><p>Администратор перезвонит в рабочее время клиники.</p>'
      + (CONFIG.lead ? '' : '<p><span class="todo">Черновик: приём заявок ещё не подключён, заявка никуда не ушла</span></p>') + '</div>';
  } catch (err) {
    console.error(err);
    status.textContent = 'Не удалось отправить заявку. Попробуйте ещё раз или запишитесь онлайн.';
    btn.disabled = false;
  }
});
document.addEventListener('click', e => { if (e.target.closest('[data-lead]')) openSide(lead); });

// Кнопка-зеркальце справа внизу с подсказкой «Хочу быть красивой, но не знаю, с чего начать»
const helper = document.createElement('div');
helper.className = 'helper';
helper.innerHTML = `<div class="helper-bubble"><button class="helper-say" type="button" data-lead>Хочу быть красивой, но&nbsp;не&nbsp;знаю, с&nbsp;чего начать</button><button class="helper-x" type="button" aria-label="Скрыть подсказку">${closeIcon}</button></div>
  <button class="helper-btn" type="button" data-lead aria-label="Заявка на перезвон"><svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="14" cy="12.5" rx="8" ry="9"/><path d="M14 21.5V29M11 29h6M10.2 9.4a4.6 4.6 0 0 1 3.2-2.6M26.5 3.5v4M24.5 5.5h4"/></svg></button>`;
document.body.append(helper);
// На первом экране зеркальце не показываем — там своя кнопка записи
const heroEl = document.querySelector('.hero');
if (heroEl) new IntersectionObserver(([e]) => helper.classList.toggle('away', e.isIntersecting), { threshold: .15 }).observe(heroEl);
try { if (sessionStorage.getItem('yve-helper-x')) helper.querySelector('.helper-bubble').hidden = true; } catch { /* приватный режим: подсказка просто покажется снова */ }
helper.querySelector('.helper-x').addEventListener('click', () => {
  helper.querySelector('.helper-bubble').hidden = true;
  try { sessionStorage.setItem('yve-helper-x', '1'); } catch { /* приватный режим */ }
});

/* ---------- Шапка уезжает при прокрутке вниз; блоки мягко появляются ---------- */
const topBar = document.querySelector('.top');
let lastY = scrollY;
addEventListener('scroll', () => {
  topBar.classList.toggle('away', scrollY > lastY && scrollY > 500);
  lastY = scrollY;
}, { passive: true });
if (!reduce) {
  const rv = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('main section:not(.hero) h2, .strip, .steps li, .offer, .photos img, .zone-panel, .qa').forEach((el, i) => {
    el.classList.add('rv');
    el.style.setProperty('--i', [...el.parentElement.children].indexOf(el) % 6);
    rv.observe(el);
  });
}
