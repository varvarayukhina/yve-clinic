// YVE, гламурные варианты: меню процедур, корзина визита, «+1 инвестиция в себя», печать чека.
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
  { name: 'Инъекции', cats: ['botulinoterapiya', 'konturnaya-plastika', 'biorevitalizaciya', 'kollagenostimulyaciya'] },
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
tabs.addEventListener('click', e => {
  const t = e.target.closest('.tab');
  if (!t) return;
  tabs.querySelectorAll('.tab').forEach(b => b.setAttribute('aria-pressed', String(b === t)));
  renderDir(DIRS[t.dataset.dir]);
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
list.addEventListener('click', e => {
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
const ritual = () => [...ritualForm.querySelectorAll('fieldset')].map(f => {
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
    <dl class="bag-ritual">${ritual().map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <a class="link" href="#ritual" data-close>Изменить ритуал</a>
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
    ...ritual().flatMap(([k, v]) => row(k, v)),
    line('-'),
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
