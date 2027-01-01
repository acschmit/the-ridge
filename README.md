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

The workflow schedules news and Metra updates every 15 minutes. It checks The Beverly Review hourly and slower-changing listings every six hours after successful retrieval. GitHub may delay scheduled runs. It caches the previous index for continuity. An alternative is to schedule `python3 refresh.py` and serve the contents of `public/` on any HTTPS host. Nothing is automatically published by running the local preview.

## Coverage and maintenance

The Beverly Review provides RSS. Patch and ABC7 Chicago rely on public listing formats which may change. Check workflow logs and the failed list in news.json if coverage falls off. Complete failure leaves the last publication intact. The archive keeps the latest 100 links plus up to 10 per area for quieter neighborhoods. Results are deduplicated by URL, so different reports of the same event can appear together.

ABC7 uses place pages. Other listings use place names and a few landmark matches in headlines and descriptions. Area assignments can be imperfect. The combined feed includes broader regional stories. The winter illustration is original artwork. Other photos load directly from publishers and may be unavailable offline. Review publisher terms before public distribution.

Saved titles and links live in browser storage. The service worker caches the interface and most recent successful index. Clearing site data removes bookmarks and cached content.

## New sections

- The Villager supplies BAPA headlines, business spotlights and opening reports. Patch dining and business pages supplement the local news feeds. Openings are inferred from headlines and selected descriptions. Publication dates are not opening dates.
- Events lists exact dates from BAPA and the Blue Island Chamber. Coverage articles appear separately. Saved events remain available after their dates pass.
- Metra lists Rock Island and Metra Electric notices from Transit. The listings cover each entire line. Check the linked official Metra page for your train. The app suppresses snapshots older than two hours or from a failed check.
- Tap the bell for matching stories from the past day. Headline matching may miss stories or misclassify them. This service is not an emergency warning system.

## Personal Web Push for the repository owner

1. Launch The Ridge from the iPhone Home Screen on iOS 16.4 or later. Tap the bell, choose Set up notifications and allow them.
2. Copy the private setup code. It contains this device’s push subscription and sender key. Never paste it into a chat, issue, workflow input or repository file.
3. In [Actions secrets](https://github.com/acschmit/the-ridge/settings/secrets/actions/new), create a repository secret named `RIDGE_PUSH` with the code as its value. The setup code is held in memory only. If lost, disconnect and subscribe again.
4. [Run the workflow](https://github.com/acschmit/the-ridge/actions/workflows/pages.yml) manually with the test notification option checked. The first test receipt confirms delivery. Only the owner with repository access can finish setup. Replacing the secret switches devices.
5. To stop, disconnect via the bell and remove the secret in GitHub.

The workflow sends the newest newly discovered matching headline under six hours old per check. Delivery depends on publisher timing, workflow scheduling, caching and the device. The workflow works without the secret and never includes it in published files. If forking, change the repository links and sender origin before setup.

Run tests with Python 3.12 in a virtual environment with `pywebpush==2.0.3` installed using `python -m unittest test_ridge`. The push test mocks the network transport.
