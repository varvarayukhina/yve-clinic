(() => {
  'use strict';

  const catalog = Array.isArray(window.CATALOG) ? window.CATALOG : [];
  const categories = new Map(catalog.map(category => [category.id, category]));
  const seasonId = 'kompleksy';
  const groups = [
    { id: 'consult', title: 'Консультации', categories: ['konsultacii'] },
    { id: 'inject', title: 'Инъекционная косметология', categories: ['botulinoterapiya', 'konturnaya-plastika', 'biorevitalizaciya', 'kollagenostimulyaciya'] },
    { id: 'device', title: 'Аппаратная косметология', categories: ['tulievyj-lazer', 'smas-lifting', 'igolchatyj-rf', 'bipolyarnyj-rf', 'monopolyarnyj-rf', 'fototerapiya', 'fotodinamicheskaya-terapiya'] },
    { id: 'care', title: 'Эстетика лица', categories: ['estetika-lica'] },
    { id: 'hair', title: 'Трихология', categories: ['trihologiya', 'head-spa'] },
    { id: 'iv', title: 'Капельницы', categories: ['kapelnicy'] },
    { id: 'laser', title: 'Лазерная эпиляция', categories: ['epilyaciya'] },
  ];
  const groupedIds = new Set(groups.flatMap(group => group.categories));
  const extraIds = catalog.filter(category => category.id !== seasonId && !groupedIds.has(category.id)).map(category => category.id);
  if (extraIds.length) groups.push({ id: 'other', title: 'Другое', categories: extraIds });

  const items = new Map(catalog.flatMap(category => category.items.map((item, index) => [
    category.id + ':' + index,
    { ...item, category: category.id },
  ])));
  const menuItems = [...items].filter(([, item]) => item.category !== seasonId);
  const chosen = new Set();
  const directions = new Map([...document.querySelectorAll('[data-direction]')].map(link => [link.dataset.direction, link]));
  const number = new Intl.NumberFormat('ru-RU');
  const plural = new Intl.PluralRules('ru-RU');
  const price = value => number.format(value) + '\u00a0₽';
  const procedureCount = value => value + ' ' + { one: 'процедура', few: 'процедуры', many: 'процедур' }[plural.select(value)];
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
  const text = value => escape(value).replace(
    /(^|[^\p{L}-])(в|во|на|с|со|о|об|от|до|за|из|к|ко|у|по|при|для|без|и|а|но|не) (?=[\p{L}«])/giu,
    '$1$2&nbsp;'
  );

  const mobileNav = document.querySelector('.mobile-nav');
  mobileNav.addEventListener('click', event => {
    if (event.target.closest('a')) mobileNav.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mobileNav.open && !document.querySelector('dialog[open]')) {
      mobileNav.open = false;
      mobileNav.querySelector('summary').focus();
    }
  });

  const mapImage = document.querySelector('.map img');
  const hideUnavailableMap = () => { mapImage.hidden = true; };
  mapImage.addEventListener('error', hideUnavailableMap);
  if (mapImage.complete && !mapImage.naturalWidth) hideUnavailableMap();

  const visitPanel = document.querySelector('#visit-panel');
  const bookingPanel = document.querySelector('#booking-panel');
  const bookingFrame = bookingPanel.querySelector('[data-booking-frame]');
  const bookingLink = bookingPanel.querySelector('[data-booking-alternative]');
  const bookingTitle = bookingPanel.querySelector('h2');

  for (const panel of [visitPanel, bookingPanel]) {
    panel.addEventListener('click', event => {
      if (event.target.closest('[data-close]')) {
        panel.close();
        return;
      }
      if (event.target !== panel) return;
      const bounds = panel.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) panel.close();
    });
  }

  const plainClick = event => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  document.addEventListener('click', event => {
    const link = event.target.closest('[data-book]');
    if (!link || !plainClick(event) || !bookingPanel.showModal) return;
    event.preventDefault();
    mobileNav.open = false;
    bookingTitle.textContent = link.dataset.bookTitle || 'Онлайн-запись';
    if (!bookingFrame.hasAttribute('src')) bookingFrame.src = bookingLink.href;
    if (!bookingPanel.open) bookingPanel.showModal();
  });

  if (!items.size) {
    for (const link of directions.values()) link.href = '../uslugi.html';
    return;
  }

  function itemAction(id) {
    const item = items.get(id);
    const selected = chosen.has(id);
    const label = selected ? 'В визите' : 'Добавить к обсуждению';
    return `<div class="item-action">
      <button class="text-button" type="button" data-toggle="${escape(id)}" aria-pressed="${selected}" aria-label="${label}: ${escape(item.n)}">${label}</button>
      <p class="added-note" ${selected ? '' : 'hidden'}>+1 инвестиция в&nbsp;себя</p>
    </div>`;
  }

  function itemRow(id, item) {
    return `<li class="catalog-item">
      <div>
        <p class="item-name">${text(item.n)}</p>
        ${item.d ? `<p class="item-description">${text(item.d)}</p>` : ''}
      </div>
      <p class="item-meta"><strong>${price(item.p)}</strong><span class="item-time">${text(item.t)}</span></p>
      ${itemAction(id)}
    </li>`;
  }

  const programs = document.querySelector('[data-programs]');
  programs.innerHTML = (categories.get(seasonId)?.items ?? []).map((item, index) => `
    <li>
      <div>
        <h3>${text(item.n)}</h3>
        <p>${text(item.d)}</p>
      </div>
      <p class="program-meta"><strong>${price(item.p)}</strong><span>${text(item.t)}</span></p>
      <div class="program-actions">
        ${itemAction(seasonId + ':' + index)}
        <a href="${escape(bookingLink.href)}" data-book data-book-title="Запись: ${escape(item.n)}">Записаться<span class="visually-hidden">: ${text(item.n)}</span></a>
      </div>
    </li>
  `).join('');

  const catalogView = document.querySelector('[data-catalog]');
  const categoryNav = catalogView.querySelector('[data-categories]');
  const priceResults = catalogView.querySelector('#price-results');
  const searchForm = document.querySelector('#procedury .search-form');
  const queryInput = searchForm.elements.q;
  const menuStatus = catalogView.querySelector('[data-menu-status]');
  const menuHeading = document.querySelector('#menu-title');

  const isAddon = item => /(^|\s)1 (линия|единица)/i.test(item.n) || item.n.startsWith('Сыворотка');
  const ARROW = '<svg width="34" height="18" viewBox="0 0 34 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M0 9h32M24 1l8 8-8 8"/></svg>';
  const DESCRIPTION = { consult: 'Первичная консультация косметолога и консультация по домашнему уходу' };
  const availableGroups = groups.filter(group => group.categories.some(id => categories.has(id)));
  const fromPrice = group => {
    const prices = group.categories.flatMap(id => categories.get(id)?.items || [])
      .filter(item => Number.isFinite(item.p) && !isAddon(item)).map(item => item.p);
    return prices.length ? 'от\u00a0' + price(Math.min(...prices)) : '';
  };
  const groupBody = group => group.categories.map(id => categories.get(id)).filter(Boolean).map(category => {
    const [title, device] = category.title.split(/\s+\(/, 2);
    return `<section class="category-group">
      <h3 class="category-heading">${text(title)}</h3>
      ${device ? `<p class="category-device">${text(device.replace(/\)$/, ''))}</p>` : ''}
      <ul class="catalog-items">${category.items.map((item, index) => itemRow(category.id + ':' + index, item)).join('')}</ul>
    </section>`;
  }).join('');

  // Строки направлений, как на старой главной; по клику строка раскрывает весь список процедур
  categoryNav.innerHTML = availableGroups.map(group => `<li class="menu-row">
    <button class="row-head" type="button" data-group="${group.id}" aria-expanded="false" aria-controls="row-${group.id}">
      <span class="row-title">${text(group.title)}</span>
      <span class="row-desc">${text(directions.get(group.id)?.dataset.description || DESCRIPTION[group.id] || '')}</span>
      <span class="row-price">${fromPrice(group)}</span>${ARROW}
    </button>
    <div class="row-body" id="row-${group.id}" hidden></div>
  </li>`).join('');
  const openGroup = (id, force) => {
    const head = categoryNav.querySelector(`[data-group="${id}"]`);
    if (!head) return;
    const body = head.nextElementSibling;
    const open = force ?? head.getAttribute('aria-expanded') !== 'true';
    if (open && !body.innerHTML) body.innerHTML = groupBody(availableGroups.find(group => group.id === id));
    head.setAttribute('aria-expanded', String(open));
    body.hidden = !open;
    menuStatus.textContent = open ? head.querySelector('.row-title').textContent : '';
  };
  categoryNav.addEventListener('click', event => {
    const head = event.target.closest('.row-head');
    if (head) openGroup(head.dataset.group);
  });
  for (const group of availableGroups) {
    const link = directions.get(group.id);
    if (!link) continue;
    const from = fromPrice(group);
    if (from) link.querySelector('[data-price]').textContent = from;
    link.addEventListener('click', event => {
      if (!plainClick(event)) return;
      event.preventDefault();
      openGroup(group.id, true);
      categoryNav.querySelector(`[data-group="${group.id}"]`).scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
  if (availableGroups.length) catalogView.hidden = false;
  const hideResults = () => { priceResults.hidden = true; priceResults.innerHTML = ''; };
  document.querySelector('.popular')?.addEventListener('click', event => {
    const chip = event.target.closest('[data-q]');
    if (!chip) return;
    queryInput.value = chip.dataset.q;
    searchForm.requestSubmit();
  });

  const normalize = value => value.toLowerCase().replaceAll('ё', 'е').replace(/[‐-―−]/g, '-');
  const transliteration = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i',
    к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u',
    ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'iu', я: 'ia',
  };
  const transliterate = value => [...value].map(letter => transliteration[letter] ?? letter).join('')
    .replace(/ph/g, 'f').replace(/x/g, 'ks').replace(/[cq]/g, 'k').replace(/w/g, 'v').replace(/y/g, 'i');
  const searchable = menuItems.map(([id, item]) => {
    const words = normalize(item.n + ' ' + item.d + ' ' + categories.get(item.category).title);
    return { id, item, words, latin: transliterate(words) };
  });
  const aliases = new Map([
    ['ботокс', 'ботулино'], ['botox', 'ботулино'], ['увеличение', 'пластик'], ['потливость', 'гипергидроз'],
  ]);

  searchForm.addEventListener('submit', event => {
    event.preventDefault();
    const terms = normalize(queryInput.value).match(/[\p{L}\p{N}]{2,}/gu) ?? [];
    if (!terms.length) {
      hideResults();
      return;
    }
    priceResults.hidden = false;

    const needles = terms.map(term => aliases.get(term) ?? term.replace(/[аяыиуе]$/u, ''));
    const matches = searchable.filter(entry => needles.every(term =>
      entry.words.includes(term) || entry.latin.includes(transliterate(term))
    ));
    const summary = matches.length ? 'Найдено: ' + procedureCount(matches.length) : 'По этому запросу ничего не найдено.';
    menuStatus.textContent = summary;
    priceResults.innerHTML = `<p class="search-summary">${text(summary)}
      <button class="text-button" type="button" data-reset-search>Сбросить поиск</button></p>
      ${matches.length ? `<ul class="catalog-items">${matches.map(({ id, item }) => itemRow(id, item)).join('')}</ul>` : ''}`;
  });

  priceResults.addEventListener('click', event => {
    if (!event.target.closest('[data-reset-search]')) return;
    hideResults();
    queryInput.value = '';
    queryInput.focus();
  });

  // Каждая зона открывает весь список процедур из прайса по категориям: целые категории
  // плюс позиции, где зона названа в описании. Все позиции прайса попадают хотя бы в одну зону.
  // Это навигация по прайсу, а не назначение: что подойдёт, решает врач.
  const HAIR = /кож[аи] головы|волосист|(^|\s)волос|hair/;
  const BODY = /тел[оа]|подмыш|гипергидроз|живот|бедр|ягодиц|спин|ладон/;
  const zones = {
    hair: { label: 'Волосы и кожа головы', cats: ['trihologiya', 'head-spa'], rx: HAIR, skip: ['epilyaciya'] },
    forehead: { label: 'Лоб и межбровье', cats: ['botulinoterapiya'], not: BODY },
    eyes: { label: 'Вокруг глаз', rx: /глаз|(^|\s)век|периорб/ },
    skin: { label: 'Тон и рельеф кожи', cats: ['estetika-lica', 'biorevitalizaciya', 'fototerapiya', 'tulievyj-lazer', 'fotodinamicheskaya-terapiya', 'igolchatyj-rf', 'kompleksy'], not: new RegExp(HAIR.source + '|' + BODY.source) },
    lips: { label: 'Губы', cats: ['konturnaya-plastika'] },
    oval: { label: 'Овал лица', cats: ['smas-lifting', 'monopolyarnyj-rf', 'bipolyarnyj-rf', 'kollagenostimulyaciya'], not: BODY },
    neck: { label: 'Шея и декольте', rx: /(^|[^а-я])ше[яеию]|декольт/ },
    body: { label: 'Тело', cats: ['epilyaciya'], rx: BODY },
    drips: { label: 'Капельницы', cats: ['kapelnicy'] },
    consult: { label: 'Консультации', cats: ['konsultacii'] },
  };
  const zoneItems = key => {
    const zone = zones[key];
    return [...items].filter(([, item]) => {
      const t = normalize(item.n + ' ' + item.d);
      if (zone.skip?.includes(item.category)) return false;
      if (zone.not?.test(t) && !zone.rx?.test(t)) return false;
      return Boolean(zone.cats?.includes(item.category) || zone.rx?.test(t));
    });
  };
  const zoneRoot = document.querySelector('#zony');
  const zoneControls = document.querySelector('.zone-controls');
  const zoneResults = document.querySelector('#zone-results');
  const zoneStatus = document.querySelector('[data-zone-status]');
  zoneControls.hidden = false;

  zoneRoot.addEventListener('click', event => {
    const control = event.target.closest('[data-zone]');
    if (!control) return;
    const key = control.dataset.zone, zone = zones[key], matches = zoneItems(key);
    for (const button of zoneRoot.querySelectorAll('[data-zone]')) {
      button.setAttribute('aria-pressed', String(button.dataset.zone === key));
    }
    const groups = new Map();
    for (const entry of matches) {
      if (!groups.has(entry[1].category)) groups.set(entry[1].category, []);
      groups.get(entry[1].category).push(entry);
    }
    const title = id => id === seasonId ? 'Программы сезона' : categories.get(id)?.title ?? '';
    zoneStatus.textContent = zone.label + '. ' + procedureCount(matches.length);
    zoneResults.innerHTML = `<h3 class="category-heading" id="zone-results-title">${text(zone.label)}</h3>
      <p class="zone-count">${procedureCount(matches.length)} из прайса</p>
      <div class="zone-scroll" role="region" aria-labelledby="zone-results-title" tabindex="0">
        ${[...groups].map(([id, list]) => `<h4 class="zone-cat">${text(title(id))}</h4>
          <ul class="catalog-items">${list.map(([itemId, item]) => itemRow(itemId, item)).join('')}</ul>`).join('')}
      </div>`;
  });

  const visitTrigger = document.querySelector('[data-open-visit]');
  const count = visitTrigger.querySelector('[data-count]');
  const cartStatus = document.querySelector('[data-cart-status]');
  const cartView = visitPanel.querySelector('[data-cart]');
  const receiptView = visitPanel.querySelector('[data-receipt-view]');
  const receipt = receiptView.querySelector('[data-receipt]');
  const copyStatus = receiptView.querySelector('[data-copy-status]');
  const primaryConsultation = [...items].find(([, item]) =>
    item.category === 'konsultacii' && item.n.startsWith('Первичная консультация')
  );
  const total = () => [...chosen].reduce((sum, id) => sum + items.get(id).p, 0);

  function updateVisitTrigger() {
    count.hidden = !chosen.size;
    count.textContent = chosen.size ? '· ' + chosen.size : '';
    visitTrigger.setAttribute('aria-label', chosen.size ? 'Ваш визит, ' + procedureCount(chosen.size) : 'Ваш визит');
  }

  function toggleItem(id) {
    const item = items.get(id);
    if (!item) return;
    if (chosen.has(id)) chosen.delete(id);
    else chosen.add(id);

    const selected = chosen.has(id);
    for (const button of document.querySelectorAll('[data-toggle]')) {
      if (button.dataset.toggle !== id) continue;
      button.setAttribute('aria-pressed', String(selected));
      button.textContent = selected ? 'В визите' : 'Добавить к обсуждению';
      button.setAttribute('aria-label', button.textContent + ': ' + item.n);
      button.nextElementSibling.hidden = !selected;
    }
    updateVisitTrigger();
    cartStatus.textContent = (selected ? 'Добавлено в визит: ' : 'Убрано из визита: ') + item.n;
  }

  function showCart() {
    receiptView.hidden = true;
    cartView.hidden = false;
    if (!chosen.size) {
      cartView.innerHTML = `<div class="cart-empty">
        <p>В&nbsp;визите пока пусто. Добавьте процедуру из&nbsp;меню — или начните с&nbsp;консультации: врач подберёт план под вашу кожу.</p>
        ${primaryConsultation
          ? `<button class="button" type="button" data-add-consultation>Консультация — ${price(primaryConsultation[1].p)}</button>`
          : ''}
        <a href="#procedury" data-return-menu>Открыть меню процедур</a>
      </div>`;
      return;
    }
    cartView.innerHTML = `<ul class="cart-items">${[...chosen].map(id => {
      const item = items.get(id);
      return `<li><p>${text(item.n)}</p><strong>${price(item.p)}</strong>
        <button class="text-button" type="button" data-remove="${escape(id)}" aria-label="Убрать: ${escape(item.n)}">Убрать</button></li>`;
    }).join('')}</ul>
      <p class="cart-total"><span>Итого</span><strong>${price(total())}</strong></p>
      <p class="cart-note">Цена предварительная: план процедур и&nbsp;итоговую стоимость врач подтвердит на&nbsp;консультации.</p>
      <button class="button" type="button" data-checkout>Оформить визит</button>`;
  }

  function showReceipt() {
    const date = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short' }).format(new Date());
    const rule = '──────────────────────';
    receipt.textContent = [
      'ЧЕК · ДЕНЬ ДЛЯ СЕБЯ',
      'YVE · косметология и трихология',
      'Москва, ул. 1812 года, 8к1',
      date,
      rule,
      ...[...chosen].map(id => items.get(id).n + '\n' + price(items.get(id).p)),
      rule,
      'ИТОГО  ' + price(total()),
      'Инвестиций в себя: +' + chosen.size,
      '',
      'Цены предварительные: план процедур врач подтвердит на консультации.',
    ].join('\n');

    cartView.hidden = true;
    receiptView.hidden = false;
    copyStatus.textContent = '';
    visitPanel.scrollTop = 0;
    receiptView.querySelector('[data-book]').focus();
  }

  if (visitPanel.showModal) {
    visitTrigger.hidden = false;
    updateVisitTrigger();
  }

  visitTrigger.addEventListener('click', () => {
    mobileNav.open = false;
    showCart();
    if (!visitPanel.open) visitPanel.showModal();
  });
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-toggle]');
    if (button) toggleItem(button.dataset.toggle);
  });

  cartView.addEventListener('click', event => {
    const removeButton = event.target.closest('[data-remove]');
    if (removeButton) {
      const index = [...cartView.querySelectorAll('[data-remove]')].indexOf(removeButton);
      toggleItem(removeButton.dataset.remove);
      showCart();
      const remaining = cartView.querySelectorAll('[data-remove]');
      const next = remaining[Math.min(index, remaining.length - 1)] || cartView.querySelector('button, a');
      next?.focus();
    } else if (event.target.closest('[data-add-consultation]')) {
      toggleItem(primaryConsultation[0]);
      showCart();
      cartView.querySelector('[data-checkout]').focus();
    } else if (event.target.closest('[data-checkout]')) {
      showReceipt();
    } else if (event.target.closest('[data-return-menu]') && plainClick(event)) {
      visitPanel.close();
      menuHeading.focus({ preventScroll: true });
    }
  });

  receiptView.querySelector('[data-back-cart]').addEventListener('click', () => {
    showCart();
    cartView.querySelector('[data-checkout]')?.focus();
  });

  receiptView.querySelector('[data-copy]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(receipt.textContent);
      copyStatus.textContent = 'Чек скопирован — вставьте его в комментарий к записи.';
    } catch {
      copyStatus.textContent = 'Не получилось скопировать. Выделите и скопируйте текст чека вручную.';
    }
  });

  // Заявка на перезвон. LEAD_URL — адрес приёма заявок (POST, FormData: name, phone); пока пусто — заявка никуда не уходит
  const LEAD_URL = '';
  const leadForm = document.querySelector('[data-lead-form]');
  leadForm?.addEventListener('submit', async event => {
    event.preventDefault();
    const status = leadForm.querySelector('.lead-status'), submit = leadForm.querySelector('[type=submit]');
    submit.disabled = true;
    status.textContent = 'Отправляем…';
    try {
      if (LEAD_URL) {
        const response = await fetch(LEAD_URL, { method: 'POST', body: new FormData(leadForm) });
        if (!response.ok) throw new Error('HTTP ' + response.status);
      }
      leadForm.innerHTML = '<p class="h3">Спасибо!</p><p>Администратор перезвонит в рабочее время клиники.</p>'
        + (LEAD_URL ? '' : '<p class="todo">Черновик: приём заявок ещё не подключён, заявка никуда не ушла</p>');
    } catch (error) {
      console.error(error);
      status.textContent = 'Не удалось отправить заявку. Попробуйте ещё раз или позвоните: +7 (991) 988-22-99.';
      submit.disabled = false;
    }
  });
})();
