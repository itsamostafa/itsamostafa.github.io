"""Stage only explicitly public static files; never publish source/config directories."""
from pathlib import Path
import shutil
root = Path(__file__).resolve().parents[1]
out = root / "_site"
if out.exists():
    shutil.rmtree(out)
out.mkdir()
files = [
    "404.html", "index.html", "Geist-LICENSE.txt", "LICENSE",
    "ahmed-mostafa-product.pdf", "am-monogram.svg", "apple-touch-icon.png",
    "base.css", "cinema.css", "cinema.js", "sunset-poster.jpg", "sunset.mp4", "sunset-shared.css", "sunset-shared.js", "sunset-source.txt", "favicon-16.png", "favicon-32.png", "favicon.ico",
    "feed.json", "geist.woff2", "llms.txt", "og-image.png", "photo.jpg",
    "robots.txt", "rss.xml", "site.js", "sitemap.xml", "styles.css", "testimonials.css",
]
for folder in ("contact", "cv", "experience", "testimonials", "work", "writing"):
    files += [p.relative_to(root).as_posix() for p in (root / folder).rglob("index.html")]
for name in files:
    src = root / name
    if src.is_symlink() or any(parent.is_symlink() for parent in src.parents if parent != root):
        raise ValueError(f"Unexpected symlink: {name}")
    dest = out / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, dest)
print(f"Staged {len(files)} public files")

