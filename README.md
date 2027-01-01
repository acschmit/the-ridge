# The Ridge

A static local news PWA. The included snapshot works without a backend. To refresh it locally, run the following from the project folder with Python 3.11 or newer and curl installed.

```sh
python3 refresh.py
python3 -m http.server 8756 --bind 127.0.0.1 --directory public
```

Open http://127.0.0.1:8756/ on the same computer. The refresh button checks the hosted index. It does not scrape publishers from the phone.

## Publish for iPhone

1. Push this project to a GitHub repository using the main branch.
2. In Settings → Pages, choose GitHub Actions as the source. Under Actions, run “Refresh and publish The Ridge” and open the deployment URL.
3. On the iPhone, open the HTTPS URL in Safari and choose Share → Add to Home Screen. Enable Open as Web App if offered, then tap Add.

The workflow requests a refresh every hour at minute 17. It caches the previous index for continuity. An alternative is to schedule `python3 refresh.py` and serve the contents of `public/` on any HTTPS host. Nothing is automatically published by running the local preview.

## Coverage and maintenance

The Beverly Review provides RSS. Patch and ABC7 Chicago rely on public listing formats which may change. Check workflow logs and the failed list in news.json if coverage falls off. Complete failure leaves the last publication intact. The archive keeps the latest 100 links plus up to 10 per area for quieter neighborhoods. Results are deduplicated by URL, so different reports of the same event can appear together.

ABC7 uses place pages. Other listings use place names and a few landmark matches in headlines and descriptions. Area assignments can be imperfect. The combined feed includes broader regional stories. The winter illustration is original artwork. Other photos load directly from publishers and may be unavailable offline. Review publisher terms before public distribution.

Saved titles and links live in browser storage. The service worker caches the interface and most recent successful index. Clearing site data removes bookmarks and cached content.
