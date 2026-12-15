"""Вариант «лакшери»: главная (site/lux.html из site/index.html) и прайс (site/lux-uslugi.html из site/uslugi.html).

    python3 tools/lux.py

Берёт index.html целиком (контент, разметку, скрипты), меняет первый экран, добавляет блок об основательницах
и фото в Head SPA и «Первый визит», подключает assets/lux.css. Править тексты — в index.html, потом перезапустить.
"""
import re
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"
BOOK = "https://n1676841.yclients.ru/company/1501872/personal/menu?o="


HOMES = {"index", "b"}  # варианты главной (b.html — старый черновик), у лакшери своя главная lux.html
PAGES = sorted(p.stem for p in SITE.glob("*.html") if p.stem not in HOMES and not p.stem.startswith("lux"))


def to_lux(html: str) -> str:
    """Относительные ссылки на страницы сайта — на их лакшери-версии; главная — lux.html."""
    html = re.sub(r'href="(' + "|".join(map(re.escape, PAGES)) + r')\.html', r'href="lux-\1.html', html)
    return html.replace('href="./', 'href="lux.html').replace('href="index.html', 'href="lux.html')

HERO = f"""<section class="hero lx-hero" aria-labelledby="hero-title">
    <picture class="lx-hero-img">
      <source media="(max-width: 760px)" srcset="img/lux/hero-tall.webp">
      <img src="img/lux/hero-wide.webp" alt="" width="3072" height="2048" fetchpriority="high">
    </picture>
    <div class="wrap lx-hero-in">
      <h1 id="hero-title"><span class="lx-eyebrow">Клиника YVE</span>Косметология<br>и&nbsp;трихология</h1>
      <p class="hero-text">Красота, какой её задумала природа. Врач назначает только то, что нужно именно вам,&nbsp;— и&nbsp;ничего лишнего.</p>
      <div class="hero-actions">
        <a class="btn btn-solid" href="{BOOK}" data-book>Записаться на&nbsp;консультацию</a>
        <a class="btn btn-ghost" href="uslugi.html">Услуги и&nbsp;цены</a>
      </div>
    </div>
    <div class="wrap lx-hero-meta">
      <p><small>Адрес</small><a href="https://yandex.ru/maps/org/yve_clinic/126425808715/" target="_blank" rel="noopener">Москва, ул.&nbsp;1812 года, 8к1</a></p>
      <p><small>Часы работы</small><span>Ежедневно, 10:00–22:00</span></p>
      <p class="lx-meta-end"><small>Яндекс Карты</small><span>«Хорошее место» 2026</span></p>
    </div>
  </section>"""


def main() -> None:
    s = (SITE / "index.html").read_text()
    s, n1 = re.subn(r'<section class="hero".*?</section>', lambda m: HERO, s, count=1, flags=re.S)
    s, n2 = re.subn(r'(<link rel="stylesheet" href="assets/style.css">)', r'\1\n<link rel="stylesheet" href="assets/lux.css">', s, count=1)
    s, n3 = re.subn(r"<body>", '<body class="lux">', s, count=1)
    # фото в Head SPA
    s, n4 = re.subn(r'(<div class="wrap headspa-grid">)', r'\1\n      <img class="lx-photo" src="img/lux/headspa.webp" alt="" loading="lazy" width="1536" height="1024">', s, count=1)
    n5 = 1
    # пауза-фактура после Head SPA и фото в «Частых вопросах»
    s, n6 = re.subn(r'(<section class="band headspa" id="head-spa".*?</section>)',
                    lambda m: m.group(1) + '\n\n  <div class="lx-pause"><img src="img/lux/travertine.webp" alt="" loading="lazy" width="1774" height="887"></div>', s, count=1, flags=re.S)
    s, n7 = re.subn(r'(<p class="faq-note">.*?</p>)', r'\1\n        <img class="lx-photo lx-faq-photo" src="img/lux/towels.webp" alt="" loading="lazy" width="1122" height="1402">', s, count=1, flags=re.S)
    if (n1, n2, n3, n4, n5, n6, n7) != (1, 1, 1, 1, 1, 1, 1):
        sys.exit(f"index.html изменился, замены не сработали: {(n1, n2, n3, n4, n5, n6, n7)}")
    old = '<h2 class="h2" id="doctor-title">Команда клиники</h2>'
    if s.count(old) != 1:
        sys.exit("Нет заголовка «Команда клиники»")
    s = s.replace(old, '<h2 class="h2" id="doctor-title">Ваша красота&nbsp;— в&nbsp;руках врачей</h2>')
    # программы сезона — сразу после направлений
    m = re.search(r'\n  <section class="band offers" id="kompleksy".*?</section>\n', s, flags=re.S)
    if not m:
        sys.exit("Нет блока «Программы сезона»")
    s = s[:m.start()] + s[m.end():]
    s = s.replace('\n  <section class="band headspa"', m.group(0) + '\n  <section class="band headspa"', 1)
    # фото основательниц и интерьера — в тёплой цветокоррекции (копии в img/lux, оригиналы не трогаем)
    for n in ["place-lounge", "place-entrance", "place-reception", "place-mirror", "place-room"]:
        s = s.replace(f'src="img/{n}.jpg"', f'src="img/lux/{n}.webp"')
    s = s.replace('src="img/founder.webp"', 'src="img/lux/founder.webp"')
    # в направлениях — свои кадры процедур
    for old, new in [('src="img/dir-inject.jpg" alt="" loading="lazy" width="900" height="700"', 'src="img/lux/mark.webp" alt="" loading="lazy" width="1122" height="1402"'),
                     ('src="img/dir-device.jpg" alt="" loading="lazy" width="1600" height="1262"', 'src="img/lux/device.webp" alt="" loading="lazy" width="1122" height="1402"'),
                     ('src="img/dir-care.jpg" alt="" loading="lazy" width="900" height="600"', 'src="img/lux/still.webp" alt="" loading="lazy" width="1536" height="1024" style="object-position: 22% 60%"'),
                     ('src="img/dir-iv.jpg" alt="" loading="lazy" width="1600" height="1282" style="object-position: 50% 48%"', 'src="img/lux/iv.webp" alt="" loading="lazy" width="1122" height="1402"'),
                     ('src="img/dir-laser.jpg" alt="" loading="lazy" width="1600" height="1067" style="object-position: 50% 44%"', 'src="img/lux/laser.webp" alt="" loading="lazy" width="1122" height="1402"'),
                     ('src="img/dir-hair.jpg" alt="" loading="lazy" width="1600" height="1067" style="object-position: 50% 37%"', 'src="img/lux/tricho.webp" alt="" loading="lazy" width="1122" height="1402"')]:
        if s.count(old) != 1:
            sys.exit(f"Нет картинки направления: {old[:40]}")
        s = s.replace(old, new)
    # в названиях программ «+» — отдельной латунной строкой: две процедуры за визит видно сразу
    s = s.replace("</body>", """<script>document.querySelectorAll('.offer h3').forEach(h => { h.innerHTML = h.innerHTML.replace(' + ', '<span class="lx-plus" aria-hidden="true">+</span><span class="visually-hidden"> и </span>'); });</script>
</body>""", 1)
    # «С чего начнём» в две строки: заголовок | подводка, поиск | популярное + список процедур
    s = s.replace('\n        <a class="link dirs-all" href="uslugi.html">Список процедур</a>', '', 1)
    s = s.replace('        <p class="find-tags">Популярное:', '        <div class="lx-find-side">\n        <p class="find-tags">Популярное:', 1)
    s = s.replace('чистка лица</a>\n        </p>', 'чистка лица</a>\n        </p>\n        <a class="link dirs-all" href="uslugi.html">Список процедур</a>\n        </div>', 1)
    # порядок направлений (решение клиники 15.12.2026): аппаратная, трихология, капельницы, затем остальные
    head, rest = s.split('<ul class="dir-cards">', 1)
    body, tail = rest.split('</ul>', 1)
    cards = ['        <li class="dir-card">' + c.rstrip() for c in body.split('        <li class="dir-card">')[1:]]
    order = ["Аппаратная косметология", "Трихология", "Капельницы", "Инъекционная косметология", "Эстетика лица", "Лазерная эпиляция"]
    by_name = {next(n for n in order if f"<h3>{n}</h3>" in c): c for c in cards}
    assert len(by_name) == len(cards) == len(order), sorted(by_name)
    s = head + '<ul class="dir-cards">\n' + "\n".join(by_name[n] for n in order) + "\n      </ul>" + tail
    s = s.replace("<title>YVE — клиника", "<title>Вариант «лакшери» · YVE — клиника", 1)
    s = to_lux(s)
    (SITE / "lux.html").write_text(s)
    print("site/lux.html")

    # остальные страницы в той же подаче: исходник как есть + lux.css, ссылки между страницами — на лакшери-версии
    for src in sorted(SITE.glob("*.html")):
        if src.stem not in PAGES:
            continue
        n = src.stem
        kind = ("lx-price" if n == "uslugi" else "lx-device" if n.startswith("apparat-") else
                "lx-devices" if n == "apparaty" else "lx-legal" if n == "svedeniya" else "lx-proc")
        u = src.read_text()
        u, k1 = re.subn(r'(<link rel="stylesheet" href="assets/style.css">)', r'\1\n<link rel="stylesheet" href="assets/lux.css">', u, count=1)
        u, k2 = re.subn(r"<body>", f'<body class="lux lx-sub {kind}">', u, count=1)
        u, k3 = re.subn(r"<title>", "<title>Вариант «лакшери» · ", u, count=1)
        if (k1, k2, k3) != (1, 1, 1):
            sys.exit(f"{src.name} изменился, замены не сработали: {(k1, k2, k3)}")
        (SITE / f"lux-{n}.html").write_text(to_lux(u))
    print("site/lux-*.html")


if __name__ == "__main__":
    main()
