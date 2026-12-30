"""Writes assets/visitors.json: visits per country, from GoatCounter. Runs in the deploy workflow."""
import datetime, json, os, sys, urllib.error, urllib.request

out = sys.argv[1]
code, token = os.environ.get("GOATCOUNTER_CODE", "").strip(), os.environ.get("GOATCOUNTER_TOKEN", "").strip()
data = {"code": code, "updated": datetime.date.today().isoformat(), "countries": {}}
if code and token:
    try:
        offset, more = 0, True
        while more and offset < 1000:
            url = (f"https://{code}.goatcounter.com/api/v0/stats/locations"
                   f"?start=2026-12-01T00:00:00Z&limit=100&offset={offset}")
            req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"})
            page = json.load(urllib.request.urlopen(req, timeout=30))
            for s in page.get("stats") or []:
                country = (s.get("id") or "")[:2].upper()
                if country and s.get("count"):
                    data["countries"][country] = data["countries"].get(country, 0) + s["count"]
            more, offset = page.get("more", False), offset + 100
    except urllib.error.HTTPError as e:
        hint = " GoatCounter does not recognise the key in GOATCOUNTER_TOKEN." if e.code == 404 else ""
        print(f"::warning::Could not read visitor statistics: {e} {e.read()[:200]!r}.{hint}")
    except Exception as e:  # The site still deploys, without the map, if GoatCounter is down.
        print(f"::warning::Could not read visitor statistics: {e}")
json.dump(data, open(out, "w"))
print(f"{len(data['countries'])} countries")
