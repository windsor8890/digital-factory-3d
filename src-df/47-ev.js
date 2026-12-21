/* ============================================================
   47 · ev — Z05 电池与电驱 / BATTERY & DRIVE UNIT + Z07 超充测试 / DC FAST CHARGE
   ------------------------------------------------------------
   Z05 (x -8..14, z 4..34): a new EV subassembly area between the paint
   shop (Z04) and final assembly (Z06):
     · BP-01 电芯堆叠 / CELL STACKING   — cell module magazines, stillages,
       cell-kit intake pads, cantilever stacking gantry with vacuum head,
       handling robot, structural battery tray on the pack conveyor.
     · BP-02 结构电池包 / STRUCTURAL PACK — cell-to-pack: cooling plates,
       BMS cabinet, adhesive/sealant pump + dual-nozzle gantry, sealant robot,
       lid magazine + vacuum lid robot, lid/tray closed pack.
     · BP-03 电池包测试 / PACK TEST     — test arch with descending HV probes,
       charging contact arm, HMI/analyzer cabinets, andon tower, light curtains.
     · DU-01 电驱总成 / DRIVE UNIT      — pallet conveyor: motor/inverter/
       reducer racks, 3 assembly robots, torque arm, spin test rig + console,
       safety fence, staging toward Z06.
     · east-edge handoff: tested packs on carts and drive units on pallets /
       carts staged under STRUCTURAL PACK → Z06 / DRIVE UNIT → Z06 boards.
   Z07 (x 62..76, z 4..36): CHG-01 超充测试 / DC FAST CHARGE TEST.
     A charging island (z 32.55..33.75, x 62.35..73.65) with 3 DC fast-charge
     posts + test console, two parallel stalls along the south wall
     (z 33.85..36.0) with two Model-3-class charging cars, cables, solar
     canopy and signage.  It sits entirely south of EOL tunnel B (z <= 30.8)
     and west of the outbound loading ramp + hazard pad (x 71.05..73.65,
     z 28.4..33.8), so the EOL lanes, dock lanes and dispatch paths stay clear.
   Stations: BP-01, BP-02, BP-03, DU-01 (Z05) · CHG-01 (Z07)
   API: window.buildEV = function () { ... }
   ============================================================ */
(function () {
  "use strict";

  /* ---------------------------------------------------------------
     layout (metres, +x east / +z south / +y up)
     --------------------------------------------------------------- */
  const Z5 = { x0: -8, x1: 14, z0: 4, z1: 34 };

  const BP = {
    z: 10.7, top: 0.62, rideY: 0.64,
    x0: -5.7, x1: 11.0,
    cx: [-2.4, 3.2, 8.8],
    loop0: -5.6, loop1: 10.6,
    signZ: 13.45,
    gantryZ: 7.75,
  };

  const DU = {
    z: 26.0, top: 0.55, rideY: 0.57,
    x0: -5.2, x1: 11.3,
    cx: 2.6,
    signZ: 24.82,
    loop0: -4.8, loop1: 9.0,
    robotZ: 27.65,
  };

  const CHG = {
    islandX0: 62.35, islandX1: 72.75,
    islandZ0: 32.55, islandZ1: 33.75, islandTop: 0.15,
    stallX0: 62.95, stallX1: 73.35, stallZ0: 33.85, stallZ1: 35.95,
    carZ: 34.9,
    cars: [{ x: 65.5, color: 0 }, { x: 70.8, color: 1 }],
    posts: [63.55, 68.45, 72.35], postZ: 33.15,
    canopyX0: 62.2, canopyX1: 74.0, canopyZ0: 32.78, canopyZ1: 36.05,
    canopyPosts: [[62.25, 33.1], [62.25, 35.72], [73.85, 33.45], [73.85, 35.72]],
  };

  /* station beacons + CHG status lights (one instanced light mesh) */
  const BEACONS = [
    { x: -2.4, y: 3.86, z: 13.45 },   // 0 BP-01
    { x: 3.2, y: 3.86, z: 13.45 },    // 1 BP-02
    { x: 8.8, y: 3.86, z: 13.45 },    // 2 BP-03
    { x: 2.6, y: 3.86, z: 24.82 },    // 3 DU-01
    { x: 68.3, y: 5.74, z: 32.9 },    // 4 CHG-01 canopy mast
  ];
  const CHG_LIGHTS = [
    { x: 63.55, y: 1.93, z: 33.15 },
    { x: 68.45, y: 1.93, z: 33.15 },
    { x: 72.35, y: 1.93, z: 33.15 },
    { x: 63.62, y: 1.00, z: 33.99 },
    { x: 68.92, y: 1.00, z: 33.99 },
  ];
  const N_LIGHTS = BEACONS.length + CHG_LIGHTS.length;

  /* ---------------------------------------------------------------
     CHG-01 charging cars reuse the assembly Model-3 stage-13 hero car
     when available (boot order: buildAssembly → buildEV; assembly exposes
     window.DF_CAR = { stage: { paint, dark }, darkMat }).  The charge-port
     pose below is measured from the assembly car's left-rear port
     (torus avg local (-1.878, 0.869, -0.854), outward normal ≈ (-0.10, 0.30, -0.949)).
     If assembly is absent, buildEV falls back to its own car geometry and
     the fallback port pose (local (-1.95, 0.86, -0.935)).
     --------------------------------------------------------------- */
  const HERO_PORT = {
    lx: -1.878, ly: 0.869, lz: -0.854,
    n: [-0.100, 0.300, -0.949],
    rx: 0.306, ry: 0.100,
  };
  function chgHeroRef() {
    const h = window.DF_CAR;
    return h && h.stage && h.stage.paint && h.stage.dark && h.darkMat ? h : null;
  }
  function chgPortWorld(c, hero) {
    if (hero) {
      const P = HERO_PORT;
      return { x: c.x + P.lx, y: 0.015 + P.ly, z: CHG.carZ + P.lz, n: P.n, rx: P.rx, ry: P.ry };
    }
    return { x: c.x - 1.95, y: 0.015 + 0.86, z: CHG.carZ - 0.935, n: [0, 0, -1], rx: 0, ry: 0 };
  }

  /* ---------------------------------------------------------------
     local palette (vertex-colour detail + flat paint)
     --------------------------------------------------------------- */
  const C = {
    steel: 0x9aa1a5, steelDark: 0x3a4045, dark: 0x272c31, galv: 0x8f979d,
    orange: 0xd95c1e, orangeDeep: 0xb5481a, yellow: 0xe2a92b, white: 0xd9d4c8,
    cream: 0xcfc8b8, machine: 0x8f959a, machineDark: 0x30353a,
    alu: 0xa8b0b5, aluDark: 0x6f787f, tray: 0x8e989e, trayDark: 0x3d464d,
    cell: 0x2e6f8e, cellDark: 0x1f4c63, cellTop: 0xc9d2d7, cellBand: 0x8fa6b2,
    copper: 0xc27a42, hv: 0xe06a1e, coolant: 0x3c7d9a, coolantDark: 0x25556b,
    bms: 0x2b5f4c, pcb: 0x1c3a32, lid: 0x707a81, lidDark: 0x4d565d,
    rubber: 0x17191b, red: 0xd8402c, green: 0x86c9a2, amber: 0xf0a13c,
    led: 0xfff2d8, motor: 0x7d868d, motorDark: 0x333b41, gear: 0x9aa2a8,
    carGlass: 0x11171b, carTrim: 0x1b1f22, carLight: 0xf2ead6, carTail: 0xd8402c,
    seam: 0x0a0d0f, headHot: 0xfff8ec, tailHot: 0xff6e50, tailLens: 0xeb4a3a,
    tire: 0x151618, rim: 0x9ba2a7, wood: 0x9a7a4e, woodDark: 0x7d5f3a,
    blueBin: 0x3d5a72, solar: 0x16293a, solarLine: 0x2b4a63,
  };

  /* ---------------------------------------------------------------
     geometry helpers (module-local, no scene dependency)
     --------------------------------------------------------------- */
  const _o = new T.Object3D();
  const _col = new T.Color();
  const _v3 = new T.Vector3();
  const _m4 = new T.Matrix4();

  function xf(geo, x, y, z, rx, ry, rz) {
    _o.position.set(x || 0, y || 0, z || 0);
    _o.rotation.set(rx || 0, ry || 0, rz || 0);
    _o.scale.set(1, 1, 1);
    _o.updateMatrix();
    geo.applyMatrix4(_o.matrix);
    return geo;
  }
  function colorize(geo, hex) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const n = g.attributes.position.count;
    _col.setHex(hex);
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = _col.r; arr[i * 3 + 1] = _col.g; arr[i * 3 + 2] = _col.b;
    }
    g.setAttribute("color", new T.BufferAttribute(arr, 3));
    return g;
  }
  /* raw (uncoloured) geometry for material-coloured parts such as car paint */
  function rawBox(list, w, h, d, x, y, z, o) {
    const g = new T.BoxGeometry(w, h, d);
    xf(g, x, y, z, o && o.rx, o && o.ry, o && o.rz);
    list.push(g);
    return g;
  }
  function rawCyl(list, rT, rB, h, seg, x, y, z, o) {
    const g = new T.CylinderGeometry(rT, rB, h, seg || 10);
    xf(g, x, y, z, o && o.rx, o && o.ry, o && o.rz);
    list.push(g);
    return g;
  }
  /* vertex-coloured geometry pushed into a list (merged once per group).
     NOTE: colorize() returns a non-indexed clone (indexed boxes/cylinders/tubes
     are converted) — always push the RETURNED geometry, not the input. */
  function pushBox(list, w, h, d, x, y, z, hex, o) {
    let g = new T.BoxGeometry(w, h, d);
    xf(g, x, y, z, o && o.rx, o && o.ry, o && o.rz);
    g = colorize(g, hex);
    list.push(g);
    return g;
  }
  function pushCyl(list, rT, rB, h, seg, x, y, z, hex, o) {
    let g = new T.CylinderGeometry(rT, rB, h, seg || 10);
    xf(g, x, y, z, o && o.rx, o && o.ry, o && o.rz);
    g = colorize(g, hex);
    list.push(g);
    return g;
  }
  function pushTube(list, pts, r, seg, hex) {
    const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2])));
    let g = new T.TubeGeometry(curve, Math.max(10, pts.length * 5), r, seg || 5, false);
    g = colorize(g, hex);
    list.push(g);
    return g;
  }
  function mergeColored(list) { return mergeGeoms(list); }

  /* small builder bound to a parent group: vertex-coloured batch + flush */
  function VCB(parent, cast) {
    const list = [];
    const self = {
      list: list,
      b(w, h, d, x, y, z, hex, o) { pushBox(list, w, h, d, x, y, z, hex, o); return self; },
      c(rT, rB, h, seg, x, y, z, hex, o) { pushCyl(list, rT, rB, h, seg, x, y, z, hex, o); return self; },
      tube(pts, r, hex, seg) { pushTube(list, pts, r, seg || 5, hex); return self; },
      flush() {
        if (!list.length) return null;
        const m = new T.Mesh(mergeGeoms(list), CTX.matEV);
        m.castShadow = !!cast;
        m.receiveShadow = true;
        parent.add(m);
        return m;
      },
    };
    return self;
  }

  /* ---------------------------------------------------------------
     shared context filled in by buildEV (static scene, materials, geos)
     --------------------------------------------------------------- */
  const CTX = {
    group: null, stat: null, sv: null, matEV: null, matEVDark: null,
    matWalk: null, atlasMat: null, atlasTex: null,
    packGeos: null, duGeos: null, carGeos: null, robotGeos: null,
    chgHero: null,   // assembly stage-13 hero car when reused by CHG-01
  };

  /* ---------------------------------------------------------------
     sign / floor atlas — 1024² canvas, 22 named cells
     --------------------------------------------------------------- */
  const ATL = 1024;
  const CELL = {
    bp01: [0, 0, 512, 128], bp02: [512, 0, 512, 128],
    bp03: [0, 128, 512, 128], du01: [512, 128, 512, 128],
    chg01: [0, 256, 512, 128], z05: [512, 256, 512, 128],
    packOut: [0, 384, 512, 128], duOut: [512, 384, 512, 128],
    z07: [0, 512, 512, 128], cellIn: [512, 512, 512, 128],
    kanban: [0, 640, 256, 128], andon: [256, 640, 256, 128],
    safe: [512, 640, 256, 128], chgWide: [768, 640, 256, 128],
    f_bp01: [0, 768, 256, 128], f_bp02: [256, 768, 256, 128],
    f_bp03: [512, 768, 256, 128], f_du01: [768, 768, 256, 128],
    f_z05: [0, 896, 512, 64], f_z06: [512, 896, 512, 64],
    f_pack: [0, 960, 512, 64], f_du: [512, 960, 512, 64],
  };
  const ATLAS_DEFS = [
    ["bp01", "BP-01 电芯堆叠", "CELL STACKING · CELL-TO-PACK", "sign"],
    ["bp02", "BP-02 结构电池包", "STRUCTURAL PACK · CELL-TO-PACK", "sign"],
    ["bp03", "BP-03 电池包测试", "PACK TEST · HV / AIR-TIGHT", "sign"],
    ["du01", "DU-01 电驱总成", "DRIVE UNIT · MOTOR + INVERTER + REDUCER", "sign"],
    ["chg01", "CHG-01 超充测试", "DC FAST CHARGE TEST · 250 kW · CCS2", "sign"],
    ["z05", "Z05 电池与电驱", "BATTERY & DRIVE UNIT · STRUCTURAL PACK", "sign"],
    ["packOut", "结构电池包 → Z06", "STRUCTURAL PACK → FINAL ASSEMBLY", "sign"],
    ["duOut", "电驱总成 → Z06", "DRIVE UNIT → FINAL ASSEMBLY", "sign"],
    ["z07", "Z07 检测超充发运", "EOL · DC FAST CHARGE · DISPATCH", "sign"],
    ["cellIn", "电芯套件入库", "CELL KIT IN · AGV FEED", "sign"],
    ["kanban", "WIP / KANBAN", "电芯 · 模组 · 托盘", "mini"],
    ["andon", "ANDON", "PACK TEST · PASS", "mini"],
    ["safe", "安全光幕", "LIGHT CURTAIN · KEEP CLEAR", "mini"],
    ["chgWide", "DC FAST CHARGE", "250 kW · CCS2", "mini"],
    ["f_bp01", "BP-01", "电芯堆叠", "floorid"],
    ["f_bp02", "BP-02", "结构电池包", "floorid"],
    ["f_bp03", "BP-03", "电池包测试", "floorid"],
    ["f_du01", "DU-01", "电驱总成", "floorid"],
    ["f_z05", "Z05 电池与电驱 · BATTERY & DRIVE UNIT", "", "floorline"],
    ["f_z06", "→ Z06 总装 · FINAL ASSEMBLY", "", "floorline"],
    ["f_pack", "STRUCTURAL PACK → Z06", "", "floorline"],
    ["f_du", "DRIVE UNIT → Z06", "", "floorline"],
  ];
  /* shrink the font until the string fits the cell (keeps long 2.0 titles readable) */
  function fitFont(ctx, text, weight, size, family, maxW) {
    let fs = size;
    for (let i = 0; i < 8; i++) {
      ctx.font = weight + " " + fs.toFixed(1) + "px " + family;
      let tw = 0;
      try { tw = ctx.measureText(text).width || 0; } catch (e) { tw = 0; }
      if (tw <= maxW || fs <= 9) break;
      fs = Math.max(9, fs * (maxW / tw) * 0.98);
    }
    return fs;
  }
  function drawAtlasCell(ctx, x, y, w, h, title, sub, kind) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const SANS = "'Bahnschrift','Microsoft YaHei UI',sans-serif";
    const MONO = "'Cascadia Mono',Consolas,monospace";
    if (kind === "floorid") {
      ctx.fillStyle = "#15181b"; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "rgba(242,167,59,0.92)"; ctx.lineWidth = 4;
      ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#f4eedc"; fitFont(ctx, title, 800, 64, SANS, w - 36);
      ctx.fillText(title, x + w / 2, y + 50);
      ctx.fillStyle = "rgba(242,167,59,0.96)"; fitFont(ctx, sub, 600, 26, SANS, w - 36);
      ctx.fillText(sub, x + w / 2, y + 100);
    } else if (kind === "floorline") {
      ctx.fillStyle = "rgba(19,22,25,0.94)"; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "rgba(228,182,84,0.88)"; ctx.lineWidth = 3;
      ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#f4eedc"; fitFont(ctx, title, 700, 32, SANS, w - 34);
      ctx.fillText(title, x + w / 2, y + h / 2 + 1);
    } else {
      const mini = kind === "mini";
      ctx.fillStyle = "#181b1e"; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "rgba(242,167,59,0.85)"; ctx.lineWidth = 3;
      ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
      ctx.fillStyle = "rgba(242,167,59,0.9)"; ctx.fillRect(x + 6, y + 6, 8, h - 12);
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#f2ede1";
      const px0 = x + (mini ? 22 : 28);
      fitFont(ctx, title, 600, mini ? 26 : 36, SANS, w - (mini ? 36 : 48));
      ctx.fillText(title, px0, y + (sub ? (mini ? 46 : 48) : 64));
      if (sub) {
        ctx.fillStyle = "rgba(242,167,59,0.92)";
        fitFont(ctx, sub, 400, mini ? 13 : 15, MONO, w - (mini ? 38 : 52));
        ctx.fillText(sub, px0 + 1, y + (mini ? 88 : 92));
      }
    }
    ctx.restore();
  }
  function buildAtlasTexture() {
    return canvasTexture(ATL, ATL, (ctx, w, h) => {
      ctx.fillStyle = "#0f1214"; ctx.fillRect(0, 0, w, h);
      for (const d of ATLAS_DEFS) {
        const r = CELL[d[0]];
        drawAtlasCell(ctx, r[0], r[1], r[2], r[3], d[1], d[2], d[3]);
      }
    });
  }

  /* ---------------------------------------------------------------
     pure geometry kits (merged once, shared by static + dynamic)
     --------------------------------------------------------------- */

  /* one prismatic cell module, long axis along x; baseY = bottom of module */
  function cellModuleGeo(list, x, baseY, z, L, W, H) {
    const y = baseY + H / 2;
    pushBox(list, L, H, W, x, y, z, C.cell);
    pushBox(list, L * 0.86, H * 0.26, W * 0.9, x, baseY + H * 0.9, z, C.cellTop);
    pushBox(list, L * 0.14, H * 0.62, W * 0.94, x - L * 0.43, y, z, C.cellDark);
    pushBox(list, L * 0.14, H * 0.62, W * 0.94, x + L * 0.43, y, z, C.cellDark);
    pushBox(list, L * 0.62, H * 0.16, W * 1.02, x, baseY + H * 0.34, z, C.cellBand);
    pushBox(list, 0.07, 0.04, 0.10, x - L * 0.28, baseY + H + 0.02, z + W * 0.26, C.copper);
    pushBox(list, 0.07, 0.04, 0.10, x + L * 0.28, baseY + H + 0.02, z - W * 0.26, C.copper);
  }

  /* structural battery tray (2.0 × 1.4 m) — base of every pack stage */
  function packTray(g) {
    pushBox(g, 2.10, 0.08, 1.46, 0, 0.04, 0, C.trayDark);          // skid
    for (const sx of [-0.72, 0, 0.72]) pushBox(g, 0.16, 0.07, 1.44, sx, 0.075, 0, C.aluDark);
    pushBox(g, 1.98, 0.06, 1.38, 0, 0.13, 0, C.alu);               // tray floor
    pushBox(g, 2.0, 0.16, 0.08, 0, 0.21, 0.66, C.alu);             // side sills
    pushBox(g, 2.0, 0.16, 0.08, 0, 0.21, -0.66, C.alu);
    pushBox(g, 0.08, 0.16, 1.40, 0.96, 0.21, 0, C.alu);            // end walls
    pushBox(g, 0.08, 0.16, 1.40, -0.96, 0.21, 0, C.alu);
    for (const sx of [-0.72, -0.24, 0.24, 0.72]) {
      pushBox(g, 0.10, 0.07, 0.12, sx, 0.16, 0.72, C.aluDark);     // mounting lugs
      pushBox(g, 0.10, 0.07, 0.12, sx, 0.16, -0.72, C.aluDark);
      pushBox(g, 0.06, 0.05, 0.10, sx, 0.30, 0.64, C.aluDark);     // clamp blocks
      pushBox(g, 0.06, 0.05, 0.10, sx, 0.30, -0.64, C.aluDark);
    }
    pushBox(g, 0.14, 0.14, 0.26, 1.02, 0.25, 0.30, C.hv);          // HV connector
    pushBox(g, 0.06, 0.08, 0.14, 1.08, 0.25, 0.30, C.orangeDeep);
    pushBox(g, 0.10, 0.10, 0.12, -1.02, 0.24, 0.34, C.coolant);    // coolant ports
    pushBox(g, 0.10, 0.10, 0.12, -1.02, 0.24, -0.34, C.coolant);
    pushBox(g, 0.04, 0.08, 0.08, -1.08, 0.24, 0.34, C.aluDark);
    pushBox(g, 0.04, 0.08, 0.08, -1.08, 0.24, -0.34, C.aluDark);
  }
  function packCells(g) {
    pushBox(g, 1.86, 0.045, 1.28, 0, 0.20, 0, C.coolantDark);      // cooling plate
    for (let k = 0; k < 5; k++) {
      const mx = -0.64 + k * 0.32;
      for (const mz of [-0.32, 0.32]) cellModuleGeo(g, mx, 0.23, mz, 0.28, 0.44, 0.18);
    }
    pushBox(g, 1.70, 0.03, 0.06, 0, 0.445, 0.575, C.copper);       // row busbars
    pushBox(g, 1.70, 0.03, 0.06, 0, 0.445, -0.575, C.copper);
    pushBox(g, 1.62, 0.03, 0.05, 0, 0.465, 0.32, C.hv);            // module cover strips
    pushBox(g, 1.62, 0.03, 0.05, 0, 0.465, -0.32, C.hv);
    for (const sx of [-0.90, 0.90]) for (const sz of [-0.58, 0.58]) pushBox(g, 0.05, 0.20, 0.12, sx, 0.34, sz, C.aluDark);
    pushBox(g, 0.06, 0.14, 0.14, 0.86, 0.36, 0.40, C.orangeDeep);  // HV terminal block
  }
  function packSeal(g) {
    /* upper perimeter frame sealing the cell array to the lid */
    pushBox(g, 2.00, 0.07, 0.10, 0, 0.47, 0.64, C.alu);
    pushBox(g, 2.00, 0.07, 0.10, 0, 0.47, -0.64, C.alu);
    pushBox(g, 0.10, 0.07, 1.18, 0.94, 0.47, 0, C.alu);
    pushBox(g, 0.10, 0.07, 1.18, -0.94, 0.47, 0, C.alu);
    /* adhesive / sealant bead on the frame */
    pushBox(g, 1.94, 0.035, 0.05, 0, 0.525, 0.64, C.orangeDeep);
    pushBox(g, 1.94, 0.035, 0.05, 0, 0.525, -0.64, C.orangeDeep);
    pushBox(g, 0.05, 0.035, 1.22, 0.94, 0.525, 0, C.orangeDeep);
    pushBox(g, 0.05, 0.035, 1.22, -0.94, 0.525, 0, C.orangeDeep);
    /* BMS controller in the centre channel + harness + coolant manifold */
    pushBox(g, 0.40, 0.10, 0.18, -0.50, 0.47, 0, C.bms);
    pushBox(g, 0.34, 0.012, 0.14, -0.50, 0.528, 0, C.pcb);
    pushBox(g, 0.10, 0.05, 0.07, -0.28, 0.48, 0.07, C.orangeDeep);
    pushBox(g, 0.10, 0.05, 0.07, -0.28, 0.48, -0.07, C.orangeDeep);
    pushTube(g, [[-0.68, 0.49, 0.09], [-0.80, 0.46, 0.16], [-0.88, 0.40, 0.24], [-0.92, 0.34, 0.30]], 0.018, 5, C.rubber);
    pushTube(g, [[-0.90, 0.27, 0.34], [-0.84, 0.32, 0.40], [-0.72, 0.34, 0.46]], 0.022, 5, C.coolant);
    pushTube(g, [[-0.90, 0.27, -0.34], [-0.84, 0.32, -0.40], [-0.72, 0.34, -0.46]], 0.022, 5, C.coolant);
    pushBox(g, 0.56, 0.045, 0.05, 0.54, 0.48, 0.60, C.aluDark);
    pushBox(g, 0.56, 0.045, 0.05, 0.54, 0.48, -0.60, C.aluDark);
    pushBox(g, 0.30, 0.06, 0.16, 0.80, 0.48, 0.34, C.orangeDeep);
  }
  function packLid(g) {
    pushBox(g, 1.98, 0.07, 1.38, 0, 0.595, 0, C.lid);              // lid 0.56..0.63
    pushBox(g, 1.82, 0.045, 0.10, 0, 0.655, -0.38, C.lidDark);
    pushBox(g, 1.82, 0.045, 0.10, 0, 0.655, 0, C.lidDark);
    pushBox(g, 1.82, 0.045, 0.10, 0, 0.655, 0.38, C.lidDark);
    pushBox(g, 0.36, 0.045, 0.28, 0.52, 0.70, 0.30, C.orangeDeep); // HV service cover
    pushBox(g, 0.26, 0.02, 0.18, 0.52, 0.735, 0.30, C.hv);
    pushBox(g, 0.30, 0.02, 0.18, -0.52, 0.64, 0.46, C.white);     // data plate
    pushBox(g, 0.24, 0.02, 0.12, -0.52, 0.64, 0.24, C.orangeDeep);
    for (const sx of [-0.82, -0.28, 0.28, 0.82]) {
      pushBox(g, 0.10, 0.03, 0.10, sx, 0.62, 0.64, C.aluDark);    // fasteners
      pushBox(g, 0.10, 0.03, 0.10, sx, 0.62, -0.64, C.aluDark);
    }
    for (const sx of [-0.86, 0.86]) for (const sz of [-0.52, 0.52]) {
      pushBox(g, 0.10, 0.07, 0.12, sx, 0.66, sz, C.aluDark);      // lifting eyes
    }
    pushBox(g, 0.14, 0.10, 0.22, 1.02, 0.63, 0.30, C.hv);
  }
  function buildPackGeos() {
    const g0 = []; packTray(g0);
    const g1 = []; packTray(g1); packCells(g1);
    const g2 = []; packTray(g2); packCells(g2); packSeal(g2);
    const g3 = []; packTray(g3); packCells(g3); packSeal(g3); packLid(g3);
    return [mergeGeoms(g0), mergeGeoms(g1), mergeGeoms(g2), mergeGeoms(g3)];
  }

  /* drive unit: motor + inverter + reducer on a pallet */
  function duPallet(g) {
    pushBox(g, 1.42, 0.10, 1.06, 0, 0.06, 0, C.trayDark);
    for (const sz of [-0.40, 0.40]) pushBox(g, 1.42, 0.05, 0.12, 0, 0.115, sz, C.aluDark);
    for (const sx of [-0.52, 0.52]) for (const sz of [-0.40, 0.40]) pushBox(g, 0.12, 0.09, 0.12, sx, 0.105, sz, 0x2c3136);
    for (const sx of [-0.46, 0.46]) for (const sz of [-0.34, 0.34]) pushCyl(g, 0.035, 0.04, 0.07, 8, sx, 0.15, sz, C.steel);
    pushBox(g, 0.24, 0.10, 0.14, 0.52, 0.20, 0.36, C.orangeDeep);
    pushBox(g, 0.18, 0.02, 0.10, 0.52, 0.26, 0.36, C.white);
  }
  function duMotor(g) {
    pushBox(g, 0.56, 0.18, 0.58, -0.34, 0.19, 0, C.aluDark);       // mounting cradle on pallet
    pushCyl(g, 0.20, 0.20, 0.52, 16, -0.34, 0.40, 0, C.motor, { rz: Math.PI / 2 });
    pushCyl(g, 0.225, 0.225, 0.035, 16, -0.50, 0.40, 0, C.aluDark, { rz: Math.PI / 2 });
    pushCyl(g, 0.225, 0.225, 0.035, 16, -0.42, 0.40, 0, C.aluDark, { rz: Math.PI / 2 });
    pushCyl(g, 0.225, 0.225, 0.035, 16, -0.34, 0.40, 0, C.aluDark, { rz: Math.PI / 2 });
    pushCyl(g, 0.225, 0.225, 0.035, 16, -0.26, 0.40, 0, C.aluDark, { rz: Math.PI / 2 });
    pushCyl(g, 0.17, 0.19, 0.09, 14, -0.625, 0.40, 0, C.motorDark, { rz: Math.PI / 2 });
    pushCyl(g, 0.09, 0.09, 0.06, 12, -0.69, 0.40, 0, C.orangeDeep, { rz: Math.PI / 2 });
    pushBox(g, 0.12, 0.10, 0.16, -0.34, 0.63, 0.08, C.hv);
    pushBox(g, 0.06, 0.06, 0.08, -0.34, 0.60, -0.12, C.aluDark);
    for (const sx of [-0.48, -0.20]) {
      pushBox(g, 0.10, 0.14, 0.08, sx, 0.25, 0.20, C.motorDark);
      pushBox(g, 0.10, 0.14, 0.08, sx, 0.25, -0.20, C.motorDark);
    }
    pushBox(g, 0.34, 0.05, 0.42, -0.34, 0.15, 0, C.aluDark);
  }
  function duInverter(g) {
    pushBox(g, 0.48, 0.045, 0.44, -0.30, 0.575, 0, C.alu);
    pushBox(g, 0.46, 0.20, 0.42, -0.30, 0.70, 0, C.motorDark);
    for (let k = 0; k < 5; k++) pushBox(g, 0.38, 0.035, 0.03, -0.30, 0.82, -0.14 + k * 0.07, C.motor);
    pushBox(g, 0.10, 0.08, 0.11, -0.48, 0.83, 0.10, C.hv);
    pushBox(g, 0.10, 0.08, 0.11, -0.48, 0.83, -0.10, C.hv);
    pushBox(g, 0.07, 0.07, 0.10, -0.12, 0.80, -0.12, C.coolant);
    pushBox(g, 0.07, 0.07, 0.10, -0.12, 0.80, 0.12, C.coolant);
    pushBox(g, 0.20, 0.02, 0.12, -0.28, 0.81, 0.13, C.orangeDeep);
    pushBox(g, 0.16, 0.02, 0.10, -0.28, 0.81, -0.13, C.white);
  }
  function duReducer(g) {
    pushBox(g, 0.50, 0.18, 0.48, 0.34, 0.19, 0, C.aluDark);        // mounting cradle on pallet
    pushBox(g, 0.46, 0.44, 0.44, 0.34, 0.40, 0, C.gear);
    pushBox(g, 0.40, 0.05, 0.48, 0.34, 0.42, 0, C.aluDark);
    pushBox(g, 0.36, 0.05, 0.48, 0.34, 0.28, 0, C.aluDark);
    pushBox(g, 0.38, 0.04, 0.46, 0.34, 0.55, 0, C.aluDark);
    pushBox(g, 0.10, 0.30, 0.30, 0.05, 0.40, 0, C.motorDark);
    pushCyl(g, 0.13, 0.14, 0.10, 14, 0.62, 0.40, 0, C.aluDark, { rz: Math.PI / 2 });
    pushCyl(g, 0.075, 0.065, 0.10, 12, 0.685, 0.40, 0, C.steel, { rz: Math.PI / 2 });
    for (const sz of [-0.28, 0.28]) {
      pushCyl(g, 0.07, 0.065, 0.22, 10, 0.34, 0.40, sz, C.rubber, { rx: Math.PI / 2 });
      pushCyl(g, 0.085, 0.085, 0.06, 10, 0.34, 0.40, sz + Math.sign(sz) * 0.13, C.aluDark, { rx: Math.PI / 2 });
    }
    pushBox(g, 0.12, 0.07, 0.14, 0.34, 0.64, 0.10, C.hv);
    for (const sx of [0.22, 0.46]) for (const sz of [-0.17, 0.17]) pushCyl(g, 0.035, 0.035, 0.06, 8, sx, 0.62, sz, C.steel);
  }
  function duTestTag(g) {
    pushBox(g, 0.05, 0.05, 0.03, -0.12, 0.82, 0.21, C.green);
    pushBox(g, 0.22, 0.10, 0.02, 0.52, 0.22, 0.42, C.green);
    pushBox(g, 0.16, 0.05, 0.02, 0.52, 0.22, 0.43, C.white);
    pushTube(g, [[-0.12, 0.80, 0.16], [-0.02, 0.72, 0.30], [0.14, 0.60, 0.40], [0.36, 0.46, 0.44]], 0.022, 5, C.rubber);
    pushBox(g, 0.12, 0.10, 0.14, 0.44, 0.36, -0.36, C.orangeDeep);
  }
  function buildDuGeos() {
    const g0 = []; duPallet(g0); duMotor(g0);
    const g1 = []; duPallet(g1); duMotor(g1); duInverter(g1);
    const g2 = []; duPallet(g2); duMotor(g2); duInverter(g2); duReducer(g2);
    const g3 = []; duPallet(g3); duMotor(g3); duInverter(g3); duReducer(g3); duTestTag(g3);
    return [mergeGeoms(g0), mergeGeoms(g1), mergeGeoms(g2), mergeGeoms(g3)];
  }

  /* robot arms: 2 moving joints (turret/upper arm + forearm/tool) */
  function buildRobotGeos() {
    const out = {};
    function make(tool) {
      const a = [];
      pushCyl(a, 0.27, 0.31, 0.30, 14, 0, 0.15, 0, C.orange);
      pushCyl(a, 0.20, 0.22, 0.14, 12, 0, 0.36, 0, C.orangeDeep);
      pushBox(a, 0.46, 0.20, 0.44, 0, 0.50, -0.04, C.orange);
      pushBox(a, 0.34, 0.74, 0.36, 0, 0.92, -0.06, C.orange);
      pushBox(a, 0.28, 0.30, 0.32, 0, 1.36, -0.02, C.orangeDeep);
      pushCyl(a, 0.16, 0.16, 0.44, 12, 0, 1.55, 0.02, C.machineDark, { rz: Math.PI / 2 });
      pushBox(a, 0.34, 0.12, 0.42, 0, 0.60, 0.22, C.orangeDeep);
      pushBox(a, 0.30, 0.18, 0.24, 0, 0.66, -0.34, C.dark);
      pushCyl(a, 0.09, 0.09, 0.22, 10, 0.22, 0.86, -0.10, C.dark, { rz: Math.PI / 2 });
      pushTube(a, [[0.15, 0.52, 0.20], [0.23, 0.92, 0.24], [0.18, 1.32, 0.18], [0.08, 1.52, 0.10]], 0.036, 5, C.rubber);
      pushTube(a, [[-0.16, 0.52, 0.22], [-0.22, 0.95, 0.26], [-0.15, 1.36, 0.18]], 0.03, 5, C.orangeDeep);
      const b = [];
      pushBox(b, 0.25, 0.29, 1.18, 0, 0, 0.61, C.orange);
      pushBox(b, 0.20, 0.23, 0.34, 0, 0, 1.28, C.orangeDeep);
      pushCyl(b, 0.12, 0.12, 0.28, 10, 0, 0.34, 0.86, C.dark, { rz: Math.PI / 2 });
      pushCyl(b, 0.085, 0.085, 0.18, 10, 0.16, 0.06, 0.96, C.dark, { rz: Math.PI / 2 });
      pushTube(b, [[0.15, 0.12, 0.08], [0.21, 0.28, 0.44], [0.16, 0.20, 0.90], [0.07, 0.03, 1.34]], 0.036, 5, C.rubber);
      pushTube(b, [[-0.14, 0.10, 0.12], [-0.20, 0.22, 0.56], [-0.14, 0.14, 1.02]], 0.03, 5, C.orangeDeep);
      if (tool === "grip") {
        pushBox(b, 0.22, 0.16, 0.22, 0, 0, 1.44, C.dark);
        pushBox(b, 0.48, 0.07, 0.10, 0, 0, 1.58, C.alu);
        pushBox(b, 0.08, 0.06, 0.30, -0.22, 0, 1.62, C.orangeDeep);
        pushBox(b, 0.08, 0.06, 0.30, 0.22, 0, 1.62, C.orangeDeep);
        pushCyl(b, 0.06, 0.06, 0.10, 8, 0, 0.08, 1.58, C.copper);
      } else if (tool === "vac") {
        pushBox(b, 0.24, 0.16, 0.22, 0, 0, 1.44, C.dark);
        pushBox(b, 0.86, 0.08, 0.60, 0, 0, 1.60, C.alu);
        pushBox(b, 0.10, 0.05, 0.10, 0, 0.06, 1.44, C.dark);
        for (const sx of [-0.32, 0.32]) for (const sz of [-0.20, 0.20]) pushCyl(b, 0.065, 0.085, 0.10, 8, sx, -0.06, 1.60 + sz, C.rubber);
        pushBox(b, 0.30, 0.10, 0.14, 0, 0.08, 1.42, C.orange);
      } else if (tool === "seal") {
        pushBox(b, 0.22, 0.18, 0.26, 0, 0, 1.44, C.dark);
        pushCyl(b, 0.065, 0.05, 0.40, 10, 0, -0.02, 1.68, C.alu, { rx: Math.PI / 2 });
        pushCyl(b, 0.038, 0.022, 0.18, 8, 0, -0.02, 1.94, C.copper, { rx: Math.PI / 2 });
        pushBox(b, 0.14, 0.14, 0.16, 0.13, 0.13, 1.40, C.orangeDeep);
        pushTube(b, [[0.12, 0.22, 1.34], [0.20, 0.32, 1.06], [0.18, 0.28, 0.70], [0.08, 0.12, 0.30]], 0.032, 5, C.rubber);
        pushTube(b, [[-0.10, 0.16, 1.30], [-0.18, 0.26, 1.02], [-0.14, 0.20, 0.68]], 0.022, 5, C.orangeDeep);
      } else {
        pushBox(b, 0.22, 0.18, 0.24, 0, 0, 1.42, C.dark);
        pushCyl(b, 0.075, 0.075, 0.22, 10, 0, 0, 1.58, C.steel, { rx: Math.PI / 2 });
        pushCyl(b, 0.115, 0.115, 0.12, 10, 0, 0, 1.70, C.orangeDeep, { rx: Math.PI / 2 });
        pushCyl(b, 0.045, 0.045, 0.18, 8, 0, 0, 1.84, C.steel, { rx: Math.PI / 2 });
        pushBox(b, 0.32, 0.10, 0.16, 0, 0.10, 1.46, C.orange);
        pushTube(b, [[0.12, 0.12, 1.34], [0.20, 0.26, 1.08], [0.14, 0.18, 0.72], [0.06, 0.10, 0.32]], 0.03, 5, C.rubber);
      }
      return { j1: mergeGeoms(a), j2: mergeGeoms(b) };
    }
    for (const t of ["grip", "vac", "seal", "nut"]) out[t] = make(t);
    return out;
  }

  /* BP-01 cantilever stacking gantry moving head (station-local, x=0 at centre) */
  function buildGantry1Geo() {
    const g = [];
    pushBox(g, 0.86, 0.40, 0.70, 0, 3.62, 7.75, C.machineDark);
    pushBox(g, 0.98, 0.10, 0.82, 0, 3.84, 7.75, C.orangeDeep);
    pushCyl(g, 0.10, 0.10, 0.38, 10, 0.50, 3.86, 7.75, C.orange, { rz: Math.PI / 2 });
    pushBox(g, 0.22, 0.16, 0.34, -0.52, 3.86, 7.75, C.steelDark);
    for (const sx of [-0.26, 0.26]) {
      pushBox(g, 0.10, 0.14, 2.92, sx, 3.44, 9.32, C.steel);
      pushBox(g, 0.16, 0.10, 0.30, sx, 3.44, 8.02, C.steelDark);
    }
    pushBox(g, 0.64, 0.10, 0.16, 0, 3.44, 10.74, C.steelDark);
    pushBox(g, 0.22, 1.20, 0.22, 0, 2.82, 10.72, C.steel);
    pushBox(g, 0.16, 0.60, 0.16, 0, 2.42, 10.72, C.alu);
    pushBox(g, 0.84, 0.12, 0.64, 0, 2.18, 10.72, C.orange);
    pushBox(g, 0.70, 0.07, 0.50, 0, 2.10, 10.72, C.machineDark);
    for (const sx of [-0.30, 0.30]) for (const sz of [-0.21, 0.21]) {
      pushCyl(g, 0.07, 0.085, 0.11, 8, sx, 2.08, 10.72 + sz, C.rubber);
    }
    /* carried cell pair under the suction head */
    for (const sx of [-0.24, 0.24]) cellModuleGeo(g, sx, 1.86, 10.72, 0.44, 0.42, 0.20);
    pushBox(g, 0.70, 0.05, 0.46, 0, 2.05, 10.72, C.aluDark);
    pushTube(g, [[-0.30, 3.78, 8.10], [-0.42, 3.60, 8.60], [-0.30, 3.48, 9.10]], 0.03, 5, C.rubber);
    pushTube(g, [[0.30, 3.86, 8.20], [0.46, 3.64, 8.72], [0.32, 3.50, 9.30]], 0.03, 5, C.rubber);
    return mergeGeoms(g);
  }

  /* BP-02 cantilever adhesive/sealant gantry head (station-local, x=0 at 3.2) */
  function buildGantry2Geo() {
    const g = [];
    const bz = 7.72;
    pushBox(g, 0.90, 0.40, 0.72, 0, 3.62, bz, C.machineDark);
    pushBox(g, 1.02, 0.10, 0.84, 0, 3.84, bz, C.orangeDeep);
    pushCyl(g, 0.10, 0.10, 0.40, 10, 0.56, 3.86, bz, C.orange, { rz: Math.PI / 2 });
    pushBox(g, 0.22, 0.16, 0.34, -0.58, 3.86, bz, C.steelDark);
    for (const sx of [-0.28, 0.28]) {
      pushBox(g, 0.10, 0.14, 3.04, sx, 3.44, 9.24, C.steel);
      pushBox(g, 0.16, 0.10, 0.30, sx, 3.44, 7.96, C.steelDark);
    }
    pushBox(g, 0.68, 0.10, 0.16, 0, 3.44, 10.74, C.steelDark);
    pushBox(g, 0.36, 0.40, 0.52, 0, 3.26, 10.72, C.machineDark);
    pushBox(g, 0.30, 0.12, 0.44, 0, 3.04, 10.72, C.orange);
    for (const sx of [-0.34, 0.34]) {
      pushCyl(g, 0.075, 0.06, 0.86, 10, sx, 2.70, 10.72, C.alu);
      pushCyl(g, 0.045, 0.024, 0.26, 8, sx, 2.14, 10.72, C.copper);
      pushCyl(g, 0.10, 0.10, 0.10, 10, sx, 2.32, 10.72, C.orangeDeep);
      pushCyl(g, 0.085, 0.085, 0.12, 10, sx, 3.06, 10.72, C.orangeDeep);
      pushTube(g, [[sx, 3.20, 10.70], [sx * 1.2, 3.34, 10.30], [sx * 1.1, 3.40, 9.80]], 0.028, 5, C.rubber);
    }
    pushBox(g, 0.28, 0.18, 0.26, 0, 3.16, 10.34, C.dark);       // vision camera
    pushCyl(g, 0.09, 0.09, 0.06, 10, 0, 3.04, 10.34, C.led, { rx: Math.PI / 2 });
    pushBox(g, 0.74, 0.06, 0.42, 0, 3.12, 10.72, C.aluDark);
    pushTube(g, [[-0.34, 3.78, 8.05], [-0.46, 3.58, 8.64], [-0.34, 3.46, 9.16]], 0.032, 5, C.rubber);
    pushTube(g, [[0.34, 3.86, 8.12], [0.50, 3.62, 8.78], [0.36, 3.48, 9.36]], 0.032, 5, C.rubber);
    return mergeGeoms(g);
  }

  /* BP-03 descending HV test probes (geometry in world coords, origin (8.8,0,10.7)) */
  function buildProbeGeo() {
    const g = [];
    for (const px of [-0.45, 0.45]) {
      pushCyl(g, 0.036, 0.036, 1.86, 10, 8.8 + px, 2.52, 10.7, C.steel);
      pushCyl(g, 0.062, 0.062, 0.16, 10, 8.8 + px, 1.86, 10.7, C.aluDark);
      pushCyl(g, 0.075, 0.075, 0.14, 10, 8.8 + px, 1.68, 10.7, C.rubber);
      pushCyl(g, 0.045, 0.028, 0.18, 10, 8.8 + px, 1.55, 10.7, C.copper);
      pushBox(g, 0.16, 0.05, 0.16, 8.8 + px, 1.84, 10.7, C.orangeDeep);
    }
    pushBox(g, 1.16, 0.10, 0.16, 8.8, 3.28, 10.7, C.aluDark);
    pushBox(g, 0.30, 0.14, 0.22, 8.8, 3.06, 10.7, C.dark);
    pushTube(g, [[8.56, 3.24, 10.7], [8.38, 3.02, 10.76], [8.36, 2.78, 10.74]], 0.026, 5, C.rubber);
    pushTube(g, [[9.04, 3.24, 10.7], [9.22, 3.02, 10.76], [9.24, 2.78, 10.74]], 0.026, 5, C.rubber);
    return mergeGeoms(g);
  }

  /* DU spin-test coupling (origin (7.35, 0.98, 26.45), spins around z) */
  function buildSpinGeo() {
    const g = [];
    pushCyl(g, 0.13, 0.13, 0.30, 14, 0, 0, 0, C.alu, { rx: Math.PI / 2 });
    pushCyl(g, 0.095, 0.095, 0.12, 12, 0, 0, 0.20, C.orangeDeep, { rx: Math.PI / 2 });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      pushBox(g, 0.07, 0.12, 0.20, Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0.06, C.steel);
    }
    pushBox(g, 0.05, 0.30, 0.04, 0, 0, -0.14, C.yellow);
    return mergeGeoms(g);
  }

  /* ===============================================================
     CHG-01 charging car — procedural Model-3-class fastback (FALLBACK)
     Used only when the assembly hero car (window.DF_CAR) is unavailable;
     in normal 3.0 boot the CHG cars reuse assembly's stage-13 Model 3.
     ---------------------------------------------------------------
     A smooth lofted body shell (superellipse sections swept along x),
     a lofted dark glasshouse, body-colour roof rails + C-pillar sails,
     lathe tyres / aero rims with real wheel arches, wrap-around head
     and tail lamps, rounded bumpers + integrated intake / diffuser.
     Everything is merged into 2 geometry sets shared by both charging cars:
     paint (MAT.paintBody[colour]) + dark/trim/glass (matEVDark, vertex-coloured).
     =============================================================== */
  const CAR = {
    CZ: 34.9,
    WHEEL_X: 1.44, WHEEL_Z: 0.785, WHEEL_R: 0.345, WHEEL_W: 0.25,
    /* local charge-port centre (rear-left quarter, left = -z for +x heading) */
    PORT: { x: -1.95, y: 0.86, z: -0.905 },
  };

  /* ---- key profiles (x, value), smooth-step interpolated ---- */
  /* body top centreline: nose → hood → beltline → rear deck → ducktail */
  const CAR_TOP = [
    [-2.345, 0.900], [-2.325, 0.928], [-2.285, 0.956], [-2.230, 0.978], [-2.160, 0.995],
    [-2.080, 1.000], [-2.000, 0.988], [-1.900, 0.962], [-1.760, 0.948], [-1.500, 0.941],
    [-1.000, 0.932], [-0.500, 0.924], [0.000, 0.920], [0.500, 0.927], [0.900, 0.940],
    [1.060, 0.952], [1.300, 0.970], [1.600, 0.983], [1.860, 0.979], [2.020, 0.960],
    [2.140, 0.924], [2.240, 0.884], [2.310, 0.834], [2.345, 0.775],
  ];
  /* painted side lower edge: bumpers + rocker + wheel-arch cut-outs (x = ±1.44) */
  const CAR_BOT = [
    [-2.345, 0.500], [-2.320, 0.458], [-2.270, 0.412], [-2.200, 0.386], [-2.100, 0.372],
    [-2.000, 0.372], [-1.940, 0.382], [-1.880, 0.440], [-1.820, 0.600], [-1.740, 0.690],
    [-1.600, 0.722], [-1.440, 0.728], [-1.280, 0.722], [-1.140, 0.690], [-1.060, 0.600],
    [-1.000, 0.430], [-0.940, 0.360], [-0.800, 0.345], [-0.400, 0.340], [0.000, 0.340],
    [0.400, 0.340], [0.800, 0.345], [0.940, 0.360], [1.000, 0.430], [1.060, 0.600],
    [1.140, 0.690], [1.280, 0.722], [1.440, 0.728], [1.600, 0.722], [1.740, 0.690],
    [1.820, 0.600], [1.880, 0.440], [1.940, 0.382], [2.000, 0.372], [2.100, 0.372],
    [2.200, 0.386], [2.270, 0.412], [2.320, 0.458], [2.345, 0.500],
  ];
  /* max half-width at the shoulder */
  const CAR_HW = [
    [-2.345, 0.660], [-2.320, 0.740], [-2.285, 0.790], [-2.230, 0.840], [-2.160, 0.884],
    [-2.060, 0.912], [-1.900, 0.928], [-1.700, 0.936], [-1.440, 0.940], [-1.200, 0.935],
    [-0.900, 0.922], [-0.400, 0.912], [0.000, 0.910], [0.400, 0.912], [0.900, 0.922],
    [1.200, 0.935], [1.440, 0.940], [1.700, 0.936], [1.900, 0.928], [2.060, 0.912],
    [2.180, 0.885], [2.260, 0.840], [2.310, 0.780], [2.345, 0.640],
  ];
  /* bottom-edge tuck factor (0.86 rocker/bumpers, ~0.97 wheel-arch lips) */
  const CAR_EDGE = [
    [-2.345, 0.88], [-2.200, 0.86], [-1.940, 0.86], [-1.860, 0.86], [-1.800, 0.93],
    [-1.700, 0.96], [-1.440, 0.97], [-1.180, 0.96], [-1.080, 0.93], [-1.000, 0.86],
    [1.000, 0.86], [1.080, 0.93], [1.180, 0.96], [1.440, 0.97], [1.700, 0.96],
    [1.800, 0.93], [1.860, 0.86], [1.940, 0.86], [2.200, 0.86], [2.345, 0.88],
  ];
  /* half cross-section (v = 0..1 bottom → top centre, wn = half-width factor) */
  const CAR_SEC = [
    [0.00, 0.86], [0.14, 0.97], [0.32, 1.00], [0.55, 1.00], [0.74, 0.985],
    [0.86, 0.94], [0.93, 0.85], [0.975, 0.66], [1.00, 0.00],
  ];
  const CAR_XS = [
    -2.345, -2.31, -2.265, -2.21, -2.14, -2.06, -1.97, -1.88, -1.80, -1.73, -1.65, -1.56,
    -1.45, -1.34, -1.22, -1.12, -1.06, -1.00, -0.93, -0.80, -0.62, -0.42, -0.22, -0.02,
    0.18, 0.40, 0.62, 0.80, 0.93, 1.00, 1.06, 1.12, 1.22, 1.34, 1.45, 1.56, 1.65, 1.73,
    1.80, 1.88, 1.94, 2.00, 2.07, 2.14, 2.21, 2.27, 2.31, 2.335, 2.345,
  ];

  /* glasshouse (fastback canopy) */
  const CAN_TOP = [
    [-1.98, 0.955], [-1.92, 0.995], [-1.82, 1.035], [-1.68, 1.100], [-1.52, 1.190],
    [-1.36, 1.285], [-1.20, 1.365], [-1.05, 1.420], [-0.88, 1.452], [-0.60, 1.468],
    [-0.25, 1.476], [0.10, 1.468], [0.36, 1.448], [0.58, 1.400], [0.78, 1.320],
    [0.95, 1.210], [1.08, 1.090], [1.16, 1.000], [1.20, 0.945],
  ];
  const CAN_BASE = [
    [-1.98, 0.880], [-1.86, 0.855], [-1.60, 0.845], [-1.00, 0.840], [-0.30, 0.840],
    [0.30, 0.840], [0.80, 0.850], [1.05, 0.875], [1.20, 0.910],
  ];
  const CAN_WB = [
    [-1.98, 0.660], [-1.90, 0.710], [-1.72, 0.765], [-1.50, 0.795], [-1.20, 0.815],
    [-0.80, 0.830], [-0.30, 0.835], [0.20, 0.835], [0.60, 0.825], [0.90, 0.800],
    [1.10, 0.740], [1.20, 0.680],
  ];
  const CAN_SEC = [[0.00, 1.00], [0.22, 1.00], [0.46, 0.955], [0.68, 0.86], [0.84, 0.70], [0.94, 0.46], [1.00, 0.00]];
  const CAN_XS = [
    -1.98, -1.93, -1.86, -1.76, -1.64, -1.50, -1.35, -1.19, -1.03, -0.86, -0.68, -0.49,
    -0.30, -0.10, 0.10, 0.30, 0.49, 0.67, 0.84, 0.98, 1.09, 1.16, 1.20,
  ];

  /* wheel lathe profiles: [radius, axial] (axial + = outboard) */
  const TYRE_PROFILE = [
    [0.228, -0.125], [0.272, -0.122], [0.316, -0.112], [0.338, -0.086], [0.348, -0.046],
    [0.348, 0.046], [0.338, 0.086], [0.316, 0.112], [0.272, 0.122], [0.228, 0.125],
  ];
  const RIM_PROFILE = [
    [0.000, -0.055], [0.205, -0.055], [0.226, -0.030], [0.230, 0.085], [0.222, 0.112],
    [0.202, 0.128], [0.080, 0.128], [0.058, 0.114], [0.000, 0.114],
  ];

  function keySmooth(keys, x) {
    const n = keys.length;
    if (x <= keys[0][0]) return keys[0][1];
    if (x >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (i < n - 2 && x > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1];
    const u = clamp((x - a[0]) / (b[0] - a[0] || 1e-6), 0, 1);
    const s = u * u * (3 - 2 * u);
    return a[1] + (b[1] - a[1]) * s;
  }
  function secWn(tab, v) {
    if (v <= tab[0][0]) return tab[0][1];
    const n = tab.length;
    if (v >= tab[n - 1][0]) return tab[n - 1][1];
    for (let i = 0; i < n - 1; i++) {
      if (v <= tab[i + 1][0]) {
        const a = tab[i], b = tab[i + 1];
        const u = clamp((v - a[0]) / (b[0] - a[0] || 1e-6), 0, 1);
        const s = u * u * (3 - 2 * u);
        return a[1] + (b[1] - a[1]) * s;
      }
    }
    return tab[n - 1][1];
  }

  /* body cross-section at x: ring from bottom-left (-z) over the top to bottom-right (+z) */
  function carBodySection(x) {
    const yt = keySmooth(CAR_TOP, x), yb = keySmooth(CAR_BOT, x);
    const wm = keySmooth(CAR_HW, x), f = keySmooth(CAR_EDGE, x);
    const wb = wm * f, h = Math.max(0.04, yt - yb);
    const half = [];
    for (let j = 0; j < CAR_SEC.length; j++) {
      const v = CAR_SEC[j][0], wn = CAR_SEC[j][1];
      half.push([x, yb + v * h, j === 0 ? wb : wn * wm]);
    }
    const ring = [];
    for (let j = 0; j < half.length - 1; j++) ring.push([x, half[j][1], -half[j][2]]);
    ring.push([x, half[half.length - 1][1], 0]);
    for (let j = half.length - 2; j >= 0; j--) ring.push([x, half[j][1], half[j][2]]);
    return ring;
  }
  /* half width (z) of the body surface at (x, y) on the +z side */
  function carBodyZ(x, y) {
    const ring = carBodySection(x), N = ring.length, mid = (N - 1) / 2;
    if (y <= ring[0][1]) return ring[0][2];
    if (y >= ring[mid][1]) return 0;
    for (let i = N - 1; i > mid; i--) {
      const a = ring[i], b = ring[i - 1];
      if (y >= a[1] && y <= b[1]) {
        const t = (y - a[1]) / Math.max(1e-6, b[1] - a[1]);
        return a[2] + (b[2] - a[2]) * t;
      }
    }
    return 0;
  }
  /* top-surface y at (x, |z|) */
  function carTopY(x, zabs) {
    const ring = carBodySection(x), N = ring.length, mid = (N - 1) / 2;
    const za = Math.abs(zabs);
    for (let i = mid; i < mid + 4; i++) {
      const a = ring[i], b = ring[i + 1];
      if (za >= a[2] && za <= b[2]) {
        const t = (za - a[2]) / Math.max(1e-6, b[2] - a[2]);
        return a[1] + (b[1] - a[1]) * t;
      }
    }
    return ring[0][1];
  }
  /* rear-most body x at (y, |z|) */
  function carRearX(y, zabs) {
    const za = Math.abs(zabs);
    for (let x = -2.345; x <= -1.60; x += 0.008) {
      const yt = keySmooth(CAR_TOP, x), yb = keySmooth(CAR_BOT, x);
      if (y < yb || y > yt) continue;
      if (carBodyZ(x, y) >= za) return x;
    }
    return -2.345;
  }
  /* front-most body x at (y, |z|) */
  function carFrontX(y, zabs) {
    const za = Math.abs(zabs);
    for (let x = 2.345; x >= 1.55; x -= 0.008) {
      const yt = keySmooth(CAR_TOP, x), yb = keySmooth(CAR_BOT, x);
      if (y < yb || y > yt) continue;
      if (carBodyZ(x, y) >= za) return x;
    }
    return 2.345;
  }
  /* y of the canopy surface at (x, |z|) */
  function carCanopyY(x, zabs) {
    const ring = carCanopySection(x), N = ring.length, mid = (N - 1) / 2;
    const za = Math.abs(zabs);
    for (let i = mid; i < N - 1; i++) {
      const a = ring[i], b = ring[i + 1];
      if (za >= a[2] && za <= b[2]) {
        const t = (za - a[2]) / Math.max(1e-6, b[2] - a[2]);
        return a[1] + (b[1] - a[1]) * t;
      }
    }
    return ring[0][1];
  }
  /* canopy ring at x (dark glasshouse) */
  function carCanopySection(x) {
    const yt = keySmooth(CAN_TOP, x), yb = keySmooth(CAN_BASE, x), wb = keySmooth(CAN_WB, x);
    const h = Math.max(0.03, yt - yb);
    const half = [];
    for (let j = 0; j < CAN_SEC.length; j++) {
      const v = CAN_SEC[j][0], wn = CAN_SEC[j][1];
      half.push([x, yb + v * h, wn * wb]);
    }
    const ring = [];
    for (let j = 0; j < half.length - 1; j++) ring.push([x, half[j][1], -half[j][2]]);
    ring.push([x, half[half.length - 1][1], 0]);
    for (let j = half.length - 2; j >= 0; j--) ring.push([x, half[j][1], half[j][2]]);
    return ring;
  }
  function carCanopyPoint(x, v, sgn) {
    const yt = keySmooth(CAN_TOP, x), yb = keySmooth(CAN_BASE, x), wb = keySmooth(CAN_WB, x);
    const h = Math.max(0.03, yt - yb);
    return [x, yb + v * h, sgn * secWn(CAN_SEC, v) * wb];
  }

  /* ---- generic lofted / gridded surface helpers (indexed, smooth normals) ---- */
  function orientOutward(geo, cx, cy, cz) {
    geo.computeVertexNormals();
    const pos = geo.attributes.position, nor = geo.attributes.normal;
    let dot = 0;
    const step = Math.max(1, Math.floor(pos.count / 90));
    for (let i = 0; i < pos.count; i += step) {
      dot += (pos.getX(i) - cx) * nor.getX(i) + (pos.getY(i) - cy) * nor.getY(i) + (pos.getZ(i) - cz) * nor.getZ(i);
    }
    if (dot < 0 && geo.index) {
      const a = geo.index.array;
      for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; }
      geo.index.needsUpdate = true;
      geo.computeVertexNormals();
    }
    return geo;
  }
  function loftGeo(rings, capStart, capEnd) {
    const nr = rings.length, np = rings[0].length;
    const pos = [];
    for (let i = 0; i < nr; i++) for (let j = 0; j < np; j++) { const p = rings[i][j]; pos.push(p[0], p[1], p[2]); }
    const idx = [];
    for (let i = 0; i < nr - 1; i++) for (let j = 0; j < np - 1; j++) {
      const a = i * np + j, b = a + 1, c = (i + 1) * np + j, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    function cap(ri, front) {
      const base = pos.length / 3;
      let cx = 0, cy = 0, cz = 0;
      for (let j = 0; j < np; j++) { const p = rings[ri][j]; cx += p[0]; cy += p[1]; cz += p[2]; }
      pos.push(cx / np, cy / np, cz / np);
      for (let j = 0; j < np; j++) {
        const a = ri * np + j, b = ri * np + ((j + 1) % np);
        if (front) idx.push(base, a, b); else idx.push(base, b, a);
      }
    }
    if (capStart) cap(0, false);
    if (capEnd) cap(nr - 1, true);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  function gridGeo(nu, nv, fn) {
    const pos = [], idx = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = fn(i / nu, j / nv); pos.push(p[0], p[1], p[2]); }
    const w = nv + 1;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * w + j, b = a + 1, c = (i + 1) * w + j, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  const CAR_CENTER = [0, 0.62, 0];
  function rawLoft(list, rings, capStart, capEnd, center) {
    const g = loftGeo(rings, capStart, capEnd);
    orientOutward(g, center ? center[0] : CAR_CENTER[0], center ? center[1] : CAR_CENTER[1], center ? center[2] : CAR_CENTER[2]);
    list.push(g);
    return g;
  }
  function pushLoft(list, rings, hex, capStart, capEnd, center) {
    let g = loftGeo(rings, capStart, capEnd);
    orientOutward(g, center ? center[0] : CAR_CENTER[0], center ? center[1] : CAR_CENTER[1], center ? center[2] : CAR_CENTER[2]);
    g = colorize(g, hex);
    list.push(g);
    return g;
  }
  function rawGrid(list, nu, nv, fn, center) {
    const g = gridGeo(nu, nv, fn);
    orientOutward(g, center ? center[0] : CAR_CENTER[0], center ? center[1] : CAR_CENTER[1], center ? center[2] : CAR_CENTER[2]);
    list.push(g);
    return g;
  }
  function pushGrid(list, nu, nv, fn, hex, center) {
    let g = gridGeo(nu, nv, fn);
    orientOutward(g, center ? center[0] : CAR_CENTER[0], center ? center[1] : CAR_CENTER[1], center ? center[2] : CAR_CENTER[2]);
    g = colorize(g, hex);
    list.push(g);
    return g;
  }
  /* lathe a [radius, axial] profile around the z axis at (wx, wy, wz); sgn=+1 outboard +z */
  function pushLathe(list, prof, seg, wx, wy, wz, sgn, hex) {
    const pts = prof.map((p) => new T.Vector2(Math.max(0.0002, p[0]), p[1] * sgn));
    let g = new T.LatheGeometry(pts, seg || 16);
    g.rotateX(Math.PI / 2);
    g.computeVertexNormals();
    orientOutward(g, 0, 0, 0);
    g = colorize(g, hex);
    g.translate(wx, wy, wz);
    list.push(g);
    return g;
  }
  function pushCarWheel(D, wx, wz) {
    const sgn = Math.sign(wz), wy = CAR.WHEEL_R;
    pushLathe(D, TYRE_PROFILE, 16, wx, wy, wz, sgn, C.tire);
    pushLathe(D, RIM_PROFILE, 14, wx, wy, wz, sgn, C.aluDark);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.31;
      pushBox(D, 0.186, 0.040, 0.020, wx + Math.cos(a) * 0.122, wy + Math.sin(a) * 0.122, wz + sgn * 0.128, C.rim, { rz: a });
    }
    pushCyl(D, 0.064, 0.058, 0.036, 10, wx, wy, wz + sgn * 0.133, C.alu, { rx: Math.PI / 2 });
    pushCyl(D, 0.030, 0.030, 0.042, 8, wx, wy, wz + sgn * 0.138, C.dark, { rx: Math.PI / 2 });
  }
  /* closed rounded lower-bumper loft (front or rear lip) */
  function lipRing(x, yc, hh, ww) {
    const pts = [];
    const N = 12;
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2;
      pts.push([x, yc + Math.sin(a) * hh, Math.cos(a) * ww]);
    }
    return pts;
  }

  /* Model-3-class fastback for the CHG stalls: paint geos + dark vertex-coloured geo */
  function buildChgCarGeos() {
    const P = [], D = [];

    /* ---------- 1 · body shell (paint) ---------- */
    const bodyRings = CAR_XS.map((x) => carBodySection(x));
    rawLoft(P, bodyRings, true, true, [0, 0.62, 0]);

    /* ---------- 2 · glasshouse (dark glass canopy) ---------- */
    const canRings = CAN_XS.map((x) => carCanopySection(x));
    pushLoft(D, canRings, C.carGlass, true, true, [0, 0.9, 0]);

    /* ---------- 3 · body-colour roof rails + C-pillar sails ---------- */
    for (const sgn of [-1, 1]) {
      /* roof rail along the canopy shoulder */
      rawGrid(P, 9, 3, (u, v) => {
        const x = -1.10 + u * 1.52;
        const vv = v < 0.5 ? 0.68 + v * 0.04 : 0.82 + (v - 0.5) * 0.04;
        const off = (v < 0.01 || v > 0.99) ? 0.002 : 0.007;
        const p = carCanopyPoint(x, vv, 1);
        return [p[0], p[1] + off * 0.8, p[2] * sgn + sgn * off * 0.6];
      }, [0, 0.9, 0]);
      /* C-pillar sail: paint panel from the canopy mid-line down to the beltline */
      rawGrid(P, 8, 4, (u, v) => {
        const x = -1.93 + u * 0.82;
        const T = carCanopyPoint(x, 0.68, 1);
        const yO = 0.888;
        const zO = carBodyZ(x, yO);
        const sv = v * v * (3 - 2 * v);
        const z = (T[2] + (zO - T[2]) * sv) + 0.012;
        const y = (T[1] + (yO - T[1]) * v) + 0.042 * Math.sin(Math.PI * v) + 0.008;
        return [x, y, z * sgn];
      }, [0, 0.9, 0]);
    }

    /* ---------- 4 · wheels, arches, underbody, rocker trim ---------- */
    for (const wx of [CAR.WHEEL_X, -CAR.WHEEL_X]) for (const wz of [CAR.WHEEL_Z, -CAR.WHEEL_Z]) pushCarWheel(D, wx, wz);
    for (const wx of [CAR.WHEEL_X, -CAR.WHEEL_X]) for (const sgn of [-1, 1]) {
      /* dark arch liner arc around the top of the tyre */
      pushGrid(D, 8, 2, (u, v) => {
        const th = u * Math.PI;
        const r = 0.378;
        return [wx + Math.cos(th) * r, 0.345 + Math.sin(th) * r, sgn * (0.575 + v * 0.315)];
      }, C.carTrim, [wx, 0.40, sgn * 0.72]);
      /* inboard wheel-well wall */
      pushBox(D, 0.88, 0.56, 0.06, wx, 0.46, sgn * 0.61, C.carTrim);
    }
    pushBox(D, 3.86, 0.13, 1.52, 0, 0.285, 0, C.carTrim);           // underbody tray
    for (const sgn of [-1, 1]) {
      /* rocker sill trim between the wheels */
      pushBox(D, 1.94, 0.075, 0.07, 0, 0.315, sgn * 0.825, C.carTrim);
      pushBox(D, 1.86, 0.04, 0.10, 0, 0.395, sgn * 0.878, C.carTrim);
    }

    /* ---------- 5 · front end: rounded lip, intake, air curtains, swept lamps ---------- */
    /* dark lower front lip / valance wrapping under the painted bumper */
    const LIP_F = [[1.90, 0.900], [2.00, 0.875], [2.10, 0.830], [2.20, 0.775], [2.27, 0.700], [2.32, 0.620], [2.345, 0.500]];
    pushLoft(D, LIP_F.map(([x, ww]) => lipRing(x, 0.352, 0.126, ww)), C.carTrim, true, true, [0, 0.35, 0]);
    /* black centre intake + slats (integrated into the lip) */
    pushBox(D, 0.032, 0.110, 0.62, 2.348, 0.352, 0, C.dark);
    for (let k = 0; k < 3; k++) pushBox(D, 0.024, 0.012, 0.56, 2.364, 0.318 + k * 0.036, 0, C.carTrim);
    pushBox(D, 0.04, 0.16, 0.05, 2.345, 0.36, 0.34, C.carTrim);
    pushBox(D, 0.04, 0.16, 0.05, 2.345, 0.36, -0.34, C.carTrim);
    /* front splitter blade */
    pushBox(D, 0.46, 0.028, 1.44, 2.12, 0.205, 0, C.carTrim);
    /* vertical air curtains at the bumper corners */
    for (const sgn of [-1, 1]) {
      pushGrid(D, 2, 2, (u, v) => {
        const y = 0.315 + v * 0.135;
        const x = 2.295 + u * 0.05 - v * 0.03;
        const z = sgn * (0.615 + u * 0.035);
        return [x, y, z];
      }, C.dark, [0, 0.6, 0]);
    }
    /* swept-back wrap-around headlights + LED signature (hug the real front/corner contour) */
    for (const sgn of [-1, 1]) {
      const hl = (u, v, hmul, off, yOff) => {
        const yc = 0.800 + 0.050 * smooth(0.05, 1, u) + (yOff || 0);
        const h = (0.021 + 0.031 * Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.88))) * (hmul || 1);
        const y = yc + (v - 0.5) * 2 * h;
        let x, z;
        if (u <= 0.82) {
          z = 0.455 + (u / 0.82) * 0.445;
          x = carFrontX(y, z) + off;
          z += off;
        } else {
          const uu = (u - 0.82) / 0.18;
          const x0 = carFrontX(y, 0.900) + off;
          x = x0 - uu * 0.155;
          z = carBodyZ(x, y) + off;
        }
        return [x, y, sgn * z];
      };
      /* dark housing blade */
      pushGrid(D, 13, 2, (u, v) => hl(u, v, 1, 0.014, 0), C.carTrim, [0, 0.8, 0]);
      /* bright LED blade filling most of the housing */
      pushGrid(D, 12, 1, (u, v) => hl(0.03 + u * 0.93, v, 0.56, 0.030, 0.002), C.headHot, [0, 0.8, 0]);
      /* two projector lenses in the inner section, facing forward */
      for (const zz of [0.575, 0.690]) {
        const yy = 0.789;
        const xx = carFrontX(yy, zz) + 0.038;
        pushCyl(D, 0.036, 0.036, 0.016, 12, xx, yy, sgn * (zz + 0.014), C.aluDark, { rz: Math.PI / 2 });
        pushCyl(D, 0.021, 0.021, 0.020, 10, xx + 0.006, yy, sgn * (zz + 0.014), C.headHot, { rz: Math.PI / 2 });
      }
    }

    /* ---------- 6 · rear end: ducktail already in body; through + C-hook lamps, lip, diffuser ---------- */
    /* dark lower rear lip / diffuser surround */
    const LIP_R = [[-2.345, 0.500], [-2.32, 0.620], [-2.27, 0.700], [-2.20, 0.775], [-2.10, 0.830], [-2.00, 0.875], [-1.92, 0.900]];
    pushLoft(D, LIP_R.map(([x, ww]) => lipRing(x, 0.352, 0.126, ww)), C.carTrim, true, true, [0, 0.35, 0]);
    /* diffuser fins */
    for (const zf of [-0.32, -0.16, 0, 0.16, 0.32]) {
      pushBox(D, 0.38, 0.100, 0.022, -2.14, 0.266, zf, C.carTrim);
    }
    pushBox(D, 0.44, 0.026, 0.92, -2.11, 0.214, 0, C.carTrim);
    /* red bumper reflectors at the corners */
    for (const sgn of [-1, 1]) {
      const y = 0.545, z = 0.60;
      const x = carRearX(y, z) - 0.012;
      pushBox(D, 0.022, 0.085, 0.045, x, y, sgn * z, C.tailHot);
    }
    /* ----- tail lamp: wide through bar + C-hook corner wrap on the rear fenders ----- */
    {
      /* through bar across the full tail, wrapping round both corners */
      pushGrid(D, 20, 2, (u, v) => {
        const z0 = (u - 0.5) * 2 * 0.78;
        const au = Math.abs(z0) / 0.78;
        const yc = 0.874 + 0.016 * au * au;
        const h = 0.040 + 0.007 * au * au;
        const y = yc + (v - 0.5) * 2 * h;
        const zf = z0 + Math.sign(z0 || 1) * 0.018 * smooth(0.6, 1.0, au);
        return [carRearX(y, Math.abs(z0)) - 0.018, y, zf];
      }, C.tailLens, [0, 0.85, 0]);
      /* bright LED line inside the bar */
      pushGrid(D, 18, 1, (u, v) => {
        const z0 = (u - 0.5) * 2 * 0.70;
        const au = Math.abs(z0) / 0.70;
        const yc = 0.877 + 0.014 * au * au;
        const y = yc + (v - 0.5) * 0.028;
        const zf = z0 + Math.sign(z0 || 1) * 0.018 * smooth(0.6, 1.0, au);
        return [carRearX(y, Math.abs(z0)) - 0.030, y, zf];
      }, C.tailHot, [0, 0.85, 0]);
      for (const sgn of [-1, 1]) {
        /* corner strip wrapping from the bar end around onto the fender */
        pushGrid(D, 4, 5, (u, v) => {
          const y = 0.836 + v * 0.102;
          const x = carRearX(y, 0.78) - 0.016 + u * 0.085;
          return [x, y, sgn * (carBodyZ(x, y) + 0.018)];
        }, C.tailLens, [0, 0.85, 0]);
        /* C-hook top arm */
        pushGrid(D, 6, 2, (u, v) => {
          const x = -2.17 + u * 0.34;
          const yc = 0.910 + 0.003 * u;
          const h = 0.018 - 0.006 * u;
          const y = yc + (v - 0.5) * 2 * h;
          return [x, y, sgn * (carBodyZ(x, y) + 0.018)];
        }, C.tailLens, [0, 0.85, 0]);
        /* C-hook bottom arm */
        pushGrid(D, 7, 2, (u, v) => {
          const x = -2.21 + u * 0.50;
          const yc = 0.842 + 0.004 * u;
          const h = 0.018 - 0.006 * u;
          const y = yc + (v - 0.5) * 2 * h;
          return [x, y, sgn * (carBodyZ(x, y) + 0.018)];
        }, C.tailLens, [0, 0.85, 0]);
        /* LED tips along both arms */
        pushGrid(D, 6, 1, (u, v) => {
          const x = -2.12 + u * 0.24;
          const yc = 0.910 + 0.003 * u;
          const y = yc + (v - 0.5) * 0.010;
          return [x, y, sgn * (carBodyZ(x, y) + 0.029)];
        }, C.tailHot, [0, 0.85, 0]);
        pushGrid(D, 7, 1, (u, v) => {
          const x = -2.13 + u * 0.36;
          const yc = 0.842 + 0.004 * u;
          const y = yc + (v - 0.5) * 0.010;
          return [x, y, sgn * (carBodyZ(x, y) + 0.029)];
        }, C.tailHot, [0, 0.85, 0]);
      }
    }

    /* ---------- 7 · charge port, flap, plate, badge, wipers, mirrors, handles, seams, fin ---------- */
    /* charge port recess + open flap on the rear-left quarter (left = -z) */
    pushBox(D, 0.20, 0.17, 0.035, CAR.PORT.x, CAR.PORT.y, -0.895, C.dark);
    pushBox(D, 0.15, 0.12, 0.022, CAR.PORT.x, CAR.PORT.y, -0.916, C.carTrim);
    pushCyl(D, 0.048, 0.048, 0.028, 12, CAR.PORT.x, CAR.PORT.y, -0.928, C.aluDark, { rx: Math.PI / 2 });
    pushCyl(D, 0.036, 0.036, 0.018, 10, CAR.PORT.x, CAR.PORT.y, -0.944, C.dark, { rx: Math.PI / 2 });
    pushBox(D, 0.055, 0.028, 0.03, CAR.PORT.x + 0.085, CAR.PORT.y + 0.075, -0.912, C.green);
    /* open flap (paint, swung out) */
    rawBox(P, 0.24, 0.20, 0.022, -2.075, 0.895, -0.905, { rz: 0.10, ry: 0.42 });
    pushBox(D, 0.16, 0.13, 0.012, -2.07, 0.895, -0.918, C.carTrim, { rz: 0.10, ry: 0.42 });
    pushBox(D, 0.05, 0.035, 0.03, -1.985, 0.96, -0.915, C.aluDark);
    /* rear plate + small badge following the tail surface */
    {
      const xp = carRearX(0.625, 0.0) - 0.020;
      pushBox(D, 0.026, 0.112, 0.41, xp, 0.625, 0, C.dark);
      rawBox(P, 0.016, 0.085, 0.36, xp - 0.014, 0.625, 0);
      pushBox(D, 0.012, 0.010, 0.30, xp - 0.024, 0.625, 0, C.dark);
      const xb = carRearX(0.815, 0.55) - 0.014;
      pushBox(D, 0.022, 0.035, 0.17, xb, 0.815, 0.55, C.alu);
      pushBox(D, 0.022, 0.030, 0.10, xb, 0.815, -0.55, C.alu);
    }
    /* wipers parked at the base of the windshield (hug the glass) */
    pushBox(D, 0.022, 0.018, 0.58, 1.075, carCanopyY(1.075, 0.10) + 0.011, 0.10, C.carTrim, { ry: 0.05 });
    pushBox(D, 0.020, 0.016, 0.46, 1.058, carCanopyY(1.058, 0.32) + 0.011, -0.32, C.carTrim, { ry: -0.05 });
    pushCyl(D, 0.020, 0.020, 0.022, 8, 1.085, carCanopyY(1.085, 0.36) + 0.012, -0.36, C.carTrim);
    pushCyl(D, 0.020, 0.020, 0.022, 8, 1.10, carCanopyY(1.10, 0.42) + 0.012, 0.42, C.carTrim);
    /* mirror caps (paint) + dark stalks + glass */
    for (const sgn of [-1, 1]) {
      pushBox(D, 0.11, 0.055, 0.20, 0.80, 0.965, sgn * 0.895, C.carTrim, { rz: -0.10 });
      rawLoft(P, [0.0, 0.33, 0.66, 1.0].map((u) => {
        const zz = 0.895 + u * 0.15;
        const sc = Math.sin(Math.PI * (0.10 + u * 0.80));
        const ht = 0.058 * (0.55 + 0.45 * sc), wd = 0.082 * (0.55 + 0.45 * sc);
        const cx = 0.755, cy = 1.035;
        const ring = [];
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          ring.push([cx + Math.cos(a) * wd, cy + Math.sin(a) * ht, sgn * zz]);
        }
        return ring;
      }), true, true, [0.755, 1.03, sgn * 0.97]);
      pushBox(D, 0.014, 0.086, 0.135, 0.676, 1.035, sgn * 1.005, C.carTrim);
      pushBox(D, 0.010, 0.072, 0.118, 0.669, 1.035, sgn * 1.005, C.carGlass);
      pushBox(D, 0.07, 0.048, 0.11, 0.835, 0.992, sgn * 0.945, C.carTrim);
    }
    /* flush door handles (dark recess + body-colour/alu bar) */
    for (const sgn of [-1, 1]) {
      for (const hx of [0.36, -0.64]) {
        const hy = 0.862, hz = carBodyZ(hx, hy) + 0.006;
        pushBox(D, 0.21, 0.036, 0.016, hx, hy, sgn * hz, C.carTrim);
        pushBox(D, 0.17, 0.018, 0.014, hx, hy + 0.004, sgn * (hz + 0.012), C.alu);
      }
    }
    /* shut lines: doors (x = 0.96 / -0.02 / -0.98), hood sides, trunk */
    for (const sgn of [-1, 1]) {
      for (const sx of [0.96, -0.02, -0.98]) {
        pushGrid(D, 8, 1, (u, v) => {
          const y = 0.405 + u * 0.47;
          const x = sx + (v - 0.5) * 0.012;
          return [x, y, sgn * (carBodyZ(sx, y) + 0.007)];
        }, C.seam, [0, 0.7, 0]);
      }
    }
    /* roof aerial fin (body colour) */
    {
      const FIN = [[-1.24, 0.22], [-1.19, 0.78], [-1.11, 1.0], [-1.03, 0.62], [-0.98, 0.16]];
      rawLoft(P, FIN.map(([x, sc]) => {
        const y0 = carCanopyPoint(x, 1, 0)[1] - 0.008;
        const hh = 0.052 * sc, ww = 0.042 * sc;
        return [
          [x, y0, -ww],
          [x, y0 + hh * 0.55, -ww * 0.78],
          [x, y0 + hh, -ww * 0.26],
          [x, y0 + hh, ww * 0.26],
          [x, y0 + hh * 0.55, ww * 0.78],
          [x, y0, ww],
        ];
      }), true, true, [0, 1.45, 0]);
    }

    return { paint: mergeGeoms(P), dark: mergeGeoms(D) };
  }

  /* ===============================================================
     STATIC SCENE HELPERS (bound to CTX.stat)
     =============================================================== */
  function B(w, h, d, x, y, z, mat, opts) { return addBox(CTX.stat, w, h, d, x, y, z, mat, opts); }
  function BB(w, h, d, x, baseY, z, mat, opts) { return addBoxBase(CTX.stat, w, h, d, x, baseY, z, mat, opts); }
  function cylM(r, h, seg, x, y, z, mat, opts) {
    return addCylinder(CTX.stat, r, r, h, seg || 10, x, y, z, mat, Object.assign({ cast: true }, opts || {}));
  }
  function cylMB(r, h, seg, x, baseY, z, mat, opts) {
    return addCylinderBase(CTX.stat, r, r, h, seg || 10, x, baseY, z, mat, Object.assign({ cast: true }, opts || {}));
  }
  function planeS(w, h, x, y, z, mat, rotY) {
    return addPlane(CTX.stat, w, h, x, y, z, mat, { rotY: rotY || 0, receive: false, cast: false });
  }
  function atlasPlaneOn(parent, w, h, x, y, z, cell, rotX, rotY) {
    const r = CELL[cell];
    const u0 = r[0] / ATL, u1 = (r[0] + r[2]) / ATL;
    const v1 = 1 - r[1] / ATL, v0 = 1 - (r[1] + r[3]) / ATL;
    const g = new T.PlaneGeometry(w, h);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    const m = new T.Mesh(g, CTX.atlasMat);
    m.position.set(x, y, z);
    m.rotation.x = rotX || 0;
    m.rotation.y = rotY || 0;
    m.castShadow = false; m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function atlasPlane(w, h, x, y, z, cell, rotX, rotY) {
    return atlasPlaneOn(CTX.stat, w, h, x, y, z, cell, rotX, rotY);
  }
  /* framed sign facing ry (0 = south, PI = north, -PI/2 = west, PI/2 = east) */
  function signPlane(w, h, x, y, z, cell, rotY) {
    const ry = rotY || 0, c = Math.cos(ry), s = Math.sin(ry);
    B(w + 0.14, h + 0.14, 0.08, x - s * 0.06, y, z - c * 0.06, MAT.machineDark, { cast: false, rotY: ry });
    return atlasPlane(w, h, x, y, z, cell, 0, ry);
  }
  function miniSign(parent, w, h, x, y, z, cell, rotY) {
    const ry = rotY || 0, c = Math.cos(ry), s = Math.sin(ry);
    addBox(parent, w + 0.08, h + 0.08, 0.06, x - s * 0.04, y, z - c * 0.04, MAT.machineDark, { cast: false, rotY: ry });
    return atlasPlaneOn(parent, w, h, x, y, z, cell, 0, ry);
  }

  /* ---------- painted floor helpers ---------- */
  const PY = 0.026;
  function fLineX(x0, x1, z, w, mat, y) {
    B(x1 - x0, 0.014, w, (x0 + x1) / 2, y === undefined ? PY : y, z, mat, { cast: false, receive: false });
  }
  function fLineZ(z0, z1, x, w, mat, y) {
    B(w, 0.014, z1 - z0, x, y === undefined ? PY : y, (z0 + z1) / 2, mat, { cast: false, receive: false });
  }
  function fRect(x0, z0, x1, z1, w, mat, y) {
    fLineX(x0, x1, z0, w, mat, y); fLineX(x0, x1, z1, w, mat, y);
    fLineZ(z0, z1, x0, w, mat, y); fLineZ(z0, z1, x1, w, mat, y);
  }
  function bayMarks(x0, z0, x1, z1, len, mat) {
    const L = len || 0.85, w = 0.10;
    for (const c of [[x0, z0, 1, 1], [x1, z0, -1, 1], [x0, z1, 1, -1], [x1, z1, -1, -1]]) {
      B(L, 0.014, w, c[0] + c[2] * L / 2, PY, c[1], mat, { cast: false, receive: false });
      B(w, 0.014, L, c[0], PY, c[1] + c[3] * L / 2, mat, { cast: false, receive: false });
    }
  }
  function chevronX(x, z, mat, y) {
    const yy = y === undefined ? PY : y;
    B(0.62, 0.014, 0.12, x - 0.12, yy, z - 0.20, mat, { rotY: -0.66, cast: false, receive: false });
    B(0.62, 0.014, 0.12, x - 0.12, yy, z + 0.20, mat, { rotY: 0.66, cast: false, receive: false });
  }
  function chevronZ(x, z, mat, y) {
    const yy = y === undefined ? PY : y;
    B(0.12, 0.014, 0.62, x - 0.17, yy, z - 0.10, mat, { rotY: 0.6435, cast: false, receive: false });
    B(0.12, 0.014, 0.62, x + 0.17, yy, z - 0.10, mat, { rotY: -0.6435, cast: false, receive: false });
  }
  function floorDecal(w, d, x, z, cell) {
    return atlasPlane(w, d, x, 0.042, z, cell, -Math.PI / 2, 0);
  }
  function addVCGeo(geo, x, y, z, rotY, cast) {
    const m = new T.Mesh(geo, CTX.matEV);
    m.position.set(x, y, z);
    m.rotation.y = rotY || 0;
    m.castShadow = cast !== false;
    m.receiveShadow = true;
    CTX.stat.add(m);
    return m;
  }

  /* ===============================================================
     STATIC FURNITURE / LINE EQUIPMENT BUILDERS
     =============================================================== */
  function kitStillage(v, x, z, o) {
    o = o || {};
    const layers = o.layers || 2;
    v.b(1.18, 0.10, 1.06, x, 0.07, z, C.trayDark);
    v.b(1.14, 0.05, 1.02, x, 0.145, z, C.aluDark);
    for (const sx of [-0.53, 0.53]) for (const sz of [-0.47, 0.47]) v.b(0.055, 0.98, 0.055, x + sx, 0.56, z + sz, C.steel);
    for (let l = 0; l < layers; l++) {
      const by = 0.19 + l * 0.26;
      for (const sx of [-0.27, 0.27]) for (const sz of [-0.24, 0.24]) cellModuleGeo(v.list, x + sx, by, z + sz, 0.46, 0.40, 0.20);
    }
    v.b(1.24, 0.05, 0.09, x, 0.98, z - 0.47, C.yellow);
    v.b(1.24, 0.05, 0.09, x, 0.98, z + 0.47, C.yellow);
    v.b(0.30, 0.14, 0.025, x + 0.38, 0.78, z + 0.535, C.orangeDeep);
    v.b(0.22, 0.10, 0.02, x + 0.38, 0.78, z + 0.55, C.white);
  }
  function cellRack(v, x, z) {
    const w = 1.74, d = 0.84, h = 1.66;
    for (const sx of [-0.84, 0.84]) for (const sz of [-0.38, 0.38]) v.b(0.07, h, 0.07, x + sx, h / 2, z + sz, C.steelDark);
    for (const sx of [-0.84, 0.84]) v.b(0.07, 0.07, d, x + sx, 1.63, z, C.steelDark);
    for (const sy of [0.56, 1.12]) {
      v.b(w, 0.06, d, x, sy, z, C.steel);
      v.b(w, 0.08, 0.05, x, sy + 0.02, z + 0.42, C.orange);
      for (const sx of [-0.55, 0, 0.55]) cellModuleGeo(v.list, x + sx, sy + 0.04, z, 0.46, 0.42, 0.20);
    }
    v.b(0.34, 0.16, 0.025, x + 0.60, 1.44, z + 0.44, C.orangeDeep);
    v.b(0.26, 0.10, 0.02, x + 0.60, 1.44, z + 0.46, C.white);
  }
  function robotPedestal(x, z) {
    BB(0.94, 0.08, 0.94, x, 0, z, MAT.steelDark);
    cylMB(0.32, 0.28, 14, x, 0.08, z, MAT.machineDark);
    cylMB(0.26, 0.06, 14, x, 0.36, z, MAT.orangeDeep);
    for (const sx of [-0.38, 0.38]) for (const sz of [-0.38, 0.38]) {
      B(0.09, 0.07, 0.09, x + sx, 0.035, z + sz, MAT.steel, { cast: false });
    }
    B(0.18, 0.09, 0.56, x, 0.045, z + 0.58, MAT.steelDark, { cast: false });
    cylM(0.045, 0.18, 8, x + 0.32, 0.10, z + 0.32, MAT.rubber, { cast: false });
  }
  function lightCurtain(x1, z1, x2, z2) {
    for (const p of [[x1, z1], [x2, z2]]) {
      BB(0.10, 1.62, 0.10, p[0], 0, p[1], MAT.steelDark);
      B(0.28, 0.06, 0.28, p[0], 0.03, p[1], MAT.steelDark, { cast: false });
      B(0.055, 1.10, 0.05, p[0], 0.95, p[1] - 0.06, MAT.ledAmber, { cast: false });
      B(0.16, 0.18, 0.09, p[0], 1.70, p[1], MAT.machineDark, { cast: false });
      B(0.08, 0.08, 0.04, p[0], 1.70, p[1] - 0.055, MAT.ledRed, { cast: false });
      B(0.07, 0.12, 0.02, p[0], 1.34, p[1] - 0.065, MAT.ledGreen, { cast: false });
    }
  }
  function stationSign(cx, z, cell) {
    const w = 3.5, h = 0.9, by = 3.02;
    for (const sx of [-1.72, 1.72]) {
      BB(0.14, 3.66, 0.14, cx + sx, 0, z, MAT.steel);
      B(0.44, 0.07, 0.44, cx + sx, 0.035, z, MAT.steelDark, { cast: false });
      B(0.10, 0.10, 0.10, cx + sx, 3.68, z, MAT.steelDark, { cast: false });
      B(0.055, 0.50, 0.055, cx + sx, 2.42, z + 0.04, MAT.ledAmber, { cast: false });
    }
    B(3.68, 0.10, 0.14, cx, 3.56, z, MAT.steel, { cast: false });
    B(w + 0.16, h + 0.16, 0.12, cx, by, z - 0.02, MAT.machineDark, { cast: false });
    atlasPlane(w, h, cx, by, z + 0.05, cell, 0, 0);
    B(w + 0.04, 0.05, 0.07, cx, 3.60, z + 0.03, MAT.ledAmber, { cast: false });
    B(0.08, 0.16, 0.08, cx, 3.67, z, MAT.steelDark, { cast: false });
  }
  function cartGeo() {
    if (CTX.cartGeo) return CTX.cartGeo;
    const g = [];
    pushBox(g, 2.35, 0.08, 1.66, 0, 0.48, 0, C.aluDark);
    pushBox(g, 2.20, 0.05, 1.52, 0, 0.53, 0, C.steel);
    for (const sx of [-1.06, 1.06]) pushBox(g, 0.10, 0.14, 1.58, sx, 0.42, 0, C.steelDark);
    for (const sz of [-0.72, 0.72]) pushBox(g, 2.26, 0.12, 0.09, 0, 0.43, sz, C.steelDark);
    for (const sx of [-0.88, 0.88]) for (const sz of [-0.62, 0.62]) {
      pushCyl(g, 0.10, 0.10, 0.07, 12, sx, 0.10, sz, C.rubber, { rx: Math.PI / 2 });
      pushBox(g, 0.12, 0.16, 0.10, sx, 0.24, sz, C.steelDark);
    }
    for (const sz of [-0.62, 0.62]) {
      pushBox(g, 0.07, 0.72, 0.07, -1.22, 0.84, sz, C.steel);
      pushBox(g, 0.07, 0.07, 0.07, -1.22, 1.22, sz, C.steel);
    }
    pushBox(g, 0.07, 0.07, 1.31, -1.22, 1.22, 0, C.steel);
    pushBox(g, 0.07, 0.07, 1.00, -1.22, 0.78, 0, C.orangeDeep);
    for (const sx of [-0.6, 0.6]) pushBox(g, 0.50, 0.03, 0.09, sx, 0.56, 0.62, C.yellow);
    CTX.cartGeo = mergeGeoms(g);
    return CTX.cartGeo;
  }

  function motorRack(v, x, z) {
    const w = 1.52, d = 0.96, h = 1.86;
    for (const sx of [-0.72, 0.72]) for (const sz of [-0.44, 0.44]) v.b(0.07, h, 0.07, x + sx, h / 2, z + sz, C.steelDark);
    for (const sy of [0.64, 1.28]) {
      v.b(w, 0.07, d, x, sy, z, C.steel);
      v.b(w, 0.08, 0.05, x, sy + 0.02, z + 0.48, C.orange);
      for (const sx of [-0.50, 0, 0.50]) {
        v.c(0.17, 0.17, 0.42, 14, x + sx, sy + 0.25, z, C.motor, { rz: Math.PI / 2 });
        v.c(0.185, 0.185, 0.04, 14, x + sx - 0.12, sy + 0.25, z, C.aluDark, { rz: Math.PI / 2 });
        v.c(0.185, 0.185, 0.04, 14, x + sx + 0.12, sy + 0.25, z, C.aluDark, { rz: Math.PI / 2 });
        v.c(0.10, 0.10, 0.06, 12, x + sx + 0.24, sy + 0.25, z, C.orangeDeep, { rz: Math.PI / 2 });
        v.b(0.30, 0.10, 0.26, x + sx, sy + 0.11, z, C.motorDark);
        v.b(0.10, 0.07, 0.10, x + sx, sy + 0.43, z + 0.12, C.hv);
      }
    }
    v.b(0.34, 0.16, 0.025, x - 0.52, 1.62, z + 0.50, C.orangeDeep);
    v.b(0.26, 0.10, 0.02, x - 0.52, 1.62, z + 0.52, C.white);
    v.b(w, 0.07, 0.07, x, 1.84, z - 0.44, C.steelDark);
    v.b(w, 0.07, 0.07, x, 1.84, z + 0.44, C.steelDark);
  }
  function reducerRack(v, x, z) {
    const w = 0.94, d = 0.96, h = 1.74;
    for (const sx of [-0.43, 0.43]) for (const sz of [-0.44, 0.44]) v.b(0.065, h, 0.065, x + sx, h / 2, z + sz, C.steelDark);
    for (const sy of [0.60, 1.18]) {
      v.b(w, 0.07, d, x, sy, z, C.steel);
      v.b(w, 0.07, 0.05, x, sy + 0.02, z + 0.48, C.orange);
      for (const sx of [-0.20, 0.20]) {
        v.b(0.34, 0.30, 0.36, x + sx, sy + 0.20, z, C.gear);
        v.b(0.38, 0.05, 0.40, x + sx, sy + 0.07, z, C.aluDark);
        v.c(0.10, 0.11, 0.09, 12, x + sx + 0.21, sy + 0.20, z, C.aluDark, { rz: Math.PI / 2 });
        v.c(0.06, 0.055, 0.08, 10, x + sx + 0.26, sy + 0.20, z, C.steel, { rz: Math.PI / 2 });
        v.b(0.10, 0.06, 0.12, x + sx, sy + 0.39, z + 0.08, C.hv);
      }
    }
    v.b(0.30, 0.14, 0.025, x - 0.26, 1.54, z + 0.50, C.orangeDeep);
    v.b(0.24, 0.09, 0.02, x - 0.26, 1.54, z + 0.52, C.white);
  }
  function inverterRack(v, x, z) {
    const w = 0.94, d = 0.96, h = 1.74;
    for (const sx of [-0.43, 0.43]) for (const sz of [-0.44, 0.44]) v.b(0.065, h, 0.065, x + sx, h / 2, z + sz, C.steelDark);
    for (const sy of [0.62, 1.18]) {
      v.b(w, 0.07, d, x, sy, z, C.steel);
      v.b(w, 0.07, 0.05, x, sy + 0.02, z + 0.48, C.orange);
      for (const sx of [-0.20, 0.20]) {
        v.b(0.36, 0.16, 0.34, x + sx, sy + 0.15, z, C.motorDark);
        v.b(0.38, 0.04, 0.36, x + sx, sy + 0.08, z, C.alu);
        for (let k = 0; k < 4; k++) v.b(0.28, 0.03, 0.028, x + sx, sy + 0.25, z - 0.10 + k * 0.066, C.motor);
        v.b(0.09, 0.06, 0.09, x + sx + 0.12, sy + 0.26, z + 0.10, C.hv);
        v.b(0.07, 0.06, 0.09, x + sx - 0.12, sy + 0.26, z - 0.10, C.coolant);
        v.b(0.16, 0.02, 0.10, x + sx, sy + 0.24, z + 0.13, C.orangeDeep);
      }
    }
    v.b(0.30, 0.14, 0.025, x - 0.26, 1.54, z + 0.50, C.orangeDeep);
    v.b(0.24, 0.09, 0.02, x - 0.26, 1.54, z + 0.52, C.white);
  }
  function flowRack(v, x, z, seed) {
    const w = 1.02, d = 0.94, h = 1.72;
    for (const sx of [-0.47, 0.47]) for (const sz of [-0.43, 0.43]) v.b(0.06, h, 0.06, x + sx, h / 2, z + sz, C.steelDark);
    for (const sy of [0.56, 1.10]) {
      v.b(w, 0.06, d, x, sy, z, C.steel);
      v.b(w, 0.07, 0.05, x, sy + 0.02, z + 0.47, C.orange);
      for (let k = 0; k < 3; k++) {
        const bx0 = x - 0.33 + k * 0.33;
        const hex = (k + (seed || 0)) % 3 === 0 ? C.blueBin : (k + (seed || 0)) % 3 === 1 ? C.wood : C.machine;
        v.b(0.28, 0.24, 0.54, bx0, sy + 0.18, z, hex);
        v.b(0.24, 0.05, 0.50, bx0, sy + 0.32, z, C.dark);
        v.b(0.20, 0.10, 0.02, bx0, sy + 0.20, z + 0.28, C.white);
      }
    }
    v.b(0.32, 0.15, 0.025, x - 0.28, 1.54, z + 0.49, C.orangeDeep);
  }
  function kanbanBoard(x, z, cell) {
    const w = 2.1, h = 0.92, by = 1.82;
    for (const sx of [-0.92, 0.92]) {
      BB(0.10, 2.42, 0.10, x + sx, 0, z, MAT.steel);
      B(0.32, 0.06, 0.32, x + sx, 0.03, z, MAT.steelDark, { cast: false });
    }
    B(2.16, 0.09, 0.12, x, 2.38, z, MAT.steel, { cast: false });
    B(w + 0.14, h + 0.14, 0.10, x, by, z - 0.02, MAT.machineDark, { cast: false });
    atlasPlane(w, h, x, by, z + 0.045, cell, 0, 0);
    B(2.04, 0.06, 0.50, x, 1.10, z - 0.06, MAT.machineGrey);
    for (let k = 0; k < 6; k++) {
      B(0.28, 0.20, 0.36, x - 0.84 + k * 0.34, 1.23, z - 0.06, k % 2 ? MAT.cardboard : MAT.machineWhite, { cast: false });
    }
    for (let k = 0; k < 4; k++) B(0.36, 0.24, 0.02, x - 0.66 + k * 0.44, 2.08, z + 0.05, k % 2 ? MAT.white : MAT.yellow, { cast: false });
    B(1.90, 0.05, 0.06, x, 2.42, z + 0.02, MAT.ledAmber, { cast: false });
  }
  function duRackSection(v, x, z, kind) {
    if (kind === 0) motorRack(v, x, z);
    else if (kind === 1) { reducerRack(v, x - 0.52, z); inverterRack(v, x + 0.52, z); }
    else if (kind === 2) flowRack(v, x - 0.55, z, 1);
    else if (kind === 3) flowRack(v, x + 0.55, z, 2);
    else {
      for (let k = 0; k < 5; k++) v.b(1.20, 0.09, 1.0, x, 0.06 + k * 0.10, z + (k % 2 ? 0.04 : 0), C.wood);
      for (let k = 0; k < 3; k++) v.b(0.36, 0.32, 0.40, x - 0.36 + k * 0.36, 0.72, z, k % 2 ? C.wood : C.machine);
      v.b(0.36, 0.32, 0.40, x, 1.06, z, C.machineDark);
    }
  }

  /* ===============================================================
     Z05 FLOOR — aisles, walkways, station bays, handoff texts
     =============================================================== */
  function buildFloorZ05() {
    /* main east-west aisle z 15.75..20.25 */
    fLineX(-7.4, 13.6, 15.72, 0.14, MAT.yellow);
    fLineX(-7.4, 13.6, 20.28, 0.14, MAT.yellow);
    for (const cx of [1.9, 3.1, 4.3, 5.5, 6.7, 7.8]) chevronX(cx, 18.0, MAT.yellow);
    /* green pedestrian walkway z 14.5..15.65 */
    B(20.9, 0.012, 1.15, 3.1, 0.022, 15.08, CTX.matWalk, { cast: false, receive: false });
    fLineX(-7.4, 13.6, 14.5, 0.09, MAT.white);
    fLineX(-7.4, 13.6, 15.66, 0.09, MAT.white);
    /* north walkway z 6.55..7.55 */
    B(19.2, 0.012, 0.94, 2.3, 0.022, 6.89, CTX.matWalk, { cast: false, receive: false });
    fLineX(-7.3, 11.9, 6.42, 0.09, MAT.white);
    fLineX(-7.3, 11.9, 7.36, 0.09, MAT.white);
    /* south walkway z 33.1..33.95 */
    B(20.8, 0.012, 0.85, 3.1, 0.022, 33.52, CTX.matWalk, { cast: false, receive: false });
    fLineX(-7.3, 13.5, 33.1, 0.09, MAT.white);
    fLineX(-7.3, 13.5, 33.95, 0.09, MAT.white);

    /* station bay corner marks */
    bayMarks(-5.6, 7.7, 0.6, 14.3, 0.9, MAT.yellow);
    bayMarks(0.8, 7.7, 5.9, 14.3, 0.9, MAT.yellow);
    bayMarks(6.0, 7.7, 11.7, 14.3, 0.9, MAT.yellow);
    bayMarks(-5.3, 21.35, 10.0, 30.6, 1.2, MAT.yellow);

    /* station IDs on the walkway + aisle texts */
    floorDecal(1.8, 0.9, -2.4, 15.08, "f_bp01");
    floorDecal(1.8, 0.9, 3.2, 15.08, "f_bp02");
    floorDecal(1.8, 0.9, 8.8, 15.08, "f_bp03");
    floorDecal(4.2, 0.525, -3.8, 18.0, "f_z05");
    floorDecal(4.2, 0.525, 10.2, 18.0, "f_z06");
    floorDecal(2.6, 0.325, 12.55, 13.7, "f_pack");
    floorDecal(2.6, 0.325, 12.55, 30.25, "f_du");

    /* north cell-kit intake pad: 2 AGV drop positions + arrows */
    fRect(1.95, 4.55, 6.65, 6.42, 0.10, MAT.yellow);
    for (const px of [3.15, 5.45]) bayMarks(px - 0.74, 4.98, px + 0.74, 6.18, 0.36, MAT.yellow);
    floorDecal(2.7, 0.675, 4.3, 4.74, "cellIn");
    chevronZ(4.3, 6.48, MAT.yellow);
    chevronZ(4.3, 6.76, MAT.yellow);

    /* DU-01 floor ID on the north strip */
    floorDecal(1.8, 0.9, 2.6, 24.22, "f_du01");
    fLineX(0.9, 4.3, 24.75, 0.08, MAT.yellow);
  }

  /* ===============================================================
     Z05 NORTH INTAKE — cell-kit stillages + kanban board
     =============================================================== */
  function buildNorthIntake() {
    const sv = CTX.sv;
    for (let i = 0; i < 4; i++) kitStillage(sv, -5.66 + i * 1.36, 5.68, { layers: i % 2 ? 3 : 2 });
    kitStillage(sv, 7.26, 5.68, { layers: 2 });
    kanbanBoard(10.20, 5.42, "kanban");
    /* hand-pallet of loose cell modules next to the kanban shelf */
    sv.b(1.08, 0.10, 0.94, 8.48, 0.07, 5.72, C.wood);
    sv.b(1.04, 0.05, 0.90, 8.48, 0.145, 5.72, C.aluDark);
    for (const sx of [-0.25, 0.25]) for (const sz of [-0.23, 0.23]) cellModuleGeo(sv.list, 8.48 + sx, 0.18, 5.72 + sz, 0.46, 0.40, 0.20);
    /* waste / dunnage bin at the intake corner */
    sv.b(0.86, 0.62, 0.72, 6.82, 0.33, 5.62, C.blueBin);
    sv.b(0.90, 0.07, 0.76, 6.82, 0.67, 5.62, C.dark);
    sv.b(0.30, 0.10, 0.02, 6.82, 0.42, 5.99, C.white);
  }

  /* ===============================================================
     BP LINE — conveyor + BP-01 / BP-02 / BP-03 + staging
     =============================================================== */
  function buildBPConveyor() {
    const xm = (BP.x0 + BP.x1) / 2, L = BP.x1 - BP.x0;
    for (const s of [-1, 1]) {
      B(L, 0.24, 0.20, xm, 0.30, BP.z + s * 0.95, MAT.steelDark);
      B(L, 0.06, 0.28, xm, 0.44, BP.z + s * 0.95, MAT.steel);
      B(L, 0.03, 0.05, xm, 0.32, BP.z + s * 1.07, MAT.ledAmber, { cast: false });
      B(L, 0.04, 0.06, xm, 0.47, BP.z + s * 0.84, MAT.steel, { cast: false });
    }
    for (let x = BP.x0 + 0.55; x <= BP.x1 - 0.35; x += 2.05) {
      B(0.16, 0.40, 2.18, x, 0.20, BP.z, MAT.steelDark);
      B(0.46, 0.07, 2.46, x, 0.035, BP.z, MAT.steelDark, { cast: false });
      for (const s of [-1, 1]) B(0.10, 0.26, 0.10, x + s * 0.24, 0.15, BP.z, MAT.steelDark, { cast: false });
    }
    for (let x = BP.x0 + 0.42; x < BP.x1 - 0.16; x += 0.62) {
      addCylinder(CTX.stat, 0.058, 0.058, 1.82, 8, x, 0.575, BP.z, MAT.steel, { rotX: Math.PI / 2, cast: false, receive: true });
    }
    B(0.24, 0.16, 2.04, BP.x0 - 0.10, 0.48, BP.z, MAT.yellow);
    B(0.24, 0.16, 2.04, BP.x1 + 0.10, 0.48, BP.z, MAT.yellow);
    /* station base plates + rail clamps */
    for (let i = 0; i < 3; i++) {
      const cx = BP.cx[i];
      B(4.7, 0.05, 2.72, cx, 0.04, BP.z, MAT.steelDark, { cast: false });
      for (const sz of [-0.84, 0.84]) for (const sx of [-1.42, 1.42]) {
        BB(0.12, 0.26, 0.12, cx + sx, 0.46, BP.z + sz, MAT.steelDark, { cast: false });
        B(0.22, 0.07, 0.16, cx + sx, 0.74, BP.z + sz, MAT.yellow, { cast: false });
      }
      for (const sz of [-1.02, 1.02]) {
        B(0.16, 0.26, 0.10, cx - 1.8, 0.40, BP.z + sz, MAT.machineDark, { cast: false });
        B(0.07, 0.07, 0.04, cx - 1.8, 0.44, BP.z + sz + Math.sign(sz) * 0.07, MAT.ledGreen, { cast: false });
      }
    }
  }

  function buildBP01() {
    const sv = CTX.sv;
    const cx = BP.cx[0];
    /* cell magazine racks + kit stillage + buffer table on the north side */
    cellRack(sv, -4.15, 8.78);
    cellRack(sv, -2.35, 8.78);
    kitStillage(sv, -0.86, 8.62, { layers: 2 });
    /* narrow buffer shelf between the magazine racks and the conveyor rail */
    const tx = -2.56, tz = 9.46;
    for (const sx of [-0.82, 0.82]) for (const sz of [-0.12, 0.12]) sv.b(0.07, 0.72, 0.07, tx + sx, 0.36, tz + sz, C.steelDark);
    sv.b(1.86, 0.07, 0.34, tx, 0.74, tz, C.steel);
    sv.b(1.86, 0.05, 0.06, tx, 0.70, tz - 0.16, C.orange);
    for (const sx of [-0.52, 0, 0.52]) cellModuleGeo(sv.list, tx + sx, 0.78, tz, 0.46, 0.30, 0.20);
    /* cantilever stacking gantry */
    for (const gx of [-4.2, -0.6]) {
      BB(0.22, 3.62, 0.22, gx, 0, 7.75, MAT.steel);
      B(0.64, 0.08, 0.64, gx, 0.04, 7.75, MAT.steelDark, { cast: false });
      for (const s of [-1, 1]) B(0.10, 0.34, 0.10, gx + s * 0.24, 0.15, 7.75, MAT.steelDark, { cast: false });
      B(0.34, 0.10, 0.34, gx, 3.68, 7.75, MAT.steelDark, { cast: false });
      for (const s of [-1, 1]) B(0.12, 1.05, 0.12, gx + s * 0.10, 3.02, 7.75 + s * 0.42, MAT.steel, { rotX: s * 0.62, cast: false });
      B(0.46, 0.60, 0.07, gx, 1.38, 7.88, MAT.orangeDeep, { cast: false });
      B(0.32, 0.22, 0.05, gx, 1.58, 7.92, MAT.machineDark, { cast: false });
      planeS(0.26, 0.16, gx, 1.58, 7.95, MAT.screen, 0);
      cylM(0.05, 0.06, 8, gx, 1.20, 7.93, MAT.ledRed, { cast: false });
      B(0.09, 0.09, 0.09, gx, 3.84, 7.75, MAT.ledAmber, { cast: false });
      B(0.30, 0.14, 0.03, gx, 2.09, 7.93, MAT.white, { cast: false });
    }
    B(4.34, 0.26, 0.22, -2.4, 3.56, 7.75, MAT.steel);
    B(4.10, 0.10, 0.26, -2.4, 3.43, 7.75, MAT.steelDark, { cast: false });
    B(4.28, 0.07, 0.12, -2.4, 3.72, 7.65, MAT.galv, { cast: false });
    for (let k = 0; k < 8; k++) B(0.18, 0.11, 0.26, -4.0 + k * 0.46, 3.80, 7.75, MAT.machineDark, { cast: false });
    polylineTube(CTX.stat, [[-0.60, 3.70, 7.75], [-0.95, 3.86, 7.95], [-1.20, 3.96, 8.20]], 0.028, MAT.rubber);
    /* cell handling robot + safety light curtain */
    robotPedestal(-4.62, 12.35);
    lightCurtain(-5.56, 12.98, -3.66, 12.98);
    stationSign(cx, BP.signZ, "bp01");
  }

  function buildBP02() {
    const sv = CTX.sv;
    const cx = BP.cx[1];
    /* cooling plate stack */
    const cpx = 1.45, cpz = 8.66;
    sv.b(1.20, 0.10, 1.18, cpx, 0.06, cpz, C.trayDark);
    for (const sx of [-0.54, 0.54]) for (const sz of [-0.52, 0.52]) sv.b(0.06, 1.38, 0.06, cpx + sx, 0.72, cpz + sz, C.steelDark);
    for (let k = 0; k < 8; k++) {
      const py = 0.16 + k * 0.13;
      sv.b(1.02, 0.075, 0.74, cpx, py + 0.05, cpz, k % 2 ? C.alu : C.aluDark);
      sv.b(0.10, 0.05, 0.10, cpx + 0.36, py + 0.05, cpz + 0.42, C.coolant);
      sv.b(0.10, 0.05, 0.10, cpx - 0.36, py + 0.05, cpz - 0.42, C.coolant);
      sv.b(0.86, 0.02, 0.05, cpx, py + 0.09, cpz + 0.30, C.coolantDark);
    }
    sv.b(1.24, 0.06, 0.10, cpx, 1.42, cpz - 0.52, C.yellow);
    sv.b(1.24, 0.06, 0.10, cpx, 1.42, cpz + 0.52, C.yellow);
    sv.b(0.34, 0.16, 0.025, cpx + 0.36, 1.30, cpz + 0.56, C.orangeDeep);
    sv.b(0.26, 0.10, 0.02, cpx + 0.36, 1.30, cpz + 0.58, C.white);
    /* BMS cabinet */
    const bx = 2.55, bz = 8.62;
    BB(0.84, 0.10, 0.84, bx, 0, bz, MAT.steelDark);
    BB(0.80, 1.72, 0.80, bx, 0.10, bz, MAT.machineDark);
    B(0.72, 0.36, 0.04, bx, 1.38, bz + 0.42, MAT.machineDark, { cast: false });
    planeS(0.50, 0.28, bx, 1.38, bz + 0.445, MAT.screen, 0);
    B(0.06, 0.30, 0.05, bx - 0.32, 1.02, bz + 0.42, MAT.ledGreen, { cast: false });
    B(0.06, 0.30, 0.05, bx - 0.24, 1.02, bz + 0.42, MAT.ledAmber, { cast: false });
    B(0.56, 0.20, 0.03, bx, 0.82, bz + 0.42, MAT.machineGrey, { cast: false });
    B(0.72, 0.44, 0.03, bx, 0.45, bz + 0.42, MAT.plate, { cast: false });
    B(0.80, 0.08, 0.80, bx, 1.86, bz, MAT.machineGrey, { cast: false });
    B(0.40, 0.20, 0.03, bx, 1.72, bz + 0.42, MAT.orangeDeep, { cast: false });
    cylM(0.05, 0.07, 8, bx + 0.28, 1.95, bz + 0.2, MAT.ledGreen, { cast: false });
    /* adhesive / sealant drum + pump unit */
    for (const dx of [3.36, 3.80]) {
      cylMB(0.23, 0.86, 14, dx, 0, 8.72, MAT.machineGrey);
      cylM(0.24, 0.06, 14, dx, 0.89, 8.72, MAT.orangeDeep, { cast: false });
      cylM(0.10, 0.10, 10, dx, 0.98, 8.72, MAT.steel);
      B(0.36, 0.22, 0.02, dx, 0.54, 8.96, MAT.white, { cast: false });
    }
    B(0.72, 0.06, 0.92, 3.58, 0.05, 8.72, MAT.steelDark, { cast: false });
    BB(0.46, 0.52, 0.46, 3.58, 0.88, 8.72, MAT.machineDark);
    B(0.34, 0.20, 0.04, 3.58, 1.24, 8.94, MAT.machineGrey, { cast: false });
    planeS(0.26, 0.14, 3.58, 1.24, 8.965, MAT.screenAmber, 0);
    cylM(0.07, 0.30, 10, 3.58, 1.52, 8.72, MAT.orange, { cast: false });
    B(0.26, 0.26, 0.14, 3.58, 1.28, 8.44, MAT.steel, { cast: false });
    polylineTube(CTX.stat, [[3.58, 1.55, 8.72], [3.58, 2.60, 8.10], [3.58, 3.38, 7.80], [3.20, 3.48, 7.74]], 0.035, MAT.rubber);
    polylineTube(CTX.stat, [[3.42, 1.40, 8.62], [3.38, 2.40, 8.12], [3.34, 3.30, 7.84]], 0.028, MAT.orangeDeep);
    /* lid magazine (lids stored on edge, long axis along z) */
    const lx = 4.86, lz = 8.66;
    sv.b(1.42, 0.10, 1.92, lx, 0.06, lz, C.trayDark);
    for (const sx of [-0.62, 0.62]) for (const sz of [-0.90, 0.90]) sv.b(0.06, 1.32, 0.06, lx + sx, 0.71, lz + sz, C.steelDark);
    for (let k = 0; k < 5; k++) {
      const py = 0.17 + k * 0.13;
      sv.b(1.30, 0.075, 1.90, lx, py + 0.05, lz, k % 2 ? C.lid : C.lidDark);
      sv.b(0.05, 0.06, 1.82, lx - 0.55, py + 0.07, lz, C.aluDark);
      sv.b(0.05, 0.06, 1.82, lx + 0.55, py + 0.07, lz, C.aluDark);
    }
    sv.b(1.44, 0.06, 0.10, lx, 1.36, lz - 0.86, C.yellow);
    sv.b(1.44, 0.06, 0.10, lx, 1.36, lz + 0.86, C.yellow);
    sv.b(0.34, 0.16, 0.025, lx + 0.30, 1.22, lz + 0.96, C.orangeDeep);
    /* cantilever adhesive gantry */
    for (const gx of [1.15, 5.88]) {
      BB(0.22, 3.62, 0.22, gx, 0, 7.72, MAT.steel);
      B(0.64, 0.08, 0.64, gx, 0.04, 7.72, MAT.steelDark, { cast: false });
      B(0.34, 0.10, 0.34, gx, 3.68, 7.72, MAT.steelDark, { cast: false });
      B(0.46, 0.60, 0.07, gx, 1.38, 7.85, MAT.orangeDeep, { cast: false });
      B(0.32, 0.22, 0.05, gx, 1.58, 7.89, MAT.machineDark, { cast: false });
      planeS(0.26, 0.16, gx, 1.58, 7.92, MAT.screen, 0);
      cylM(0.05, 0.06, 8, gx, 1.20, 7.90, MAT.ledRed, { cast: false });
      B(0.09, 0.09, 0.09, gx, 3.84, 7.72, MAT.ledAmber, { cast: false });
      B(0.30, 0.14, 0.03, gx, 2.09, 7.90, MAT.white, { cast: false });
    }
    B(4.98, 0.26, 0.22, 3.51, 3.56, 7.72, MAT.steel);
    B(4.74, 0.10, 0.26, 3.51, 3.43, 7.72, MAT.steelDark, { cast: false });
    for (let k = 0; k < 8; k++) B(0.18, 0.11, 0.26, 1.15 + k * 0.65, 3.80, 7.72, MAT.machineDark, { cast: false });
    /* robots + light curtains */
    robotPedestal(1.70, 12.35);
    robotPedestal(4.85, 12.35);
    lightCurtain(0.74, 12.98, 2.66, 12.98);
    lightCurtain(3.90, 12.98, 5.80, 12.98);
    stationSign(cx, BP.signZ, "bp02");
  }

  function buildBP03() {
    const sv = CTX.sv;
    const cx = BP.cx[2];
    /* test arch */
    for (const ax of [7.32, 10.28]) for (const az of [8.82, 12.74]) {
      BB(0.16, 3.46, 0.16, ax, 0, az, MAT.steel);
      B(0.44, 0.07, 0.44, ax, 0.035, az, MAT.steelDark, { cast: false });
      B(0.12, 0.28, 0.12, ax, 0.20, az, MAT.steelDark, { cast: false });
      B(0.06, 1.70, 0.06, ax, 1.10, az - 0.09, MAT.ledAmber, { cast: false });
    }
    B(3.28, 0.20, 0.18, 8.8, 3.50, 8.82, MAT.steel);
    B(3.28, 0.20, 0.18, 8.8, 3.50, 12.74, MAT.steel);
    B(0.18, 0.20, 4.10, 7.32, 3.50, 10.78, MAT.steel);
    B(0.18, 0.20, 4.10, 10.28, 3.50, 10.78, MAT.steel);
    B(3.36, 0.08, 0.07, 8.8, 3.44, 12.86, MAT.orange);
    B(3.10, 0.045, 0.07, 8.8, 2.96, 8.94, MAT.ledAmber, { cast: false });
    B(2.70, 0.07, 0.56, 8.8, 3.60, 10.78, MAT.ledCool, { cast: false });
    /* probe cross-beam + actuator housings */
    B(2.72, 0.16, 0.22, 8.8, 3.42, 10.7, MAT.steelDark);
    for (const px of [8.35, 9.25]) {
      cylM(0.13, 0.68, 12, px, 3.06, 10.7, MAT.machineGrey);
      cylM(0.15, 0.10, 12, px, 3.42, 10.7, MAT.orangeDeep);
      cylM(0.15, 0.10, 12, px, 2.76, 10.7, MAT.machineDark);
      polylineTube(CTX.stat, [[px, 3.10, 10.70], [px + 0.15, 2.92, 10.60], [px + 0.34, 2.80, 10.42], [px + 0.56, 2.76, 10.36]], 0.022, MAT.rubber);
    }
    /* test console (north side) */
    BB(1.12, 0.08, 0.92, 7.95, 0, 8.62, MAT.steelDark);
    BB(1.06, 1.78, 0.86, 7.95, 0.08, 8.62, MAT.machineDark);
    B(0.94, 0.44, 0.04, 7.95, 1.32, 9.06, MAT.machineDark, { cast: false });
    planeS(0.72, 0.40, 7.95, 1.32, 9.085, MAT.screen, 0);
    B(0.86, 0.10, 0.30, 7.95, 1.00, 9.22, MAT.machineGrey, { cast: false });
    B(0.56, 0.05, 0.20, 7.95, 1.06, 9.22, MAT.black, { cast: false });
    for (const kx of [7.66, 7.82, 7.98]) B(0.08, 0.05, 0.05, kx, 1.11, 9.30, kx === 7.82 ? MAT.ledGreen : MAT.ledAmber, { cast: false });
    cylM(0.07, 0.24, 10, 7.95, 1.96, 8.62, MAT.orangeDeep);
    cylM(0.075, 0.16, 10, 7.95, 2.14, 8.62, MAT.ledGreen, { cast: false });
    cylM(0.075, 0.16, 10, 7.95, 2.32, 8.62, MAT.ledAmber, { cast: false });
    cylM(0.075, 0.16, 10, 7.95, 2.50, 8.62, MAT.ledRed, { cast: false });
    cylM(0.09, 0.06, 10, 7.95, 2.63, 8.62, MAT.machineDark);
    /* analyzer cabinet */
    BB(0.98, 0.08, 0.90, 9.20, 0, 8.66, MAT.steelDark);
    BB(0.94, 1.96, 0.84, 9.20, 0.08, 8.66, MAT.machineGrey);
    B(0.84, 0.34, 0.04, 9.20, 1.46, 9.09, MAT.machineDark, { cast: false });
    planeS(0.54, 0.26, 9.20, 1.46, 9.115, MAT.screenAmber, 0);
    for (let k = 0; k < 5; k++) B(0.66, 0.035, 0.03, 9.20, 1.06 + k * 0.06, 9.09, MAT.machineDark, { cast: false });
    for (let k = 0; k < 4; k++) B(0.07, 0.07, 0.03, 9.04 + k * 0.11, 0.82, 9.09, k === 0 ? MAT.ledGreen : k === 1 ? MAT.ledAmber : MAT.machineDark, { cast: false });
    B(0.86, 0.30, 0.03, 9.20, 0.50, 9.09, MAT.plate, { cast: false });
    B(0.90, 0.08, 0.86, 9.20, 2.08, 8.66, MAT.machineDark, { cast: false });
    /* test-lead / breaker rack */
    BB(0.66, 0.08, 0.74, 10.48, 0, 8.70, MAT.steelDark);
    BB(0.62, 1.62, 0.68, 10.48, 0.08, 8.70, MAT.machineDark);
    for (let k = 0; k < 4; k++) B(0.12, 0.26, 0.03, 10.30 + k * 0.13, 1.30, 9.04, k === 0 ? MAT.ledGreen : k === 3 ? MAT.ledRed : MAT.machineGrey, { cast: false });
    B(0.44, 0.22, 0.03, 10.48, 0.86, 9.04, MAT.orangeDeep, { cast: false });
    /* charging contact arm on the south side */
    BB(0.46, 0.10, 0.46, 10.05, 0, 12.46, MAT.steelDark);
    BB(0.36, 0.88, 0.36, 10.05, 0.10, 12.46, MAT.machineDark);
    BB(0.10, 1.40, 0.10, 10.05, 0.98, 12.46, MAT.steel);
    B(0.10, 0.10, 1.34, 10.05, 2.38, 11.82, MAT.steel);
    cylM(0.045, 0.74, 8, 9.98, 2.02, 11.28, MAT.steel);
    B(0.28, 0.22, 0.30, 9.98, 1.62, 11.28, MAT.machineDark);
    B(0.20, 0.10, 0.22, 9.98, 1.50, 11.28, MAT.orangeDeep);
    cylM(0.07, 0.16, 10, 9.98, 1.38, 11.28, MAT.copper);
    polylineTube(CTX.stat, [[9.98, 1.60, 11.28], [10.22, 1.92, 11.52], [10.22, 2.30, 11.96], [10.08, 2.40, 12.34], [10.03, 1.72, 12.44]], 0.032, MAT.rubber);
    B(0.36, 0.24, 0.05, 10.05, 1.54, 12.655, MAT.machineDark, { cast: false });
    planeS(0.30, 0.18, 10.05, 1.54, 12.685, MAT.screenAmber, 0);
    /* andon tower */
    BB(0.42, 0.08, 0.42, 11.05, 0, 12.86, MAT.steelDark);
    BB(0.12, 2.34, 0.12, 11.05, 0.08, 12.86, MAT.steel);
    cylM(0.13, 0.18, 12, 11.05, 2.30, 12.86, MAT.ledGreen, { cast: false });
    cylM(0.13, 0.18, 12, 11.05, 2.50, 12.86, MAT.ledAmber, { cast: false });
    cylM(0.13, 0.18, 12, 11.05, 2.70, 12.86, MAT.ledRed, { cast: false });
    cylM(0.16, 0.07, 12, 11.05, 2.82, 12.86, MAT.machineDark);
    B(0.06, 0.07, 0.20, 11.05, 1.78, 12.81, MAT.steelDark, { cast: false });
    miniSign(CTX.stat, 0.78, 0.39, 11.05, 1.78, 12.72, "andon", 0);
    stationSign(cx, BP.signZ, "bp03");
    /* barcode scanner gate at the outfeed */
    BB(0.10, 1.96, 0.10, 10.58, 0, 9.86, MAT.steelDark);
    BB(0.10, 1.96, 0.10, 10.58, 0, 11.54, MAT.steelDark);
    B(0.10, 0.10, 1.78, 10.58, 1.99, 10.70, MAT.steelDark);
    B(0.20, 0.14, 0.32, 10.58, 1.86, 10.70, MAT.machineDark, { cast: false });
    B(0.05, 0.05, 0.26, 10.58, 1.77, 10.70, MAT.ledGreen, { cast: false });
    miniSign(CTX.stat, 0.78, 0.39, 10.58, 2.26, 10.70, "safe", 0);
  }

  function buildBPStaging() {
    const sv = CTX.sv;
    addVCGeo(cartGeo(), 12.7, 0, 9.35, Math.PI / 2, true);
    addVCGeo(CTX.packGeos[3], 12.7, 0.52, 9.35, Math.PI / 2, true);
    addVCGeo(cartGeo(), 12.7, 0, 11.95, Math.PI / 2, true);
    addVCGeo(CTX.packGeos[3], 12.7, 0.52, 11.95, Math.PI / 2, true);
    /* handoff board facing west */
    for (const sz of [9.10, 12.30]) {
      BB(0.12, 3.05, 0.12, 13.68, 0, sz, MAT.steel);
      B(0.36, 0.06, 0.36, 13.68, 0.03, sz, MAT.steelDark, { cast: false });
    }
    B(0.14, 0.10, 3.42, 13.68, 3.10, 10.70, MAT.steel, { cast: false });
    BB(0.12, 0.94, 3.18, 13.68, 2.15, 10.70, MAT.machineDark);
    atlasPlane(3.0, 0.78, 13.61, 2.62, 10.70, "packOut", 0, -Math.PI / 2);
    B(0.06, 0.05, 2.9, 13.60, 3.06, 10.70, MAT.ledAmber, { cast: false });
    /* loose empty trays beside the carts */
    sv.b(0.94, 0.14, 0.72, 11.65, 0.16, 13.45, C.alu);
    sv.b(0.90, 0.12, 0.68, 11.65, 0.28, 13.45, C.aluDark);
  }

  /* ===============================================================
     DU LINE — pallet conveyor, racks, DU-01, test rig, staging
     =============================================================== */
  function buildDUConveyor() {
    const xm = (DU.x0 + DU.x1) / 2, L = DU.x1 - DU.x0;
    for (const s of [-1, 1]) {
      B(L, 0.22, 0.18, xm, 0.28, DU.z + s * 0.92, MAT.steelDark);
      B(L, 0.06, 0.26, xm, 0.41, DU.z + s * 0.92, MAT.steel);
      B(L, 0.03, 0.05, xm, 0.30, DU.z + s * 1.03, MAT.ledAmber, { cast: false });
    }
    for (let x = DU.x0 + 0.55; x <= DU.x1 - 0.35; x += 2.1) {
      B(0.16, 0.38, 2.10, x, 0.19, DU.z, MAT.steelDark);
      B(0.46, 0.07, 2.4, x, 0.035, DU.z, MAT.steelDark, { cast: false });
    }
    for (let x = DU.x0 + 0.40; x < DU.x1 - 0.16; x += 0.58) {
      addCylinder(CTX.stat, 0.056, 0.056, 1.74, 8, x, 0.50, DU.z, MAT.steel, { rotX: Math.PI / 2, cast: false, receive: true });
    }
    B(0.24, 0.16, 1.96, DU.x0 - 0.10, 0.44, DU.z, MAT.yellow);
    B(0.24, 0.16, 1.96, DU.x1 + 0.10, 0.44, DU.z, MAT.yellow);
    /* station base plate + pallet guide rails */
    B(14.4, 0.05, 2.62, 3.0, 0.04, DU.z, MAT.steelDark, { cast: false });
    for (const sz of [-0.78, 0.78]) {
      B(14.2, 0.06, 0.10, 3.0, 0.47, DU.z + sz, MAT.steel, { cast: false });
      for (let x = -4.6; x < 11.0; x += 1.9) {
        B(0.12, 0.10, 0.12, x, 0.47, DU.z + sz, MAT.yellow, { cast: false });
      }
    }
  }

  function buildDUStatic() {
    const sv = CTX.sv;
    /* ---- north strip: motor / reducer / inverter racks, flow bins, kanban ---- */
    motorRack(sv, -4.35, 22.25);
    reducerRack(sv, -3.05, 22.25);
    inverterRack(sv, -2.05, 22.25);
    flowRack(sv, -1.05, 22.25, 0);
    flowRack(sv, 0.15, 22.25, 1);
    kanbanBoard(2.95, 21.62, "kanban");
    /* DU test console + analyzer cabinets on the north side (facing the test rig) */
    BB(0.92, 0.08, 0.86, 5.85, 0, 22.25, MAT.steelDark);
    BB(0.88, 1.78, 0.82, 5.85, 0.08, 22.25, MAT.machineDark);
    B(0.78, 0.42, 0.04, 5.85, 1.34, 22.68, MAT.machineDark, { cast: false });
    planeS(0.58, 0.38, 5.85, 1.34, 22.705, MAT.screen, 0);
    B(0.70, 0.09, 0.28, 5.85, 1.02, 22.84, MAT.machineGrey, { cast: false });
    B(0.44, 0.05, 0.18, 5.85, 1.08, 22.84, MAT.black, { cast: false });
    cylM(0.07, 0.22, 10, 5.85, 1.96, 22.25, MAT.orangeDeep);
    cylM(0.075, 0.16, 10, 5.85, 2.14, 22.25, MAT.ledGreen, { cast: false });
    cylM(0.075, 0.16, 10, 5.85, 2.32, 22.25, MAT.ledAmber, { cast: false });
    cylM(0.075, 0.16, 10, 5.85, 2.50, 22.25, MAT.ledRed, { cast: false });
    BB(0.84, 0.08, 0.86, 6.92, 0, 22.25, MAT.steelDark);
    BB(0.80, 1.92, 0.82, 6.92, 0.08, 22.25, MAT.machineGrey);
    B(0.68, 0.30, 0.04, 6.92, 1.46, 22.68, MAT.machineDark, { cast: false });
    planeS(0.46, 0.24, 6.92, 1.46, 22.705, MAT.screenAmber, 0);
    for (let k = 0; k < 5; k++) B(0.56, 0.035, 0.03, 6.92, 1.06 + k * 0.06, 22.68, MAT.machineDark, { cast: false });
    for (let k = 0; k < 4; k++) B(0.07, 0.07, 0.03, 6.78 + k * 0.10, 0.82, 22.68, k === 0 ? MAT.ledGreen : k === 1 ? MAT.ledAmber : MAT.machineDark, { cast: false });
    B(0.72, 0.30, 0.03, 6.92, 0.50, 22.68, MAT.plate, { cast: false });
    /* empty pallet stack + WIP bins on the north-east strip */
    for (let k = 0; k < 4; k++) sv.b(1.18, 0.09, 1.0, 8.30, 0.06 + k * 0.10, 22.30, C.wood);
    for (let k = 0; k < 3; k++) sv.b(0.36, 0.32, 0.40, 9.02 + (k % 2) * 0.38, 0.18 + Math.floor(k / 2) * 0.34, 22.30, k === 1 ? C.blueBin : C.wood);
    sv.b(0.98, 0.62, 0.72, 9.55, 0.33, 22.48, C.blueBin);
    sv.b(1.02, 0.07, 0.76, 9.55, 0.67, 22.48, C.dark);
    sv.b(0.28, 0.10, 0.02, 9.55, 0.42, 22.86, C.white);

    /* ---- robots, light curtains, torque arm, test rig, fence ---- */
    for (const rx of [-3.3, 0.4, 3.9]) {
      robotPedestal(rx, DU.robotZ);
      lightCurtain(rx - 1.06, 28.06, rx + 1.06, 28.06);
    }
    /* torque arm / twin nutrunner */
    BB(0.98, 0.10, 0.98, 5.63, 0, 27.95, MAT.steelDark);
    BB(0.30, 0.86, 0.30, 5.56, 0.10, 27.95, MAT.machineDark);
    BB(0.20, 2.30, 0.20, 5.56, 0.96, 27.95, MAT.steel);
    B(0.26, 0.22, 0.26, 5.56, 3.22, 27.95, MAT.orangeDeep);
    B(0.20, 0.20, 1.72, 5.56, 3.10, 27.10, MAT.steel);
    B(0.14, 1.30, 0.14, 5.56, 2.60, 27.95, MAT.steelDark, { rotX: -0.62, cast: false });
    for (const nz of [26.26, 26.02]) {
      cylM(0.075, 0.52, 10, 5.56, 2.80, nz, MAT.steel);
      cylM(0.11, 0.18, 10, 5.56, 2.48, nz, MAT.orangeDeep);
      cylM(0.045, 0.24, 8, 5.56, 2.28, nz, MAT.steel);
      polylineTube(CTX.stat, [[5.56, 3.06, 27.60], [5.70, 2.92, 27.30], [5.68, 2.80, 26.70], [5.60, 2.76, 26.34]], 0.026, MAT.rubber);
    }
    B(0.60, 0.08, 0.44, 5.56, 3.24, 27.28, MAT.machineDark, { cast: false });
    planeS(0.34, 0.22, 5.56, 3.24, 27.06, MAT.screen, 0);

    /* spin test rig (south side of the conveyor) */
    BB(1.50, 0.18, 1.66, 7.50, 0, 28.30, MAT.steelDark);
    B(1.28, 0.04, 1.42, 7.50, 0.20, 28.30, MAT.plate, { cast: false });
    BB(0.72, 0.80, 0.72, 7.34, 0.20, 28.08, MAT.machineDark);
    cylM(0.22, 0.86, 14, 7.34, 1.06, 27.72, MAT.machineGrey, { rx: Math.PI / 2 });
    cylM(0.20, 0.10, 14, 7.34, 1.06, 28.18, MAT.orangeDeep, { rx: Math.PI / 2 });
    cylM(0.075, 0.06, 10, 7.34, 1.06, 26.30, MAT.steel, { rx: Math.PI / 2 });
    /* static coupling shaft from the spindle to the DU output */
    cylM(0.06, 1.40, 10, 7.34, 0.98, 27.00, MAT.steel, { rx: Math.PI / 2 });
    cylM(0.10, 0.10, 10, 7.34, 0.98, 27.72, MAT.aluDark, { rx: Math.PI / 2 });
    B(0.36, 0.08, 1.10, 7.34, 1.18, 26.84, MAT.orange);
    B(0.32, 0.05, 1.04, 7.34, 1.13, 26.84, MAT.yellow, { cast: false });
    for (const sx of [-1, 1]) B(0.06, 0.36, 0.06, 7.34 + sx * 0.24, 1.00, 27.34, MAT.steelDark, { cast: false });
    B(0.86, 0.12, 0.86, 7.34, 0.24, 28.08, MAT.steelDark, { cast: false });
    B(0.18, 0.62, 0.64, 7.94, 0.55, 27.70, MAT.machineDark);
    planeS(0.34, 0.22, 7.94, 0.70, 27.37, MAT.screenAmber, 0);
    /* test console (south-east of the rig, screens face north + west) */
    BB(0.86, 0.08, 0.80, 8.74, 0, 28.06, MAT.steelDark);
    BB(0.82, 1.74, 0.76, 8.74, 0.08, 28.06, MAT.machineDark);
    B(0.72, 0.42, 0.04, 8.74, 1.36, 27.66, MAT.machineDark, { cast: false });
    planeS(0.54, 0.36, 8.74, 1.36, 27.635, MAT.screen, Math.PI);
    B(0.04, 0.36, 0.60, 8.32, 1.36, 28.06, MAT.machineDark, { cast: false });
    planeS(0.46, 0.28, 8.295, 1.36, 28.06, MAT.screenAmber, -Math.PI / 2);
    B(0.66, 0.09, 0.28, 8.74, 1.02, 27.50, MAT.machineGrey, { cast: false });
    B(0.42, 0.05, 0.18, 8.74, 1.08, 27.50, MAT.black, { cast: false });
    cylM(0.07, 0.22, 10, 8.74, 1.94, 28.06, MAT.orangeDeep);
    cylM(0.075, 0.16, 10, 8.74, 2.12, 28.06, MAT.ledGreen, { cast: false });
    cylM(0.075, 0.16, 10, 8.74, 2.30, 28.06, MAT.ledAmber, { cast: false });
    cylM(0.075, 0.16, 10, 8.74, 2.48, 28.06, MAT.ledRed, { cast: false });
    B(0.08, 0.26, 0.08, 8.74, 1.95, 27.72, MAT.steelDark, { cast: false });
    miniSign(CTX.stat, 0.78, 0.39, 8.74, 2.12, 27.66, "andon", Math.PI);
    /* spin test rig floor bay + warning text */
    bayMarks(6.74, 27.42, 8.98, 29.30, 0.5, MAT.yellow);

    /* ---- safety fence behind the DU robot cell / test rig ---- */
    const fenceZ = 29.52;
    for (const seg of [[-5.0, -1.55], [-1.15, 2.25], [2.65, 5.95], [6.45, 9.35]]) {
      const len = seg[1] - seg[0], mx = (seg[0] + seg[1]) / 2;
      addPlane(CTX.stat, len - 0.08, 1.56, mx, 0.94, fenceZ, MAT.fence, { receive: false });
      B(len, 0.07, 0.07, mx, 1.74, fenceZ, MAT.steelDark, { cast: false });
      B(len, 0.07, 0.07, mx, 0.16, fenceZ, MAT.steelDark, { cast: false });
    }
    for (const px of [-5.0, -1.55, -1.15, 2.25, 2.65, 5.95, 6.45, 9.35]) {
      BB(0.10, 1.80, 0.10, px, 0, fenceZ, MAT.steelDark);
      B(0.34, 0.05, 0.34, px, 0.025, fenceZ, MAT.steelDark, { cast: false });
      B(0.16, 0.14, 0.08, px, 1.86, fenceZ, MAT.yellow, { cast: false });
    }
    miniSign(CTX.stat, 0.78, 0.39, -3.40, 1.10, fenceZ + 0.055, "safe", 0);
    miniSign(CTX.stat, 0.78, 0.39, 7.40, 1.10, fenceZ + 0.055, "safe", 0);

    /* ---- jib hoist at the west end of the DU line ---- */
    BB(0.56, 0.10, 0.56, -5.62, 0, 27.62, MAT.steelDark);
    BB(0.24, 3.30, 0.24, -5.62, 0.10, 27.62, MAT.steel);
    B(0.26, 0.26, 0.26, -5.62, 3.46, 27.62, MAT.orangeDeep);
    B(0.18, 0.20, 2.10, -5.62, 3.32, 26.60, MAT.steel);
    B(0.12, 0.86, 0.12, -5.62, 2.84, 27.62, MAT.steelDark, { rotX: 0.62, cast: false });
    B(0.30, 0.20, 0.36, -5.62, 3.10, 25.86, MAT.machineDark);
    B(0.16, 0.30, 0.16, -5.62, 2.86, 25.86, MAT.orangeDeep);
    cylM(0.026, 0.72, 6, -5.62, 2.36, 25.86, MAT.steelDark, { cast: false });
    B(0.22, 0.14, 0.08, -5.62, 1.96, 25.86, MAT.steel);
    cylM(0.08, 0.04, 8, -5.62, 1.90, 25.86, MAT.steelDark, { rotX: Math.PI / 2 });
    B(0.20, 0.16, 0.22, -5.42, 2.60, 27.10, MAT.machineDark);
    polylineTube(CTX.stat, [[-5.62, 3.02, 27.10], [-5.62, 3.20, 26.40], [-5.62, 3.16, 25.94]], 0.025, MAT.rubber);

    /* ---- south storage racks along z 30.9..32.7 ---- */
    const sz0 = 31.78;
    duRackSection(sv, -4.15, sz0, 0);
    duRackSection(sv, -1.05, sz0, 1);
    duRackSection(sv, 2.45, sz0, 2);
    duRackSection(sv, 5.85, sz0, 3);
    duRackSection(sv, 9.05, sz0, 4);
    for (const rx of [-5.0, -3.3, -1.6, 1.4, 3.5, 5.0, 6.7, 8.2, 9.9]) {
      BB(0.08, 2.0, 0.08, rx, 0, 30.98, MAT.steelDark, { cast: false });
      BB(0.08, 2.0, 0.08, rx, 0, 32.58, MAT.steelDark, { cast: false });
    }
    B(14.9, 0.08, 0.08, 2.45, 2.02, 30.98, MAT.steelDark, { cast: false });
    B(14.9, 0.08, 0.08, 2.45, 2.02, 32.58, MAT.steelDark, { cast: false });

    /* DU-01 station sign on the north side, facing the zone camera */
    stationSign(DU.cx, DU.signZ, "du01");
  }

  function buildDUStaging() {
    const sv = CTX.sv;
    /* complete drive unit on the outfeed conveyor */
    addVCGeo(CTX.duGeos[3], 10.55, DU.rideY, DU.z, 0, true);
    /* two staged drive units on wheeled carts */
    addVCGeo(cartGeo(), 12.65, 0, 23.90, Math.PI / 2, true);
    addVCGeo(CTX.duGeos[3], 12.65, 0.51, 23.90, Math.PI / 2, true);
    addVCGeo(cartGeo(), 12.65, 0, 28.00, Math.PI / 2, true);
    addVCGeo(CTX.duGeos[3], 12.65, 0.51, 28.00, Math.PI / 2, true);
    /* handoff board facing west */
    for (const sz of [24.05, 26.35]) {
      BB(0.12, 3.05, 0.12, 13.68, 0, sz, MAT.steel);
      B(0.36, 0.06, 0.36, 13.68, 0.03, sz, MAT.steelDark, { cast: false });
    }
    B(0.14, 0.10, 3.42, 13.68, 3.10, 25.20, MAT.steel, { cast: false });
    BB(0.12, 0.94, 3.18, 13.68, 2.15, 25.20, MAT.machineDark);
    atlasPlane(3.0, 0.78, 13.61, 2.62, 25.20, "duOut", 0, -Math.PI / 2);
    B(0.06, 0.05, 2.9, 13.60, 3.06, 25.20, MAT.ledAmber, { cast: false });
    /* loose pallets and a labelling stand by the staging bays */
    for (let k = 0; k < 3; k++) sv.b(1.18, 0.09, 1.0, 11.10, 0.06 + k * 0.10, 29.40, C.wood);
    sv.b(0.44, 0.10, 0.44, 12.05, 0.55, 30.62, C.steelDark);
    sv.b(0.10, 1.10, 0.10, 12.05, 0.55, 30.62, C.steel);
    sv.b(0.08, 0.38, 0.08, 12.05, 1.28, 30.62, C.steel);
    miniSign(CTX.stat, 0.70, 0.35, 12.05, 1.42, 30.58, "safe", 0);
  }

  /* ===============================================================
     Z05 WEST ENTRY PORTAL — hero sign facing the zone camera
     =============================================================== */
  function buildZ05Hero() {
    for (const pz of [8.35, 13.05]) {
      BB(0.22, 5.95, 0.22, -6.10, 0, pz, MAT.steel);
      B(0.62, 0.08, 0.62, -6.10, 0.04, pz, MAT.steelDark, { cast: false });
      for (const s of [-1, 1]) B(0.10, 0.36, 0.10, -6.10 + s * 0.22, 0.16, pz, MAT.steelDark, { cast: false });
      for (const s of [-1, 1]) B(0.10, 1.10, 0.10, -6.10, 4.10, pz + s * 0.42, MAT.steel, { rotX: s * 0.62, cast: false });
      B(0.26, 0.10, 0.26, -6.10, 5.98, pz, MAT.steelDark, { cast: false });
      B(0.34, 0.22, 0.07, -6.24, 1.42, pz + 0.12, MAT.orangeDeep, { cast: false });
      B(0.26, 0.12, 0.05, -6.28, 1.42, pz + 0.12, MAT.white, { cast: false });
    }
    B(0.26, 0.20, 5.10, -6.10, 4.62, 10.70, MAT.steel);
    B(0.14, 1.32, 4.92, -6.10, 5.30, 10.70, MAT.machineDark, { cast: false });
    atlasPlane(4.80, 1.20, -6.19, 5.30, 10.70, "z05", 0, -Math.PI / 2);
    B(0.07, 0.06, 4.70, -6.22, 4.56, 10.70, MAT.ledAmber, { cast: false });
    B(0.07, 0.06, 4.70, -6.17, 6.00, 10.70, MAT.ledCool, { cast: false });
    /* floor bay outline in front of the portal + eastbound arrow */
    B(0.10, 0.014, 5.10, -7.35, PY, 10.70, MAT.yellow, { cast: false, receive: false });
    chevronX(-6.95, 10.70, MAT.yellow);
  }

  /* ===============================================================
     LIGHTING — Z05 high-bays + CHG canopy/roof fixtures + glow pools
     =============================================================== */
  function highbay(x, z, mat) {
    B(2.6, 0.14, 0.34, x, 11.62, z, MAT.steelDark, { cast: false });
    B(2.3, 0.05, 0.24, x, 11.52, z, mat || MAT.ledCool, { cast: false });
    B(0.24, 0.16, 0.24, x, 11.72, z, MAT.steelDark, { cast: false });
    for (const sx of [-0.95, 0.95]) lineBetween(CTX.stat, [x + sx, 11.69, z], [x + sx, 13.5, z], 0.018, MAT.steel);
  }
  function buildLighting() {
    const FIX = [
      [-6.6, 10.7, 0], [-1.6, 10.7, 0], [3.6, 10.7, 0], [10.6, 10.7, 0],
      [-6.6, 26.0, 0], [-1.6, 26.0, 0], [3.6, 26.0, 0], [10.6, 26.0, 0],
      [-4.5, 18.0, 0], [4.5, 18.0, 0], [10.6, 18.0, 0],
      [0.5, 5.5, 1], [8.8, 5.5, 1],
      [65.5, 34.2, 1], [70.6, 34.2, 1],
    ];
    for (const f of FIX) highbay(f[0], f[1], f[2] ? MAT.ledWarm : MAT.ledCool);
    /* soft pooled glow over the two lines and the charging bay (sprites) */
    for (const g of [[-1.6, 11.0, 10.7, 0xffe6c2, 10.5, 0.20], [-1.6, 11.0, 26.0, 0xffe6c2, 10.5, 0.19], [68.0, 4.9, 34.4, 0xffe6c2, 9.0, 0.18]]) {
      const sp = glowSprite(CTX.group, g[3], g[4], g[5], TEX.glowTight);
      sp.position.set(g[0], g[1], g[2]);
    }
  }

  /* ===============================================================
     Z07 · CHG-01 — charging island, DC posts, console, cables, cars,
                    solar canopy, signage
     =============================================================== */
  function buildCHGFloor() {
    /* south walkway edge is painted by the building; keep a clean bay here */
    fRect(CHG.islandX0, CHG.islandZ0, CHG.islandX1, CHG.islandZ1, 0.10, MAT.yellow);
    fLineX(CHG.stallX0, CHG.stallX1, CHG.stallZ0, 0.12, MAT.yellow);
    fLineX(CHG.stallX0, CHG.stallX1, CHG.stallZ1, 0.12, MAT.yellow);
    for (const x of [CHG.stallX0, 68.15, CHG.stallX1]) fLineZ(CHG.stallZ0, CHG.stallZ1, x, 0.12, MAT.yellow);
    for (let x = CHG.stallX0 + 0.5; x < CHG.stallX1; x += 0.9) {
      if (Math.abs(x - 68.15) < 0.55 || Math.abs(x - 63.4) < 0.55 || Math.abs(x - 72.9) < 0.55) continue;
      B(0.46, 0.014, 0.08, x, PY, CHG.stallZ0 + 0.20, MAT.white, { rotY: 0.62, cast: false, receive: false });
    }
    /* painted strip between EOL lane B boundary (z=31.0) and the island */
    floorDecal(2.70, 0.675, 64.85, 32.14, "chg01");
    floorDecal(1.62, 0.81, 67.35, 32.12, "chgWide");
    floorDecal(1.62, 0.81, 70.55, 32.12, "chgWide");
    fLineX(62.35, 72.90, 31.62, 0.08, MAT.yellow);
    B(10.40, 0.014, 0.16, 67.55, PY, 32.44, MAT.hazard, { cast: false, receive: false });
    /* wheel-stop bay hints */
    for (const wx of [67.50, 72.80]) B(0.24, 0.014, 1.36, wx, PY + 0.01, CHG.carZ, MAT.yellow, { cast: false, receive: false });
  }

  function dcPost(x) {
    const z = CHG.postZ, top = CHG.islandTop;
    BB(0.50, 0.09, 0.50, x, top, z, MAT.steelDark);
    for (const sx of [-0.19, 0.19]) for (const sz of [-0.19, 0.19]) B(0.07, 0.07, 0.07, x + sx, top + 0.13, z + sz, MAT.steel, { cast: false });
    BB(0.40, 1.46, 0.34, x, top + 0.09, z, MAT.machineDark);
    B(0.44, 0.10, 0.38, x, top + 1.61, z, MAT.machineDark, { cast: false });
    B(0.42, 0.12, 0.36, x, top + 1.50, z, MAT.orange);
    /* north-facing screen panel + status LED bar */
    B(0.34, 0.46, 0.03, x, top + 1.22, z - 0.175, MAT.machineDark, { cast: false });
    planeS(0.27, 0.21, x, top + 1.26, z - 0.198, MAT.screen, Math.PI);
    B(0.30, 0.055, 0.03, x, top + 1.00, z - 0.178, MAT.ledGreen, { cast: false });
    B(0.11, 0.11, 0.03, x - 0.11, top + 0.84, z - 0.178, MAT.orangeDeep, { cast: false });
    B(0.11, 0.11, 0.03, x + 0.02, top + 0.84, z - 0.178, MAT.machineGrey, { cast: false });
    B(0.24, 0.11, 0.02, x + 0.08, top + 0.66, z - 0.176, MAT.white, { cast: false });
    /* cooling fins on both sides + cable holster */
    for (let k = 0; k < 5; k++) {
      B(0.03, 0.26, 0.05, x - 0.21, top + 0.52 + k * 0.07, z - 0.08, MAT.machineGrey, { cast: false });
      B(0.03, 0.26, 0.05, x + 0.21, top + 0.52 + k * 0.07, z - 0.08, MAT.machineGrey, { cast: false });
    }
    B(0.10, 0.26, 0.10, x + 0.27, top + 0.86, z - 0.02, MAT.machineGrey, { cast: false });
    B(0.14, 0.09, 0.14, x + 0.27, top + 1.02, z - 0.02, MAT.orangeDeep, { cast: false });
    B(0.10, 0.07, 0.54, x, top + 0.03, z + 0.28, MAT.steelDark, { cast: false });
    B(0.16, 0.10, 0.16, x, top + 0.11, z, MAT.steelDark, { cast: false });
    /* top beacon mast base (lit sphere is instanced) */
    cylM(0.07, 0.10, 8, x, top + 1.82, z, MAT.steelDark, { cast: false });
  }

  function buildCHGStatic() {
    const sv = CTX.sv;
    const top = CHG.islandTop;

    /* ---- charging island curb + steel deck ---- */
    BB(CHG.islandX1 - CHG.islandX0, 0.14, CHG.islandZ1 - CHG.islandZ0, (CHG.islandX0 + CHG.islandX1) / 2, 0.02, (CHG.islandZ0 + CHG.islandZ1) / 2, MAT.concreteDark);
    B(CHG.islandX1 - CHG.islandX0 - 0.24, 0.03, CHG.islandZ1 - CHG.islandZ0 - 0.22, (CHG.islandX0 + CHG.islandX1) / 2, top + 0.005, 33.15, MAT.plate, { cast: false });
    B(CHG.islandX1 - CHG.islandX0 - 0.20, 0.10, 0.04, (CHG.islandX0 + CHG.islandX1) / 2, 0.10, CHG.islandZ1 + 0.02, MAT.hazard, { cast: false });
    /* cable trough along the island back */
    B(9.6, 0.07, 0.16, 67.55, top + 0.06, 33.60, MAT.steelDark, { cast: false });
    for (let k = 0; k < 8; k++) B(0.34, 0.02, 0.18, 63.5 + k * 1.2, top + 0.105, 33.60, MAT.galv, { cast: false });

    /* ---- three DC fast-charge posts ---- */
    for (const px of CHG.posts) dcPost(px);

    /* ---- charging test console at the west end of the island ---- */
    BB(0.62, 0.08, 0.64, 62.86, top, 33.14, MAT.steelDark);
    BB(0.56, 0.88, 0.58, 62.86, top + 0.08, 33.14, MAT.machineDark);
    B(0.60, 0.38, 0.14, 62.86, top + 1.18, 33.00, MAT.machineDark, { rotX: -0.38, cast: false });
    planeS(0.52, 0.30, 62.86, top + 1.20, 32.915, MAT.screen, Math.PI);
    B(0.40, 0.20, 0.03, 62.86, top + 0.66, 32.83, MAT.machineGrey, { cast: false });
    for (let k = 0; k < 3; k++) B(0.07, 0.05, 0.03, 62.72 + k * 0.11, top + 0.80, 32.83, k === 1 ? MAT.ledGreen : MAT.machineGrey, { cast: false });
    cylM(0.05, 0.08, 8, 63.00, top + 1.10, 32.86, MAT.ledRed, { cast: false });
    B(0.04, 0.26, 0.36, 62.57, top + 0.62, 33.14, MAT.machineGrey, { cast: false });
    planeS(0.26, 0.18, 62.548, top + 0.76, 33.14, MAT.screenAmber, -Math.PI / 2);
    miniSign(CTX.stat, 0.46, 0.23, 62.86, top + 0.42, 32.84, "chgWide", 0);
    cylM(0.045, 0.80, 8, 63.12, top + 0.14, 33.46, MAT.rubber, { cast: false });

    /* ---- cables + connectors (post 1 → car 1, post 2 → car 2, post 3 coiled) ----
       With the assembly hero car the gun plugs into its left-rear port
       (see HERO_PORT); the fallback EV car keeps its own port/gun pose. */
    const hero = chgHeroRef();
    CTX.chgHero = hero;
    if (hero) {
      CHG.cars.forEach((c, ci) => {
        const port = chgPortWorld(c, true);
        const at = (d, dx, dy, dz) => [port.x + port.n[0] * d + (dx || 0), port.y + port.n[1] * d + (dy || 0), port.z + port.n[2] * d + (dz || 0)];
        /* gun body: 0.12 × 0.15 × 0.22 m; tip reaches the port ring, angled along the port normal */
        const gc = at(0.12);
        sv.b(0.12, 0.15, 0.22, gc[0], gc[1], gc[2], C.dark, { rx: port.rx, ry: port.ry });
        const oc = at(0.172);
        sv.b(0.132, 0.042, 0.05, oc[0], oc[1], oc[2], C.orangeDeep, { rx: port.rx, ry: port.ry });
        const gi = at(0.222);
        sv.b(0.070, 0.070, 0.05, gi[0], gi[1], gi[2], C.green, { rx: port.rx, ry: port.ry });
        /* rubber cable: post holster → droop loop → up into the gun underside */
        const end = at(0.20, 0, -0.062, 0);
        const postX = CHG.posts[ci];
        const L = [postX + 0.39, 0.55, 33.60];
        const mix = (k, y, zk) => [L[0] + (end[0] - L[0]) * k, y, L[2] + (end[2] - L[2]) * zk];
        const cable = [
          [postX + 0.23, 1.22, 33.15], [postX + 0.43, 0.72, 33.28], L,
          mix(0.35, 0.63, 0.40), mix(0.68, 0.75, 0.72), mix(0.90, 0.84, 0.90), end,
        ];
        sv.tube(cable, 0.038, C.rubber, 6);
      });
    } else {
      sv.tube([[63.78, 1.22, 33.15], [63.98, 0.72, 33.28], [63.94, 0.55, 33.60], [63.74, 0.68, 33.84], [63.60, 0.86, 33.92]], 0.038, C.rubber, 6);
      sv.tube([[68.68, 1.22, 33.15], [68.92, 0.70, 33.30], [68.98, 0.55, 33.62], [68.94, 0.70, 33.84], [68.88, 0.86, 33.92]], 0.038, C.rubber, 6);
      sv.b(0.13, 0.16, 0.20, 63.55, 0.86, 33.92, C.dark);
      sv.b(0.15, 0.05, 0.05, 63.55, 0.86, 33.86, C.orangeDeep);
      sv.b(0.09, 0.09, 0.06, 63.55, 0.86, 33.80, C.green);
      sv.b(0.13, 0.16, 0.20, 68.85, 0.86, 33.92, C.dark);
      sv.b(0.15, 0.05, 0.05, 68.85, 0.86, 33.86, C.orangeDeep);
      sv.b(0.09, 0.09, 0.06, 68.85, 0.86, 33.80, C.green);
    }
    sv.tube([[72.57, 1.12, 33.12], [72.79, 0.90, 33.20], [72.83, 0.62, 33.06], [72.67, 0.48, 32.94], [72.45, 0.54, 32.98], [72.33, 0.84, 33.08], [72.43, 1.08, 33.13]], 0.036, C.rubber, 6);
    sv.b(0.13, 0.16, 0.20, 72.60, 1.16, 33.13, C.dark);
    sv.b(0.15, 0.05, 0.05, 72.60, 1.16, 33.20, C.orangeDeep);
    sv.b(0.09, 0.09, 0.06, 72.60, 1.16, 33.26, C.green);

    /* ---- two charging cars, nose east, port on the north side ----
       Reuse the assembly stage-13 Model 3 hero car when present so CHG matches
       the assembly / EOL fleet exactly; otherwise fall back to the EV-built car
       (CTX.carGeos, built by buildChgCarGeos). Position/colour stay unchanged. */
    const carPaintGeo = hero ? hero.stage.paint : CTX.carGeos.paint;
    const carDarkGeo = hero ? hero.stage.dark : CTX.carGeos.dark;
    const carDarkMat = hero && hero.darkMat ? hero.darkMat : CTX.matEVDark;
    for (const c of CHG.cars) {
      const pm = new T.Mesh(carPaintGeo, MAT.paintBody[c.color]);
      pm.position.set(c.x, 0.015, CHG.carZ);
      pm.castShadow = true; pm.receiveShadow = true;
      CTX.stat.add(pm);
      const dm = new T.Mesh(carDarkGeo, carDarkMat);
      dm.position.set(c.x, 0.015, CHG.carZ);
      dm.castShadow = !hero; dm.receiveShadow = true;
      CTX.stat.add(dm);
    }
    /* wheel stops */
    for (const wx of [67.50, 72.80]) {
      B(0.22, 0.13, 1.36, wx, 0.075, CHG.carZ, MAT.yellow);
      for (const s of [-0.42, 0, 0.42]) B(0.23, 0.05, 0.16, wx, 0.12, CHG.carZ + s, MAT.black, { cast: false });
      B(0.34, 0.03, 0.34, wx, 0.02, CHG.carZ - 0.52, MAT.steelDark, { cast: false });
      B(0.34, 0.03, 0.34, wx, 0.02, CHG.carZ + 0.52, MAT.steelDark, { cast: false });
    }

    /* ---- solar canopy ---- */
    for (const p of CHG.canopyPosts) {
      BB(0.22, 4.15, 0.22, p[0], 0, p[1], MAT.steel);
      B(0.48, 0.08, 0.48, p[0], 0.04, p[1], MAT.steelDark, { cast: false });
      for (const sx of [-0.17, 0.17]) for (const sz of [-0.17, 0.17]) B(0.06, 0.10, 0.06, p[0] + sx, 0.11, p[1] + sz, MAT.steel, { cast: false });
      B(0.32, 0.12, 0.32, p[0], 4.08, p[1], MAT.steelDark, { cast: false });
      /* diagonal knee brace toward the roof centre */
      B(0.10, 0.10, 1.20, p[0] + (p[0] < 68 ? 0.44 : -0.44), 3.86, p[1] + (p[1] < 34 ? 0.38 : -0.38), MAT.steel, { rotY: p[1] < 34 ? -0.62 : 0.62, rotX: 0.45, cast: false });
    }
    for (const bz of [33.45, 35.72]) B(11.62, 0.22, 0.18, 68.10, 4.12, bz, MAT.steel);
    for (const bx of [62.25, 73.95]) B(0.18, 0.22, 2.45, bx, 4.12, 34.585, MAT.steel);
    B(11.80, 0.09, 3.16, 68.08, 4.42, 34.38, MAT.steelDark);
    B(11.74, 0.08, 0.18, 68.08, 4.48, 32.84, MAT.galv, { cast: false });
    B(11.74, 0.08, 0.18, 68.08, 4.48, 35.92, MAT.galv, { cast: false });
    /* solar array: 5 panels + frames (z 33.21..35.63) */
    for (let k = 0; k < 5; k++) {
      const px = 63.58 + k * 2.18;
      sv.b(2.00, 0.06, 2.42, px, 4.60, 34.40, C.solar);
      for (let j = 0; j < 3; j++) sv.b(0.035, 0.02, 2.42, px - 0.5 + j * 0.5, 4.635, 34.40, C.solarLine);
      sv.b(2.00, 0.02, 0.035, px, 4.635, 34.40 - 0.6, C.solarLine);
      sv.b(2.00, 0.02, 0.035, px, 4.635, 34.40 + 0.6, C.solarLine);
      B(0.10, 0.08, 2.52, px - 1.04, 4.54, 34.40, MAT.galv, { cast: false });
      B(0.10, 0.08, 2.52, px + 1.04, 4.54, 34.40, MAT.galv, { cast: false });
    }
    /* under-canopy LED strips + downlights */
    for (const lz of [33.28, 34.46, 35.64]) {
      B(10.7, 0.055, 0.10, 68.0, 4.27, lz, MAT.ledCool, { cast: false });
    }
    for (const lx of [63.55, 68.45, 72.35]) {
      cylM(0.14, 0.10, 10, lx, 4.02, 33.15, MAT.steelDark);
      cylM(0.11, 0.04, 10, lx, 3.96, 33.15, MAT.ledWarm, { cast: false });
    }
    /* gutter + downpipe at the west end */
    B(0.14, 0.14, 3.00, 62.22, 4.34, 34.38, MAT.galv, { cast: false });
    B(0.09, 3.60, 0.09, 62.26, 2.42, 35.80, MAT.galv, { cast: false });
    /* canopy signs: CHG-01 facing north, Z07 facing west */
    for (const sx of [66.75, 70.05]) B(0.08, 1.06, 0.08, sx, 5.08, 32.82, MAT.steel, { cast: false });
    signPlane(4.60, 1.12, 68.40, 5.18, 32.72, "chg01", Math.PI);
    for (const sz of [33.05, 35.05]) B(0.08, 1.02, 0.08, 62.36, 5.08, sz, MAT.steel, { cast: false });
    signPlane(3.60, 0.90, 62.19, 5.10, 34.10, "z07", -Math.PI / 2);
    /* beacon mast on the canopy north edge (instanced light sits at y 5.74) */
    B(0.09, 1.24, 0.09, 68.30, 5.06, 32.90, MAT.steel, { cast: false });
    B(0.24, 0.07, 0.24, 68.30, 4.48, 32.90, MAT.steelDark, { cast: false });
    B(0.16, 0.07, 0.16, 68.30, 5.64, 32.90, MAT.steelDark, { cast: false });

    /* ---- bollards + small standing totem ---- */
    for (const b of [[62.18, 32.32], [62.18, 35.85], [74.06, 35.85]]) {
      cylMB(0.085, 0.86, 12, b[0], 0.02, b[1], MAT.yellow);
      cylMB(0.10, 0.06, 12, b[0], 0.02, b[1], MAT.steelDark);
      B(0.20, 0.05, 0.20, b[0], 0.03, b[1], MAT.steelDark, { cast: false });
      cylM(0.095, 0.10, 12, b[0], 0.62, b[1], MAT.white, { cast: false });
    }
    BB(0.10, 1.70, 0.10, 62.24, 0, 34.10, MAT.steel);
    B(0.32, 0.06, 0.32, 62.24, 0.03, 34.10, MAT.steelDark, { cast: false });
    signPlane(1.04, 0.52, 62.16, 1.86, 34.10, "chgWide", -Math.PI / 2);
  }

  /* ===============================================================
     CLOSE-DISTANCE DETAIL GROUPS (KIT2 LOD, merged per material)
     =============================================================== */
  function buildCloseBP1(g) {
    const v = VCB(g, true);
    /* cell module terminals, ribs, busbars and rack hardware on both magazines */
    for (const rx of [-4.15, -2.35]) {
      for (const sy of [0.56, 1.12]) {
        for (const sx of [-0.55, 0, 0.55]) {
          const mx = rx + sx, my = sy + 0.04 + 0.20, mz = 8.78;
          v.b(0.08, 0.05, 0.12, mx - 0.13, my + 0.13, mz + 0.11, C.copper);
          v.b(0.08, 0.05, 0.12, mx + 0.13, my + 0.13, mz - 0.11, C.copper);
          v.b(0.46, 0.035, 0.05, mx, my + 0.17, mz, C.orangeDeep);
          v.b(0.10, 0.22, 0.44, mx - 0.23, my, mz, C.cellDark);
          v.b(0.10, 0.22, 0.44, mx + 0.23, my, mz, C.cellDark);
          for (let k = 0; k < 3; k++) v.b(0.30, 0.03, 0.03, mx, my - 0.06 + k * 0.055, mz + 0.225, C.cellBand);
        }
      }
      for (const sx of [-0.84, 0.84]) for (const sz of [-0.38, 0.38]) {
        v.b(0.14, 0.05, 0.14, rx + sx, 0.045, 8.78 + sz, C.steelDark);
        v.b(0.11, 0.12, 0.11, rx + sx, 0.12, 8.78 + sz, C.orangeDeep);
        v.b(0.09, 0.09, 0.09, rx + sx, 1.66, 8.78 + sz, C.steel);
      }
      for (const sy of [0.56, 1.12]) {
        v.b(0.48, 0.16, 0.02, rx - 0.52, sy + 0.20, 8.78 - 0.44, C.white);
        v.b(0.42, 0.10, 0.02, rx - 0.52, sy + 0.20, 8.78 - 0.45, C.orangeDeep);
      }
      v.b(0.58, 0.28, 0.03, rx + 0.38, 1.47, 8.78 + 0.45, C.orangeDeep);
      v.b(0.48, 0.17, 0.02, rx + 0.38, 1.47, 8.78 + 0.47, C.white);
      /* cell-module busbar run linking the shelf modules */
      v.b(1.50, 0.03, 0.05, rx, 1.36, 8.78 + 0.47, C.hv);
    }
    /* buffer shelf feed detail */
    for (const sx of [-0.40, 0.40]) {
      v.c(0.045, 0.045, 0.06, 10, -2.56 + sx, 0.90, 9.46 + 0.11, C.copper, { rx: Math.PI / 2 });
      v.c(0.045, 0.045, 0.06, 10, -2.56 + sx, 0.90, 9.46 - 0.11, C.copper, { rx: Math.PI / 2 });
    }
    v.b(1.86, 0.05, 0.06, -2.56, 0.665, 9.46 - 0.175, C.orangeDeep);
    v.b(0.36, 0.16, 0.02, -3.24, 0.44, 9.46 - 0.175, C.white);
    /* gantry post feet, gussets, photo eyes, cable trays */
    for (const gx of [-4.2, -0.6]) {
      for (const sx of [-0.22, 0.22]) for (const sz of [-0.22, 0.22]) v.c(0.035, 0.035, 0.05, 8, gx + sx, 0.09, 7.75 + sz, C.steel);
      v.b(0.30, 0.36, 0.10, gx, 0.42, 7.64, C.steelDark);
      v.b(0.26, 0.30, 0.08, gx, 0.42, 7.58, C.orangeDeep);
      v.c(0.07, 0.07, 0.05, 10, gx + 0.34, 0.60, 7.86, C.ledAmber);
      v.b(0.10, 0.10, 0.04, gx - 0.30, 0.60, 7.86, C.green);
      for (let k = 0; k < 5; k++) v.b(0.06, 0.06, 0.04, gx, 0.72 + k * 0.26, 7.87, C.steel);
      v.b(0.42, 0.10, 0.14, gx, 2.90, 7.80, C.steelDark);
      v.c(0.055, 0.055, 0.16, 10, gx + 0.34, 2.90, 7.80, C.orange);
    }
    for (let k = 0; k < 14; k++) {
      const bx = -4.02 + k * 0.25;
      v.b(0.20, 0.10, 0.24, bx, 3.80, 7.75, C.machineDark);
      v.b(0.16, 0.04, 0.18, bx, 3.86, 7.75, C.steel);
    }
    for (const cx of [-4.02, -2.4, -0.78]) v.b(0.08, 0.16, 0.10, cx, 3.70, 7.62, C.steel);
    /* cell robot base bolts, safety label, dress-pack conduit */
    const rx = -4.62, rz = 12.35;
    for (const sx of [-0.38, 0.38]) for (const sz of [-0.38, 0.38]) v.c(0.04, 0.04, 0.05, 8, rx + sx, 0.095, rz + sz, C.steel);
    v.b(0.34, 0.16, 0.02, rx - 0.10, 0.34, rz + 0.49, C.orangeDeep);
    v.b(0.26, 0.10, 0.02, rx - 0.10, 0.34, rz + 0.50, C.white);
    v.c(0.05, 0.05, 0.24, 8, rx + 0.30, 0.16, rz + 0.42, C.rubber);
    v.tube([[rx + 0.30, 0.08, rz + 0.50], [rx + 0.52, 0.06, rz + 0.72], [rx + 0.72, 0.06, rz + 0.90]], 0.03, C.rubber);
    /* light-curtain emitters and labels */
    for (const px of [-5.56, -3.66]) {
      for (let k = 0; k < 5; k++) v.b(0.05, 0.10, 0.04, px, 0.62 + k * 0.22, 12.98 - 0.08, C.ledAmber);
      v.b(0.18, 0.10, 0.02, px, 1.50, 12.98 - 0.075, C.orangeDeep);
      v.c(0.03, 0.03, 0.04, 8, px, 1.72, 12.98 - 0.06, C.green);
    }
    /* tray locator pins + photo eyes on the conveyor at BP-01 */
    for (const sx of [-1.42, 1.42]) for (const sz of [-0.84, 0.84]) {
      v.b(0.18, 0.08, 0.18, -2.4 + sx, 0.53, 10.7 + sz, C.steel);
      v.c(0.045, 0.045, 0.10, 8, -2.4 + sx, 0.62, 10.7 + sz, C.orangeDeep);
      v.c(0.05, 0.05, 0.05, 8, -2.4 + sx, 0.57, 10.7 + sz + 0.12, C.ledGreen);
    }
    for (let k = 0; k < 6; k++) for (const sz of [-1.28, 1.28]) {
      v.c(0.035, 0.035, 0.04, 8, -4.65 + k * 0.9, 0.075, 10.7 + sz, C.steel);
    }
    v.flush();
  }

  function buildCloseBP2(g) {
    const v = VCB(g, true);
    /* cooling plate stack edge + coolant port detail */
    for (let k = 0; k < 8; k++) {
      const py = 0.16 + k * 0.13 + 0.05;
      for (const sx of [-0.44, 0.44]) v.b(0.08, 0.04, 0.10, 1.45 + sx, py, 8.66 + 0.40, C.coolantDark);
      v.b(0.94, 0.012, 0.03, 1.45, py + 0.05, 8.66 - 0.36, C.alu);
      v.b(0.30, 0.03, 0.04, 1.45 - 0.18, py + 0.045, 8.66 + 0.37, C.coolant);
    }
    for (const sx of [-0.54, 0.54]) for (const sz of [-0.52, 0.52]) {
      v.b(0.12, 0.05, 0.12, 1.45 + sx, 0.05, 8.66 + sz, C.steelDark);
      v.b(0.09, 0.12, 0.09, 1.45 + sx, 0.12, 8.66 + sz, C.orangeDeep);
    }
    /* BMS cabinet door hardware, vent slats, screen bezel, cable glands */
    const bx = 2.55, bz = 8.62;
    for (let k = 0; k < 6; k++) v.b(0.56, 0.035, 0.025, bx, 0.34 + k * 0.06, bz + 0.42, C.machineGrey);
    v.b(0.06, 0.34, 0.05, bx - 0.34, 1.40, bz + 0.42, C.steel);
    for (let k = 0; k < 3; k++) v.b(0.14, 0.05, 0.03, bx + 0.20, 1.10 + k * 0.10, bz + 0.42, k === 0 ? C.green : C.steel);
    v.b(0.40, 0.06, 0.05, bx - 0.10, 0.68, bz + 0.42, C.orangeDeep);
    v.c(0.045, 0.045, 0.10, 8, bx + 0.30, 1.72, bz + 0.36, C.rubber, { rx: Math.PI / 2 });
    v.c(0.035, 0.035, 0.10, 8, bx + 0.18, 1.72, bz + 0.36, C.rubber, { rx: Math.PI / 2 });
    for (const sx of [-0.34, 0.34]) for (const sz of [-0.34, 0.34]) v.c(0.035, 0.035, 0.04, 8, bx + sx, 0.11, bz + sz, C.steel);
    /* sealant pump: drum lids, clamps, pressure gauge, hoses along the beam */
    for (const dx of [3.36, 3.80]) {
      v.c(0.17, 0.17, 0.07, 12, dx, 0.94, 8.72, C.steel);
      v.c(0.06, 0.06, 0.10, 10, dx, 1.02, 8.72, C.orangeDeep);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        v.b(0.08, 0.06, 0.08, dx + Math.cos(a) * 0.23, 0.86, 8.72 + Math.sin(a) * 0.23, C.steelDark);
      }
      v.b(0.34, 0.20, 0.02, dx, 0.50, 8.96, C.white);
      v.b(0.28, 0.10, 0.02, dx, 0.58, 8.97, C.orangeDeep);
    }
    v.c(0.08, 0.08, 0.24, 10, 3.58, 1.48, 8.72, C.orange);
    v.c(0.10, 0.10, 0.05, 12, 3.58, 1.36, 8.44, C.steel);
    v.c(0.07, 0.07, 0.03, 12, 3.58, 1.36, 8.40, C.ledGreen, { rx: Math.PI / 2 });
    v.tube([[3.58, 1.56, 8.72], [3.58, 2.60, 8.10], [3.58, 3.38, 7.80], [3.20, 3.48, 7.74], [2.60, 3.50, 7.72]], 0.035, C.rubber);
    v.tube([[3.42, 1.40, 8.62], [3.38, 2.40, 8.12], [3.34, 3.30, 7.84], [2.90, 3.40, 7.76]], 0.028, C.orangeDeep);
    for (let k = 0; k < 6; k++) v.b(0.10, 0.07, 0.10, 2.70 + k * 0.16, 3.50, 7.72, C.steelDark);
    /* lid magazine: lid ribs, edge seals, labels, corner locators, alignment pins */
    for (let k = 0; k < 5; k++) {
      const py = 0.17 + k * 0.13 + 0.05;
      for (const lz2 of [-0.66, 0, 0.66]) v.b(0.90, 0.025, 0.09, 4.86, py + 0.055, 8.66 + lz2, C.lidDark);
      v.b(0.10, 0.04, 0.56, 4.86 - 0.56, py + 0.06, 8.66 - 0.62, C.orangeDeep);
      v.b(0.10, 0.04, 0.56, 4.86 + 0.56, py + 0.06, 8.66 + 0.62, C.orangeDeep);
      v.b(0.34, 0.03, 0.20, 4.86 + 0.22, py + 0.055, 8.66 - 0.74, C.white);
    }
    for (const sx of [-0.62, 0.62]) for (const sz of [-0.90, 0.90]) {
      v.b(0.12, 0.05, 0.12, 4.86 + sx, 0.05, 8.66 + sz, C.steelDark);
      v.b(0.09, 0.12, 0.09, 4.86 + sx, 0.12, 8.66 + sz, C.orangeDeep);
      v.c(0.045, 0.045, 0.12, 8, 4.86 + sx, 1.32, 8.66 + sz, C.steel);
    }
    /* gantry chain, e-stop, vision ring; second post hardware */
    for (const gx of [1.15, 5.88]) {
      for (const sx of [-0.22, 0.22]) for (const sz of [-0.22, 0.22]) v.c(0.035, 0.035, 0.05, 8, gx + sx, 0.09, 7.72 + sz, C.steel);
      v.b(0.30, 0.36, 0.10, gx, 0.42, 7.61, C.steelDark);
      v.b(0.26, 0.30, 0.08, gx, 0.42, 7.55, C.orangeDeep);
      v.c(0.07, 0.07, 0.05, 10, gx + 0.34, 0.60, 7.83, C.ledAmber);
      v.b(0.10, 0.10, 0.04, gx - 0.30, 0.60, 7.83, C.green);
      v.b(0.42, 0.10, 0.14, gx, 2.90, 7.77, C.steelDark);
      v.c(0.055, 0.055, 0.16, 10, gx + 0.34, 2.90, 7.77, C.orange);
    }
    for (let k = 0; k < 14; k++) {
      const bx2 = 1.15 + k * 0.36;
      v.b(0.22, 0.10, 0.24, bx2, 3.80, 7.72, C.machineDark);
      v.b(0.18, 0.04, 0.18, bx2, 3.86, 7.72, C.steel);
    }
    /* sealant / lid robots: base bolts, safety labels, hose reel conduits */
    for (const rx of [1.70, 4.85]) {
      const rz = 12.35;
      for (const sx of [-0.38, 0.38]) for (const sz of [-0.38, 0.38]) v.c(0.04, 0.04, 0.05, 8, rx + sx, 0.095, rz + sz, C.steel);
      v.b(0.34, 0.16, 0.02, rx - 0.10, 0.34, rz + 0.49, C.orangeDeep);
      v.b(0.26, 0.10, 0.02, rx - 0.10, 0.34, rz + 0.50, C.white);
      v.c(0.05, 0.05, 0.24, 8, rx + 0.30, 0.16, rz + 0.42, C.rubber);
      v.tube([[rx + 0.30, 0.08, rz + 0.50], [rx + 0.52, 0.06, rz + 0.72], [rx + 0.72, 0.06, rz + 0.90]], 0.03, C.rubber);
      v.b(0.30, 0.22, 0.28, rx - 0.52, 0.20, rz + 0.30, C.orangeDeep);
      v.b(0.24, 0.14, 0.02, rx - 0.52, 0.20, rz + 0.45, C.white);
    }
    for (const px of [0.74, 2.66, 3.90, 5.80]) {
      for (let k = 0; k < 5; k++) v.b(0.05, 0.10, 0.04, px, 0.62 + k * 0.22, 12.98 - 0.08, C.ledAmber);
      v.b(0.18, 0.10, 0.02, px, 1.50, 12.98 - 0.075, C.orangeDeep);
    }
    /* tray locators + sealant catch pan on the conveyor at BP-02 */
    for (const sx of [-1.42, 1.42]) for (const sz of [-0.84, 0.84]) {
      v.b(0.18, 0.08, 0.18, 3.2 + sx, 0.53, 10.7 + sz, C.steel);
      v.c(0.045, 0.045, 0.10, 8, 3.2 + sx, 0.62, 10.7 + sz, C.orangeDeep);
    }
    v.b(2.0, 0.05, 0.16, 3.2, 0.49, 11.86, C.steelDark);
    v.b(1.8, 0.03, 0.10, 3.2, 0.52, 11.86, C.orangeDeep);
    v.b(0.42, 0.18, 0.34, 6.20, 0.145, 13.15, C.machine);
    v.b(0.36, 0.05, 0.28, 6.20, 0.26, 13.15, C.steel);
    for (const sx of [-0.16, 0.16]) v.c(0.05, 0.05, 0.05, 8, 6.20 + sx, 0.06, 13.15, C.rubber, { rx: Math.PI / 2 });
    v.flush();
  }

  function buildCloseBP3(g) {
    const v = VCB(g, true);
    /* actuator housings: springs, collars, cables, beam bolts */
    for (const px of [8.35, 9.25]) {
      for (let k = 0; k < 4; k++) v.c(0.145, 0.145, 0.025, 12, px, 3.12 - k * 0.07, 10.7, C.steel);
      v.c(0.11, 0.11, 0.06, 12, px, 2.78, 10.7, C.orangeDeep);
      v.c(0.04, 0.04, 0.34, 8, px, 3.34, 10.7, C.steelDark);
      v.b(0.24, 0.05, 0.24, px, 3.46, 10.7, C.orange);
      v.tube([[px, 3.02, 10.70], [px + 0.15, 2.84, 10.60], [px + 0.34, 2.74, 10.42], [px + 0.56, 2.70, 10.36]], 0.022, C.rubber);
    }
    for (const bx2 of [7.56, 8.2, 9.4, 10.04]) v.b(0.14, 0.10, 0.30, bx2, 3.42, 10.7, C.steel);
    for (const ax of [7.32, 10.28]) for (const az of [8.82, 12.74]) {
      for (const sx of [-0.18, 0.18]) for (const sz of [-0.18, 0.18]) v.c(0.035, 0.035, 0.05, 8, ax + sx, 0.085, az + sz, C.steel);
      v.b(0.24, 0.30, 0.10, ax, 0.44, az - 0.10, C.steelDark);
      v.b(0.20, 0.24, 0.08, ax, 0.44, az - 0.16, C.orangeDeep);
      for (let k = 0; k < 4; k++) v.b(0.05, 0.09, 0.04, ax, 0.72 + k * 0.34, az - 0.09, C.ledAmber);
      v.b(0.22, 0.15, 0.02, ax, 1.74, az - 0.095, C.orangeDeep);
      v.b(0.16, 0.09, 0.02, ax, 1.74, az - 0.10, C.white);
    }
    /* test console: screen bezel, keys, gauge, cable glands, vents */
    for (const kx of [7.68, 7.82, 7.96, 8.10]) for (let ky = 0; ky < 2; ky++) {
      v.b(0.09, 0.035, 0.07, kx, 1.085 + ky * 0.055, 9.16, ky ? C.orangeDeep : C.steel);
    }
    v.c(0.055, 0.055, 0.07, 10, 8.36, 1.32, 9.08, C.steel);
    v.c(0.075, 0.075, 0.028, 12, 8.36, 1.32, 9.12, C.ledGreen, { rx: Math.PI / 2 });
    v.c(0.06, 0.06, 0.08, 10, 8.44, 1.00, 9.08, C.ledRed);
    for (let k = 0; k < 5; k++) v.b(0.66, 0.035, 0.025, 7.95, 0.42 + k * 0.06, 9.07, C.machineGrey);
    for (const sx of [-0.44, 0.44]) for (const sz of [-0.36, 0.36]) v.c(0.035, 0.035, 0.04, 8, 7.95 + sx, 0.10, 8.62 + sz, C.steel);
    for (const hx of [7.62, 8.28]) v.b(0.06, 0.36, 0.05, hx, 1.32, 9.07, C.steel);
    /* analyzer cabinet: breakers, vents, labels, screens, handles */
    for (let k = 0; k < 6; k++) v.b(0.68, 0.03, 0.025, 9.20, 0.58 + k * 0.055, 9.08, C.machineDark);
    for (let k = 0; k < 4; k++) v.b(0.10, 0.14, 0.05, 9.02 + k * 0.12, 1.30, 9.09, k === 0 ? C.green : k === 3 ? C.red : C.steelDark);
    v.b(0.46, 0.18, 0.03, 9.20, 0.86, 9.09, C.orangeDeep);
    v.b(0.38, 0.10, 0.02, 9.20, 0.86, 9.105, C.white);
    v.c(0.05, 0.05, 0.10, 8, 9.52, 1.74, 9.00, C.rubber, { rx: Math.PI / 2 });
    v.b(0.06, 0.36, 0.05, 9.62, 1.44, 9.09, C.steel);
    for (const sx of [-0.38, 0.38]) for (const sz of [-0.34, 0.34]) v.c(0.035, 0.035, 0.04, 8, 9.20 + sx, 0.10, 8.66 + sz, C.steel);
    /* breaker / test-lead rack */
    for (let k = 0; k < 5; k++) v.b(0.10, 0.22, 0.04, 10.24 + k * 0.12, 1.32, 9.045, k === 0 ? C.green : k === 4 ? C.red : C.steelDark);
    for (let k = 0; k < 3; k++) {
      v.c(0.06, 0.06, 0.10, 10, 10.26 + k * 0.22, 0.74, 9.06, C.rubber, { rx: Math.PI / 2 });
      v.c(0.05, 0.05, 0.10, 10, 10.26 + k * 0.22, 0.60, 9.06, C.orangeDeep, { rx: Math.PI / 2 });
    }
    v.b(0.42, 0.22, 0.03, 10.48, 0.86, 9.04, C.orangeDeep);
    v.b(0.34, 0.12, 0.02, 10.48, 0.86, 9.055, C.white);
    for (const sx of [-0.28, 0.28]) for (const sz of [-0.32, 0.32]) v.c(0.03, 0.03, 0.04, 8, 10.48 + sx, 0.10, 8.70 + sz, C.steel);
    /* charging contact arm: insulator, copper tip, loop, HV labels */
    v.c(0.10, 0.10, 0.90, 12, 9.98, 2.06, 11.28, C.steelDark);
    v.c(0.12, 0.12, 0.14, 12, 9.98, 1.72, 11.28, C.orangeDeep);
    v.c(0.075, 0.075, 0.22, 10, 9.98, 1.44, 11.28, C.copper);
    for (let k = 0; k < 3; k++) v.c(0.085, 0.085, 0.035, 10, 9.98, 1.76 + k * 0.09, 11.28, C.rubber);
    v.tube([[9.98, 1.60, 11.28], [10.22, 1.92, 11.52], [10.22, 2.30, 11.96], [10.08, 2.40, 12.34], [10.03, 1.72, 12.44]], 0.032, C.rubber);
    v.tube([[9.98, 1.58, 11.28], [9.80, 1.72, 11.50], [9.74, 1.36, 11.92], [9.86, 1.18, 12.24]], 0.022, C.orangeDeep);
    v.b(0.36, 0.24, 0.05, 10.05, 1.36, 12.66, C.orangeDeep);
    v.b(0.28, 0.16, 0.02, 10.05, 1.36, 12.69, C.white);
    v.b(0.34, 0.16, 0.05, 10.05, 0.70, 12.66, C.steelDark);
    v.b(0.26, 0.10, 0.02, 10.05, 0.70, 12.69, C.white);
    /* andon tower: lenses, caps, labels */
    for (const yy of [2.30, 2.50, 2.70]) {
      v.c(0.145, 0.145, 0.03, 12, 11.05, yy, 12.86, C.steelDark);
    }
    v.c(0.09, 0.09, 0.10, 10, 11.05, 2.88, 12.86, C.steel);
    v.b(0.06, 0.07, 0.20, 11.05, 1.30, 12.81, C.steelDark);
    miniSign(g, 0.60, 0.30, 11.05, 1.30, 12.72, "safe", 0);
    /* barcode scanner gate: lens, LED line, cable, labels; outfeed guides */
    v.b(0.24, 0.10, 0.18, 10.58, 1.72, 10.70, C.dark);
    v.b(0.20, 0.04, 0.05, 10.58, 1.66, 10.70, C.ledGreen);
    for (const sz of [9.90, 11.50]) v.b(0.10, 0.34, 0.10, 10.58, 0.35, sz, C.orangeDeep);
    v.tube([[10.58, 1.96, 10.68], [10.70, 2.02, 10.20], [10.62, 1.94, 9.84]], 0.02, C.rubber);
    /* floor anchors under the test arch and console */
    for (let k = 0; k < 5; k++) for (const sz of [-1.20, 1.20]) v.c(0.035, 0.035, 0.04, 8, 6.55 + k * 1.05, 0.075, 10.7 + sz, C.steel);
    v.flush();
  }

  function buildCloseDU(g) {
    const v = VCB(g, true);
    /* rack modules: motor / reducer / inverter hardware, labels, rack bolts */
    for (const sy of [0.64, 1.28]) {
      for (const sx of [-0.50, 0, 0.50]) {
        const mx = -4.35 + sx, my = sy + 0.25, mz = 22.25;
        v.c(0.14, 0.14, 0.03, 12, mx - 0.21, my, mz, C.aluDark, { rz: Math.PI / 2 });
        v.c(0.09, 0.09, 0.07, 10, mx + 0.26, my, mz, C.orangeDeep, { rz: Math.PI / 2 });
        v.c(0.045, 0.045, 0.05, 8, mx, my, mz + 0.20, C.copper, { rx: Math.PI / 2 });
        for (let k = 0; k < 3; k++) v.c(0.175, 0.175, 0.025, 12, mx - 0.06 + k * 0.06, my, mz, C.aluDark, { rz: Math.PI / 2 });
        v.b(0.10, 0.08, 0.10, mx, my + 0.24, mz + 0.12, C.hv);
        v.b(0.30, 0.14, 0.02, mx, sy + 0.11, mz + 0.49, C.white);
      }
    }
    for (const sx of [-0.72, 0.72]) for (const sz of [-0.44, 0.44]) {
      v.b(0.14, 0.05, 0.14, -4.35 + sx, 0.045, 22.25 + sz, C.steelDark);
      v.b(0.10, 0.10, 0.10, -4.35 + sx, 0.12, 22.25 + sz, C.orangeDeep);
    }
    for (const sy of [0.60, 1.18]) {
      for (const sx of [-0.20, 0.20]) {
        const mx = -3.05 + sx, my = sy + 0.20;
        v.c(0.09, 0.10, 0.08, 12, mx + 0.22, my, 22.25, C.aluDark, { rz: Math.PI / 2 });
        v.c(0.055, 0.05, 0.07, 10, mx + 0.27, my, 22.25, C.steel, { rz: Math.PI / 2 });
        v.b(0.26, 0.04, 0.30, mx, my - 0.14, 22.25, C.aluDark);
        v.b(0.10, 0.06, 0.12, mx, my + 0.20, 22.25 + 0.10, C.hv);
      }
      for (const sx of [-0.20, 0.20]) {
        const mx = -2.05 + sx, my = sy + 0.15;
        for (let k = 0; k < 4; k++) v.b(0.28, 0.025, 0.03, mx, my + 0.11, 22.25 - 0.10 + k * 0.066, C.motor);
        v.b(0.08, 0.06, 0.08, mx + 0.13, my + 0.13, 22.25 + 0.10, C.hv);
        v.b(0.07, 0.06, 0.08, mx - 0.13, my + 0.13, 22.25 - 0.10, C.coolant);
        v.b(0.30, 0.02, 0.10, mx, my + 0.11, 22.25 + 0.13, C.orangeDeep);
      }
    }
    /* flow bins: labels + handles */
    for (const bx2 of [-1.05, 0.15]) {
      for (const sy of [0.56, 1.10]) for (let k = 0; k < 3; k++) {
        const mx = bx2 - 0.33 + k * 0.33;
        v.b(0.20, 0.10, 0.02, mx, sy + 0.20, 22.25 + 0.28, C.white);
        v.b(0.14, 0.08, 0.02, mx, sy + 0.20, 22.25 + 0.29, C.orangeDeep);
        v.b(0.20, 0.04, 0.03, mx, sy + 0.32, 22.25 - 0.28, C.steel);
      }
    }
    /* robots: base bolts, safety labels, dress-pack conduit, light curtains */
    for (const rx of [-3.3, 0.4, 3.9]) {
      const rz = DU.robotZ;
      for (const sx of [-0.38, 0.38]) for (const sz of [-0.38, 0.38]) v.c(0.04, 0.04, 0.05, 8, rx + sx, 0.095, rz + sz, C.steel);
      v.b(0.36, 0.16, 0.02, rx - 0.10, 0.34, rz + 0.49, C.orangeDeep);
      v.b(0.28, 0.10, 0.02, rx - 0.10, 0.34, rz + 0.50, C.white);
      v.c(0.05, 0.05, 0.24, 8, rx + 0.30, 0.16, rz + 0.42, C.rubber);
      v.tube([[rx + 0.30, 0.08, rz + 0.50], [rx + 0.52, 0.06, rz + 0.72], [rx + 0.72, 0.06, rz + 0.90]], 0.03, C.rubber);
      for (const px of [rx - 1.06, rx + 1.06]) {
        for (let k = 0; k < 5; k++) v.b(0.05, 0.10, 0.04, px, 0.62 + k * 0.22, 28.06 - 0.08, C.ledAmber);
        v.b(0.18, 0.10, 0.02, px, 1.50, 28.06 - 0.075, C.orangeDeep);
      }
    }
    /* torque arm: nutrunners, reaction bar, tool balancer, hoses, screen bezel */
    for (const nz of [26.26, 26.02]) {
      for (let k = 0; k < 3; k++) v.c(0.085, 0.085, 0.035, 10, 5.56, 2.54 + k * 0.07, nz, C.steel);
      v.c(0.06, 0.06, 0.10, 8, 5.56, 2.30, nz, C.aluDark);
      v.c(0.03, 0.03, 0.14, 6, 5.56, 2.16, nz, C.copper);
      v.tube([[5.56, 3.06, 27.60], [5.70, 2.92, 27.30], [5.68, 2.80, 26.70], [5.60, 2.76, 26.34]], 0.026, C.rubber);
    }
    v.b(0.72, 0.08, 0.08, 5.56, 2.40, 26.14, C.orange);
    v.b(0.58, 0.06, 0.06, 5.56, 2.34, 26.14, C.steelDark);
    v.c(0.07, 0.07, 0.20, 10, 5.56, 3.24, 27.42, C.orangeDeep);
    v.b(0.40, 0.14, 0.02, 5.56, 3.24, 27.07, C.orangeDeep);
    v.b(0.32, 0.08, 0.02, 5.56, 3.24, 27.085, C.white);
    for (const sx of [-0.34, 0.34]) for (const sz of [-0.34, 0.34]) v.c(0.04, 0.04, 0.05, 8, 5.56 + sx, 0.095, 27.95 + sz, C.steel);
    /* spin test rig: spindle ribs, torque sensor, guard, coupling, console keys */
    for (let k = 0; k < 5; k++) v.c(0.235, 0.235, 0.03, 14, 7.34, 1.06, 27.56 + k * 0.16, C.aluDark, { rx: Math.PI / 2 });
    v.b(0.62, 0.28, 0.06, 7.34, 1.06, 28.28, C.orangeDeep);
    v.b(0.52, 0.20, 0.03, 7.34, 1.06, 28.32, C.white);
    for (const sx of [-0.30, 0.30]) v.b(0.06, 0.06, 0.60, 7.34 + sx, 1.28, 26.84, C.orange);
    for (let k = 0; k < 4; k++) v.b(0.06, 0.08, 0.06, 7.10 + k * 0.16, 1.23, 26.84, C.steel);
    v.c(0.085, 0.085, 0.08, 12, 7.94, 0.70, 27.90, C.steel);
    v.c(0.06, 0.06, 0.06, 10, 7.94, 0.70, 27.84, C.ledGreen, { rx: Math.PI / 2 });
    for (const kx of [8.50, 8.64, 8.78, 8.92]) for (let ky = 0; ky < 2; ky++) {
      v.b(0.09, 0.035, 0.07, kx, 1.085 + ky * 0.055, 27.58, ky ? C.orangeDeep : C.steel);
    }
    v.c(0.055, 0.055, 0.07, 10, 8.74, 1.32, 27.64, C.steel);
    v.c(0.075, 0.075, 0.028, 12, 8.74, 1.32, 27.68, C.ledGreen, { rx: Math.PI / 2 });
    for (let k = 0; k < 5; k++) v.b(0.64, 0.035, 0.025, 8.74, 0.42 + k * 0.06, 28.43, C.machineGrey);
    v.b(0.34, 0.14, 0.05, 8.74, 0.74, 27.68, C.orangeDeep);
    v.b(0.26, 0.08, 0.02, 8.74, 0.74, 27.70, C.white);
    for (const sx of [-0.34, 0.34]) for (const sz of [-0.32, 0.32]) v.c(0.035, 0.035, 0.04, 8, 8.74 + sx, 0.10, 28.06 + sz, C.steel);
    miniSign(g, 0.78, 0.39, 4.20, 1.10, 29.58, "safe", 0);
    /* jib hoist: chain links, hook block, pendant control */
    for (let k = 0; k < 9; k++) v.b(0.045, 0.075, 0.045, -5.62, 2.66 - k * 0.075, 25.86, k % 2 ? C.steel : C.steelDark);
    v.b(0.26, 0.24, 0.16, -5.62, 1.94, 25.86, C.orangeDeep);
    v.c(0.09, 0.09, 0.05, 10, -5.62, 1.86, 25.86, C.steelDark, { rx: Math.PI / 2 });
    v.tube([[-5.46, 2.62, 27.10], [-5.40, 2.34, 26.72], [-5.46, 2.06, 26.30]], 0.022, C.rubber);
    v.b(0.18, 0.26, 0.12, -5.42, 2.62, 27.10, C.machineDark);
    v.b(0.06, 0.06, 0.03, -5.42, 2.70, 27.04, C.green);
    v.b(0.06, 0.06, 0.03, -5.42, 2.56, 27.04, C.red);
    for (const sx of [-0.28, 0.28]) for (const sz of [-0.28, 0.28]) v.c(0.04, 0.04, 0.05, 8, -5.62 + sx, 0.095, 27.62 + sz, C.steel);
    /* fence: clips, hinges, hazard feet, warning labels */
    for (const seg of [[-5.0, -1.55], [-1.15, 2.25], [2.65, 5.95], [6.45, 9.35]]) {
      for (let x = seg[0] + 0.42; x < seg[1] - 0.2; x += 0.86) {
        v.b(0.06, 0.06, 0.08, x, 1.74, 29.52, C.steel);
        v.b(0.06, 0.06, 0.08, x, 0.16, 29.52, C.steel);
      }
      v.b(0.34, 0.16, 0.02, (seg[0] + seg[1]) / 2, 1.05, 29.52 - 0.05, C.orangeDeep);
      v.b(0.28, 0.10, 0.02, (seg[0] + seg[1]) / 2, 1.05, 29.52 - 0.06, C.white);
    }
    /* staging pallet straps, cart labels, DU ID plates */
    for (const cz2 of [23.9, 28.0]) {
      for (const sx of [-0.62, 0.62]) v.b(0.06, 0.05, 1.10, 12.65 + sx, 0.58, cz2, C.orangeDeep);
      v.b(0.46, 0.22, 0.03, 13.46, 0.82, cz2, C.white);
      v.b(0.38, 0.12, 0.02, 13.46, 0.82, cz2 + 0.02, C.orangeDeep);
      for (const sx of [-0.55, 0.55]) for (const sz of [-0.44, 0.44]) v.c(0.08, 0.08, 0.07, 10, 12.65 + sx, 0.09, cz2 + sz, C.rubber, { rx: Math.PI / 2 });
    }
    v.b(0.46, 0.22, 0.03, 10.55, 0.98, 26.51, C.white);
    v.b(0.38, 0.12, 0.02, 10.55, 0.98, 26.53, C.orangeDeep);
    /* south rack labels + pallet straps */
    for (const rx of [-4.15, -1.05, 2.45, 5.85, 9.05]) {
      v.b(0.66, 0.26, 0.03, rx, 1.82, 30.96, C.orangeDeep);
      v.b(0.54, 0.16, 0.02, rx, 1.82, 30.98, C.white);
    }
    v.flush();
  }

  function buildCloseCHG(g) {
    const v = VCB(g, true);
    const top = CHG.islandTop;
    /* posts: screens bezel, buttons, vents, holsters, base bolts, labels */
    for (const px of CHG.posts) {
      const z = CHG.postZ;
      for (const sx of [-0.19, 0.19]) for (const sz of [-0.19, 0.19]) v.c(0.035, 0.035, 0.045, 8, px + sx, top + 0.125, z + sz, C.steel);
      v.b(0.30, 0.055, 0.03, px, top + 1.42, z - 0.18, C.orangeDeep);
      v.b(0.26, 0.035, 0.03, px, top + 1.51, z - 0.18, C.steel);
      for (const bx2 of [-0.10, 0.02]) v.b(0.08, 0.06, 0.03, px + bx2, top + 1.30, z - 0.182, C.machineGrey);
      v.c(0.045, 0.045, 0.045, 10, px + 0.13, top + 1.02, z - 0.19, C.orangeDeep, { rx: Math.PI / 2 });
      for (let k = 0; k < 5; k++) v.b(0.03, 0.26, 0.05, px - 0.215, top + 0.52 + k * 0.07, z - 0.08, C.machineGrey);
      for (let k = 0; k < 5; k++) v.b(0.03, 0.26, 0.05, px + 0.215, top + 0.52 + k * 0.07, z - 0.08, C.machineGrey);
      v.b(0.14, 0.08, 0.14, px + 0.27, top + 1.02, z - 0.02, C.orangeDeep);
      v.b(0.08, 0.20, 0.08, px + 0.27, top + 0.86, z - 0.02, C.steel);
      v.b(0.26, 0.12, 0.03, px + 0.06, top + 0.66, z - 0.18, C.white);
      v.b(0.20, 0.06, 0.02, px + 0.06, top + 0.66, z - 0.195, C.orangeDeep);
      v.b(0.32, 0.06, 0.03, px, top + 0.45, z - 0.18, C.steelDark);
      /* side cable guide + strain relief */
      v.c(0.05, 0.06, 0.14, 10, px + 0.23, top + 1.18, z + 0.04, C.steelDark);
      v.c(0.08, 0.08, 0.07, 10, px + 0.27, top + 1.07, z - 0.02, C.rubber, { rz: Math.PI / 2 });
    }
    /* console: bezel, keys, estop, vents, cable glands */
    for (let kx = 0; kx < 4; kx++) for (let ky = 0; ky < 2; ky++) {
      v.b(0.09, 0.035, 0.07, 62.69 + kx * 0.11, top + 0.80 + ky * 0.055, 32.83, ky ? C.orangeDeep : C.steel);
    }
    v.c(0.06, 0.06, 0.07, 10, 63.04, top + 1.10, 32.84, C.steel);
    v.c(0.085, 0.085, 0.03, 12, 63.04, top + 1.10, 32.80, C.ledRed, { rx: Math.PI / 2 });
    for (let k = 0; k < 5; k++) v.b(0.44, 0.035, 0.025, 62.86, top + 0.28 + k * 0.06, 32.84, C.machineGrey);
    for (const sx of [-0.24, 0.24]) for (const sz of [-0.26, 0.26]) v.c(0.035, 0.035, 0.045, 8, 62.86 + sx, top + 0.12, 33.14 + sz, C.steel);
    v.c(0.05, 0.05, 0.14, 8, 63.10, top + 0.22, 33.44, C.rubber);
    /* car close detail: with the assembly hero car, its stage-13 dark/paint
       geometry already carries port ring, contacts, flap, SOC bars, wheels and
       lamps — add only the EV-side cable boot + gun status LED.  With the
       fallback EV-built car, add the full close-detail set. */
    if (CTX.chgHero) {
      for (const c of CHG.cars) {
        const port = chgPortWorld(c, true);
        const at = (d, dx, dy, dz) => [port.x + port.n[0] * d + (dx || 0), port.y + port.n[1] * d + (dy || 0), port.z + port.n[2] * d + (dz || 0)];
        /* rubber boot where the cable enters the gun underside */
        const eb = at(0.195, 0, -0.060, 0.0);
        v.c(0.046, 0.046, 0.075, 12, eb[0], eb[1], eb[2], C.rubber, { rx: 1.16, ry: port.ry });
        /* green status LED on the gun top near the port */
        const led = at(0.095, 0, 0.078, 0);
        v.c(0.013, 0.013, 0.010, 8, led[0], led[1], led[2], C.green, { rx: port.rx, ry: port.ry });
      }
    } else {
      /* car close detail: charge-port bezel/LED/cable boot, wheel caps/lugs, lamp accents, fin/plate bits */
      for (const c of CHG.cars) {
        const cx = c.x, cz = CHG.carZ;
        const px = cx + CAR.PORT.x, py = CAR.PORT.y, pz = cz + CAR.PORT.z;
        /* charge-port bezel ring + LED dots around the static gun (gun stays at world z = cz-0.98) */
        v.c(0.090, 0.090, 0.018, 16, px, py, pz + 0.002, C.aluDark, { rx: Math.PI / 2 });
        v.c(0.072, 0.072, 0.022, 14, px, py, pz + 0.006, C.carTrim, { rx: Math.PI / 2 });
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + 0.78;
          v.c(0.010, 0.010, 0.014, 6, px + Math.cos(a) * 0.079, py + Math.sin(a) * 0.079, pz + 0.004, C.green, { rx: Math.PI / 2 });
        }
        /* cable boot where the gun exits the car */
        v.c(0.050, 0.050, 0.06, 12, px, py, cz - 1.085, C.rubber, { rx: Math.PI / 2 });
        v.c(0.056, 0.056, 0.018, 12, px, py, cz - 1.055, C.orangeDeep, { rx: Math.PI / 2 });
        /* open flap latch + hinge arm */
        v.b(0.06, 0.04, 0.05, cx - 1.985, 0.955, cz - 0.905, C.aluDark);
        v.b(0.13, 0.016, 0.03, cx - 2.02, 0.895, cz - 0.925, C.steel, { ry: 0.42 });
        /* wheel close detail: centre cap ring, 5 lug nuts, rim lip bolts (matches CAR aero wheels) */
        for (const wx of [1.44, -1.44]) for (const wz of [-0.785, 0.785]) {
          const sgn = Math.sign(wz), wy = 0.345;
          v.c(0.072, 0.072, 0.020, 14, cx + wx, wy, cz + wz + sgn * 0.148, C.rim, { rx: Math.PI / 2 });
          v.c(0.034, 0.034, 0.024, 10, cx + wx, wy, cz + wz + sgn * 0.158, C.dark, { rx: Math.PI / 2 });
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2 + 0.31 + Math.PI / 5;
            v.c(0.013, 0.013, 0.014, 6, cx + wx + Math.cos(a) * 0.086, wy + Math.sin(a) * 0.086, cz + wz + sgn * 0.150, C.steel, { rx: Math.PI / 2 });
          }
        }
        /* lamp / trim accents that sit right at the visible close-range surfaces */
        for (const sgn of [-1, 1]) {
          /* mirror indicator tick */
          v.b(0.060, 0.012, 0.016, cx + 0.74, 1.042, cz + sgn * 1.048, C.tailHot);
          /* tail C-hook LED ends (follow the fender wrap) */
          v.b(0.24, 0.014, 0.014, cx - 1.87, 0.938, cz + sgn * 0.906, C.tailHot, { ry: sgn * -0.14 });
          v.b(0.22, 0.014, 0.014, cx - 1.885, 0.844, cz + sgn * 0.928, C.tailHot, { ry: sgn * -0.12 });
          /* headlight LED tip continuing onto the fender */
          v.b(0.20, 0.014, 0.014, cx + 1.90, 0.871, cz + sgn * 0.930, C.headHot, { ry: sgn * 0.10 });
          /* front air-curtain fin */
          v.b(0.03, 0.12, 0.014, cx + 2.335, 0.385, cz + sgn * 0.455, C.aluDark, { ry: sgn * 0.28 });
          /* flush door-handle pull recess highlight */
          v.b(0.15, 0.008, 0.012, cx + 0.36, 0.878, cz + sgn * 0.884, C.steel, { ry: 0 });
          v.b(0.15, 0.008, 0.012, cx - 0.64, 0.878, cz + sgn * 0.884, C.steel, { ry: 0 });
        }
        /* wiper pivots + rear plate frame bolts + roof-fin tip */
        v.c(0.016, 0.016, 0.03, 8, cx + 1.27, 0.985, cz + 0.30, C.dark);
        v.c(0.016, 0.016, 0.03, 8, cx + 1.24, 0.995, cz - 0.42, C.dark);
        v.b(0.020, 0.080, 0.40, cx - 2.368, 0.625, cz, C.carTrim);
        for (const s of [-0.17, 0.17]) v.c(0.011, 0.011, 0.02, 6, cx - 2.378, 0.625, cz + s, C.steel, { rx: Math.PI / 2 });
        v.b(0.03, 0.04, 0.03, cx - 1.13, 1.492, cz, C.carTrim);
        /* charge flap hinge + port label */
        v.b(0.07, 0.035, 0.012, cx - 2.155, 0.945, cz - 0.895, C.steel, { ry: 0.42 });
      }
    }
    /* canopy: solar clamps + bolts, LED housings, sign brackets, gutter brackets, mast bolts */
    for (let k = 0; k < 5; k++) {
      const px = 63.58 + k * 2.18;
      for (const sx of [-0.86, 0.86]) for (const sz of [-0.99, 0.99]) {
        v.b(0.12, 0.08, 0.12, px + sx, 4.52, 34.42 + sz, C.galv);
        v.c(0.035, 0.035, 0.05, 8, px + sx, 4.48, 34.42 + sz, C.steel);
      }
      v.b(0.20, 0.06, 0.10, px, 4.66, 34.42 - 1.14, C.steelDark);
    }
    for (const lz of [33.28, 34.46, 35.64]) {
      for (const lx of [63.4, 65.8, 68.2, 70.6, 72.9]) v.b(0.14, 0.10, 0.16, lx, 4.33, lz, C.steelDark);
    }
    for (const p of CHG.canopyPosts) {
      for (const sx of [-0.17, 0.17]) for (const sz of [-0.17, 0.17]) v.c(0.05, 0.05, 0.06, 8, p[0] + sx, 0.12, p[1] + sz, C.steel);
      v.b(0.28, 0.12, 0.28, p[0], 4.04, p[1], C.orangeDeep);
      for (const s of [-1, 1]) v.b(0.06, 0.06, 0.20, p[0] + s * 0.13, 3.60, p[1], C.steel);
      v.b(0.34, 0.18, 0.02, p[0], 1.60, p[1] - 0.13, C.orangeDeep);
      v.b(0.28, 0.10, 0.02, p[0], 1.60, p[1] - 0.14, C.white);
    }
    for (const sx of [66.75, 70.05]) {
      v.b(0.14, 0.10, 0.14, sx, 4.58, 32.82, C.steelDark);
      v.b(0.14, 0.10, 0.14, sx, 5.66, 32.82, C.steelDark);
    }
    for (const sz of [33.05, 35.05]) {
      v.b(0.14, 0.10, 0.14, 62.36, 4.58, sz, C.steelDark);
      v.b(0.14, 0.10, 0.14, 62.36, 5.58, sz, C.steelDark);
    }
    for (const kx of [62.72, 68.30]) v.c(0.04, 0.04, 0.05, 8, kx, 4.50, 32.90, C.steel);
    v.b(0.20, 0.14, 0.20, 68.30, 5.68, 32.90, C.orangeDeep);
    for (const bx2 of [62.30, 74.00]) for (const bz2 of [32.86, 35.90]) {
      v.b(0.14, 0.12, 0.14, bx2, 4.48, bz2, C.steelDark);
    }
    /* island curb bolts + cable-trough clamps + wheel stop bolts */
    for (let k = 0; k < 10; k++) {
      v.c(0.045, 0.045, 0.05, 8, 62.80 + k * 1.05, top + 0.04, 33.66, C.steel);
      v.b(0.20, 0.04, 0.12, 62.80 + k * 1.05, top + 0.10, 33.60, C.galv);
    }
    for (const wx of [67.50, 72.80]) {
      for (const s of [-0.46, 0.46]) v.c(0.04, 0.04, 0.05, 8, wx, 0.145, CHG.carZ + s, C.steel);
      v.b(0.26, 0.06, 0.16, wx + 0.02, 0.12, CHG.carZ - 0.34, C.yellow);
      v.b(0.26, 0.06, 0.16, wx + 0.02, 0.12, CHG.carZ + 0.34, C.yellow);
    }
    /* bollard bands + labels */
    for (const b of [[62.18, 32.32], [62.18, 35.85], [74.06, 35.85]]) {
      v.c(0.09, 0.09, 0.06, 12, b[0], 0.30, b[1], C.steelDark);
      v.c(0.09, 0.09, 0.06, 12, b[0], 0.74, b[1], C.steelDark);
      v.b(0.14, 0.10, 0.02, b[0], 0.50, b[1] - 0.09, C.orangeDeep);
    }
    v.flush();
  }

  /* ===============================================================
     FOCUS / INSPECTION CAMERA ANCHORS (8–80 m)
     =============================================================== */
  const ANCHORS = {
    "BP-01": {
      focus: { tx: -2.2, ty: 1.5, tz: 10.7, azim: -1.02, elev: 0.34, dist: 15.0, fov: 36 },
      inspection: { tx: -3.5, ty: 1.25, tz: 9.7, azim: -0.74, elev: 0.29, dist: 9.6, fov: 35 },
    },
    "BP-02": {
      focus: { tx: 3.2, ty: 1.5, tz: 10.6, azim: -0.94, elev: 0.33, dist: 14.5, fov: 36 },
      inspection: { tx: 3.2, ty: 1.3, tz: 9.9, azim: -0.72, elev: 0.29, dist: 10.2, fov: 35 },
    },
    "BP-03": {
      focus: { tx: 8.8, ty: 1.6, tz: 10.6, azim: -0.86, elev: 0.32, dist: 14.5, fov: 36 },
      inspection: { tx: 8.8, ty: 1.5, tz: 10.4, azim: -0.66, elev: 0.28, dist: 10.5, fov: 35 },
    },
    "DU-01": {
      focus: { tx: 2.4, ty: 1.6, tz: 26.4, azim: -1.06, elev: 0.34, dist: 16.5, fov: 38 },
      inspection: { tx: 2.4, ty: 1.4, tz: 26.6, azim: -2.20, elev: 0.30, dist: 11.5, fov: 36 },
    },
    "CHG-01": {
      focus: { tx: 68.0, ty: 2.2, tz: 34.55, azim: -1.95, elev: 0.30, dist: 17.5, fov: 38 },
      inspection: { tx: 65.2, ty: 1.5, tz: 34.3, azim: -2.02, elev: 0.28, dist: 10.5, fov: 35 },
      wide: { tx: 67.2, ty: 2.6, tz: 33.6, azim: -1.70, elev: 0.36, dist: 24.0, fov: 40 },
    },
  };

  /* ===============================================================
     DYNAMIC LAYER — carriers, robots, gantry heads, probes, lights
     =============================================================== */
  const _lq = new T.Quaternion();
  const _lm = new T.Matrix4();
  const _ls = new T.Vector3();
  const _lv = new T.Vector3();
  const _lc = new T.Color();
  const GLOW_DEFS = [
    { x: 8.35, y: 1.48, z: 10.7, hex: 0xffc070, grp: "bp03" },
    { x: 9.25, y: 1.48, z: 10.7, hex: 0xffc070, grp: "bp03" },
    { x: 3.20, y: 1.35, z: 10.7, hex: 0xffb060, grp: "bp02" },
    { x: 9.98, y: 1.40, z: 11.28, hex: 0xffd080, grp: "bp03" },
    { x: 63.62, y: 1.00, z: 33.97, hex: 0x8fe6b0, grp: "chg" },
    { x: 68.92, y: 1.00, z: 33.97, hex: 0x8fe6b0, grp: "chg" },
    { x: 7.34, y: 1.00, z: 26.2, hex: 0x9fd4e8, grp: "du" },
    { x: 68.30, y: 5.74, z: 32.9, hex: 0x8fe6b0, grp: "chg" },
  ];

  function initDynamics(group) {
    const dyn = {
      packs: [], dus: [], robots: [], gantries: [], probe: null, spin: null,
      beacon: null, lightPos: [], glow: null, glowGeo: null, glowCol: null, glowColor: [],
      wip: -1, wipZ: -1, probePh: 0.4, spinAngle: 0,
    };

    /* moving pack carriers (BP line) */
    const pLoop = BP.loop1 - BP.loop0;
    const pTh = [0.7 - BP.loop0, 3.8 - BP.loop0, 5.7 - BP.loop0];
    const N_PACK = 5;
    for (let i = 0; i < N_PACK; i++) {
      const m = new T.Mesh(CTX.packGeos[0], CTX.matEV);
      m.castShadow = false; m.receiveShadow = true;
      m.position.set(BP.loop0, BP.rideY, BP.z);
      group.add(m);
      dyn.packs.push({ mesh: m, r: (i * pLoop) / N_PACK + 0.34, loop: pLoop, th: pTh, stage: -1 });
    }
    /* moving drive-unit pallets (DU line) */
    const dLoop = DU.loop1 - DU.loop0;
    const dTh = [-1.4 - DU.loop0, 1.6 - DU.loop0, 5.0 - DU.loop0];
    const N_DU = 4;
    for (let i = 0; i < N_DU; i++) {
      const m = new T.Mesh(CTX.duGeos[0], CTX.matEV);
      m.castShadow = false; m.receiveShadow = true;
      m.position.set(DU.loop0, DU.rideY, DU.z);
      group.add(m);
      dyn.dus.push({ mesh: m, r: (i * dLoop) / N_DU + 0.30, loop: dLoop, th: dTh, stage: -1 });
    }

    /* articulated robots (2 moving joints each, shared geometries) */
    const ROBOTS = [
      { x: -4.62, z: 12.35, yaw: Math.PI, tool: "grip", station: "BP-01", base: 0.32, amp: 0.10, speed: 0.95, ph0: 0.0 },
      { x: 1.70, z: 12.35, yaw: Math.PI, tool: "seal", station: "BP-02", base: 0.34, amp: 0.10, speed: 0.82, ph0: 1.7 },
      { x: 4.85, z: 12.35, yaw: Math.PI, tool: "vac", station: "BP-02", base: 0.30, amp: 0.07, speed: 0.90, ph0: 3.1 },
      { x: -3.30, z: DU.robotZ, yaw: Math.PI, tool: "grip", station: "DU-01", base: 0.26, amp: 0.11, speed: 0.86, ph0: 0.8 },
      { x: 0.40, z: DU.robotZ, yaw: Math.PI, tool: "nut", station: "DU-01", base: 0.20, amp: 0.08, speed: 0.80, ph0: 2.4 },
      { x: 3.90, z: DU.robotZ, yaw: Math.PI, tool: "nut", station: "DU-01", base: 0.22, amp: 0.08, speed: 0.90, ph0: 4.0 },
    ];
    for (const cfg of ROBOTS) {
      const root = new T.Group();
      root.position.set(cfg.x, 0.36, cfg.z);
      const j1 = new T.Group();
      const j2 = new T.Group();
      j2.position.y = 1.55;
      const geo = CTX.robotGeos[cfg.tool];
      const m1 = new T.Mesh(geo.j1, CTX.matEV);
      const m2 = new T.Mesh(geo.j2, CTX.matEV);
      m1.castShadow = true; m2.castShadow = true;
      m1.receiveShadow = true; m2.receiveShadow = true;
      j1.add(m1); j2.add(m2); j1.add(j2); root.add(j1);
      group.add(root);
      dyn.robots.push({ root: root, j1: j1, j2: j2, yaw: cfg.yaw, base: cfg.base, amp: cfg.amp, speed: cfg.speed, ph: 0, ph0: cfg.ph0, station: cfg.station });
    }

    /* cantilever gantry moving heads */
    const g1m = new T.Mesh(buildGantry1Geo(), CTX.matEV);
    const g2m = new T.Mesh(buildGantry2Geo(), CTX.matEV);
    g1m.castShadow = true; g2m.castShadow = true;
    g1m.receiveShadow = true; g2m.receiveShadow = true;
    g1m.position.set(BP.cx[0], 0, 0);
    g2m.position.set(BP.cx[1], 0, 0);
    group.add(g1m); group.add(g2m);
    dyn.gantries.push(
      { mesh: g1m, cx: BP.cx[0], xAmp: 0.80, yOff: -0.10, yAmp: 0.42, f: 0.56, f2: 1.06, ph: 0.6, ph0: 0.4, station: "BP-01" },
      { mesh: g2m, cx: BP.cx[1], xAmp: 0.92, yOff: -0.42, yAmp: 0.34, f: 0.62, f2: 1.24, ph: 2.0, ph0: 2.0, station: "BP-02" },
    );

    /* test probe head + spin coupling */
    dyn.probe = new T.Mesh(buildProbeGeo(), CTX.matEV);
    dyn.probe.castShadow = true; dyn.probe.receiveShadow = true;
    group.add(dyn.probe);
    dyn.spin = new T.Mesh(buildSpinGeo(), CTX.matEV);
    dyn.spin.position.set(7.34, 0.98, 26.22);
    dyn.spin.castShadow = false; dyn.spin.receiveShadow = true;
    group.add(dyn.spin);

    /* instanced beacons + CHG status lights */
    const bGeo = new T.SphereGeometry(0.12, 10, 8);
    const bMat = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    dyn.beacon = new T.InstancedMesh(bGeo, bMat, N_LIGHTS);
    dyn.beacon.frustumCulled = false;
    dyn.beacon.castShadow = false; dyn.beacon.receiveShadow = false;
    group.add(dyn.beacon);
    dyn.lightPos = BEACONS.concat(CHG_LIGHTS);
    for (let i = 0; i < N_LIGHTS; i++) {
      _lc.setRGB(0.55, 1.5, 0.85);
      dyn.beacon.setColorAt(i, _lc);
      const p = dyn.lightPos[i];
      _lm.makeTranslation(p.x, p.y, p.z);
      dyn.beacon.setMatrixAt(i, _lm);
    }
    dyn.beacon.instanceColor.needsUpdate = true;
    dyn.beacon.instanceMatrix.needsUpdate = true;

    /* additive glow pulses (probe tips, sealant nozzle, charge ports, spin test) */
    const gp = new Float32Array(GLOW_DEFS.length * 3);
    const gc = new Float32Array(GLOW_DEFS.length * 3);
    for (let i = 0; i < GLOW_DEFS.length; i++) {
      gp[i * 3] = GLOW_DEFS[i].x; gp[i * 3 + 1] = GLOW_DEFS[i].y; gp[i * 3 + 2] = GLOW_DEFS[i].z;
      const col = new T.Color(GLOW_DEFS[i].hex);
      dyn.glowColor.push(col);
    }
    dyn.glowGeo = new T.BufferGeometry();
    dyn.glowGeo.setAttribute("position", new T.BufferAttribute(gp, 3).setUsage(T.DynamicDrawUsage));
    dyn.glowGeo.setAttribute("color", new T.BufferAttribute(gc, 3).setUsage(T.DynamicDrawUsage));
    const gMat = new T.PointsMaterial({
      size: 0.95, map: TEX.glow, vertexColors: true, transparent: true,
      blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
    });
    dyn.glow = new T.Points(dyn.glowGeo, gMat);
    dyn.glow.frustumCulled = false;
    group.add(dyn.glow);
    dyn.glowCol = gc;

    return dyn;
  }

  function updateDynamics(dyn, t, dt) {
    const sdt = SIM.sdt || 0;
    const step = dt > 0 ? sdt : 0;
    const st1 = SIM.stateOf("BP-01"), st2 = SIM.stateOf("BP-02"), st3 = SIM.stateOf("BP-03");
    const std = SIM.stateOf("DU-01"), stc = SIM.stateOf("CHG-01");
    const f = (s) => (s === "run" ? 1 : s === "idle" ? 0.4 : 0);
    const f1 = f(st1), f2 = f(st2), f3 = f(st3), fd = f(std), fc = f(stc);
    const fPack = (f1 + f2 + f3) / 3;
    let wip = 5;

    /* moving packs on the BP conveyor */
    for (const c of dyn.packs) {
      if (step > 0) {
        c.r += 0.052 * step * fPack;
        if (c.r >= c.loop) c.r -= c.loop;
      }
      const x = BP.loop0 + c.r;
      let st = 0;
      for (let k = 0; k < c.th.length; k++) if (c.r >= c.th[k]) st = k + 1;
      if (st !== c.stage) { c.stage = st; c.mesh.geometry = CTX.packGeos[st]; }
      const s = clamp(Math.min(c.r / 0.9, (c.loop - c.r) / 0.9), 0, 1);
      const sc = Math.max(0.001, smooth(0, 1, s));
      c.mesh.position.set(x, BP.rideY, BP.z);
      c.mesh.scale.setScalar(sc);
      if (sc > 0.45) wip++;
    }
    /* moving pallets on the DU conveyor */
    for (const c of dyn.dus) {
      if (step > 0) {
        c.r += 0.058 * step * fd;
        if (c.r >= c.loop) c.r -= c.loop;
      }
      const x = DU.loop0 + c.r;
      let st = 0;
      for (let k = 0; k < c.th.length; k++) if (c.r >= c.th[k]) st = k + 1;
      if (st !== c.stage) { c.stage = st; c.mesh.geometry = CTX.duGeos[st]; }
      const s = clamp(Math.min(c.r / 0.8, (c.loop - c.r) / 0.8), 0, 1);
      const sc = Math.max(0.001, smooth(0, 1, s));
      c.mesh.position.set(x, DU.rideY, DU.z);
      c.mesh.scale.setScalar(sc);
      if (sc > 0.45) wip++;
    }
    /* robots */
    for (const rb of dyn.robots) {
      const fr = f(SIM.stateOf(rb.station));
      if (step > 0) rb.ph += step * rb.speed * (0.20 + 0.80 * fr);
      const ph = rb.ph + rb.ph0;
      rb.j1.rotation.y = rb.yaw + Math.sin(ph * 0.82) * 0.36;
      rb.j2.rotation.x = rb.base + Math.sin(ph * 1.12) * rb.amp;
    }
    /* gantry heads */
    for (const gt of dyn.gantries) {
      const fr = f(SIM.stateOf(gt.station));
      if (step > 0) gt.ph += step * (0.25 + 0.75 * fr);
      gt.mesh.position.x = gt.cx + Math.sin(gt.ph * gt.f + gt.ph0) * gt.xAmp;
      gt.mesh.position.y = gt.yOff + Math.sin(gt.ph * gt.f2 + gt.ph0 * 1.6) * gt.yAmp;
    }
    /* HV test probes */
    if (step > 0) dyn.probePh += step * (0.22 + 0.78 * f3) * 1.3;
    dyn.probe.position.y = 0.10 + Math.sin(dyn.probePh) * (0.16 + 0.06 * f3);
    /* spin-test coupling */
    if (step > 0) dyn.spinAngle += step * (0.25 + 5.2 * fd);
    dyn.spin.rotation.z = dyn.spinAngle;

    /* beacon + CHG status lights (colour by SIM state, gentle pulse) */
    const states = [st1, st2, st3, std, stc];
    for (let i = 0; i < N_LIGHTS; i++) {
      let r, g, b;
      if (i < 5) {
        const s = states[i];
        if (s === "run") {
          const p = 0.82 + 0.18 * Math.sin(t * 3.6 + i * 1.3);
          r = 0.5 * p; g = 1.5 * p; b = 0.84 * p;
        } else if (s === "idle") { r = 1.6; g = 0.95; b = 0.22; }
        else { r = 2.0; g = 0.22; b = 0.1; }
      } else if (stc === "down") { r = 2.0; g = 0.2; b = 0.1; }
      else if (stc === "idle") { r = 1.6; g = 0.95; b = 0.22; }
      else {
        const port = i >= 8;
        const p = 0.66 + 0.34 * Math.sin(t * 4.4 + (port ? 0.9 : i * 0.8));
        if (port) { r = 0.45 * p; g = 1.55 * p; b = 0.75 * p; }
        else { r = 0.55 * p; g = 1.6 * p; b = 0.9 * p; }
      }
      _lc.setRGB(r, g, b);
      dyn.beacon.setColorAt(i, _lc);
      const sc = 1 + 0.14 * Math.sin(t * 4.6 + i * 0.85);
      const p = dyn.lightPos[i];
      _lv.set(p.x, p.y, p.z);
      _ls.set(sc, sc, sc);
      _lq.identity();
      _lm.compose(_lv, _lq, _ls);
      dyn.beacon.setMatrixAt(i, _lm);
    }
    dyn.beacon.instanceColor.needsUpdate = true;
    dyn.beacon.instanceMatrix.needsUpdate = true;

    /* additive glow pulses */
    const gc = dyn.glowCol;
    for (let i = 0; i < GLOW_DEFS.length; i++) {
      const g = GLOW_DEFS[i];
      let inten = 0;
      if (g.grp === "bp03") inten = (0.16 + 0.84 * Math.max(0, Math.sin(t * 5.4 + i * 1.9))) * (f3 > 0 ? 1 : 0.12);
      else if (g.grp === "bp02") inten = (0.28 + 0.72 * Math.abs(Math.sin(t * 2.4 + 0.4))) * f2;
      else if (g.grp === "du") inten = (0.24 + 0.62 * Math.abs(Math.sin(t * 3.2))) * fd;
      else if (g.grp === "chg") inten = (0.28 + 0.72 * Math.abs(Math.sin(t * 2.7 + i))) * (fc > 0 ? 1 : 0.12);
      const col = dyn.glowColor[i];
      gc[i * 3] = col.r * inten; gc[i * 3 + 1] = col.g * inten; gc[i * 3 + 2] = col.b * inten;
    }
    dyn.glowGeo.attributes.color.needsUpdate = true;

    /* WIP: Z05 = packs + drive units on line + staging; Z07 = charging cars + EOL / dispatch staging
       (assembly only writes Z06; keeping Z07 populated gives the 7-zone HUD a live value). */
    if (wip !== dyn.wip) { dyn.wip = wip; SIM.wip("Z05", wip); }
    const wipZ = 9 + (fc > 0 ? 2 : 0);
    if (wipZ !== dyn.wipZ) { dyn.wipZ = wipZ; SIM.wip("Z07", wipZ); }
  }

  /* ===============================================================
     PUBLIC BUILDER — window.buildEV
     =============================================================== */
  window.buildEV = function () {
    const group = new T.Group();
    group.name = "ev";
    scene.add(group);
    CTX.group = group;
    const stat = new T.Group();
    stat.name = "ev-static";
    group.add(stat);
    CTX.stat = stat;

    /* materials shared by the whole EV area */
    CTX.matEV = new T.MeshStandardMaterial({ vertexColors: true, color: 0xffffff, roughness: 0.50, metalness: 0.34, envMapIntensity: 0.82 });
    CTX.matEVDark = new T.MeshStandardMaterial({ vertexColors: true, color: 0xffffff, roughness: 0.38, metalness: 0.30, envMapIntensity: 0.95 });
    CTX.matWalk = matStd(0x39594a, { roughness: 0.9, metalness: 0.02 });
    CTX.atlasTex = buildAtlasTexture();
    CTX.atlasTex.wrapS = CTX.atlasTex.wrapT = T.ClampToEdgeWrapping;
    CTX.atlasTex.needsUpdate = true;
    CTX.atlasMat = new T.MeshStandardMaterial({
      map: CTX.atlasTex, emissiveMap: CTX.atlasTex, emissive: 0xffffff, emissiveIntensity: 0.34,
      roughness: 0.78, metalness: 0.04, side: T.FrontSide,
    });

    /* pre-merged geometry kits */
    CTX.packGeos = buildPackGeos();
    CTX.duGeos = buildDuGeos();
    CTX.carGeos = buildChgCarGeos();
    CTX.robotGeos = buildRobotGeos();
    CTX.cartGeo = null;

    const sv = VCB(stat, true);
    CTX.sv = sv;

    /* ---- static geometry ---- */
    buildFloorZ05();
    buildBPConveyor();
    buildBP01();
    buildBP02();
    buildBP03();
    buildBPStaging();
    buildNorthIntake();
    buildZ05Hero();
    buildDUConveyor();
    buildDUStatic();
    buildDUStaging();
    buildLighting();
    buildCHGFloor();
    buildCHGStatic();
    sv.flush();
    mergeStatic(stat);

    /* ---- close-distance detail groups (KIT2 distance LOD) ---- */
    function closeGroupSafe(name, opts) {
      if (window.KIT2 && typeof window.KIT2.closeGroup === "function") return window.KIT2.closeGroup(group, name, opts);
      const g = new T.Group();
      g.name = name;
      group.add(g);
      return g;
    }
    const closeBP1 = closeGroupSafe("ev-close-BP-01", { maxDist: 120, tags: ["Z05", "BP-01", "ev", "v3", "battery", "cell-to-pack", "close"] });
    const closeBP2 = closeGroupSafe("ev-close-BP-02", { maxDist: 120, tags: ["Z05", "BP-02", "ev", "v3", "battery", "structural-pack", "close"] });
    const closeBP3 = closeGroupSafe("ev-close-BP-03", { maxDist: 120, tags: ["Z05", "BP-03", "ev", "v3", "battery", "pack-test", "close"] });
    const closeDU = closeGroupSafe("ev-close-DU-01", { maxDist: 120, tags: ["Z05", "DU-01", "ev", "v3", "drive-unit", "close"] });
    const closeCHG = closeGroupSafe("ev-close-CHG-01", { maxDist: 110, tags: ["Z07", "CHG-01", "ev", "v3", "charge", "close"] });
    buildCloseBP1(closeBP1); mergeStatic(closeBP1);
    buildCloseBP2(closeBP2); mergeStatic(closeBP2);
    buildCloseBP3(closeBP3); mergeStatic(closeBP3);
    buildCloseDU(closeDU); mergeStatic(closeDU);
    buildCloseCHG(closeCHG); mergeStatic(closeCHG);

    /* ---- dynamic layer ---- */
    const dyn = initDynamics(group);
    updateDynamics(dyn, 0, 0);

    /* ---- pick proxies (silent hit volumes for the inspector) ---- */
    addPickProxy(group, { kind: "machine", id: "BP-01", title: "电芯堆叠 · CELL STACKING", zone: "Z05", anchor: { x: -2.4, y: 1.8, z: 10.7 } }, 5.4, 3.6, 6.4, -2.4, 1.8, 10.7);
    addPickProxy(group, { kind: "machine", id: "BP-02", title: "结构电池包 · STRUCTURAL PACK", zone: "Z05", anchor: { x: 3.2, y: 1.8, z: 10.7 } }, 5.2, 3.6, 6.4, 3.2, 1.8, 10.7);
    addPickProxy(group, { kind: "machine", id: "BP-03", title: "电池包测试 · PACK TEST", zone: "Z05", anchor: { x: 8.8, y: 1.8, z: 10.7 } }, 5.4, 3.6, 6.4, 8.8, 1.8, 10.7);
    addPickProxy(group, { kind: "machine", id: "DU-01", title: "电驱总成 · DRIVE UNIT", zone: "Z05", anchor: { x: 2.6, y: 1.7, z: 26.6 } }, 15.2, 3.4, 9.6, 2.6, 1.7, 26.6);
    addPickProxy(group, { kind: "machine", id: "CHG-01", title: "超充测试 · DC FAST CHARGE", zone: "Z07", anchor: { x: 68.1, y: 2.0, z: 34.4 } }, 11.9, 4.6, 3.8, 68.1, 2.0, 34.4);

    /* ---- SIM stations ---- */
    const stBP1 = SIM.registerStation({ id: "BP-01", zone: "Z05", name: "电芯堆叠 / CELL STACKING", kind: "line", cycle: 46, beacon: BEACONS[0] });
    const stBP2 = SIM.registerStation({ id: "BP-02", zone: "Z05", name: "结构电池包 / STRUCTURAL PACK", kind: "line", cycle: 48, beacon: BEACONS[1] });
    const stBP3 = SIM.registerStation({ id: "BP-03", zone: "Z05", name: "电池包测试 / PACK TEST", kind: "test", cycle: 52, beacon: BEACONS[2] });
    const stDU = SIM.registerStation({ id: "DU-01", zone: "Z05", name: "电驱总成 / DRIVE UNIT", kind: "line", cycle: 50, beacon: BEACONS[3] });
    const stCHG = SIM.registerStation({ id: "CHG-01", zone: "Z07", name: "超充测试 / DC FAST CHARGE", kind: "test", cycle: 64, beacon: BEACONS[4] });

    /* ---- KIT2 semantic models (ids match station ids; close groups + anchors) ---- */
    if (window.KIT2 && window.KIT2.registerModel) {
      const meta = (g, maxDist) => ({ name: g.name, maxDist: maxDist, merged: true });
      window.KIT2.registerModel({
        id: "BP-01", zone: "Z05", title: "电芯堆叠 · CELL STACKING", kind: "line",
        stationIds: ["BP-01"], group: closeBP1,
        tags: ["ev", "v3", "Z05", "battery", "cell-to-pack", "structural-pack", "close"],
        parts: {
          line: "Z05 structural battery pack line (BP-01 → BP-02 → BP-03)",
          conveyor: { z: BP.z, x0: BP.x0, x1: BP.x1, top: BP.top },
          cellMagazines: 2, cellStillages: 5, cellRacks: 2, cellKitIntakePads: 2,
          stackGantry: "cantilever cell-stacking gantry with vacuum head + carried cell pair",
          robot: "6-axis cell handling robot (grip tool)",
          cellTray: "2.0 × 1.4 m structural battery tray on skid",
          closeDetail: closeBP1, closeDetailMeta: meta(closeBP1, 120),
        },
        anchors: ANCHORS["BP-01"],
      });
      window.KIT2.registerModel({
        id: "BP-02", zone: "Z05", title: "结构电池包 · STRUCTURAL PACK", kind: "line",
        stationIds: ["BP-02"], group: closeBP2,
        tags: ["ev", "v3", "Z05", "battery", "cell-to-pack", "structural-pack", "close"],
        parts: {
          cellToPack: { cellModulesPerPack: 10, coolingPlate: true, bms: true, adhesiveBead: true, lid: true },
          adhesiveGantry: "cantilever dual-nozzle sealant gantry + vision camera",
          robots: ["sealant robot", "lid vacuum robot"],
          coolingPlateStack: 8, lidMagazine: 5, bmsCabinet: 1, sealantDrums: 2,
          closeDetail: closeBP2, closeDetailMeta: meta(closeBP2, 120),
        },
        anchors: ANCHORS["BP-02"],
      });
      window.KIT2.registerModel({
        id: "BP-03", zone: "Z05", title: "电池包测试 · PACK TEST", kind: "test",
        stationIds: ["BP-03"], group: closeBP3,
        tags: ["ev", "v3", "Z05", "battery", "pack-test", "close"],
        parts: {
          testArch: "4-post HV test arch with descending dual probes",
          probes: 2, chargingContactArm: true, scannerGate: true,
          consoles: ["test HMI", "analyzer cabinet", "test-lead rack"],
          andon: "3-colour andon tower", beamSensors: true,
          closeDetail: closeBP3, closeDetailMeta: meta(closeBP3, 120),
        },
        anchors: ANCHORS["BP-03"],
      });
      window.KIT2.registerModel({
        id: "DU-01", zone: "Z05", title: "电驱总成 · DRIVE UNIT", kind: "line",
        stationIds: ["DU-01"], group: closeDU,
        tags: ["ev", "v3", "Z05", "drive-unit", "motor", "inverter", "reducer", "close"],
        parts: {
          line: "Z05 rear drive unit assembly + spin test",
          conveyor: { z: DU.z, x0: DU.x0, x1: DU.x1, top: DU.top },
          driveUnit: { motor: true, inverter: true, reducer: true, pallet: "1.42 × 1.06 m" },
          racks: { motor: 6, reducer: 4, inverter: 4, flowBins: 6, palletStack: 4 },
          robots: 3, torqueArm: "twin nutrunner reaction arm", spinTestRig: true,
          fencePanels: 4, stagingUnits: 3, jibHoist: true, southRacks: 5,
          closeDetail: closeDU, closeDetailMeta: meta(closeDU, 120),
        },
        anchors: ANCHORS["DU-01"],
      });
      window.KIT2.registerModel({
        id: "CHG-01", zone: "Z07", title: "超充测试 · DC FAST CHARGE", kind: "test",
        stationIds: ["CHG-01"], group: closeCHG,
        tags: ["ev", "v3", "Z07", "charge", "dc-fast-charge", "canopy", "close"],
        parts: {
          bay: "south strip of Z07, clear of EOL tunnel B (z≤30.8) and the outbound loading ramp",
          posts: { count: 3, kW: 250, standard: "CCS2", x: CHG.posts.slice(), z: CHG.postZ },
          stalls: { count: 2, x: [CHG.stallX0, CHG.stallX1], z: [CHG.stallZ0, CHG.stallZ1], cars: CHG.cars.map((c) => c.x), carModel: "assembly Model-3 stage-13 hero car (window.DF_CAR); EV fallback car if assembly absent" },
          console: "charging test console + angled HMI", cables: 3, connectors: 3,
          canopy: "solar canopy 11.8 × 3.3 m with LED strips + gutter",
          signs: ["CHG-01 north fascia", "Z07 west fascia", "CHG-01 floor strip", "DC FAST CHARGE 250 kW"],
          closeDetail: closeCHG, closeDetailMeta: meta(closeCHG, 110),
        },
        anchors: ANCHORS["CHG-01"],
      });
    }

    /* ---- animation tick ---- */
    addTick(function (t, dt) { updateDynamics(dyn, t, dt); });

    // Keep references for QA tooling (read-only, non-breaking).
    CTX.dyn = dyn;
    CTX.close = { BP1: closeBP1, BP2: closeBP2, BP3: closeBP3, DU: closeDU, CHG: closeCHG };
    CTX.anchors = ANCHORS;
    CTX.stations = { BP1: stBP1, BP2: stBP2, BP3: stBP3, DU: stDU, CHG: stCHG };
  };
})();
