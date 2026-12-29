"""Verify an exact deployment at the canonical origin; never probe third-party services."""
from pathlib import Path
from urllib.request import urlopen, Request
from urllib.error import HTTPError
from concurrent.futures import ThreadPoolExecutor
import hashlib
import os
import time
root = Path(__file__).resolve().parents[1] / "_site"
base = "https://itsamostafa.github.io"
revision = os.environ.get("GITHUB_SHA", "local")
def fetch(path):
    req = Request(f"{base}{path}?verify={revision}", headers={"Cache-Control":"no-cache"})
    try: r = urlopen(req, timeout=20)
    except HTTPError as e: r = e
    with r: return r.status, r.read(), r.headers
def same(path):
    name = path.relative_to(root).as_posix()
    url = "/" + (name.removesuffix("index.html") if name.endswith("index.html") else name)
    try:
        status, data, headers = fetch(url)
        return name, status == 200 and hashlib.sha256(data).digest() == hashlib.sha256(path.read_bytes()).digest()
    except OSError: return name, False
files = [p for p in root.rglob("*") if p.is_file()]
for attempt in range(20):
    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(same, files))
    mismatches = [p for p, ok in results if not ok]
    if not mismatches: break
    print(f"Attempt {attempt+1}: {len(mismatches)} files not yet matching", flush=True)
    time.sleep(10)
assert not mismatches, f"Live revision mismatch: {mismatches}"
print(f"PASS: {len(files)} live files match exact staged bytes for {revision}")
for path in ("/README.md", "/.DS_Store", "/.claude/skills/apple-design-skill/SKILL.md", "/_scripts/generate_discovery.py", "/_scripts/check_site.py", "/.github/workflows/pages.yml", "/nonexistent-verification-page"):
    status, _, _ = fetch(path)
    assert status == 404, (path, status)
status, data, headers = fetch("/")
assert status == 200 and b'http-equiv="Content-Security-Policy"' in data
print("PASS: non-public source paths return 404; homepage contains CSP meta")
for name in ("Strict-Transport-Security", "Content-Security-Policy", "X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy", "Access-Control-Allow-Origin"):
    print(f"{name}: {headers.get(name, '(not supplied by hosting)')}")
