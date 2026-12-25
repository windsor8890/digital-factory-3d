# DF-01 Digital Factory 2.0 · Model 3 Giga Factory

[简体中文](README.md) · [English](README.en.md)

A single-file, offline 3D digital-factory twin: the product becomes a **Model 3-class pure-electric fastback sedan**, and the plant is rebuilt as an EV-native process with **7 production zones and 25 simulated stations** — cell & material store → giga casting & stamping → body-in-white → paint → structural battery & drive unit → Model 3 final assembly → EOL, fast-charge & dispatch. The 2.0 cutaway overview is the default entry; the complete shell plus the **pre-upgrade 2.0 video and page** are preserved.

**▶ Open [`digital-factory-3d.html`](digital-factory-3d.html)** — double-click to run (Chrome / Edge, no network required).

> **Current 2.0 screenshots (1080p, exported with this pass)**: [overview](exports/DF-01-2.0-overview.png) · [giga casting](exports/DF-01-2.0-giga-casting.png) · [battery & drive](exports/DF-01-2.0-battery-drive.png) · [final assembly](exports/DF-01-2.0-assembly.png) · [EOL & charging](exports/DF-01-2.0-eol-charging.png) · [Model 3 close-up](exports/DF-01-2.0-model3-closeup.png) · [front](exports/DF-01-2.0-model3-front.png) · [rear](exports/DF-01-2.0-model3-rear.png) · [side](exports/DF-01-2.0-model3-side.png) · [front/rear refinement before-after](exports/DF-01-2.0-model3-refine-before-after.png) · [CHG cars before-after](exports/DF-01-2.0-chg-refine-before-after.png) · [complete shell](exports/DF-01-2.0-full-shell.png)

> **Pre-upgrade 2.0 video / archive (kept intact, never overwritten)**
> Note: these are the earlier general-EV-factory 2.0 showcase video/page. The current 2.0 is the Model 3 revision (main file, screenshots and `MODEL-2.0.md`). The earlier 2.0 build record has been removed from the repo; its history remains in Git.
> - Video (kept locally, not in Git): `exports/DF-01-2.0-overview-cutaway-tour-1080p60.mp4` (1920×1080 / 60fps / 1:39, 148 MB; exceeds GitHub's per-file limit, so it stays local; sha256 `be2b10e00c6cc87c8c4b8a7c0bdb275e3c67852f399b49987ff3d377cbb14426`)
> - Earlier 2.0 single-file page: [`exports/DF-01-2.0-digital-factory.html`](exports/DF-01-2.0-digital-factory.html)
> - Poster / tour frames: [`DF-01-2.0-overview-cutaway-tour-poster.jpg`](exports/DF-01-2.0-overview-cutaway-tour-poster.jpg), [`DF-01-2.0-overview-cutaway-tour-tour.jpg`](exports/DF-01-2.0-overview-cutaway-tour-tour.jpg), [`.sha256`](exports/DF-01-2.0-overview-cutaway-tour-1080p60.sha256)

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

<details>
<summary><strong>Spatial Bounds (7+1 Zones) &amp; 25-Station Coordinate Reference</strong></summary>

#### Hall & Zone Bounds (`src-df/10-util.js`, metres; `+x` east, `+z` south, `+y` up)
- **Hall**: `156 × 80 m` (`x ∈ [-78, 78]`, `z ∈ [-40, 40]`, `floorY = 0`, `trussY = 13.5`, `wallTop = 15.8`)
- **Central AGV Spine**: `z ∈ [-3, 3]` · **Clear Cross-Aisles**: `x ∈ [-50, -47]`, `[13, 17]`, `[60, 64]`, `z ∈ [34, 40]`
- **Overhead Transfer Bridge (Z04 → Z06)**: `x ∈ [13, 20]`, `z ∈ [-4, 10]`, `y = 7.2 m`

| Zone | Name | `x0..x1` (m) | `z0..z1` (m) | Size (W×D) | Stations |
| --- | --- | --- | --- | --- | --- |
| `Z01` | CELL & MATERIAL STORE | `-76..-50` | `-34..34` | `26×68` | `ASRS-01..03`, `DOCK-IN`, `AGV-01` |
| `Z02` | GIGA CASTING & STAMPING | `-47..-14` | `-34..-6` | `33×28` | `GP-01`, `GP-02`, `ST-01`, `XF-01` |
| `Z03` | BODY-IN-WHITE | `-47..-14` | `6..34` | `33×28` | `WB-01..04` |
| `Z04` | PAINT SHOP | `-9..13` | `-33..-4` | `22×29` | `PT-01`, `OV-01` |
| `Z05` | BATTERY & DRIVE UNIT | `-8..14` | `4..34` | `22×30` | `BP-01..03`, `DU-01` |
| `Z06` | FINAL ASSEMBLY | `17..62` | `6..34` | `45×28` | `AS-01`, `AS-02`, `OC-01` |
| `Z07` | EOL, CHARGE & DISPATCH | `62..76` | `4..36` | `14×32` | `EOL-01`, `CHG-01`, `DOCK-OUT` |
| `Z08` | SUPPORT *(hidden from HUD)* | `16..60` | `-40..-24` | `44×16` | Control room (`x: 20..38, z: -38..-25`), LV, maintenance |

#### 25 Simulated Stations (`SIM.stations`)
| ID | Zone | Kind | Cycle (s) | Name | Beacon `(x, y, z)` | Proxy Center / Box `(w×h×d)` |
| --- | --- | --- | --- | --- | --- | --- |
| `ASRS-01` | Z01 | `crane` | 58 | CELL STORE CRANE A | `(-69.38, 23.2, 0)` | `(-69.9, 11.0, 0)` / `2.6×21.0×4.0` |
| `ASRS-02` | Z01 | `crane` | 63 | CELL STORE CRANE B | `(-62.58, 23.2, 0)` | `(-63.1, 11.0, 0)` / `2.6×21.0×4.0` |
| `ASRS-03` | Z01 | `crane` | 68 | CELL STORE CRANE C | `(-55.78, 23.2, 0)` | `(-56.3, 11.0, 0)` / `2.6×21.0×4.0` |
| `DOCK-IN` | Z01 | `dock` | 74 | CELL INBOUND (3 doors) | `(-77.15, 5.6, 0)` | `(-77.75, 2.4, 0)` / `2.4×4.8×46.0` |
| `AGV-01` | Z01 | `agv` | 46 | CELL KIT AGV (4 units) | `(-64.3, 2.2, -5.0)` | Dynamic `AGV-01..04` / `2.6×1.3×1.5` |
| `GP-01` | Z02 | `casting` | 82 | REAR GIGA CAST | `(-41.3, 10.52, -26.1)` | `(-41.3, 5.55, -25.0)` / `10.6×11.1×11.6` |
| `GP-02` | Z02 | `casting` | 90 | FRONT GIGA CAST | `(-30.1, 10.52, -26.1)` | `(-30.1, 5.55, -25.0)` / `10.6×11.1×11.6` |
| `ST-01` | Z02 | `stamping` | 56 | COMPACT STAMPING | `(-19.2, 6.9, -8.95)` | `(-19.2, 3.85, -19.7)` / `8.3×7.7×22.2` |
| `XF-01` | Z02 | `transfer` | 46 | CASTING TRANSFER & TRIM | `(-35.5, 12.43, -16.6)` | `(-35.5, 6.4, -13.8)` / `21.9×12.8×10.8` |
| `WB-01` | Z03 | `robot` | 58 | GIGA BIW 01 | `(-37.5, 5.45, 11.25)` | `(-37.5, 2.6, 14)` / `16.8×5.0×6.2` |
| `WB-02` | Z03 | `robot` | 58 | GIGA BIW 02 | `(-19.5, 5.45, 11.25)` | `(-19.5, 2.6, 14)` / `16.8×5.0×6.2` |
| `WB-03` | Z03 | `robot` | 58 | GIGA BIW 03 | `(-37.5, 5.45, 23.25)` | `(-37.5, 2.6, 26)` / `16.8×5.0×6.2` |
| `WB-04` | Z03 | `robot` | 58 | GIGA BIW 04 | `(-19.5, 5.45, 23.25)` | `(-19.5, 2.6, 26)` / `16.8×5.0×6.2` |
| `PT-01` | Z04 | `booth` | 58 | PAINT BOOTH | `(-7.7, 8.42, -9.3)` | `(-1.5, 4.1, -19.5)` / `15.4×8.2×23.4` |
| `OV-01` | Z04 | `oven` | 58 | PAINT OVEN | `(12.4, 6.36, -11.2)` | `(9.5, 3.1, -19.5)` / `7.4×6.2×19.4` |
| `BP-01` | Z05 | `line` | 46 | CELL STACKING | `(-2.4, 3.86, 13.45)` | `(-2.4, 1.8, 10.7)` / `5.4×3.6×6.4` |
| `BP-02` | Z05 | `line` | 48 | STRUCTURAL PACK | `(3.2, 3.86, 13.45)` | `(3.2, 1.8, 10.7)` / `5.2×3.6×6.4` |
| `BP-03` | Z05 | `test` | 52 | PACK TEST | `(8.8, 3.86, 13.45)` | `(8.8, 1.8, 10.7)` / `5.4×3.6×6.4` |
| `DU-01` | Z05 | `line` | 50 | DRIVE UNIT | `(2.6, 3.86, 24.82)` | `(2.6, 1.7, 26.6)` / `15.2×3.4×9.6` |
| `AS-01` | Z06 | `line` | 58 | FINAL ASSEMBLY A (13 cells) | `(36.2, 4.30, 14.1)` | `(40, 1.7, 12)` / `44×3.0×4.6` |
| `AS-02` | Z06 | `line` | 58 | FINAL ASSEMBLY B (13 cells) | `(36.2, 4.30, 25.9)` | `(40, 1.7, 28)` / `44×3.0×4.6` |
| `OC-01` | Z06 | `conveyor` | 140 | OVERHEAD CONVEYOR | `(42.0, 7.35, 10.5)` | `(40.5, 6.2, 9.7)` / `41×1.8×2.6` |
| `EOL-01` | Z07 | `test` | 58 | EOL LIGHT TUNNEL | `(66.4, 4.55, 12)` | `(67.0, 2.1, 20)` / `7.2×4.2×24` |
| `CHG-01` | Z07 | `test` | 64 | DC FAST CHARGE (3×250 kW) | `(68.3, 5.74, 32.9)` | `(68.1, 2.0, 34.4)` / `11.9×4.6×3.8` |
| `DOCK-OUT` | Z07 | `dock` | 82 | OUTBOUND DOCKS (2 doors) | `(77.15, 5.6, 20)` | `(77.75, 2.4, 20)` / `2.4×4.8×22.0` |

</details>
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

## Repository layout

- [`digital-factory-3d.html`](digital-factory-3d.html) — single-file build (open offline)
- [`src-df/`](src-df/) — maintainable source fragments (build inputs)
- [`docs/`](docs/) — build/QA record, authoring contract, reproducible prompt; see [`docs/README.md`](docs/README.md)
- [`exports/`](exports/) — current 2.0 screenshots + pre-upgrade 2.0 archive; see [`exports/README.md`](exports/README.md)
- [`qa-df/`](qa-df/) — automated checks and video-capture scripts (QA reports, screenshots and temporary builds are local-only)
- [`vendor/`](vendor/) — inlined Three.js r160

## Docs

- Docs index: [`docs/README.md`](docs/README.md)
- Current 2.0 build spec & QA record: [`docs/MODEL-2.0.md`](docs/MODEL-2.0.md)
- Contract (with current 2.0 notes): [`docs/CONTRACT.md`](docs/CONTRACT.md)
- 1.0 prompt (with current 2.0 note): [`docs/PROMPT-数字工厂.md`](docs/PROMPT-数字工厂.md)
