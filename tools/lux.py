"""Вариант главной «лакшери» (site/lux.html) — та же главная (site/index.html), другая подача.

    python3 tools/lux.py

Берёт index.html целиком (контент, разметку, скрипты), меняет первый экран, добавляет блок об основательницах
и фото в Head SPA и «Первый визит», подключает assets/lux.css. Править тексты — в index.html, потом перезапустить.
"""
import re
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"
BOOK = "https://n1676841.yclients.ru/company/1501872/personal/menu?o="

HERO = f"""<section class="hero lx-hero" aria-labelledby="hero-title">
    <picture class="lx-hero-img">
      <source media="(max-width: 760px)" srcset="img/lux/hero-tall.webp">
      <img src="img/lux/hero-wide.webp" alt="" width="2400" height="1500" fetchpriority="high">
    </picture>
    <div class="wrap lx-hero-in">
      <h1 id="hero-title">Косметология<br>и&nbsp;трихология</h1>
      <p class="hero-text">Красота, какой её задумала природа. Врач назначает только то, что нужно именно вам,&nbsp;— и&nbsp;ничего лишнего.</p>
      <div class="hero-actions">
        <a class="btn btn-solid" href="{BOOK}" data-book>Записаться на&nbsp;консультацию</a>
        <a class="btn btn-ghost" href="uslugi.html">Услуги и&nbsp;цены</a>
      </div>
    </div>
    <div class="wrap lx-hero-meta">
      <a href="https://yandex.ru/maps/org/yve_clinic/126425808715/" target="_blank" rel="noopener">Москва, ул.&nbsp;1812 года, 8к1</a>
      <span>Ежедневно, 10:00–22:00</span>
      <span>«Хорошее место» 2026 по&nbsp;версии Яндекс Карт</span>
    </div>
  </section>

  <section class="lx-manifest" aria-labelledby="manifest-title">
    <div class="wrap">
      <img class="lx-manifest-img" src="img/founder.webp" alt="Алина Андреевна Исмаилова и Елена Валерьевна Яруткина у входа в клинику YVE" loading="lazy" width="947" height="1400">
      <div class="lx-manifest-text">
      <h2 id="manifest-title">Ваша красота&nbsp;— в&nbsp;руках врачей</h2>
      <div class="lx-founders">
        <p><b>Алина Андреевна Исмаилова</b><span>врач-косметолог, генеральный директор</span></p>
        <p><b>Елена Валерьевна Яруткина</b><span>главный врач, ведущий трихолог</span></p>
      </div>
      <p>Каждый план процедур начинается с&nbsp;разговора и&nbsp;осмотра. Врач объясняет, что даст процедура, и&nbsp;говорит прямо, если она не&nbsp;нужна.</p>
      <a class="lx-more" href="#vrach">Познакомиться с&nbsp;командой</a>
      </div>
    </div>
  </section>"""


def main() -> None:
    s = (SITE / "index.html").read_text()
    s, n1 = re.subn(r'<section class="hero".*?</section>', lambda m: HERO, s, count=1, flags=re.S)
    s, n2 = re.subn(r'(<link rel="stylesheet" href="assets/style.css">)', r'\1\n<link rel="stylesheet" href="assets/lux.css">', s, count=1)
    s, n3 = re.subn(r"<body>", '<body class="lux">', s, count=1)
    # фото в Head SPA и «Первый визит»
    s, n4 = re.subn(r'(<div class="wrap headspa-grid">)', r'\1\n      <img class="lx-photo" src="img/lux/headspa.webp" alt="" loading="lazy" width="1536" height="1024">', s, count=1)
    s, n5 = re.subn(r'(<section class="band dark" id="vizit"[^>]*>\s*<div class="wrap">)',
                    r'\1\n      <img class="lx-photo lx-visit-photo" src="img/lux/talk.webp" alt="" loading="lazy" width="1536" height="1024">', s, count=1)
    # пауза-фактура после направлений и фото в «Частых вопросах»
    s, n6 = re.subn(r'(<section class="band" id="napravleniya".*?</section>)',
                    lambda m: m.group(1) + '\n\n  <div class="lx-pause"><img src="img/lux/travertine.webp" alt="" loading="lazy" width="1774" height="887"></div>', s, count=1, flags=re.S)
    s, n7 = re.subn(r'(<p class="faq-note">.*?</p>)', r'\1\n        <img class="lx-photo lx-faq-photo" src="img/lux/towels.webp" alt="" loading="lazy" width="1122" height="1402">', s, count=1, flags=re.S)
    if (n1, n2, n3, n4, n5, n6, n7) != (1, 1, 1, 1, 1, 1, 1):
        sys.exit(f"index.html изменился, замены не сработали: {(n1, n2, n3, n4, n5, n6, n7)}")
    old = '<div class="portrait"><img src="img/founder.webp" alt="Алина Андреевна Исмаилова и Елена Валерьевна Яруткина у входа в клинику YVE" loading="lazy" width="947" height="1400"></div>'
    if s.count(old) != 1:
        sys.exit("Нет фото в «Команде»")
    s = s.replace(old, '<div class="portrait"><img src="img/lux/care.webp" alt="" loading="lazy" width="1536" height="1024"></div>')
    # в направлениях — свои кадры процедур
    for old, new in [('src="img/dir-inject.jpg" alt="" loading="lazy" width="900" height="700"', 'src="img/lux/mark.webp" alt="" loading="lazy" width="1122" height="1402"'),
                     ('src="img/dir-device.jpg" alt="" loading="lazy" width="1600" height="1262"', 'src="img/lux/device.webp" alt="" loading="lazy" width="1122" height="1402"'),
                     ('src="img/dir-hair.jpg" alt="" loading="lazy" width="1600" height="1067" style="object-position: 50% 37%"', 'src="img/lux/tricho.webp" alt="" loading="lazy" width="1122" height="1402"')]:
        if s.count(old) != 1:
            sys.exit(f"Нет картинки направления: {old[:40]}")
        s = s.replace(old, new)
    s = s.replace("<title>YVE — клиника", "<title>Вариант «лакшери» · YVE — клиника", 1)
    (SITE / "lux.html").write_text(s)
    print("site/lux.html")


if __name__ == "__main__":
    main()
