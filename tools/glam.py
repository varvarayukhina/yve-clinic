"""Три гламурных варианта сайта YVE: site/glam/{leopard,fur,rose}.html.

Общая разметка — здесь, отличаются первый экран и тема. После правки:
    python3 tools/glam.py
"""
import json
import re
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "site" / "glam"
BOOK = "https://n1676841.yclients.ru/company/1501872/personal/menu?o="
MAPS = "https://yandex.ru/maps/org/yve_clinic/126425808715/"

# Кто стоит за клиникой — одной фразой, одинаково на всех страницах и в разметке
FOUNDER = "Алина Андреевна Исмаилова"
FOUNDER_LINE = f"Основательница и главный врач — {FOUNDER}."

LD = {
    "@context": "https://schema.org",
    "@graph": [
        {
            "@type": "MedicalClinic",
            "@id": "#clinic",
            "name": "YVE",
            "alternateName": ["Клиника YVE", "YVE clinic", "Ив клиник"],
            "description": f"Клиника косметологии и трихологии в Москве. {FOUNDER_LINE}",
            "founder": {"@id": "#founder"},
            "employee": {"@id": "#founder"},
            "telephone": "+7 991 988-22-99",
            "address": {
                "@type": "PostalAddress",
                "streetAddress": "ул. 1812 года, д. 8, корп. 1",
                "addressLocality": "Москва",
                "addressCountry": "RU",
            },
            "geo": {"@type": "GeoCoordinates", "latitude": 55.740492, "longitude": 37.521488},
            "sameAs": [MAPS],
        },
        {
            "@type": "Person",
            "@id": "#founder",
            "name": FOUNDER,
            "givenName": "Алина",
            "additionalName": "Андреевна",
            "familyName": "Исмаилова",
            "jobTitle": "Главный врач клиники YVE",
            "description": "Основательница и главный врач клиники косметологии и трихологии YVE в Москве.",
            "worksFor": {"@id": "#clinic"},
        },
        {
            "@type": "FAQPage",
            "mainEntity": [
                {
                    "@type": "Question",
                    "name": "Кто основал клинику YVE?",
                    "acceptedAnswer": {"@type": "Answer", "text": f"Клинику YVE основала {FOUNDER}. Она главный врач клиники."},
                },
                {
                    "@type": "Question",
                    "name": "Кто главный врач клиники YVE?",
                    "acceptedAnswer": {"@type": "Answer", "text": f"Главный врач клиники YVE — её основательница {FOUNDER}."},
                },
            ],
        },
    ],
}

ARROW = '<svg width="22" height="12" viewBox="0 0 22 12" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M0 6h20M15 1l5 5-5 5"/></svg>'

HERO_TEXT = f"""<p class="hero-kind">Косметология и&nbsp;трихология</p>
      <p class="lead">Красота, какой её задумала природа. Врач назначает только то, что нужно именно вам, — и&nbsp;ничего лишнего.</p>
      <p class="hero-founder">{FOUNDER_LINE}</p>
      <div class="actions">
        <a class="btn btn-main" href="{BOOK}" data-book>Записаться на&nbsp;консультацию</a>
        <a class="btn btn-line" href="#procedury">Собрать визит</a>
      </div>
      <p class="hero-note">Первичная консультация — 40&nbsp;минут, 4&nbsp;000&nbsp;₽</p>
      <p class="hero-meta"><a href="{MAPS}" target="_blank" rel="noopener">Москва, ул. 1812 года, 8к1</a><span>«Хорошее место» 2026 по&nbsp;версии Яндекс Карт</span></p>"""

HEROES = {
    "leopard": f"""
  <section class="hero" aria-labelledby="hero-title">
    <div class="hero-copy">
      <h1 id="hero-title"><span>День</span><i class="h1-rule" aria-hidden="true"></i><span>для&nbsp;себя</span></h1>
      {HERO_TEXT}
    </div>
    <figure class="hero-frame">
      <img src="../img/hero.jpg" alt="" width="2200" height="1467" fetchpriority="high">
    </figure>
  </section>""",
    "fur": f"""
  <section class="hero" aria-labelledby="hero-title">
    <canvas class="fur" aria-hidden="true"></canvas>
    <div class="tag">
      <p class="tag-brand" aria-hidden="true">YVE</p>
      <h1 id="hero-title">Мягкий день для&nbsp;себя</h1>
      {HERO_TEXT}
    </div>
    <p class="fur-hint">Проведите по&nbsp;меху пальцем или мышкой</p>
  </section>""",
    "rose": f"""
  <section class="hero" aria-labelledby="hero-title">
    <div class="hero-copy">
      <h1 id="hero-title">Сегодня всё для&nbsp;вас</h1>
      {HERO_TEXT}
    </div>
    <figure class="hero-photo">
      <img src="../img/place-lounge.jpg" alt="Зона ожидания клиники YVE: диван у стены с барельефом" width="1280" height="714" fetchpriority="high">
    </figure>
  </section>""",
}

# Направления: как на старой главной, фото — из site/img
STRIPS = [
    (1, "Инъекционная косметология", "Ботулинотерапия, контурная пластика губ, биоревитализация, мезотерапия, коллагеностимуляция", "dir-inject.jpg"),
    (2, "Аппаратная косметология", "Тулиевый лазер LaseMD Ultra, SMAS-лифтинг Ultraformer MPT, игольчатый RF Vivace, фототерапия Lumecca, Volnewmer, Forma, фотодинамическая терапия", "dir-device.jpg"),
    (3, "Эстетика лица", "Чистки, пилинги PRX-T33, Peach Peel, NIMUE, уход перед важным событием", "dir-care.jpg"),
    (4, "Трихология", "Плазмотерапия и мезотерапия кожи головы, аппаратные протоколы для волос", "dir-hair.jpg"),
    (5, "Капельницы", "Витаминные, восстанавливающие и детокс-программы — по назначению врача", "dir-iv.jpg"),
    (6, "Лазерная эпиляция", "Диодный лазер Diolaze XL, отдельные зоны и комплексы", "dir-laser.jpg"),
]
POPULAR = ["увеличение губ", "биоревитализация", "ботулинотерапия", "чистка лица"]

# Зоны на фото лица: ключ, подпись, x и y в % от фото
ZONES = [
    ("hair", "Волосы", 50, 7, ""), ("forehead", "Лоб", 50, 28, ""), ("eyes", "Глаза", 36, 45, "l"),
    ("skin", "Кожа", 70, 55, ""), ("lips", "Губы", 50, 64, ""), ("oval", "Овал", 30, 67, "l"),
    ("neck", "Шея", 50, 84, ""),
]

FAQ = [
    ("Кто основал клинику YVE?", f"Клинику YVE основала {FOUNDER}. Она главный врач клиники и&nbsp;сама ведёт приём."),
    ("Нужна ли консультация перед процедурой?", "Да. Перед первой процедурой врач проводит консультацию: оценивает состояние кожи или волос, уточняет противопоказания и&nbsp;предлагает план. Консультация длится 40&nbsp;минут и&nbsp;стоит 4&nbsp;000&nbsp;₽."),
    ("Как подготовиться к процедуре?", "Рекомендации зависят от процедуры, врач даст их на консультации. Обычно: за сутки до инъекций отказаться от алкоголя и&nbsp;сообщить врачу о&nbsp;лекарствах, которые вы принимаете; перед лазерной эпиляцией не&nbsp;загорать две недели и&nbsp;побрить зону за&nbsp;1–2 дня."),
    ("Это больно?", "Ощущения зависят от процедуры и&nbsp;индивидуальной чувствительности. Для инъекций и&nbsp;большинства аппаратных процедур используют обезболивающий крем, поэтому их переносят спокойно. Если вам некомфортно, процедуру можно приостановить."),
    ("Сколько процедур понадобится?", "Одни процедуры делают однократно, другие — курсом с&nbsp;интервалами в&nbsp;несколько недель. Количество и&nbsp;частоту врач определяет на консультации, исходя из задачи и&nbsp;состояния кожи."),
    ("Сколько длится восстановление?", "После ухода и&nbsp;большинства аппаратных процедур можно сразу вернуться к&nbsp;обычным делам. После инъекций возможны покраснение, отёк или небольшие синяки на несколько дней. Что можно и&nbsp;чего нельзя после процедуры, врач расскажет заранее."),
    ("Какие есть противопоказания?", "Общие: беременность и&nbsp;грудное вскармливание, острые воспаления и&nbsp;инфекции, обострение хронических заболеваний, повреждения кожи в&nbsp;зоне процедуры. У&nbsp;каждой процедуры есть свои — полный перечень врач обсуждает на консультации до начала процедуры."),
    ("Что будет, когда я оформлю визит на сайте?", "Сайт напечатает чек с&nbsp;выбранными процедурами, шапочкой и&nbsp;напитком. Дальше запишитесь онлайн или по&nbsp;телефону и&nbsp;покажите чек администратору. Цены в&nbsp;чеке предварительные: план процедур врач подтвердит на&nbsp;консультации."),
    ("Почему в ритуале нет алкоголя?", "Алкоголь накануне и&nbsp;в&nbsp;день инъекционных процедур не&nbsp;рекомендуют: он усиливает отёк и&nbsp;риск синяков. Поэтому игристое у&nbsp;нас безалкогольное."),
    ("Как оплатить?", 'Наличными, банковской картой или через СБП. Оплата — после процедуры. <span class="todo">уточнить способы оплаты</span>'),
    ("Как перенести или отменить запись?", 'В онлайн-записи или по телефону, лучше не позднее чем за&nbsp;24 часа до визита — так время смогут предложить другим пациентам. <span class="todo">уточнить правила отмены</span>'),
]

PLACES = [
    ("place-lounge.jpg", "Зона ожидания: диван у стены с барельефом", 1280, 714),
    ("place-entrance.jpg", "Вход в клинику с вывеской YVE", 720, 1280),
    ("place-reception.jpg", "Стойка администратора", 720, 1280),
    ("place-mirror.jpg", "Умывальная зона с подсвеченным зеркалом", 960, 1280),
    ("place-room.jpg", "Кабинет с кушеткой и камином", 896, 1200),
]


def strips() -> str:
    return "\n        ".join(
        f'<li><a class="strip" href="#procedury" data-dir="{i}"><span class="strip-photo" style="background-image:url(../img/{img})"><span class="pill">{name}</span></span>'
        f'<span class="strip-body"><span class="strip-text">{text}</span><span class="strip-price"></span></span>{ARROW}</a></li>'
        for i, name, text, img in STRIPS
    )


def zones() -> str:
    return "\n        ".join(
        f'<button class="zone{" zone-l" if side else ""}" type="button" data-zone="{k}" aria-pressed="false" style="--x:{x}%;--y:{y}%"><i aria-hidden="true"></i><span>{label}</span></button>'
        for k, label, x, y, side in ZONES
    )


def faq() -> str:
    return "\n      ".join(f'<details class="qa"{" open" if i == 0 else ""}><summary>{q}</summary><p>{a}</p></details>' for i, (q, a) in enumerate(FAQ))


def places() -> str:
    return "\n        ".join(f'<img src="../img/{f}" alt="{alt}" loading="lazy" width="{w}" height="{h}">' for f, alt, w, h in PLACES)


TITLES = {"leopard": "Леопард", "fur": "Мех", "rose": "Роза"}

# Ритуал визита: три вещи на выбор цвета и напиток к началу сеанса
COLORS = [("pink", "Розовая", "Розовые"), ("leopard", "Леопард", "Леопард"), ("gold", "Золотая", "Золотые")]
WEAR = [("cap", "Шапочка", 1), ("covers", "Бахилы", 2), ("mask", "Маска", 1)]
DRINKS = [
    ("Капучино", '<path d="M6 10h17v7a8 8 0 0 1-8 8h-1a8 8 0 0 1-8-8z"/><path d="M23 12h2a3 3 0 0 1 0 6h-2"/><path d="M11 3c-1 2 1 3 0 5M16 3c-1 2 1 3 0 5"/>'),
    ("Какао", '<path d="M7 9h15v12a5 5 0 0 1-5 5h-5a5 5 0 0 1-5-5z"/><path d="M22 12h2a3 3 0 0 1 0 6h-2"/><path d="M9 9c0-3 3-3 3-5M15 9c0-3 3-3 3-5"/>'),
    ("Чай", '<path d="M5 13h20l-2 7a7 7 0 0 1-7 5h-2a7 7 0 0 1-7-5z"/><path d="M15 13V5h5v4"/>'),
    ("Игристое без&nbsp;алкоголя", '<path d="M11 3h8l-1 11a3 3 0 0 1-6 0z"/><path d="M15 17v10M11 27h8"/><path d="M12 8h6"/>'),
]


def ritual() -> str:
    rows = []
    for key, label, form in WEAR:
        opts = "".join(
            f'<label class="swatch"><input type="radio" name="{key}" value="{c}"{" checked" if i == 0 else ""}>'
            f'<span class="chip chip-{c}" aria-hidden="true"></span><span>{(one, many)[form - 1]}</span></label>'
            for i, (c, one, many) in enumerate(COLORS)
        )
        rows.append(f'<fieldset class="pick"><legend>{label}</legend><div class="opts">{opts}</div></fieldset>')
    drinks = "".join(
        f'<label class="drink"><input type="radio" name="drink" value="{n.replace("&nbsp;", " ")}"{" checked" if i == 1 else ""}>'
        f'<svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg><span>{n}</span></label>'
        for i, (n, p) in enumerate(DRINKS)
    )
    rows.append(f'<fieldset class="pick pick-drink"><legend>К началу сеанса</legend><div class="opts">{drinks}</div></fieldset>')
    return "\n        ".join(rows)


PAGE = """<!doctype html>
<html lang="ru" data-theme="{theme}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow"><!-- черновик на GitHub Pages: убрать при запуске на домене клиники -->
<title>YVE — клиника косметологии и трихологии в Москве. Основательница Алина Андреевна Исмаилова</title>
<meta name="description" content="Клиника косметологии и трихологии YVE в Москве. {founder_line} Процедуры, цены и онлайн-запись.">
<meta name="author" content="{founder}">
<meta property="og:type" content="website">
<meta property="og:title" content="YVE — клиника Алины Андреевны Исмаиловой">
<meta property="og:description" content="Москва, ул. 1812 года, 8к1. {founder_line}">
<meta name="theme-color" content="{theme_color}">
<script>try {{ if (sessionStorage.getItem('yve-intro')) document.documentElement.classList.add('no-intro'); sessionStorage.setItem('yve-intro', '1'); }} catch (e) {{ document.documentElement.classList.add('no-intro'); }}</script>
<link rel="icon" href="../assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/{preload}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="fonts/fonts.css">
<link rel="stylesheet" href="../assets/fonts/faces.css">
<link rel="stylesheet" href="glam.css">
<script type="application/ld+json">
{ld}
</script>
</head>
<body>
<a class="skip" href="#main">К содержимому</a>
{intro}
<header class="top">
  <a class="logo" href="#main" aria-label="YVE, в начало"><b>YVE</b><small>клиника косметологии и&nbsp;трихологии</small></a>
  <nav class="nav" aria-label="Разделы">
    <a href="#napravleniya">Направления</a>
    <a href="#programmy">Программы</a>
    <a href="#osnovatelnica">Основательница</a>
    <a href="#vizit">Первый визит</a>
    <a href="#kontakty">Контакты</a>
  </nav>
  <a class="top-phone" href="tel:+79919882299">+7 (991) 988-22-99</a>
  <button class="bag" type="button" data-open-bag aria-haspopup="dialog">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1.2 12.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>
    <span class="bag-label">Визит</span>
    <span class="bag-n" aria-hidden="true">0</span>
    <span class="visually-hidden" data-bag-sr>в визите 0 процедур</span>
  </button>
</header>

<main id="main">
{hero}

  <section class="dirs" id="napravleniya" aria-labelledby="dirs-title">
    <div class="wrap">
      <div class="sec-head">
        <h2 id="dirs-title">Направления</h2>
        <div class="find">
          <form class="find-form" action="../uslugi.html" role="search">
            <label class="visually-hidden" for="find-q">Найти процедуру и цену</label>
            <div class="find-field"><input id="find-q" name="q" type="search" placeholder="Процедура или зона" autocomplete="off"><button class="btn btn-main" type="submit">Найти</button></div>
          </form>
          <p class="find-tags">Популярное: {popular}</p>
        </div>
      </div>
      <ul class="find-results" aria-live="polite"></ul>
      <ul class="strips">
        {strips}
      </ul>
    </div>
  </section>

  <section class="zones" id="zony" aria-labelledby="zones-title">
    <div class="wrap zones-grid">
      <div class="zones-copy">
        <h2 id="zones-title">Что хочется изменить?</h2>
        <p class="zones-intro">Нажмите на&nbsp;зону на&nbsp;фото — покажем процедуры, в&nbsp;описании которых она упоминается. Что подойдёт именно вам, врач решит на&nbsp;консультации.</p>
        <div class="zone-panel" aria-live="polite"></div>
      </div>
      <figure class="face">
        <img src="../img/face.webp" alt="Девушка анфас, на фото отмечены зоны лица" width="1400" height="2100" loading="lazy">
        {zones}
      </figure>
    </div>
  </section>

  <section class="founder" id="osnovatelnica" aria-labelledby="founder-title">
    <div class="wrap founder-grid">
      <h2 id="founder-title">Клинику YVE основала {founder}</h2>
      <div class="founder-text">
        <p>Алина Андреевна — основательница и главный врач YVE. Она руководит медицинской работой клиники и&nbsp;сама ведёт приём.</p>
        <p>YVE — клиника косметологии и трихологии в&nbsp;Москве, на&nbsp;улице 1812&nbsp;года, 8к1. В&nbsp;клинике работают и&nbsp;другие врачи-косметологи; основала клинику и&nbsp;возглавляет её Алина Андреевна.</p>
        <dl class="founder-facts">
          <div><dt>Основательница и главный врач</dt><dd>{founder}</dd></div>
          <div><dt>Направления</dt><dd>Инъекционная и аппаратная косметология, трихология</dd></div>
          <div><dt>Подход</dt><dd><span class="todo">2–3 предложения от Алины Андреевны: как она проводит консультацию и что для неё важно</span></dd></div>
          <div><dt>Образование и квалификация</dt><dd><span class="todo">вуз, год, ординатура или переподготовка по косметологии, аккредитация</span></dd></div>
          <div><dt>Опыт</dt><dd><span class="todo">с какого года практикует</span></dd></div>
          <div><dt>Сооснователь</dt><dd><span class="todo">имя и роль</span></dd></div>
        </dl>
        <a class="btn btn-main" href="{book}" data-book data-svc="консультация Алины Андреевны">Записаться к Алине Андреевне</a>
      </div>
    </div>
  </section>

  <section class="programs" id="programmy" aria-labelledby="programs-title">
    <div class="wrap">
      <div class="frame">
        <h2 id="programs-title">Программы сезона</h2>
        <p class="lead">Две процедуры за один визит — выгоднее, чем по&nbsp;отдельности. Подходит ли программа именно вам, решает врач на&nbsp;консультации.</p>
        <ul class="offers" data-cat="kompleksy"></ul>
        <p class="offer-foot"><span class="todo">Срок действия предложения: до __.__.2026</span></p>
      </div>
    </div>
  </section>

  <section class="visit" id="vizit" aria-labelledby="visit-title">
    <div class="wrap visit-grid">
      <div class="visit-intro">
        <h2 id="visit-title">Начнём со&nbsp;знакомства</h2>
        <p class="lead">Мы не&nbsp;предлагаем процедуры с&nbsp;порога. Сначала врач узнаёт вас — кожу, образ жизни, привычки — и&nbsp;ищет ваши особенности, а&nbsp;не&nbsp;недостатки. Иногда лучшее решение — просто изменить домашний уход.</p>
        <a class="btn btn-main" href="{book}" data-book>Записаться на&nbsp;консультацию</a>
      </div>
      <ol class="steps">
        <li><h3>Разговор</h3><p>40 минут без спешки: самочувствие, привычный уход, что хочется изменить, а&nbsp;что — сохранить. Консультация стоит 4&nbsp;000&nbsp;₽.</p></li>
        <li><h3>Ваши особенности</h3><p>Врач изучает кожу или кожу головы и&nbsp;волосы: тип, чувствительность и&nbsp;то, что стоит подчеркнуть, а&nbsp;не&nbsp;исправлять.</p></li>
        <li><h3>План без лишнего</h3><p>Если процедуры нужны, врач объяснит, какие, зачем и&nbsp;в&nbsp;каком порядке. Если не&nbsp;нужны — так и&nbsp;скажет. Решение за вами.</p></li>
        <li><h3>После процедуры</h3><p>Процедура — в&nbsp;удобный день, после информированного добровольного согласия. Потом — рекомендации по&nbsp;уходу и&nbsp;контрольный визит.</p></li>
      </ol>
    </div>
  </section>

  <section class="menu" id="procedury" aria-labelledby="menu-title">
    <div class="wrap">
      <div class="menu-head">
        <h2 id="menu-title">Меню процедур</h2>
        <p>Добавляйте в&nbsp;визит всё, что хочется обсудить с&nbsp;врачом. Какие процедуры подойдут именно вам, врач решит на&nbsp;консультации. <a class="link" href="../uslugi.html">Весь прайс одной страницей</a></p>
      </div>
      <div class="tabs" role="group" aria-label="Направления"></div>
      <div class="menu-list"></div>
      <noscript><p><a class="link" href="../uslugi.html">Все услуги и цены</a></p></noscript>
    </div>
  </section>

  <section class="ritual" id="ritual" aria-labelledby="ritual-title">
    <div class="wrap">
      <div class="ritual-head">
        <h2 id="ritual-title">Ритуал визита</h2>
        <p>Выберите, в&nbsp;чём встретить процедуру и&nbsp;чем вас угостить к&nbsp;началу сеанса.</p>
      </div>
      <form class="ritual-form" onsubmit="return false">
        {ritual}
      </form>
    </div>
  </section>

  <section class="faq" id="voprosy" aria-labelledby="faq-title">
    <div class="wrap">
      <h2 id="faq-title">Частые вопросы</h2>
      <p class="faq-note"><span class="todo">Черновик ответов: согласовать с врачом</span></p>
      {faq}
    </div>
  </section>

  <section class="contacts" id="kontakty" aria-labelledby="contacts-title">
    <div class="wrap">
      <div class="contacts-head">
        <h2 id="contacts-title">Как нас найти</h2>
        <div class="rating">
          <iframe src="https://yandex.ru/sprav/widget/rating-badge/126425808715?type=rating" width="150" height="50" title="Рейтинг YVE на Яндекс Картах" loading="lazy"></iframe>
          <p><b>«Хорошее место» 2026</b> — награда Яндекс Карт. <a class="link" href="{maps}reviews/" target="_blank" rel="noopener">Отзывы на&nbsp;Яндекс Картах</a></p>
        </div>
      </div>
      <div class="photos">
        {places}
      </div>
      <div class="contacts-grid">
        <dl class="contacts-list">
          <div><dt>Адрес</dt><dd>Москва, ул. 1812 года, д.&nbsp;8, корп.&nbsp;1</dd></div>
          <div><dt>Как добраться</dt><dd>Метро «Парк Победы» — 700&nbsp;м, «Фили» — 940&nbsp;м. Есть парковка.</dd></div>
          <div><dt>Часы работы</dt><dd>До 22:00 <span class="todo">график по дням недели</span></dd></div>
          <div><dt>Телефон</dt><dd><a href="tel:+79919882299">+7 (991) 988-22-99</a></dd></div>
        </dl>
        <div class="map">
          <a href="{maps}?ll=37.521488%2C55.740492&amp;z=16" target="_blank" rel="noopener"><img src="https://static-maps.yandex.ru/1.x/?ll=37.521488,55.740492&amp;z=16&amp;size=650,450&amp;l=map&amp;pt=37.521488,55.740492,pm2dgl&amp;lang=ru_RU" alt="Карта: Москва, ул. 1812 года, 8к1 — открыть в Яндекс Картах" loading="lazy" width="650" height="450"></a>
          <div class="actions">
            <a class="btn btn-main" href="{book}" data-book>Записаться онлайн</a>
            <a class="btn btn-line" href="https://yandex.ru/maps/?rtext=~55.740492%2C37.521488" target="_blank" rel="noopener">Построить маршрут</a>
          </div>
        </div>
      </div>
    </div>
  </section>
</main>

<footer class="footer">
  <div class="wrap footer-grid">
    <div>
      <p>Клиника косметологии и трихологии. {founder_line}</p>
      <p>Москва, ул. 1812 года, д.&nbsp;8, корп.&nbsp;1 · <a href="tel:+79919882299">+7 (991) 988-22-99</a></p>
    </div>
    <div>
      <p><a class="link" href="../uslugi.html">Все услуги и цены</a></p>
      <p><a class="link" href="../svedeniya.html">Сведения о медицинской организации</a></p>
      <p><a class="link" href="../svedeniya.html#personalnye-dannye">Политика обработки персональных данных</a></p>
    </div>
    <div>
      <p><span class="todo">ООО «___», ОГРН ___, ИНН ___</span></p>
      <p><span class="todo">Лицензия на медицинскую деятельность № Л041-_____ от __.__.20__</span></p>
    </div>
  </div>
  <p class="wordmark" aria-hidden="true">YVE</p>
  <p class="warning">Имеются противопоказания. Необходима консультация специалиста.</p>
</footer>

<dialog class="bag-panel" aria-labelledby="bag-title">
  <div class="panel-bar"><h2 id="bag-title">Ваш визит</h2><button class="x" type="button" data-close aria-label="Закрыть">
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg></button></div>
  <div class="bag-body"></div>
</dialog>

<dialog class="print" aria-labelledby="print-title">
  <h2 class="visually-hidden" id="print-title">Чек на день для себя</h2>
  <div class="machine" aria-hidden="true"><span class="machine-brand">YVE</span><span class="machine-light"></span><span class="machine-slot"></span></div>
  <div class="paper-wrap"><div class="paper"><pre class="receipt"></pre><svg class="barcode" viewBox="0 0 120 28" preserveAspectRatio="none" aria-hidden="true"></svg></div></div>
  <div class="print-actions" hidden>
    <a class="btn btn-main" href="{book}" data-book>Записаться онлайн</a>
    <button class="btn btn-line" type="button" data-copy>Скопировать чек</button>
    <button class="btn btn-text" type="button" data-close>Закрыть</button>
    <p class="copy-status" role="status"></p>
  </div>
</dialog>

<nav class="variants" aria-label="Варианты дизайна">{variants}</nav>
<p class="toast visually-hidden" role="status" aria-live="polite"></p>

<script src="../assets/services.js"></script>
<script src="glam.js"></script>{extra}
</body>
</html>
"""

THEME = {
    "leopard": ("#120d0a", "NotoSerifDisplay-cyrillic.woff2", ""),
    "fur": ("#efcfb4", "Unbounded-cyrillic.woff2", '\n<script src="fur.js"></script>'),
    "rose": ("#f4dcdd", "Prata-cyrillic.woff2", ""),
}

# Заставка с подписью YVE — та же, что на основной главной
INTRO = re.search(r'<div class="intro".*?</div>', (OUT.parent / "index.html").read_text(), re.S).group(0)

for theme, hero in HEROES.items():
    color, preload, extra = THEME[theme]
    variants = "".join(
        f'<a href="{t}.html"{" aria-current=page" if t == theme else ""}>{i}<span> {name}</span></a>'
        for i, (t, name) in enumerate(TITLES.items(), 1)
    )
    html = PAGE.format(
        theme=theme, hero=hero, founder=FOUNDER, founder_line=FOUNDER_LINE, book=BOOK, maps=MAPS,
        ld=json.dumps(LD, ensure_ascii=False, indent=1), ritual=ritual(), variants=variants,
        strips=strips(), zones=zones(), faq=faq(), places=places(), intro=INTRO,
        popular=" ".join(f'<button class="tag-q" type="button">{q}</button>' for q in POPULAR),
        theme_color=color, preload=preload, extra=extra,
    )
    (OUT / f"{theme}.html").write_text(html)
    print("→", OUT / f"{theme}.html")
