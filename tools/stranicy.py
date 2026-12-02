"""Многостраничная часть сайта из прайса YCLIENTS (site/assets/services.js):

- страницы процедур site/<slug>.html — тексты в tools/procedury/<slug>.json, источники в sources/procedury-*.md;
- страницы аппаратов site/apparat-*.html и site/apparaty.html — тексты в tools/apparaty.py;
- на каждой странице таблица цен из прайса;
- в services.js каждой услуге проставляется "pg" — страница, на которую ведёт карточка в прайсе;
- в llms.txt — список страниц;
- в uslugi.html между <!-- prices --> и <!-- /prices --> — весь прайс обычным HTML, чтобы его видели
  поисковики и ИИ-ассистенты без JavaScript (скрипт потом рисует каталог поверх).

    python3 tools/stranicy.py

Запускается сам в конце tools/update_prices.py. Новая услуга YCLIENTS попадает на страницу по правилам page_of().
"""
import html
import json
import re
import sys
from pathlib import Path

from apparaty import BOOK, DEVICES, SITE, article, device_page, hub_page, typo

TOOLS = Path(__file__).resolve().parent
JS = SITE / "assets/services.js"
SERUM = "Сыворотка не входит в стоимость."
# Порядок — как в списке страниц llms.txt
PROCEDURES = ["botulinoterapiya", "guby", "biorevitalizaciya", "mezoterapiya", "kollagen", "plazmoterapiya", "lipolitiki",
              "chistka-lica", "pilingi", "trihologiya", "head-spa", "kapelnicy"]
DEVICE_OF = {d["cat"]: d for d in DEVICES}
# Блок «Ещё» внизу страницы: заголовок и страницы, на которые ссылаемся
RELATED = {
    "trihologiya": ("Ещё для кожи головы и волос",
                    ["plazmoterapiya", "apparat-lasemd-ultra", "apparat-vivace", "apparat-revixan", "head-spa"]),
}


def page_of(cat: str, n: str) -> str | None:
    """Страница услуги. None — своей страницы нет (консультации, программы сезона)."""
    if cat in DEVICE_OF:
        return "apparat-" + DEVICE_OF[cat]["slug"]
    if cat == "biorevitalizaciya":
        for rx, pg in [(r"^Коллагенотерапия|^PColl", "kollagen"), (r"^Плазмо", "plazmoterapiya"), (r"^Липолит", "lipolitiki"),
                       (r"Hair", "trihologiya"), (r"^(Мезо|MESO|Фракционная)", "mezoterapiya")]:
            if re.search(rx, n):
                return pg
        return "biorevitalizaciya"
    if cat == "trihologiya":
        return "plazmoterapiya" if n.startswith("Плазмо") else "trihologiya"
    if cat == "estetika-lica":
        return "chistka-lica" if re.match(r"Чистка|Сияние", n) else "pilingi"
    return {"botulinoterapiya": "botulinoterapiya", "konturnaya-plastika": "guby", "kollagenostimulyaciya": "kollagen",
            "head-spa": "head-spa", "kapelnicy": "kapelnicy"}.get(cat)


def rub(p: int) -> str:
    return f"{p:,}".replace(",", "&nbsp;") + "&nbsp;₽"


def price_rows(items: list[dict], h: str, link: bool = False) -> str:
    """Строки прайса в разметке каталога uslugi.html (.svc). link — название ведёт на страницу услуги."""
    serums = [i["p"] for i in items if i["n"].startswith("Сыворотка")]
    out = []
    for i in items:
        n, d = html.escape(i["n"]), i["d"]
        extra = d.startswith(SERUM) and serums
        d = html.escape(d[len(SERUM):].strip() if d.startswith(SERUM) else d)
        name = f'<a href="{i["pg"]}.html">{n}</a>' if link and i.get("pg") else n
        out.append(
            f'<li class="svc"><div><{h}>{name}</{h}>{f"<p>{d}</p>" if d else ""}</div><span class="dur">{html.escape(i["t"])}</span>'
            f'<span class="price">{rub(i["p"])}{f"<small>+ сыворотка от {rub(min(serums))}</small>" if extra else ""}</span>'
            f'<a class="book-btn link" href="{BOOK}" data-book data-svc="{n}">Записаться<span class="visually-hidden">: {n}</span></a></li>')
    return '<ul class="svc-list">' + "".join(out) + "</ul>"


def prices_section(items: list[dict]) -> str:
    return f'\n    <section id="ceny">\n      <h2>Цены</h2>\n      {price_rows(items, "h3")}\n    </section>'


def related_section(slug: str, titles: dict[str, str]) -> str:
    if slug not in RELATED:
        return ""
    h, pages = RELATED[slug]
    links = "".join(f'<li><a class="link" href="{p}.html">{typo(titles[p])}</a></li>' for p in pages if p in titles)
    return f'\n    <section id="eshche">\n      <h2>{h}</h2>\n      <ul class="dev-more">{links}</ul>\n    </section>'


def main() -> None:
    src = JS.read_text()
    head, data = src.split("window.CATALOG = ", 1)
    catalog = json.loads(data.rstrip().rstrip(";"))
    texts = {s: json.loads((TOOLS / "procedury" / f"{s}.json").read_text()) for s in PROCEDURES
             if (TOOLS / "procedury" / f"{s}.json").exists()}
    ready = {"apparat-" + d["slug"] for d in DEVICES} | set(texts)

    by_page: dict[str, list[dict]] = {}
    missing: dict[str, int] = {}
    for c in catalog:
        for i in c["items"]:
            i.pop("pg", None)
            pg = page_of(c["id"], i["n"])
            if pg in ready:
                i["pg"] = pg
                by_page.setdefault(pg, []).append(i)
            elif pg:
                missing[pg] = missing.get(pg, 0) + 1
    for pg, k in missing.items():
        print(f"Нет текста tools/procedury/{pg}.json — {k} услуг пока без страницы", file=sys.stderr)
    JS.write_text(head + "window.CATALOG = " + json.dumps(catalog, ensure_ascii=False, indent=1) + ";\n")

    titles = {"apparat-" + d["slug"]: d["title"] for d in DEVICES} | {s: t["title"] for s, t in texts.items()}
    for d in DEVICES:
        pg = "apparat-" + d["slug"]
        (SITE / f"{pg}.html").write_text(device_page(d, prices_section(by_page.get(pg, []))))
    (SITE / "apparaty.html").write_text(hub_page())
    for s, t in texts.items():
        if not by_page.get(s):
            sys.exit(f"У страницы {s} нет ни одной услуги в прайсе — проверьте page_of()")
        page = article(t, ("uslugi.html", "Услуги и цены"), extra=prices_section(by_page[s]) + related_section(s, titles))
        (SITE / f"{s}.html").write_text(page)

    # Весь прайс обычным HTML внутри #catalog-list
    static = "".join(
        f'<section class="cat"><div class="cat-title"><h2>{html.escape(c["title"])}</h2></div>{price_rows(c["items"], "h3", link=True)}</section>'
        for c in catalog)
    u = (SITE / "uslugi.html").read_text()
    u, n = re.subn(r"<!-- prices -->.*?<!-- /prices -->", lambda m: f"<!-- prices -->{static}<!-- /prices -->", u, flags=re.S)
    if n != 1:
        sys.exit("В uslugi.html нет пары меток <!-- prices --> … <!-- /prices -->")
    (SITE / "uslugi.html").write_text(u)

    # Список страниц для ИИ-ассистентов
    lines = ["## Процедуры", ""] + [f"- [{t['title']}]({s}.html): {t['short']}" for s, t in texts.items()]
    lines += ["", "## Аппараты", ""] + [f"- [{d['title']}](apparat-{d['slug']}.html): {d['short']}" for d in DEVICES]
    llms = (SITE / "llms.txt").read_text()
    llms, n = re.subn(r"(<!-- pages[^>]*-->).*?(<!-- /pages -->)", lambda m: m.group(1) + "\n" + "\n".join(lines) + "\n" + m.group(2), llms, flags=re.S)
    if n != 1:
        sys.exit("В llms.txt нет пары меток <!-- pages … --> … <!-- /pages -->")
    (SITE / "llms.txt").write_text(llms)

    total = sum(len(c["items"]) for c in catalog)
    placed = sum(len(v) for v in by_page.values())
    print(f"страниц процедур: {len(texts)}, аппаратов: {len(DEVICES)}; услуг на страницах: {placed} из {total}")


if __name__ == "__main__":
    main()
