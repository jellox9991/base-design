# Reinforcement viewer

`/rebar-viewer/` opens the featured project, `/rebar-viewer/<id>/` opens any other public one. Both exist under `/ar/`.

| Part | Where |
|---|---|
| Pages | `site-src/pages/rebar.html`, list of projects in `site-src/rebar.json`, built by `tools/build_site.py` |
| 3D drawing | `rebar-viewer/scene.js`: one draw call for all bars, two for the concrete |
| Panels, quantities, tour | `rebar-viewer/viewer.js` |
| Download and unpacking, in a worker | `rebar-viewer/decode.js` |
| Data | `assets/rebar/<id>/`: `project.json`, `concrete.bin`, `rebar.bin`, posters, film |
| Homepage film | `js/film.js` |
| Test | `node tools/check_site.cjs rebar` |

## Add a project
1. In the private repository, export from Revit and run the pipeline (its `pipeline/README.md`). It writes the files and stops if a private word or an unexpected count is found.
2. Copy the result to `assets/rebar/<id>/` and add one entry to `site-src/rebar.json`.
3. Run `python tools/build_site.py`. The page, the links and the sitemap follow. The build stops if a project is not marked public.

## What the numbers are
- From Revit: number of bars, diameters, elements, floors, and which element hosts each bar.
- Calculated from the exported geometry: concrete volume (closed solids), bar length (centreline), weight (d²/162 kg/m). No waste is added.

## Limits to know
- Anything drawn in a browser can be copied by someone determined. The files hold no Revit ids, names, comments, materials or site position, but the geometry itself is there. There is no download button.
- This repository is public. **A private or client-only project must never be added here**, not even on a branch.

## Later: private viewing for one client
The page only needs a folder address (`data-project`). For a private project that folder must be served by the office system, not by GitHub Pages: the client signs in, the server checks that this client may see this project, and returns the three files with short-lived addresses and `Cache-Control: private`. A hidden link is not protection.

## Events
Sent through `BASE.track` (js/track.js), which decides alone whether anything leaves: only on basebimkw.com and only after the visitor agreed. The office counter keeps a fixed list of names, so the viewer uses those and invents none: `model_open`, `model_load`, `model_fail`, `model_time`, `model_rotate`, `model_zoom`, `model_element`, `model_floor`, `model_isolate` (layer: an element kind, `bars`, `D16`, `see-through`), `model_section`, `model_explode`, `model_full`, `model_reset`, `villa_start` and `villa_end` (the guided tour), always with `model` = the folder name. The quote button is counted as `similar_quote` with `rebar-viewer`, WhatsApp as `whatsapp_click`. Never sent: every mouse movement, or anything about a person.
