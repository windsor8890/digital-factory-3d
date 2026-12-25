/* ============================================================
   50 · assembly — EV SEDAN 总装线 / FINAL ASSEMBLY (Z06) + EOL (Z07)
   ----------------------------------------
   DF-01 2.0 hero line: a pure-electric fastback sedan
   (unofficial study, no automaker marks) built from shared pre-merged
   stage geometry and fitted with a structural battery pack, rear drive
   unit, glass roof, minimalist cabin, aero wheels and a charge port.

   Z06 (x 17..62, z 6..34): two skillet lines (z=12 / z=28, x 18..62),
        13 stations each, 8 cars per line on a continuous ring that
        feeds the Z07 EOL light tunnel and dispatch doors. Every one of
        the 16 moving cars switches between 14 pre-merged progressive
        assembly states as it crosses station cells; parked staging cars
        stay complete. Overhead parts conveyor OC-01 continues the paint
        transfer bridge; robots, racks, operators.
   Z07 (x 62..76, z 4..36): EOL light tunnel + roller / alignment test
        (EOL-01), charge check at the finished-car bays, dispatch drive,
        six parked finished cars + one loading-bay car with open doors.
        CHG-01 (DC fast charge test) is built by the EV module in the
        south strip of Z07 (z 32.4..35.2); this module keeps z<=30.8.

   14 stages / 13 thresholds:
     BIW SHELL -> STRUCTURAL PACK -> DRIVE UNIT -> TORQUE -> CLOSURES ->
     GLASS ROOF -> INTERIOR -> FLUID FILL -> WHEELS -> TRIM -> TORQUE ->
     INSPECT -> CHARGE -> COMPLETE
   Stations: AS-01 (line A), AS-02 (line B), OC-01 (overhead), EOL-01
   ============================================================ */
(function () {
  "use strict";

  /* ---------------------------------------------------------------
     layout — obey CONTRACT / AX.assemblyLines
     --------------------------------------------------------------- */
  const X0 = 18, X1 = 62;                        // line extent (x)
  const PITCH = 3.4, NST = 13;                   // station pitch
  const EOL_X0 = 64.0, EOL_X1 = 70.4;            // light tunnel
  const DISPATCH_X = 73.5;                       // completeUnit here
  const LINE_LEN = X1 - X0;                      // 44 m
  const RING_LEN = DISPATCH_X - X0;              // 55.5 m (line + eol drive)
  const CPL = 8;                                 // cars per line
  const SPACING = RING_LEN / CPL;                // 6.9375 m
  const TAKT = 58;                               // sim seconds
  const LINE_SPEED = SPACING / TAKT;             // m per sim second
  const CAR_Y = 0.34;                            // skillet conveyor top
  const FADE_IN = 2.0, FADE_OUT = 1.5;           // ring fade zones (m)
  const OC_Y = 6.85;                             // overhead conveyor height
  const OC_Z_FWD = 10.5, OC_Z_RET = 8.9;         // overhead tracks (line A)
  const OC_FWD = 38.6, OC_TURN = Math.PI * 0.8;
  const OC_LOOP = 2 * OC_FWD + 2 * OC_TURN;

  const ST_X = [];
  for (let i = 0; i < NST; i++) ST_X.push(X0 + 1.7 + i * PITCH);   // 19.7 .. 60.5

  /* A car changes state when its centre crosses a station-cell boundary,
     so each station shows the EV sedan assembly state for that process
     step. The last boundary is the exit to EOL, after the transfer
     station; stage 13 (COMPLETE) covers the Z07 EOL / dispatch drive. */
  const CAR_STAGE_THRESHOLDS = [];
  for (let i = 0; i < NST - 1; i++) CAR_STAGE_THRESHOLDS.push((ST_X[i] + ST_X[i + 1]) * 0.5 - X0);
  CAR_STAGE_THRESHOLDS.push(LINE_LEN);
  const CAR_STAGE_NAMES = [
    "BIW SHELL", "STRUCTURAL PACK", "DRIVE UNIT", "TORQUE", "CLOSURES",
    "GLASS ROOF", "INTERIOR", "FLUID FILL", "WHEELS", "TRIM", "TORQUE",
    "INSPECT", "CHARGE", "COMPLETE",
  ];
  /* Parts added by each stage (see buildCarKit for the EV sedan part
     groups).  A stage's parts are visible from the moment the car
     enters that station's cell. */
  const CAR_STAGE_ADD = [
    { paint: ["shell"], dark: ["cavity", "skid"] },          // 0  BIW SHELL
    { paint: [], dark: ["pack"] },                           // 1  STRUCTURAL PACK
    { paint: [], dark: ["drive"] },                          // 2  DRIVE UNIT
    { paint: [], dark: ["torque1"] },                        // 3  TORQUE (pack / drive bolts)
    { paint: ["doors", "hood", "trunk"], dark: ["doorTrim"] }, // 4  CLOSURES
    { paint: [], dark: ["glass", "sideGlass"] },             // 5  GLASS ROOF + side glass
    { paint: [], dark: ["interior"] },                       // 6  INTERIOR
    { paint: [], dark: ["fluids"] },                         // 7  FLUID FILL
    { paint: [], dark: ["wheels"] },                         // 8  WHEELS (skid removed)
    { paint: ["mirrors"], dark: ["trim"] },                   // 9  TRIM
    { paint: [], dark: ["torque2"] },                        // 10 TORQUE (final)
    { paint: [], dark: ["inspect"] },                        // 11 INSPECT
    { paint: ["chargeFlap"], dark: ["charge"] },             // 12 CHARGE (port + indicator)
    { paint: [], dark: ["final"] },                          // 13 COMPLETE
  ];
  function carStageAt(r) {
    let s = 0;
    while (s < CAR_STAGE_THRESHOLDS.length && r >= CAR_STAGE_THRESHOLDS[s]) s++;
    return s;
  }

  const ST_EN = ["BODY DROP", "STRUCTURAL PACK", "DRIVE UNIT", "TORQUE", "CLOSURES", "GLASS ROOF", "INTERIOR", "FLUIDS", "WHEELS", "TRIM", "ALIGN", "INSPECT", "TRANSFER"];

  // station layout: t = equipment type, side = -1 north / +1 south
  const DEFS = [
    { t: "bodyDrop", side: -1 },
    { t: "pack", side: -1, gantry: true },
    { t: "drive", side: 1, gantry: true },
    { t: "torque", side: -1 },
    { t: "closures", side: 1 },
    { t: "glassRoof", side: -1, gantry: true },
    { t: "interior", side: 1 },
    { t: "fluids", side: 1 },
    { t: "wheels", side: -1 },
    { t: "trim", side: 1 },
    { t: "align", side: -1, gantry: true },
    { t: "inspect", side: 1 },
    { t: "transfer", side: -1 },
  ];

  /* ---------------------------------------------------------------
     geometry helpers (no materials needed)
     --------------------------------------------------------------- */
  /* ---------------------------------------------------------------
     geometry helpers (no materials needed)
     --------------------------------------------------------------- */
  /* ---------------------------------------------------------------
     geometry helpers (no materials needed)
     --------------------------------------------------------------- */
  /* ---------------------------------------------------------------
     geometry helpers (no materials needed)
     --------------------------------------------------------------- */
  /* ---------------------------------------------------------------
     geometry helpers (no materials needed)
     --------------------------------------------------------------- */
  /* === CAR-GEO-BEGIN === */
  const _o = new T.Object3D();
  const _m = new T.Matrix4();
  const _m2 = new T.Matrix4();
  const _q = new T.Quaternion();
  const _eu = new T.Euler();
  const _v = new T.Vector3();
  const _one = new T.Vector3(1, 1, 1);
  const _col = new T.Color();

  function xf(geo, x, y, z, rx, ry, rz) {
    _o.position.set(x || 0, y || 0, z || 0);
    _o.rotation.set(rx || 0, ry || 0, rz || 0);
    _o.scale.set(1, 1, 1);
    _o.updateMatrix();
    geo.applyMatrix4(_o.matrix);
    return geo;
  }
  function bx(w, h, d, x, y, z, rx, ry, rz) {
    return xf(new T.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
  }
  function cyl(r, h, seg, x, y, z, rx, ry, rz) {
    return xf(new T.CylinderGeometry(r, r, h, seg || 10), x, y, z, rx, ry, rz);
  }
  function colorize(geo, hex) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    _col.setHex(hex);
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = _col.r; arr[i * 3 + 1] = _col.g; arr[i * 3 + 2] = _col.b;
    }
    g.setAttribute("color", new T.BufferAttribute(arr, 3));
    return g;
  }
  // Box aligned between two points (local x along the bar) — pillars, wipers, arms.
  function bar3(x0, y0, z0, x1, y1, z1, w, d) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4;
    const g = new T.BoxGeometry(len, w || 0.05, d || 0.05);
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), new T.Vector3(dx / len, dy / len, dz / len));
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), q, new T.Vector3(1, 1, 1)));
    return g;
  }
  // Smooth hose / cable tube through 3D points (HV cable, coolant lines).
  function hose(pts, r, seg) {
    const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2])));
    return new T.TubeGeometry(curve, Math.max(5, pts.length * 2), r, seg || 4, false);
  }
  // Circular arc points (car body wheel-arch profile).
  function arcPts(cx, cy, r, a0, a1, n) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * (i / n);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    return pts;
  }
  // Side-profile extrusion centred on z (bevel adds ~bevel to x/y and bevel each z side).
  // `steps` subdivides the extruded walls across z, giving real cross-width vertices
  // so the top / nose / tail surfaces can be warped into curved panels.
  function extrudeProfile(pts, bevel, depth, steps) {
    const shp = new T.Shape();
    shp.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) shp.lineTo(pts[i][0], pts[i][1]);
    shp.closePath();
    const g = new T.ExtrudeGeometry(shp, {
      depth: depth, steps: steps || 1, bevelEnabled: true, bevelSegments: 1,
      bevelSize: bevel, bevelThickness: bevel, curveSegments: 1,
    });
    g.translate(0, 0, -depth / 2);
    return g;
  }
  // Smooth vertex normals: average face normals of coincident vertices so warped
  // body panels / lofted glass shade as curved surfaces instead of facets.
  function smoothNormals(g, eps) {
    const q = eps || 0.006;
    const p = g.attributes.position;
    let n = g.attributes.normal;
    if (!n) { g.computeVertexNormals(); n = g.attributes.normal; }
    const map = new Map();
    const keys = new Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const k = Math.round(p.getX(i) / q) + "," + Math.round(p.getY(i) / q) + "," + Math.round(p.getZ(i) / q);
      keys[i] = k;
      let a = map.get(k);
      if (!a) { a = [0, 0, 0]; map.set(k, a); }
      a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i);
    }
    const out = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const a = map.get(keys[i]);
      const l = Math.hypot(a[0], a[1], a[2]) || 1;
      out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l;
    }
    g.setAttribute("normal", new T.BufferAttribute(out, 3));
    return g;
  }

  /* ---------------- small vector / interpolation helpers ---------------- */
  function sm(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function interpAsc(tbl, v) {
    if (v <= tbl[0][0]) return tbl[0][1];
    for (let i = 1; i < tbl.length; i++) {
      if (v <= tbl[i][0]) {
        const a = tbl[i - 1], b = tbl[i];
        return a[1] + (b[1] - a[1]) * ((v - a[0]) / (b[0] - a[0]));
      }
    }
    return tbl[tbl.length - 1][1];
  }
  function vsub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function vadd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function vmul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function vdot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function vcross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function vnorm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function vlerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  // Align a geometry's local `fromAxis` with direction n and move it to p.
  function placeGeo(geo, p, n, fromAxis) {
    const f = fromAxis || [0, 0, 1];
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(f[0], f[1], f[2]), new T.Vector3(n[0], n[1], n[2]));
    geo.applyMatrix4(new T.Matrix4().compose(new T.Vector3(p[0], p[1], p[2]), q, new T.Vector3(1, 1, 1)));
    return geo;
  }

  /* ---------------------------------------------------------------
     EV SEDAN REFERENCE (unofficial study, no automaker marks)
     L 4.72 · W 1.85 · H 1.44 m · wheelbase 2.875 m (1.49 / -1.385)
     Front is +x. Local y=0 is the tyre contact patch (ground / skillet
     conveyor top). Car body is lifted to CAR_Y on the line.
     --------------------------------------------------------------- */
  const SEDAN = {
    L: 4.72, W: 1.85, H: 1.44, WB: 2.875,
    FAX: 1.49, RAX: -1.385, WR: 0.345, TW: 0.245, WZ: 0.748,
    BEV: 0.045, CBEV: 0.04,
  };
  const SEDANC = {
    bodyDk: 0x15181b, lampLens: 0x2a343c, under: 0x16191c, underDk: 0x111416, arch: 0x121415,
    cav: 0x1d2023, cavDk: 0x15181b, cavRib: 0x282d31,
    skid: 0x333a41, skidDk: 0x252b30, skidPad: 0x6b7379, amber: 0xe2a92b,
    tray: 0x2f353b, trayDk: 0x24292e, frame: 0x384047, cell: 0x8b959c, cellDk: 0x6d7780,
    hv: 0xd95c1e, hvDk: 0xb5481a,
    motor: 0x4a5158, motorDk: 0x2b3136, inverter: 0x5b636a, reducer: 0x3a4147, subframe: 0x2a2f34,
    hub: 0x5c6369,
    glass: 0x0e161b, glassDk: 0x0a1014, pillar: 0x080c0f, glassSide: 0x0d181e,
    seat: 0x1d2023, seatDk: 0x2b3035, seatLt: 0x9a958b, carpet: 0x191b1d,
    dash: 0x22262a, dashTop: 0x1b1e21, wood: 0xc7bda8, screen: 0x1e3a46, screenGlow: 0x6fb6c8,
    tyre: 0x0b0c0d, tyreDk: 0x16181a, rim: 0x30363c, rimLip: 0xb4b9bd, blade: 0xaab0b4,
    hubCap: 0x1f2326, disc: 0x8f959a, caliper: 0xc04a2a,
    trim: 0x101214, trimDk: 0x0c0e10, silver: 0xb6bcc0, chrome: 0xd6dadd,
    lamp: 0x0b0f12, lampLed: 0xf2fbff, lampCell: 0xb9d0da, tail: 0xff4426, tailDk: 0x5a1610,
    chargeLed: 0x8fe6b8, plate: 0xdedbd2, plateBlue: 0x2b4f86, sticker: 0xe8e4da,
    res: 0x2b3136, resDk: 0x343b41, capBlue: 0x2c78c2, capYellow: 0xe2a92b, capOrange: 0xd95c1e,
    rad: 0x2a3036, fin: 0x8f969c,
    diffuser: 0x0d0f11, intake: 0x0a0c0e,
  };

  /* ---------------- body side profiles (outline, pre-bevel) ---------------- */
  // Rounded, low nose + rounded fastback tail with a short ducktail; wheel-arch notches.
  const SEDAN_FRONT_ARCH = arcPts(SEDAN.FAX, SEDAN.WR, 0.405, -0.212, PI + 0.212, 12);
  const SEDAN_FRONT_PTS = [
    [0.90, 0.26], [0.90, 0.945], [1.00, 0.955], [1.18, 0.950], [1.40, 0.932],
    [1.62, 0.905], [1.82, 0.870], [2.00, 0.828], [2.16, 0.782], [2.26, 0.748],
    [2.30, 0.720], [2.315, 0.685], [2.315, 0.610], [2.315, 0.520], [2.300, 0.460],
    [2.265, 0.410], [2.210, 0.370], [2.140, 0.335], [2.050, 0.305], [1.960, 0.285], [1.895, 0.272],
  ].concat(SEDAN_FRONT_ARCH, [[0.90, 0.26]]);
  const SEDAN_REAR_ARCH = arcPts(SEDAN.RAX, SEDAN.WR, 0.405, PI + 0.212, -0.212, 12);
  const SEDAN_REAR_PTS = [
    [-0.99, 0.26], [-0.99, 0.930], [-1.12, 0.948], [-1.34, 0.965], [-1.58, 0.978],
    [-1.80, 0.985], [-2.00, 0.995], [-2.16, 1.000], [-2.24, 0.995], [-2.30, 0.972],
    [-2.315, 0.935], [-2.315, 0.870], [-2.315, 0.800], [-2.305, 0.715], [-2.280, 0.630],
    [-2.230, 0.555], [-2.160, 0.485], [-2.070, 0.420], [-1.970, 0.365], [-1.860, 0.312],
    [-1.790, 0.274],
  ].concat(SEDAN_REAR_ARCH, [[-0.99, 0.26]]);
  // Top outline tables (pre-bevel outline y; the top wall sits ~0.036 above these).
  const SEDAN_FRONT_TOP = [
    [0.90, 0.945], [1.00, 0.955], [1.18, 0.950], [1.40, 0.932], [1.62, 0.905],
    [1.82, 0.870], [2.00, 0.828], [2.16, 0.782], [2.26, 0.748], [2.30, 0.720], [2.315, 0.685],
  ];
  const SEDAN_REAR_TOP = [
    [-2.315, 0.935], [-2.30, 0.972], [-2.24, 0.995], [-2.16, 1.000], [-2.00, 0.995],
    [-1.80, 0.985], [-1.58, 0.978], [-1.34, 0.965], [-1.12, 0.948], [-0.99, 0.930],
  ];
  // Nose / tail face tables, keyed by height y (outline x).
  const SEDAN_NOSE_Y = [
    [0.272, 1.895], [0.285, 1.960], [0.305, 2.050], [0.335, 2.140], [0.370, 2.210],
    [0.410, 2.265], [0.460, 2.300], [0.520, 2.315], [0.610, 2.315], [0.685, 2.315],
  ];
  const SEDAN_TAIL_Y = [
    [0.365, -1.970], [0.420, -2.070], [0.485, -2.160], [0.555, -2.230], [0.630, -2.280],
    [0.710, -2.305], [0.790, -2.315], [0.855, -2.315], [0.920, -2.315],
  ];
  function noseOutlineX(y) { return interpAsc(SEDAN_NOSE_Y, clamp(y, 0.272, 0.685)); }
  function tailOutlineX(y) { return interpAsc(SEDAN_TAIL_Y, clamp(y, 0.365, 0.92)); }
  function noseFaceX(y) { return noseOutlineX(y) + SEDAN.BEV; }
  function tailFaceX(y) { return tailOutlineX(y) - SEDAN.BEV; }
  // Bevel-expanded nose / tail face placement. `yo` is the outline height in the
  // tables above; the point is offset by BEV + `off` along the true face normal,
  // so trims / intakes / lamps sit flush on the curved (undercut) fascia.
  const SEDAN_TAIL_FULL = [[0.274, -1.790], [0.312, -1.860]].concat(SEDAN_TAIL_Y);
  function noseSurf(yo, z, off) {
    const yc = clamp(yo, 0.272, 0.685);
    const xo = interpAsc(SEDAN_NOSE_Y, yc);
    const y0 = Math.max(0.272, yc - 0.012), y1 = Math.min(0.685, yc + 0.012);
    const s = (interpAsc(SEDAN_NOSE_Y, y1) - interpAsc(SEDAN_NOSE_Y, y0)) / (y1 - y0 || 1e-4);
    const l = Math.hypot(1, s) || 1;
    const d = SEDAN.BEV + (off || 0);
    return mapF(xo + d / l, yc - s * d / l, z);
  }
  function tailSurf(yo, z, off) {
    const yc = clamp(yo, 0.274, 0.92);
    const xo = interpAsc(SEDAN_TAIL_FULL, yc);
    const y0 = Math.max(0.274, yc - 0.012), y1 = Math.min(0.92, yc + 0.012);
    const s = (interpAsc(SEDAN_TAIL_FULL, y1) - interpAsc(SEDAN_TAIL_FULL, y0)) / (y1 - y0 || 1e-4);
    const l = Math.hypot(1, s) || 1;
    const d = SEDAN.BEV + (off || 0);
    return mapR(xo - d / l, yc + s * d / l, z);
  }

  /* ---------------- body warp: plan rounding, taper, section curvature ---------------- */
  const SEDAN_ZMAX = 0.925;
  function gySide(y) { return 1 - 0.070 * sm((y - 0.72) / 0.26) - 0.060 * sm((0.47 - y) / 0.22); }
  function taperF(x) { return 1 - 0.110 * sm((x - 1.20) / 1.16); }
  function taperR(x) { return 1 - 0.110 * sm((-x - 1.20) / 1.16); }
  function bendF(x) { return 0.090 * sm((x - 1.90) / 0.46); }
  function bendR(x) { return 0.095 * sm((-x - 1.90) / 0.46); }
  // Map a pre-warp point on the front / rear clip into the rounded body.
  function mapF(x, y, z) {
    const zn = z / SEDAN_ZMAX;
    return [x - bendF(x) * zn * zn, y, z * taperF(x) * gySide(y)];
  }
  function mapR(x, y, z) {
    const zn = z / SEDAN_ZMAX;
    return [x + bendR(x) * zn * zn, y, z * taperR(x) * gySide(y)];
  }
  function boxMask(v, a, b, e) { return sm((v - a) / e) * sm((b - v) / e); }
  function hoodMask(x, z) { return boxMask(x, 0.955, 2.155, 0.045) * (1 - sm((Math.abs(z) - 0.63) / 0.09)); }
  function trunkMask(x, z) { return boxMask(-x, 1.745, 2.235, 0.045) * (1 - sm((Math.abs(z) - 0.62) / 0.09)); }
  // Analytic top surfaces (pre-warp y): crown + centre ridge + fender/rear haunches.
  function topRawF(x, z) {
    const u = clamp(z / 0.88, -1, 1);
    const xc = clamp(x, 0.90, 2.315);
    let y = interpAsc(SEDAN_FRONT_TOP, xc) + 0.036 + (0.040 - 0.018 * sm((x - 1.0) / 1.15)) * (1 - u * u);
    y += 0.016 * Math.exp(-Math.pow((Math.abs(u) - 0.80) / 0.16, 2)) * sm((x - 0.95) / 0.45);
    y += 0.010 * Math.exp(-Math.pow(u / 0.24, 2)) * sm((x - 0.95) / 0.55);
    return y;
  }
  function topRawR(x, z) {
    const u = clamp(z / 0.88, -1, 1);
    const xc = clamp(x, -2.315, -0.99);
    let y = interpAsc(SEDAN_REAR_TOP, xc) + 0.036 + 0.032 * (1 - u * u);
    y += 0.016 * Math.exp(-Math.pow((Math.abs(u) - 0.80) / 0.16, 2)) * sm((-x - 0.95) / 0.45);
    return y;
  }
  // Recessed shell top under the hood / trunk lids (a shallow bowl so the dark
  // bay can show before CLOSURES without any overlay poking through the paint).
  function topShellF(x, z) { return topRawF(x, z) - 0.032 * hoodMask(x, z); }
  function topShellR(x, z) { return topRawR(x, z) - 0.027 * trunkMask(x, z); }

  // World-space helpers used by every attached part (lid, bay, lamp, plate ...).
  function frontTopW(x, z, off, raw) { return mapF(x, (raw ? topRawF(x, z) : topShellF(x, z)) + (off || 0), z); }
  function rearTopW(x, z, off, raw) { return mapR(x, (raw ? topRawR(x, z) : topShellR(x, z)) + (off || 0), z); }
  function frontNoseW(y, z, off) { return mapF(noseFaceX(y) + (off || 0), y, z); }
  function rearTailW(y, z, off) { return mapR(tailFaceX(y) - (off || 0), y, z); }
  function sideW(x, y, s, off) {
    const P = mapR(x, y, s * SEDAN_ZMAX);
    P[2] += s * (off || 0);
    return P;
  }
  // Numeric normal of a parametric patch fn(u,v) -> [x,y,z], oriented by hint.
  function surfNormal(fn, u, v, du, dv, hint) {
    const p = fn(u, v), a = fn(u + du, v), b = fn(u, v + dv);
    let n = vnorm(vcross(vsub(a, p), vsub(b, p)));
    if (vdot(n, hint) < 0) n = vmul(n, -1);
    return n;
  }

  /* ---------------- fastback glass canopy (shared by shell + trim) ---------------- */
  const CAN_Y = [
    [-1.86, 1.065], [-1.62, 1.185], [-1.32, 1.315], [-0.96, 1.412], [-0.58, 1.440],
    [-0.14, 1.436], [0.16, 1.396], [0.46, 1.290], [0.70, 1.140], [0.86, 1.035],
  ];
  const CAN_W = [
    [-1.86, 0.665], [-1.62, 0.675], [-1.32, 0.688], [-0.96, 0.695], [-0.58, 0.690],
    [-0.14, 0.700], [0.16, 0.712], [0.46, 0.725], [0.70, 0.732], [0.86, 0.740],
  ];
  function canY(x) { return interpAsc(CAN_Y, clamp(x, -1.86, 0.86)); }
  function canW(x) { return interpAsc(CAN_W, clamp(x, -1.86, 0.86)); }
  function canCrown(x) { return 0.050 + 0.032 * Math.exp(-Math.pow((x + 0.35) / 0.72, 2)) - 0.035 * sm((-x - 1.35) / 0.45); }
  function canSurfY(x, z) { const u = clamp(z / canW(x), -1.05, 1.05); return canY(x) - canCrown(x) * u * u; }
  function canPt(x, z, off) { return [x, canSurfY(x, z) + (off || 0), z]; }
  function canEdgeY(x) { return canY(x) - canCrown(x); }
  function canNormal(x, z) {
    const e = 0.02;
    const p = canPt(x, z), a = canPt(x + e, z), b = canPt(x, z + e);
    let n = vnorm(vcross(vsub(a, p), vsub(b, p)));
    if (n[1] < 0) n = vmul(n, -1);
    return n;
  }

  /* ---------------- surface builders ---------------- */
  // Parametric patch fn(u,v) -> [x,y,z], auto-oriented toward `outward`, smooth normals.
  function patchGeo(nu, nv, fn, outward, eps) {
    const pos = [], idx = [];
    for (let iu = 0; iu <= nu; iu++) for (let iv = 0; iv <= nv; iv++) {
      const p = fn(iu / nu, iv / nv);
      pos.push(p[0], p[1], p[2]);
    }
    const cols = nv + 1;
    const p0 = fn(0, 0), p1 = fn(1 / Math.max(1, nu), 0), p2 = fn(0, 1 / Math.max(1, nv));
    const n = vcross(vsub(p1, p0), vsub(p2, p0));
    // default (a,b,c) winding faces -n, so flip when n already points outward
    const flip = vdot(n, outward) > 0;
    for (let iu = 0; iu < nu; iu++) for (let iv = 0; iv < nv; iv++) {
      const a = iu * cols + iv, b = a + 1, c = a + cols, d = c + 1;
      if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    smoothNormals(g, eps || 0.012);
    return g;
  }
  // Thin curved lid (hood / trunk): top + bottom grids plus rounded perimeter walls.
  function topPanelGeo(x0, x1, zH, yFn, offTop, offBot, nx, nz, mapFn, eps) {
    const cols = nz + 1, rows = nx + 1;
    const top = [], bot = [];
    const at = (x, z, off) => mapFn(x, yFn(x, z) + off, z);
    for (let ix = 0; ix < rows; ix++) {
      const x = x0 + (x1 - x0) * ix / nx;
      for (let iz = 0; iz < cols; iz++) {
        const z = -zH + 2 * zH * iz / nz;
        top.push(at(x, z, offTop));
        bot.push(at(x, z, offBot));
      }
    }
    const pos = [], idx = [];
    function cell(arr, flip) {
      const o = pos.length / 3;
      for (const p of arr) pos.push(p[0], p[1], p[2]);
      for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
        const a = o + ix * cols + iz, b = a + 1, c = a + cols, d = c + 1;
        if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
      }
    }
    cell(top, false);
    cell(bot, true);
    function quad(p0, p1, p2, p3) {
      const o = pos.length / 3;
      pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const T00 = top[0], T10 = top[nx * cols], T01 = top[nz], T11 = top[nx * cols + nz];
    const B00 = bot[0], B10 = bot[nx * cols], B01 = bot[nz], B11 = bot[nx * cols + nz];
    quad(T01, T00, B00, B01);
    quad(T10, T11, B11, B10);
    quad(T00, T10, B10, B00);
    quad(T11, T01, B01, B11);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    smoothNormals(g, eps || 0.014);
    return g;
  }
  // Swept band (curved headlight / tail-lamp bar / pillar / roof rail) sitting on a
  // surface: pts = centreline, nrms = outward normals, width across, thick proud.
  function sweptBand(pts, nrms, width, thick, opts) {
    const n = pts.length;
    const rings = [], tangents = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const pa = pts[Math.max(0, i - 1)], pb = pts[Math.min(n - 1, i + 1)];
      const t = vnorm(vsub(pb, pa));
      tangents.push(t);
      let nn = nrms[i];
      const d = vdot(nn, t);
      nn = vnorm(vsub(nn, vmul(t, d)));
      const b = vnorm(vcross(t, nn));
      const w = typeof width === "function" ? width(i / Math.max(1, n - 1)) : width;
      const th = typeof thick === "function" ? thick(i / Math.max(1, n - 1)) : thick;
      const lat = opts && opts.lat !== undefined ? (typeof opts.lat === "function" ? opts.lat(i / Math.max(1, n - 1)) : opts.lat) : 0;
      const noff = opts && opts.off !== undefined ? opts.off : 0;
      const c = vadd(vadd(p, vmul(nn, th * 0.16 + noff)), vmul(b, lat));
      const hw = w * 0.5, ht = th * 0.5;
      rings.push([
        vadd(vadd(c, vmul(b, hw)), vmul(nn, ht)),
        vadd(vsub(c, vmul(b, hw)), vmul(nn, ht)),
        vsub(vsub(c, vmul(b, hw)), vmul(nn, ht)),
        vsub(vadd(c, vmul(b, hw)), vmul(nn, ht)),
      ]);
    }
    const pos = [];
    function quad(p0, p1, p2, p3, cen) {
      let nrm = vcross(vsub(p1, p0), vsub(p2, p0));
      const mid = [(p0[0] + p1[0] + p2[0] + p3[0]) * 0.25, (p0[1] + p1[1] + p2[1] + p3[1]) * 0.25, (p0[2] + p1[2] + p2[2] + p3[2]) * 0.25];
      if (vdot(nrm, vsub(mid, cen)) < 0) { const tmp = p1; p1 = p3; p3 = tmp; }
      for (const p of [p0, p1, p2, p0, p2, p3]) pos.push(p[0], p[1], p[2]);
    }
    for (let i = 0; i < n - 1; i++) {
      const cen = vlerp(pts[i], pts[i + 1], 0.5);
      for (let k = 0; k < 4; k++) quad(rings[i][k], rings[i][(k + 1) % 4], rings[i + 1][(k + 1) % 4], rings[i + 1][k], cen);
    }
    const c0 = vadd(pts[0], vmul(tangents[0], 1.5));
    const c1 = vadd(pts[n - 1], vmul(tangents[n - 1], -1.5));
    quad(rings[0][0], rings[0][1], rings[0][2], rings[0][3], c0);
    quad(rings[n - 1][0], rings[n - 1][1], rings[n - 1][2], rings[n - 1][3], c1);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    smoothNormals(g, 0.008);
    return g;
  }
  // Resample a list of [x,y,z] + outward-hint points into a smooth path + normals.
  function samplePath(list, count, hintFn) {
    const outP = [], outN = [];
    for (let k = 0; k < count; k++) {
      const t = k / (count - 1) * (list.length - 1);
      const i = Math.min(list.length - 2, Math.floor(t)), f = t - i;
      const p = vlerp(list[i], list[i + 1], f);
      outP.push(p);
      outN.push(vnorm(hintFn(p)));
    }
    return { pts: outP, nrm: outN };
  }
  // Thin sticker / marker conforming to the canopy glass.
  function canopyPatch(w, h, x, z, off, arr, hex, dkFn) {
    const p = canPt(x, z), n = canNormal(x, z);
    const g = new T.BoxGeometry(w, 0.008, h);
    placeGeo(g, vadd(p, vmul(n, off || 0.007)), n, [0, 1, 0]);
    dkFn(arr, g, hex);
  }
  // Wheel-arch liner strip (dark, tucked just inside the body arch opening).
  function archLiner(ax, s, mapFn) {
    const R = 0.442;
    const zs = [0.52, 0.68, 0.82, 0.905];
    return patchGeo(8, zs.length - 1, (u, v) => {
      const a = -0.31 + (PI + 0.62) * u;
      const x = ax + R * Math.cos(a), y = SEDAN.WR + R * Math.sin(a);
      const zi = v * (zs.length - 1), k = Math.min(zs.length - 2, Math.floor(zi)), f = zi - k;
      const z = s * lerp(zs[k], zs[k + 1], f);
      return mapFn(x, y, z);
    }, [0, -1, 0], 0.02);
  }

  /* ---------------------------------------------------------------
     CAR KIT — pure-electric fastback EV sedan, faces +x
     Rounded warped-extrusion body, lofted glass canopy + side glass,
     swept headlamps / through tail-lamp, curved lids & bumpers.
     Named part groups are pre-merged into shared stage geometry so all
     16 line cars stay at 2 draw calls each (paint + dark).
       paint : shell / hood / trunk / doors / mirrors / chargeFlap / openDoors
       dark  : cavity, skid, pack, drive, torque1, doorTrim, glass, sideGlass,
               interior, fluids, wheels, trim, torque2, inspect, charge,
               final, openDoorTrim (all vertex-coloured)
     --------------------------------------------------------------- */
  function buildCarKit() {
    const P = { shell: [], doors: [], hood: [], trunk: [], mirrors: [], chargeFlap: [], openDoors: [] };
    const D = {
      cavity: [], skid: [], pack: [], drive: [], torque1: [], doorTrim: [], glass: [], sideGlass: [],
      interior: [], fluids: [], wheels: [], trim: [], torque2: [], inspect: [],
      charge: [], final: [], openDoorTrim: [],
    };

    function dk(arr, geo, hex) { arr.push(colorize(geo, hex)); }
    function pt(arr, geo) { arr.push(geo); }

    /* ---------------- body shell: rounded front + rear clips ---------------- */
    function warpFrontGeo(g) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const xc = clamp(x, 0.90, 2.315);
        const ot = interpAsc(SEDAN_FRONT_TOP, xc);
        if (y >= ot - 0.008) {
          const az = Math.abs(z);
          if (az <= 0.88) y = topShellF(xc, z);
          else {
            const t = Math.min(1, (az - 0.88) / 0.045);
            const yi = topShellF(xc, Math.sign(z) * 0.88);
            y = yi + (ot - yi) * t;
          }
        }
        const Pw = mapF(x, y, z);
        p.setXYZ(i, Pw[0], Pw[1], Pw[2]);
      }
      g.computeVertexNormals();
      return smoothNormals(g, 0.006);
    }
    function warpRearGeo(g) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const xc = clamp(x, -2.315, -0.99);
        const ot = interpAsc(SEDAN_REAR_TOP, xc);
        if (y >= ot - 0.008) {
          const az = Math.abs(z);
          if (az <= 0.88) y = topShellR(xc, z);
          else {
            const t = Math.min(1, (az - 0.88) / 0.045);
            const yi = topShellR(xc, Math.sign(z) * 0.88);
            y = yi + (ot - yi) * t;
          }
        }
        const Pw = mapR(x, y, z);
        p.setXYZ(i, Pw[0], Pw[1], Pw[2]);
      }
      g.computeVertexNormals();
      return smoothNormals(g, 0.006);
    }
    pt(P.shell, warpFrontGeo(extrudeProfile(SEDAN_FRONT_PTS, SEDAN.BEV, 1.76, 5)));
    pt(P.shell, warpRearGeo(extrudeProfile(SEDAN_REAR_PTS, SEDAN.BEV, 1.76, 5)));

    /* ---------------- rockers + beltline rails bridge the open door aperture ---------------- */
    function loftClosed(xs, secFn, mapFn, outHint) {
      // xs: array of x; secFn(x) -> closed section [[z,y], ...]; closed loft, no caps
      const pos = [], idx = [];
      const nSec = secFn(xs[0]).length;
      for (let ix = 0; ix < xs.length; ix++) {
        const sec = secFn(xs[ix]);
        for (const [z, y] of sec) {
          const Pw = mapFn(xs[ix], y, z);
          pos.push(Pw[0], Pw[1], Pw[2]);
        }
      }
      for (let ix = 0; ix < xs.length - 1; ix++) for (let k = 0; k < nSec; k++) {
        const a = ix * nSec + k, b = ix * nSec + (k + 1) % nSec;
        const c = a + nSec, d = b + nSec;
        idx.push(a, b, c, b, d, c);
      }
      // auto-orient the whole strip toward outHint
      let flip = false;
      if (outHint) {
        const ia = idx[0], ib = idx[1], ic = idx[2];
        const A = [pos[ia * 3], pos[ia * 3 + 1], pos[ia * 3 + 2]];
        const B = [pos[ib * 3], pos[ib * 3 + 1], pos[ib * 3 + 2]];
        const C = [pos[ic * 3], pos[ic * 3 + 1], pos[ic * 3 + 2]];
        const nr = vcross(vsub(B, A), vsub(C, A));
        flip = vdot(nr, outHint) < 0;
      }
      if (flip) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      smoothNormals(g, 0.012);
      return g;
    }
    for (const s of [1, -1]) {
      // painted lower sill (between the arches; dark rocker trim overlays its lower half)
      pt(P.shell, loftClosed([-0.945, -0.4, 0.2, 0.855], () => [
        [s * 0.868, 0.215], [s * 0.882, 0.27], [s * 0.900, 0.365], [s * 0.76, 0.37], [s * 0.76, 0.215],
      ], (x, y, z) => [x, y, z], [0, 0, s]));
      // beltline rail / shoulder roll (also carries the side-glass base)
      pt(P.shell, loftClosed([-0.945, -0.72, -0.45, -0.18, 0.12, 0.42, 0.68, 0.86, 0.90], () => [
        [s * 0.868, 0.900], [s * 0.868, 0.936], [s * 0.864, 0.962], [s * 0.846, 0.982],
        [s * 0.812, 0.992], [s * 0.772, 0.988], [s * 0.760, 0.960], [s * 0.760, 0.900],
      ], (x, y, z) => [x, y, z], [0, 0, s]));
      // A-pillar: broad at the cowl, hugging the windshield / side-glass edge to the roof
      {
        const raw = [[0.95, 0.985, 0.848], [0.905, 1.000, 0.835], [0.86, 1.025, 0.822], [0.78, 1.070, 0.800], [0.66, 1.135, 0.780],
          [0.52, 1.205, 0.762], [0.38, 1.270, 0.744], [0.26, 1.320, 0.728], [0.17, 1.355, 0.716]];
        const pts = raw.map((p) => [p[0], p[1], s * p[2]]);
        const nrms = pts.map((p) => vnorm([p[0] - 0.35, p[1] - 0.70, p[2]]));
        pt(P.shell, sweptBand(pts, nrms, (t) => lerp(0.094, 0.062, t), 0.032));
      }
    }
    // roof bows under the glass roof (visible stages 0-4, before the canopy)
    pt(P.shell, bx(0.075, 0.05, 1.24, 0.42, 1.238, 0));
    pt(P.shell, bx(0.075, 0.05, 1.26, -0.12, 1.362, 0));
    pt(P.shell, bx(0.075, 0.05, 1.22, -0.72, 1.352, 0));

    /* ---------------- rear quarter sails (body-colour C-pillar / haunch) ---------------- */
    (function buildQuarterSails() {
      const rows = 8, cols = 3;
      for (const s of [1, -1]) {
        const xs = [];
        for (let i = 0; i < rows; i++) xs.push(-1.86 + 0.96 * i / (rows - 1)); // -1.86 .. -0.90
        const inner = (x) => [x, canEdgeY(x) - 0.004, s * (canW(x) + 0.002)];
        const outer = (x) => {
          const belt = [x, 0.982, s * 0.858];
          const rear = rearTopW(x, 0.872, 0, true);
          const t = sm((-x - 0.99) / 0.10);
          return vlerp(belt, rear, t);
        };
        function spt(x, u) {
          const a = inner(x), b = outer(x);
          const p = vlerp(a, b, u);
          p[1] += 0.011 * Math.sin(PI * u) * sm((x + 1.86) / 0.35);
          return p;
        }
        const outG = patchGeo(rows - 1, cols - 1, (u, v) => spt(xs[Math.round(u * (rows - 1))], v), [0.2, 1, s * 0.6], 0.018);
        pt(P.shell, outG);
        // inner skin (so the sail reads solid through the open door/window on the bay car)
        const inG = patchGeo(rows - 1, cols - 1, (u, v) => {
          const p = spt(xs[Math.round(u * (rows - 1))], v);
          return [p[0] - 0.004, p[1] - 0.032, p[2] - s * 0.030];
        }, [-0.2, -1, -s * 0.6], 0.02);
        pt(P.shell, inG);
        // close the perimeter between outer and inner skins
        const rim = [];
        for (let i = 0; i < rows; i++) rim.push([i, 0]);
        for (let j = 1; j < cols; j++) rim.push([rows - 1, j]);
        for (let i = rows - 2; i >= 0; i--) rim.push([i, cols - 1]);
        for (let j = cols - 2; j >= 0; j--) rim.push([0, j]);
        const rimPts = rim.map(([i, j]) => spt(xs[i], j / (cols - 1)));
        const rimIn = rimPts.map((p) => [p[0] - 0.004, p[1] - 0.032, p[2] - s * 0.030]);
        const rp = [];
        for (let i = 0; i < rimPts.length; i++) {
          const a = rimPts[i], b = rimPts[(i + 1) % rimPts.length], c = rimIn[i], d = rimIn[(i + 1) % rimIn.length];
          for (const p of [a, b, c, b, d, c]) rp.push(p[0], p[1], p[2]);
        }
        const rg = new T.BufferGeometry();
        rg.setAttribute("position", new T.Float32BufferAttribute(rp, 3));
        rg.computeVertexNormals();
        smoothNormals(rg, 0.02);
        pt(P.shell, rg);
      }
    })();

    /* ---------------- hood + trunk lids (CLOSURES) ---------------- */
    pt(P.hood, topPanelGeo(0.985, 2.125, 0.672, topRawF, 0.004, -0.015, 7, 5, mapF, 0.012));
    pt(P.trunk, topPanelGeo(-2.195, -1.795, 0.664, topRawR, 0.003, -0.013, 6, 5, mapR, 0.012));

    /* ---------------- closures: 4 doors (mapped to the curved body side) ---------------- */
    function doorSurfZ(x, y) {
      const v = clamp((y - 0.6625) / 0.2925, -1.2, 1.2);
      const u1 = (x - 0.4125) / 0.4425, u2 = (x + 0.51) / 0.42;
      const u = Math.abs(x - 0.4125) < Math.abs(x + 0.51) ? u1 : u2;
      const bulge = 0.010 * Math.max(0, 1 - Math.min(1, u * u)) * Math.max(0, 1 - 0.5 * Math.min(1, v * v));
      return 0.925 * gySide(y) - 0.004 + bulge;
    }
    function doorPanelGeo(x0, x1, side) {
      const cx = (x0 + x1) / 2, len = x1 - x0, yc = 0.6625, H = 0.585;
      const g = new T.BoxGeometry(len, H, 0.056, 4, 3, 1);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = cx + p.getX(i), y = yc + p.getY(i), lz = p.getZ(i);
        p.setXYZ(i, x, y, side * (doorSurfZ(x, y) - 0.028 + lz));
      }
      g.computeVertexNormals();
      smoothNormals(g, 0.012);
      return g;
    }
    for (const s of [1, -1]) {
      pt(P.doors, doorPanelGeo(-0.030, 0.855, s));     // front door
      pt(P.doors, doorPanelGeo(-0.930, -0.090, s));    // rear door
    }

    /* ---------------- slim mirrors (TRIM, paint caps) ---------------- */
    for (const s of [1, -1]) {
      const cap = new T.SphereGeometry(1, 10, 6);
      cap.scale(0.102, 0.040, 0.060);
      xf(cap, 0.665, 1.020, s * 1.000, 0, -s * 0.10, 0);
      smoothNormals(cap, 0.012);
      pt(P.mirrors, cap);
      // dark mirror glass on the rear face + slim stalk to the shoulder
      dk(D.trim, bx(0.012, 0.056, 0.090, 0.568, 1.020, s * 1.004, 0, -s * 0.10, 0), 0x1d2a31);
      dk(D.trim, bar3(0.705, 0.982, s * 0.868, 0.668, 1.005, s * 0.965, 0.044, 0.036), SEDANC.trimDk);
    }

    /* ---------------- open doors for the loading-bay car ---------------- */
    function handleParts(xh, side, y) {
      y = y || 0.86;
      const z0 = doorSurfZ(xh, y);
      const tilt = -side * 0.30;
      return [
        [bx(0.22, 0.056, 0.020, xh, y, side * (z0 + 0.001), tilt, 0, 0), 0x0c0e10],
        [bx(0.20, 0.034, 0.026, xh, y, side * (z0 + 0.011), tilt, 0, 0), 0xc2c8cc],
        [bx(0.06, 0.024, 0.028, xh - 0.078, y, side * (z0 + 0.013), tilt, 0, 0), 0x868d93],
      ];
    }
    function openDoor(x0, x1, side, hingeFront, angle) {
      const hingeX = hingeFront ? x1 : x0;
      const hz = side * 0.882;
      const cxp = (x0 + x1) / 2, len = x1 - x0;
      const parts = [];
      parts.push([doorPanelGeo(x0, x1, side), "paint"]);
      // inner door card following the door's tumblehome
      const inner = new T.BoxGeometry(len - 0.08, 0.54, 0.028, 3, 2, 1);
      {
        const p = inner.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = cxp + p.getX(i), y = 0.665 + p.getY(i), lz = p.getZ(i);
          p.setXYZ(i, x, y, side * (doorSurfZ(x, y) - 0.058 - 0.014 + lz));
        }
        inner.computeVertexNormals();
        smoothNormals(inner, 0.012);
      }
      parts.push([inner, "trim", 0x23272b]);
      const hx = hingeFront ? x1 - 0.36 : x0 + 0.36;
      parts.push([bx(len - 0.20, 0.075, 0.050, cxp - 0.04, 0.79, side * (doorSurfZ(cxp, 0.79) - 0.070)), "trim", 0x34393e]);
      for (const [g, hex] of handleParts(hx, side)) parts.push([g, "trim", hex]);
      const mTo = new T.Matrix4().makeTranslation(-hingeX, 0, -hz);
      const mRot = new T.Matrix4().makeRotationY(angle);
      const mBack = new T.Matrix4().makeTranslation(hingeX, 0, hz);
      for (const [g, kind, hex] of parts) {
        g.applyMatrix4(mTo); g.applyMatrix4(mRot); g.applyMatrix4(mBack);
        if (kind === "paint") pt(P.openDoors, g);
        else dk(D.openDoorTrim, g, hex);
      }
    }
    for (const s of [1, -1]) {
      openDoor(-0.030, 0.855, s, true, s * 1.05);
      openDoor(-0.930, -0.090, s, false, -s * 1.05);
    }

    /* ---------------- cavity: BIW interior, wells, bays, subframe ---------------- */
    // bare floor (the structural pack drops on top of this in stage 1)
    dk(D.cavity, bx(1.80, 0.035, 1.50, -0.04, 0.335, 0), SEDANC.cavDk);
    for (const z of [-0.5, 0, 0.5]) dk(D.cavity, bx(1.74, 0.022, 0.10, -0.04, 0.362, z), SEDANC.cavRib);
    for (const s of [1, -1]) {
      dk(D.cavity, bx(1.78, 0.60, 0.035, -0.04, 0.67, s * 0.80), SEDANC.cav);
      dk(D.cavity, bx(1.80, 0.055, 0.030, -0.04, 0.50, s * 0.79), SEDANC.cavRib);
      dk(D.cavity, bx(1.80, 0.030, 0.035, -0.04, 0.765, s * 0.795), SEDANC.cavDk);
      dk(D.cavity, bx(1.70, 0.035, 0.045, -0.04, 0.53, s * 0.818), SEDANC.cavRib);
      dk(D.cavity, bx(1.70, 0.035, 0.045, -0.04, 0.82, s * 0.818), SEDANC.cavRib);
      dk(D.cavity, bx(0.05, 0.10, 0.06, 0.845, 0.70, s * 0.80), 0x676e74);
      dk(D.cavity, bx(0.05, 0.10, 0.06, -0.925, 0.70, s * 0.80), 0x676e74);
      // B-pillar lower (black, visible in the gap between the doors)
      dk(D.cavity, bx(0.078, 0.58, 0.060, -0.060, 0.66, s * 0.878), 0x1e2226);
      dk(D.cavity, bx(0.028, 0.07, 0.012, -0.060, 0.72, s * 0.900), 0x3a4045);
    }
    dk(D.cavity, bx(0.04, 0.60, 1.26, 0.855, 0.67, 0), SEDANC.cav);
    dk(D.cavity, bx(0.04, 0.58, 1.26, -0.935, 0.66, 0), SEDANC.cav);
    dk(D.cavity, bx(0.025, 0.16, 0.60, 0.832, 0.55, 0.36), 0x262b2f);
    // dark underbody panels below the painted clips
    dk(D.cavity, bx(1.14, 0.025, 1.40, 1.50, 0.212, 0), SEDANC.under);
    dk(D.cavity, bx(1.02, 0.025, 1.38, -1.52, 0.212, 0), SEDANC.under);
    for (const z of [-0.46, 0.46]) {
      dk(D.cavity, bx(1.05, 0.016, 0.07, 1.50, 0.196, z), SEDANC.underDk);
      dk(D.cavity, bx(0.95, 0.016, 0.07, -1.52, 0.196, z), SEDANC.underDk);
    }
    // dark wheel-well liners tucked inside the round arches (leave the centre open)
    dk(D.cavity, archLiner(SEDAN.FAX, 1, mapF), SEDANC.arch);
    dk(D.cavity, archLiner(SEDAN.FAX, -1, mapF), SEDANC.arch);
    dk(D.cavity, archLiner(SEDAN.RAX, 1, mapR), SEDANC.arch);
    dk(D.cavity, archLiner(SEDAN.RAX, -1, mapR), SEDANC.arch);
    // front subframe, steering rack and hubs (in the front arches before wheels)
    dk(D.cavity, bx(0.12, 0.10, 1.26, 1.30, 0.29, 0), 0x2b3035);
    dk(D.cavity, bx(0.10, 0.07, 0.10, 1.44, 0.30, 0), 0x2b3035);
    dk(D.cavity, cyl(0.035, 1.10, 8, 1.35, 0.31, 0, PI / 2), 0x3a4046);
    for (const s of [1, -1]) {
      dk(D.cavity, bar3(1.30, 0.29, s * 0.44, SEDAN.FAX, 0.33, s * 0.76, 0.06, 0.05), 0x3a4046);
      dk(D.cavity, cyl(0.080, 0.13, 12, SEDAN.FAX, SEDAN.WR, s * 0.775, PI / 2), SEDANC.hub);
      dk(D.cavity, cyl(0.030, 0.16, 8, SEDAN.FAX, SEDAN.WR, s * 0.775, PI / 2), 0x8f959a);
    }
    // dark frunk / trunk bays sitting in the shallow recessed shell top
    dk(D.cavity, patchGeo(7, 5, (u, v) => frontTopW(0.968 + 1.172 * u, -0.688 + 1.376 * v, 0.0026, false), [0, 1, 0]), 0x14181b);
    for (const zr of [-0.27, 0.27]) {
      dk(D.cavity, patchGeo(5, 1, (u, v) => frontTopW(1.06 + 1.0 * u, zr - 0.034 + 0.068 * v, 0.008, false), [0, 1, 0]), 0x242a2e);
    }
    dk(D.cavity, patchGeo(6, 5, (u, v) => rearTopW(-2.215 + 0.45 * u, -0.678 + 1.356 * v, 0.0026, false), [0, 1, 0]), 0x14181b);
    for (const zr of [-0.27, 0.27]) {
      dk(D.cavity, patchGeo(4, 1, (u, v) => rearTopW(-2.12 + 0.27 * u, zr - 0.034 + 0.068 * v, 0.008, false), [0, 1, 0]), 0x242a2e);
    }
    // cowl strip between the hood bay and the windshield base
    dk(D.cavity, patchGeo(2, 3, (u, v) => frontTopW(0.866 + 0.108 * u, -0.71 + 1.42 * v, 0.0032, false), [0, 1, 0]), 0x0d0f11);

    /* ---------------- assembly skid (removed at WHEELS) ---------------- */
    for (const s of [1, -1]) {
      dk(D.skid, bx(3.55, 0.16, 0.15, -0.05, 0.10, s * 0.66), SEDANC.skid);
      dk(D.skid, bx(3.55, 0.035, 0.19, -0.05, 0.185, s * 0.66), SEDANC.skidPad);
      for (const x of [-1.12, 0, 1.12]) {
        dk(D.skid, bx(0.28, 0.075, 0.28, x, 0.17, s * 0.66), SEDANC.skidPad);
        dk(D.skid, bx(0.13, 0.045, 0.15, x, 0.125, s * 0.66), SEDANC.amber);
      }
    }
    for (const x of [-1.12, 0, 1.12]) dk(D.skid, bx(0.12, 0.10, 1.44, x, 0.07, 0), SEDANC.skidDk);
    dk(D.skid, bx(0.16, 0.20, 1.30, 1.74, 0.12, 0), SEDANC.skid);
    dk(D.skid, bx(0.16, 0.20, 1.30, -1.84, 0.12, 0), SEDANC.skid);
    dk(D.skid, bx(0.24, 0.035, 0.18, 1.80, 0.235, 0), SEDANC.amber);
    dk(D.skid, bx(0.24, 0.035, 0.18, -1.90, 0.235, 0), SEDANC.amber);

    /* ---------------- structural battery pack (stage 1) ---------------- */
    dk(D.pack, bx(1.76, 0.12, 1.52, -0.04, 0.29, 0), SEDANC.tray);
    for (const z of [-0.56, -0.20, 0.20, 0.56]) {
      dk(D.pack, bx(1.66, 0.035, 0.085, -0.04, 0.218, z), SEDANC.trayDk);
    }
    for (const z of [-0.38, 0.38]) dk(D.pack, bx(1.58, 0.022, 0.050, -0.04, 0.198, z), SEDANC.hvDk);
    dk(D.pack, bx(1.76, 0.05, 0.10, -0.04, 0.405, 0.71), SEDANC.frame);
    dk(D.pack, bx(1.76, 0.05, 0.10, -0.04, 0.405, -0.71), SEDANC.frame);
    dk(D.pack, bx(0.10, 0.05, 1.52, 0.80, 0.405, 0), SEDANC.frame);
    dk(D.pack, bx(0.10, 0.05, 1.52, -0.88, 0.405, 0), SEDANC.frame);
    for (let k = 0; k < 5; k++) {
      const cx = -0.70 + k * 0.34;
      for (const s of [-1, 1]) {
        dk(D.pack, bx(0.30, 0.055, 0.58, cx, 0.415, s * 0.36), k % 2 ? SEDANC.cellDk : SEDANC.cell);
        dk(D.pack, bx(0.24, 0.022, 0.50, cx, 0.446, s * 0.36), 0x2a3036);
        dk(D.pack, bx(0.055, 0.030, 0.075, cx + 0.10, 0.455, s * 0.57), 0x23282c);
      }
    }
    dk(D.pack, bx(1.58, 0.020, 0.040, -0.04, 0.448, 0), SEDANC.hv);
    dk(D.pack, bx(0.14, 0.07, 0.18, 0.83, 0.42, -0.40), SEDANC.hv);
    dk(D.pack, bx(0.12, 0.05, 0.14, 0.83, 0.42, 0.40), 0x23282c);

    /* ---------------- rear drive unit (stage 2) ---------------- */
    for (const s of [1, -1]) {
      dk(D.drive, bx(1.02, 0.08, 0.10, -1.42, 0.30, s * 0.55), SEDANC.subframe);
      dk(D.drive, bx(0.12, 0.10, 0.16, -1.88, 0.31, s * 0.55), SEDANC.subframe);
      dk(D.drive, bx(0.12, 0.10, 0.16, -0.98, 0.31, s * 0.55), SEDANC.subframe);
      dk(D.drive, cyl(0.085, 0.14, 12, SEDAN.RAX, SEDAN.WR, s * 0.775, PI / 2), SEDANC.hub);
      dk(D.drive, cyl(0.030, 0.17, 8, SEDAN.RAX, SEDAN.WR, s * 0.775, PI / 2), 0x8f959a);
    }
    dk(D.drive, bx(0.12, 0.08, 1.16, -1.88, 0.30, 0), SEDANC.subframe);
    dk(D.drive, bx(0.12, 0.08, 1.16, -0.98, 0.30, 0), SEDANC.subframe);
    dk(D.drive, cyl(0.045, 1.55, 10, SEDAN.RAX, SEDAN.WR, 0, PI / 2), 0x3a4045);
    dk(D.drive, cyl(0.135, 0.44, 12, -1.50, 0.385, 0.06, PI / 2), SEDANC.motor);
    for (const dz of [-0.12, 0.06, 0.22]) dk(D.drive, cyl(0.148, 0.035, 12, -1.50, 0.385, dz, PI / 2), SEDANC.motorDk);
    dk(D.drive, bx(0.36, 0.14, 0.32, -1.51, 0.545, 0.02), SEDANC.inverter);
    for (let k = 0; k < 4; k++) dk(D.drive, bx(0.30, 0.025, 0.035, -1.51, 0.622, -0.10 + k * 0.08), 0x3b4248);
    dk(D.drive, bx(0.11, 0.08, 0.13, -1.33, 0.58, 0.02), SEDANC.hv);
    dk(D.drive, bx(0.30, 0.30, 0.26, -1.45, 0.39, -0.32), SEDANC.reducer);
    dk(D.drive, cyl(0.115, 0.08, 12, -1.45, 0.39, -0.17, PI / 2), 0x2c3237);
    dk(D.drive, bx(0.16, 0.09, 0.05, -1.52, 0.47, 0.22), 0x2c3237);
    dk(D.drive, bx(0.12, 0.05, 0.16, -1.62, 0.46, -0.10), 0x2c3237);
    dk(D.drive, bx(0.10, 0.045, 0.14, -1.44, 0.50, 0.28), SEDANC.amber);
    dk(D.drive, hose([[-0.88, 0.44, -0.20], [-1.05, 0.47, -0.20], [-1.22, 0.56, -0.18], [-1.36, 0.60, -0.10]], 0.022, 5), SEDANC.hv);

    /* ---------------- battery / drive bolt torque (stage 3) ---------------- */
    const TORQUE1 = [
      [-0.86, 0.445, 0.70], [0.78, 0.445, 0.70], [-0.86, 0.445, -0.70], [0.78, 0.445, -0.70],
      [-0.86, 0.24, 0.72], [0.78, 0.24, 0.72], [-0.86, 0.24, -0.72], [0.78, 0.24, -0.72],
    ];
    for (const p of TORQUE1) {
      dk(D.torque1, bx(0.040, 0.016, 0.060, p[0], p[1], p[2]), SEDANC.amber);
      dk(D.torque1, cyl(0.020, 0.030, 6, p[0], p[1] + 0.010, p[2], 0, 0, 0), 0xb9bdc0);
    }
    for (const p of [[-1.88, 0.36, 0.55], [-1.88, 0.36, -0.55], [-0.98, 0.36, 0.55], [-0.98, 0.36, -0.55]]) {
      dk(D.torque1, bx(0.050, 0.020, 0.050, p[0], p[1], p[2]), SEDANC.amber);
    }
    dk(D.torque1, bx(0.080, 0.030, 0.050, -1.30, 0.70, 0.02), SEDANC.hv);
    dk(D.torque1, bx(0.055, 0.015, 0.075, 0.84, 0.455, -0.40), SEDANC.amber);
    /* ---------------- door trim: flush handles + shut lines (stage 4) ---------------- */
    function sideSeamV(xs, y0, y1, s, w) {
      return patchGeo(1, 5, (u, v) => {
        const y = y0 + (y1 - y0) * v;
        const x = xs + (u - 0.5) * w;
        return [x, y, s * (doorSurfZ(xs, y) + 0.0035)];
      }, [0, 0, s], 0.01);
    }
    function sideSeamH(x0, x1, y0, s, w) {
      return patchGeo(5, 1, (u, v) => {
        const x = x0 + (x1 - x0) * u;
        const y = y0 + (v - 0.5) * w;
        return [x, y, s * (doorSurfZ(x, y0) + 0.0035)];
      }, [0, 0, s], 0.01);
    }
    for (const s of [1, -1]) {
      for (const xh of [0.04, -0.72]) {
        for (const [g, hex] of handleParts(xh, s)) dk(D.doorTrim, g, hex);
      }
      for (const xs of [0.852, -0.027, -0.093, -0.932]) {
        dk(D.doorTrim, sideSeamV(xs, 0.375, 0.948, s, 0.011), SEDANC.trimDk);
      }
      dk(D.doorTrim, sideSeamH(0.372, -0.025, 0.375, s, 0.011), SEDANC.trimDk);
      dk(D.doorTrim, sideSeamH(-0.095, -0.928, 0.375, s, 0.011), SEDANC.trimDk);
    }

    /* ---------------- glass roof: canopy shell + side glass + pillars (stage 5) ----------------
       One continuous black-glass canopy runs windshield -> roof -> rear glass;
       dark side glass closes the greenhouse (stage 5+). A/B/C pillars, roof rails
       and window trim follow the glass; the open-door loading-bay car keeps its
       side glass out (windows down) so the interior stays visible through the doors.
       --------------------------------------------------------------- */
    (function buildCanopyShell() {
      const nx = 9, nz = 5, th = 0.036, cols = nz + 1;
      const xs = [];
      for (let i = 0; i <= nx; i++) xs.push(-1.86 + (0.86 + 1.86) * i / nx);
      const Tp = [], Bt = [];
      for (let ix = 0; ix <= nx; ix++) {
        const x = xs[ix], w = canW(x);
        const tr = [], br = [];
        for (let iz = 0; iz <= nz; iz++) {
          const z = (-1 + 2 * iz / nz) * w;
          const y = canSurfY(x, z);
          tr.push([x, y, z]);
          br.push([x, y - th, z * 0.986]);
        }
        Tp.push(tr); Bt.push(br);
      }
      const pos = [], idx = [];
      function put(arr, flip) {
        const o = pos.length / 3;
        for (let ix = 0; ix <= nx; ix++) for (let iz = 0; iz <= nz; iz++) {
          const p = arr[ix][iz]; pos.push(p[0], p[1], p[2]);
        }
        for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
          const a = o + ix * cols + iz, b = a + 1, c = a + cols, d = c + 1;
          if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
        }
      }
      put(Tp, false);
      put(Bt, true);
      function quad(p0, p1, p2, p3) {
        const o = pos.length / 3;
        pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);
        idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
      for (let ix = 0; ix < nx; ix++) {
        quad(Tp[ix + 1][nz], Tp[ix][nz], Bt[ix][nz], Bt[ix + 1][nz]);
        quad(Tp[ix][0], Tp[ix + 1][0], Bt[ix + 1][0], Bt[ix][0]);
      }
      for (let iz = 0; iz < nz; iz++) {
        quad(Tp[nx][iz], Tp[nx][iz + 1], Bt[nx][iz + 1], Bt[nx][iz]);
        quad(Tp[0][iz + 1], Tp[0][iz], Bt[0][iz], Bt[0][iz + 1]);
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      smoothNormals(g, 0.02);
      dk(D.glass, g, SEDANC.glass);
    })();
    // side window: ruled between beltline and roof edge, following the A/C-pillar slant
    function sideWindow(xB0, xB1, xT0, xT1, s) {
      const cols = 4, rows = 3;
      function ptAt(u, v) {
        const xFront = lerp(xB0, xT0, v), xRear = lerp(xB1, xT1, v);
        const x = lerp(xFront, xRear, u);
        const yB = 0.990, zB = 0.812;
        const yT = canEdgeY(x) - 0.007, zT = canW(x) - 0.004;
        const y = lerp(yB, yT, v) + 0.003 * Math.sin(PI * v);
        const z = lerp(zB, zT, v) + 0.010 * Math.sin(PI * v);
        return [x, y, s * z];
      }
      const outer = patchGeo(cols - 1, rows - 1, ptAt, [0, 0.35, s], 0.02);
      const inner = patchGeo(cols - 1, rows - 1, (u, v) => {
        const p = ptAt(u, v);
        return [p[0], p[1] - 0.008, p[2] - s * 0.012];
      }, [0, -0.35, -s], 0.02);
      dk(D.sideGlass, outer, SEDANC.glassSide);
      dk(D.sideGlass, inner, SEDANC.glassSide);
    }
    for (const s of [1, -1]) {
      sideWindow(0.835, -0.060, 0.175, -0.052, s);   // front door window
      sideWindow(-0.068, -0.930, -0.060, -0.878, s); // rear door window
      // roof rail along the canopy side edge
      {
        const pts = [], nrm = [];
        for (let i = 0; i < 7; i++) {
          const x = 0.16 - 1.06 * i / 6;
          pts.push([x, canEdgeY(x) + 0.004, s * (canW(x) - 0.004)]);
          nrm.push([0, 0.92, s * 0.39]);
        }
        dk(D.glass, sweptBand(pts, nrm, 0.062, 0.030), SEDANC.pillar);
      }
      // beltline rubber trim at the base of the side glass
      {
        const pts = [], nrm = [];
        for (let i = 0; i < 7; i++) {
          const x = 0.845 - 1.74 * i / 6;
          pts.push([x, 0.992, s * 0.812]);
          nrm.push([0, 0.55, s * 0.84]);
        }
        dk(D.glass, sweptBand(pts, nrm, 0.040, 0.022), SEDANC.pillar);
      }
      // black leading edge of the C-pillar (rear window frame)
      {
        const pts = [[-0.930, 0.990, 0.814], [-0.912, 1.09, 0.784], [-0.896, 1.19, 0.750], [-0.884, 1.28, 0.720], [-0.876, 1.335, 0.700]];
        const nrm = pts.map(() => [0.05, 0.35, s * 0.93]);
        dk(D.glass, sweptBand(pts.map((p) => [p[0], p[1], s * p[2]]), nrm, 0.058, 0.030), SEDANC.pillar);
      }
      // B-pillar between front and rear side glass
      {
        const pts = [[-0.061, 0.990, 0.814], [-0.058, 1.10, 0.778], [-0.055, 1.22, 0.738], [-0.052, 1.33, 0.702]];
        const nrm = pts.map(() => [0.05, 0.35, s * 0.93]);
        dk(D.glass, sweptBand(pts.map((p) => [p[0], p[1], s * p[2]]), nrm, 0.082, 0.042), SEDANC.pillar);
      }
    }

    /* ---------------- minimalist interior (stage 6) ---------------- */
    dk(D.interior, bx(1.72, 0.035, 1.42, -0.04, 0.455, 0), SEDANC.carpet);
    dk(D.interior, bx(0.42, 0.018, 0.62, 0.62, 0.478, 0), 0x2a2e31);
    for (const s of [1, -1]) {
      dk(D.interior, bx(0.52, 0.14, 0.46, -0.10, 0.56, s * 0.36), SEDANC.seat);
      dk(D.interior, bx(0.46, 0.045, 0.08, -0.10, 0.635, s * 0.545), SEDANC.seatDk);
      dk(D.interior, bx(0.46, 0.045, 0.08, -0.10, 0.635, s * 0.175), SEDANC.seatDk);
      dk(D.interior, bx(0.40, 0.012, 0.30, -0.08, 0.635, s * 0.36), SEDANC.seatLt);
      dk(D.interior, bx(0.13, 0.66, 0.44, -0.40, 0.90, s * 0.36, 0, 0, 0.22), SEDANC.seat);
      dk(D.interior, bx(0.10, 0.56, 0.07, -0.385, 0.90, s * 0.54, 0, 0, 0.22), SEDANC.seatDk);
      dk(D.interior, bx(0.10, 0.56, 0.07, -0.385, 0.90, s * 0.18, 0, 0, 0.22), SEDANC.seatDk);
      dk(D.interior, bx(0.018, 0.20, 0.20, -0.335, 0.94, s * 0.36, 0, 0, 0.22), SEDANC.seatDk);
      dk(D.interior, bx(0.14, 0.17, 0.26, -0.50, 1.235, s * 0.36, 0, 0, 0.14), SEDANC.seat);
      dk(D.interior, bx(0.05, 0.55, 0.045, -0.33, 0.92, s * 0.575, 0, 0, 0.20), 0x3a3f44);
    }
    dk(D.interior, bx(0.52, 0.13, 1.12, -0.76, 0.56, 0), SEDANC.seat);
    dk(D.interior, bx(0.12, 0.56, 1.12, -0.88, 0.86, 0, 0, 0, 0.16), SEDANC.seat);
    for (const s of [1, -1]) {
      dk(D.interior, bx(0.13, 0.16, 0.26, -0.905, 1.185, s * 0.36, 0, 0, 0.12), SEDANC.seat);
      dk(D.interior, bx(0.44, 0.012, 0.28, -0.74, 0.635, s * 0.36), SEDANC.seatLt);
    }
    dk(D.interior, bx(0.02, 0.50, 0.025, -0.78, 0.86, 0.55), 0x33383d);
    dk(D.interior, bx(0.02, 0.50, 0.025, -0.78, 0.86, -0.55), 0x33383d);
    // dashboard: dark shelf, light wood/white strip, slim vents
    dk(D.interior, bx(0.36, 0.13, 1.46, 0.64, 0.88, 0), SEDANC.dash);
    dk(D.interior, bx(0.42, 0.05, 1.46, 0.62, 0.955, 0), SEDANC.dashTop);
    dk(D.interior, bx(0.022, 0.058, 1.34, 0.443, 0.892, 0), SEDANC.wood);
    dk(D.interior, bx(0.10, 0.24, 1.42, 0.78, 0.75, 0), 0x1b1e21);
    for (const s of [1, -1]) {
      dk(D.interior, bx(0.022, 0.026, 0.34, 0.432, 0.852, s * 0.48), 0x0b0c0e);
      dk(D.interior, bx(0.022, 0.026, 0.12, 0.432, 0.852, s * 0.23), 0x0b0c0e);
    }
    // 15.4" landscape centre screen
    dk(D.interior, bx(0.038, 0.33, 0.47, 0.482, 1.02, 0, 0, 0, -0.10), 0x0b0d0f);
    dk(D.interior, bx(0.012, 0.265, 0.405, 0.462, 1.02, 0, 0, 0, -0.10), 0x16303a);
    dk(D.interior, bx(0.008, 0.060, 0.30, 0.455, 1.075, 0, 0, 0, -0.10), SEDANC.screenGlow);
    dk(D.interior, bx(0.008, 0.095, 0.15, 0.455, 0.995, -0.075, 0, 0, -0.10), 0x2f5b6b);
    dk(D.interior, bx(0.008, 0.020, 0.11, 0.455, 0.985, 0.12, 0, 0, -0.10), 0x6c7f86);
    dk(D.interior, bx(0.07, 0.08, 0.09, 0.50, 0.935, 0), 0x14171a);
    // steering wheel + column
    const sw = new T.TorusGeometry(0.145, 0.024, 5, 12);
    sw.rotateY(PI / 2); sw.rotateZ(-0.16);
    xf(sw, 0.345, 0.945, -0.36);
    dk(D.interior, sw, 0x15181b);
    dk(D.interior, bx(0.10, 0.035, 0.28, 0.345, 0.945, -0.36, 0, 0, -0.16), 0x1b1e21);
    dk(D.interior, cyl(0.035, 0.30, 8, 0.50, 0.945, -0.36, 0, 0, PI / 2), 0x14171a);
    // centre console + armrest + cupholders + wireless pad
    dk(D.interior, bx(0.72, 0.14, 0.24, -0.02, 0.62, 0), 0x1b1e21);
    dk(D.interior, bx(0.34, 0.06, 0.22, -0.16, 0.715, 0), 0x24282c);
    for (const s of [1, -1]) dk(D.interior, cyl(0.046, 0.020, 10, 0.18, 0.698, s * 0.065), 0x0b0c0e);
    dk(D.interior, bx(0.20, 0.022, 0.18, 0.30, 0.70, 0), 0x2c3135);
    // rear-view mirror + seat belts on the B-pillars
    dk(D.interior, bx(0.03, 0.07, 0.22, 0.30, 1.255, 0), 0x14171a);
    dk(D.interior, bx(0.045, 0.09, 0.045, 0.33, 1.292, 0), 0x1b1e21);
    for (const s of [1, -1]) {
      dk(D.interior, bx(0.032, 0.40, 0.012, -0.058, 1.15, s * 0.760, -s * 0.32, 0, 0), 0x858a8d);
      dk(D.interior, bx(0.055, 0.06, 0.03, -0.060, 0.99, s * 0.800), 0x202428);
      dk(D.interior, bx(0.035, 0.50, 0.012, -0.30, 0.90, s * 0.795, 0, 0, 0.20), 0x2e3337);
    }

    /* ---------------- fluid fill (stage 7) ---------------- */
    dk(D.fluids, bx(0.11, 0.115, 0.23, 0.925, 1.025, 0.38), SEDANC.res);
    dk(D.fluids, cyl(0.043, 0.042, 10, 0.925, 1.100, 0.38), SEDANC.capOrange);
    dk(D.fluids, bx(0.10, 0.10, 0.19, 0.925, 1.018, -0.38), SEDANC.resDk);
    dk(D.fluids, cyl(0.036, 0.038, 10, 0.925, 1.080, -0.38), SEDANC.capYellow);
    dk(D.fluids, bx(0.09, 0.06, 0.11, 0.925, 0.992, 0.02), 0x2a3036);
    dk(D.fluids, cyl(0.038, 0.042, 10, 0.925, 1.032, 0.02), SEDANC.capBlue);
    dk(D.fluids, bx(0.16, 0.02, 0.02, 0.925, 1.010, 0.24), 0xd95c1e);
    // underbody coolant / A/C lines running back from the front heat exchanger
    dk(D.fluids, hose([[1.80, 0.225, 0.36], [1.62, 0.205, 0.46], [1.20, 0.195, 0.42], [0.88, 0.235, 0.36]], 0.023, 5), SEDANC.hv);
    dk(D.fluids, hose([[1.80, 0.225, -0.36], [1.62, 0.205, -0.46], [1.20, 0.195, -0.42], [0.88, 0.235, -0.36]], 0.021, 5), SEDANC.hvDk);
    dk(D.fluids, hose([[1.78, 0.23, 0.10], [1.55, 0.21, 0.16], [1.10, 0.19, 0.12], [0.86, 0.23, 0.08]], 0.016, 5), 0x22262a);
    for (const s of [1, -1]) {
      dk(D.fluids, bx(2.95, 0.018, 0.024, -0.35, 0.188, s * 0.60), 0x9aa0a6);
      dk(D.fluids, bx(0.85, 0.022, 0.028, 0.48, 0.190, s * 0.66), 0x8f969c);
    }
    dk(D.fluids, hose([[-0.90, 0.41, 0.36], [-1.05, 0.33, 0.40], [-1.25, 0.28, 0.38]], 0.020, 5), SEDANC.hv);

    /* ---------------- aero wheels + brakes (stage 8) ---------------- */
    function sedanWheel(ax, s) {
      const wz = s * SEDAN.WZ, zf = wz + s * (SEDAN.TW / 2);
      dk(D.wheels, cyl(SEDAN.WR, SEDAN.TW, 12, ax, SEDAN.WR, wz, PI / 2), SEDANC.tyre);
      dk(D.wheels, cyl(0.292, 0.022, 8, ax, SEDAN.WR, zf + s * 0.004, PI / 2), SEDANC.tyreDk);
      dk(D.wheels, cyl(0.252, 0.030, 10, ax, SEDAN.WR, zf + s * 0.004, PI / 2), SEDANC.rimLip);
      dk(D.wheels, cyl(0.234, 0.022, 10, ax, SEDAN.WR, zf + s * 0.012, PI / 2), SEDANC.rim);
      for (let k = 0; k < 5; k++) {
        const a = k * TAU / 5 + 0.31;
        const bx0 = ax + Math.cos(a) * 0.150, by0 = SEDAN.WR + Math.sin(a) * 0.150;
        dk(D.wheels, bx(0.185, 0.060, 0.014, bx0, by0, zf + s * 0.024, 0, 0, a), SEDANC.blade);
      }
      dk(D.wheels, cyl(0.062, 0.024, 6, ax, SEDAN.WR, zf + s * 0.026, PI / 2), SEDANC.hubCap);
      dk(D.wheels, cyl(0.030, 0.010, 6, ax, SEDAN.WR, zf + s * 0.038, PI / 2), 0xb9bdc0);
      dk(D.wheels, cyl(0.230, 0.028, 8, ax, SEDAN.WR, wz - s * (SEDAN.TW / 2 + 0.006), PI / 2), 0x1b1e21);
      dk(D.wheels, cyl(0.195, 0.024, 8, ax, SEDAN.WR, wz + s * 0.02, PI / 2), SEDANC.disc);
      dk(D.wheels, bx(0.075, 0.150, 0.060, ax, SEDAN.WR + 0.045, wz + s * 0.008), SEDANC.caliper);
    }
    for (const ax of [SEDAN.FAX, SEDAN.RAX]) for (const s of [1, -1]) sedanWheel(ax, s);

    /* ---------------- trim (stage 9): swept lamps, rounded bumpers, badges ---------------- */
    // local basis helper: local +x = outward normal, +y = up, +z = across
    function placeBasis(geo, p, n, upHint) {
      const e1 = vnorm(n);
      let e2 = upHint || [0, 1, 0];
      e2 = vnorm(vsub(e2, vmul(e1, vdot(e2, e1))));
      const e3 = vcross(e1, e2);
      const m = new T.Matrix4().makeBasis(
        new T.Vector3(e1[0], e1[1], e1[2]), new T.Vector3(e2[0], e2[1], e2[2]), new T.Vector3(e3[0], e3[1], e3[2]));
      m.setPosition(new T.Vector3(p[0], p[1], p[2]));
      geo.applyMatrix4(m);
      return geo;
    }
    const LOWER_R = [[0.274, -1.790], [0.312, -1.860], [0.365, -1.970], [0.420, -2.070], [0.485, -2.160]];
    function lowerRearX(y) { return interpAsc(LOWER_R, clamp(y, 0.274, 0.485)); }
    for (const s of [1, -1]) {
      // dark rocker skirt hugging the lower sill
      dk(D.trim, loftClosed([-0.94, -0.4, 0.2, 0.855], () => {
        const z1 = s * (0.925 * gySide(0.216) + 0.008), z2 = s * (0.925 * gySide(0.262) + 0.008), z3 = s * (0.925 * gySide(0.305) + 0.008);
        return [[z1, 0.216], [z2, 0.262], [z3, 0.305], [s * (0.925 * gySide(0.305) - 0.02), 0.305], [s * (0.925 * gySide(0.216) - 0.02), 0.216]];
      }, (x, y, z) => [x, y, z], [0, 0, s]), SEDANC.trim);
    }
    // front lower intake (rounded lens slot on the curved fascia) + corner air curtains
    dk(D.trim, patchGeo(10, 3, (u, v) => {
      const sv = u * 2 - 1;
      const k = Math.sqrt(Math.max(0.04, 1 - Math.pow(Math.abs(sv), 6)));
      const zc = sv * 0.50;
      const yo = 0.490 + (v * 2 - 1) * 0.044 * k;
      return noseSurf(yo, zc, 0.006);
    }, [1, -0.4, 0]), SEDANC.intake);
    // slim horizontal aero blade inside the intake
    dk(D.trim, patchGeo(7, 1, (u, v) => {
      const zc = -0.43 + 0.86 * u;
      const k = Math.sqrt(Math.max(0.08, 1 - Math.pow(Math.abs(zc / 0.50), 6)));
      const yo = 0.490 + (v - 0.5) * 0.020 * (0.35 + 0.65 * k);
      return noseSurf(yo, zc, 0.011);
    }, [1, -0.4, 0]), 0x5a646b);
    for (const side of [1, -1]) {
      dk(D.trim, patchGeo(3, 5, (u, v) => {
        const yo = 0.452 + 0.150 * v;
        const k = Math.sqrt(Math.max(0.08, 1 - Math.pow(Math.abs((v - 0.5) * 2), 5)));
        const zc = 0.662 + (u - 0.5) * 2 * 0.040 * k;
        return noseSurf(yo, side * zc, 0.006);
      }, [1, -0.2, side * 0.4]), 0x0d1013);
    }
    // slim dark front lip under the bumper
    dk(D.trim, patchGeo(8, 2, (u, v) => {
      const yo = 0.286 + 0.036 * v, zz = -0.56 + 1.12 * u;
      return noseSurf(yo, zz, 0.006);
    }, [0.4, -0.9, 0]), 0x0c0e10);
    // dark front plate surround
    dk(D.trim, patchGeo(4, 2, (u, v) => noseSurf(0.545 + 0.075 * v, -0.185 + 0.37 * u, 0.005), [1, -0.3, 0]), 0x0c0e10);
    // swept-back headlamps: dark lens housing wrapping from the nose onto the fender,
    // pale LED DRL blade + two compact projector cells
    function buildHeadlamp(s) {
      const pts = [], nrms = [];
      // inner end on the upright upper fascia -> wraps the corner -> upswept fender tip
      const nosePath = [[0.648, 0.600], [0.660, 0.640], [0.674, 0.684], [0.686, 0.726]];
      for (const [y, z] of nosePath) {
        pts.push(frontNoseW(y, z, 0.002));
        nrms.push(surfNormal((yy, zz) => frontNoseW(yy, zz, 0.002), y, z, 0.008, 0.02, [1, 0, 0]));
      }
      const topPath = [[2.305, 0.780], [2.245, 0.805], [2.15, 0.835], [2.04, 0.862]];
      for (const [x, z] of topPath) {
        pts.push(frontTopW(x, z, 0.002, true));
        nrms.push(surfNormal((xx, zz) => frontTopW(xx, zz, 0.002, true), x, z, 0.02, 0.02, [0, 1, 0]));
      }
      const P = pts.map((p) => [p[0], p[1], s * p[2]]);
      const N = nrms.map((n) => [n[0], n[1], s * n[2]]);
      function frame(t) {
        const fi = t * (P.length - 1), i = Math.min(P.length - 2, Math.floor(fi)), f = fi - i;
        const p = vlerp(P[i], P[i + 1], f), n = vnorm(vlerp(N[i], N[i + 1], f));
        const pa = P[Math.max(0, i - 1)], pb = P[Math.min(P.length - 1, i + 1)];
        const tan = vnorm(vsub(pb, pa));
        const nn = vnorm(vsub(n, vmul(tan, vdot(n, tan))));
        const b = vnorm(vcross(tan, nn));
        return { p, n: nn, b };
      }
      // smoked-grey flush lens housing (wide, swept, upswept outer end)
      dk(D.trim, sweptBand(P, N, (t) => lerp(0.090, 0.072, t), 0.020, { off: 0.003 }), SEDANC.lampLens);
      // bright white LED DRL blade hugging the upper / outer edge of the lens
      const samP = [], samN = [];
      for (let k = 0; k < 8; k++) {
        const tt = 0.06 + 0.92 * k / 7, fi = tt * (P.length - 1), i = Math.min(P.length - 2, Math.floor(fi)), f = fi - i;
        samP.push(vlerp(P[i], P[i + 1], f));
        samN.push(vnorm(vlerp(N[i], N[i + 1], f)));
      }
      dk(D.trim, sweptBand(samP, samN, (t) => lerp(0.026, 0.020, t), 0.009, { lat: (t) => lerp(0.031, 0.024, t), off: 0.016 }), SEDANC.lampLed);
      // short vertical DRL hook at the upswept outer tip
      {
        const fr = frame(0.965);
        const hp = [], hn = [];
        for (let k = 0; k < 4; k++) {
          const lat = lerp(0.031, -0.022, k / 3);
          hp.push(vadd(vadd(fr.p, vmul(fr.n, 0.016)), vmul(fr.b, lat)));
          hn.push(fr.n);
        }
        dk(D.trim, sweptBand(hp, hn, 0.016, 0.008), SEDANC.lampLed);
      }
      // two projector cells (bezel + bright lens) set low in the lens
      for (const t of [0.26, 0.50]) {
        const fr = frame(t);
        const c = vadd(vadd(fr.p, vmul(fr.n, 0.011)), vmul(fr.b, -0.012));
        dk(D.trim, placeGeo(new T.CylinderGeometry(0.026, 0.026, 0.010, 6), c, fr.n, [0, 1, 0]), 0x0b0f12);
        const c2 = vadd(c, vmul(fr.n, 0.006));
        dk(D.trim, placeGeo(new T.CylinderGeometry(0.018, 0.019, 0.014, 8), c2, fr.n, [0, 1, 0]), 0xe4f1f6);
      }
    }
    for (const s of [1, -1]) buildHeadlamp(s);
    // compact front / rear EV badges (chrome bars, flush to the surface)
    function badgeBars(cy, cz, x, scale, flip) {
      const S = scale || 0.78;
      const bars = [
        [0.016, 0.058, 0.0, -0.070],
        [0.044, 0.014, 0.022, -0.026], [0.044, 0.014, 0.0, -0.026], [0.044, 0.014, -0.022, -0.026],
        [0.012, 0.070, 0.0, 0.026], [0.012, 0.070, 0.0, 0.080],
      ];
      const sg = flip ? -1 : 1;
      for (const b of bars) dk(D.trim, bx(0.010, b[1] * S, b[0] * S, x, cy + b[2] * S, cz + sg * b[3] * S), SEDANC.chrome);
      dk(D.trim, bx(0.010, 0.072 * S, 0.014 * S, x, cy + 0.010 * S, cz + sg * 0.042 * S, 0.62, 0, 0), SEDANC.chrome);
      dk(D.trim, bx(0.010, 0.072 * S, 0.014 * S, x, cy + 0.010 * S, cz + sg * 0.072 * S, -0.62, 0, 0), SEDANC.chrome);
    }
    badgeBars(0.705, 0, 2.357, 0.72, true);
    badgeBars(0.778, -0.36, -2.352, 0.70);
    // rear bumper: rounded plate recess, integrated diffuser + fins, reflectors
    dk(D.trim, patchGeo(4, 3, (u, v) => tailSurf(0.555 + 0.150 * v, -0.27 + 0.54 * u, 0.005), [-1, -0.3, 0]), 0x0b0d0f);
    dk(D.trim, patchGeo(8, 4, (u, v) => {
      const yo = 0.300 + 0.135 * v, zz = -0.70 + 1.40 * u;
      return tailSurf(yo, zz, 0.006);
    }, [0, -0.75, -0.65]), SEDANC.diffuser);
    for (const zf of [-0.36, 0, 0.36]) dk(D.trim, bx(0.14, 0.10, 0.028, -1.955, 0.298, zf), SEDANC.trim);
    for (const s of [1, -1]) {
      const rp = tailSurf(0.50, s * 0.60, 0.006);
      const rn = surfNormal((yo, zz) => tailSurf(yo, zz, 0.006), 0.50, s * 0.60, 0.01, 0.02, [0, -0.6, s * 0.8]);
      dk(D.trim, placeBasis(bx(0.010, 0.075, 0.050, 0.004, 0, 0), rp, rn), 0x8f1f14);
    }
    // wide through-type tail lamp wrapping the tail corners and hooking C-shaped
    // down onto the rear quarters
    (function buildTailLamp() {
      const half = [];
      for (const [y, z] of [[0.900, 0.00], [0.902, 0.20], [0.906, 0.40], [0.912, 0.58], [0.919, 0.72], [0.925, 0.84]]) {
        half.push(rearTailW(y, z, 0.004));
      }
      half.push(sideW(-2.300, 0.930, 1, 0.004));
      for (const [x, y] of [[-2.250, 0.936], [-2.185, 0.940], [-2.125, 0.940], [-2.078, 0.932], [-2.045, 0.912], [-2.032, 0.878], [-2.040, 0.842], [-2.066, 0.812], [-2.104, 0.796]]) {
        half.push(sideW(x, y, 1, 0.004));
      }
      const left = half.slice(1).reverse().map((p) => [p[0], p[1], -p[2]]);
      const P = left.concat(half);
      const hint = (p) => [p[0] + 1.78, 0.10, p[2] * 1.30];
      const N = P.map((p) => vnorm(hint(p)));
      dk(D.trim, sweptBand(P, N, 0.104, 0.032), SEDANC.lamp);
      const LP = P.map((p, i) => vadd(p, vmul(N[i], 0.017)));
      dk(D.trim, sweptBand(LP, N, 0.046, 0.014), SEDANC.tail);
    })();

    /* ---------------- final torque (stage 10) ---------------- */
    for (const ax of [SEDAN.FAX, SEDAN.RAX]) {
      for (const s of [1, -1]) {
        const wz = s * SEDAN.WZ, zf = wz + s * (SEDAN.TW / 2);
        for (let k = 0; k < 5; k++) {
          const a = k * TAU / 5 + 0.31;
          const lx = ax + Math.cos(a) * 0.098, ly = SEDAN.WR + Math.sin(a) * 0.098;
          dk(D.torque2, bx(0.030, 0.030, 0.022, lx, ly, zf + s * 0.030), 0xb9bdc0);
          if (k === 0) dk(D.torque2, bx(0.016, 0.036, 0.012, lx, ly, zf + s * 0.044, 0, 0, a), SEDANC.amber);
        }
        dk(D.torque2, bx(0.030, 0.012, 0.030, ax, SEDAN.WR - 0.175, wz + s * 0.110), SEDANC.amber);
      }
    }
    for (const p of [[1.30, 0.24, 0.60], [1.30, 0.24, -0.60], [-1.88, 0.26, 0.56], [-1.88, 0.26, -0.56], [-0.98, 0.26, 0.56], [-0.98, 0.26, -0.56]]) {
      dk(D.torque2, bx(0.045, 0.016, 0.045, p[0], p[1], p[2]), SEDANC.amber);
    }

    /* ---------------- inspect: wipers, plates, stickers (stage 11) ---------------- */
    // wipers parked along the windshield base, conforming to the glass
    function wiper(z0, z1, x, pivot) {
      const pts = [], nrm = [];
      for (let k = 0; k < 5; k++) {
        const z = lerp(z0, z1, k / 4);
        pts.push(canPt(x, z, 0.011));
        nrm.push(canNormal(x, z));
      }
      dk(D.inspect, sweptBand(pts, nrm, 0.016, 0.012), SEDANC.lamp);
      const pm = pts[2];
      const arm = [pivot, pm];
      const an = arm.map(() => [0.62, 0.78, 0]);
      dk(D.inspect, sweptBand(arm, an, 0.014, 0.012), SEDANC.lamp);
    }
    wiper(0.02, 0.50, 0.805, [0.848, 1.040, 0.045]);
    wiper(-0.10, 0.30, 0.832, [0.862, 1.034, -0.055]);
    // front + rear plates seated in their recesses (conform to the curved fascia)
    function plateAt(p, n, blueRight) {
      const base = vadd(p, vmul(n, 0.002));
      dk(D.inspect, placeBasis(bx(0.014, 0.135, 0.40, 0.007, 0, 0), base, n), 0x1b1e21);
      dk(D.inspect, placeBasis(bx(0.012, 0.105, 0.34, 0.018, 0, 0), base, n), SEDANC.plate);
      dk(D.inspect, placeBasis(bx(0.004, 0.024, 0.055, 0.026, 0.028, blueRight ? -0.14 : 0.14), base, n), SEDANC.plateBlue);
      for (let k = 0; k < 4; k++) dk(D.inspect, placeBasis(bx(0.004, 0.032, 0.038, 0.026, 0.0, 0.085 - k * 0.056), base, n), 0x1c2023);
    }
    plateAt(noseSurf(0.585, 0, 0.004), surfNormal((yo, z) => noseSurf(yo, z, 0.004), 0.585, 0, 0.01, 0.02, [1, 0, 0]), false);
    plateAt(tailSurf(0.628, 0, 0.004), surfNormal((yo, z) => tailSurf(yo, z, 0.004), 0.628, 0, 0.01, 0.02, [-1, 0, 0]), true);
    // windshield VIN sticker + rear glass inspection sticker
    canopyPatch(0.13, 0.10, 0.42, 0.30, 0.007, D.inspect, SEDANC.sticker, dk);
    canopyPatch(0.10, 0.024, 0.42, 0.335, 0.011, D.inspect, 0x2b4f86, dk);
    canopyPatch(0.12, 0.085, -1.38, 0.26, 0.007, D.inspect, 0xd8d4c9, dk);
    canopyPatch(0.08, 0.020, -1.38, 0.285, 0.011, D.inspect, 0x3d6d82, dk);

    /* ---------------- charge port + EV charge indicator (stage 12) ---------------- */
    // EV-style charge port on the left rear quarter: conforming housing,
    // green ring, contacts, opened paint flap, 3-bar SOC below.
    function sideFrame(x, y, s) {
      const p = sideW(x, y, s, 0);
      const a = sideW(x + 0.02, y, s, 0), b = sideW(x, y + 0.02, s, 0);
      let n = vnorm(vcross(vsub(a, p), vsub(b, p)));
      if (n[2] * s < 0) n = vmul(n, -1);
      return { p, n, tx: vnorm(vsub(a, p)), ty: vnorm(vsub(b, p)) };
    }
    dk(D.charge, patchGeo(4, 3, (u, v) => sideW(-1.960 + 0.17 * u, 0.795 + 0.13 * v, -1, 0.008), [0, 0, -1]), 0x1b1f22);
    {
      const fr = sideFrame(-1.875, 0.86, -1);
      const p = fr.p, n = fr.n, tx = fr.tx, ty = fr.ty;
      dk(D.charge, placeGeo(new T.CylinderGeometry(0.062, 0.062, 0.030, 12), vadd(p, vmul(n, 0.012)), n, [0, 1, 0]), 0x0a0c0e);
      dk(D.charge, placeGeo(new T.CylinderGeometry(0.050, 0.050, 0.035, 12), vadd(p, vmul(n, 0.022)), n, [0, 1, 0]), 0x11161a);
      dk(D.charge, placeGeo(new T.TorusGeometry(0.066, 0.0085, 4, 12), vadd(p, vmul(n, 0.028)), n, [0, 0, 1]), SEDANC.chargeLed);
      for (const [a, b] of [[0, 0.030], [-0.028, -0.016], [0.028, -0.016]]) {
        dk(D.charge, bx(0.022, 0.022, 0.018, 0, 0, 0), 0x9aa0a6);
        const g = D.charge.pop();
        g.applyMatrix4(new T.Matrix4().makeTranslation(p[0] + n[0] * 0.045 + tx[0] * a + ty[0] * b, p[1] + n[1] * 0.045 + tx[1] * a + ty[1] * b, p[2] + n[2] * 0.045 + tx[2] * a + ty[2] * b));
        D.charge.push(g);
      }
      dk(D.charge, placeGeo(new T.CylinderGeometry(0.012, 0.012, 0.012, 6), vadd(p, vmul(n, 0.050)), n, [0, 1, 0]), 0x30363c);
    }
    // opened flap (paint body colour via P.chargeFlap)
    pt(P.chargeFlap, bx(0.140, 0.115, 0.018, -1.820, 0.86, -0.900, 0, 0.95, 0));
    // three-bar state-of-charge indicator below the port (conforming to the quarter)
    dk(D.charge, patchGeo(4, 2, (u, v) => sideW(-1.975 + 0.20 * u, 0.712 + 0.052 * v, -1, 0.006), [0, 0, -1]), 0x0c0e10);
    const socC = [SEDANC.chargeLed, SEDANC.chargeLed, SEDANC.amber];
    for (let k = 0; k < 3; k++) {
      dk(D.charge, patchGeo(1, 1, (u, v) => sideW(-1.950 + k * 0.075 - 0.026 + 0.052 * u, 0.724 + 0.026 * v, -1, 0.011), [0, 0, -1]), socC[k]);
    }
    // charge warning label on the quarter ahead of the port
    dk(D.charge, patchGeo(1, 1, (u, v) => sideW(-1.988 + 0.028 * u, 0.900 + 0.034 * v, -1, 0.007), [0, 0, -1]), 0xe2a92b);

    /* ---------------- dispatch (stage 13) ---------------- */
    for (const s of [1, -1]) {
      const zb = doorSurfZ(0.04, 0.795) + 0.016;
      dk(D.final, bx(0.006, 0.13, 0.085, 0.04, 0.795, s * zb), 0xf2a73b);
      dk(D.final, bx(0.010, 0.045, 0.028, 0.04, 0.862, s * (zb + 0.004)), 0xd8d4c7);
      dk(D.final, bx(0.004, 0.07, 0.004, 0.04, 0.885, s * (zb - 0.002)), 0xd8d4c7);
    }
    canopyPatch(0.055, 0.055, -1.42, -0.28, 0.007, D.final, 0x7fd6a0, dk);
    canopyPatch(0.045, 0.012, -1.42, -0.28, 0.011, D.final, 0x14321f, dk);

    return { paint: P, dark: D };
  }

  function mergeCarParts(kit, paintKeys, darkKeys) {
    const paint = [], dark = [];
    for (const key of paintKeys) {
      const list = kit.paint[key];
      if (list) for (const g of list) paint.push(g);
    }
    for (const key of darkKeys) {
      const list = kit.dark[key];
      if (list) for (const g of list) dark.push(g);
    }
    return { paint: mergeGeoms(paint), dark: mergeGeoms(dark) };
  }

  function buildCarStages(kit) {
    const stages = [];
    let paintKeys = [];
    let darkKeys = [];
    for (let s = 0; s < CAR_STAGE_ADD.length; s++) {
      if (s === 8) darkKeys = darkKeys.filter((k) => k !== "skid");   // wheels fitted -> skid removed
      for (const key of CAR_STAGE_ADD[s].paint) if (paintKeys.indexOf(key) < 0) paintKeys.push(key);
      for (const key of CAR_STAGE_ADD[s].dark) if (darkKeys.indexOf(key) < 0) darkKeys.push(key);
      const geo = mergeCarParts(kit, paintKeys, darkKeys);
      geo.paint.name = "asmCarStage" + s + ":paint";
      geo.dark.name = "asmCarStage" + s + ":dark";
      stages.push(geo);
    }
    return stages;
  }

  function buildCarOpenGeometry(kit) {
    const paintKeys = ["shell", "hood", "trunk", "mirrors", "chargeFlap", "openDoors"];
    const darkKeys = ["cavity", "pack", "drive", "torque1", "glass", "interior", "fluids",
      "wheels", "trim", "torque2", "inspect", "charge", "final", "openDoorTrim"];
    const geo = mergeCarParts(kit, paintKeys, darkKeys);
    geo.paint.name = "asmCarOpen:paint";
    geo.dark.name = "asmCarOpen:dark";
    return geo;
  }

  /* === CAR-KIT-END === */






  /* ---------------------------------------------------------------
     OPERATOR — 1.75 m articulated low-poly worker, three working poses
     Built from separate limb segments so the silhouette reads as a
     person at close range instead of the old capsule body.
     --------------------------------------------------------------- */
  function buildOperatorGeo(vestHex, pose) {
    const parts = [];
    pose = pose || 0;
    const SKINS = [0xb9855f, 0xa97655, 0xc18e66];
    const skin = SKINS[pose % 3];
    const pants = 0x252c34, boots = 0x111315, shirt = 0x30373f, shirtDark = 0x252b31;
    const refl = 0xd9d5c6, glove = 0x252a2f, hatHex = 0xe9e3d5;

    function addPart(geo, hex, x, y, z, rx, ry, rz) {
      if (x || y || z || rx || ry || rz) xf(geo, x, y, z, rx, ry, rz);
      parts.push(colorize(geo, hex));
    }
    function box(w, h, d, hex, x, y, z, rx, ry, rz) {
      addPart(new T.BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz);
    }
    function limb(w, h, d, hex, x, y, z, rx, rz) {
      const g = new T.BoxGeometry(w, h, d);
      g.translate(0, -h / 2, 0);
      addPart(g, hex, x, y, z, rx, 0, rz || 0);
    }
    function leg(side, thighRx, shinRx) {
      const hx = side * 0.088, hy = 0.90;
      limb(0.145, 0.37, 0.175, pants, hx, hy, 0, thighRx, side * 0.01);
      const ky = hy - 0.37 * Math.cos(thighRx);
      const kz = -0.37 * Math.sin(thighRx);
      limb(0.125, 0.41, 0.155, pants, hx, ky, kz, shinRx, 0);
      const ay = ky - 0.41 * Math.cos(shinRx);
      const az = kz - 0.41 * Math.sin(shinRx);
      box(0.15, 0.11, 0.28, boots, hx, ay - 0.055, az + 0.055, 0, 0, 0);
      box(0.155, 0.035, 0.11, 0x24282c, hx, ay - 0.025, az + 0.15, 0, 0, 0);
      // hi-vis knee band
      box(0.132, 0.045, 0.165, refl, hx, ky + 0.10, kz, shinRx, 0, 0);
    }
    const stride = pose === 2 ? 0.18 : 0.02;
    leg(-1, -stride, pose === 2 ? -0.08 : 0.0);
    leg(1, stride, pose === 2 ? 0.06 : 0.0);

    // hips, belt, torso and hi-vis vest
    box(0.30, 0.14, 0.22, pants, 0, 0.94, 0);
    box(0.33, 0.045, 0.235, 0x16191c, 0, 0.985, 0);
    box(0.31, 0.16, 0.22, shirt, 0, 1.055, 0);
    box(0.38, 0.33, 0.245, vestHex, 0, 1.245, 0);
    box(0.43, 0.085, 0.25, vestHex, 0, 1.405, 0);
    // reflective bands and piping on the vest
    box(0.385, 0.032, 0.252, refl, 0, 1.16, 0);
    box(0.385, 0.032, 0.252, refl, 0, 1.335, 0);
    for (const sz of [1, -1]) {
      for (const sx of [-1, 1]) box(0.032, 0.27, 0.006, refl, sx * 0.112, 1.25, sz * 0.124);
    }
    // belt pouches
    box(0.095, 0.12, 0.055, 0x3d444b, 0.175, 0.955, 0.075);
    box(0.080, 0.10, 0.05, 0x6b4b2c, -0.175, 0.965, 0.075);

    // head, neck, dust mask, safety glasses and hard hat
    addPart(new T.CylinderGeometry(0.052, 0.057, 0.10, 8), skin, 0, 1.48, 0);
    addPart(new T.SphereGeometry(0.11, 10, 7), skin, 0, 1.60, 0);
    box(0.15, 0.065, 0.032, 0xd3d1ca, 0, 1.575, 0.104);
    box(0.18, 0.027, 0.015, 0x171a1d, 0, 1.642, 0.108);
    const dome = new T.SphereGeometry(0.121, 10, 5, 0, TAU, 0, PI / 2);
    addPart(dome, hatHex, 0, 1.655, 0);
    box(0.27, 0.024, 0.30, hatHex, 0, 1.661, 0.018);
    box(0.20, 0.022, 0.025, 0x1a1d20, 0, 1.681, 0.153);

    function arm(side, rxU, rxL) {
      const sx = side * 0.245, sy = 1.37;
      addPart(new T.SphereGeometry(0.065, 7, 5), vestHex, sx, sy, 0);
      limb(0.103, 0.27, 0.125, shirt, sx, sy, 0, rxU, 0);
      const ex = sx, ey = sy - 0.27 * Math.cos(rxU), ez = -0.27 * Math.sin(rxU);
      limb(0.09, 0.25, 0.105, shirtDark, ex, ey, ez, rxL, 0);
      // arm bands
      box(0.108, 0.036, 0.13, refl, sx, sy - 0.085, -0.085 * Math.sin(rxU), rxU, 0, 0);
      const wx = ex, wy = ey - 0.25 * Math.cos(rxL), wz = ez - 0.25 * Math.sin(rxL);
      limb(0.085, 0.115, 0.095, glove, wx, wy, wz, rxL, 0);
      box(0.085, 0.075, 0.09, skin, wx, wy - 0.12 * Math.cos(rxL), wz - 0.12 * Math.sin(rxL), rxL, 0, 0);
      return { x: wx, y: wy, z: wz, rx: rxL };
    }

    let leftArm, rightArm;
    if (pose === 0) {
      // both hands on a clipboard / tablet held at waist level
      leftArm = arm(-1, -0.30, -1.44);
      rightArm = arm(1, -0.30, -1.44);
      box(0.32, 0.016, 0.42, 0x735437, 0, 1.095, 0.37, -0.28, 0, 0);
      box(0.27, 0.006, 0.34, 0xe7e2d5, 0, 1.108, 0.355, -0.28, 0, 0);
      box(0.055, 0.006, 0.08, vestHex, 0.075, 1.113, 0.48, -0.28, 0, 0);
    } else if (pose === 1) {
      // right arm points at the station, left arm rests
      leftArm = arm(-1, -0.04, -0.14);
      rightArm = arm(1, -1.02, -1.34);
      box(0.03, 0.03, 0.11, 0x9aa0a6, 0.245, 1.18, 0.50);
    } else {
      // walking, holding a scanner in the right hand
      leftArm = arm(-1, 0.12, -0.05);
      rightArm = arm(1, -0.38, -1.20);
      box(0.095, 0.16, 0.055, 0x1b1e21, 0.245, 1.08, 0.33, -0.55, 0, 0);
      box(0.06, 0.06, 0.012, 0x4e93a7, 0.245, 1.145, 0.355, -0.55, 0, 0);
    }

    // small chest radio / shoulder flash
    box(0.07, 0.12, 0.045, 0x20252a, -0.115, 1.30, 0.137);
    box(0.04, 0.04, 0.012, 0xdf5d24, -0.115, 1.345, 0.163);

    return mergeGeoms(parts);
  }

  /* ---------------------------------------------------------------
     ROBOT geometry (white / orange, vertex-coloured)
     --------------------------------------------------------------- */
  const RB_WHITE = 0xd9d4c8, RB_GREY = 0x8f959a, RB_DARK = 0x2f353b, RB_ORANGE = 0xd95c1e;
  function buildRobotJoints() {
    const g1 = [], g2 = [], g3 = [];
    g1.push(colorize(cyl(0.55, 0.06, 14, 0, 0.03, 0), RB_DARK));
    for (let i = 0; i < 6; i++) {
      const a = i * PI / 3;
      g1.push(colorize(cyl(0.030, 0.05, 6, Math.cos(a) * 0.49, 0.06, Math.sin(a) * 0.49), 0x737b81));
    }
    g1.push(colorize(cyl(0.36, 0.5, 10, 0, 0.25, 0), RB_DARK));
    g1.push(colorize(bx(0.52, 0.42, 0.52, 0, 0.62, 0), RB_GREY));
    g1.push(colorize(new T.CylinderGeometry(0.30, 0.50, 0.5, 10), RB_WHITE));
    g1[g1.length - 1].applyMatrix4(new T.Matrix4().makeTranslation(0, 1.02, 0));
    g1.push(colorize(bx(0.62, 0.55, 0.60, 0, 1.24, 0), RB_WHITE));
    g1.push(colorize(xf(new T.CylinderGeometry(0.20, 0.20, 0.64, 10), 0, 1.52, 0, 0, 0, PI / 2), RB_ORANGE));
    g1.push(colorize(bx(0.18, 0.16, 0.22, 0.38, 0.98, 0.02), 0x3b444c));
    g1.push(colorize(xf(new T.CylinderGeometry(0.11, 0.11, 0.34, 10), -0.36, 0.93, 0, 0, 0, PI / 2), RB_ORANGE));
    g1.push(colorize(bx(0.045, 0.62, 0.045, 0.43, 0.52, 0.21, 0, 0, 0.15), 0x1b1f22));
    // j2 — upper arm along +y 0..1.3
    g2.push(colorize(bx(0.30, 1.30, 0.34, 0, 0.65, 0), RB_WHITE));
    g2.push(colorize(bx(0.10, 1.10, 0.36, 0.0, 0.62, 0.10), RB_ORANGE));
    g2.push(colorize(xf(new T.CylinderGeometry(0.17, 0.17, 0.52, 10), 0, 0.0, 0, 0, 0, PI / 2), RB_ORANGE));
    g2.push(colorize(xf(new T.CylinderGeometry(0.16, 0.16, 0.50, 10), 0, 1.30, 0, 0, 0, PI / 2), RB_GREY));
    g2.push(colorize(bx(0.24, 0.09, 0.38, 0, 0.24, 0), 0x3e474f));
    g2.push(colorize(bx(0.055, 1.10, 0.055, 0.17, 0.63, 0.15), 0x1b1f22));
    g2.push(colorize(bx(0.055, 1.10, 0.055, -0.17, 0.63, -0.07, 0, 0, 0.07), 0x1b1f22));
    // j3 — forearm + wrist + suction frame
    g3.push(colorize(bx(0.24, 1.15, 0.27, 0, 0.575, 0), RB_WHITE));
    g3.push(colorize(bx(0.10, 0.95, 0.29, 0, 0.57, -0.09), RB_ORANGE));
    g3.push(colorize(bx(0.32, 0.22, 0.34, 0, 1.20, 0), RB_GREY));
    g3.push(colorize(xf(new T.CylinderGeometry(0.17, 0.17, 0.30, 10), 0, 1.36, 0, 0, 0, PI / 2), RB_DARK));
    g3.push(colorize(bx(0.98, 0.07, 0.10, 0, 1.52, 0), RB_ORANGE));
    g3.push(colorize(bx(0.10, 0.07, 0.98, 0, 1.52, 0), RB_ORANGE));
    for (const s of [-1, 1]) {
      g3.push(colorize(bx(0.06, 0.07, 0.98, s * 0.44, 1.52, 0), RB_ORANGE));
      g3.push(colorize(bx(0.98, 0.07, 0.06, 0, 1.52, s * 0.44), RB_ORANGE));
    }
    g3.push(colorize(bx(0.16, 0.14, 0.20, 0.25, 1.18, 0.10), 0x3e464e));
    g3.push(colorize(bx(0.055, 0.55, 0.055, -0.10, 0.72, 0.18, 0, 0, -0.10), 0x1b1f22));
    g3.push(colorize(bx(0.14, 0.05, 0.44, 0, 1.40, 0), RB_DARK));
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      g3.push(colorize(cyl(0.05, 0.10, 6, sx * 0.44, 1.60, sz * 0.44), RB_DARK));
    }
    return { j1: mergeGeoms(g1), j2: mergeGeoms(g2), j3: mergeGeoms(g3) };
  }
  function buildRobotStaticGeo() {
    const parts = [];
    parts.push(colorize(cyl(0.55, 0.06, 14, 0, 0.03, 0), RB_DARK));
    for (let i = 0; i < 6; i++) {
      const a = i * PI / 3;
      parts.push(colorize(cyl(0.030, 0.05, 6, Math.cos(a) * 0.49, 0.06, Math.sin(a) * 0.49), 0x737b81));
    }
    parts.push(colorize(cyl(0.36, 0.5, 10, 0, 0.25, 0), RB_DARK));
    parts.push(colorize(bx(0.52, 0.42, 0.52, 0, 0.62, 0), RB_GREY));
    const sh = colorize(new T.CylinderGeometry(0.30, 0.50, 0.5, 10), RB_WHITE);
    sh.applyMatrix4(new T.Matrix4().makeTranslation(0, 1.02, 0));
    parts.push(sh);
    parts.push(colorize(bx(0.62, 0.55, 0.60, 0, 1.24, 0), RB_WHITE));
    parts.push(colorize(bx(0.18, 0.16, 0.22, 0.38, 0.98, 0.02), 0x3b444c));
    parts.push(colorize(xf(new T.CylinderGeometry(0.11, 0.11, 0.34, 10), -0.36, 0.93, 0, 0, 0, PI / 2), RB_ORANGE));
    parts.push(colorize(bx(0.045, 0.62, 0.045, 0.43, 0.52, 0.21, 0, 0, 0.15), 0x1b1f22));
    const a1 = 0.62, ua = 1.30;
    const el = [0, 1.15 + ua * Math.cos(a1), ua * Math.sin(a1)];
    const um = new T.Matrix4().makeTranslation(0, 1.15 + (ua / 2) * Math.cos(a1), (ua / 2) * Math.sin(a1));
    const uaG = colorize(bx(0.30, ua, 0.34, 0, 0, 0, a1), RB_WHITE);
    uaG.applyMatrix4(um);
    parts.push(uaG);
    const uaCable = colorize(bx(0.055, ua * 0.9, 0.055, 0.17, 0.02, 0.15, a1), 0x1b1f22);
    uaCable.applyMatrix4(um);
    parts.push(uaCable);
    const elG = colorize(xf(new T.CylinderGeometry(0.16, 0.16, 0.50, 10), 0, 0, 0, 0, 0, PI / 2), RB_GREY);
    elG.applyMatrix4(new T.Matrix4().makeTranslation(el[0], el[1], el[2]));
    parts.push(elG);
    const a2 = 1.85, fa = 1.15;
    const wr = [0, el[1] + fa * Math.cos(a2), el[2] + fa * Math.sin(a2)];
    const fm = new T.Matrix4().makeTranslation(0, el[1] + (fa / 2) * Math.cos(a2), el[2] + (fa / 2) * Math.sin(a2));
    const faG = colorize(bx(0.24, fa, 0.27, 0, 0, 0, a2), RB_WHITE);
    faG.applyMatrix4(fm);
    parts.push(faG);
    const faCable = colorize(bx(0.055, fa * 0.86, 0.055, -0.10, 0.02, 0.18, a2), 0x1b1f22);
    faCable.applyMatrix4(fm);
    parts.push(faCable);
    const wm = new T.Matrix4().makeTranslation(wr[0], wr[1], wr[2]);
    const wrist = colorize(bx(0.32, 0.22, 0.34, 0, 0, 0), RB_GREY);
    wrist.applyMatrix4(wm);
    parts.push(wrist);
    const f1 = colorize(bx(0.98, 0.07, 0.10, 0, 0.16, 0.30), RB_ORANGE);
    f1.applyMatrix4(wm);
    parts.push(f1);
    const f2 = colorize(bx(0.10, 0.07, 0.98, 0, 0.16, 0.30), RB_ORANGE);
    f2.applyMatrix4(wm);
    parts.push(f2);
    for (const s of [-1, 1]) {
      const side = colorize(bx(0.06, 0.07, 0.98, s * 0.44, 0.16, 0.30), RB_ORANGE);
      side.applyMatrix4(wm);
      parts.push(side);
      const end = colorize(bx(0.98, 0.07, 0.06, 0, 0.16, 0.30 + s * 0.44), RB_ORANGE);
      end.applyMatrix4(wm);
      parts.push(end);
    }
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      const cup = colorize(cyl(0.05, 0.10, 6, sx * 0.44, 0.15, 0.30 + sz * 0.44), RB_DARK);
      cup.applyMatrix4(wm);
      parts.push(cup);
    }
    return mergeGeoms(parts);
  }

  /* ---------------------------------------------------------------
     sign atlas — one texture / one material for all EV sedan 2.0 signage
     slots 0-12: station numbers + current 2.0 process names
     13/14: EV SEDAN line A/B headers · 15: EOL · 16: overhead · 17: dispatch
     18: floor chevron · 19-29: station sub-process signs
     30: charge check · 31: EV SEDAN product banner
     --------------------------------------------------------------- */
  const CELL_COLS = 4, CELL_ROWS = 8, CELL_W = 256, CELL_H = 128;
  function cellUV(i) {
    const c = i % CELL_COLS, r = Math.floor(i / CELL_COLS);
    const u0 = c / CELL_COLS, u1 = (c + 1) / CELL_COLS;
    const v1 = 1 - r / CELL_ROWS, v0 = 1 - (r + 1) / CELL_ROWS;
    return { u0: u0, v0: v0, u1: u1, v1: v1 };
  }
  function buildAtlasTexture() {
    return canvasTexture(1024, 1024, function (ctx, w, h) {
      ctx.fillStyle = "#101315"; ctx.fillRect(0, 0, w, h);
      function cell(i, title, sub, big) {
        const cx = (i % CELL_COLS) * CELL_W, cy = Math.floor(i / CELL_COLS) * CELL_H;
        ctx.fillStyle = "#181b1e"; ctx.fillRect(cx, cy, CELL_W, CELL_H);
        ctx.strokeStyle = "rgba(242,167,59,0.85)"; ctx.lineWidth = 3;
        ctx.strokeRect(cx + 6, cy + 6, CELL_W - 12, CELL_H - 12);
        ctx.textAlign = "left"; ctx.textBaseline = "middle";
        ctx.fillStyle = "#ece7dd";
        // auto-fit the title so long EV sedan labels never overflow the cell
        let fs = big ? 46 : 32;
        ctx.font = "600 " + fs + "px 'Bahnschrift','Microsoft YaHei UI',sans-serif";
        while (fs > 18 && ctx.measureText(title).width > CELL_W - 30) {
          fs -= 2;
          ctx.font = "600 " + fs + "px 'Bahnschrift','Microsoft YaHei UI',sans-serif";
        }
        ctx.fillText(title, cx + 16, cy + (sub ? 46 : 64));
        if (sub) {
          ctx.fillStyle = "rgba(242,167,59,0.9)";
          let sf = 15;
          ctx.font = "400 " + sf + "px 'Cascadia Mono',Consolas,monospace";
          while (sf > 10 && ctx.measureText(sub).width > CELL_W - 30) {
            sf -= 1;
            ctx.font = "400 " + sf + "px 'Cascadia Mono',Consolas,monospace";
          }
          ctx.fillText(sub, cx + 18, cy + 92);
        }
      }
      for (let i = 0; i < 13; i++) cell(i, (i < 9 ? "0" : "") + (i + 1), ST_EN[i], true);
      cell(13, "纯电轿车总装线 A", "EV SEDAN · FINAL ASSEMBLY A · AS-01 · Z06", true);
      cell(14, "纯电轿车总装线 B", "EV SEDAN · FINAL ASSEMBLY B · AS-02 · Z06", true);
      cell(15, "EOL 检测", "EOL TEST · EOL-01 · Z07", true);
      cell(16, "空中输送", "OVERHEAD CONVEYOR · OC-01", true);
      cell(17, "发运", "DISPATCH · Z07", true);
      // 18: floor chevron
      const cx18 = 2 * CELL_W, cy18 = 4 * CELL_H;
      ctx.fillStyle = "#1a1d20"; ctx.fillRect(cx18, cy18, CELL_W, CELL_H);
      ctx.strokeStyle = "#f2a73b"; ctx.lineWidth = 10;
      for (let k = 0; k < 3; k++) {
        const ox = cx18 + 60 + k * 66;
        ctx.beginPath(); ctx.moveTo(ox, cy18 + 34); ctx.lineTo(ox + 34, cy18 + 64); ctx.lineTo(ox, cy18 + 94); ctx.stroke();
      }
      cell(19, "结构电池包", "STRUCTURAL PACK", true);
      cell(20, "低风阻轮毂", "AERO WHEELS · 19\"", true);
      cell(21, "加注", "COOLANT · BRAKE · A/C", true);
      cell(22, "座舱内饰", "MINIMALIST CABIN", true);
      cell(23, "玻璃车顶", "GLASS ROOF", true);
      cell(24, "终扭矩 · 对位", "FINAL TORQUE · ALIGN", true);
      cell(25, "终检", "FINAL INSPECT", true);
      cell(26, "门盖", "CLOSURES · DOORS / HOOD / TRUNK", true);
      cell(27, "电驱总成", "REAR DRIVE UNIT", true);
      cell(28, "物料超市", "SUPERMARKET", true);
      cell(29, "饰件", "TRIM · LAMPS · BADGES", true);
      cell(30, "充电检测", "CHARGE CHECK · EV", true);
      cell(31, "EV SEDAN", "纯电轿车 · DF-01 2.0", true);
    });
  }

  /* ---------------------------------------------------------------
     module cache
     --------------------------------------------------------------- */
  let ASSET = null;

  /* =================================================================
     BUILDER
     ================================================================= */
  window.buildAssembly = function () {
    const group = new T.Group();
    group.name = "assembly";
    scene.add(group);
    const stat = new T.Group();
    stat.name = "assembly-static";
    group.add(stat);

    if (!ASSET) {
      const kit = buildCarKit();
      const stages = buildCarStages(kit);
      ASSET = {
        car: stages[13],
        carOpen: buildCarOpenGeometry(kit),
        carStages: stages,
        ops: [buildOperatorGeo(0xe0b23a, 0), buildOperatorGeo(0xdf8a2c, 1), buildOperatorGeo(0xd9d4c8, 2)],
        robot: buildRobotJoints(),
        robotStatic: buildRobotStaticGeo(),
      };
    }

    /* ---------------- custom materials ---------------- */
    const atlasTex = buildAtlasTexture();
    atlasTex.wrapS = atlasTex.wrapT = T.ClampToEdgeWrapping;
    atlasTex.needsUpdate = true;
    const atlasMat = new T.MeshStandardMaterial({
      map: atlasTex, emissiveMap: atlasTex, emissive: 0xffffff, emissiveIntensity: 0.26,
      roughness: 0.86, metalness: 0.02, side: T.FrontSide,
    });
    // warm light panel for the EOL tunnel (softer than the shared LED material)
    const matPanel = new T.MeshStandardMaterial({
      color: 0x2b2925, emissive: 0xffe6c0, emissiveIntensity: 1.05,
      roughness: 0.5, metalness: 0.05,
    });
    const matRobot = new T.MeshStandardMaterial({ vertexColors: true, color: 0xffffff, roughness: 0.46, metalness: 0.28, envMapIntensity: 0.8 });
    const matOps = new T.MeshStandardMaterial({ vertexColors: true, color: 0xffffff, roughness: 0.8, metalness: 0.04, envMapIntensity: 0.5 });
    const carDarkMat = MAT.carGlass.clone();
    carDarkMat.color.setHex(0xffffff);
    carDarkMat.vertexColors = true;
    carDarkMat.roughness = 0.34;
    carDarkMat.metalness = 0.5;
    carDarkMat.envMapIntensity = 1.3;
    // Shared hero-car kit: other modules (CHG-01 charge cars) reuse the EV sedan
    // stage-13 paint/dark geometry + the matching vertex-colour material.
    window.DF_CAR = { stage: ASSET.car, darkMat: carDarkMat };

    /* ---------------- small helpers bound to stat ---------------- */
    function atlasPlane(w, h, x, y, z, cellI, rotX, rotY) {
      const uv0 = cellUV(cellI);
      const g = new T.PlaneGeometry(w, h);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv0.u0 + uv.getX(i) * (uv0.u1 - uv0.u0), uv0.v0 + uv.getY(i) * (uv0.v1 - uv0.v0));
      }
      const mm = new T.Mesh(g, atlasMat);
      mm.position.set(x, y, z);
      mm.rotation.x = rotX || 0;
      mm.rotation.y = rotY || 0;
      mm.castShadow = false;
      mm.receiveShadow = true;
      stat.add(mm);
      return mm;
    }
    // Sign face direction: line A's close/zone views come from the south (+z),
    // line B's from the north (-z); set per station in buildStation.
    let SIGN_OUT = 1, SIGN_YAW = 0;
    function B(w, h, d, x, y, z, mat, opts) { return addBox(stat, w, h, d, x, y, z, mat, opts); }
    function BB(w, h, d, x, baseY, z, mat, opts) { return addBoxBase(stat, w, h, d, x, baseY, z, mat, opts); }
    function C(r, h, seg, x, y, z, mat, opts) {
      return addCylinder(stat, r, r, h, seg || 10, x, y, z, mat, Object.assign({ cast: true }, opts || {}));
    }
    function CB(r, h, seg, x, baseY, z, mat, opts) {
      return addCylinderBase(stat, r, r, h, seg || 10, x, baseY, z, mat, Object.assign({ cast: true }, opts || {}));
    }
    function planeS(w, h, x, y, z, mat, rotY) {
      return addPlane(stat, w, h, x, y, z, mat, { rotY: rotY || 0, receive: false, cast: false });
    }
    function screenOn(x, y, z, w, h, faceYaw, amber) {
      const nx = Math.sin(faceYaw || 0), nz = Math.cos(faceYaw || 0);
      B(w + 0.09, h + 0.09, 0.05, x - nx * 0.035, y, z - nz * 0.035, MAT.machineDark, { cast: false });
      planeS(w, h, x, y, z, amber ? MAT.screenAmber : MAT.screen, faceYaw || 0);
    }
    function binMat(k) { return k % 3 === 0 ? MAT.cardboard : k % 3 === 1 ? MAT.machineWhite : MAT.pallet; }

    /* =================================================================
       A · CONVEYOR + FLOOR MARKINGS
       ================================================================= */
    function buildConveyor(z) {
      const xMid = (X0 + X1) / 2, L = X1 - X0 + 1.0;
      for (const s of [-1, 1]) {
        B(L, 0.20, 0.20, xMid, 0.10, z + s * 1.42, MAT.steelDark);
        B(L, 0.055, 0.28, xMid, 0.225, z + s * 1.42, MAT.steel);
        B(L, 0.028, 0.05, xMid, 0.26, z + s * 1.555, MAT.ledAmber, { cast: false });
      }
      for (let x = X0 + 0.8; x <= X1 - 0.5; x += 4.25) B(0.16, 0.20, 2.72, x, 0.10, z, MAT.steelDark);
      for (let x = X0 + 0.55; x < X1 - 0.2; x += 0.85) {
        addCylinder(stat, 0.072, 0.072, 2.44, 8, x, 0.245, z, MAT.steel, { rotX: PI / 2, cast: false, receive: true });
      }
      for (let i = 0; i < NST; i++) B(3.2, 0.035, 1.92, ST_X[i], 0.323, z, MAT.steelDark);
      // painted footprint
      const py = 0.016;
      B(L, 0.022, 0.09, xMid, py, z - 1.95, MAT.yellow, { cast: false });
      B(L, 0.022, 0.09, xMid, py, z + 1.95, MAT.yellow, { cast: false });
      B(0.09, 0.022, 3.99, X0 - 0.35, py, z, MAT.yellow, { cast: false });
      B(0.09, 0.022, 3.99, X1 + 0.35, py, z, MAT.yellow, { cast: false });
      for (let k = 0; k < 3; k++) {
        B(0.55, 0.02, 0.10, X0 - 0.05 + k * 0.62, py, z - 0.42, MAT.yellow, { cast: false, rotY: 0.62 });
        B(0.55, 0.02, 0.10, X0 - 0.05 + k * 0.62, py, z + 0.42, MAT.yellow, { cast: false, rotY: -0.62 });
      }
      // station floor numbers
      for (let i = 0; i < NST; i++) atlasPlane(0.92, 0.46, ST_X[i], 0.02, z + 1.82, i, -PI / 2, 0);
      // end-of-line ramp down from the Z06 skillets to the Z07 EOL floor
      const rampLen = 2.4, rampAng = Math.atan2(CAR_Y, rampLen);
      B(rampLen + 0.2, 0.06, 2.7, 62 + rampLen / 2, CAR_Y - 0.03, z, MAT.steelDark, { rotZ: -rampAng });
      for (const s of [-1, 1]) {
        B(rampLen + 0.1, 0.16, 0.10, 62 + rampLen / 2, CAR_Y - 0.10, z + s * 1.34, MAT.steel, { rotZ: -rampAng });
      }
    }

    /* =================================================================
       C · STATIONS
       ================================================================= */
    function footing(x, z, w, d) { B(w, 0.03, d, x, 0.014, z, MAT.steelDark, { cast: false }); }

    function buildDropGantry(x, z) {
      // Overline body-drop gantry: painted BIW is lowered onto the skillet skid
      for (const s of [-1, 1]) B(0.16, 3.45, 0.16, x, 1.725, z + s * 2.05, MAT.steel);
      B(0.18, 0.18, 4.42, x, 3.47, z, MAT.steel);
      B(0.14, 0.14, 4.3, x, 3.30, z, MAT.steelDark);
      B(0.62, 0.22, 0.46, x, 3.14, z, MAT.yellow);
      B(1.65, 0.09, 1.05, x, 2.72, z, MAT.orange);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        addCylinder(stat, 0.014, 0.014, 0.42, 4, x + sx * 0.55, 2.94, z + sz * 0.42, MAT.steelDark, { cast: false });
        B(0.06, 0.10, 0.06, x + sx * 0.78, 2.66, z + sz * 0.48, MAT.steelDark, { cast: false });
      }
      C(0.10, 0.26, 8, x, 3.02, z, MAT.machineGrey, { cast: false });
      atlasPlane(1.9, 0.95, x, 2.86, z + SIGN_OUT * 2.10, 0, 0, SIGN_YAW);
    }

    /* 1 · STRUCTURAL PACK — structural battery pack drops up into the floor */
    function eqPack(x, z, side) {
      footing(x, z, 3.2, 2.1);
      // scissor lift + pack carriage
      B(2.16, 0.12, 1.46, x, 0.10, z, MAT.steelDark);
      for (const s of [-1, 1]) {
        B(1.0, 0.07, 0.08, x, 0.42, z + s * 0.44, MAT.steel, { rotZ: 0.55 });
        B(1.0, 0.07, 0.08, x, 0.42, z + s * 0.44, MAT.steel, { rotZ: -0.55 });
      }
      for (const sx of [-1, 1]) B(1.28, 0.07, 0.08, x + sx * 0.45, 0.42, z, MAT.steelDark, { rotX: 0.55 });
      B(2.20, 0.10, 1.48, x, 0.80, z, MAT.machineGrey);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        B(0.07, 2.3, 0.07, x + sx * 1.18, 1.15, z + sz * 0.74, MAT.steel);
      }
      // structural pack sitting on the lift: tray + cell-to-pack modules + orange HV bus
      B(1.94, 0.13, 1.34, x, 0.93, z, MAT.machineDark);
      for (let k = 0; k < 5; k++) {
        for (const s of [-1, 1]) {
          B(0.32, 0.060, 0.54, x - 0.72 + k * 0.36, 1.035, z + s * 0.33, k % 2 ? MAT.galv : MAT.steel);
          B(0.24, 0.024, 0.44, x - 0.72 + k * 0.36, 1.075, z + s * 0.33, MAT.machineDark, { cast: false });
        }
      }
      B(1.78, 0.030, 0.08, x, 1.085, z, MAT.orange, { cast: false });
      B(0.16, 0.09, 0.22, x + 0.86, 1.00, z - 0.44, MAT.orange);
      B(0.14, 0.07, 0.18, x + 0.86, 1.00, z + 0.44, MAT.machineDark);
      // lift rams + guide posts
      for (const sx of [-1, 1]) C(0.075, 0.62, 10, x + sx * 0.98, 0.58, z, MAT.steel, { cast: false });
      B(0.10, 0.07, 1.2, x, 0.16, z, MAT.hazard, { cast: false });
      // staged packs behind the station
      for (let k = 0; k < 2; k++) {
        const px = x + 1.48, pz = z + (k ? 0.62 : -0.42);
        B(1.10, 0.12, 0.82, px, 0.38, pz, MAT.pallet);
        B(0.96, 0.16, 0.70, px, 0.54, pz, MAT.machineDark);
        B(0.86, 0.06, 0.58, px, 0.66, pz, MAT.steel);
        B(0.16, 0.06, 0.16, px + 0.38, 0.67, pz + 0.16, MAT.orange, { cast: false });
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          B(0.05, 0.42, 0.05, px + sx * 0.42, 0.21, pz + sz * 0.28, MAT.steelDark, { cast: false });
        }
      }
      // control cabinet
      B(0.72, 1.12, 0.48, x - 1.58, 0.56, z + side * 0.35, MAT.machineWhite);
      screenOn(x - 1.58, 1.22, z + side * 0.35 - side * 0.27, 0.42, 0.26, side < 0 ? 0 : PI, true);
      for (const sx of [-1, 1]) B(0.08, 0.05, 0.30, x - 1.58 + sx * 0.22, 0.84, z + side * 0.35 - side * 0.26, MAT.ledAmber, { cast: false });
      atlasPlane(1.25, 0.62, x, 2.20, z + SIGN_OUT * 0.78, 19, 0, SIGN_YAW);
      B(0.08, 1.6, 0.08, x - 0.72, 0.8, z - side * 0.78, MAT.steel, { cast: false });
      B(0.08, 1.6, 0.08, x + 0.72, 0.8, z - side * 0.78, MAT.steel, { cast: false });
    }

    /* 2 · DRIVE UNIT — rear motor / inverter / reducer lift */
    function eqDrive(x, z, side) {
      footing(x, z, 3.2, 2.1);
      B(2.06, 0.12, 1.44, x, 0.10, z, MAT.steelDark);
      for (const s of [-1, 1]) {
        B(0.95, 0.07, 0.08, x, 0.40, z + s * 0.42, MAT.steel, { rotZ: 0.52 });
        B(0.95, 0.07, 0.08, x, 0.40, z + s * 0.42, MAT.steel, { rotZ: -0.52 });
      }
      B(2.10, 0.10, 1.46, x, 0.76, z, MAT.machineGrey);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        B(0.07, 2.25, 0.07, x + sx * 1.12, 1.12, z + sz * 0.72, MAT.steel);
      }
      // drive unit on the carriage: transverse motor + inverter + reducer + half shafts
      B(1.36, 0.10, 0.92, x - 0.06, 0.86, z + 0.03, MAT.steelDark);
      addCylinder(stat, 0.145, 0.145, 0.46, 14, x - 0.18, 0.98, z + 0.02, MAT.galv, { rotX: PI / 2, cast: true });
      for (const dz of [-0.14, 0.02, 0.18]) addCylinder(stat, 0.158, 0.158, 0.04, 14, x - 0.18, 0.98, z + dz, MAT.steelDark, { rotX: PI / 2, cast: false });
      B(0.40, 0.16, 0.36, x - 0.18, 1.16, z - 0.02, MAT.machineWhite);
      B(0.34, 0.035, 0.08, x - 0.18, 1.25, z - 0.02, MAT.steelDark, { cast: false });
      B(0.12, 0.09, 0.14, x + 0.04, 1.18, z - 0.02, MAT.orange);
      B(0.32, 0.32, 0.30, x - 0.24, 0.96, z - 0.34, MAT.machineDark);
      addCylinder(stat, 0.12, 0.12, 0.10, 12, x - 0.24, 0.96, z - 0.52, MAT.steel, { rotX: PI / 2, cast: false });
      for (const s of [-1, 1]) {
        addCylinder(stat, 0.045, 0.045, 0.52, 10, x - 0.16, 0.94, z - 0.14 + s * 0.40, MAT.steelDark, { rotX: PI / 2, cast: false });
        addCylinder(stat, 0.085, 0.085, 0.12, 12, x - 0.16, 0.94, z - 0.14 + s * 0.62, MAT.steel, { rotX: PI / 2, cast: false });
      }
      B(0.10, 0.05, 0.16, x + 0.10, 1.06, z + 0.28, MAT.yellow, { cast: false });
      // HV cable coiled on a hook + next drive unit on a cart
      for (let k = 0; k < 2; k++) addCylinder(stat, 0.18, 0.18, 0.10, 12, x + 0.88, 1.32, z - 0.46 + k * 0.2, MAT.orange, { rotX: PI / 2, cast: false });
      B(0.72, 0.07, 0.84, x + 1.46, 0.40, z, MAT.pallet);
      B(0.56, 0.28, 0.66, x + 1.46, 0.58, z, MAT.machineDark);
      addCylinder(stat, 0.13, 0.13, 0.38, 12, x + 1.46, 0.80, z, MAT.galv, { rotX: PI / 2, cast: false });
      B(0.34, 0.13, 0.28, x + 1.46, 0.95, z, MAT.machineWhite);
      B(0.10, 0.07, 0.12, x + 1.60, 0.96, z, MAT.orange, { cast: false });
      // cabinet
      B(0.68, 1.10, 0.46, x - 1.52, 0.55, z + side * 0.36, MAT.machineWhite);
      screenOn(x - 1.52, 1.20, z + side * 0.36 - side * 0.26, 0.40, 0.25, side < 0 ? 0 : PI, false);
      atlasPlane(1.25, 0.62, x, 2.20, z + SIGN_OUT * 0.78, 27, 0, SIGN_YAW);
      B(0.08, 1.6, 0.08, x - 0.72, 0.8, z - side * 0.78, MAT.steel, { cast: false });
      B(0.08, 1.6, 0.08, x + 0.72, 0.8, z - side * 0.78, MAT.steel, { cast: false });
    }

    /* 3 · TORQUE — structural pack + drive-unit bolt torque, twin nutrunners */
    function eqTorque(x, z, side) {
      footing(x, z, 2.0, 1.6);
      B(1.34, 0.10, 1.06, x, 0.08, z, MAT.machineDark);
      B(0.56, 1.16, 0.62, x, 0.65, z, MAT.machineGrey);
      const cz = z - side * 0.62;
      B(0.94, 0.46, 0.30, x, 1.36, cz, MAT.machineDark, { rotX: -0.42 * side });
      screenOn(x, 1.42, cz - side * 0.16, 0.40, 0.25, side < 0 ? 0 : PI, false);
      // overhead torque arm with two vertical spindles (pack mounts / drive mounts)
      const zr = z - side * 1.15;
      B(0.10, 0.10, 2.5, x, 3.05, zr, MAT.steel);
      B(0.09, 2.05, 0.09, x, 1.02, z - side * 0.62, MAT.steelDark);
      for (const dx of [-0.34, 0.34]) {
        C(0.075, 0.30, 8, x + dx, 2.88, zr, MAT.machineGrey, { cast: false });
        addCylinder(stat, 0.012, 0.012, 0.95, 4, x + dx, 2.28, zr, MAT.steelDark, { cast: false });
        B(0.11, 0.30, 0.13, x + dx, 1.92, zr, MAT.orange);
        B(0.06, 0.12, 0.06, x + dx, 1.71, zr, MAT.steel);
      }
      B(0.5, 0.26, 0.38, x - 0.85, 0.42, z - side * 0.3, MAT.machineWhite);
      B(0.34, 0.05, 0.30, x - 0.85, 0.60, z - side * 0.3, MAT.yellow, { cast: false });
      B(0.9, 0.05, 0.6, x, 0.05, z - side * 0.9, MAT.steelDark, { cast: false });
      // torque gun cart + tag tray
      B(0.72, 0.06, 0.5, x + 0.98, 0.78, z - side * 0.25, MAT.steelDark);
      for (const sx of [-1, 1]) B(0.05, 0.74, 0.05, x + 0.98 + sx * 0.28, 0.39, z - side * 0.25, MAT.steel);
      B(0.34, 0.20, 0.22, x + 0.86, 0.93, z - side * 0.25, MAT.machineDark);
      B(0.20, 0.09, 0.16, x + 1.10, 0.89, z - side * 0.25, MAT.orange, { cast: false });
      atlasPlane(0.95, 0.48, x, 2.28, z + SIGN_OUT * 1.90, 3, 0, SIGN_YAW);
    }

    /* island material supermarket — EV sedan pack modules, castings and kits */
    function eqRacks(x, z, side) {
      const ry = side < 0 ? 0 : PI;
      footing(x, z, 2.4, 1.0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        B(0.06, 1.9, 0.06, x + sx * 1.06, 0.95, z + sz * 0.40, MAT.steelDark);
      }
      for (const sy of [0.52, 1.02, 1.52]) {
        B(2.2, 0.045, 0.84, x, sy, z, MAT.pallet);
        for (let k = 0; k < 6; k++) {
          const bx0 = x - 0.9 + k * 0.36;
          const hh = 0.20 + (k % 3) * 0.04;
          // mix: cell modules (orange/silver), castings (galv), cartons
          const m = k % 4 === 0 ? MAT.orangeDeep : k % 4 === 1 ? MAT.galv : binMat(k);
          B(0.30, hh, 0.5, bx0, sy + 0.023 + hh / 2, z, m, { cast: false });
          if (k % 4 === 0) B(0.24, 0.045, 0.42, bx0, sy + 0.023 + hh + 0.02, z, MAT.steelDark, { cast: false });
        }
      }
      B(0.8, 0.05, 0.55, x + 1.4, 0.62, z, MAT.machineGrey);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        B(0.04, 0.6, 0.04, x + 1.4 + sx * 0.34, 0.31, z + sz * 0.22, MAT.steelDark, { cast: false });
      }
      for (let k = 0; k < 2; k++) B(0.42, 0.26, 0.4, x + 1.16 + k * 0.44, 0.83, z, k ? MAT.orangeDeep : binMat(1), { cast: false });
      atlasPlane(0.9, 0.45, x, 2.05, z - side * 0.45, 28, 0, ry);
    }

    function buildFence(x, z, w, d, backSide) {
      const h = 1.55;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        B(0.07, h, 0.07, x + sx * w / 2, h / 2, z + sz * d / 2, MAT.steel);
      }
      for (const sx of [-1, 1]) {
        addPlane(stat, d, h, x + sx * w / 2, h / 2, z, MAT.fence, { rotY: sx * PI / 2, receive: false });
        B(0.05, 0.05, d, x + sx * w / 2, h, z, MAT.steel, { cast: false });
      }
      const zb = z + backSide * d / 2;
      addPlane(stat, w, h, x, h / 2, zb, MAT.fence, { receive: false });
      B(w, 0.05, 0.05, x, h, zb, MAT.steel, { cast: false });
      for (const sx of [-1, 1]) B(0.03, 0.16, d, x + sx * w / 2, 0.08, z, MAT.hazard, { cast: false });
    }

    function robotAt(x, z, yaw) {
      const g = new T.Group();
      g.position.set(x, 0, z);
      g.rotation.y = yaw;
      const mesh = new T.Mesh(ASSET.robotStatic, matRobot);
      mesh.castShadow = true; mesh.receiveShadow = true;
      g.add(mesh);
      stat.add(g);
    }

    /* 4 · CLOSURES — doors on the overhead carrier, hood + trunk lid on racks */
    function eqClosures(x, z, side) {
      const zl = z - side * 3.4;
      B(0.10, 0.10, 4.6, x, 3.05, zl, MAT.steel);
      for (const s of [-1, 1]) B(0.14, 3.05, 0.14, x, 1.52, zl + s * 2.15, MAT.steel);
      for (let k = 0; k < 2; k++) {
        const hz = zl + (k ? 0.62 : -0.62);
        addCylinder(stat, 0.012, 0.012, 0.58, 4, x, 2.72, hz, MAT.steelDark, { cast: false });
        B(0.050, 0.62, 0.92, x, 2.24, hz, MAT.paintBody[k], { cast: true });
        B(0.06, 0.06, 0.16, x, 2.58, hz, MAT.orange, { cast: false });
        B(0.075, 0.035, 0.20, x + 0.04, 2.30, hz, MAT.machineGrey, { cast: false });  // flush handle on the hanging door
      }
      const zr = z + side * 0.25;
      B(1.3, 0.08, 0.5, x, 0.05, zr, MAT.steelDark);
      for (let k = 0; k < 4; k++) {
        B(0.045, 0.62, 0.92, x + 0.52, 0.50, zr - 0.42 + k * 0.28, MAT.paintBody[(k + 1) % 3], { rotX: 0.16 });
      }
      B(0.06, 1.0, 0.06, x + 0.5, 0.52, zr - 0.56, MAT.steel);
      B(0.06, 1.0, 0.06, x + 0.5, 0.52, zr + 0.56, MAT.steel);
      // hood + trunk lid on a tilt rack next to the station
      for (const sx of [-1, 1]) B(0.06, 0.92, 0.06, x + 1.32 + sx * 0.54, 0.46, z + side * 0.2, MAT.steel);
      B(1.24, 0.06, 0.10, x + 1.32, 0.92, z + side * 0.2, MAT.steel);
      B(1.16, 0.055, 1.32, x + 1.32, 0.82, z + side * 0.2, MAT.paintBody[1], { rotZ: 0.16 });
      B(0.52, 0.05, 1.28, x + 1.32, 0.56, z + side * 0.2, MAT.paintBody[2], { rotZ: 0.20 });
      atlasPlane(0.95, 0.48, x, 2.75, z + SIGN_OUT * 2.05, 26, 0, SIGN_YAW);
    }

    /* 5 · GLASS ROOF — black glass roof / windshield / rear glass carriers + suction robot */
    function eqGlassRoof(x, z, side, animated) {
      footing(x, z, 3.7, 2.7);
      buildFence(x, z, 3.5, 2.4, side);
      const rx = x - 1.15, rz = z + side * 0.1;
      B(1.1, 0.07, 1.3, rx, 0.35, rz, MAT.steelDark);
      B(0.07, 1.5, 1.3, rx - 0.55, 1.1, rz, MAT.steel, { rotZ: 0.24 });
      B(0.07, 1.5, 1.3, rx + 0.55, 1.1, rz, MAT.steel, { rotZ: -0.24 });
      for (let k = 0; k < 3; k++) {
        B(0.035, 1.32, 1.22, rx - 0.28 + k * 0.26, 0.98, rz, MAT.carGlass, { rotZ: 0.24, cast: false });
        B(0.045, 0.06, 1.24, rx - 0.28 + k * 0.26, 1.70, rz, MAT.orange, { rotZ: 0.24, cast: false });
      }
      // windshield / rear-glass cassettes on a second rack
      for (let k = 0; k < 2; k++) {
        B(0.04, 0.86, 1.34, rx + 1.16, 0.76 + k * 0.10, rz + (k ? 0.16 : -0.16), MAT.carGlass, { rotZ: -0.30, cast: false });
        B(0.05, 0.06, 1.36, rx + 1.16, 1.20 + k * 0.10, rz + (k ? 0.16 : -0.16), MAT.steelDark, { rotZ: -0.30, cast: false });
      }
      B(1.9, 0.05, 1.4, rx, 0.02, rz, MAT.steelDark, { cast: false });
      if (!animated) robotAt(x, z - side * 0.7, side < 0 ? 0 : PI);
      B(0.4, 0.9, 0.3, x + 1.6, 0.45, z - side * 0.9, MAT.machineWhite);
      screenOn(x + 1.6, 1.0, z - side * 0.9 - side * 0.16, 0.3, 0.2, side < 0 ? 0 : PI, false);
      atlasPlane(0.95, 0.48, x - 1.7, 1.3, z + SIGN_OUT * 1.2, 23, 0, SIGN_YAW);
    }

    /* 6 · INTERIOR — seats, dashboard + 15.4" centre screen carrier, cabin robot */
    function eqInterior(x, z, side, animated) {
      footing(x, z, 3.7, 2.7);
      buildFence(x, z, 3.5, 2.4, side);
      const rx = x - 1.2, rz = z + side * 0.1;
      B(1.0, 0.08, 1.2, rx, 0.42, rz, MAT.steelDark);
      for (let k = 0; k < 3; k++) {
        const sy = 0.56 + k * 0.46;
        B(0.55, 0.14, 0.55, rx, sy, rz, MAT.black, { cast: false });
        B(0.55, 0.42, 0.13, rx, sy + 0.24, rz - 0.22, MAT.black, { cast: false });
        B(0.40, 0.012, 0.30, rx, sy + 0.08, rz, MAT.machineWhite, { cast: false });
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        B(0.04, 0.8, 0.04, rx + sx * 0.42, 0.42, rz + sz * 0.5, MAT.steel, { cast: false });
      }
      B(1.2, 0.05, 1.4, rx, 1.86, rz, MAT.pallet, { cast: false });
      // dashboard carrier with the EV sedan landscape screen and wood strip
      B(1.14, 0.10, 0.46, x + 1.28, 0.52, z, MAT.pallet);
      for (const sx of [-1, 1]) B(0.06, 0.48, 0.06, x + 1.28 + sx * 0.48, 0.24, z, MAT.steel);
      B(1.06, 0.16, 0.42, x + 1.28, 0.66, z, MAT.machineDark);
      B(0.74, 0.035, 0.20, x + 1.28, 0.76, z, MAT.machineWhite, { cast: false });
      B(0.030, 0.30, 0.46, x + 1.28, 0.86, z, MAT.black);
      planeS(0.40, 0.25, x + 1.262, 0.86, z, MAT.screen, -PI / 2);
      if (!animated) robotAt(x, z - side * 0.7, side < 0 ? 0 : PI);
      B(0.4, 0.9, 0.3, x + 1.6, 0.45, z - side * 0.9, MAT.machineWhite);
      screenOn(x + 1.6, 1.0, z - side * 0.9 - side * 0.16, 0.3, 0.2, side < 0 ? 0 : PI, false);
      atlasPlane(0.95, 0.48, x - 1.7, 1.3, z + SIGN_OUT * 1.2, 22, 0, SIGN_YAW);
    }

    /* 7 · FLUIDS — coolant / brake fluid / refrigerant fill booms */
    function eqFluid(x, z, side) {
      footing(x, z, 2.8, 1.8);
      B(1.15, 1.62, 0.72, x, 0.81, z, MAT.machineWhite);
      B(1.0, 0.22, 0.04, x, 1.30, z - side * 0.38, MAT.orange, { cast: false });
      screenOn(x, 1.52, z - side * 0.40, 0.5, 0.3, side < 0 ? 0 : PI, true);
      // coolant (orange), brake (yellow), refrigerant (blue) tanks
      C(0.33, 1.24, 12, x - 0.95, 0.62, z + side * 0.3, MAT.steel);
      B(0.68, 0.10, 0.68, x - 0.95, 1.27, z + side * 0.3, MAT.orange, { cast: false });
      C(0.30, 1.24, 12, x - 1.55, 0.62, z + side * 0.3, MAT.machineGrey);
      B(0.60, 0.09, 0.60, x - 1.55, 1.27, z + side * 0.3, MAT.yellow, { cast: false });
      C(0.24, 1.05, 12, x - 1.25, 0.53, z + side * 0.98, MAT.machineWhite);
      B(0.48, 0.08, 0.48, x - 1.25, 1.08, z + side * 0.98, MAT.steelDark, { cast: false });
      addCylinder(stat, 0.05, 0.05, 1.2, 6, x - 0.95, 1.9, z + side * 0.3, MAT.steelDark, { cast: false });
      const nz = z - side * 1.9;
      polylineTube(stat, [
        [x - 0.4, 1.45, z],
        [x - 0.4, 2.35, z - side * 0.4],
        [x - 0.2, 2.55, z - side * 1.0],
        [x + 0.15, 2.42, nz],
        [x + 0.18, 2.20, nz],
      ], 0.028, MAT.black);
      polylineTube(stat, [
        [x + 0.3, 1.45, z + side * 0.1],
        [x + 0.35, 2.3, z - side * 0.5],
        [x + 0.42, 2.45, z - side * 0.95],
        [x + 0.40, 2.30, nz + side * 0.25],
      ], 0.028, MAT.black);
      polylineTube(stat, [
        [x - 1.25, 1.15, z + side * 0.9],
        [x - 1.0, 2.15, z - side * 0.1],
        [x - 0.35, 2.5, z - side * 1.05],
        [x + 0.32, 2.34, nz + side * 0.55],
      ], 0.024, MAT.orange);
      for (const dx of [-0.12, 0.36]) {
        C(0.05, 0.22, 8, x + dx, 2.10, nz, MAT.orange);
        C(0.028, 0.14, 6, x + dx, 1.94, nz, MAT.steel, { cast: false });
      }
      B(1.7, 0.06, 0.8, x, 0.05, z - side * 1.75, MAT.hazard, { cast: false });
      atlasPlane(1.0, 0.5, x, 1.9, z + SIGN_OUT * 0.37, 21, 0, SIGN_YAW);
    }

    /* 8 · WHEELS — 19" aero wheel sets + lift assist */
    function eqWheels(x, z, side) {
      footing(x, z, 3.3, 1.7);
      for (let k = 0; k < 2; k++) {
        const sx = x - 1.15 + k * 1.15;
        B(1.0, 0.12, 1.0, sx, 0.10, z, MAT.pallet);
        for (let n = 0; n < 4; n++) addCylinder(stat, 0.345, 0.345, 0.24, 14, sx, 0.30 + n * 0.245, z, MAT.tyre, { cast: true });
        // aero cover + rim visible on the top wheel of each stack
        addCylinder(stat, 0.235, 0.235, 0.04, 14, sx, 1.26, z, MAT.steel, { cast: false });
        addCylinder(stat, 0.060, 0.060, 0.05, 10, sx, 1.28, z, MAT.machineDark, { cast: false });
        B(0.40, 0.025, 0.06, sx, 1.275, z + 0.08, MAT.machineWhite, { cast: false });
      }
      B(0.9, 0.06, 1.2, x + 1.45, 0.55, z, MAT.steelDark);
      for (let k = 0; k < 2; k++) {
        addCylinder(stat, 0.345, 0.345, 0.24, 14, x + 1.25 + k * 0.42, 0.93, z, MAT.tyre, { rotX: PI / 2, cast: true });
        addCylinder(stat, 0.215, 0.215, 0.25, 12, x + 1.25 + k * 0.42, 0.93, z, MAT.steel, { rotX: PI / 2, cast: false });
        addCylinder(stat, 0.060, 0.060, 0.27, 10, x + 1.25 + k * 0.42, 0.93, z, MAT.machineDark, { rotX: PI / 2, cast: false });
      }
      B(0.12, 2.85, 0.12, x + 0.7, 1.43, z - side * 1.2, MAT.steel);
      B(0.10, 0.10, 2.3, x + 0.7, 2.85, z - side * 0.35, MAT.steel);
      for (const k of [-1, 1]) {
        addCylinder(stat, 0.014, 0.014, 0.85, 4, x + 0.7 + k * 0.42, 2.4, z - side * 1.28, MAT.steelDark, { cast: false });
        B(0.10, 0.34, 0.11, x + 0.7 + k * 0.42, 1.94, z - side * 1.28, MAT.orange);
      }
      B(0.8, 0.06, 0.55, x - 1.6, 0.62, z, MAT.machineGrey);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        B(0.04, 0.6, 0.04, x - 1.6 + sx * 0.34, 0.31, z + sz * 0.22, MAT.steelDark, { cast: false });
      }
      atlasPlane(0.95, 0.5, x, 1.95, z + SIGN_OUT * 0.95, 20, 0, SIGN_YAW);
    }

    /* 9 · TRIM — bumpers, lamps, mirrors and badges */
    function eqTrim(x, z, side) {
      footing(x, z, 2.8, 1.8);
      B(2.0, 0.72, 0.9, x, 0.36, z, MAT.machineWhite);
      B(2.0, 0.05, 0.95, x, 0.74, z, MAT.pallet);
      for (let k = 0; k < 4; k++) B(0.40, 0.26, 0.5, x - 0.72 + k * 0.48, 0.90, z, binMat(k), { cast: false });
      // front/rear bumper fascias on stands + lamp units on a shelf
      B(0.9, 0.06, 0.5, x - 1.1, 1.45, z, MAT.steelDark);
      B(0.9, 0.05, 0.5, x - 1.1, 1.75, z, MAT.pallet);
      for (let k = 0; k < 2; k++) B(0.32, 0.24, 0.36, x - 1.3 + k * 0.42, 1.6, z, k ? MAT.black : MAT.machineDark, { cast: false });
      for (const sx of [-1, 1]) B(0.06, 0.62, 0.06, x - 1.1 + sx * 0.36, 0.31, z, MAT.steelDark, { cast: false });
      B(1.34, 0.26, 0.36, x - 1.1, 1.42, z, MAT.black, { rotZ: 0.06 });
      B(1.20, 0.06, 0.30, x - 1.1, 1.58, z, MAT.steelDark, { cast: false });
      B(0.50, 0.30, 0.28, x - 1.3, 1.06, z, MAT.carGlass, { cast: false });
      B(0.60, 0.06, 0.30, x + 0.6, 1.08, z, MAT.machineDark, { cast: false });
      for (let k = 0; k < 3; k++) B(0.16, 0.06, 0.10, x + 0.36 + k * 0.22, 1.14, z, k === 1 ? MAT.orange : MAT.machineWhite, { cast: false });
      B(0.09, 0.09, 3.2, x, 2.9, z - side * 0.9, MAT.steel);
      B(0.08, 1.95, 0.08, x, 0.97, z + side * 0.55, MAT.steel);
      addCylinder(stat, 0.01, 0.01, 0.8, 4, x, 2.5, z - side * 1.7, MAT.steelDark, { cast: false });
      B(0.7, 0.06, 0.06, x, 2.1, z - side * 1.7, MAT.steelDark, { cast: false });
      atlasPlane(0.9, 0.45, x, 1.35, z + SIGN_OUT * 0.60, 29, 0, SIGN_YAW);
    }

    /* 10 · ALIGN — final torque + four-wheel alignment targets */
    function eqAlign(x, z, side, lineZ) {
      footing(x, z, 2.8, 1.8);
      B(1.20, 1.10, 0.62, x, 0.55, z, MAT.machineWhite);
      screenOn(x, 1.28, z - side * 0.34, 0.56, 0.34, side < 0 ? 0 : PI, true);
      B(0.96, 0.06, 0.72, x, 1.13, z, MAT.machineDark);
      B(0.10, 0.10, 2.4, x, 3.05, z - side * 1.05, MAT.steel);
      B(0.09, 2.0, 0.09, x, 1.05, z - side * 0.55, MAT.steelDark);
      for (const dx of [-0.30, 0.30]) {
        C(0.075, 0.30, 8, x + dx, 2.86, z - side * 1.35, MAT.machineGrey, { cast: false });
        addCylinder(stat, 0.012, 0.012, 0.9, 4, x + dx, 2.30, z - side * 1.35, MAT.steelDark, { cast: false });
        B(0.11, 0.30, 0.13, x + dx, 1.94, z - side * 1.35, MAT.orange);
        B(0.06, 0.12, 0.06, x + dx, 1.72, z - side * 1.35, MAT.steel);
      }
      // four alignment target boards beside the wheels, facing the car
      for (const dx of [-1.48, 1.48]) {
        for (const dz of [-2.28, 2.28]) {
          const tx = x + dx, tz = lineZ + dz;
          B(0.07, 0.86, 0.07, tx, 0.43, tz, MAT.steelDark);
          B(0.50, 0.05, 0.42, tx, 0.025, tz, MAT.steelDark, { cast: false });
          B(0.44, 0.58, 0.06, tx, 0.88, tz, MAT.machineDark);
          const face = tz < lineZ ? 0.036 : -0.036;
          B(0.34, 0.44, 0.02, tx, 0.88, tz + face, MAT.white);
          B(0.20, 0.025, 0.02, tx, 0.92, tz + face * 1.5, MAT.steelDark);
          B(0.025, 0.20, 0.02, tx, 0.88, tz + face * 1.5, MAT.steelDark);
          B(0.06, 0.06, 0.02, tx, 0.88, tz + face * 1.6, MAT.orange);
        }
      }
      // overhead alignment laser bar across the lane
      B(0.12, 0.10, 3.0, x, 3.02, lineZ, MAT.steelDark, { cast: false });
      for (const s of [-1, 1]) {
        B(0.16, 0.22, 0.24, x, 2.92, lineZ + s * 1.12, MAT.machineDark);
        B(0.10, 0.05, 0.14, x, 2.80, lineZ + s * 1.12, MAT.ledAmber, { cast: false });
      }
      B(0.9, 0.05, 0.6, x, 0.05, z - side * 0.9, MAT.steelDark, { cast: false });
      atlasPlane(1.15, 0.58, x, 2.28, z + SIGN_OUT * 0.78, 24, 0, SIGN_YAW);
      B(0.08, 1.7, 0.08, x - 0.68, 0.85, z - side * 0.78, MAT.steel, { cast: false });
      B(0.08, 1.7, 0.08, x + 0.68, 0.85, z - side * 0.78, MAT.steel, { cast: false });
    }

    /* 11 · INSPECT — end-of-line light arch, camera pods + inspection console */
    function eqInspect(x, z, side) {
      footing(x, z, 1.8, 1.5);
      B(0.9, 0.8, 0.6, x, 0.42, z, MAT.machineWhite);
      B(0.95, 0.05, 0.65, x, 0.84, z, MAT.machineDark);
      screenOn(x, 1.06, z - side * 0.32, 0.55, 0.34, side < 0 ? 0 : PI, false);
      B(0.4, 0.18, 0.3, x, 0.12, z - side * 0.5, MAT.black, { cast: false });
      atlasPlane(1.0, 0.5, x, 1.62, z + SIGN_OUT * 0.33, 25, 0, SIGN_YAW);
    }

    /* 12 · TRANSFER — hand-off to EOL / charge check, green ready strip */
    function eqTransfer(x, z, side) {
      footing(x, z, 2.5, 1.8);
      B(1.1, 1.3, 0.9, x, 0.66, z, MAT.machineDark);
      B(1.2, 0.06, 1.0, x, 1.34, z, MAT.steel);
      screenOn(x, 1.55, z - side * 0.46, 0.45, 0.28, side < 0 ? 0 : PI, true);
      B(0.14, 0.14, 3.0, x, 2.75, z - side * 1.0, MAT.steel);
      addCylinder(stat, 0.05, 0.05, 0.8, 8, x, 2.45, z - side * 2.0, MAT.steel, { cast: false });
      B(0.5, 0.22, 0.3, x, 2.0, z - side * 2.0, MAT.orange);
      // charge-ready beacon + hand-off scanner
      B(0.56, 0.10, 0.08, x, 1.46, z - side * 0.46, MAT.ledGreen, { cast: false });
      B(0.34, 0.26, 0.22, x + 1.05, 0.62, z - side * 0.2, MAT.machineWhite);
      screenOn(x + 1.05, 0.72, z - side * 0.2 - side * 0.13, 0.24, 0.15, side < 0 ? 0 : PI, false);
      atlasPlane(0.95, 0.5, x, 1.45, z + SIGN_OUT * 0.55, 12, 0, SIGN_YAW);
    }

    /* island HV / pack-module prep kiosk (replaces the old harness station) */
    function eqHVPrep(x, z, side) {
      footing(x, z, 2.4, 1.8);
      B(1.5, 0.9, 0.8, x, 0.46, z, MAT.machineGrey);
      for (let k = 0; k < 3; k++) {
        B(0.42, 0.28, 0.56, x - 0.46 + k * 0.46, 1.02, z, k === 1 ? MAT.orangeDeep : MAT.galv, { cast: false });
        B(0.20, 0.05, 0.42, x - 0.46 + k * 0.46, 1.19, z, MAT.machineDark, { cast: false });
      }
      B(1.7, 0.05, 1.0, x, 0.94, z, MAT.steelDark);
      B(1.3, 1.1, 0.9, x, 1.5, z + side * 0.05, MAT.machineWhite);
      screenOn(x, 1.6, z - side * 0.44, 0.4, 0.24, side < 0 ? 0 : PI, true);
      for (let k = 0; k < 2; k++) addCylinder(stat, 0.18, 0.18, 0.10, 12, x + 1.25, 0.52, z - 0.32 + k * 0.36, MAT.orange, { rotX: PI / 2, cast: false });
      B(0.7, 0.06, 0.85, x + 1.25, 0.32, z, MAT.pallet);
      atlasPlane(0.9, 0.45, x, 1.05, z + SIGN_OUT * 0.44, 19, 0, SIGN_YAW);
    }

    function buildGantry(x, zl, i) {
      for (const s of [-1, 1]) {
        B(0.16, 3.85, 0.16, x, 1.925, zl + s * 2.07, MAT.steel);
        B(0.34, 0.06, 0.34, x, 0.03, zl + s * 2.07, MAT.steelDark, { cast: false });
      }
      B(0.18, 0.18, 4.42, x, 3.9, zl, MAT.steel);
      B(0.30, 0.05, 4.2, x, 3.78, zl, MAT.steelDark, { cast: false });
      atlasPlane(2.30, 1.15, x, 3.18, zl + 2.17, i, 0, 0);
      atlasPlane(2.30, 1.15, x, 3.18, zl - 2.17, i, 0, PI);
      B(2.4, 0.06, 0.06, x, 3.80, zl + 2.17, MAT.steelDark, { cast: false });
      B(1.9, 0.035, 0.05, x, 3.68, zl + 2.20, MAT.ledAmber, { cast: false });
      B(0.08, 0.08, 1.4, x, 2.9, zl - 1.55, MAT.steel);
      C(0.07, 0.26, 8, x, 2.72, zl - 1.95, MAT.machineGrey, { cast: false });
      addCylinder(stat, 0.012, 0.012, 0.7, 4, x, 2.28, zl - 1.95, MAT.steelDark, { cast: false });
      B(0.09, 0.24, 0.10, x, 2.0, zl - 1.95, MAT.orange);
    }

    function buildStation(line, i) {
      const def = DEFS[i];
      const x = ST_X[i];
      const side = line.flip ? -def.side : def.side;
      const z = line.z + side * 3.4;
      SIGN_OUT = line.flip ? -1 : 1;
      SIGN_YAW = line.flip ? PI : 0;
      switch (def.t) {
        case "bodyDrop": {
          buildDropGantry(x, line.z);
          B(1.2, 0.9, 0.7, x - 2.2, 0.45, z, MAT.machineWhite);
          screenOn(x - 2.2, 1.1, z - side * 0.34, 0.4, 0.24, side < 0 ? 0 : PI, true);
          B(1.9, 0.06, 0.5, x - 0.2, 0.05, z, MAT.steelDark);
          // painted BIW bodies waiting on the drop-off rack
          for (let k = 0; k < 3; k++) B(0.045, 0.86, 1.20, x + 0.2 + k * 0.32, 0.52, z, MAT.paintBody[k % 5], { rotX: 0.12, cast: false });
          B(0.06, 1.0, 0.06, x + 0.18, 0.52, z - 0.56, MAT.steel);
          B(0.06, 1.0, 0.06, x + 0.18, 0.52, z + 0.56, MAT.steel);
          atlasPlane(0.95, 0.48, x - 2.2, 1.62, z + SIGN_OUT * 0.36, 0, 0, SIGN_YAW);
          break;
        }
        case "pack":
          eqPack(x, z, side);
          break;
        case "drive":
          eqDrive(x, z, side);
          break;
        case "torque":
          eqTorque(x, z, side);
          break;
        case "closures":
          eqClosures(x, z, side);
          break;
        case "glassRoof":
          eqGlassRoof(x, z, side, line.z < 20);
          break;
        case "interior":
          eqInterior(x, z, side, line.z > 20);
          break;
        case "fluids":
          eqFluid(x, z, side);
          break;
        case "wheels":
          eqWheels(x, z, side);
          break;
        case "trim":
          eqTrim(x, z, side);
          break;
        case "align":
          eqAlign(x, z, side, line.z);
          break;
        case "align": {
          // final torque spindles + four-wheel alignment target frames beside the car
          for (const sx of [-1, 1]) {
            hBox(g, 0.085, 3.0, 0.085, sx * 0.86, 1.5, ze - side * 0.15, 0x7a838a);
            hBox(g, 0.24, 0.06, 0.22, sx * 0.86, 0.03, ze - side * 0.15, 0x4b545b, { cast: true });
            hCyl(g, 0.08, 0.24, 10, sx * 0.86, 2.92, ze - side * 0.45, 0, 0, PI / 2, 0xe2a92b);
            hBox(g, 0.075, 0.85, 0.075, sx * 0.86, 2.50, side * 2.55, 0x8f969c);
            hCyl(g, 0.075, 0.22, 10, sx * 0.86, 2.10, side * 2.55, 0, 0, PI / 2, 0xe2a92b);
            hBox(g, 0.16, 0.14, 0.18, sx * 0.86, 1.94, side * 2.55, 0xd95c1e);
          }
          for (const dx of [-1.48, 1.48]) for (const dz of [-2.28, 2.28]) {
            hBox(g, 0.44, 0.56, 0.06, dx, 0.88, dz, 0x23292e);
            hBox(g, 0.34, 0.44, 0.02, dx, 0.88, dz + (dz < 0 ? 0.04 : -0.04), 0xd8d4c8);
            for (let k = 0; k < 3; k++) hBox(g, 0.025, 0.30, 0.02, dx - 0.10 + k * 0.10, 0.88, dz + (dz < 0 ? 0.052 : -0.052), 0x2c3238);
            hBox(g, 0.07, 0.86, 0.07, dx, 0.43, dz, 0x626a71);
            hBox(g, 0.50, 0.05, 0.42, dx, 0.025, dz, 0x30363c);
          }
          hBox(g, 0.30, 0.22, 0.06, -0.55, 1.55, ze - side * 0.42, 0x242a2f);
          hScreen(g, -0.55, 1.55, ze - side * 0.42 - side * 0.03, 0.25, 0.15, face, true);
          hHose(g, [[-0.3, 3.0, ze], [-0.25, 2.6, ze - side * 0.4], [-0.1, 2.2, ze - side * 0.8]], 0.018, 0x14171a);
          break;
        }
        case "inspect": {
          eqInspect(x, z, side);
          for (const s of [-1, 1]) B(0.12, 2.9, 0.12, x, 1.45, line.z + s * 2.07, MAT.steel);
          B(0.16, 0.14, 4.34, x, 2.95, line.z, MAT.steelDark);
          B(1.6, 0.05, 0.08, x, 2.86, line.z - 1.2, matPanel, { cast: false });
          B(1.6, 0.05, 0.08, x, 2.86, line.z + 1.2, matPanel, { cast: false });
          for (const sx of [-1, 1]) {
            B(0.16, 0.20, 0.22, x + sx * 0.42, 2.72, line.z - 0.72, MAT.machineDark, { cast: false });
            C(0.055, 0.10, 10, x + sx * 0.42, 2.60, line.z - 0.72, MAT.steel, { cast: false });
            B(0.16, 0.20, 0.22, x + sx * 0.42, 2.72, line.z + 0.72, MAT.machineDark, { cast: false });
            C(0.055, 0.10, 10, x + sx * 0.42, 2.60, line.z + 0.72, MAT.steel, { cast: false });
          }
          break;
        }
        case "transfer":
          eqTransfer(x, z, side);
          break;
      }
      if (def.gantry) buildGantry(x, line.z, i);
    }

    /* =================================================================
       E · OVERHEAD PARTS CONVEYOR (continues the paint bridge)
       ================================================================= */
    function buildOverhead() {
      const x0 = 20.4, x1 = 61.0;
      const xMid = (x0 + x1) / 2, len = x1 - x0;
      for (const zc of [OC_Z_FWD, OC_Z_RET]) {
        B(len, 0.16, 0.14, xMid, OC_Y, zc, MAT.steelDark);
        B(len, 0.05, 0.24, xMid, OC_Y - 0.10, zc, MAT.steel);
        B(len, 0.04, 0.05, xMid, OC_Y + 0.11, zc, MAT.steelDark, { cast: false });
        B(len, 0.05, 0.05, xMid, OC_Y - 0.05, zc, MAT.black, { cast: false });
      }
      // end U-turns of the loop (both chain heights)
      const turnGeo = new T.TorusGeometry(0.8, 0.06, 5, 10, PI);
      turnGeo.rotateX(PI / 2);
      function addTurn(cx, y, yaw) {
        const m = new T.Mesh(turnGeo, MAT.steelDark);
        m.position.set(cx, y, 9.7);
        m.rotation.y = yaw;
        m.castShadow = false; m.receiveShadow = false;
        stat.add(m);
      }
      for (const y of [OC_Y, OC_Y - 0.10]) {
        addTurn(59.6, y, PI / 2);
        addTurn(21.0, y, -PI / 2);
      }
      for (let x = x0 + 0.8; x < x1; x += 2.2) {
        B(0.07, 0.05, 2.0, x, OC_Y - 0.16, (OC_Z_FWD + OC_Z_RET) / 2, MAT.steelDark, { cast: false });
      }
      const colXs = [21.4, 26.6, 30.2, 36.2, 39.6, 50.8, 58.0, 61.8];
      for (const cx of colXs) {
        B(0.16, 6.6, 0.16, cx, 3.3, 9.55, MAT.steel);
        B(0.3, 0.06, 0.3, cx, 0.03, 9.55, MAT.steelDark, { cast: false });
        B(0.12, 0.12, 2.0, cx, OC_Y - 0.22, 9.7, MAT.steelDark);
        B(0.08, 0.5, 0.08, cx, OC_Y - 0.5, OC_Z_FWD, MAT.steel, { cast: false });
        B(0.08, 0.5, 0.08, cx, OC_Y - 0.5, OC_Z_RET, MAT.steel, { cast: false });
        B(0.07, 1.3, 0.07, cx, 5.9, 9.85, MAT.steel, { rotX: 0.5, cast: false });
      }
      B(1.1, 0.5, 0.42, 60.9, OC_Y + 0.32, OC_Z_FWD, MAT.machineGrey);
      B(0.9, 0.3, 0.36, 60.9, OC_Y + 0.32, OC_Z_RET, MAT.machineGrey);
      B(0.26, 0.22, 0.26, 60.9, OC_Y + 0.58, OC_Z_FWD, MAT.orange, { cast: false });
      // connection back to the paint transfer bridge (AX.transferBridge ends x=20 y=7.2)
      B(0.18, 0.50, 0.18, 20.2, OC_Y - 0.32, OC_Z_FWD, MAT.steelDark);
      B(0.18, 0.50, 0.18, 20.2, OC_Y - 0.32, OC_Z_RET, MAT.steelDark);
      B(1.7, 0.16, 0.14, 19.9, OC_Y + 0.16, 9.9, MAT.steelDark, { rotY: 0.72 });
      B(0.9, 0.14, 1.7, 19.6, OC_Y + 0.16, 9.4, MAT.steelDark, { rotY: 0.72, cast: false });
      B(0.5, 0.16, 0.5, 19.8, OC_Y - 0.40, OC_Z_RET, MAT.machineGrey);
      atlasPlane(1.3, 0.62, 21.0, OC_Y - 1.15, OC_Z_RET - 0.12, 16, 0, 0);
      atlasPlane(1.3, 0.62, 50.0, OC_Y - 1.15, OC_Z_RET - 0.12, 16, 0, PI);
    }

    /* =================================================================
       D · EOL LIGHT TUNNEL + ROLLER / ALIGNMENT TEST + DISPATCH (Z07)
       ================================================================= */
    function buildEolLine(z) {
      for (const fx of [EOL_X0 + 0.3, EOL_X0 + 2.7, EOL_X0 + 5.1]) {
        for (const s of [-1, 1]) {
          B(0.16, 3.75, 0.16, fx, 1.875, z + s * 2.78, MAT.steel);
          B(0.36, 0.06, 0.36, fx, 0.03, z + s * 2.78, MAT.steelDark, { cast: false });
        }
        B(0.18, 0.18, 5.72, fx, 3.82, z, MAT.steel);
      }
      for (const s of [-1, 1]) {
        B(EOL_X1 - EOL_X0 + 0.4, 0.14, 0.14, (EOL_X0 + EOL_X1) / 2 + 0.2, 3.78, z + s * 2.78, MAT.steel);
        B(EOL_X1 - EOL_X0 - 0.3, 0.10, 0.06, (EOL_X0 + EOL_X1) / 2, 2.55, z + s * 2.70, matPanel, { cast: false });
        B(EOL_X1 - EOL_X0 - 0.3, 0.03, 0.05, (EOL_X0 + EOL_X1) / 2, 0.05, z + s * 2.72, MAT.ledAmber, { cast: false });
      }
      for (const fx of [EOL_X0 + 1.2, EOL_X0 + 2.9, EOL_X0 + 4.6]) {
        for (const s of [-1, 1]) B(1.5, 0.09, 1.1, fx, 3.685, z + s * 1.3, matPanel, { cast: false });
      }
      for (const fx of [EOL_X0 + 1.0, EOL_X0 + 2.4]) {
        for (const s of [-1, 1]) B(1.3, 0.03, 0.52, fx, 0.02, z + s * 0.8, MAT.steel);
      }
      for (let k = 0; k < 5; k++) {
        addCylinder(stat, 0.085, 0.085, 2.4, 10, EOL_X0 + 3.6 + k * 0.34, 0.10, z, MAT.steelDark, { rotX: PI / 2, cast: false });
      }
      for (const s of [-1, 1]) B(2.0, 0.14, 0.14, EOL_X0 + 4.2, 0.07, z + s * 1.22, MAT.steelDark);
      for (const s of [-1, 1]) {
        const mz = z + s * 3.5;
        BB(0.08, 1.02, 0.08, EOL_X0 + 1.0, 0, mz, MAT.machineDark);
        B(0.55, 0.10, 0.5, EOL_X0 + 1.0, 1.06, mz, MAT.machineDark);
        B(0.44, 0.30, 0.05, EOL_X0 + 1.0, 1.30, mz, MAT.machineDark);
        planeS(0.40, 0.26, EOL_X0 + 1.0, 1.30, mz + (s < 0 ? 0.032 : -0.032), MAT.screen, s < 0 ? 0 : PI);
      }
      // EOL header sign facing west (Z07 · EOL-01)
      atlasPlane(4.3, 1.15, EOL_X0 - 0.45, 4.35, z, 15, 0, -PI / 2);
      B(0.12, 4.0, 0.12, EOL_X0 - 0.45, 2.0, z - 2.2, MAT.steel, { cast: false });
      B(0.12, 4.0, 0.12, EOL_X0 - 0.45, 2.0, z + 2.2, MAT.steel, { cast: false });
      B(0.1, 0.1, 4.5, EOL_X0 - 0.45, 4.0, z, MAT.steel, { cast: false });
      B(0.09, 1.5, 0.09, EOL_X1 + 0.3, 0.75, z - 2.3, MAT.steelDark, { cast: false });
      B(0.22, 0.22, 0.22, EOL_X1 + 0.3, 1.6, z - 2.3, MAT.ledAmber, { cast: false });
      B(EOL_X1 - EOL_X0 + 0.8, 0.02, 0.09, (EOL_X0 + EOL_X1) / 2, 0.016, z - 3.0, MAT.yellow, { cast: false });
      B(EOL_X1 - EOL_X0 + 0.8, 0.02, 0.09, (EOL_X0 + EOL_X1) / 2, 0.016, z + 3.0, MAT.yellow, { cast: false });
    }

    function buildDispatch() {
      for (const z of [12, 28]) {
        // keep the line-B exit markings east of x=73.2 clear of the Z07
        // loading ramp / CHG-01 neighbour footprint (ev-v3)
        for (let k = 0; k < 3; k++) {
          for (const s of [-1, 1]) B(0.9, 0.02, 0.08, 70.8 + k * 0.95, 0.016, z + s * 1.35, MAT.yellow, { cast: false });
        }
        B(0.7, 0.02, 0.12, 72.9, 0.018, z - 0.32, MAT.yellow, { cast: false, rotY: 0.62 });
        B(0.7, 0.02, 0.12, 72.9, 0.018, z + 0.32, MAT.yellow, { cast: false, rotY: -0.62 });
        for (let k = 0; k < 3; k++) {
          for (const s of [-1, 1]) {
            CB(0.075, 0.68, 8, 71.5 + k * 1.1, 0, z + s * 2.0, MAT.yellow);
            B(0.09, 0.05, 0.09, 71.5 + k * 1.1, 0.72, z + s * 2.0, MAT.black, { cast: false });
          }
        }
      }
      // dispatch portal over line A's exit lane
      const dz = 72.6;
      for (const s of [-1, 1]) {
        B(0.18, 4.3, 0.18, dz, 2.15, 12 + s * 2.6, MAT.steel);
        B(0.4, 0.06, 0.4, dz, 0.03, 12 + s * 2.6, MAT.steelDark, { cast: false });
      }
      B(0.2, 0.2, 5.4, dz, 4.36, 12, MAT.steel);
      atlasPlane(2.6, 1.1, dz - 0.06, 3.74, 12, 17, 0, -PI / 2);
      B(0.05, 0.05, 5.0, dz, 4.22, 12, MAT.steelDark, { cast: false });
      // Z07 staging-bay portal with the EV SEDAN product banner (west-facing)
      const sx = 63.05;
      for (const s of [-1, 1]) {
        B(0.18, 4.3, 0.18, sx, 2.15, 20 + s * 1.45, MAT.steel);
        B(0.38, 0.06, 0.38, sx, 0.03, 20 + s * 1.45, MAT.steelDark, { cast: false });
      }
      B(0.20, 0.20, 3.4, sx, 4.34, 20, MAT.steel);
      atlasPlane(3.0, 1.15, sx - 0.10, 3.68, 20, 31, 0, -PI / 2);
      B(0.05, 0.05, 3.0, sx, 4.20, 20, MAT.steelDark, { cast: false });
      for (const s of [-1, 1]) B(0.10, 0.05, 0.34, sx - 0.12, 4.14, 20 + s * 1.0, MAT.ledAmber, { cast: false });
      // charge-check sign post beside the finished-car bays (EOL charge test)
      B(0.08, 2.3, 0.08, 63.5, 1.15, 24.35, MAT.steel);
      B(0.34, 0.06, 0.34, 63.5, 0.03, 24.35, MAT.steelDark, { cast: false });
      atlasPlane(1.55, 0.78, 63.42, 2.05, 24.35, 30, 0, -PI / 2);
    }

    /* =================================================================
       F · floor details
       ================================================================= */
    function buildFloorDetails() {
      // island supermarket spine (serves both lines)
      for (const z of [20.0]) {
        for (let x = 22; x < 58; x += 1.6) {
          B(0.9, 0.02, 0.08, x, 0.016, z + 1.95, MAT.yellow, { cast: false });
          B(0.9, 0.02, 0.08, x, 0.016, z - 1.95, MAT.yellow, { cast: false });
        }
      }
      for (let k = 0; k < 8; k++) {
        const x = 23.5 + k * 4.4;
        B(3.2, 0.06, 0.9, x, 1.5, 20.0, MAT.pallet, { cast: false });
        B(3.2, 0.06, 0.9, x, 1.0, 20.0, MAT.pallet, { cast: false });
        B(3.2, 0.06, 0.9, x, 0.5, 20.0, MAT.pallet, { cast: false });
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          B(0.06, 1.6, 0.06, x + sx * 1.5, 0.8, 20.0 + sz * 0.4, MAT.steelDark, { cast: false });
        }
        for (let b = 0; b < 5; b++) B(0.5, 0.24, 0.55, x - 1.2 + b * 0.6, 1.65, 20.0, binMat(b), { cast: false });
        B(3.4, 0.03, 1.1, x, 0.014, 20.0, MAT.steelDark, { cast: false });
      }
      // south-edge racks for line B
      for (let k = 0; k < 9; k++) {
        const x = 22.5 + k * 4.2;
        B(2.6, 0.06, 0.58, x, 1.4, 32.7, MAT.pallet, { cast: false });
        B(2.6, 0.06, 0.58, x, 0.9, 32.7, MAT.pallet, { cast: false });
        for (const sx of [-1, 1]) {
          B(0.06, 1.45, 0.06, x + sx * 1.2, 0.72, 32.41, MAT.steelDark, { cast: false });
          B(0.06, 1.45, 0.06, x + sx * 1.2, 0.72, 32.99, MAT.steelDark, { cast: false });
        }
        for (let b = 0; b < 4; b++) B(0.44, 0.24, 0.5, x - 0.75 + b * 0.5, 1.55, 32.7, binMat(b + 1), { cast: false });
      }
      // EV sedan product banner on the island spine (visible from the Z06 view)
      for (const sx of [-1.1, 1.1]) {
        B(0.12, 2.9, 0.12, 40.0 + sx, 1.45, 20.62, MAT.steel);
        B(0.32, 0.06, 0.32, 40.0 + sx, 0.03, 20.62, MAT.steelDark, { cast: false });
      }
      B(2.5, 0.14, 0.14, 40.0, 2.95, 20.62, MAT.steel);
      atlasPlane(2.35, 1.02, 40.0, 2.38, 20.70, 31, 0, 0);
      B(2.2, 0.05, 0.05, 40.0, 1.84, 20.70, MAT.ledAmber, { cast: false });
      // WIP bins near line starts (EV sedan kits + HV module crates)
      for (const p of [[19.6, 6.9], [19.6, 33.1], [60.8, 6.9]]) {
        B(0.8, 0.7, 0.7, p[0], 0.35, p[1], MAT.machineGrey);
        B(0.84, 0.08, 0.74, p[0], 0.74, p[1], MAT.yellow, { cast: false });
      }
      // orange pack-module stillages beside the island spine
      for (const [px, pz] of [[27.8, 20.0], [36.2, 20.0], [48.6, 20.0], [55.4, 20.0]]) {
        B(0.9, 0.62, 0.72, px, 1.93, pz, MAT.orangeDeep);
        B(0.82, 0.08, 0.64, px, 2.28, pz, MAT.machineDark, { cast: false });
        B(0.78, 0.05, 0.60, px, 2.35, pz, MAT.galv, { cast: false });
      }
    }

    function buildHeader(line) {
      const z = line.z, x = 18.4;
      for (const s of [-1, 1]) B(0.16, 4.5, 0.16, x, 2.25, z + s * 2.4, MAT.steel);
      B(0.2, 0.2, 5.0, x, 4.55, z, MAT.steel);
      B(0.05, 0.34, 4.7, x, 4.32, z, MAT.steelDark, { cast: false });
      atlasPlane(3.4, 1.3, x + 0.05, 3.85, z, line.flip ? 14 : 13, 0, 0);
      B(2.9, 0.05, 0.05, x, 3.28, z + 0.06, MAT.ledAmber, { cast: false });
    }

    /* ---------------- assemble the static scene ---------------- */
    const lines = [
      { z: 12, flip: false, cars: [] },
      { z: 28, flip: true, cars: [] },
    ];
    for (const line of lines) {
      buildConveyor(line.z);
      for (let i = 0; i < NST; i++) buildStation(line, i);
      buildHeader(line);
    }
    buildOverhead();
    buildEolLine(12);
    buildEolLine(28);
    buildDispatch();
    buildFloorDetails();

    /* =================================================================
       operators + beacon masts + staging
       EV sedan line crew: 12 per line (body drop -> transfer), island
       material handlers and Z07 EOL / charge-check / staging crew.
       ================================================================= */
    const ops = [
      // line A (z=12; equipment north z=8.6 / south z=15.4)
      [20.8, 10.15, 0.6], [24.3, 10.20, -0.3], [27.5, 13.65, 0.5], [31.0, 10.15, 0.2],
      [35.3, 13.70, 1.5], [38.3, 10.15, -0.2], [42.4, 13.72, 0.7], [45.3, 13.75, -0.8],
      [48.7, 10.20, 0.5], [51.9, 13.75, 1.0], [55.5, 10.20, 0.0], [59.3, 13.65, 0.6],
      // line B (z=28; equipment south z=31.4 / north z=24.6)
      [21.2, 29.85, 0.4], [24.7, 29.90, -0.5], [27.9, 26.10, 1.0], [31.4, 29.85, 0.5],
      [35.7, 26.10, -1.0], [38.7, 29.95, 0.3], [42.7, 26.05, 0.8], [45.8, 26.10, 0.0],
      [49.1, 29.95, -0.4], [53.2, 26.05, 1.0], [56.1, 29.90, 0.2], [59.6, 26.05, -0.6],
      // island material handlers
      [39.0, 19.5, 0.9], [44.8, 20.9, 2.4],
      // Z07 EOL + charge-check + staging crew
      [63.6, 9.4, 0.6], [63.9, 25.7, -0.4], [66.6, 8.6, 2.4], [67.6, 17.6, 2.0],
      [73.1, 17.6, -1.6], [61.4, 20.9, 2.4],
    ];
    for (let i = 0; i < ops.length; i++) {
      const p = ops[i];
      const mm = new T.Mesh(ASSET.ops[i % 3], matOps);
      mm.position.set(p[0], 0, p[1]);
      mm.rotation.y = p[2];
      mm.castShadow = true; mm.receiveShadow = true;
      stat.add(mm);
    }

    const beaconPos = [
      { x: 36.2, z: 14.1, y: 4.30 },     // AS-01 (Z06)
      { x: 36.2, z: 25.9, y: 4.30 },     // AS-02 (Z06)
      { x: 42.0, z: OC_Z_FWD, y: 7.35 }, // OC-01 (Z06)
      { x: 66.4, z: 12, y: 4.55 },       // EOL-01 (Z07)
    ];
    for (let i = 0; i < 2; i++) {
      const p = beaconPos[i];
      BB(0.10, p.y - 0.15, 0.10, p.x, 0, p.z, MAT.steelDark);
      B(0.2, 0.08, 0.2, p.x, p.y - 0.18, p.z, MAT.machineDark, { cast: false });
    }
    B(0.10, 0.5, 0.10, beaconPos[2].x, beaconPos[2].y - 0.3, beaconPos[2].z, MAT.steelDark, { cast: false });
    B(0.2, 0.08, 0.2, beaconPos[2].x, beaconPos[2].y - 0.18, beaconPos[2].z, MAT.machineDark, { cast: false });
    B(0.10, 0.5, 0.10, beaconPos[3].x, beaconPos[3].y - 0.3, beaconPos[3].z, MAT.steelDark, { cast: false });
    B(0.2, 0.08, 0.2, beaconPos[3].x, beaconPos[3].y - 0.18, beaconPos[3].z, MAT.machineDark, { cast: false });

    // island-edge racks (both lines) + pack-module / HV prep kiosks
    for (let k = 0; k < 4; k++) {
      eqRacks(26.2 + k * 9.4, 17.0, 1);
      eqRacks(30.6 + k * 9.4, 22.8, -1);
    }
    SIGN_OUT = 1; SIGN_YAW = 0;   // island kiosks face the main south / Z06 view
    eqHVPrep(33.6, 8.6, -1);
    eqHVPrep(50.2, 8.6, -1);

    // staging: 6 parked complete EV sedans + 1 loading-bay car with open doors.
    // The open car sits clear of the EOL lanes and the CHG-01 south strip.
    const staging = [
      { x: 65.2, z: 6.8, ry: 0.10, color: 1, open: false },
      { x: 70.1, z: 6.7, ry: 0.05, color: 0, open: false },
      { x: 66.0, z: 18.7, ry: 0.0, color: 3, open: false },
      { x: 71.1, z: 18.7, ry: 0.0, color: 2, open: false },
      { x: 66.0, z: 22.5, ry: PI, color: 4, open: false },
      { x: 71.1, z: 22.5, ry: PI, color: 0, open: false },
      { x: 75.15, z: 16.2, ry: 1.30, color: 0, open: true },
    ];

    // light strip local transforms (shared) — only moving cars carry lights
    // 2 swept headlight blades + through tail bar + 2 wrap-around corners + 2 C-hooks
    const LIGHT_LOCAL = [];
    (function buildLightLocals() {
      function addLight(p, dir, len, w, h) {
        const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), new T.Vector3(dir[0], dir[1], dir[2]).normalize());
        _o.position.set(p[0], p[1], p[2]);
        _o.quaternion.copy(q);
        _o.scale.set(len, w, h);
        _o.updateMatrix();
        LIGHT_LOCAL.push(_o.matrix.clone());
      }
      addLight([2.16, 0.805, 0.672], [-0.78, 0.45, 0.30], 0.30, 0.028, 0.034);
      addLight([2.16, 0.805, -0.672], [-0.78, 0.45, -0.30], 0.30, 0.028, 0.034);
      addLight([-2.396, 0.912, 0.0], [0, 0, 1], 0.62, 0.030, 0.040);
      addLight([-2.300, 0.928, 0.695], [0.62, 0.03, 1], 0.22, 0.030, 0.040);
      addLight([-2.300, 0.928, -0.695], [0.62, 0.03, -1], 0.22, 0.030, 0.040);
      addLight([-2.065, 0.855, 0.825], [0.16, -1, 0], 0.15, 0.030, 0.040);
      addLight([-2.065, 0.855, -0.825], [0.16, -1, 0], 0.15, 0.030, 0.040);
    })();
    const LIGHT_N = 7;
    const LIGHT_COUNT = CPL * 2 * LIGHT_N;
    const lightGeo = new T.BoxGeometry(1, 1, 1);
    const lightMat = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const lightMesh = new T.InstancedMesh(lightGeo, lightMat, LIGHT_COUNT);
    lightMesh.frustumCulled = false;
    lightMesh.castShadow = false; lightMesh.receiveShadow = false;
    group.add(lightMesh);
    const headC = new T.Color(1.80, 1.76, 1.66);
    const tailC = new T.Color(2.0, 0.13, 0.07);
    for (let i = 0; i < LIGHT_COUNT; i++) lightMesh.setColorAt(i, i % LIGHT_N < 2 ? headC : tailC);
    lightMesh.instanceColor.needsUpdate = true;
    _m.makeScale(0.00001, 0.00001, 0.00001);
    for (let i = 0; i < LIGHT_COUNT; i++) lightMesh.setMatrixAt(i, _m);

    // static (parked) cars
    for (let idx = 0; idx < staging.length; idx++) {
      const s = staging[idx];
      const geo = s.open ? ASSET.carOpen : ASSET.car;
      const m1 = new T.Mesh(geo.paint, MAT.paintBody[s.color]);
      m1.position.set(s.x, 0, s.z);
      m1.rotation.y = s.ry;
      m1.castShadow = true; m1.receiveShadow = true;
      stat.add(m1);
      const m2 = new T.Mesh(geo.dark, carDarkMat);
      m2.position.set(s.x, 0, s.z);
      m2.rotation.y = s.ry;
      m2.castShadow = false; m2.receiveShadow = true;
      stat.add(m2);
      // parking bay markings (rotated with the car so the open-door car sits in its own bay)
      for (const bs of [-1, 1]) {
        B(5.2, 0.02, 0.08, s.x + bs * 1.36 * Math.sin(s.ry), 0.015, s.z + bs * 1.36 * Math.cos(s.ry), MAT.yellow, { cast: false, rotY: s.ry });
      }
      B(0.08, 0.02, 2.72, s.x + 2.62 * Math.cos(s.ry), 0.015, s.z - 2.62 * Math.sin(s.ry), MAT.yellow, { cast: false, rotY: s.ry });
    }

    /* ---------------- shadow casters: keep only major static masses ------- */
    const castMats = [MAT.steel, MAT.machineWhite, MAT.machineGrey, MAT.machineDark, MAT.orange];
    for (let ci = 0; ci < MAT.paintBody.length; ci++) castMats.push(MAT.paintBody[ci]);
    stat.traverse(function (o) {
      if (o.isMesh) o.castShadow = castMats.indexOf(o.material) >= 0;
    });

    /* ---------------- merge all static geometry ---------------- */
    mergeStatic(stat);

    /* =================================================================
       KIT2 · close-distance hero detail (v3 · EV sedan 2.0)
       Everything below is additive: EV sedan station equipment (pack /
       drive lifts, closures, glass-roof suction, cabin, align targets),
       EOL and the overhead conveyor get high-detail attachments that are
       merged per material and visibility-switched by camera distance.
       ================================================================= */
    const matHero = new T.MeshStandardMaterial({
      vertexColors: true, color: 0xffffff, roughness: 0.56, metalness: 0.28, envMapIntensity: 0.7,
    });
    function hMesh(parent, geo, hex, o) {
      const m = new T.Mesh(colorize(geo, hex), matHero);
      m.castShadow = !!(o && o.cast);
      m.receiveShadow = true;
      parent.add(m);
      return m;
    }
    function hBox(parent, w, h, d, x, y, z, hex, o) {
      const g = new T.BoxGeometry(w, h, d);
      xf(g, x, y, z, o && o.rx, o && o.ry, o && o.rz);
      return hMesh(parent, g, hex, o);
    }
    function hCyl(parent, r, h, seg, x, y, z, rx, ry, rz, hex, o) {
      const g = new T.CylinderGeometry(r, r, h, seg || 8);
      xf(g, x, y, z, rx, ry, rz);
      return hMesh(parent, g, hex, o);
    }
    function hHose(parent, pts, r, hex) {
      const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2])));
      const g = new T.TubeGeometry(curve, Math.max(8, pts.length * 4), r, 5, false);
      return hMesh(parent, g, hex);
    }
    function hScreen(parent, x, y, z, w, h, yaw, amber) {
      const nx = Math.sin(yaw || 0), nz = Math.cos(yaw || 0);
      hBox(parent, w + 0.09, h + 0.09, 0.045, x - nx * 0.03, y, z - nz * 0.03, 0x20262a);
      const m = new T.Mesh(new T.PlaneGeometry(w, h), amber ? MAT.screenAmber : MAT.screen);
      m.position.set(x, y, z);
      m.rotation.y = yaw || 0;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    }
    function hGlass(parent, w, h, x, y, z, rx, ry, rz) {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), MAT.glassClear);
      m.position.set(x, y, z);
      m.rotation.set(rx || 0, ry || 0, rz || 0);
      m.castShadow = false; m.receiveShadow = false;
      parent.add(m);
      return m;
    }
    function hWorker(parent, x, z, yaw, pose) {
      const m = new T.Mesh(ASSET.ops[pose % 3], matOps);
      m.position.set(x, 0, z);
      m.rotation.y = yaw || 0;
      m.castShadow = true; m.receiveShadow = true;
      parent.add(m);
      return m;
    }
    function hToolCart(parent, x, z, yaw, opt) {
      const o = opt || {};
      const c = new T.Group();
      c.name = "asmHeroCart";
      c.position.set(x, 0, z);
      c.rotation.y = yaw || 0;
      parent.add(c);
      const body = o.body || 0xb2ada1;
      const tool = o.tool || 0x3b4249;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        hCyl(c, 0.06, 0.045, 8, sx * 0.38, 0.07, sz * 0.22, PI / 2, 0, 0, 0x111416);
        hBox(c, 0.045, 0.73, 0.045, sx * 0.42, 0.45, sz * 0.26, 0x8f969c);
      }
      hBox(c, 0.92, 0.04, 0.58, 0, 0.83, 0, 0x9aa0a6, { cast: true });
      hBox(c, 0.82, 0.035, 0.52, 0, 0.44, 0, 0x7d858b);
      hBox(c, 0.78, 0.34, 0.45, 0, 0.62, 0, body, { cast: true });
      hBox(c, 0.68, 0.06, 0.05, 0, 1.08, -0.26, 0x5c646b);
      hBox(c, 0.055, 0.34, 0.055, 0, 1.02, -0.26, 0x747c83);
      hBox(c, 0.38, 0.045, 0.05, 0, 1.19, -0.26, 0x666e75);
      hBox(c, 0.34, 0.15, 0.27, -0.14, 0.94, 0.04, 0xb99b6c);
      hBox(c, 0.25, 0.18, 0.25, 0.21, 0.95, -0.06, tool);
      hBox(c, 0.20, 0.07, 0.22, 0.21, 1.075, -0.06, 0xd95c1e);
      return c;
    }

    const closeA = KIT2.closeGroup(group, "assembly-close-AS-01", {
      maxDist: 130, tags: ["Z06", "AS-01", "v3", "ev-sedan", "hero", "close"],
    });
    const closeB = KIT2.closeGroup(group, "assembly-close-AS-02", {
      maxDist: 130, tags: ["Z06", "AS-02", "v3", "ev-sedan", "hero", "close"],
    });
    const closeOC = KIT2.closeGroup(group, "assembly-close-OC-01", {
      maxDist: 120, tags: ["Z06", "OC-01", "v3", "ev-sedan", "hero", "close"],
    });
    const closeEOL = KIT2.closeGroup(group, "assembly-close-EOL-01", {
      maxDist: 110, tags: ["Z07", "EOL-01", "v3", "ev-sedan", "hero", "close"],
    });

    function stationHero(g, def, line) {
      const side = line.flip ? -def.side : def.side;
      const ze = side * 3.4;                 // equipment centre, local to the line
      const face = side < 0 ? 0 : PI;        // face the car lane
      switch (def.t) {
        case "bodyDrop": {
          for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
              hCyl(g, 0.055, 0.18, 8, sx * 0.58, 2.66, sz * 0.47, 0, 0, 0, 0x8f969c);
              hBox(g, 0.20, 0.09, 0.18, sx * 0.58, 2.56, sz * 0.47, 0xd95c1e);
              hBox(g, 0.10, 0.11, 0.10, sx * 0.74, 2.78, sz * 0.64, 0x465058);
              hHose(g, [[sx * 0.72, 3.18, sz * 0.64], [sx * 0.68, 2.92, sz * 0.58], [sx * 0.59, 2.72, sz * 0.47]], 0.018, 0x181b1e);
            }
          }
          hBox(g, 0.08, 0.08, 1.12, 0, 2.66, 0, 0x8f969c);
          hBox(g, 0.055, 0.95, 0.055, -1.32, 1.25, side * 2.85, 0x727b82);
          hBox(g, 0.24, 0.17, 0.06, -1.32, 1.80, side * 2.85, 0x252b30);
          hScreen(g, -1.32, 1.80, side * 2.85 - side * 0.03, 0.19, 0.12, face, true);
          hCyl(g, 0.07, 0.10, 8, -1.32, 1.30, side * 2.85, 0, 0, 0, 0xe2a92b);
          for (const sx of [-1, 1]) hBox(g, 0.14, 0.025, 0.32, sx * 0.9, 0.014, side * 2.15, 0xe2a92b);
          break;
        }
        case "torque": {
          const accent = 0xd95c1e;
          hBox(g, 0.08, 3.05, 0.08, -0.86, 1.52, ze - side * 0.15, 0x7a838a);
          hBox(g, 0.24, 0.06, 0.22, -0.86, 0.03, ze - side * 0.15, 0x4b545b, { cast: true });
          hBox(g, 0.10, 0.08, 1.05, -0.86, 3.09, ze - side * 0.55, 0x8b9298);
          hCyl(g, 0.075, 0.24, 10, -0.86, 2.96, ze - side * 0.68, 0, 0, PI / 2, 0x505960);
          hBox(g, 0.075, 0.85, 0.075, -0.86, 2.53, side * 2.50, 0x8f969c);
          hCyl(g, 0.08, 0.22, 10, -0.86, 2.06, side * 2.50, 0, 0, PI / 2, accent);
          hBox(g, 0.16, 0.14, 0.18, -0.86, 1.90, side * 2.50, accent);
          hCyl(g, 0.045, 0.34, 8, -0.86, 1.66, side * 2.50, 0, 0, 0, 0x9aa0a6);
          hHose(g, [[-0.86, 3.02, ze], [-0.86, 2.80, side * 2.65], [-0.86, 2.18, side * 2.56]], 0.018, 0x15181a);
          hBox(g, 0.52, 0.045, 0.36, 0.92, 0.82, side * 2.66, 0x7f878d);
          for (const sx of [-1, 1]) hBox(g, 0.045, 0.78, 0.045, 0.92 + sx * 0.2, 0.40, side * 2.66, 0x747c82);
          for (let k = 0; k < 4; k++) hCyl(g, 0.028, 0.08, 8, 0.72 + k * 0.135, 0.89, side * 2.66, 0, 0, 0, 0xa3a8ac);
          hBox(g, 0.48, 0.30, 0.28, 1.0, 0.15, ze + side * 0.2, 0xb4a17d);
          hBox(g, 0.28, 0.20, 0.06, 0.35, 1.72, ze - side * 0.35, 0x242a2f);
          hScreen(g, 0.35, 1.72, ze - side * 0.35 - side * 0.03, 0.22, 0.14, face, false);
          hHose(g, [[0.22, 2.96, ze], [0.20, 2.55, ze - side * 0.45], [0.35, 2.25, ze - side * 0.8]], 0.018, 0x171a1d);
          hHose(g, [[1.04, 3.0, ze], [1.05, 2.7, ze - side * 0.3], [1.0, 2.4, ze - side * 0.8]], 0.018, 0xd95c1e);
          break;
        }
        case "drive": {
          // rear drive unit detail: ribbed motor, inverter, reducer, HV cable, next unit on cart
          const dz0 = ze;
          hBox(g, 0.10, 2.1, 0.10, -0.92, 1.05, dz0, 0x7a838a);
          hBox(g, 0.10, 2.1, 0.10, 0.92, 1.05, dz0, 0x7a838a);
          hCyl(g, 0.17, 0.50, 14, 0.0, 1.10, dz0 - 0.05, PI / 2, 0, 0, 0xb4b9bd);
          for (let k = 0; k < 4; k++) hCyl(g, 0.185, 0.05, 14, 0.0, 1.10, dz0 - 0.26 + k * 0.14, PI / 2, 0, 0, 0x4a5158);
          hBox(g, 0.42, 0.16, 0.38, 0.0, 1.36, dz0 - 0.02, 0xd6d1c5);
          hBox(g, 0.12, 0.09, 0.14, 0.24, 1.38, dz0 - 0.02, 0xd95c1e);
          hBox(g, 0.34, 0.34, 0.30, -0.05, 1.06, dz0 - 0.46, 0x30363c);
          for (let k = 0; k < 2; k++) hCyl(g, 0.06, 0.42, 10, 0.0, 1.02, dz0 - 0.68 + k * 0.08, PI / 2, 0, 0, 0x8f969c);
          hHose(g, [[0.3, 1.42, dz0], [0.55, 1.60, dz0 - 0.2], [0.72, 1.34, dz0 - 0.5]], 0.028, 0xd95c1e);
          hHose(g, [[-0.3, 1.42, dz0], [-0.58, 1.55, dz0 - 0.15], [-0.66, 1.30, dz0 - 0.4]], 0.024, 0x1a1d20);
          hBox(g, 0.34, 0.22, 0.06, 0.58, 1.55, dz0 - side * 0.42, 0x242a2f);
          hScreen(g, 0.58, 1.55, dz0 - side * 0.42 - side * 0.03, 0.24, 0.15, face, false);
          for (let k = 0; k < 2; k++) hCyl(g, 0.18, 0.11, 12, 0.95, 1.45, dz0 - 0.30 + k * 0.22, 0, 0, PI / 2, 0xd95c1e);
          hBox(g, 0.78, 0.06, 0.86, 1.42, 0.42, dz0, 0xb6c0c4);
          hBox(g, 0.56, 0.28, 0.66, 1.42, 0.60, dz0, 0x30363c);
          hCyl(g, 0.14, 0.40, 12, 1.42, 0.86, dz0, PI / 2, 0, 0, 0x9aa0a6);
          hBox(g, 0.16, 0.16, 0.20, 1.20, 0.86, dz0 + 0.08, 0xd95c1e);
          break;
        }
        case "closures": {
          const cx = 1.12, cz = side * 2.55;
          for (const sx of [-1, 1]) {
            hBox(g, 0.055, 1.16, 0.055, cx + sx * 0.48, 0.58, cz, 0x8f969c);
            hBox(g, 0.055, 0.055, 0.025, cx + sx * 0.48, 1.16, cz, 0x8f969c);
            hCyl(g, 0.065, 0.045, 8, cx + sx * 0.35, 0.065, cz + 0.22, PI / 2, 0, 0, 0x111416);
            // caster pair on the opposite depth
            hCyl(g, 0.065, 0.045, 8, cx + sx * 0.35, 0.065, cz - 0.22, PI / 2, 0, 0, 0x111416);
          }
          hBox(g, 0.92, 0.055, 0.055, cx, 1.16, cz, 0x8f969c);
          hBox(g, 0.80, 0.05, 0.42, cx, 0.16, cz, 0x7d858b);
          addBox(g, 0.82, 0.74, 0.035, cx - 0.05, 0.78, cz - 0.02, MAT.paintBody[0], { cast: true });
          addBox(g, 0.76, 0.68, 0.035, cx + 0.02, 0.78, cz + 0.025, MAT.paintBody[3], { cast: true });
          for (const sy of [1.44, 1.30]) hBox(g, 0.78, 0.035, 0.035, cx, sy, cz, 0x3d444b);
          hBox(g, 0.16, 0.03, 0.03, cx - 0.25, 0.85, cz - side * 0.09, 0x9aa0a6);
          hBox(g, 0.05, 0.55, 0.05, cx - 0.58, 1.42, cz, 0x777f86);
          hBox(g, 0.26, 0.18, 0.05, cx - 0.7, 1.72, cz, 0x242a2f);
          hScreen(g, cx - 0.7, 1.72, cz - side * 0.03, 0.20, 0.12, face, false);
          hBox(g, 0.46, 0.22, 0.30, cx + 0.55, 0.12, ze, 0xb4a17d);
          hBox(g, 0.30, 0.12, 0.22, -0.65, 0.07, side * 2.8, 0x6f777d);
          // hood + trunk lid on the tilt rack, flush handles on the hanging doors
          hBox(g, 1.08, 0.05, 1.26, 1.32, 0.86, side * 0.2, 0xe9e7e1, { rz: 0.16, cast: true });
          hBox(g, 0.50, 0.045, 1.22, 1.32, 0.60, side * 0.2, 0x1d3a5c, { rz: 0.20 });
          for (const sx of [-1, 1]) {
            hBox(g, 0.24, 0.03, 0.10, 1.32 + sx * 0.52, 0.92, side * 0.2, 0x9aa0a6, { rz: 0.16 });
            hBox(g, 0.14, 0.03, 0.035, 0.05, 2.30, cz + sx * 0.15, 0x9aa0a6);
          }
          break;
        }
        case "pack": {
          const zL = side * 2.95;
          for (const sx of [-1, 1]) {
            hBox(g, 0.085, 2.3, 0.085, sx * 0.82, 1.15, ze, 0x70797f);
            hCyl(g, 0.07, 1.2, 10, sx * 0.82, 1.3, ze - side * 0.36, 0, 0, 0, 0xbfc4c7);
          }
          hBox(g, 1.72, 0.10, 1.16, 0, 2.22, ze, 0xd95c1e);
          // cell-to-pack modules + HV busbar visible on the lifted structural pack
          for (let k = 0; k < 4; k++) {
            for (const s2 of [-1, 1]) hBox(g, 0.30, 0.035, 0.42, -0.58 + k * 0.38, 2.29, ze + s2 * 0.28, k % 2 ? 0xb4b9bd : 0x8f959a);
          }
          hBox(g, 1.58, 0.03, 0.10, 0, 2.31, ze, 0xf2a73b);
          hBox(g, 0.16, 0.09, 0.20, 0.78, 2.26, ze - 0.42, 0xd95c1e);
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) hCyl(g, 0.035, 0.10, 8, sx * 0.78, 2.16, ze + sz * 0.50, 0, 0, 0, 0xe2a92b);
          hBox(g, 1.24, 0.16, 0.85, -1.0, 0.30, zL, 0x4b545c);
          hBox(g, 1.08, 0.04, 0.71, -1.0, 0.40, zL, 0xd95c1e);
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
            hCyl(g, 0.07, 0.05, 8, -1.0 + sx * 0.5, 0.07, zL + sz * 0.32, PI / 2, 0, 0, 0x111416);
          }
          hBox(g, 1.10, 0.06, 0.06, -1.0, 0.48, zL - side * 0.42, 0x6f777d);
          hHose(g, [[-0.42, 0.38, zL], [-0.28, 0.9, zL + side * 0.2], [-0.22, 1.7, ze], [-0.1, 2.1, ze]], 0.03, 0xd95c1e);
          hHose(g, [[0.32, 0.38, zL], [0.25, 1.0, zL - side * 0.1], [0.1, 1.8, ze]], 0.025, 0x202428);
          hBox(g, 0.35, 0.22, 0.06, 0.45, 1.65, ze - side * 0.4, 0x242a2f);
          hScreen(g, 0.45, 1.65, ze - side * 0.4 - side * 0.03, 0.27, 0.15, face, true);
          for (const sx of [-1, 1]) hBox(g, 0.10, 0.02, 0.4, sx * 1.05, 0.012, side * 2.2, 0xe2a92b);
          break;
        }
        case "fluids": {
          const boomZ = side * 2.75;
          hBox(g, 0.08, 2.30, 0.08, 0.80, 1.15, boomZ, 0x737c83);
          hBox(g, 0.08, 0.08, 2.0, 0.80, 2.30, boomZ - side * 1.0, 0x8d949a);
          hCyl(g, 0.075, 0.20, 10, 0.80, 2.24, boomZ - side * 1.72, 0, 0, PI / 2, 0xd95c1e);
          hBox(g, 0.15, 0.17, 0.18, 0.80, 2.12, boomZ - side * 1.72, 0x9aa0a6);
          hHose(g, [[0.80, 2.22, boomZ - side * 1.7], [0.82, 1.98, boomZ - side * 1.75], [0.76, 1.93, boomZ - side * 1.66]], 0.022, 0x171a1d);
          hHose(g, [[0.80, 2.30, boomZ - side * 0.1], [0.85, 2.1, boomZ - side * 0.85], [0.80, 2.22, boomZ - side * 1.7]], 0.016, 0x30363d);
          hBox(g, 0.35, 0.22, 0.06, -0.35, 1.55, ze - side * 0.42, 0x242a2f);
          hScreen(g, -0.35, 1.55, ze - side * 0.42 - side * 0.03, 0.26, 0.15, face, true);
          for (let k = 0; k < 2; k++) {
            hCyl(g, 0.255, 0.92, 12, 0.84 + k * 0.48, 0.46, ze + side * 0.58, 0, 0, 0, k ? 0xd2b244 : 0x3a8196);
            addBox(g, 0.40, 0.08, 0.40, 0.84 + k * 0.48, 0.04, ze + side * 0.58, MAT.hazard, { cast: false });
            hCyl(g, 0.045, 0.12, 8, 0.84 + k * 0.48, 1.0, ze + side * 0.58, 0, 0, 0, 0x9aa0a6);
          }
          hBox(g, 1.18, 0.05, 0.68, 1.08, 0.16, ze + side * 0.58, 0x8a9197);
          hBox(g, 0.20, 0.20, 0.18, 0.95, 0.15, ze, 0x4b535a);
          break;
        }
        case "interior": {
          const cx = -1.10, cz = side * 2.55;
          hBox(g, 0.80, 0.05, 0.46, cx, 0.16, cz, 0x7d858b);
          for (const sx of [-1, 1]) {
            hBox(g, 0.05, 1.05, 0.05, cx + sx * 0.40, 0.58, cz, 0x8f969c);
            hCyl(g, 0.06, 0.045, 8, cx + sx * 0.30, 0.065, cz + 0.19, PI / 2, 0, 0, 0x111416);
            hCyl(g, 0.06, 0.045, 8, cx + sx * 0.30, 0.065, cz - 0.19, PI / 2, 0, 0, 0x111416);
          }
          hBox(g, 0.86, 0.05, 0.05, cx, 1.10, cz, 0x8f969c);
          for (let k = 0; k < 3; k++) {
            const yy = 0.35 + k * 0.31;
            hBox(g, 0.80, 0.035, 0.44, cx, yy - 0.075, cz, 0x7d858b);
            hBox(g, 0.57, 0.10, 0.40, cx, yy, cz, 0x272a2e, { cast: false });
            hBox(g, 0.11, 0.26, 0.40, cx - 0.26, yy + 0.16, cz, 0x2d3136, { rz: 0.10 });
            hBox(g, 0.12, 0.09, 0.22, cx - 0.31, yy + 0.33, cz, 0x33373c);
            hBox(g, 0.38, 0.07, 0.29, cx - 0.01, yy + 0.09, cz, 0x5e4d3f);
          }
          hBox(g, 0.26, 0.15, 0.30, cx + 0.15, 0.30, ze, 0xb4a17d);
          hBox(g, 0.32, 0.22, 0.28, 1.10, 1.16, ze + side * 0.25, 0x2a3035, { cast: true });
          hBox(g, 0.07, 0.8, 0.07, 1.10, 0.44, ze + side * 0.25, 0x6f777f);
          hScreen(g, 1.10, 1.12, ze + side * 0.25 - side * 0.18, 0.22, 0.13, face, false);
          hHose(g, [[1.10, 1.35, ze + side * 0.2], [1.02, 1.7, ze], [0.94, 2.2, ze - side * 0.3]], 0.022, 0x1a1d20);
          hBox(g, 0.10, 2.4, 0.10, 1.35, 1.2, ze - side * 0.25, 0x697279);
          // minimalist dash carrier with the 15.4" landscape centre screen + wood strip
          hBox(g, 1.02, 0.10, 0.46, 1.25, 1.16, ze + side * 0.42, 0x22262a);
          hBox(g, 0.74, 0.04, 0.20, 1.25, 1.23, ze + side * 0.42, 0xc7bda8);
          hBox(g, 0.035, 0.32, 0.48, 1.44, 1.42, ze + side * 0.42, 0x101214, { cast: true });
          hScreen(g, 1.42, 1.42, ze + side * 0.42, 0.40, 0.25, face, false);
          hBox(g, 0.72, 0.06, 0.22, 1.25, 1.06, ze + side * 0.42, 0x1b1e21);
          break;
        }
        case "glassRoof": {
          const cx = 1.08, cz = side * 2.55;
          hBox(g, 0.84, 0.05, 0.50, cx, 0.15, cz, 0x7d858b);
          for (const sx of [-1, 1]) {
            hBox(g, 0.055, 1.12, 0.055, cx + sx * 0.43, 0.62, cz, 0x8f969c);
            hCyl(g, 0.06, 0.045, 8, cx + sx * 0.30, 0.065, cz + 0.20, PI / 2, 0, 0, 0x111416);
            hCyl(g, 0.06, 0.045, 8, cx + sx * 0.30, 0.065, cz - 0.20, PI / 2, 0, 0, 0x111416);
          }
          hBox(g, 0.90, 0.05, 0.05, cx, 1.16, cz, 0x8f969c);
          for (let k = 0; k < 3; k++) {
            hGlass(g, 1.06, 0.86, cx, 1.06, cz - side * (0.05 + k * 0.045), side * 0.13, 0, 0);
            hBox(g, 1.10, 0.045, 0.045, cx, 1.51, cz - side * (0.05 + k * 0.045), 0x9aa0a6, { rx: side * 0.13 });
            hBox(g, 1.10, 0.045, 0.045, cx, 0.61, cz - side * (0.05 + k * 0.045), 0x9aa0a6, { rx: side * 0.13 });
          }
          hBox(g, 1.24, 0.045, 0.06, cx, 1.56, cz + side * 0.02, 0xd95c1e);
          // windshield / rear-glass cassettes on the second rack
          for (let k = 0; k < 2; k++) {
            hGlass(g, 1.28, 0.72, -0.35 + k * 0.5, 0.92 + k * 0.08, ze + side * 0.42, 0, 0, -0.28);
            hBox(g, 1.30, 0.045, 0.045, -0.35 + k * 0.5, 1.28 + k * 0.08, ze + side * 0.42, 0x9aa0a6, { rz: -0.28 });
          }
          hBox(g, 0.08, 1.8, 0.08, 0.85, 0.9, ze - side * 0.22, 0x626a71);
          hBox(g, 0.30, 0.16, 0.26, 0.85, 1.92, ze - side * 0.22, 0xd95c1e);
          for (const sx of [-1, 1]) {
            hCyl(g, 0.055, 0.10, 8, 0.85 + sx * 0.17, 1.85, ze - side * 0.22, PI / 2, 0, 0, 0x9aa0a6);
            hCyl(g, 0.055, 0.10, 8, 0.85 + sx * 0.25, 1.82, ze - side * 0.34, PI / 2, 0, 0, 0x9aa0a6);
          }
          hHose(g, [[0.82, 1.93, ze - side * 0.22], [0.65, 2.2, ze - side * 0.45], [0.42, 2.45, ze - side * 0.2]], 0.022, 0x1a1d20);
          hBox(g, 0.30, 0.20, 0.06, -1.10, 1.42, ze - side * 0.35, 0x242a2f);
          hScreen(g, -1.10, 1.42, ze - side * 0.35 - side * 0.03, 0.22, 0.14, face, false);
          break;
        }
        case "wheels": {
          const cx = -1.10, cz = side * 2.75;
          for (let k = 0; k < 3; k++) {
            hCyl(g, 0.34, 0.22, 14, cx, 0.11 + k * 0.23, cz, 0, 0, 0, 0x111416);
          }
          hCyl(g, 0.19, 0.024, 12, cx, 0.685, cz, 0, 0, 0, 0x9aa0a6);
          hCyl(g, 0.07, 0.035, 8, cx, 0.715, cz, 0, 0, 0, 0x5a6065);
          hBox(g, 0.78, 0.03, 0.44, cx, 0.015, cz, 0x7d858b);
          for (const sx of [-1, 1]) hBox(g, 0.045, 0.86, 0.045, cx + sx * 0.38, 0.48, cz, 0x8f969c);
          hBox(g, 0.084, 0.08, 0.35, 0.75, 1.38, ze - side * 0.15, 0x9aa0a6);
          hBox(g, 0.16, 0.18, 0.14, 0.37, 1.28, ze - side * 0.15, 0xd95c1e);
          hBox(g, 0.06, 0.70, 0.06, 0.75, 0.93, side * 2.62, 0x626a71);
          hBox(g, 0.28, 0.18, 0.06, -0.85, 1.25, ze - side * 0.4, 0x242a2f);
          hScreen(g, -0.85, 1.25, ze - side * 0.4 - side * 0.03, 0.21, 0.13, face, true);
          hCyl(g, 0.075, 0.20, 10, 0.75, 1.17, side * 2.62, 0, 0, PI / 2, 0x9aa0a6);
          hHose(g, [[0.75, 1.38, ze - side * 0.15], [0.79, 1.9, ze - side * 0.2], [0.55, 2.35, ze]], 0.018, 0x171a1d);
          break;
        }
        case "trim": {
          const cx = -1.05, cz = side * 2.55;
          for (let k = 0; k < 2; k++) {
            hBox(g, 0.86, 0.05, 0.05, cx, 0.85 + k * 0.38, cz, 0x8f969c);
            for (const sx of [-1, 1]) hBox(g, 0.045, 0.83 + k * 0.35, 0.045, cx + sx * 0.41, (0.83 + k * 0.35) / 2, cz, 0x7d858b);
            for (let b = 0; b < 3; b++) {
              const cols = [0x171a1e, 0xb8aa92, 0x3c444b];
              hBox(g, 0.26, 0.18, 0.34, cx - 0.27 + b * 0.27, 0.73 + k * 0.38, cz, cols[(b + k) % 3], { cast: false });
            }
          }
          hBox(g, 0.42, 0.12, 0.20, 0.60, 1.70, ze - side * 0.38, 0x22272c);
          for (let k = 0; k < 4; k++) hBox(g, 0.06, 0.16, 0.06, 0.42 + k * 0.12, 1.56, ze - side * 0.38, 0xb8bcc0);
          hBox(g, 0.30, 0.20, 0.06, 1.10, 1.42, ze - side * 0.38, 0x242a2f);
          hScreen(g, 1.10, 1.42, ze - side * 0.38 - side * 0.03, 0.22, 0.14, face, true);
          hBox(g, 0.045, 0.94, 0.045, 1.38, 0.47, ze - side * 0.22, 0x8f969c);
          hBox(g, 0.68, 0.055, 0.05, 1.05, 1.47, ze - side * 0.30, 0xd95c1e);
          hBox(g, 0.48, 0.15, 0.28, 1.22, 0.12, side * 2.45, 0xb4a17d);
          break;
        }
        case "inspect": {
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
            hBox(g, 0.16, 0.20, 0.22, sx * 0.42, 2.71, sz * 0.70, 0x20262b);
            hCyl(g, 0.055, 0.10, 10, sx * 0.42, 2.58, sz * 0.70, PI / 2, 0, 0, 0x3d6d82);
            hCyl(g, 0.022, 0.035, 8, sx * 0.42, 2.50, sz * 0.70, 0, 0, 0, 0x72b5c9);
            hBox(g, 0.05, 0.20, 0.05, sx * 0.42, 2.81, sz * 0.70, 0x4b545b);
          }
          for (const sz of [-1, 1]) hBox(g, 1.38, 0.06, 0.08, 0, 2.93, sz * 0.70, 0x555e65);
          hBox(g, 0.30, 0.62, 0.30, -1.30, 0.31, side * 2.62, 0x4d555d);
          hBox(g, 0.34, 0.20, 0.34, -1.30, 0.72, side * 2.62, 0x242a2f);
          hBox(g, 0.06, 0.27, 0.06, -1.30, 0.94, side * 2.62, 0x626a71);
          hScreen(g, -1.30, 1.20, side * 2.62 - side * 0.03, 0.27, 0.17, face, false);
          hBox(g, 0.055, 0.95, 0.055, -0.82, 0.48, side * 2.62, 0x727a81);
          hBox(g, 0.22, 0.13, 0.05, 0.75, 1.32, ze - side * 0.42, 0x20262b);
          hBox(g, 0.35, 0.05, 0.30, 0.75, 0.28, ze - side * 0.55, 0x8c949a);
          hCyl(g, 0.06, 0.12, 8, 0.75, 0.36, ze - side * 0.55, 0, 0, 0, 0xe2a92b);
          hBox(g, 0.42, 0.05, 0.30, 0.75, 0.80, ze - side * 0.55, 0x6f777f);
          hBox(g, 0.44, 0.02, 0.74, 0.75, 0.018, 0, 0x9aa0a6);
          break;
        }
        case "transfer": {
          // side roller handoff from the transfer arm toward the line
          for (let k = 0; k < 3; k++) {
            hCyl(g, 0.055, 0.84, 8, 1.0, 0.76, side * (2.34 + k * 0.17), 0, 0, PI / 2, 0x9aa0a6);
          }
          for (const sx of [-1, 1]) {
            hBox(g, 0.045, 0.66, 0.045, 1.0 + sx * 0.44, 0.41, side * 2.5, 0x747c83);
            hBox(g, 0.045, 0.05, 0.54, 1.0 + sx * 0.44, 0.74, side * 2.5, 0x8f969c);
          }
          for (const sz of [-1, 1]) hBox(g, 0.95, 0.05, 0.045, 1.0, 0.74, side * 2.5 + sz * 0.25, 0x8f969c);
          hBox(g, 0.26, 0.18, 0.22, 1.35, 0.30, side * 2.85, 0x4d555d);
          hBox(g, 0.18, 0.16, 0.04, 1.35, 0.58, side * 2.85, 0xd95c1e);
          hBox(g, 0.55, 0.08, 0.12, 1.0, 0.97, side * 1.55, 0x9aa0a6);
          hBox(g, 0.06, 0.06, 0.95, 1.0, 1.02, side * 2.02, 0x555e64);
          for (const k of [-1, 1]) hCyl(g, 0.05, 0.16, 8, 1.0 + k * 0.16, 0.83, side * 1.55, 0, 0, PI / 2, 0xe2a92b);
          hBox(g, 0.32, 0.22, 0.06, -0.95, 1.45, ze - side * 0.35, 0x22272c);
          hScreen(g, -0.95, 1.45, ze - side * 0.35 - side * 0.03, 0.23, 0.14, face, false);
          hHose(g, [[1.1, 0.98, ze], [1.14, 1.34, ze - side * 0.2], [0.98, 1.7, ze]], 0.02, 0x171a1d);
          hBox(g, 0.24, 0.13, 0.16, 1.25, 1.04, ze - side * 0.2, 0x3c8ca0);
          break;
        }
      }
    }

    const heroStations = [[], []];
    for (let li = 0; li < 2; li++) {
      const line = lines[li];
      const cg = li === 0 ? closeA : closeB;
      for (let i = 0; i < NST; i++) {
        const sg = new T.Group();
        sg.name = "assembly-close-" + (li === 0 ? "A" : "B") + "-station-" + (i < 9 ? "0" : "") + (i + 1);
        sg.position.set(ST_X[i], 0, line.z);
        cg.add(sg);
        heroStations[li][i] = sg;
        stationHero(sg, DEFS[i], line);
      }
    }

    // extra close-range workers and two tool carts (hero scale, not in overview)
    // entries: [line, station, localX, localZ, yaw, pose]; localZ signs follow
    // the 2.0 station sides (pack/glass/align/torque on the north side of A).
    const heroWorkers = [
      [0, 0, 0.95, -2.15, 0, 0],
      [0, 1, 0.90, -2.15, 0, 1],
      [0, 2, -0.90, 2.15, PI, 2],
      [0, 4, 0.90, 2.12, PI, 1],
      [0, 5, 0.90, -2.15, 0, 2],
      [0, 7, -0.90, 2.15, PI, 0],
      [0, 9, 0.90, 2.12, PI, 2],
      [0, 11, -0.90, 2.15, PI, 1],
      [1, 0, -0.90, 2.15, PI, 2],
      [1, 2, 0.90, -2.15, 0, 0],
      [1, 3, 0.90, 2.15, PI, 0],
      [1, 6, -0.90, -2.15, 0, 1],
      [1, 8, -0.90, 2.15, PI, 1],
      [1, 10, 0.90, 2.15, PI, 0],
      [1, 12, -0.90, 2.15, PI, 2],
    ];
    for (const w of heroWorkers) {
      hWorker(heroStations[w[0]][w[1]], w[2], w[3], w[4], w[5]);
    }
    hToolCart(heroStations[0][1], 1.12, -2.35, 0.45, { body: 0xb2ada1, tool: 0xd95c1e });
    hToolCart(heroStations[1][10], 1.12, -2.35, 0.45, { body: 0x9fa5a5, tool: 0x3b4249 });

    function buildOverheadHero(cg) {
      const x0 = 21.5, x1 = 60.8;
      // duplicated chain guards, bearing hangers, oilers and festoon drops
      for (const x of [22.4, 27.5, 33.4, 39.2, 45.6, 51.4, 57.2, 60.2]) {
        for (const zc of [OC_Z_FWD, OC_Z_RET]) {
          hBox(cg, 0.42, 0.16, 0.11, x, OC_Y + 0.28, zc, 0x4d565e);
          hBox(cg, 0.14, 0.08, 0.08, x, OC_Y + 0.20, zc, 0xe2a92b);
          hCyl(cg, 0.065, 0.12, 10, x + 0.22, OC_Y + 0.20, zc, 0, 0, PI / 2, 0x9aa0a6);
          hHose(cg, [[x, OC_Y + 0.18, zc], [x + 0.28, OC_Y - 0.14, zc + 0.04], [x + 0.20, OC_Y - 0.46, zc]], 0.018, 0x1b1f22);
        }
      }
      hBox(cg, 0.06, 0.24, 0.06, 59.7, OC_Y - 0.22, OC_Z_FWD, 0x8f969c);
      hBox(cg, 0.42, 0.42, 0.36, 60.2, OC_Y - 0.42, OC_Z_FWD, 0xd95c1e);
      hCyl(cg, 0.18, 0.22, 12, 60.2, OC_Y - 0.22, OC_Z_FWD, 0, 0, PI / 2, 0x4c555d);
      hBox(cg, 0.46, 0.16, 0.34, 22.2, OC_Y - 0.28, OC_Z_RET, 0x424a51);
      hBox(cg, 0.15, 0.46, 0.15, 22.2, OC_Y - 0.6, OC_Z_RET, 0xe2a92b);
      hHose(cg, [[22.2, OC_Y - 0.7, OC_Z_RET], [22.2, OC_Y - 1.05, OC_Z_RET - 0.25], [22.1, OC_Y - 1.2, OC_Z_RET - 0.4]], 0.02, 0x171a1d);
      for (let k = 0; k < 4; k++) {
        const x = 24.5 + k * 9.2;
        hBox(cg, 0.28, 0.28, 0.22, x, OC_Y - 0.42, OC_Z_FWD + 0.2, 0x252b30);
        hScreen(cg, x, OC_Y - 0.42, OC_Z_FWD + 0.32, 0.16, 0.10, 0, k % 2 === 0);
      }
      hBox(cg, x1 - x0, 0.035, 0.06, (x0 + x1) / 2, OC_Y - 0.17, OC_Z_FWD - 0.19, 0x2f363c);
      hBox(cg, x1 - x0, 0.035, 0.06, (x0 + x1) / 2, OC_Y - 0.17, OC_Z_RET + 0.19, 0x2f363c);
    }

    function buildEolHero() {
      for (const z of [12, 28]) {
        for (const x of [64.3, 66.7, 69.1]) {
          hBox(closeEOL, 0.26, 0.20, 0.28, x, 3.44, z, 0x20262b);
          hCyl(closeEOL, 0.065, 0.12, 10, x, 3.26, z, PI / 2, 0, 0, 0x3d6d82);
          hCyl(closeEOL, 0.024, 0.04, 8, x, 3.17, z, 0, 0, 0, 0x72b5c9);
          hBox(closeEOL, 0.05, 0.32, 0.05, x, 3.67, z, 0x4c555d);
        }
        for (const s of [-1, 1]) {
          for (const x of [65.1, 67.4, 69.7]) {
            hBox(closeEOL, 1.5, 0.04, 0.15, x, 0.38, z + s * 1.85, 0x262c31);
            hBox(closeEOL, 0.42, 0.08, 0.19, x, 0.44, z + s * 1.85, 0xdedbd2);
            for (let k = 0; k < 3; k++) hBox(closeEOL, 0.10, 0.09, 0.20, x - 0.48 + k * 0.48, 0.44, z + s * 1.85, 0x3d444b);
          }
          for (const x of [64.8, 68.8]) {
            hBox(closeEOL, 0.07, 0.92, 0.07, x, 0.46, z + s * 3.25, 0x737b82);
            hBox(closeEOL, 0.30, 0.20, 0.38, x, 1.03, z + s * 3.25, 0x242a2f);
            hScreen(closeEOL, x, 1.03, z + s * 3.25 + (s < 0 ? -0.21 : 0.21), 0.23, 0.13, s < 0 ? PI : 0, true);
          }
        }
        hBox(closeEOL, 5.1, 0.06, 0.10, 66.0, 0.015, z - 2.75, 0xe2a92b);
        hBox(closeEOL, 5.1, 0.06, 0.10, 66.0, 0.015, z + 2.75, 0xe2a92b);
        for (const x of [64.1, 66.7, 69.3]) {
          hBox(closeEOL, 0.80, 0.14, 0.28, x, 2.57, z + 2.35, 0x2b3136);
          hBox(closeEOL, 0.64, 0.04, 0.20, x, 2.67, z + 2.35, 0x8f969c);
          hCyl(closeEOL, 0.16, 0.26, 12, x - 0.22, 2.85, z + 2.35, 0, 0, PI / 2, 0x9aa0a6);
        }
      }
      // Z07 charge-check posts at the finished-car staging bays (DC fast charge
      // test CHG-01 is a separate EV-module bay in the south strip z>=32.4)
      for (const p of [[63.4, 4.9], [72.7, 4.9], [74.0, 23.5]]) {
        hBox(closeEOL, 0.38, 1.38, 0.30, p[0], 0.69, p[1], 0x30373d, { cast: true });
        hBox(closeEOL, 0.42, 0.10, 0.34, p[0], 1.40, p[1], 0x252b30);
        hScreen(closeEOL, p[0], 1.12, p[1] - 0.16, 0.25, 0.16, 0, true);
        hCyl(closeEOL, 0.11, 0.14, 12, p[0] + 0.18, 0.86, p[1] - 0.17, 0, 0, PI / 2, 0x111416);
        hHose(closeEOL, [[p[0] + 0.25, 0.86, p[1] - 0.18], [p[0] + 0.45, 0.52, p[1] - 0.25], [p[0] + 0.62, 0.72, p[1] - 0.32]], 0.02, 0x16191c);
        hBox(closeEOL, 0.75, 0.03, 0.45, p[0], 0.015, p[1] - 0.06, 0x2f363c);
        hBox(closeEOL, 0.60, 0.018, 0.08, p[0], 0.03, p[1] + 0.13, 0xe2a92b);
        // green charge-ready ring + state-of-charge bar
        const ring = new T.TorusGeometry(0.105, 0.014, 5, 16);
        xf(ring, p[0] + 0.18, 0.86, p[1] - 0.17);
        hMesh(closeEOL, ring, 0x8fe6b8);
        for (let k = 0; k < 3; k++) hBox(closeEOL, 0.06, 0.05, 0.02, p[0] - 0.12 + k * 0.08, 1.34, p[1] - 0.17, k < 2 ? 0x8fe6b8 : 0xe2a92b);
      }
      // charging lead to the left-rear charge port of the staged car at (65.2, 6.8)
      // (EV sedan charge port sits on the left rear quarter; car ry=0.10)
      hHose(closeEOL, [[63.80, 0.86, 5.13], [63.72, 0.56, 5.52], [63.48, 0.58, 5.92], [63.30, 0.84, 6.10]], 0.024, 0x181b1e);
      hBox(closeEOL, 0.12, 0.10, 0.07, 63.30, 0.86, 6.11, 0x8fe6b8);
      hBox(closeEOL, 0.13, 0.11, 0.022, 63.30, 0.86, 6.145, 0x101214);
      for (const c of [[65.2, 6.8, 0.10], [70.1, 6.7, 0.05], [66.0, 18.7, 0], [71.1, 18.7, 0], [66.0, 22.5, PI], [71.1, 22.5, PI]]) {
        // wheel chocks at the EV sedan axles (+1.49 front / -1.385 rear, z +/-0.775)
        for (const ax of [1.49, -1.385]) {
          for (const s of [-1, 1]) {
            const lx = ax + 0.50, lz = s * 1.00;
            const wx = c[0] + lx * Math.cos(c[2]) + lz * Math.sin(c[2]);
            const wz = c[1] - lx * Math.sin(c[2]) + lz * Math.cos(c[2]);
            hBox(closeEOL, 0.30, 0.14, 0.19, wx, 0.07, wz, 0x282e33, { ry: c[2] });
          }
        }
      }
      // wheel alignment target boards beside each EOL lane
      for (const z of [12, 28]) {
        for (const x of [65.6, 68.6]) for (const s of [-1, 1]) {
          hBox(closeEOL, 0.06, 0.40, 0.06, x, 0.20, z + s * 2.14, 0x626a71);
          hBox(closeEOL, 0.22, 0.04, 0.34, x, 0.02, z + s * 2.14, 0x30363c);
          hBox(closeEOL, 0.46, 0.62, 0.05, x, 0.70, z + s * 2.14, 0x23292e);
          hBox(closeEOL, 0.34, 0.46, 0.02, x, 0.70, z + s * 2.17, 0xd8d4c8);
          for (let k = 0; k < 3; k++) {
            hBox(closeEOL, 0.22 - k * 0.05, 0.04, 0.01, x, 0.60 + k * 0.13, z + s * 2.185, 0x2c3238);
          }
        }
      }
      hWorker(closeEOL, 62.8, 16.35, PI, 0);
      hWorker(closeEOL, 62.8, 24.9, 0, 1);
      hWorker(closeEOL, 64.6, 21.1, PI * 0.9, 2);
    }

    buildOverheadHero(closeOC);
    buildEolHero();
    mergeStatic(closeA);
    mergeStatic(closeB);
    mergeStatic(closeOC);
    mergeStatic(closeEOL);

    /* =================================================================
       dynamic — moving cars, robots, overhead carriers, shadows, beacons
       ================================================================= */
    function makeCar() {
      const g = new T.Group();
      g.name = "asmCar";
      const m1 = new T.Mesh(ASSET.carStages[0].paint, null);
      const m2 = new T.Mesh(ASSET.carStages[0].dark, null);
      m1.castShadow = false; m1.receiveShadow = true;
      m2.castShadow = false; m2.receiveShadow = true;
      g.add(m1); g.add(m2);
      group.add(g);
      return { g: g, m1: m1, m2: m2, paint: null, dark: null, alpha: 1, stage: -1 };
    }

    const cars = [];
    for (let li = 0; li < 2; li++) {
      const line = lines[li];
      const phase = li === 0 ? 0 : SPACING * 0.5;
      for (let ci = 0; ci < CPL; ci++) {
        const car = makeCar();
        const col = (ci * 3 + li) % MAT.paintBody.length;
        car.paint = MAT.paintBody[col].clone();
        car.dark = carDarkMat.clone();
        car.m1.material = car.paint;
        car.m2.material = car.dark;
        car.line = line;
        car.index = li * CPL + ci;
        car.r = (phase + ci * SPACING) % RING_LEN;
        line.cars.push(car);
        cars.push(car);
      }
    }

    function applyCarPose(car) {
      const r = car.r;
      let px, py;
      if (r < LINE_LEN) {
        px = X0 + r; py = CAR_Y;
      } else {
        const d = r - LINE_LEN;
        px = X1 + d;
        py = CAR_Y * (1 - Math.min(1, d / 2.4));
      }
      car.g.position.set(px, py, car.line.z);
      car.poseX = px; car.poseY = py;
    }
    function carAlpha(r) {
      if (r < FADE_IN) return clamp(r / FADE_IN, 0, 1);
      if (r > RING_LEN - FADE_OUT) return clamp((RING_LEN - r) / FADE_OUT, 0, 1);
      return 1;
    }
    function setCarAlpha(car, a) {
      if (Math.abs(car.alpha - a) < 0.004) return;
      car.alpha = a;
      const tr = a < 0.995;
      car.paint.transparent = tr; car.paint.opacity = a;
      car.dark.transparent = tr; car.dark.opacity = a;
    }
    for (const car of cars) {
      applyCarPose(car);
      car.stage = carStageAt(car.r);
      car.m1.geometry = ASSET.carStages[car.stage].paint;
      car.m2.geometry = ASSET.carStages[car.stage].dark;
      car.alpha = -1;
      setCarAlpha(car, carAlpha(car.r));
    }

    // ---- animated robots (one per line) ----
    const robots = [];
    function makeRobot(x, z, yaw, line, cfg) {
      const root = new T.Group();
      root.name = "asmRobot";
      root.position.set(x, 0, z);
      root.rotation.y = yaw;
      const j1 = new T.Group();
      const j2 = new T.Group();
      j2.position.y = 1.15;
      const j3 = new T.Group();
      j3.position.y = 1.3;
      const m1 = new T.Mesh(ASSET.robot.j1, matRobot);
      const m2 = new T.Mesh(ASSET.robot.j2, matRobot);
      const mesh3 = new T.Mesh(ASSET.robot.j3, matRobot);
      m1.castShadow = m2.castShadow = mesh3.castShadow = true;
      m1.receiveShadow = m2.receiveShadow = mesh3.receiveShadow = true;
      j1.add(m1); j2.add(m2); j3.add(mesh3);
      j1.add(j2); j2.add(j3);
      root.add(j1);
      group.add(root);
      robots.push({ root: root, j1: j1, j2: j2, j3: j3, yaw: yaw, line: line, cfg: cfg });
    }
    // glass-roof suction robot (station 5, line A) + interior/cabin robot (station 6, line B)
    makeRobot(ST_X[5], 8.6 - 0.7, 0, lines[0], { base: 0.55, amp: 0.30, speed: 0.34 });
    makeRobot(ST_X[6], 24.6 - 0.7, 0, lines[1], { base: 0.55, amp: 0.30, speed: 0.28 });

    // ---- overhead carriers (2 instanced meshes) ----
    const CARRIERS = 8;
    const carrierS = [];
    for (let i = 0; i < CARRIERS; i++) carrierS.push(i * (OC_LOOP / CARRIERS));
    function buildDoorCarrierGeo() {
      const parts = [];
      parts.push(colorize(cyl(0.022, 1.8, 4, 0, -0.9, 0), 0x2b3036));
      parts.push(colorize(bx(0.08, 0.08, 0.9, 0, -1.20, 0), 0x2b3036));
      const cols = [0x2c3238, 0xe8e4da, 0x7e97a4, 0x9c5a3c];
      for (let k = 0; k < 2; k++) {
        parts.push(colorize(xf(new T.BoxGeometry(0.045, 0.88, 1.0), 0, -1.60, k ? 0.34 : -0.34), cols[(k * 2 + 1) % 4]));
      }
      return mergeGeoms(parts);
    }
    function buildShellCarrierGeo() {
      const parts = [];
      parts.push(colorize(cyl(0.022, 1.8, 4, 0, -0.9, 0), 0x2b3036));
      parts.push(colorize(bx(0.08, 0.08, 0.9, 0, -1.20, 0), 0x2b3036));
      const shell = colorize(xf(new T.BoxGeometry(0.40, 0.50, 0.92), 0, -1.62, 0), 0x9aa1a5);
      parts.push(shell);
      const shell2 = colorize(xf(new T.BoxGeometry(0.40, 0.22, 0.68), 0, -1.30, 0), 0x8a9196);
      parts.push(shell2);
      return mergeGeoms(parts);
    }
    const carrierMat = new T.MeshStandardMaterial({ vertexColors: true, color: 0xffffff, roughness: 0.5, metalness: 0.35, envMapIntensity: 0.8 });
    const doorCarriers = new T.InstancedMesh(buildDoorCarrierGeo(), carrierMat, 6);
    const shellCarriers = new T.InstancedMesh(buildShellCarrierGeo(), carrierMat, 3);
    doorCarriers.frustumCulled = false; shellCarriers.frustumCulled = false;
    doorCarriers.castShadow = shellCarriers.castShadow = true;
    group.add(doorCarriers); group.add(shellCarriers);

    const _cp = { x: 0, z: 0, yaw: 0 };
    function carrierPose(s) {
      s = ((s % OC_LOOP) + OC_LOOP) % OC_LOOP;
      if (s < OC_FWD) { _cp.x = 21 + s; _cp.z = OC_Z_FWD; _cp.yaw = 0; return _cp; }
      s -= OC_FWD;
      if (s < OC_TURN) {
        const ang = PI * (s / OC_TURN);
        _cp.x = 59.6 + 0.8 * Math.sin(ang); _cp.z = 9.7 + 0.8 * Math.cos(ang); _cp.yaw = ang;
        return _cp;
      }
      s -= OC_TURN;
      if (s < OC_FWD) { _cp.x = 59.6 - s; _cp.z = OC_Z_RET; _cp.yaw = PI; return _cp; }
      s -= OC_FWD;
      const ang = PI + PI * (s / OC_TURN);
      _cp.x = 21 + 0.8 * Math.sin(ang); _cp.z = 9.7 + 0.8 * Math.cos(ang); _cp.yaw = ang;
      return _cp;
    }

    // ---- contact shadows for moving cars ----
    const shTex = canvasTexture(64, 64, function (ctx, w, h) {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(0,0,0,0.62)");
      g.addColorStop(0.55, "rgba(0,0,0,0.30)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }, { srgb: false });
    const shMat = new T.MeshBasicMaterial({ map: shTex, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false });
    const shGeo = new T.PlaneGeometry(5.3, 2.5);
    shGeo.rotateX(-PI / 2);
    const shadowMesh = new T.InstancedMesh(shGeo, shMat, CPL * 2);
    shadowMesh.frustumCulled = false;
    shadowMesh.castShadow = false; shadowMesh.receiveShadow = false;
    shadowMesh.renderOrder = 2;
    group.add(shadowMesh);

    // ---- beacons ----
    const beaconGeo = new T.SphereGeometry(0.14, 8, 6);
    const beaconMat = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const beaconMesh = new T.InstancedMesh(beaconGeo, beaconMat, 4);
    beaconMesh.frustumCulled = false;
    beaconMesh.castShadow = false; beaconMesh.receiveShadow = false;
    group.add(beaconMesh);
    const bGreen = new T.Color(0.55, 1.5, 0.85);
    const bAmber = new T.Color(1.7, 1.0, 0.20);
    const bRed = new T.Color(2.0, 0.25, 0.12);
    for (let i = 0; i < 4; i++) {
      _m.makeTranslation(beaconPos[i].x, beaconPos[i].y, beaconPos[i].z);
      beaconMesh.setMatrixAt(i, _m);
      beaconMesh.setColorAt(i, bGreen);
    }
    beaconMesh.instanceColor.needsUpdate = true;
    const beaconState = ["run", "run", "run", "run"];

    // ---- glow shimmer on the EOL floor (cheap, no sprites) ----

    /* ---- pick proxies (<= 8) ---- */
    addPickProxy(group, { kind: "machine", id: "AS-01", title: "纯电轿车总装线 A · FINAL ASSEMBLY A", zone: "Z06", anchor: { x: 40, y: 2.6, z: 12 } }, 44, 3.0, 4.6, 40, 1.7, 12);
    addPickProxy(group, { kind: "machine", id: "AS-02", title: "纯电轿车总装线 B · FINAL ASSEMBLY B", zone: "Z06", anchor: { x: 40, y: 2.6, z: 28 } }, 44, 3.0, 4.6, 40, 1.7, 28);
    addPickProxy(group, { kind: "machine", id: "OC-01", title: "空中输送链 · OVERHEAD CONVEYOR", zone: "Z06", anchor: { x: 40, y: 6.4, z: 9.7 } }, 41, 1.8, 2.6, 40.5, 6.2, 9.7);
    addPickProxy(group, { kind: "machine", id: "EOL-01", title: "下线检测光廊 · EOL LIGHT TUNNEL", zone: "Z07", anchor: { x: 66, y: 3.2, z: 12 } }, 7.2, 4.2, 24, 67.0, 2.1, 20);
    addPickProxy(group, { kind: "machine", id: "AS-RB1", title: "玻璃车顶机器人 · GLASS ROOF ROBOT", zone: "Z06", anchor: { x: ST_X[5], y: 2.2, z: 7.9 } }, 3.4, 3.6, 2.8, ST_X[5], 1.8, 7.9);
    addPickProxy(group, { kind: "machine", id: "AS-RB2", title: "座舱内饰机器人 · INTERIOR ROBOT", zone: "Z06", anchor: { x: ST_X[6], y: 2.2, z: 23.9 } }, 3.4, 3.6, 2.8, ST_X[6], 1.8, 23.9);

    /* =================================================================
       SIM registration
       ================================================================= */
    const stA = SIM.registerStation({ id: "AS-01", zone: "Z06", name: "纯电轿车总装线 A / EV SEDAN FINAL ASSEMBLY A", kind: "line", cycle: TAKT, beacon: beaconPos[0] });
    const stB = SIM.registerStation({ id: "AS-02", zone: "Z06", name: "纯电轿车总装线 B / EV SEDAN FINAL ASSEMBLY B", kind: "line", cycle: TAKT, beacon: beaconPos[1] });
    const stOC = SIM.registerStation({ id: "OC-01", zone: "Z06", name: "空中输送链 / OVERHEAD CONVEYOR", kind: "conveyor", cycle: 140, beacon: beaconPos[2] });
    const stEOL = SIM.registerStation({ id: "EOL-01", zone: "Z07", name: "下线检测光廊 / EOL LIGHT TUNNEL", kind: "test", cycle: TAKT, beacon: beaconPos[3] });

    /* =================================================================
       KIT2 model manifest — parts + close-focus anchors (boot uses focus)
       ================================================================= */
    if (window.KIT2) {
      const modelParts = {
        name: "EV SEDAN · pure-electric fastback sedan (unofficial study)",
        length: 4.72, bodyLength: 4.72, width: 1.85, height: 1.44, wheelbase: 2.875,
        frontAxle: 1.49, rearAxle: -1.385, wheelRadius: 0.345, wheelWidth: 0.245,
        stageCount: 14, thresholds: 13,
        stageNames: CAR_STAGE_NAMES.slice(),
        paintColors: ["pearl white", "deep blue", "cool silver", "dark red", "graphite", "black"],
        design: "rounded no-grille nose, curved hood with centre ridge, swept smoked-lens headlights with bright LED DRL + projector cells, black glass canopy + dark side glass (from stage 5), fastback C-pillar sail blending into the rear haunch, flush handles, slim mirrors, 19-inch aero wheels, wide through rear lamp with C-hooks wrapping the rear quarters, rounded bumper intake + corner air curtains, integrated rear diffuser, EV badges, 15.4-inch centre screen",
        geometry: { stage13Triangles: 11740, bodyLength: 4.72, overallLength: 4.79, note: "overall length incl. lamp/plate protrusions; open-door bay car runs windows-down (side glass omitted)" },
      };
      const lineParts = (lineName, cg, li) => ({
        line: { name: lineName, stations: NST, pitch: PITCH, x0: X0, x1: X1 },
        model: modelParts,
        progressiveCars: {
          count: CPL, ring: true, stageCount: CAR_STAGE_ADD.length,
          stageNames: CAR_STAGE_NAMES.slice(), thresholds: CAR_STAGE_THRESHOLDS.slice(),
          thresholdX: CAR_STAGE_THRESHOLDS.map((r) => +(X0 + r).toFixed(2)),
          groups: lines[li].cars.map((c) => c.g),
        },
        stationNames: ST_EN.slice(),
        stationTypes: DEFS.map((d) => d.t),
        stationGroups: heroStations[li],
        robots: robots.map((r) => r.root),
        closeDetail: cg,
        closeDetailMeta: { name: cg.name, maxDist: 130, tools: true, stationEquipment: 13 },
      });
      KIT2.registerModel({
        id: "AS-01", zone: "Z06", title: "纯电轿车总装线 A · EV SEDAN FINAL ASSEMBLY A", kind: "line",
        stationIds: ["AS-01"], group: closeA, tags: ["assembly", "v3", "ev-sedan", "progressive", "close", "z06"],
        parts: lineParts("AS-01", closeA, 0),
        anchors: {
          focus: { tx: 39.35, ty: 2.0, tz: 12, azim: -0.82, elev: 0.26, dist: 22, fov: 34 },
          bodyDrop: { tx: 19.7, ty: 1.6, tz: 12, azim: -0.90, elev: 0.28, dist: 16, fov: 38 },
          pack: { tx: 23.1, ty: 1.4, tz: 11.4, azim: -0.66, elev: 0.32, dist: 15, fov: 38 },
          drive: { tx: 26.5, ty: 1.3, tz: 13.2, azim: 0.64, elev: 0.30, dist: 15, fov: 38 },
          closures: { tx: 33.3, ty: 1.8, tz: 12, azim: 0.52, elev: 0.28, dist: 16, fov: 38 },
          glassRoof: { tx: 36.7, ty: 2.0, tz: 11.8, azim: -0.72, elev: 0.30, dist: 16, fov: 36 },
          interior: { tx: 40.1, ty: 1.7, tz: 12, azim: 0.62, elev: 0.26, dist: 15, fov: 36 },
          align: { tx: 53.7, ty: 1.5, tz: 12, azim: -1.00, elev: 0.28, dist: 18, fov: 36 },
          transfer: { tx: 60.3, ty: 2.0, tz: 12, azim: -0.85, elev: 0.26, dist: 17, fov: 36 },
        },
      });
      KIT2.registerModel({
        id: "AS-02", zone: "Z06", title: "纯电轿车总装线 B · EV SEDAN FINAL ASSEMBLY B", kind: "line",
        stationIds: ["AS-02"], group: closeB, tags: ["assembly", "v3", "ev-sedan", "progressive", "close", "z06"],
        parts: lineParts("AS-02", closeB, 1),
        anchors: {
          focus: { tx: 39.35, ty: 2.0, tz: 28, azim: -2.25, elev: 0.30, dist: 22, fov: 34 },
          pack: { tx: 23.1, ty: 1.4, tz: 29.4, azim: -2.42, elev: 0.32, dist: 15, fov: 38 },
          glassRoof: { tx: 36.7, ty: 2.0, tz: 28.2, azim: -2.15, elev: 0.30, dist: 17, fov: 36 },
          interior: { tx: 40.1, ty: 1.7, tz: 28, azim: -2.46, elev: 0.26, dist: 15, fov: 36 },
          align: { tx: 53.7, ty: 1.5, tz: 28, azim: -2.30, elev: 0.28, dist: 18, fov: 36 },
          transfer: { tx: 60.3, ty: 2.0, tz: 28, azim: -2.35, elev: 0.26, dist: 17, fov: 36 },
        },
      });
      KIT2.registerModel({
        id: "OC-01", zone: "Z06", title: "空中输送链 · EV SEDAN OVERHEAD CONVEYOR", kind: "conveyor",
        stationIds: ["OC-01"], group: closeOC, tags: ["assembly", "v3", "ev-sedan", "close", "z06"],
        parts: {
          carriers: { door: 6, shell: 3, loop: OC_LOOP, payload: "EV sedan doors, hood, trunk lid, glass roof cassettes" },
          doorCarriers: doorCarriers, shellCarriers: shellCarriers,
          tracks: 2, drive: "Z06 overhead transfer from paint bridge", closeDetail: closeOC,
          closeDetailMeta: { name: closeOC.name, maxDist: 120 },
        },
        anchors: {
          focus: { tx: 40, ty: 6.85, tz: 9.7, azim: -0.7, elev: 0.28, dist: 19, fov: 34 },
        },
      });
      KIT2.registerModel({
        id: "EOL-01", zone: "Z07", title: "下线检测光廊 · EOL LIGHT TUNNEL · Z07", kind: "test",
        stationIds: ["EOL-01"], group: closeEOL, tags: ["assembly", "v3", "ev-sedan", "eol", "chargeCheck", "close", "z07"],
        parts: {
          model: modelParts,
          tunnels: [12, 28], alignmentTargets: 12, chargeCheckPosts: 3, finishedCars: 6, openDoorCar: 1,
          finalCheck: true, closeWorkers: 3, chargingLead: true, chargePort: "left rear quarter",
          chargeCheckBay: "staging bays (EOL close group); DC fast-charge CHG-01 is a separate Z07 module at z>=32.4",
          closeDetail: closeEOL, closeDetailMeta: { name: closeEOL.name, maxDist: 110 },
        },
        anchors: {
          // focus looks east along the z=12 EOL light tunnel: header sign, tunnel,
          // EV SEDAN staging portal, staged cars and dispatch portal in one frame
          focus: { tx: 66.6, ty: 2.4, tz: 12.0, azim: -1.40, elev: 0.30, dist: 22, fov: 36 },
          tunnelA: { tx: 66.7, ty: 2.3, tz: 12.0, azim: -1.40, elev: 0.18, dist: 17, fov: 38 },
          tunnelB: { tx: 66.7, ty: 2.3, tz: 28.0, azim: -1.95, elev: 0.18, dist: 17, fov: 38 },
          charge: { tx: 64.8, ty: 1.2, tz: 6.6, azim: -0.92, elev: 0.24, dist: 14, fov: 38 },
          staging: { tx: 69.5, ty: 1.6, tz: 19.5, azim: -1.35, elev: 0.26, dist: 18, fov: 36 },
          openDoorCar: { tx: 75.15, ty: 1.3, tz: 16.2, azim: -1.57, elev: 0.20, dist: 14, fov: 38 },
        },
      });
    }

    /* =================================================================
       animation tick
       ================================================================= */
    let carrierPos = 0;
    let robotPhase = 0;
    let wipPrev = -1;

    addTick(function (t, dt) {
      const sdt = SIM.sdt;
      const sA = stA.state, sB = stB.state, sOC = stOC.state, sEOL = stEOL.state;
      const eolF = sEOL === "run" ? 1 : sEOL === "idle" ? 0.4 : 0;
      const fA = (sA === "run" ? 1 : sA === "idle" ? 0.35 : 0) * eolF;
      const fB = (sB === "run" ? 1 : sB === "idle" ? 0.35 : 0) * eolF;
      let wip = 0;

      if (sdt > 0) {
        robotPhase += sdt * 0.34;
        for (let li = 0; li < 2; li++) {
          const line = lines[li];
          const f = li === 0 ? fA : fB;
          for (let ci = 0; ci < CPL; ci++) {
            const car = line.cars[ci];
            if (f > 0) {
              car.r += LINE_SPEED * f * sdt;
              if (car.r >= RING_LEN) {
                car.r -= RING_LEN;
                if (sEOL !== "down") SIM.completeUnit("Z07");
              }
            }
            applyCarPose(car);
            setCarAlpha(car, carAlpha(car.r));
            const stage = carStageAt(car.r);
            if (stage !== car.stage) {
              car.stage = stage;
              car.m1.geometry = ASSET.carStages[stage].paint;
              car.m2.geometry = ASSET.carStages[stage].dark;
            }
            if (car.r < LINE_LEN) wip++;
            const b = car.index * LIGHT_N;
            const lightsOn = car.stage >= 10 && car.alpha > 0.01;
            const lightFade = lightsOn ? car.alpha : 0;
            for (let k = 0; k < LIGHT_N; k++) {
              _m2.copy(LIGHT_LOCAL[k]);
              _m2.elements[12] += car.poseX;
              _m2.elements[13] += car.poseY;
              _m2.elements[14] += car.line.z;
              if (!lightsOn) {
                _m2.elements[0] *= 0.00001;
                _m2.elements[5] *= 0.00001;
                _m2.elements[10] *= 0.00001;
              } else {
                _m2.elements[0] *= lightFade;
                _m2.elements[5] *= lightFade;
                _m2.elements[10] *= lightFade;
              }
              lightMesh.setMatrixAt(b + k, _m2);
            }
            _m.makeTranslation(car.poseX, 0.02, car.line.z);
            shadowMesh.setMatrixAt(car.index, _m);
          }
        }
        lightMesh.instanceMatrix.needsUpdate = true;
        shadowMesh.instanceMatrix.needsUpdate = true;

        // overhead carriers
        carrierPos += 0.17 * sdt * (sOC === "run" ? 1 : sOC === "idle" ? 0.3 : 0);
        if (carrierPos > OC_LOOP) carrierPos -= OC_LOOP;
        let di = 0, si = 0;
        for (let i = 0; i < CARRIERS; i++) {
          const p = carrierPose(carrierS[i] + carrierPos);
          _q.setFromEuler(_eu.set(0, p.yaw, 0));
          _m.compose(_v.set(p.x, OC_Y - 0.10, p.z), _q, _one);
          if (i < 3) shellCarriers.setMatrixAt(si++, _m);
          else doorCarriers.setMatrixAt(di++, _m);
        }
        doorCarriers.instanceMatrix.needsUpdate = true;
        shellCarriers.instanceMatrix.needsUpdate = true;

        // animated robots
        for (let ri = 0; ri < robots.length; ri++) {
          const rb = robots[ri];
          const f = rb.line === lines[0] ? fA : fB;
          const ph = robotPhase * (0.6 + f * 0.6) + ri * 2.1;
          rb.j1.rotation.y = rb.yaw + Math.sin(ph * 0.9) * 0.42;
          rb.j2.rotation.x = rb.cfg.base + Math.sin(ph) * rb.cfg.amp;
          rb.j3.rotation.x = 1.35 + Math.sin(ph + 1.15) * 0.30;
        }
      }

      function setBeacon(i, st) {
        if (beaconState[i] === st) return;
        beaconState[i] = st;
        beaconMesh.setColorAt(i, st === "run" ? bGreen : st === "idle" ? bAmber : bRed);
        beaconMesh.instanceColor.needsUpdate = true;
      }
      setBeacon(0, sA);
      setBeacon(1, sB);
      setBeacon(2, sOC);
      setBeacon(3, sEOL);

      if (wip !== wipPrev) {
        wipPrev = wip;
        SIM.wip("Z06", wip);
      }
    });

    // build timing is reported through the lead's __BUILD_LOG__; no extra globals
  };
})();
