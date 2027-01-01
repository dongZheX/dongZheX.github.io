#!/usr/bin/env python3
"""
Generate & sync full SEO assets for dongZheX.github.io:
  - robots.txt
  - sitemap.xml (with bilingual xhtml:link hreflang)
  - feed.xml (RSS 2.0)
  - Per-post <head> SEO blocks (description, canonical, hreflang, OG/Twitter, BlogPosting JSON-LD)
  - index.html <noscript> static crawlable archive links

Usage:
  python3 scripts/build_seo.py
"""
from __future__ import annotations

import datetime as dt
import email.utils
import html
import json
import re
from pathlib import Path

SITE_ORIGIN = "https://dongzhex.github.io"
SITE_NAME = "Zhe Dong · 董喆"
DEFAULT_AUTHOR = "Zhe Dong"
DEFAULT_IMAGE = f"{SITE_ORIGIN}/assets/avatar.webp"

ROOT = Path(__file__).resolve().parent.parent


def parse_manifest(path: Path) -> list[dict]:
    """Parse window.BLOG_POSTS = [...] from posts/manifest.js using stdlib only."""
    src = path.read_text(encoding="utf-8")
    m = re.search(r"window\.BLOG_POSTS\s*=\s*(\[[\s\S]*\])\s*;?\s*$", src)
    if not m:
        raise ValueError(f"Could not find window.BLOG_POSTS array in {path}")
    raw = m.group(1)
    # Strip // comments outside strings
    out = []
    i, n = 0, len(raw)
    in_str = None
    while i < n:
        ch = raw[i]
        if in_str:
            out.append(ch)
            if ch == "\\" and i + 1 < n:
                out.append(raw[i + 1])
                i += 2
                continue
            if ch == in_str:
                in_str = None
            i += 1
        else:
            if ch in ('"', "'"):
                in_str = ch
                out.append(ch)
                i += 1
            elif ch == "/" and i + 1 < n and raw[i + 1] == "/":
                while i < n and raw[i] != "\n":
                    i += 1
            elif ch == "/" and i + 1 < n and raw[i + 1] == "*":
                i += 2
                while i + 1 < n and not (raw[i] == "*" and raw[i + 1] == "/"):
                    i += 1
                i += 2
            else:
                out.append(ch)
                i += 1
    js = "".join(out)
    # Quote unquoted JS object keys (e.g. slug:, date:, zh:)
    js = re.sub(r'([{\[,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:', r'\1"\2":', js)
    # Remove trailing commas before ] or }
    js = re.sub(r",\s*([}\]])", r"\1", js)
    return json.loads(js)


def loc(val, lang: str) -> str:
    if isinstance(val, dict):
        return str(val.get(lang) or val.get("zh") or val.get("en") or "")
    return str(val or "")


def expand_pages(posts: list[dict]) -> list[dict]:
    """Expand manifest entries into individual static HTML page records."""
    pages = []
    for p in posts:
        f = p["file"]
        date_pub = str(p.get("date") or "2026-01-01")
        date_mod = str(p.get("updated") or date_pub)
        author = loc(p.get("author"), "en") if p.get("author") else DEFAULT_AUTHOR
        if isinstance(f, dict):
            zh_rel = f.get("zh")
            en_rel = f.get("en")
            alts = {}
            if zh_rel:
                alts["zh-CN"] = f"{SITE_ORIGIN}/{zh_rel}"
            if en_rel:
                alts["en"] = f"{SITE_ORIGIN}/{en_rel}"
            if zh_rel:
                pages.append(
                    dict(
                        slug=p["slug"],
                        rel=zh_rel,
                        lang="zh",
                        bcp47="zh-CN",
                        og_locale="zh_CN",
                        title=loc(p["title"], "zh"),
                        desc=loc(p["excerpt"], "zh"),
                        category=loc(p.get("category"), "zh"),
                        author=author,
                        date_pub=date_pub,
                        date_mod=date_mod,
                        alts=alts,
                    )
                )
            if en_rel:
                pages.append(
                    dict(
                        slug=p["slug"],
                        rel=en_rel,
                        lang="en",
                        bcp47="en",
                        og_locale="en_US",
                        title=loc(p["title"], "en"),
                        desc=loc(p["excerpt"], "en"),
                        category=loc(p.get("category"), "en"),
                        author=author,
                        date_pub=date_pub,
                        date_mod=date_mod,
                        alts=alts,
                    )
                )
        else:
            lang = p.get("lang", "zh")
            bcp47 = "en" if lang == "en" else "zh-CN"
            og_locale = "en_US" if lang == "en" else "zh_CN"
            pages.append(
                dict(
                    slug=p["slug"],
                    rel=f,
                    lang=lang,
                    bcp47=bcp47,
                    og_locale=og_locale,
                    title=loc(p["title"], lang),
                    desc=loc(p["excerpt"], lang),
                    category=loc(p.get("category"), lang),
                    author=author,
                    date_pub=date_pub,
                    date_mod=date_mod,
                    alts={},
                )
            )
    return pages


def build_post_seo_block(pg: dict) -> str:
    url = f"{SITE_ORIGIN}/{pg['rel']}"
    desc = pg["desc"].strip()
    title = pg["title"].strip()
    esc = lambda s: html.escape(s, quote=True)

    lines = [
        "  <!-- seo:start -->",
        f'  <meta name="description" content="{esc(desc)}" />',
        f'  <meta name="author" content="{esc(pg["author"])}" />',
        '  <meta name="robots" content="index, follow" />',
        f'  <link rel="canonical" href="{esc(url)}" />',
    ]
    if pg["alts"]:
        for hreflang, alt_url in pg["alts"].items():
            lines.append(f'  <link rel="alternate" hreflang="{hreflang}" href="{esc(alt_url)}" />')
        xdef = pg["alts"].get("zh-CN") or next(iter(pg["alts"].values()))
        lines.append(f'  <link rel="alternate" hreflang="x-default" href="{esc(xdef)}" />')
    lines.extend(
        [
            f'  <link rel="alternate" type="application/rss+xml" title="{esc(SITE_NAME)} — RSS" href="{SITE_ORIGIN}/feed.xml" />',
            '  <meta property="og:type" content="article" />',
            f'  <meta property="og:site_name" content="{esc(SITE_NAME)}" />',
            f'  <meta property="og:locale" content="{pg["og_locale"]}" />',
            f'  <meta property="og:title" content="{esc(title)}" />',
            f'  <meta property="og:description" content="{esc(desc)}" />',
            f'  <meta property="og:url" content="{esc(url)}" />',
            f'  <meta property="og:image" content="{DEFAULT_IMAGE}" />',
            f'  <meta property="article:published_time" content="{pg["date_pub"]}" />',
            f'  <meta property="article:modified_time" content="{pg["date_mod"]}" />',
            f'  <meta property="article:author" content="{esc(pg["author"])}" />',
            '  <meta name="twitter:card" content="summary" />',
            f'  <meta name="twitter:title" content="{esc(title)}" />',
            f'  <meta name="twitter:description" content="{esc(desc)}" />',
        ]
    )

    ld = {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        "headline": title,
        "description": desc,
        "inLanguage": pg["bcp47"],
        "datePublished": pg["date_pub"],
        "dateModified": pg["date_mod"],
        "url": url,
        "mainEntityOfPage": {"@type": "WebPage", "@id": url},
        "author": {"@type": "Person", "name": pg["author"], "url": f"{SITE_ORIGIN}/"},
        "publisher": {"@type": "Person", "name": DEFAULT_AUTHOR, "url": f"{SITE_ORIGIN}/"},
        "image": DEFAULT_IMAGE,
    }
    if pg["category"]:
        ld["articleSection"] = pg["category"]
    ld_json = json.dumps(ld, ensure_ascii=False).replace("</", "<\\/")
    lines.append(f'  <script type="application/ld+json">{ld_json}</script>')
    lines.append("  <!-- seo:end -->")
    return "\n".join(lines)


def inject_post_seo(pages: list[dict]) -> None:
    injected = 0
    for pg in pages:
        if not pg["rel"].startswith("posts/"):
            continue
        fp = ROOT / pg["rel"]
        if not fp.exists():
            raise FileNotFoundError(f"Missing post file: {fp}")
        s = fp.read_text(encoding="utf-8")
        block = build_post_seo_block(pg)
        if "<!-- seo:start -->" in s and "<!-- seo:end -->" in s:
            s = re.sub(
                r"[ \t]*<!-- seo:start -->[\s\S]*?<!-- seo:end -->",
                lambda _: block,
                s,
                count=1,
            )
        else:
            m = re.search(r"</title>\s*\n?", s, re.I)
            if not m:
                raise ValueError(f"No </title> found in {fp}")
            s = s[: m.end()] + block + "\n" + s[m.end() :]
        fp.write_text(s, encoding="utf-8")
        injected += 1
    print(f"Injected SEO head into {injected} post HTML files.")


def write_robots() -> None:
    content = (
        "User-agent: *\n"
        "Allow: /\n\n"
        f"Sitemap: {SITE_ORIGIN}/sitemap.xml\n"
    )
    (ROOT / "robots.txt").write_text(content, encoding="utf-8")
    print("Wrote robots.txt")


def write_sitemap(pages: list[dict]) -> None:
    latest = max((pg["date_mod"] for pg in pages), default=dt.date.today().isoformat())
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
        '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
        "  <url>",
        f"    <loc>{SITE_ORIGIN}/</loc>",
        f"    <lastmod>{latest}</lastmod>",
        "    <changefreq>weekly</changefreq>",
        "    <priority>1.0</priority>",
        "  </url>",
        "  <url>",
        f"    <loc>{SITE_ORIGIN}/leaderboard/</loc>",
        f"    <lastmod>{latest}</lastmod>",
        "    <changefreq>weekly</changefreq>",
        "    <priority>0.9</priority>",
        "  </url>",
    ]
    for pg in pages:
        url = f"{SITE_ORIGIN}/{pg['rel']}"
        lines.append("  <url>")
        lines.append(f"    <loc>{html.escape(url)}</loc>")
        lines.append(f"    <lastmod>{pg['date_mod']}</lastmod>")
        lines.append("    <changefreq>monthly</changefreq>")
        lines.append("    <priority>0.8</priority>")
        if pg["alts"]:
            for hreflang, alt_url in pg["alts"].items():
                lines.append(f'    <xhtml:link rel="alternate" hreflang="{hreflang}" href="{html.escape(alt_url)}" />')
            xdef = pg["alts"].get("zh-CN") or next(iter(pg["alts"].values()))
            lines.append(f'    <xhtml:link rel="alternate" hreflang="x-default" href="{html.escape(xdef)}" />')
        lines.append("  </url>")
    lines.append("</urlset>\n")
    (ROOT / "sitemap.xml").write_text("\n".join(lines), encoding="utf-8")
    print(f"Wrote sitemap.xml ({len(pages) + 1} URLs)")


def to_rfc2822(date_str: str) -> str:
    d = dt.date.fromisoformat(date_str[:10])
    t = dt.datetime(d.year, d.month, d.day, 12, 0, 0, tzinfo=dt.timezone.utc)
    return email.utils.format_datetime(t)


def write_feed(posts: list[dict]) -> None:
    items = []
    latest_date = "2020-01-01"
    for p in posts:
        f = p["file"]
        primary_rel = f["zh"] if isinstance(f, dict) else f
        en_rel = f.get("en") if isinstance(f, dict) else None
        url = f"{SITE_ORIGIN}/{primary_rel}"
        date_pub = str(p.get("date") or "2026-01-01")
        date_mod = str(p.get("updated") or date_pub)
        if date_mod > latest_date:
            latest_date = date_mod
        title = loc(p["title"], "zh")
        desc = loc(p["excerpt"], "zh")
        if en_rel:
            desc += f" (English edition: {SITE_ORIGIN}/{en_rel})"
        cat = loc(p.get("category"), "zh")
        items.append(
            "    <item>\n"
            f"      <title>{html.escape(title)}</title>\n"
            f"      <link>{html.escape(url)}</link>\n"
            f'      <guid isPermaLink="true">{html.escape(url)}</guid>\n'
            f"      <pubDate>{to_rfc2822(date_pub)}</pubDate>\n"
            f"      <category>{html.escape(cat)}</category>\n"
            f"      <description>{html.escape(desc)}</description>\n"
            "    </item>"
        )
    rss = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n'
        "  <channel>\n"
        f"    <title>{html.escape(SITE_NAME)} — Blog</title>\n"
        f"    <link>{SITE_ORIGIN}/</link>\n"
        f'    <atom:link href="{SITE_ORIGIN}/feed.xml" rel="self" type="application/rss+xml" />\n'
        "    <description>Multimodal LLM, Coding Agents, RSI, Post-Training &amp; interactive technical essays.</description>\n"
        "    <language>zh-cn</language>\n"
        f"    <lastBuildDate>{to_rfc2822(latest_date)}</lastBuildDate>\n"
        + "\n".join(items)
        + "\n  </channel>\n"
        "</rss>\n"
    )
    (ROOT / "feed.xml").write_text(rss, encoding="utf-8")
    print(f"Wrote feed.xml ({len(posts)} items)")


def update_index_noscript(pages: list[dict]) -> None:
    idx_path = ROOT / "index.html"
    s = idx_path.read_text(encoding="utf-8")
    lis = []
    for pg in pages:
        lis.append(
            f'        <li><a href="{html.escape(pg["rel"], quote=True)}">{html.escape(pg["title"])}</a> '
            f'({pg["date_pub"]}) — {html.escape(pg["desc"])}</li>'
        )
    block = (
        "  <!-- seo-noscript:start -->\n"
        "  <noscript>\n"
        '    <nav aria-label="Blog Archive" style="max-width:760px;margin:2rem auto;padding:1rem;font-family:sans-serif;line-height:1.6">\n'
        "      <h2>Blog Articles · 博客文章目录</h2>\n"
        "      <ul>\n"
        + "\n".join(lis)
        + "\n      </ul>\n"
        "    </nav>\n"
        "  </noscript>\n"
        "  <!-- seo-noscript:end -->"
    )
    assert "<!-- seo-noscript:start -->" in s and "<!-- seo-noscript:end -->" in s
    s = re.sub(
        r"[ \t]*<!-- seo-noscript:start -->[\s\S]*?<!-- seo-noscript:end -->",
        lambda _: block,
        s,
        count=1,
    )
    idx_path.write_text(s, encoding="utf-8")
    print(f"Updated index.html <noscript> archive ({len(pages)} links)")


def main() -> None:
    posts = parse_manifest(ROOT / "posts" / "manifest.js")
    pages = expand_pages(posts)
    disk_posts = sorted(f"posts/{p.name}" for p in (ROOT / "posts").glob("*.html"))
    manifest_rels = sorted(pg["rel"] for pg in pages)
    missing = set(disk_posts) - set(manifest_rels)
    if missing:
        print("WARNING: posts on disk not in manifest.js:", sorted(missing))
    inject_post_seo(pages)
    write_robots()
    write_sitemap(pages)
    write_feed(posts)
    update_index_noscript(pages)


if __name__ == "__main__":
    main()
