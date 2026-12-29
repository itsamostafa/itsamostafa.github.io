"""Offline deployment checks: metadata, URLs, CSP and action pinning."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote, urljoin
import base64, hashlib, json, re, xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "_site"
BASE = "https://itsamostafa.github.io"
class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.policy = ""; self.canonical = ""; self.links = []; self.scripts = []
        self.script = None; self.children = []; self.styles = []; self.style = None
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        assert not any(k.startswith("on") for k in a), f"Inline handler: {tag}"
        assert "style" not in a, f"Inline style attribute: {tag}"
        if tag == "style": self.style = ""
        if tag == "img": assert "alt" in a
        if tag == "iframe": assert a.get("title")
        if a.get("http-equiv", "").lower() == "content-security-policy":
            self.policy = a["content"]
        if tag == "script" and "src" not in a:
            self.script = [a.get("type"), ""]
        if tag == "link" and a.get("rel") == "canonical":
            self.canonical = a["href"]
        if tag == "iframe" and "srcdoc" in a:
            assert a.get("sandbox") == "allow-scripts"
            self.children.append(a["srcdoc"])
        for k in ("src", "href"):
            if a.get(k): self.links.append(a[k])
        if a.get("target") == "_blank":
            assert "noopener" in a.get("rel", "").split()
    def handle_data(self, data):
        if self.script is not None: self.script[1] += data
        if self.style is not None: self.style += data
    def handle_endtag(self, tag):
        if tag == "style" and self.style is not None:
            self.styles.append(self.style); self.style = None
        if tag == "script" and self.script is not None:
            self.scripts.append(self.script); self.script = None
def hash_script(s):
    return "'sha256-" + base64.b64encode(hashlib.sha256(s.encode()).digest()).decode() + "'"
def check_scripts(page, policy):
    directives = dict((x.strip().split()[0], x.strip().split()[1:]) for x in policy.split(";") if x.strip())
    assert "'unsafe-inline'" not in directives["script-src"]
    assert "'unsafe-eval'" not in directives["script-src"]
    assert "'unsafe-inline'" not in directives["style-src"]
    for style in page.styles: assert hash_script(style) in directives["style-src"], "Unhashed inline style"
    for kind, source in page.scripts:
        assert hash_script(source) in directives["script-src"], "Unhashed inline script"
        if kind == "application/ld+json": json.loads(source)
pages = list(SITE.rglob("*.html"))
sitemap = {n.text for n in ET.parse(SITE/"sitemap.xml").getroot().iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc")}
canonicals = set()
for path in pages:
    page = Page(); page.feed(path.read_text())
    assert page.policy.startswith("default-src 'none'"), path
    check_scripts(page, page.policy)
    for child in page.children:
        proto = Page(); proto.feed(child)
        check_scripts(proto, proto.policy)
        check_scripts(proto, page.policy)
    url = BASE + "/" + path.relative_to(SITE).as_posix()
    if path.name == "index.html":
        assert page.canonical == url.removesuffix("index.html"), path
        canonicals.add(page.canonical)
    for link in page.links:
        u = urlsplit(urljoin(url, link))
        if u.netloc != urlsplit(BASE).netloc or u.scheme != "https": continue
        if u.path.startswith("/spec-check/"): continue  # separate project Pages site
        target = SITE / unquote(u.path).lstrip("/")
        assert (target.is_file() or (target/"index.html").is_file()), (path, u.path)
assert sitemap == canonicals, (sitemap-canonicals, canonicals-sitemap)
feed = json.loads((SITE/"feed.json").read_text())
assert all(item["url"] in canonicals for item in feed["items"])
assert all(n.text in canonicals for n in ET.parse(SITE/"rss.xml").findall("./channel/item/link"))
assert "Sitemap: " + BASE + "/sitemap.xml" in (SITE/"robots.txt").read_text()
assert all(not any(p.startswith((".", "_")) for p in x.relative_to(SITE).parts) for x in SITE.rglob("*"))
for workflow in (ROOT/".github/workflows").glob("*.yml"):
    for use in re.findall(r"^\s*uses:\s*([^\s#]+)", workflow.read_text(), re.M):
        assert re.fullmatch(r"[^@]+@[0-9a-f]{40}", use), use
print(f"PASS: {len(pages)} HTML pages, {len(canonicals)} canonical URLs, {len(feed['items'])} feed items, local links, CSP hashes, artifact exclusions, action pins")
