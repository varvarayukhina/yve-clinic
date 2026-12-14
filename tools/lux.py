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
      <h2 id="manifest-title">Клинику основали врачи</h2>
      <p class="lx-manifest-names"><b>Алина Андреевна Исмаилова</b>&nbsp;— врач-косметолог, генеральный директор. <b>Елена Валерьевна Яруткина</b>&nbsp;— главный врач и&nbsp;ведущий трихолог.</p>
      <p>Каждый план процедур начинается с&nbsp;разговора и&nbsp;осмотра. Врач объясняет, что даст процедура, и&nbsp;говорит прямо, если она не&nbsp;нужна.</p>
      <a class="lx-more" href="#vrach">Познакомиться с&nbsp;командой</a>
    </div>
  </section>"""


def main() -> None:
    s = (SITE / "index.html").read_text()
    s, n1 = re.subn(r'<section class="hero".*?</section>', lambda m: HERO, s, count=1, flags=re.S)
    s, n2 = re.subn(r'(<link rel="stylesheet" href="assets/style.css">)', r'\1\n<link rel="stylesheet" href="assets/lux.css">', s, count=1)
    s, n3 = re.subn(r"<body>", '<body class="lux">', s, count=1)
    # фото в Head SPA и «Первый визит»
    s, n4 = re.subn(r'(<div class="wrap headspa-grid">)', r'\1\n      <img class="lx-photo" src="img/lux/spa.webp" alt="" loading="lazy" width="1400" height="2100">', s, count=1)
    s, n5 = re.subn(r'(<div class="visit-intro">.*?)(\s*</div>)',
                    r'\1\n        <img class="lx-photo lx-visit-photo" src="img/lux/branch.webp" alt="" loading="lazy" width="1200" height="1800">\2', s, count=1, flags=re.S)
    if (n1, n2, n3, n4, n5) != (1, 1, 1, 1, 1):
        sys.exit(f"index.html изменился, замены не сработали: {(n1, n2, n3, n4, n5)}")
    s = s.replace("<title>YVE — клиника", "<title>Вариант «лакшери» · YVE — клиника", 1)
    (SITE / "lux.html").write_text(s)
    print("site/lux.html")


if __name__ == "__main__":
    main()
