"""Build the static MATH-224 course book. Run from any directory."""

from collections import defaultdict
from html import escape
import json
from pathlib import Path, PurePosixPath
from posixpath import relpath
import re

from lxml import etree, html

from math_render import Renderer


ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
ASSETS = "assets/book/"
BOOK = "Introduction to Optimization"
TEACH = "https://www.ctanujit.org/teaching/"

ENTRIES = json.loads((ROOT / "course.json").read_text(encoding="utf-8"))
BY_KEY = {entry["key"]: entry for entry in ENTRIES}
GROUPS = defaultdict(list)
for entry in ENTRIES:
    GROUPS[entry["group"]].append(entry)

DOWNLOADS = {
    "lec00": [("downloads/lecture-00-slides.pptx", "Download slides (PowerPoint)")],
    "lec01": [
        ("downloads/lecture-01-slides.pdf", "Slides (PDF)"),
        ("downloads/lecture-01-slides.pptx", "Slides (PowerPoint)"),
    ],
    "lec03": [("downloads/lecture-03-slides.pdf", "Slides (PDF)")],
    "lec13": [("downloads/lecture-13-slides.pptx", "Slides (PowerPoint)")],
}

SEARCH_PANEL = """
<details class="site-search">
  <summary aria-label="Search the course">
    <span class="glass" aria-hidden="true"></span><span>Search</span>
  </summary>
  <div class="search-panel">
    <label for="book-query">Search chapters and sections</label>
    <input id="book-query" type="search" autocomplete="off" placeholder="e.g. ridge regression">
    <p class="search-status" role="status">Enter a topic or method.</p>
    <ul class="search-results"></ul>
  </div>
</details>
"""

CODE_SUMMARY = (
    '<summary><span class="view-label">View code</span>'
    '<span class="hide-label">Hide code</span></summary>'
)


def esc(value):
    return escape(str(value), quote=True)


def relative_url(target, page):
    return relpath(target, str(PurePosixPath(page).parent))


def link(target, page, label_html, css_class=""):
    url = esc(relative_url(target, page))
    return f'<a href="{url}" class="{esc(css_class)}">{label_html}</a>'


def element_html(element):
    return etree.tostring(element, method="html", encoding="unicode", with_tail=False)


def readable_text(element):
    # Exclude the TeX annotation so that each mathematical expression is read once.
    parts = element.xpath(
        ".//text()[not(ancestor::annotation | ancestor::script | ancestor::style "
        "| ancestor::svg | ancestor::pre)]"
    )
    return " ".join("".join(parts).split())


def nav_label(entry):
    key = entry["key"]
    if "-" in key:
        return "↳"
    if key.startswith("lec"):
        return key[3:]
    if key.startswith("td"):
        return "T" + key[-1]
    return "↗"


def sidebar(page):
    groups = []
    for group, entries in GROUPS.items():
        items = []
        for entry in entries:
            active = ' aria-current="page"' if entry["path"] == page else ""
            href = esc(relative_url(entry["path"], page))
            items.append(f"""
              <li><a href="{href}"{active}>
                <span class="chap-number" aria-hidden="true">{nav_label(entry)}</span><span>{esc(entry["short"])}</span>
              </a></li>""")
        groups.append(f'<p class="nav-group">{esc(group)}</p><ol>{"".join(items)}</ol>')
    home_link = link("index.html", page, "Course contents", "contents-home")
    return f'<nav aria-label="Book contents" class="book-list-nav">{home_link}{"".join(groups)}</nav>'


def pager(entry):
    current = ENTRIES.index(entry)
    links = []
    for index, side, label in (
        (current - 1, "previous", "← Previous"),
        (current + 1, "next", "Next →"),
    ):
        if 0 <= index < len(ENTRIES):
            neighbour = ENTRIES[index]
            target, title = neighbour["path"], neighbour["short"]
        else:
            target, title = "index.html", "Course contents"
        caption = f"<small>{label}</small><strong>{esc(title)}</strong>"
        links.append(link(target, entry["path"], caption, f"page-turn {side}"))
    return f'<nav class="pager" aria-label="Previous and next pages">{"".join(links)}</nav>'


def top_bar(page):
    brand = '<span class="course-mark" aria-hidden="true">∇</span><span>MATH-224</span>'
    primary_links = [
        ("index.html#chapters", "Chapters"),
        ("index.html#tutorials", "Tutorials"),
        ("references.html", "References"),
    ]
    menu = "".join(link(target, page, label) for target, label in primary_links)
    return f"""
    <a class="skip-link" href="#main-content">Skip to content</a>
    <header class="book-header">
      <div class="header-inner">
        {link("index.html", page, brand, "brand")}
        <span class="brand-rule"></span><span class="brand-name">Optimization</span>
        <nav class="top-links" aria-label="Course links">{menu}</nav>
        {SEARCH_PANEL}
        <a class="teaching-link" href="{TEACH}">Teaching <span aria-hidden="true">↗</span></a>
      </div>
    </header>"""


def shell(page, title, description, body, extra_css=()):
    styles = [relative_url(ASSETS + file, page) for file in ("reader.css", "book.css")]
    styles.extend(sorted(set(extra_css)))
    styles_html = "\n    ".join(f'<link rel="stylesheet" href="{esc(url)}">' for url in styles)
    scripts = [relative_url(ASSETS + file, page) for file in ("search-index.js", "book.js")]
    scripts_html = "\n    ".join(f'<script src="{esc(url)}" defer></script>' for url in scripts)
    icon = esc(relative_url(ASSETS + "icon.svg", page))
    root = relative_url("index.html", page).removesuffix("index.html") or "./"
    footer_link = link("index.html", page, "MATH-224 · Introduction to Optimization")
    return f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="description" content="{esc(description)}">
    <meta name="theme-color" content="#162f3b">
    <title>{esc(title)} · MATH-224</title>
    <link rel="icon" href="{icon}" type="image/svg+xml">
    {styles_html}
    {scripts_html}
  </head>
  <body data-root="{esc(root)}">
    {top_bar(page)}
    {body}
    <footer class="site-footer">
      <div>{footer_link}<a href="{TEACH}">Tanujit Chakraborty · Teaching ↗</a></div>
    </footer>
  </body>
</html>
"""


def chapter_groups(page):
    groups = []
    for group, entries in GROUPS.items():
        if group in ("Tutorials", "Further reading"):
            continue
        rows = []
        for entry in entries:
            caption = (
                f'<span class="item-number">{nav_label(entry)}</span>'
                f'<span><strong>{esc(entry["short"])}</strong>'
                f'<small>{esc(entry["description"])}</small></span>'
                '<span class="row-arrow" aria-hidden="true">↗</span>'
            )
            rows.append("<li>" + link(entry["path"], page, caption, "row-link") + "</li>")
        groups.append(f"""
          <section class="contents-group">
            <h3>{esc(group)}</h3>
            <ol>{"".join(rows)}</ol>
          </section>""")
    return "\n".join(groups)


def tutorial_cards(page):
    cards = []
    for entry in GROUPS["Tutorials"]:
        caption = (
            f'<small>{esc(entry["label"])}</small><strong>{esc(entry["short"])}</strong>'
            f'<span>{esc(entry["description"])}</span><b>Exercises and solutions →</b>'
        )
        cards.append(link(entry["path"], page, caption, "tutorial-card"))
    return "\n".join(cards)


def home():
    page = "index.html"
    start = link(
        BY_KEY["lec01"]["path"],
        page,
        'Start Lecture 1 <span aria-hidden="true">→</span>',
        "primary-cta",
    )
    geometry = link(BY_KEY["lec11-extra"]["path"], page, "Explore this geometry →")
    references = link("references.html", page, "References →")
    body = f"""
    <main id="main-content" class="home-main">
      <div class="home-hero">
        <div class="hero-copy">
          <p class="kicker">Sorbonne University Abu Dhabi · MATH-224</p>
          <h1>Introduction to<br><em>Optimization</em></h1>
          <p class="hero-lead">How do we find the best decision a model allows?
            From feasible sets to stochastic gradients, explore the mathematics behind
            statistical estimation and machine learning.</p>
          <p class="home-byline"><strong>Tanujit Chakraborty</strong><span>L2 Mathematics, Statistics and AI · 3 credits</span></p>
          <div class="home-actions">{start}<a href="#chapters">Browse chapters ↓</a></div>
        </div>
        <figure class="cover-plate">
          <div class="cover-head"><span>Gradient descent</span><span>Quadratic objective</span></div>
          <img src="assets/book/descent-contours.png" width="976" height="616"
               alt="A gradient descent path zigzags across nested elliptical contours toward their common minimum.">
          <figcaption>Each step follows the negative gradient. The ellipses join points with the same objective value. {geometry}</figcaption>
        </figure>
      </div>

      <div class="home-contents" id="chapters">
        <aside class="home-guide">
          <p class="kicker">Course contents</p><h2>The chapters</h2>
          <p>Read in order, or choose a topic. Lecture 0 reviews the probability used in the estimation chapters.</p>
          <nav aria-label="Course resources"><a href="#tutorials">Tutorials and solutions ↓</a>{references}</nav>
        </aside>
        <div>{chapter_groups(page)}</div>
      </div>

      <section id="tutorials" class="home-tutorials">
        <p class="kicker">Practice</p><h2>Tutorials and solutions</h2>
        <div class="cards">{tutorial_cards(page)}</div>
      </section>
    </main>"""
    description = (
        "An undergraduate optimization course with fourteen lectures, "
        "interactive experiments and two worked tutorials."
    )
    return shell(page, BOOK, description, body)


def sections(article):
    headings = article.xpath(
        './/h2[not(ancestor::figure | ancestor::details | '
        'ancestor::div[contains(concat(" ", @class, " "), " lab ")])]'
    )
    used_ids = set(article.xpath(".//*[@id]/@id"))
    result = []
    for number, heading in enumerate(headings, 1):
        ident = heading.get("id")
        if not ident:
            ident = "section-" + str(number)
            while ident in used_ids:
                ident += "-s"
            used_ids.add(ident)
            heading.set("id", ident)
        label = re.sub(r"^\s*\d+(?:\.\d+)*\.?\s+", "", readable_text(heading)).strip()
        result.append((ident, label))
    return result


def fold_code(article):
    for pre in article.xpath(".//pre"):
        ancestors = pre.xpath('ancestor::details[contains(@class, "code")][1]')
        if ancestors:
            fold = ancestors[0]
        else:
            parent = pre.getparent()
            block = parent if "sourceCode" in parent.get("class", "").split() else pre
            fold = html.Element("details")
            block.addprevious(fold)
            fold.append(block)
        classes = [*fold.get("class", "").split(), "code-fold", "reveal"]
        fold.set("class", " ".join(dict.fromkeys(classes)))
        fold.attrib.pop("open", None)
        summary = fold.find("summary")
        if summary is not None:
            fold.remove(summary)
        fold.insert(0, html.fragment_fromstring(CODE_SUMMARY))


def extra_material(key, page):
    files = DOWNLOADS.get(key, [])
    if key in ("td1", "td2"):
        files = [
            (f"downloads/{key}-exercises.pdf", "Worksheet (PDF)"),
            (f"downloads/{key}-solutions.pdf", "Full solutions (PDF)"),
        ]
    elif key == "lec11":
        files = [(BY_KEY["lec11-extra"]["path"], "Open the quadratic optimization lab →")]
    elif key == "lec11-extra":
        files = [(BY_KEY["lec11"]["path"], "Return to Lecture 11 →")]
    if not files:
        return ""
    links = "".join(link(target, page, label) for target, label in files)
    return f'<div class="resource-links">{links}</div>'


def chapter_layout(entry, title, lead_html, article_html, headings):
    page = entry["path"]
    toc = "<ol>" + "".join(
        f'<li><a href="#{esc(ident)}">{esc(label)}</a></li>' for ident, label in headings
    ) + "</ol>"
    nav = sidebar(page)
    resources = extra_material(entry["key"], page)
    practice_html = ""
    practice_items = entry.get("practice", [])
    if practice_items:
        practice_links = "".join(
            link(exercise["path"], page, esc(exercise["label"]))
            for exercise in practice_items
        )
        practice_html = (
            '<nav aria-label="Related tutorial exercises" class="practice-links">'
            f'<strong>Practice</strong>{practice_links}</nav>'
        )
    return f"""
    <div class="reader-grid">
      <aside class="left-rail">{nav}</aside>
      <main id="main-content">
        <div class="breadcrumb">
          {link("index.html", page, "Course contents")}<span aria-hidden="true">/</span><span>{esc(entry["label"])}</span>
        </div>
        <details class="mobile-book"><summary>Book contents</summary>{nav}</details>
        <header class="article-head">
          <p class="kicker">{esc(entry["label"])} <span>· {esc(entry["group"])}</span></p>
          <h1>{esc(title)}</h1>
          {lead_html}
          {resources}
        </header>
        <details class="mobile-sections"><summary>On this page</summary>{toc}</details>
        {article_html}
        {practice_html}
        {pager(entry)}
      </main>
      <aside class="right-rail">
        <nav aria-label="On this page"><h2>On this page</h2>{toc}</nav>
      </aside>
    </div>"""


def index_article(search, entry, title, article, headings):
    page = entry["path"]
    search.append([title, entry["label"], page, entry["description"]])
    nodes = {element.get("id"): element for element in article.xpath(".//*[@id]")}
    for ident, label in headings:
        samples = []
        for sibling in nodes[ident].itersiblings():
            if sibling.tag == "h2":
                break
            if sibling.tag in ("p", "div", "ul", "ol", "h3", "section", "details"):
                samples.append(readable_text(sibling)[:420])
                if len(" ".join(samples)) > 520:
                    break
        section_context = entry["label"] + " · " + entry["short"]
        search.append([label, section_context, page + "#" + ident, " ".join(samples)[:650]])


def compile_entry(entry, renderer, search):
    page = entry["path"]
    source = ROOT / "content" / (entry["key"] + ".html")
    article = html.fromstring(source.read_text(encoding="utf-8"))
    renderer.render(article)
    fold_code(article)

    heading = article.find("h1")
    title = readable_text(heading)
    article.remove(heading)
    lead = article.xpath('./p[contains(concat(" ", @class, " "), " lead ")]')
    lead_html = ""
    if lead:
        lead_html = element_html(lead[0])
        article.remove(lead[0])

    headings = sections(article)
    stylesheets = []
    for stylesheet in article.xpath('.//link[@rel="stylesheet"]'):
        stylesheets.append(stylesheet.get("href"))
        stylesheet.getparent().remove(stylesheet)
    if "late-chapter" in article.get("class", ""):
        stylesheets.append(relative_url("assets/late/labs.css", page))

    article.set("class", (article.get("class", "") + " reading chapter-prose").strip())
    index_article(search, entry, title, article, headings)
    body = chapter_layout(entry, title, lead_html, element_html(article), headings)
    return shell(page, title, entry["description"], body, stylesheets)


def main():
    renderer = Renderer()
    search = []
    for entry in ENTRIES:
        destination = DOCS / entry["path"]
        destination.parent.mkdir(exist_ok=True, parents=True)
        page_html = compile_entry(entry, renderer, search)
        destination.write_text(page_html, encoding="utf-8")
    (DOCS / "index.html").write_text(home(), encoding="utf-8")
    search_data = json.dumps(search, ensure_ascii=False).replace("</", "<\\/")
    search_path = DOCS / ASSETS / "search-index.js"
    search_path.write_text("window.courseSearchIndex = " + search_data + ";\n", encoding="utf-8")
    (DOCS / ".nojekyll").touch()
    print(f"Built {len(ENTRIES) + 1} pages and {len(search)} search entries.")


if __name__ == "__main__":
    main()
