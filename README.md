# Ahmed Mostafa — personal portfolio

Static portfolio deployed by GitHub Pages. The public site is https://itsamostafa.github.io/.

## Content discovery

`rss.xml` (RSS 2.0), `feed.json` (JSON Feed 1.1), and `llms.txt` are generated from the existing writing and case study pages. The RSS and JSON feeds contain article summaries and canonical links, newest first. The LLM index is an optional navigation aid, not a search ranking signal.

New writing should include valid `BlogPosting` JSON-LD in its HTML, with a headline, description, canonical URL, timezone-aware publication date, and optional modification date. Add the article to the writing index and sitemap; use the canonical directory path. The deployment workflow regenerates the discovery files before building the site. To update the checked-in copies locally, run:

```sh
python3 _scripts/generate_discovery.py
```
