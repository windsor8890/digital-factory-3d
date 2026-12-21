# DF-01 Digital Factory 2.0 · Model 3 Giga Factory

[简体中文](README.md) · [English](README.en.md)

A single-file, offline 3D digital-factory twin: the product becomes a **Model 3-class pure-electric fastback sedan**, and the plant is rebuilt as an EV-native process with **7 production zones and 25 simulated stations** — cell & material store → giga casting & stamping → body-in-white → paint → structural battery & drive unit → Model 3 final assembly → EOL, fast-charge & dispatch. The 2.0 cutaway overview is the default entry; the complete shell plus the **pre-upgrade 2.0 video and page** are preserved.

**▶ Open [`digital-factory-3d.html`](digital-factory-3d.html)** — double-click to run (Chrome / Edge, no network required).

> **Current 2.0 screenshots (1080p, exported with this pass)**: [overview](exports/DF-01-2.0-overview.png) · [giga casting](exports/DF-01-2.0-giga-casting.png) · [battery & drive](exports/DF-01-2.0-battery-drive.png) · [final assembly](exports/DF-01-2.0-assembly.png) · [EOL & charging](exports/DF-01-2.0-eol-charging.png) · [Model 3 close-up](exports/DF-01-2.0-model3-closeup.png) · [front](exports/DF-01-2.0-model3-front.png) · [rear](exports/DF-01-2.0-model3-rear.png) · [side](exports/DF-01-2.0-model3-side.png) · [front/rear refinement before-after](exports/DF-01-2.0-model3-refine-before-after.png) · [CHG cars before-after](exports/DF-01-2.0-chg-refine-before-after.png) · [complete shell](exports/DF-01-2.0-full-shell.png)

> **Pre-upgrade 2.0 video / archive (kept intact, never overwritten)**
> Note: these are the earlier general-EV-factory 2.0 showcase video/page. The current 2.0 is the Model 3 revision (main file, screenshots and `MODEL-2.0.md`).
> - Video: [`exports/DF-01-2.0-overview-cutaway-tour-1080p60.mp4`](exports/DF-01-2.0-overview-cutaway-tour-1080p60.mp4) (1920×1080 / 60fps / 1:39, 148 MB; sha256 `be2b10e00c6cc87c8c4b8a7c0bdb275e3c67852f399b49987ff3d377cbb14426`)
> - Earlier 2.0 single-file page: [`exports/DF-01-2.0-digital-factory.html`](exports/DF-01-2.0-digital-factory.html)
> - Poster / tour frames: [`DF-01-2.0-overview-cutaway-tour-poster.jpg`](exports/DF-01-2.0-overview-cutaway-tour-poster.jpg), [`DF-01-2.0-overview-cutaway-tour-tour.jpg`](exports/DF-01-2.0-overview-cutaway-tour-tour.jpg), [`.sha256`](exports/DF-01-2.0-overview-cutaway-tour-1080p60.sha256)
> - Earlier 2.0 build record: [`src-df/MODEL-2.0-legacy.md`](src-df/MODEL-2.0-legacy.md)

## What changed in the current 2.0 (Model 3 revision)

### Product: a Model 3-class EV sedan

- New body built from scratch: 4.72 × 1.85 × 1.44 m, 2.875 m wheelbase; closed grille-less nose, slim lamps, one continuous black-glass canopy, fastback tail, through rear lamp bar, low-drag 19" wheels and a left-rear charge port.
- **Front/rear refinement (second pass)**: rounded closed nose with a sculpted curved hood (centre spine + fender shoulders), swept-back smoked headlamps with white DRL + projector lenses, wide slim lower intake with a horizontal blade + dark air curtains; rounded fastback tail with a short ducktail, curved trunk lid, thicker through red bar + wrap-around C-hook tail lamps, rounded bumper/diffuser/plate recess/reflectors. Complete cars now get dark side glass from stage 5; the open-door display car and early stages still show the cabin.
- Visible EV hardware: structural cell-to-pack battery, rear drive unit, orange HV harness, charge port and SOC bars, minimalist cabin and 15.4" centre screen.
- 16 moving line cars + 7 static cars; every car stays at 2 meshes (paint + dark), with shared pre-merged stage geometry.
- A design reference only — no official Tesla logos; body/badges/signage use `MODEL 3` / `GIGA FACTORY` / `M3`.

### Process & layout: 7 production zones

| Zone | Name | Process / stations |
| --- | --- | --- |
| Z01 | CELL & MATERIAL STORE | Cell-module aisle A, casting aisle B, stamped-part aisle C; ASRS-01..03, DOCK-IN, AGV-01; cell stillages and a cross-AGV cell-kit transfer gantry feeding Z05 |
| Z02 | GIGA CASTING & STAMPING | GP-01 rear giga casting, GP-02 front casting, ST-01 compact stamping line, XF-01 casting transfer/trim; old PR-01..04 press line retired |
| Z03 | BODY-IN-WHITE | WB-01..04; previous 2.0 rounded weld robots retained, plus casting locators, FRONT/REAR/STAMP signs and follow-through castings |
| Z04 | PAINT SHOP | PT-01, OV-01; previous 2.0 booths/robots/oven retained, signage retargeted to Model 3 paint |
| Z05 | BATTERY & DRIVE UNIT (new centre zone) | BP-01 cell stacking, BP-02 structural pack, BP-03 pack test, DU-01 drive unit; pack/drive handoff carts to final assembly |
| Z06 | FINAL ASSEMBLY | AS-01 / AS-02 Model 3 lines, OC-01 overhead conveyor; 13 station types across two skillet lines |
| Z07 | EOL, CHARGE & DISPATCH | EOL-01 light tunnel, CHG-01 DC fast-charge test (3 × 250 kW posts + 2 charging cars + PV canopy), DOCK-OUT outbound docks |
| Z08 | SUPPORT (hidden) | Control room / LV / maintenance; excluded from the HUD zone rail, energy bars and production stats |

- 25 simulated stations, 26 semantic models (25 stations + `BUILDING`), 34 close-detail groups.
- Process chain: cells/materials → giga casting + stamping → BIW → paint → structural pack/drive unit → assembly → EOL/fast charge → dispatch.
- The east staff car park adds 4 outdoor supercharging/delivery bays under the PV canopy plus a `MODEL 3` product sign, echoing indoor CHG-01.

### Model 3 assembly: 14 progressive stages

`BIW SHELL → STRUCTURAL PACK → DRIVE UNIT → TORQUE → CLOSURES → GLASS ROOF → INTERIOR → FLUID FILL → WHEELS → TRIM → TORQUE → INSPECT → CHARGE → COMPLETE`

Each stage maps to one station cell; 16 line cars progress by threshold. Complete cars carry dark side glass and the black-glass canopy from stage 5; the four-window-open display car and stages 0–4 still expose the minimalist cabin and open shell.

### HUD, views & default entry

- **The current 2.0 opens on the new cutaway overview**: the new layout, Z05 battery/drive line and Model 3 assembly are visible immediately. `S`, the “完整” button or `?shell=full` opens the complete shell; `?shell=cutaway` forces the interior.
- **The label layer is now opt-in**: off by default for clean framing; `L`, the “标签” button or `?labels=1` turns it on. The data layer stays on by default.
- 7-row zone rail, 7 energy bars, 8 dock views (overview + Z01..Z07) and keys `1–7` are all rebuilt for the current 2.0.
- The pre-upgrade 2.0 complete shell, tower, sawtooth roof, operations centre, front yard and main equipment remain; facades, interior walls, floor stencils, product signs and the outdoor supercharging area are updated.
- The current 2.0 tour is rewritten as 10 continuous shots, about 98 s, looping seamlessly (overview → Z01 → Z02 → Z03 → Z04 → Z05 → Z06 → Z07 → pull-up → overview).

## Preserved capabilities

- **Real-time twin**: OEE / output / WIP / energy / alarms, zone outlines, projected labels, energy/material pulses, station beacons and click-to-inspect.
- **Complete-shell + cutaway**: the 7-key `FACTORY_SHELL` API is preserved; in complete mode the data/label layers, zone rail and picking are disabled and restored on exit.
- **Offline single file**: three.js r160 inlined; models, textures and charts are procedural; zero external requests.
- **Close detail**: 34 close groups stay hidden in overview and appear with distance in zones or station focus; all 25 stations expose `anchors.focus`.

## Controls

- Drag to orbit · wheel to zoom · click a zone or machine to inspect
- Keys: `1–7` zones, `0` overview, `D` data layer, `L` labels, `S` shell toggle, `Space` tour, `B` bars, `F` fullscreen, `H` hide UI, `Esc` leave complete mode / close panels
- Station links: `?station=AS-01`, `?station=GP-01`, `?station=BP-02`, `?station=CHG-01`
- Tour/recording: `?film=1`; HUD tour `?tour=1`; freeze at `?tourat=25`; `?shell=full` / `?shell=cutaway`; default is cutaway with labels off
- Labels `?labels=1`; data off with `?nodata=1`

## Build

```bash
node build-df.js
```

`src-df/` fragments are concatenated with three.js inlined, producing `digital-factory-3d.html`. The current 2.0 adds `src-df/47-ev.js` (Z05 battery/drive + CHG-01) and updates `10-util`, `30-building`, `40-process`, `45-logistics`, `50-assembly`, `60-data`, `90-boot` and `shell.html`.

## Verification

```bash
node qa-df/model3-check.mjs --gpu=1 --screens=1
```

Integrated current-2.0 check (1440×900, headless Chrome; `--gpu=1` uses hardware ANGLE, default SwiftShader, offline; `--screens=0` runs assertions only):

- **37 / 37 checks pass**
- 7 production zones, 25 stations, 26 semantic models, 34 close groups; `GP-01/02`, `ST-01`, `XF-01`, `BP-01..03`, `DU-01`, `CHG-01` are in the right zones and the old `PR-01..04` are gone
- 16 line cars, **2 meshes each**, 14 Model 3 stages; all 25 stations have `anchors.focus`
- Default entry is the 2.0 cutaway with labels off and data on; `?shell=full`, `S` toggle/restore, `?labels=1` and the `?station=AS-01` deep link all work
- No console errors, no NaN geometry warnings, no uncaught exceptions, no external requests
- Reference metrics (1440×900 / offline / hardware ANGLE): cutaway overview about 399 draw calls / 0.97M triangles / 86 programs / 60 fps; complete shell about 431 draw calls / 1.01M triangles / 81 programs; complete car stage 13 about 11.75k tris; single file about 1.76 MB
- Screenshots/report: `qa-df/model3-overview.png`, `model3-full-shell.png`, `model3-landing.png`, `model3-labels.png`, `model3-assembly.png`, `model3-close-as01.png` and `qa-df/model3-report.json`; front/rear refinement comparison: `exports/DF-01-2.0-model3-refine-before-after.png`

The earlier-2.0 check remains as `qa-df/model2-check.mjs` and defaults to the archived `exports/DF-01-2.0-digital-factory.html`; the current 2.0 uses `qa-df/model3-check.mjs` (the “model3” refers to the Model 3 car).

> Telemetry is illustrative (DEMO TELEMETRY); the current 2.0 remains offline and procedural. The Model 3 reference is a design study, not an official Tesla product page.

## Docs

- Current 2.0 build spec & QA record: [`src-df/MODEL-2.0.md`](src-df/MODEL-2.0.md)
- Contract (with current 2.0 notes): [`src-df/CONTRACT.md`](src-df/CONTRACT.md)
- Earlier 2.0 history: [`src-df/MODEL-2.0-legacy.md`](src-df/MODEL-2.0-legacy.md)
- 1.0 prompt (with current 2.0 note): [`PROMPT-数字工厂.md`](PROMPT-数字工厂.md)
