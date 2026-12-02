"""Страницы аппаратов клиники для пациентов: site/apparat-*.html и общая site/apparaty.html.

Порядок на странице: проблема → как работает → почему удобно → как проходит → после → кому нельзя.
Пишем для человека, который выбирает процедуру, а не для клиники: без сносок и ссылок на документы.
Но каждое утверждение — только из РУ, руководств производителей и их материалов; где что взято — sources/apparaty.md.
Тексты — tools/apparaty/<slug>.json.
Шапка и подвал — из site/svedeniya.html. Таблицу цен из прайса и сами файлы пишет tools/stranicy.py:

    python3 tools/stranicy.py
"""
import html
import json
import re
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"
BOOK = "https://n1676841.yclients.ru/company/1501872/personal/menu?o="

# Тексты аппаратов — tools/apparaty/<slug>.json (порядок на странице «Аппараты клиники» — ниже)
ORDER = ['lumecca', 'forma', 'diolaze-xl', 'lasemd-ultra', 'vivace', 'ultraformer-mpt', 'volnewmer', 'revixan']
DEVICES = [json.loads((Path(__file__).resolve().parent / "apparaty" / f"{s}.json").read_text()) for s in ORDER]

NB_SHORT = re.compile(r"(?<![\w-])([А-Яа-яЁё]{1,2}) (?=\S)")
NB_NUM = re.compile(r"(?<=\d) (?=[А-Яа-яЁёA-Za-z%°«])")


def typo(s: str) -> str:
    """Неразрывные пробелы после коротких слов и между числом и единицей — только в тексте, не в тегах."""
    parts = re.split(r"(<[^>]+>)", s)
    for i in range(0, len(parts), 2):
        p = NB_SHORT.sub(lambda m: m.group(1) + "&nbsp;", parts[i])
        parts[i] = NB_NUM.sub("&nbsp;", p).replace(" — ", "&nbsp;— ")
    return "".join(parts)


def ul(items: list[str], cls: str = "") -> str:
    attr = f' class="{cls}"' if cls else ""
    return f"<ul{attr}>" + "".join(f"<li>{typo(x)}</li>" for x in items) + "</ul>"


def frame(title: str, desc: str) -> tuple[str, str]:
    src = (SITE / "svedeniya.html").read_text()
    head, rest = src.split('<main id="main" class="wrap">', 1)
    foot = rest.split("</main>", 1)[1]
    head = re.sub(r"<title>.*?</title>", f"<title>{title}</title>", head)
    head = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{html.escape(desc)}">', head)
    head = re.sub(r"\n<!-- Состав раздела[^\n]*-->", "", head)
    return head, foot


def article(d: dict, crumb: tuple[str, str], img: str = "", extra: str = "") -> str:
    """Страница-статья: проблема → как работает → почему удобно → как проходит → после → кому нельзя → extra (цены)."""
    head, foot = frame(f"{d['title']} в Москве — цены, как проходит, противопоказания | клиника YVE",
                       f"{d['short']}. Как проходит процедура, кому подходит, противопоказания и цены в клинике YVE в Москве.")
    if d.get("faq"):
        ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": x["q"], "acceptedAnswer": {"@type": "Answer", "text": x["a"]}} for x in d["faq"]]}
        head = head.replace("</head>", '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + "</script>\n</head>", 1)
    sec = lambda sid, h, body: f'\n    <section id="{sid}">\n      <h2>{h}</h2>\n      {body}\n    </section>'
    ol = lambda items: '<ol class="dev-steps">' + "".join(f"<li>{typo(x)}</li>" for x in items) + "</ol>"
    perks = f'<div class="dev-perks">{ul(d["perks"])}{img}</div>' if img else ul(d["perks"])
    body = (
        f'\n  <div class="page-head">\n    <p class="crumbs"><a class="link" href="{crumb[0]}">{crumb[1]}</a></p>\n'
        f'    <h1>{typo(d["title"])}</h1>\n    <p class="lead">{typo(d["lead"])}</p>\n'
        f'    <p class="todo">Черновик: согласовать с врачом</p>\n  </div>\n  <div class="doc">'
        + sec("znakomo", "Знакомо?", ul(d["pains"], "dev-pains"))
        + sec("kak-rabotaet", "Как это работает", ol(d["mech"]))
        + (sec("otlichiya", "Чем отличается от других процедур", ul(d["diff"])) if d.get("diff") else "")
        + (sec("pochemu", "Почему это удобно", perks) if d.get("perks") else "")
        + (sec("podgotovka", "Перед процедурой", ul(d["before"])) if d.get("before") else "")
        + sec("kak-prohodit", "Как проходит процедура", ol(d["how"]) + (f'<p class="dev-note">{typo(d["course"])}</p>' if d.get("course") else ""))
        + sec("posle", "После", ul(d["after"]))
        + sec("komu-nelzya", "Кому нельзя", ul(d["contra"]))
        + (sec("voprosy", "Вопросы и ответы", "".join(f'<h3>{typo(html.escape(x["q"]))}</h3><p>{typo(html.escape(x["a"]))}</p>' for x in d["faq"])) if d.get("faq") else "")
        + extra
        + f'\n    <div class="dev-cta"><a class="btn btn-solid" href="{BOOK}" data-book>Записаться на&nbsp;консультацию</a></div>\n  </div>\n'
    )
    return head + '<main id="main" class="wrap">' + body + "</main>" + foot


def device_page(d: dict, extra: str = "") -> str:
    img = f'<img src="img/apparaty/{d["slug"]}.webp" alt="Аппарат {html.escape(d["name"])}" loading="lazy">'
    return article(d, ("apparaty.html", "Аппараты клиники"), img, extra)


def hub_page() -> str:
    head, foot = frame("Аппараты клиники YVE — косметология в Москве",
                       "Аппараты клиники YVE: Lumecca, Forma, Diolaze XL, LaseMD Ultra, Vivace, Ultraformer MPT, Volnewmer, REVIXAN.")
    cards = "\n".join(
        f'      <li class="dir-card"><a href="apparat-{d["slug"]}.html"><span class="dev-thumb"><img src="img/apparaty/{d["slug"]}.webp" alt="" loading="lazy"></span>'
        f'<div class="dc-body"><div class="dc-head"><h3>{typo(d["title"])}</h3></div><p>{typo(d["short"])}</p></div></a></li>' for d in DEVICES)
    body = (f'\n  <div class="page-head">\n    <h1>Аппараты клиники</h1>\n'
            f'    <p class="lead">{typo("С какими задачами работает каждый аппарат, как он устроен и как проходит процедура.")}</p>\n  </div>\n'
            f'  <ul class="dir-cards dev-cards">\n{cards}\n  </ul>\n')
    return head + '<main id="main" class="wrap">' + body + "</main>" + foot


