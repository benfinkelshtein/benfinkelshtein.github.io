# benfinkelshtein.github.io

Plain HTML, CSS and JavaScript. There is no template and no build step.

| To change | Edit |
| --- | --- |
| Any text, papers, news, jobs, talks | `index.html` |
| Colours, type, spacing | `assets/style.css` (colours are at the top) |
| The hero graph, publication filters | `assets/main.js` |
| CV | Add the PDF to `assets/pdf/`, then update both links to it in `index.html` |

**Add a paper:** in `index.html`, copy a `<li class="pub">` block into the right year. Set `data-topics` to one or more of `foundation`, `large`, `theory`, `architectures`, `robust`.

**Preview:** run `python3 -m http.server` in this folder and open http://localhost:8000.

**Publish:** push to `master`. The workflow copies the site to `gh-pages`.

## Visitor map

Visits are counted at [benfin.goatcounter.com](https://benfin.goatcounter.com). The map needs a repository **secret** called `GOATCOUNTER_TOKEN` (Settings, Secrets and variables, Actions): a GoatCounter API key that can only read statistics. Without it, visits are still counted but the map stays hidden.

"Deploy site" runs daily to refresh the map. To refresh it now, run it from the Actions tab.
