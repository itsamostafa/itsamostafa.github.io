"""Regenerate the site's public RSS, JSON Feed and optional LLM index."""
from datetime import datetime
from email.utils import format_datetime
from pathlib import Path
import json
import re
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://itsamostafa.github.io"
AUTHOR = {"name": "Ahmed Mostafa", "url": BASE + "/"}
TITLE = "Ahmed Mostafa — Product Management & Product Thinking"
DESCRIPTION = "Essays on product management, fintech, SaaS, requirements and AI-assisted software delivery."
ATOM = "http://www.w3.org/2005/Atom"
ET.register_namespace("atom", ATOM)

def schema(path):
    text = path.read_text(encoding="utf-8")
    block = re.search(r'<script\s+type="application/ld\+json">([\s\S]*?)</script>', text)
    if not block:
        raise ValueError(f"Missing JSON-LD: {path}")
    data = json.loads(block.group(1))
    return data.get("@graph", [data])

def as_date(value):
    date = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if date.tzinfo is None:
        raise ValueError(f"Date must have an explicit time zone: {value}")
    return date

def published_posts():
    posts = []
    for path in sorted((ROOT / "writing").glob("*/index.html")):
        text = path.read_text(encoding="utf-8")
        if re.search(r'<meta\s+name="robots"\s+content="[^"]*noindex', text, re.I):
            continue
        post = next((node for node in schema(path) if node.get("@type") == "BlogPosting"), None)
        if not post:
            raise ValueError(f"Missing BlogPosting metadata: {path}")
        required = ("headline", "description", "url", "datePublished")
        if any(not post.get(key) for key in required):
            raise ValueError(f"Missing required BlogPosting field: {path}")
        canonical = BASE + "/" + path.parent.relative_to(ROOT).as_posix() + "/"
        if post["url"] != canonical or f'<link rel="canonical" href="{canonical}">' not in text:
            raise ValueError(f"Inconsistent canonical URL: {path}")
        as_date(post["datePublished"])
        if post.get("dateModified"):
            as_date(post["dateModified"])
        posts.append(post)
    if not posts:
        raise ValueError("No published articles found")
    return sorted(posts, key=lambda post: (as_date(post["datePublished"]), post["url"]), reverse=True)

def add(parent, tag, value):
    ET.SubElement(parent, tag).text = value

def rss(posts):
    root = ET.Element("rss", version="2.0")
    channel = ET.SubElement(root, "channel")
    add(channel, "title", TITLE)
    add(channel, "link", BASE + "/writing/")
    add(channel, "description", DESCRIPTION)
    add(channel, "language", "en")
    add(channel, "lastBuildDate", format_datetime(max(as_date(p.get("dateModified") or p["datePublished"]) for p in posts)))
    ET.SubElement(channel, f"{{{ATOM}}}link", href=BASE + "/rss.xml", rel="self", type="application/rss+xml")
    for post in posts:
        item = ET.SubElement(channel, "item")
        add(item, "title", post["headline"])
        add(item, "link", post["url"])
        ET.SubElement(item, "guid", isPermaLink="true").text = post["url"]
        add(item, "description", post["description"])
        add(item, "pubDate", format_datetime(as_date(post["datePublished"])))
        add(item, "category", post.get("articleSection", "Product Management"))
    ET.indent(root, space="  ")
    ET.ElementTree(root).write(ROOT / "rss.xml", encoding="utf-8", xml_declaration=True)
    with (ROOT / "rss.xml").open("a", encoding="utf-8") as out:
        out.write("\n")

def json_feed(posts):
    items = []
    for post in posts:
        item = {
            "id": post["url"],
            "url": post["url"],
            "title": post["headline"],
            "content_text": post["description"],
            "summary": post["description"],
            "date_published": post["datePublished"],
            "authors": [AUTHOR],
            "language": post.get("inLanguage", "en"),
        }
        if post.get("dateModified"):
            item["date_modified"] = post["dateModified"]
        if post.get("articleSection"):
            item["tags"] = [post["articleSection"]]
        items.append(item)
    feed = {
        "version": "https://jsonfeed.org/version/1.1",
        "title": TITLE,
        "home_page_url": BASE + "/writing/",
        "feed_url": BASE + "/feed.json",
        "description": DESCRIPTION,
        "language": "en",
        "authors": [AUTHOR],
        "items": items,
    }
    (ROOT / "feed.json").write_text(json.dumps(feed, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

def llms_index(posts):
    lines = [
        "# Ahmed Mostafa (أحمد مصطفى)",
        "",
        "> Product Owner and product builder based in Cairo, Egypt. His public portfolio documents work in fintech, B2B SaaS, requirements engineering, product discovery and AI-assisted software delivery.",
        "",
        "This index points to the original public pages and their evidence. Case studies identify the scope of the work; some examples are redacted or demonstration concepts. Use the original pages for context and attribution.",
        "",
        "## Profile and professional evidence",
        "",
        f"- [Home]({BASE}/): Professional introduction and selected work.",
        f"- [Experience]({BASE}/experience/): Employment history, education and qualifications.",
        f"- [Work]({BASE}/work/): Product work, freelance projects and AI-assisted tools.",
        f"- [Testimonials]({BASE}/testimonials/): LinkedIn recommendations.",
        f"- [CV]({BASE}/cv/): Current public résumé.",
        f"- [Contact]({BASE}/contact/): Official contact and collaboration options.",
        "- [LinkedIn](https://linkedin.com/in/eng-ahmedmostafa): Professional profile.",
        "- [GitHub](https://github.com/itsamostafa): Code and projects.",
        "",
        "## Product case studies",
        "",
    ]
    for path in sorted((ROOT / "work").glob("*/index.html")):
        article = next((node for node in schema(path) if node.get("headline") and node.get("url")), None)
        if article:
            lines.append(f'- [{article["headline"]}]({article["url"]}): {article["description"]}')
    lines += ["", "## Writing", ""]
    for post in posts:
        lines.append(f'- [{post["headline"]}]({post["url"]}): {post["description"]}')
    lines += [
        "", "## Feeds", "",
        f"- [RSS]({BASE}/rss.xml): Published writing in RSS 2.0.",
        f"- [JSON Feed]({BASE}/feed.json): Published writing in JSON Feed 1.1.",
        f"- [Sitemap]({BASE}/sitemap.xml): Canonical page URLs.",
        "",
    ]
    (ROOT / "llms.txt").write_text("\n".join(lines), encoding="utf-8")

if __name__ == "__main__":
    posts = published_posts()
    rss(posts)
    json_feed(posts)
    llms_index(posts)
    print(f"Generated RSS and JSON Feed with {len(posts)} published articles; refreshed llms.txt.")
