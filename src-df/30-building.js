/* ============================================================
   30 · building — DF-01 2.0 / GIGA FACTORY · MODEL 3 纯电轿车
   Painted concrete slab (procedural 4k floor art) · cutaway hall
   shell (N+E full height walls w/ cladding + ribbon windows, W
   cut at 7.5 m with 3 inbound dock doors, S low parapet) · steel
   columns / transverse trusses / purlins / skylight frames ·
   hanging services + linear LED high-bays · Z08 support rooms
   (glass control room, LV room, maintenance crib) · exterior
   apron, dock canopies, driveways, perimeter fence, light masts ·
   utility yard + energy pipe bridge · zone pick proxies.
   The 2.0 complete shell (sawtooth roof, AS/RS glass tower,
   operations centre, campus) is retained and rebranded for Model 3 2.0.
   Static only — mergeStatic() applied once at the end.
   ============================================================ */
(function () {
  "use strict";

  /* deterministic local stream — do not disturb the shared rng */
  const R = mulberry32(0x0df01);
  const rr = (a, b) => a + (b - a) * R();
  const RI = (n) => (R() * n) | 0;

  const HX0 = HALL.x0, HX1 = HALL.x1, HZ0 = HALL.z0, HZ1 = HALL.z1;
  const EAVE = HALL.wallTop, TY = HALL.trussY;
  const WALL_T = 0.5;
  const GRID = 12;
  const DOOR_W = 4.5, DOOR_H = 4.2;
  const WEST_FACE = HX0 - WALL_T;   /* -78.5 */
  const NORTH_FACE = HZ0 - WALL_T;  /* -40.5 */
  const EAST_FACE = HX1 + WALL_T;   /*  78.5 */
  const FONT_CJK = "'Bahnschrift','Microsoft YaHei UI','Microsoft YaHei',sans-serif";
  const FONT_MONO = "'Cascadia Mono',Consolas,'Courier New',monospace";

  const B = {};        /* module-local materials */
  const PULSES = [];   /* glow sprites animated cheaply in one tick */

  /* Complete-building state (retained previous 2.0 architecture, rebranded for Model 3 2.0).
     The full shell is additive and hidden by default; the sectioned
     south/west walls can then be removed as one merged group, so the two
     modes never overlap. */
  let SHELL_GROUP = null;
  let CUT_GROUP = null;
  let SHELL_READY = false;
  const SHELL_STATE = { mode: "cutaway" };
  const SHELL_EXTERIOR_VIEW = {
    /* 2.0 hero: keeps the AS/RS tower left, sawtooth hall centre and
       operations centre right, while bringing the east charging/delivery
       row and the GIGA FACTORY main gate into the HUD-safe frame. */
    tx: 18, ty: 7.0, tz: 32, azim: -0.58, elev: 0.32, dist: 310, fov: 32,
  };

  /* ---------------- tiny local helpers ---------------- */
  function bx(g, w, h, d, x, y, z, mat, o) { return addBox(g, w, h, d, x, y, z, mat, o || {}); }
  function bxB(g, w, h, d, x, by, z, mat, o) { return addBoxBase(g, w, h, d, x, by, z, mat, o || {}); }
  function cylB(g, rt, rb, h, seg, x, by, z, mat, o) { return addCylinderBase(g, rt, rb, h, seg, x, by, z, mat, o || {}); }
  function planeXZ(g, w, d, x, y, z, mat, o) { return addPlaneXZ(g, w, d, x, y, z, mat, o || {}); }
  function plane(g, w, h, x, y, z, mat, o) { return addPlane(g, w, h, x, y, z, mat, o || {}); }
  function tubeX(g, r, len, x, y, z, mat, o) {
    return addCylinder(g, r, r, len, 8, x, y, z, mat, Object.assign({ rotZ: PI / 2 }, o || {}));
  }
  function tubeZ(g, r, len, x, y, z, mat, o) {
    return addCylinder(g, r, r, len, 8, x, y, z, mat, Object.assign({ rotX: PI / 2 }, o || {}));
  }
  function cloneTex(tex, rx, ry) {
    const t = tex.clone();
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }

  /* ============================================================
     1 · PROCEDURAL TEXTURES — the painted floor is the hero
     ============================================================ */

  function makeNoiseTile(size, seed, lo, hi) {
    const c = makeCanvas(size, size);
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const px = i % size, py = (i / size) | 0;
      const v = lo + (hi - lo) * fbm(px * 0.055, py * 0.055, 4);
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  /* ---- the floor: 4096 × 2048 over the full 156 × 80 m hall ---- */
  function makeFloorTexture() {
    const W = 4096, H = 2048;
    const px = W / 156, pz = H / 80;
    const X = (x) => (x + 78) * px;
    const Z = (z) => (z + 40) * pz;
    const MW = (m) => m * px;      /* metres along x → px */
    const MZ = (m) => m * pz;      /* metres along z → px */
    const tileA = makeNoiseTile(256, 5150, 42, 214);
    const tileB = makeNoiseTile(256, 991, 60, 198);

    return canvasTexture(W, H, (ctx, w, h) => {
      /* ---------- warm polished concrete base ---------- */
      ctx.fillStyle = "#c2b9a7";
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = "overlay";
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = ctx.createPattern(tileA, "repeat");
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "soft-light";
      ctx.globalAlpha = 0.62;
      ctx.save();
      ctx.scale(5.5, 5.5);
      ctx.fillRect(0, 0, w / 5.5, h / 5.5);
      ctx.restore();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.12;
      ctx.save();
      ctx.scale(0.32, 0.32);
      ctx.fillStyle = ctx.createPattern(tileB, "repeat");
      ctx.fillRect(0, 0, w / 0.32, h / 0.32);
      ctx.restore();
      ctx.restore();

      /* broad warm / cool mottling patches */
      for (let i = 0; i < 90; i++) {
        const x = R() * w, y = R() * h, rad = rr(90, 640);
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        const warm = R() > 0.45;
        g.addColorStop(0, warm ? "rgba(156,140,114,0.075)" : "rgba(112,118,122,0.07)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      /* fine grain speckle */
      for (let i = 0; i < 5200; i++) {
        const x = R() * w, y = R() * h, s = rr(1, 2.6);
        ctx.fillStyle = R() > 0.5 ? "rgba(74,68,58,0.055)" : "rgba(238,233,222,0.05)";
        ctx.fillRect(x, y, s, s);
      }

      /* ---------- saw-cut expansion joints every 6 m ---------- */
      ctx.save();
      for (let gx = -72; gx <= 72; gx += 6) {
        const p = X(gx);
        ctx.strokeStyle = "rgba(56,50,42,0.54)";
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke();
        ctx.strokeStyle = "rgba(240,236,226,0.10)";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(p + 2, 0); ctx.lineTo(p + 2, h); ctx.stroke();
      }
      for (let gz = -36; gz <= 36; gz += 6) {
        const p = Z(gz);
        ctx.strokeStyle = "rgba(56,50,42,0.54)";
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke();
        ctx.strokeStyle = "rgba(240,236,226,0.10)";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(0, p + 2); ctx.lineTo(w, p + 2); ctx.stroke();
      }
      ctx.restore();
      /* faint joint dust halos */
      ctx.save();
      ctx.globalAlpha = 0.2;
      for (let gx = -72; gx <= 72; gx += 6) {
        ctx.fillStyle = "rgba(70,62,50,1)";
        ctx.fillRect(X(gx) - 9, 0, 18, h);
      }
      for (let gz = -36; gz <= 36; gz += 6) {
        ctx.fillStyle = "rgba(70,62,50,1)";
        ctx.fillRect(0, Z(gz) - 7, w, 14);
      }
      ctx.restore();

      /* ---------- helpers ---------- */
      const fTxt = (str, x, z, hm, style, o) => {
        o = o || {};
        const size = Math.round(hm * pz);
        ctx.save();
        ctx.translate(X(x), Z(z));
        if (o.rot) ctx.rotate(o.rot);
        ctx.font = (o.weight || 700) + " " + size + "px " + (o.font || FONT_CJK);
        ctx.textAlign = o.align || "center";
        ctx.textBaseline = "middle";
        if (o.stroke) {
          ctx.strokeStyle = o.stroke;
          ctx.lineWidth = Math.max(2, size * 0.045);
          ctx.strokeText(str, 0, 0);
        }
        ctx.fillStyle = style;
        ctx.fillText(str, 0, 0);
        ctx.restore();
      };
      const line = (x0, z0, x1, z1, wm, style, dash) => {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(X(x0), Z(z0));
        ctx.lineTo(X(x1), Z(z1));
        ctx.lineWidth = Math.max(1.5, wm * px);
        ctx.strokeStyle = style;
        if (dash) ctx.setLineDash(dash.map((v) => v * px));
        ctx.stroke();
        ctx.restore();
      };
      const outset = (x0, z0, x1, z1, wm, style, dash) => {
        ctx.save();
        ctx.strokeStyle = style;
        ctx.lineWidth = Math.max(1.5, wm * px);
        if (dash) ctx.setLineDash(dash.map((v) => v * px));
        ctx.strokeRect(X(x0), Z(z0), (x1 - x0) * px, (z1 - z0) * pz);
        ctx.restore();
      };
      const fillZone = (x0, z0, x1, z1, style) => {
        ctx.fillStyle = style;
        ctx.fillRect(X(x0), Z(z0), (x1 - x0) * px, (z1 - z0) * pz);
      };
      const chevron = (cx, cz, dir, size, style) => {
        ctx.save();
        ctx.strokeStyle = style;
        ctx.lineWidth = Math.max(2, 0.18 * px);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        const a = size * 0.5, b = size * 0.62;
        for (let k = 0; k < 2; k++) {
          const ox = cx + (dir > 0 ? -1 : 1) * k * size * 0.5;
          ctx.beginPath();
          ctx.moveTo(X(ox - dir * a * 0.0 - dir * a), Z(cz - a));
          ctx.lineTo(X(ox + dir * a * 0.0), Z(cz));
          ctx.lineTo(X(ox - dir * a), Z(cz + b));
          ctx.stroke();
        }
        ctx.restore();
      };

      /* ---------- pedestrian walkways (safety green / warm white) ---------- */
      fillZone(-78, -40, 78, -36.4, "rgba(96,138,114,0.62)");
      fillZone(-78, 36.2, 78, 40, "rgba(96,138,114,0.62)");
      line(-78, -36.4, 78, -36.4, 0.28, "rgba(240,236,226,0.88)");
      line(-78, -39.82, 78, -39.82, 0.14, "rgba(240,236,226,0.45)");
      line(-78, 36.2, 78, 36.2, 0.28, "rgba(240,236,226,0.88)");
      line(-78, 39.86, 78, 39.86, 0.14, "rgba(240,236,226,0.45)");
      /* walkway hatch ticks */
      ctx.save();
      ctx.strokeStyle = "rgba(240,236,226,0.30)";
      ctx.lineWidth = 5;
      for (let x = -76; x <= 76; x += 2.4) {
        ctx.beginPath();
        ctx.moveTo(X(x), Z(-36.4)); ctx.lineTo(X(x + 1.1), Z(-40));
        ctx.moveTo(X(x), Z(36.2)); ctx.lineTo(X(x + 1.1), Z(40));
        ctx.stroke();
      }
      ctx.restore();
      fTxt("行人通道 · PEDESTRIAN WALKWAY", -6, -38.2, 0.95, "rgba(240,236,226,0.62)", { weight: 600 });
      fTxt("行人通道 · PEDESTRIAN WALKWAY", -6, 38.1, 0.95, "rgba(240,236,226,0.62)", { weight: 600 });

      /* ---------- zone boundaries + stencils ---------- */
      for (const zn of ZONES) {
        /* Z08 is the hidden support block: no production-zone frame or
           large stencil is painted for it in Model 3 2.0. */
        if (zn.id === "Z08") continue;
        outset(zn.x0 + 0.6, zn.z0 + 0.6, zn.x1 - 0.6, zn.z1 - 0.6, 0.78, "rgba(228,182,84,0.96)", [2.4, 1.6]);
        outset(zn.x0 + 0.6, zn.z0 + 0.6, zn.x1 - 0.6, zn.z1 - 0.6, 0.16, "rgba(240,236,226,0.4)");
        /* corner ticks */
        const ex = 3.4;
        [[zn.x0 + 0.6, zn.z0 + 0.6, 1, 1], [zn.x1 - 0.6, zn.z0 + 0.6, -1, 1],
         [zn.x0 + 0.6, zn.z1 - 0.6, 1, -1], [zn.x1 - 0.6, zn.z1 - 0.6, -1, -1]].forEach((c) => {
          line(c[0], c[1], c[0] + ex * c[2], c[1], 0.5, "rgba(222,174,74,1)");
          line(c[0], c[1], c[0], c[1] + ex * c[3], 0.5, "rgba(222,174,74,1)");
        });
      }
      /* Model 3 2.0: seven production zones, Z01–Z07 (the support block is Z08
         and intentionally has no production floor frame/stencil). Stencil
         positions follow the updated zone extents from ZONES. */
      const stencils = [
        ["Z01", "电芯与材料立库", "CELL & MATERIAL STORE", -63.0, 27.8],
        ["Z02", "一体化压铸与冲压", "GIGA CASTING & STAMPING", -30.5, -30.0],
        ["Z03", "车身焊装", "BODY-IN-WHITE", -32.0, 27.6],
        ["Z04", "涂装车间", "PAINT SHOP", 1.5, -30.6],
        ["Z05", "电池与电驱", "BATTERY & DRIVE UNIT", 3.0, 11.2],
        ["Z06", "总装线", "FINAL ASSEMBLY", 21.0, 27.6],
        ["Z07", "检测超充发运", "EOL, CHARGE & DISPATCH", 68.8, 29.4],
      ];
      for (const s of stencils) {
        fTxt(s[0], s[3], s[4], 5.2, "rgba(240,236,226,0.9)", { stroke: "rgba(228,182,84,0.75)", weight: 800 });
        fTxt(s[1], s[3], s[4] + 3.5, 2.1, "rgba(228,182,84,0.95)", { weight: 700 });
        fTxt(s[2], s[3], s[4] + 4.95, 0.95, "rgba(240,236,226,0.68)", { weight: 400, font: FONT_MONO });
      }

      /* ---------- central AGV lane, z ∈ [-3, 3] ---------- */
      fillZone(-78, -3, 78, 3, "rgba(206,192,160,0.10)");
      line(-78, -3.3, 78, -3.3, 0.62, "rgba(228,182,84,0.96)");
      line(-78, 3.3, 78, 3.3, 0.62, "rgba(228,182,84,0.96)");
      line(-78, -2.72, 78, -2.72, 0.16, "rgba(240,236,226,0.42)");
      line(-78, 2.72, 78, 2.72, 0.16, "rgba(240,236,226,0.42)");
      line(-78, 0, 78, 0, 0.4, "rgba(246,242,232,0.96)", [3.0, 2.0]);
      for (let x = -70; x <= 70; x += 10) {
        chevron(x, -1.6, 1, 2.8, "rgba(228,182,84,0.94)");
        chevron(x, 1.6, -1, 2.8, "rgba(228,182,84,0.94)");
      }
      /* AGV lane stays the central z∈[-3,3] spine; the keep-clear text sits
         inside the aisle, not inside the new Z05 battery/drive footprint. */
      fTxt("AGV 自动导引车 · KEEP CLEAR", -34, 4.9, 1.05, "rgba(222,174,74,0.72)", { weight: 600 });
      fTxt("AGV 自动导引车 · KEEP CLEAR", 34, -4.9, 1.05, "rgba(222,174,74,0.72)", { weight: 600 });

      /* ---------- crosswalk at x ≈ 15 ---------- */
      /* Corridor between Z05 (x≤14) and Z06 (x≥17); shifted clear of Z05. */
      fillZone(14.35, -6.6, 16.95, 6.6, "rgba(240,236,226,0.22)");
      for (let i = 0; i < 9; i++) {
        const z0 = -6.0 + i * 1.5;
        fillZone(14.65, z0, 16.65, z0 + 1.0, "rgba(246,242,232,0.94)");
      }
      line(14.35, -6.6, 14.35, 6.6, 0.26, "rgba(246,242,232,0.85)");
      line(16.95, -6.6, 16.95, 6.6, 0.26, "rgba(246,242,232,0.85)");
      /* second crossing on the west cross aisle x ≈ -48.5 */
      fillZone(-49.85, -5.9, -47.15, 5.9, "rgba(240,236,226,0.20)");
      for (let i = 0; i < 8; i++) {
        const z0 = -5.6 + i * 1.5;
        fillZone(-49.45, z0, -47.55, z0 + 0.95, "rgba(246,242,232,0.88)");
      }

      /* ---------- hazard chevrons at all dock doors ---------- */
      const hazBand = (x0, z0, x1, z1) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(X(x0), Z(z0), (x1 - x0) * px, (z1 - z0) * pz);
        ctx.clip();
        ctx.fillStyle = "rgba(214,176,62,0.90)";
        ctx.fillRect(X(x0), Z(z0), (x1 - x0) * px, (z1 - z0) * pz);
        ctx.strokeStyle = "rgba(22,23,25,0.82)";
        ctx.lineWidth = 0.42 * px;
        const step = 1.0 * px;
        for (let i = -40; i < 120; i++) {
          ctx.beginPath();
          ctx.moveTo(X(x0) + i * step, Z(z0));
          ctx.lineTo(X(x0) + i * step + (z1 - z0) * pz, Z(z1));
          ctx.stroke();
        }
        ctx.restore();
      };
      for (const d of AX.inboundDocks) hazBand(-78, d.z - 4.2, -73.6, d.z + 4.2);
      for (const d of AX.outboundDocks) hazBand(73.6, d.z - 4.2, 78, d.z + 4.2);
      for (const d of AX.inboundDocks) {
        fTxt("D" + (AX.inboundDocks.indexOf(d) + 1), -76.0, d.z - 5.1, 1.15, "rgba(246,242,232,0.92)", { weight: 800 });
      }
      fTxt("OUTBOUND →", 75.9, 33.6, 0.9, "rgba(222,174,74,0.9)", { weight: 700, rot: -PI / 2 });

      /* ---------- Z01 forklift lanes + keep-clear ---------- */
      line(-78, -12.0, -50, -12.0, 0.3, "rgba(222,174,74,0.85)", [2.0, 1.4]);
      line(-78, -9.0, -50, -9.0, 0.3, "rgba(222,174,74,0.85)", [2.0, 1.4]);
      line(-78, 9.0, -50, 9.0, 0.3, "rgba(222,174,74,0.85)", [2.0, 1.4]);
      line(-78, 12.0, -50, 12.0, 0.3, "rgba(222,174,74,0.85)", [2.0, 1.4]);
      for (let x = -74; x <= -54; x += 4) {
        chevron(x, -10.5, 1, 1.8, "rgba(222,174,74,0.82)");
        chevron(x, 10.5, -1, 1.8, "rgba(222,174,74,0.82)");
      }
      for (const d of AX.inboundDocks) {
        outset(-78, d.z - 5.6, -71.6, d.z + 5.6, 0.3, "rgba(222,174,74,0.95)", [1.2, 0.8]);
        fTxt("KEEP CLEAR", -75.2, d.z + 5.0, 0.75, "rgba(222,174,74,0.88)", { weight: 700, font: FONT_MONO });
      }
      /* high-bay rack footing lines along z */
      for (const rx of [-73.5, -66.5, -59.5, -52.5]) {
        line(rx - 0.75, -33, rx - 0.75, 33, 0.18, "rgba(240,236,226,0.40)");
        line(rx + 0.75, -33, rx + 0.75, 33, 0.18, "rgba(240,236,226,0.40)");
      }

      /* ---------- painted equipment footings ---------- */
      const footing = (cx, cz, fw, fd, opt) => {
        opt = opt || {};
        outset(cx - fw / 2, cz - fd / 2, cx + fw / 2, cz + fd / 2, 0.4, "rgba(62,56,46,0.82)");
        outset(cx - fw / 2 + 0.3, cz - fd / 2 + 0.3, cx + fw / 2 - 0.3, cz + fd / 2 - 0.3, 0.1, "rgba(240,236,226,0.32)");
        const bw = 0.18;
        [[cx - fw / 2 + 0.7, cz - fd / 2 + 0.7], [cx + fw / 2 - 0.7, cz - fd / 2 + 0.7],
         [cx - fw / 2 + 0.7, cz + fd / 2 - 0.7], [cx + fw / 2 - 0.7, cz + fd / 2 - 0.7]].forEach((p) => {
          ctx.save();
          ctx.fillStyle = "rgba(48,44,38,0.9)";
          ctx.beginPath();
          ctx.arc(X(p[0]), Z(p[1]), Math.max(3, bw * 0.55 * px), 0, TAU);
          ctx.fill();
          ctx.strokeStyle = "rgba(240,236,226,0.45)";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        });
        if (opt.label) fTxt(opt.label, cx, cz + fd / 2 - 0.6, 0.9, "rgba(240,236,226,0.55)", { weight: 700, font: FONT_MONO });
      };
      /* Z02 machine bay pads (GIGA casting + compact stamping line). The
         retained 2.0 press-line grid is kept as neutral floor pads; zone
         stencil above carries the current wording. */
      for (const pxx of AX.pressLine.xs) footing(pxx, AX.pressLine.z, 8.2, 6.4);
      /* weld cell footings (z = 14 / 26) */
      for (const c of AX.weldCells) footing(c.x, c.z, 8.6, 7.0, { label: "WB" });
      /* assembly line station ticks */
      for (const ln of AX.assemblyLines) {
        outset(ln.x0 - 1, ln.z - 3.6, ln.x1 + 1, ln.z + 3.6, 0.4, "rgba(228,182,84,0.9)");
        for (let x = ln.x0 + 1.7; x <= ln.x1; x += 3.4) {
          line(x, ln.z - 3.6, x, ln.z - 2.6, 0.2, "rgba(240,236,226,0.6)");
          line(x, ln.z + 2.6, x, ln.z + 3.6, 0.2, "rgba(240,236,226,0.6)");
        }
      }
      fTxt("Z06 总装线 A · FINAL ASSEMBLY A", 40, 16.4, 1.0, "rgba(240,236,226,0.5)", { weight: 600 });
      fTxt("Z06 总装线 B · FINAL ASSEMBLY B", 40, 32.4, 1.0, "rgba(240,236,226,0.5)", { weight: 600 });
      /* paint booth footprint */
      const pb = AX.paintBooth;
      outset(pb.x0, pb.z0, pb.x1, pb.z1, 0.5, "rgba(64,58,48,0.85)");
      outset(pb.x0 + 0.5, pb.z0 + 0.5, pb.x1 - 0.5, pb.z1 - 0.5, 0.14, "rgba(240,236,226,0.4)");
      for (const c of [[pb.x0, pb.z0], [pb.x1, pb.z0], [pb.x0, pb.z1], [pb.x1, pb.z1]]) {
        fillZone(c[0] - 1.3, c[1] - 1.3, c[0] + 1.3, c[1] + 1.3, "rgba(214,176,62,0.62)");
      }
      fTxt("Z04 涂装车间 · PAINT SHOP", 2, pb.z1 - 1.6, 1.15, "rgba(222,174,74,0.85)", { weight: 700 });
      /* Z07 EOL / charge-test footing (interior charge test is owned by the EV module) */
      outset(62.6, 8.2, 75.4, 16.0, 0.32, "rgba(64,58,48,0.8)");
      /* inbound dock approach lanes */
      fTxt("INBOUND · 收货", -75.6, 15.0, 0.8, "rgba(222,174,74,0.85)", { weight: 600, rot: -PI / 2 });

      /* ---------- oil stains near the casting / stamping bays ---------- */
      ctx.save();
      for (let i = 0; i < 26; i++) {
        const bx0 = -45 + R() * 34, bz0 = -25 + R() * 11;
        const rad = rr(0.5, 2.4);
        const g = ctx.createRadialGradient(X(bx0), Z(bz0), 0, X(bx0), Z(bz0), rad * px);
        g.addColorStop(0, "rgba(32,27,21,0.30)");
        g.addColorStop(0.6, "rgba(38,32,25,0.16)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(X(bx0) - rad * px, Z(bz0) - rad * pz, rad * 2 * px, rad * 2 * pz);
      }
      /* a couple of tyre streaks by the casting / stamping bays */
      ctx.strokeStyle = "rgba(34,29,23,0.13)";
      ctx.lineWidth = 0.28 * px;
      for (let i = 0; i < 7; i++) {
        const x0 = -46 + R() * 30, z0 = -24 + R() * 8;
        ctx.beginPath();
        ctx.moveTo(X(x0), Z(z0));
        ctx.quadraticCurveTo(X(x0 + rr(-3, 3)), Z(z0 + rr(-2, 2)), X(x0 + rr(-8, 8)), Z(z0 + rr(-1, 1)));
        ctx.stroke();
      }
      ctx.restore();

      /* ---------- warehouse tyre marks ---------- */
      ctx.save();
      ctx.strokeStyle = "rgba(30,26,21,0.16)";
      ctx.lineWidth = 0.32 * px;
      ctx.lineCap = "round";
      for (let i = 0; i < 12; i++) {
        const ax = -74 + R() * 20, bz = -32 + R() * 64;
        const dir = R() > 0.5 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(X(ax), Z(bz));
        ctx.bezierCurveTo(X(ax + dir * 3), Z(bz + rr(-1, 1)), X(ax + dir * 9), Z(bz + rr(-1, 1)), X(ax + dir * 15), Z(bz + rr(-1.5, 1.5)));
        ctx.stroke();
      }
      /* tyre tracks along the AGV lane */
      ctx.strokeStyle = "rgba(30,26,21,0.07)";
      ctx.lineWidth = 0.22 * px;
      for (const zz of [-1.75, -1.35, 1.35, 1.75]) {
        ctx.beginPath(); ctx.moveTo(X(-76), Z(zz)); ctx.lineTo(X(76), Z(zz + 0.12)); ctx.stroke();
      }
      ctx.restore();

      /* ---------- utility covers / drains ---------- */
      const drain = (cx, cz) => {
        ctx.save();
        ctx.fillStyle = "rgba(46,50,52,0.78)";
        ctx.fillRect(X(cx) - 0.36 * px, Z(cz) - 0.26 * pz, 0.72 * px, 0.52 * pz);
        ctx.strokeStyle = "rgba(20,22,23,0.75)";
        ctx.lineWidth = 2;
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.moveTo(X(cx - 0.28 + i * 0.14), Z(cz - 0.22));
          ctx.lineTo(X(cx - 0.28 + i * 0.14), Z(cz + 0.22));
          ctx.stroke();
        }
        ctx.strokeStyle = "rgba(210,208,198,0.35)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(X(cx) - 0.36 * px, Z(cz) - 0.26 * pz, 0.72 * px, 0.52 * pz);
        ctx.restore();
      };
      for (let x = -68; x <= 68; x += 24) { drain(x, -3.7); drain(x + 12, 3.7); }
      const cover = (cx, cz, r) => {
        ctx.save();
        ctx.fillStyle = "rgba(72,72,66,0.55)";
        ctx.beginPath(); ctx.arc(X(cx), Z(cz), r * px, 0, TAU); ctx.fill();
        ctx.strokeStyle = "rgba(30,30,28,0.5)"; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.strokeStyle = "rgba(210,208,198,0.22)"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(X(cx), Z(cz), r * 0.72 * px, 0, TAU); ctx.stroke();
        ctx.restore();
      };
      cover(-60, 21.5, 0.4); cover(22, -14.5, 0.4); cover(52, 6.5, 0.36); cover(-30, 16, 0.36);

      /* ---------- hero floor graphic: DF-01 2.0 / GIGA FACTORY ---------- */
      ctx.save();
      ctx.translate(X(1.2), Z(29.8));
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.strokeStyle = "rgba(222,174,74,0.82)";
      ctx.lineWidth = 8;
      ctx.strokeRect(-MW(7.8), -MZ(4.2), MW(15.6), MZ(8.4));
      ctx.strokeStyle = "rgba(240,236,226,0.30)";
      ctx.lineWidth = 3;
      ctx.strokeRect(-MW(7.4), -MZ(3.8), MW(14.8), MZ(7.6));
      /* fit each line to the painted border so the new typography never
         spills over the surrounding production zones */
      const fitFloor = (str, weight, baseM, maxM, color, y, font) => {
        let fs = Math.round(baseM * pz);
        const f = font || FONT_CJK;
        ctx.font = weight + " " + fs + "px " + f;
        while (fs > 10 && ctx.measureText(str).width > MW(maxM)) {
          fs -= 1;
          ctx.font = weight + " " + fs + "px " + f;
        }
        ctx.fillStyle = color;
        ctx.fillText(str, 0, y);
      };
      fitFloor("DF-01 2.0", 800, 5.0, 14.2, "rgba(242,238,228,0.84)", -1.35 * pz);
      fitFloor("MODEL 3 纯电轿车 · GIGA FACTORY", 600, 1.06, 14.4, "rgba(222,174,74,0.95)", 1.9 * pz);
      fitFloor("Z01 → Z07 · 7 PRODUCTION ZONES · 2.0", 400, 0.72, 14.6,
        "rgba(242,238,228,0.52)", 3.1 * pz, FONT_MONO);
      ctx.restore();

      /* directional floor arrows near the cross aisles */
      const arrow = (cx, cz, rot, sm) => {
        ctx.save();
        ctx.translate(X(cx), Z(cz));
        ctx.rotate(rot);
        ctx.fillStyle = "rgba(222,174,74,0.80)";
        ctx.beginPath();
        ctx.moveTo(-MW(2.4) * sm, -MZ(0.3) * sm);
        ctx.lineTo(0, -MZ(0.3) * sm);
        ctx.lineTo(0, -MZ(0.9) * sm);
        ctx.lineTo(MW(1.6) * sm, 0);
        ctx.lineTo(0, MZ(0.9) * sm);
        ctx.lineTo(0, MZ(0.3) * sm);
        ctx.lineTo(-MW(2.4) * sm, MZ(0.3) * sm);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      };
      arrow(-2.5, 37.4, 0, 1);
      arrow(15, 8.6, -PI / 2, 0.8);
      arrow(-48.5, -8.2, PI / 2, 0.8);

      /* ---------- painted wear: grime + traffic polish ---------- */
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.10;
      ctx.scale(0.62, 0.62);
      ctx.fillStyle = ctx.createPattern(tileB, "repeat");
      ctx.fillRect(0, 0, w / 0.62, h / 0.62);
      ctx.restore();
      /* softly dark traffic bands down the main aisle */
      ctx.save();
      const tg = ctx.createLinearGradient(0, Z(-6), 0, Z(6));
      tg.addColorStop(0, "rgba(40,34,26,0)");
      tg.addColorStop(0.5, "rgba(40,34,26,0.10)");
      tg.addColorStop(1, "rgba(40,34,26,0)");
      ctx.fillStyle = tg;
      ctx.fillRect(0, Z(-6), w, (12 / 80) * h);
      ctx.restore();
    }, { srgb: true });
  }

  /* ============================================================
     2 · SIGN ATLAS — one texture / one material for every board
     ============================================================ */
  const SIGN_FOOTER = "DF-01 2.0 · MODEL 3 · GIGA FACTORY";
  const SIGN_SLOTS = [
    /* Model 3 2.0 brand / process boards; previous 2.0 zone wording is replaced with the
       seven production zones of MODEL-2.0.md. Z08 is support-only. */
    { title: "DF-01 2.0", sub: "MODEL 3 纯电轿车 · GIGA FACTORY", big: 1, bg: "#15181b" },
    { title: "安全第一", sub: "SAFETY FIRST · 0 ACCIDENTS · 安全生产 人人有责", acc: "#9ed6b4", bg: "#121d17" },
    { title: "紧急疏散", sub: "EVACUATION · EXIT 01 / 02  →", acc: "#f2a73b", bg: "#1b1710", arrow: "r" },
    { title: "一体化压铸与冲压", sub: "GIGA CASTING & STAMPING · Z02  →", acc: "#f2a73b", bg: "#191b1e" },
    { title: "车身焊装", sub: "BODY-IN-WHITE · Z03  ←", acc: "#f2a73b", bg: "#191b1e", arrow: "l" },
    { title: "涂装车间", sub: "PAINT SHOP · Z04  →", acc: "#f2a73b", bg: "#191b1e", arrow: "r" },
    { title: "总装线", sub: "FINAL ASSEMBLY · Z06  →", acc: "#f2a73b", bg: "#191b1e", arrow: "r" },
    { title: "检测超充发运", sub: "EOL, CHARGE & DISPATCH · Z07  →", acc: "#f2a73b", bg: "#191b1e" },
    { title: "能源入口", sub: "ENERGY ENTRY · 高压危险", acc: "#ffb35c", bg: "#1d1409", haz: 1 },
    { title: "收货区", sub: "INBOUND · DOCK D1 – D3  ←", acc: "#f2a73b", bg: "#171a1c", arrow: "l" },
    { title: "发货区", sub: "OUTBOUND · DOCK D4 – D5  →", acc: "#f2a73b", bg: "#171a1c", arrow: "r" },
    { title: "电气 / LV", sub: "Z08 · ELECTRICAL ROOM · 闲人免进", acc: "#e8c26a", bg: "#17191c", haz: 1 },
    { title: "维护间", sub: "Z08 · MAINTENANCE CRIB", acc: "#c9cfd2", bg: "#17191c" },
    { title: "控制室", sub: "Z08 · CONTROL ROOM · AUTHORIZED ONLY", acc: "#9ed6b4", bg: "#131c19" },
    { title: "能源站", sub: "UTILITY YARD · 10 kV", acc: "#e8c26a", bg: "#17191c", haz: 1 },
    { title: "GIGA FACTORY", sub: "DF-01 2.0 · MODEL 3 纯电轿车 · 数字孪生", acc: "#f2a73b", bg: "#15181b" },
    /* retained previous 2.0 campus / signature-tower boards, rebranded for Model 3 2.0 */
    { title: "AS/RS", sub: "高架库 · HIGH-BAY WAREHOUSE · 23.2 m", acc: "#f2a73b", bg: "#11171a" },
    { title: "运营中心", sub: "OPERATIONS CENTER · GIGA FACTORY 2.0", acc: "#9ed6b4", bg: "#141a1b" },
    { title: "GIGA FACTORY", sub: "DF-01 2.0 · MODEL 3 纯电轿车 · 数字工厂", big: 1, acc: "#f2a73b", bg: "#15181b" },
    { title: "物流区", sub: "LOGISTICS · DOCK D1–D5 · 24H", acc: "#f2a73b", bg: "#171a1c" },
    { title: "访客停车", sub: "VISITOR PARKING · SOLAR CANOPY", acc: "#9ed6b4", bg: "#121a19" },
    { title: "员工停车", sub: "STAFF PARKING · P1 / P2", acc: "#9fb6c2", bg: "#15191c" },
    { title: "门卫", sub: "GATEHOUSE · SECURITY · 24H", acc: "#f2a73b", bg: "#181a1d" },
    /* 2.0 product billboard + exterior charging/delivery plaza */
    { title: "MODEL 3", sub: "纯电轿车 · GIGA FACTORY · DF-01 2.0", big: 1, acc: "#f2a73b", bg: "#15181b" },
    { title: "超充交付", sub: "SUPERCHARGING DELIVERY · MODEL 3", acc: "#7ee0b0", bg: "#121b19" },
    /* Model 3 2.0 new central zone board */
    { title: "电池与电驱", sub: "BATTERY & DRIVE UNIT · Z05  →", acc: "#f2a73b", bg: "#191b1e", arrow: "r" },
  ];
  const SIGN_ROWS = Math.ceil(SIGN_SLOTS.length / 8);

  function makeSignAtlas() {
    const W = 4096, H = 256 * SIGN_ROWS, SW = 512, SH = 256;
    const tex = canvasTexture(W, H, (ctx) => {
      for (let i = 0; i < SIGN_SLOTS.length; i++) {
        const s = SIGN_SLOTS[i];
        const cx = (i % 8) * SW, cy = ((i / 8) | 0) * SH;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = s.bg || "#191c1f";
        ctx.fillRect(0, 0, SW, SH);
        const g = ctx.createLinearGradient(0, 0, 0, SH);
        g.addColorStop(0, "rgba(255,255,255,0.055)");
        g.addColorStop(1, "rgba(0,0,0,0.28)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, SW, SH);
        /* accent bar + border */
        ctx.fillStyle = s.acc || "#f2a73b";
        ctx.fillRect(0, 0, 7, SH);
        ctx.fillRect(0, 0, SW, 5);
        ctx.strokeStyle = "rgba(242,167,59,0.45)";
        ctx.lineWidth = 3;
        ctx.strokeRect(10, 10, SW - 20, SH - 20);
        /* hazard tick field for danger boards */
        if (s.haz) {
          ctx.save();
          ctx.globalAlpha = 0.5;
          ctx.beginPath();
          ctx.rect(SW - 120, 14, 96, SH - 28);
          ctx.clip();
          ctx.fillStyle = "#c9a13a";
          ctx.fillRect(SW - 120, 14, 96, SH - 28);
          ctx.strokeStyle = "rgba(24,25,27,0.8)";
          ctx.lineWidth = 9;
          for (let k = -8; k < 16; k++) {
            ctx.beginPath();
            ctx.moveTo(SW - 120 + k * 24, 14);
            ctx.lineTo(SW - 120 + k * 24 + (SH - 28), SH - 14);
            ctx.stroke();
          }
          ctx.restore();
        }
        /* title + sub: auto-fit to the cell; keep clear of the hazard tick
           field and direction chevrons so the longer 3.0 names stay legible. */
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        const titleMax = SW - 70 - (s.haz ? 100 : 0) - (s.arrow ? 90 : 0);
        let tSize = s.big ? 108 : 84;
        ctx.font = "700 " + tSize + "px " + FONT_CJK;
        while (tSize > 38 && ctx.measureText(s.title).width > titleMax) {
          tSize -= 2;
          ctx.font = "700 " + tSize + "px " + FONT_CJK;
        }
        ctx.fillStyle = "#ece7dd";
        ctx.fillText(s.title, 34, s.big ? 104 : 96);
        const subMax = SW - 70 - (s.haz ? 100 : 0);
        let sSize = s.sub.length > 38 ? 21 : 27;
        ctx.font = "400 " + sSize + "px " + FONT_MONO;
        while (sSize > 12 && ctx.measureText(s.sub).width > subMax) {
          sSize -= 1;
          ctx.font = "400 " + sSize + "px " + FONT_MONO;
        }
        ctx.fillStyle = s.acc || "rgba(242,167,59,0.92)";
        ctx.fillText(s.sub, 36, 184);
        ctx.fillStyle = "rgba(236,231,221,0.32)";
        ctx.font = "400 18px " + FONT_MONO;
        ctx.fillText(SIGN_FOOTER, 36, SH - 32);
        /* direction chevrons */
        if (s.arrow && !s.haz) {
          ctx.strokeStyle = "rgba(242,167,59,0.85)";
          ctx.lineWidth = 9;
          ctx.lineJoin = "round";
          for (let k = 0; k < 3; k++) {
            const ax = SW - 152 + k * 46, ay = SH / 2 + 6;
            ctx.beginPath();
            if (s.arrow === "r") {
              ctx.moveTo(ax, ay - 34); ctx.lineTo(ax + 30, ay); ctx.lineTo(ax, ay + 34);
            } else {
              ctx.moveTo(ax + 30, ay - 34); ctx.lineTo(ax, ay); ctx.lineTo(ax + 30, ay + 34);
            }
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }, { srgb: true });
    return new T.MeshStandardMaterial({
      map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.50,
      roughness: 0.55, metalness: 0.08, envMapIntensity: 0.7,
    });
  }

  /* place a plane that samples one slot of the sign atlas */
  function signQuad(g, slot, w, h, x, y, z, rotY) {
    const m = plane(g, w, h, x, y, z, B.signs, rotY ? { rotY: rotY } : {});
    const col = slot % 8, row = (slot / 8) | 0;
    const u0 = col / 8, u1 = (col + 1) / 8;
    const v1 = 1 - row / SIGN_ROWS, v0 = 1 - (row + 1) / SIGN_ROWS;
    const uv = m.geometry.attributes.uv;
    uv.setXY(0, u0, v1); uv.setXY(1, u1, v1);
    uv.setXY(2, u0, v0); uv.setXY(3, u1, v0);
    uv.needsUpdate = true;
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  }

  /* ============================================================
     3 · LOCAL MATERIALS
     ============================================================ */
  function makeMats() {
    B.floor = new T.MeshStandardMaterial({
      map: makeFloorTexture(), color: 0xe8e1d3, roughness: 0.55, metalness: 0.04,
      envMapIntensity: 0.9,
    });
    B.apron = new T.MeshStandardMaterial({
      map: cloneTex(TEX.concrete, 46, 26), color: 0x9e978b,
      roughness: 0.88, metalness: 0.02, envMapIntensity: 0.36,
    });
    B.gravel = new T.MeshStandardMaterial({
      map: cloneTex(TEX.concreteDark, 12, 6), color: 0x8a8a84,
      roughness: 0.96, metalness: 0.02, envMapIntensity: 0.3,
    });
    B.wallInner = new T.MeshStandardMaterial({
      map: cloneTex(TEX.wallInner, 26, 2), color: 0xdcd7cb,
      roughness: 0.8, metalness: 0.03, envMapIntensity: 0.5,
    });
    B.wallPanel = new T.MeshStandardMaterial({
      map: cloneTex(TEX.wallPanel, 40, 2), color: 0xd2d6d8,
      roughness: 0.56, metalness: 0.28, envMapIntensity: 0.8,
    });
    const winTex = canvasTexture(512, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#a2b5bd");
      g.addColorStop(0.45, "#73878f");
      g.addColorStop(1, "#3c4a52");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(216,228,234,0.30)";
      ctx.beginPath();
      ctx.moveTo(0, h * 0.12); ctx.lineTo(w * 0.44, 0); ctx.lineTo(w * 0.64, 0);
      ctx.lineTo(0, h * 0.56); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(206,220,228,0.14)";
      ctx.beginPath();
      ctx.moveTo(w * 0.56, 0); ctx.lineTo(w * 0.78, 0); ctx.lineTo(0, h);
      ctx.lineTo(0, h * 0.66); ctx.closePath(); ctx.fill();
      /* mullion frames + transom */
      ctx.fillStyle = "#384349";
      for (let i = 0; i <= 8; i++) ctx.fillRect((i * w) / 8 - 3, 0, 6, h);
      ctx.fillRect(0, 0, w, 9);
      ctx.fillRect(0, h - 9, w, 9);
      ctx.fillStyle = "rgba(56,67,73,0.9)";
      ctx.fillRect(0, h * 0.54 - 4, w, 8);
      ctx.fillStyle = "rgba(255,255,255,0.10)";
      ctx.fillRect(0, 9, w, 2);
    }, { repeatX: 9, repeatY: 1 });
    B.window = new T.MeshStandardMaterial({
      map: winTex, color: 0xc2d2da, roughness: 0.2, metalness: 0.3,
      envMapIntensity: 1.2, emissiveMap: winTex, emissive: 0xffffff, emissiveIntensity: 0.45,
    });
    /* Full-shell cladding and glazing use the same source images at a
       metre-scaled UV density; they only differ in repeat so the larger
       new volumes do not stretch the existing facade rhythm. */
    B.shellClad = new T.MeshStandardMaterial({
      map: cloneTex(TEX.wallPanel, 1, 1), color: 0xe2e1dc,
      roughness: 0.58, metalness: 0.20, envMapIntensity: 0.95,
    });
    B.shellWindow = new T.MeshStandardMaterial({
      map: cloneTex(winTex, 1, 1), color: 0xd0dde3,
      roughness: 0.22, metalness: 0.3, envMapIntensity: 1.15,
      emissiveMap: cloneTex(winTex, 1, 1), emissive: 0xfff2dd, emissiveIntensity: 0.68,
    });
    /* Current 2.0 retained previous signature volumes: a tinted curtain wall that lets the
       high-bay racking show through, a dark coated-metal sawtooth roof, and
       a photovoltaic surface for the campus canopies. */
    B.curtainGlass = new T.MeshStandardMaterial({
      color: 0x1b2d36, roughness: 0.07, metalness: 0.42, envMapIntensity: 1.65,
      transparent: true, opacity: 0.28, side: T.DoubleSide, depthWrite: false,
    });
    B.roofMetal = new T.MeshStandardMaterial({
      map: cloneTex(TEX.steel, 1, 1), color: 0x6d757a,
      roughness: 0.50, metalness: 0.38, envMapIntensity: 0.9, side: T.DoubleSide,
    });
    const solarTex = canvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#0b1a27"; ctx.fillRect(0, 0, w, h);
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "rgba(100,150,190,0.34)");
      g.addColorStop(0.52, "rgba(20,42,62,0.06)");
      g.addColorStop(1, "rgba(150,180,200,0.18)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(170,195,212,0.42)"; ctx.lineWidth = 2;
      for (let i = 0; i <= 8; i++) {
        ctx.beginPath(); ctx.moveTo((i * w) / 8, 0); ctx.lineTo((i * w) / 8, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, (i * h) / 8); ctx.lineTo(w, (i * h) / 8); ctx.stroke();
      }
      ctx.fillStyle = "rgba(215,230,238,0.20)";
      ctx.fillRect(0, 0, w, 2);
    });
    B.solar = new T.MeshStandardMaterial({
      map: solarTex, color: 0x627888, roughness: 0.38, metalness: 0.30, envMapIntensity: 0.65,
    });
    B.towerLight = new T.MeshStandardMaterial({
      color: 0x2a1b0b, emissive: 0xffb066, emissiveIntensity: 1.3,
      roughness: 0.45, metalness: 0.10,
    });
    B.steel = new T.MeshStandardMaterial({
      map: cloneTex(TEX.steel, 5, 2), color: 0x9ba2a7,
      roughness: 0.46, metalness: 0.34, envMapIntensity: 0.85,
    });
    B.roof = new T.MeshStandardMaterial({
      map: cloneTex(TEX.concrete, 9, 4), color: 0xa89f92,
      roughness: 0.84, metalness: 0.04, envMapIntensity: 0.4,
    });
    B.fence = new T.MeshStandardMaterial({
      map: cloneTex(TEX.meshFence, 2, 1), color: 0x707880,
      roughness: 0.6, metalness: 0.45, transparent: true, alphaTest: 0.32,
      side: T.DoubleSide, envMapIntensity: 0.6,
    });
    B.maroon = matStd(0x62352f, { roughness: 0.68, metalness: 0.22, envMapIntensity: 0.5 });
    /* true 45° hazard stripes — applied with metre-scaled UVs (never stretched) */
    const hazTex = canvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#c9a13a";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(26,27,29,0.92)";
      ctx.lineWidth = 26;
      for (let i = -h; i < w + h; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h, h);
        ctx.stroke();
      }
    });
    B.haz = new T.MeshStandardMaterial({ map: hazTex, roughness: 0.58, metalness: 0.12, envMapIntensity: 0.5 });
    B.signs = makeSignAtlas();
  }

  /* hazard plane with UVs scaled per metre so stripes never stretch */
  function hazPlane(g, w, h, x, y, z, rotY, rotX) {
    const m = plane(g, w, h, x, y, z, B.haz, { rotY: rotY, rotX: rotX });
    const uv = m.geometry.attributes.uv;
    const su = w / 0.9, sv = h / 0.9;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    uv.needsUpdate = true;
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  }

  /* ============================================================
     4 · FLOOR SLAB
     ============================================================ */
  function buildFloor(g) {
    /* structural slab: top at y = 0, cut edges visible */
    bx(g, 157.0, 0.7, 81.0, 0, -0.35, 0, MAT.slabSide, { cast: false, receive: true, name: "slab" });
    /* the painted hero surface */
    planeXZ(g, 156, 80, 0, 0.015, 0, B.floor, { receive: true, cast: false, name: "floor" });
    /* a soft dark reveal under the slab edge so it sits on the apron */
    bx(g, 158.0, 0.22, 82.0, 0, -0.78, 0, MAT.concreteDark, { cast: false, receive: false });
  }

  /* ============================================================
     5 · HALL SHELL — walls, structure, services, signage
     ============================================================ */
  function buildShell(g, cutG) {
    buildWalls(g, cutG);
    buildStructure(g);
    buildServices(g);
    buildWallSigns(g, cutG);
  }

  /* ---- full-height north + east walls, west cut wall, south parapet ---- */
  function buildWalls(g, cutG) {
    /* ---------------- north wall (z = -40), full 15.8 m ---------------- */
    const nz = HZ0 - WALL_T / 2;
    bx(g, 156.4, 8.5, WALL_T, 0, 4.25, nz, B.wallInner, {});
    bx(g, 156.4, 3.0, WALL_T + 0.06, 0, 10.0, nz, B.window, {});
    bx(g, 156.4, 4.3, WALL_T, 0, 13.65, nz, B.wallInner, {});
    plane(g, 156.4, 8.5, 0, 4.25, NORTH_FACE - 0.03, B.wallPanel, { rotY: PI });
    plane(g, 156.4, 4.3, 0, 13.65, NORTH_FACE - 0.03, B.wallPanel, { rotY: PI });
    bx(g, 156.9, 0.32, 1.02, 0, EAVE + 0.16, nz, B.steel, { cast: false });
    bxB(g, 156.4, 0.9, 0.28, 0, 0, HZ0 + 0.14, MAT.concreteDark, { cast: false });
    bxB(g, 156.4, 0.62, 0.22, 0, 0, NORTH_FACE - 0.11, MAT.concreteDark, { cast: false });
    /* window sill + head trims (interior) */
    bx(g, 156.4, 0.2, 0.22, 0, 8.38, HZ0 + 0.11, B.steel, { cast: false });
    bx(g, 156.4, 0.22, 0.26, 0, 11.62, HZ0 + 0.13, B.steel, { cast: false });
    /* interior girts */
    for (const y of [2.9, 5.6, 14.0]) bx(g, 156.4, 0.14, 0.18, 0, y, HZ0 + 0.08, B.steel, { cast: false });
    /* ribbon-window mullions every 3 m, divided by the structural grid */
    for (let x = -75; x <= 75; x += 3) {
      bx(g, 0.09, 3.1, 0.16, x, 10.0, HZ0 + 0.1, B.steel, { cast: false });
    }

    /* ---------------- east wall (x = 78), full height ---------------- */
    const ex = HX1 + WALL_T / 2;
    bx(g, WALL_T, 8.5, 80.4, ex, 4.25, 0, B.wallInner, {});
    bx(g, WALL_T + 0.06, 3.0, 80.4, ex, 10.0, 0, B.window, {});
    bx(g, WALL_T, 4.3, 80.4, ex, 13.65, 0, B.wallInner, {});
    plane(g, 80.4, 8.5, EAST_FACE + 0.03, 4.25, 0, B.wallPanel, { rotY: PI / 2 });
    plane(g, 80.4, 4.3, EAST_FACE + 0.03, 13.65, 0, B.wallPanel, { rotY: PI / 2 });
    bx(g, 1.02, 0.32, 80.6, ex, EAVE + 0.16, 0, B.steel, { cast: false });
    bxB(g, 0.28, 0.9, 80.4, HX1 - 0.14, 0, 0, MAT.concreteDark, { cast: false });
    bxB(g, 0.22, 0.62, 80.4, EAST_FACE + 0.11, 0, 0, MAT.concreteDark, { cast: false });
    bx(g, 0.22, 0.2, 80.4, HX1 - 0.11, 8.38, 0, B.steel, { cast: false });
    bx(g, 0.26, 0.22, 80.4, HX1 - 0.13, 11.62, 0, B.steel, { cast: false });
    for (const y of [2.9, 5.6, 14.0]) bx(g, 0.18, 0.14, 80.4, HX1 - 0.08, y, 0, B.steel, { cast: false });
    for (let z = -36; z <= 36; z += 3) {
      bx(g, 0.16, 3.1, 0.09, HX1 - 0.1, 10.0, z, B.steel, { cast: false });
    }

    /* ---------------- west wall (x = -78) CUT at 7.5 m ----------------
       The lower section walls live in their own merged group so the full
       shell can replace them cleanly without duplicating cladding. */
    const cg = cutG || g;
    const wz = HX0 + WALL_T / 2;
    bxB(cg, WALL_T, 7.5, 80.4, wz, 0, 0, MAT.slabSide, {});
    bxB(cg, 1.0, 0.62, 80.6, wz, 0, 0, MAT.concreteDark, { cast: false });
    plane(cg, 80.4, 6.8, WEST_FACE - 0.03, 4.0, 0, B.wallPanel, { rotY: -PI / 2 });
    plane(cg, 80.4, 7.5, HX0 + 0.02, 3.75, 0, B.wallInner, { rotY: PI / 2 });
    /* clean sectioned cap: concrete + steel edge flashing */
    bx(cg, 0.98, 0.32, 80.6, -78.25, 7.66, 0, MAT.concreteDark, { cast: false });
    bx(cg, 1.06, 0.09, 80.6, -78.25, 7.86, 0, MAT.galv, { cast: false });
    /* cut-edge reveal strip on the interior face */
    bx(cg, 0.06, 0.16, 80.4, HX0 - 0.03, 7.42, 0, B.steel, { cast: false });
    /* exterior girts, downpipes and louvres so the facade reads from outside */
    for (const y of [1.75, 3.35, 4.95, 6.55]) {
      bx(cg, 0.09, 0.14, 80.2, WEST_FACE - 0.1, y, 0, B.steel, { cast: false });
    }
    for (const z of [-36, -12, 12, 36]) {
      bx(cg, 0.15, 7.2, 0.15, WEST_FACE - 0.12, 3.6, z, MAT.galv, { cast: false });
      bx(cg, 0.34, 0.16, 0.34, WEST_FACE - 0.16, 0.08, z, MAT.galv, { cast: false });
    }
    for (const z of [-30, 5, 30]) {
      bx(cg, 0.14, 1.1, 1.7, WEST_FACE - 0.12, 6.2, z, MAT.machineDark, { cast: false });
      for (let k = 0; k < 4; k++) {
        bx(cg, 0.18, 0.06, 1.5, WEST_FACE - 0.14, 5.85 + k * 0.22, z, MAT.galv, { cast: false });
      }
    }
    /* big building id on the west facade, clear of the canopies */
    signQuad(cg, 0, 5.4, 2.7, WEST_FACE - 0.07, 5.95, -33.5, -PI / 2);

    /* ---------------- south slab edge: low parapet + flashing ---------------- */
    bxB(cg, 157.0, 1.06, 0.36, 0, 0, HZ1 + 0.24, MAT.slabSide, {});
    bx(cg, 157.2, 0.08, 0.48, 0, 1.10, HZ1 + 0.24, MAT.galv, { cast: false });
    bx(cg, 157.0, 0.16, 0.08, 0, 0.98, HZ1 + 0.04, B.steel, { cast: false });
    /* hazard strip on the outside face of the parapet */
    for (let x = -72; x <= 72; x += 24) hazPlane(cg, 3.4, 0.34, x, 0.62, HZ1 + 0.42, 0);
  }

  /* ---- steel columns, transverse trusses, purlins, skylight frames ---- */
  function buildStructure(g) {
    /* H-section column */
    const web = new T.BoxGeometry(0.10, TY, 0.26); web.translate(0, TY / 2, 0);
    const f1 = new T.BoxGeometry(0.30, TY, 0.045); f1.translate(0, TY / 2, 0.145);
    const f2 = new T.BoxGeometry(0.30, TY, 0.045); f2.translate(0, TY / 2, -0.145);
    const colGeo = mergeGeoms([web, f1, f2]);
    web.dispose(); f1.dispose(); f2.dispose();

    const items = [];
    for (let x = -72; x <= 72; x += GRID) {
      items.push({ x: x, y: 0, z: HZ0 + 0.15 });
      items.push({ x: x, y: 0, z: HZ1 - 0.15 });
    }
    for (let z = -36; z <= 36; z += GRID) items.push({ x: HX1 - 0.15, y: 0, z: z, ry: PI / 2 });
    addInstanced(g, colGeo, B.steel, items, { cast: true, receive: true });

    /* base plates + top gussets */
    for (const it of items) {
      bx(g, 0.74, 0.07, 0.74, it.x, 0.035, it.z, B.steel, { cast: false });
      bx(g, 0.5, 0.42, 0.5, it.x, TY - 0.21, it.z, B.steel, { cast: false });
    }

    /* ---- Z01 high-bay bay (x <= -50): open to the sky above 13.5 m.
       The AS/RS racks reach ~19.8 m with crane masts to ~22.3 m, so the
       three western truss lines are omitted; their wall columns are carried
       up to the 15.8 m eave as plain posts instead. ---- */
    for (const x of [-72, -60, -48]) {
      for (const z of [HZ0 + 0.15, HZ1 - 0.15]) {
        bx(g, 0.3, EAVE - TY, 0.3, x, TY + (EAVE - TY) / 2, z, B.steel);
        bx(g, 0.54, 0.12, 0.54, x, EAVE + 0.06, z, B.steel, { cast: false });
      }
    }

    /* ---- transverse roof trusses, one per 12 m column line (Z01 bay open) ---- */
    const tz0 = HZ0 + 0.15, tz1 = HZ1 - 0.15;
    const n = 8, dz = (tz1 - tz0) / n, H = 1.5;
    for (let xi = -72; xi <= 72; xi += GRID) {
      if (xi <= -48) continue; /* open high-bay bay over Z01 */
      /* bottom + top chords */
      bx(g, 0.22, 0.2, tz1 - tz0, xi, TY, (tz0 + tz1) / 2, B.steel);
      bx(g, 0.22, 0.2, tz1 - tz0, xi, TY + H, (tz0 + tz1) / 2, B.steel);
      for (let i = 0; i <= n; i++) {
        const zz = tz0 + i * dz;
        bx(g, 0.14, H, 0.14, xi, TY + H / 2, zz, B.steel);
      }
      const len = Math.hypot(dz, H), ang = Math.atan2(H, dz);
      for (let i = 0; i < n; i++) {
        const zz = tz0 + (i + 0.5) * dz;
        bx(g, 0.11, 0.11, len, xi, TY + H / 2, zz, B.steel, { rotX: i % 2 === 0 ? -ang : ang });
      }
    }
    /* longitudinal top ties: wall lines stay, centre tie resumes east of Z01 */
    for (const zz of [tz0, tz1]) bx(g, 156.4, 0.2, 0.2, 0, TY + H + 0.22, zz, B.steel);
    bx(g, 124, 0.2, 0.2, 16, TY + H + 0.22, 0, B.steel);
    /* eave angle members along both long walls */
    bx(g, 156.4, 0.16, 0.16, 0, TY - 0.5, HZ0 + 0.3, B.steel, { cast: false });
    bx(g, 156.4, 0.16, 0.16, 0, TY - 0.5, HZ1 - 0.3, B.steel, { cast: false });

    /* ---- purlins + skylight ribbon frame over the Z02 casting/stamping bay ---- */
    for (let zz = -36; zz <= 36; zz += GRID) {
      bx(g, 24, 0.14, 0.18, -24, TY + H + 0.17, zz, B.steel, { cast: false });
    }
    for (const sx of [-30]) {
      bx(g, 0.16, 0.2, 64, sx - 1.3, TY + H + 0.34, 0, B.steel, { cast: false });
      bx(g, 0.16, 0.2, 64, sx + 1.3, TY + H + 0.34, 0, B.steel, { cast: false });
      for (let zz = -28; zz <= 28; zz += 8) {
        bx(g, 2.76, 0.1, 0.14, sx, TY + H + 0.34, zz, B.steel, { cast: false });
      }
    }
  }

  /* ---- hanging services: sprinkler mains, cable trays, LED high-bays ---- */
  const HIGHBAY = [
    [22, 12], [36, 12], [50, 12], [58, 12],
    [22, 28], [36, 28], [50, 28], [58, 28],
    [-4, -12], [4, -24], [-30, 14], [-40, 26], [-34, -20], [66, 12],
  ];

  function buildServices(g) {
    /* Roof-hung services stop east of the Z01 high-bay bay (racks reach 19.8 m);
       nothing below ~23.5 m is allowed over x < -50. */
    /* sprinkler mains along the truss bottom chords */
    tubeX(g, 0.16, 120, 14, TY - 0.46, -20, MAT.orangeDeep, { cast: false });
    tubeX(g, 0.16, 120, 14, TY - 0.46, 20, MAT.orangeDeep, { cast: false });
    tubeX(g, 0.1, 120, 14, TY - 0.72, -20, MAT.galv, { cast: false });
    for (let x = -40; x <= 60; x += 20) {
      tubeZ(g, 0.07, 76, x, TY - 0.38, 0, MAT.orangeDeep, { cast: false });
      lineBetween(g, [x, TY - 0.30, -20], [x, TY, -20], 0.022, B.steel);
      lineBetween(g, [x, TY - 0.30, 20], [x, TY, 20], 0.022, B.steel);
    }
    for (let x = -42; x <= 66; x += 12) {
      lineBetween(g, [x, TY - 0.30, -20], [x, TY, -20], 0.02, B.steel);
      lineBetween(g, [x, TY - 0.30, 20], [x, TY, 20], 0.02, B.steel);
    }

    /* cable trays + conduits above the AGV spine (well above 6 m) */
    for (const zz of [-2.4, 2.4]) {
      bx(g, 120, 0.05, 0.62, 14, 11.92, zz, MAT.galv, { cast: false });
      bx(g, 120, 0.17, 0.05, 14, 11.99, zz - 0.31, MAT.galv, { cast: false });
      bx(g, 120, 0.17, 0.05, 14, 11.99, zz + 0.31, MAT.galv, { cast: false });
      for (let x = -42; x <= 66; x += 12) {
        lineBetween(g, [x, 12.0, zz], [x, TY, zz], 0.02, B.steel);
      }
    }
    tubeX(g, 0.055, 120, 14, 12.28, -1.1, MAT.galv, { cast: false });
    tubeX(g, 0.055, 120, 14, 12.38, 1.1, MAT.galv, { cast: false });

    /* 14 linear LED high-bays over Z02 / Z03 / Z04 / Z06 / Z07 */
    let li = 0;
    for (const p of HIGHBAY) {
      const [x, z] = p;
      bx(g, 2.6, 0.14, 0.34, x, 11.62, z, B.steel, { cast: false });
      bx(g, 2.3, 0.05, 0.24, x, 11.52, z, MAT.ledWarm, { cast: false });
      lineBetween(g, [x - 0.95, 11.69, z], [x - 0.95, TY, z], 0.018, B.steel);
      lineBetween(g, [x + 0.95, 11.69, z], [x + 0.95, TY, z], 0.018, B.steel);
      /* soft pooled glow on 3 of them only (sprite draw-call budget) */
      if (li === 0 || li === 5 || li === 11) {
        const sp = glowSprite(g, 0xffd9a2, 9, 0.0, TEX.glowTight);
        sp.position.set(x, 11.3, z);
        PULSES.push({ s: sp, base: 0.34, amp: 0.06, ph: li * 1.7, f: 0.9 });
      }
      li++;
    }

    /* wall-mounted cabinets / hose reels on the north wall */
    for (const x of [-58, -26, 12, 52]) {
      bx(g, 1.6, 2.0, 0.34, x, 1.7, HZ0 + 0.19, MAT.machineGrey, { cast: false });
      bx(g, 0.4, 0.08, 0.05, x - 0.5, 1.5, HZ0 + 0.37, MAT.ledGreen, { cast: false });
    }
    for (const x of [-44, 30, 66]) {
      bx(g, 0.5, 0.8, 0.32, x, 1.5, HZ0 + 0.18, MAT.orangeDeep, { cast: false });
    }
  }

  /* ---- signage on the inner faces ---- */
  function buildWallSigns(g, cutG) {
    const nz = HZ0 + 0.26; /* mounted clear of the interior girts */
    const cg = cutG || g;
    /* hero board above the window band */
    signQuad(g, 0, 8.4, 4.2, -2, 13.55, nz, 0);
    /* GIGA FACTORY / 2.0 banner balancing it on the right */
    signQuad(g, 15, 8.4, 4.2, 44, 13.55, nz, 0);
    /* 2.0 product board — explicit MODEL 3 identity inside the cutaway hall */
    signQuad(g, 23, 6.2, 2.6, 65, 13.55, nz, 0);
    /* safety + zone boards between girts */
    signQuad(g, 1, 5.0, 2.5, -50, 6.6, nz, 0);
    signQuad(g, 1, 4.4, 2.2, -66, 6.6, nz, 0);
    signQuad(g, 3, 4.2, 2.1, -38, 6.5, nz, 0);
    signQuad(g, 4, 4.2, 2.1, -24, 6.5, nz, 0);
    signQuad(g, 5, 4.2, 2.1, -4, 6.5, nz, 0);
    signQuad(g, 6, 4.2, 2.1, 26, 6.6, nz, 0);
    signQuad(g, 7, 4.2, 2.1, 70, 6.6, nz, 0);
    signQuad(g, 8, 3.2, 1.6, -32, 5.6, nz, 0);
    /* Z05 battery/drive board: directly north of the new central zone */
    signQuad(g, 25, 4.4, 2.2, 8, 6.6, nz, 0);
    signQuad(g, 2, 2.8, 1.4, 75.0, 3.1, HZ0 + 0.06, 0);
    /* east wall interior boards */
    signQuad(g, 10, 5.2, 2.6, HX1 - 0.08, 6.6, 20, -PI / 2);
    signQuad(g, 2, 2.8, 1.4, HX1 - 0.06, 3.2, 4, -PI / 2);
    /* west wall exterior: inbound boards above each canopy + big one */
    for (const d of AX.inboundDocks) {
      signQuad(cg, 9, 3.0, 1.5, WEST_FACE - 0.06, 6.65, d.z, -PI / 2);
    }
    signQuad(cg, 9, 6.2, 3.1, WEST_FACE - 0.06, 5.15, -10, -PI / 2);
    /* east wall exterior outbound board */
    signQuad(g, 10, 6.0, 3.0, EAST_FACE + 0.06, 7.2, 20, PI / 2);
  }

  /* ============================================================
     6 · Z08 SUPPORT ROOMS (hidden support) — control room / LV room / maintenance
     ============================================================ */
  const RX0 = 18.4, RX1 = 61.2;      /* block extents in x */
  const RZ0 = -39.55, RZ1 = -24.9;   /* block extents in z */
  const RY = 4.2;                    /* eave height of the block */
  const RF = 0.14;                   /* raised interior floor */
  const SILL = 1.1;                  /* control room glass sill */
  const GTOP = 3.5;                  /* control room glass head */

  function buildRooms(g) {
    const cx = (RX0 + RX1) / 2, cz = (RZ0 + RZ1) / 2;
    const W = RX1 - RX0, D = RZ1 - RZ0;

    /* ---- raised floor slab (whole block) ---- */
    bxB(g, W, RF, D, cx, 0, cz, MAT.concreteDark, { receive: true });
    bx(g, W + 0.14, 0.05, D + 0.14, cx, RF - 0.02, cz, MAT.concreteDark, { cast: false });

    /* ---- outer shell: back / side walls + partitions ---- */
    bx(g, W, RY, 0.14, cx, RY / 2, RZ0 + 0.07, MAT.wallInner, {});
    bx(g, 0.14, RY, D, RX0 + 0.07, RY / 2, cz, MAT.wallInner, {});
    bx(g, 0.14, RY, D, RX1 - 0.07, RY / 2, cz, MAT.wallInner, {});
    bx(g, 0.12, RY, D, 39.0, RY / 2, cz, MAT.wallInner, {});
    bx(g, 0.12, RY, D, 52.2, RY / 2, cz, MAT.wallInner, {});

    /* ---- control room front: sill + header + glazing ---- */
    const CF = RZ1 + 0.07; /* front wall centre */
    bx(g, 2.2, RY, 0.16, 19.5, RY / 2, CF, MAT.wallInner, {});       /* west pier 18.4..20.6 */
    bx(g, 2.4, RY, 0.16, 37.8, RY / 2, CF, MAT.wallInner, {});       /* east pier 36.6..39.0 */
    bx(g, 15.9, SILL, 0.16, 28.6, SILL / 2, CF, MAT.wallInner, {});
    bx(g, 15.9, RY - GTOP, 0.16, 28.6, (RY + GTOP) / 2, CF, MAT.wallInner, {});
    /* glazing */
    plane(g, 15.85, GTOP - SILL, 28.6, (GTOP + SILL) / 2, CF + 0.09, MAT.glassClear, { rotY: 0 });
    /* white mullions + rails */
    for (let i = 0; i <= 6; i++) {
      bx(g, 0.09, GTOP - SILL, 0.14, 20.63 + i * 2.658, (GTOP + SILL) / 2, CF + 0.11, MAT.machineWhite, { cast: false });
    }
    bx(g, 15.9, 0.1, 0.16, 28.6, GTOP, CF + 0.11, MAT.machineWhite, { cast: false });
    bx(g, 15.9, 0.1, 0.16, 28.6, SILL, CF + 0.11, MAT.machineWhite, { cast: false });
    /* sliding glass door (slightly open) at the east end */
    bx(g, 0.09, 2.3, 0.15, 35.85, 1.15, CF + 0.2, MAT.machineWhite, { cast: false });
    bx(g, 1.15, 2.25, 0.05, 35.25, 1.15, CF + 0.16, MAT.glassDark, { cast: false });
    bx(g, 0.05, 0.5, 0.05, 34.75, 1.1, CF + 0.24, MAT.galv, { cast: false });
    /* low step + hazard nose at the door */
    bx(g, 1.6, 0.05, 0.5, 35.3, RF + 0.02, CF + 0.35, MAT.yellow, { cast: false });

    /* ---- electrical room front: window band + door ---- */
    bx(g, 1.2, RY, 0.16, 39.6, RY / 2, CF, MAT.wallInner, {});
    bx(g, 1.8, RY, 0.16, 41.1, RY / 2, CF, MAT.wallInner, {});
    bx(g, 0.9, RY, 0.16, 51.75, RY / 2, CF, MAT.wallInner, {});
    bx(g, 8.0, 1.7, 0.16, 46.0, 0.85, CF, MAT.wallInner, {});
    bx(g, 8.0, RY - 3.1, 0.16, 46.0, (RY + 3.1) / 2, CF, MAT.wallInner, {});
    plane(g, 7.9, 1.4, 46.0, 2.4, CF + 0.09, MAT.glassClear, { rotY: 0 });
    for (let i = 0; i <= 4; i++) {
      bx(g, 0.07, 1.4, 0.13, 42.05 + i * 1.975, 2.4, CF + 0.1, MAT.machineGrey, { cast: false });
    }
    /* steel door */
    bx(g, 1.22, 2.22, 0.1, 42.3, 1.11, CF + 0.03, MAT.galv, { cast: false });
    bx(g, 0.06, 0.24, 0.13, 41.85, 1.1, CF + 0.08, MAT.galv, { cast: false });
    bx(g, 0.5, 0.34, 0.03, 42.3, 2.36, CF + 0.1, MAT.ledGreen, { cast: false });

    /* ---- maintenance crib: open front with two posts ---- */
    bx(g, 0.22, RY, 0.22, 52.45, RY / 2, CF, B.steel, { cast: false });
    bx(g, 0.22, RY, 0.22, 60.95, RY / 2, CF, B.steel, { cast: false });
    bx(g, 8.3, 0.24, 0.2, 56.7, RY - 0.12, CF, MAT.machineGrey, { cast: false });

    /* ---- roof slab + parapet + rooftop plant ---- */
    bx(g, W + 0.5, 0.26, D + 0.45, cx, RY + 0.13, cz, B.roof, { cast: true, receive: true });
    bx(g, W + 0.5, 0.26, 0.14, cx, RY + 0.39, RZ1 + 0.14, MAT.machineGrey, { cast: false });
    bx(g, W + 0.5, 0.26, 0.14, cx, RY + 0.39, RZ0 - 0.12, MAT.machineGrey, { cast: false });
    bx(g, 0.14, 0.26, D + 0.45, RX0 - 0.18, RY + 0.39, cz, MAT.machineGrey, { cast: false });
    bx(g, 0.14, 0.26, D + 0.45, RX1 + 0.18, RY + 0.39, cz, MAT.machineGrey, { cast: false });
    /* dark fascia band + white soffit light strip along the front edge */
    bx(g, W + 0.7, 0.44, 0.18, cx, RY - 0.24, RZ1 + 0.22, MAT.machineDark, { cast: false });
    bx(g, W - 0.6, 0.06, 0.1, cx, RY - 0.06, RZ1 + 0.3, MAT.ledWhite, { cast: false });
    /* amber accent line under the fascia */
    bx(g, W + 0.1, 0.05, 0.05, cx, RY - 0.48, RZ1 + 0.31, MAT.ledAmber, { cast: false });
    /* rooftop HVAC units */
    for (const p of [[26.5, -33.0], [46.5, -30.8]]) {
      const hx = p[0], hz = p[1];
      bx(g, 3.2, 1.05, 2.0, hx, RY + 0.78, hz, MAT.machineGrey, {});
      bx(g, 3.3, 0.08, 2.1, hx, RY + 1.34, hz, MAT.machineDark, { cast: false });
      cylB(g, 0.62, 0.62, 0.1, 16, hx - 0.7, RY + 1.38, hz, MAT.machineDark, { cast: false });
      cylB(g, 0.62, 0.62, 0.1, 16, hx + 0.7, RY + 1.38, hz, MAT.machineDark, { cast: false });
      bx(g, 0.8, 0.5, 0.7, hx + 1.1, RY + 0.55, hz, MAT.galv, { cast: false });
    }
    bx(g, 2.4, 0.55, 0.7, 35.5, RY + 0.5, -36.5, MAT.galv, { cast: false });
    cylB(g, 0.28, 0.28, 1.6, 10, 55.0, RY + 0.45, -37.2, MAT.galv, { cast: false });

    /* room-block front articulation: plinth, lamps, downpipes */
    bx(g, W + 0.2, 0.38, 0.22, cx, 0.19, RZ1 + 0.16, MAT.machineDark, { cast: false });
    for (const x of [21.5, 27.5, 33.5, 50.0, 55.0, 59.5]) {
      bx(g, 0.44, 0.16, 0.16, x, RY - 0.62, RZ1 + 0.3, MAT.ledWarm, { cast: false });
    }
    for (const x of [19.0, 39.35, 52.55, 60.6]) {
      bx(g, 0.16, RY, 0.16, x, RY / 2, RZ1 + 0.14, MAT.galv, { cast: false });
    }

    /* contact shadow / AO at the front edge of the block */
    contactShadow(g, 45, 5.6, cx, RZ1 + 2.6, 0.34);

    /* ---------------- CONTROL ROOM interior ---------------- */
    const ccx = 28.7, czz = -32.0;
    planeXZ(g, 20.3, 14.3, ccx, RF + 0.012, czz, MAT.apron, { receive: true });
    /* video wall on the back wall */
    bx(g, 7.0, 2.55, 0.1, ccx, 2.62, RZ0 + 0.22, MAT.machineDark, { cast: false });
    for (let c = 0; c < 3; c++) {
      for (let r = 0; r < 2; r++) {
        const sm = (c + r) % 2 ? MAT.screenAmber : MAT.screen;
        plane(g, 1.98, 1.06, ccx - 2.2 + c * 2.2, 3.18 - r * 1.16, RZ0 + 0.29, sm, {});
      }
    }
    /* consoles facing the video wall */
    for (let i = 0; i < 3; i++) {
      const x = 24.4 + i * 4.3;
      bx(g, 2.9, 0.72, 0.86, x, RF + 0.4, -31.2, MAT.machineGrey, {});
      bx(g, 3.05, 0.09, 0.96, x, RF + 0.82, -31.25, MAT.machineWhite, { cast: false });
      bx(g, 0.5, 0.035, 0.17, x, RF + 0.88, -30.95, MAT.machineDark, { cast: false });
      for (let k = 0; k < 2; k++) {
        const sm = k === 0 ? MAT.screen : MAT.screenAmber;
        plane(g, 0.82, 0.5, x - 0.55 + k * 1.12, RF + 1.13, -31.55, sm, { rotX: -0.22 });
      }
    }
    /* operator chairs */
    for (let i = 0; i < 3; i++) {
      const x = 24.4 + i * 4.3;
      bx(g, 0.48, 0.07, 0.46, x, RF + 0.47, -30.2, MAT.machineDark, { cast: false });
      bx(g, 0.46, 0.52, 0.07, x, RF + 0.78, -29.98, MAT.machineDark, { cast: false, rotX: 0.12 });
      cylB(g, 0.05, 0.05, 0.34, 8, x, RF + 0.11, -30.2, B.steel, { cast: false });
      bx(g, 0.52, 0.04, 0.52, x, RF + 0.09, -30.2, MAT.machineDark, { cast: false });
    }
    /* server rack + wall monitor */
    bx(g, 0.82, 2.0, 0.8, 37.2, RF + 1.0, -37.6, MAT.machineDark, {});
    for (let i = 0; i < 5; i++) bx(g, 0.06, 0.05, 0.02, 37.2, RF + 0.5 + i * 0.3, -37.19, i % 2 ? MAT.ledGreen : MAT.ledAmber, { cast: false });
    plane(g, 1.5, 0.85, 37.6, 2.5, -31.9, MAT.screen, { rotY: -PI / 2 });
    /* ceiling light strips */
    for (const zz of [-30.2, -35.0]) bx(g, 14.0, 0.05, 0.16, ccx, RY - 0.07, zz, MAT.ledWhite, { cast: false });
    /* sign above the glass door */
    signQuad(g, 13, 1.7, 0.85, 29.6, 3.82, RZ1 + 0.17, 0);

    /* ---------------- LV ROOM interior ---------------- */
    planeXZ(g, 12.6, 14.3, 45.6, RF + 0.012, czz, MAT.apron, { receive: true });
    for (let i = 0; i < 8; i++) {
      const x = 40.2 + i * 1.2;
      bx(g, 1.04, 2.2, 0.66, x, RF + 1.15, -38.55, MAT.machineGrey, {});
      bx(g, 0.86, 0.02, 0.03, x, RF + 1.35, -38.2, MAT.machineDark, { cast: false });
      bx(g, 0.86, 0.02, 0.03, x, RF + 0.85, -38.2, MAT.machineDark, { cast: false });
      bx(g, 0.07, 0.07, 0.02, x + 0.38, RF + 2.0, -38.2, MAT.ledGreen, { cast: false });
    }
    bx(g, 11.0, 0.06, 0.45, 45.6, 3.55, -38.6, MAT.galv, { cast: false });
    hazPlane(g, 1.3, 0.6, 42.3, RF + 0.03, CF - 0.35, 0, -PI / 2);
    bx(g, 8.0, 0.05, 0.16, 45.6, RY - 0.07, -33.0, MAT.ledWhite, { cast: false });
    bx(g, 8.0, 0.05, 0.16, 45.6, RY - 0.07, -37.3, MAT.ledWhite, { cast: false });
    /* transformer / LV warning boards */
    signQuad(g, 11, 2.2, 1.1, 46.0, 3.62, RZ1 + 0.17, 0);
    signQuad(g, 11, 1.6, 0.8, 39.1, 2.6, -33.0, PI / 2);

    /* ---------------- MAINTENANCE CRIB interior ---------------- */
    planeXZ(g, 8.7, 14.3, 56.7, RF + 0.012, czz, MAT.apron, { receive: true });
    /* workbench + pegboard */
    bx(g, 4.2, 0.92, 0.92, 56.2, RF + 0.48, -38.8, MAT.machineGrey, {});
    bx(g, 4.4, 0.07, 1.0, 56.2, RF + 0.96, -38.78, MAT.machineWhite, { cast: false });
    bx(g, 3.8, 1.2, 0.05, 56.2, 2.3, RZ0 + 0.2, MAT.machineDark, { cast: false });
    for (let i = 0; i < 9; i++) {
      bx(g, 0.07, rr(0.18, 0.34), 0.04, 54.5 + i * 0.42, 2.3, RZ0 + 0.25, MAT.galv, { cast: false });
    }
    bx(g, 0.5, 0.08, 0.3, 55.0, RF + 1.04, -38.7, MAT.machineDark, { cast: false });
    bx(g, 0.24, 0.18, 0.3, 57.4, RF + 1.05, -38.7, MAT.yellow, { cast: false });
    /* tool cabinets + drawers */
    for (const p of [[53.2, -38.75], [58.4, -38.75]]) {
      bx(g, 1.0, 1.42, 0.62, p[0], RF + 0.71, p[1], MAT.machineGrey, {});
      for (let d = 0; d < 3; d++) bx(g, 0.92, 0.26, 0.03, p[0], RF + 0.36 + d * 0.4, p[1] + 0.33, MAT.orange, { cast: false });
    }
    /* shelving rack with cardboard boxes */
    for (const dz of [-0.3, 0.3]) {
      for (const dx of [-1.1, 1.1]) bx(g, 0.06, 2.2, 0.06, 58.6 + dx, RF + 1.1, -35.6 + dz, MAT.galv, { cast: false });
    }
    for (let s = 0; s < 3; s++) {
      bx(g, 2.3, 0.06, 0.66, 58.6, RF + 0.6 + s * 0.72, -35.6, MAT.galv, { cast: false });
      bx(g, 0.7, 0.36, 0.42, 57.8, RF + 0.82 + s * 0.72, -35.6, MAT.cardboard, {});
      bx(g, 0.5, 0.28, 0.38, 58.9, RF + 0.78 + s * 0.72, -35.6, MAT.cardboard, {});
    }
    /* pallet + parts */
    bx(g, 1.2, 0.14, 0.8, 54.2, RF + 0.07, -35.2, MAT.cardboard, {});
    bx(g, 0.9, 0.5, 0.7, 54.2, RF + 0.4, -35.2, MAT.cardboard, {});
    bx(g, 1.5, 0.05, 0.16, 56.7, RY - 0.07, -33.0, MAT.ledWhite, { cast: false });
    signQuad(g, 12, 2.2, 1.1, 56.7, 3.7, RZ1 + 0.17, 0);

    /* perimeter blocking bollards in front of the crib */
    for (const x of [53.0, 55.6, 58.2]) {
      cylB(g, 0.1, 0.1, 0.9, 10, x, 0, RZ1 + 0.9, MAT.yellow, { cast: false });
    }
  }

  /* ============================================================
     7 · EXTERIOR — apron, docks, driveways, fence, site context
     ============================================================ */
  const FY = -0.15;   /* apron / yard level */

  function buildExterior(g) {
    buildApron(g);
    buildWestDocks(g);
    buildEastDocks(g);
    buildSiteContext(g);
    buildFenceAndGates(g);
    buildSiteFurniture(g);
  }

  /* ---- apron slab + asphalt driveways + painted truck lanes ---- */
  function buildApron(g) {
    bx(g, 230, 0.25, 130, 0, FY - 0.125, 0, B.apron, { cast: false, receive: true, name: "apron" });
    /* inbound (west) + outbound (east) driveways */
    const iwd = AX.inboundDriveway, owd = AX.outboundDriveway;
    planeXZ(g, iwd.x1 - iwd.x0, iwd.z1 - iwd.z0, (iwd.x0 + iwd.x1) / 2, FY + 0.022, (iwd.z0 + iwd.z1) / 2, MAT.asphalt, { receive: true });
    planeXZ(g, owd.x1 - owd.x0, owd.z1 - owd.z0, (owd.x0 + owd.x1) / 2, FY + 0.022, (owd.z0 + owd.z1) / 2, MAT.asphalt, { receive: true });
    /* service road along the south fence line */
    planeXZ(g, 218, 4.2, 0, FY + 0.02, 54, MAT.asphalt, { receive: true });
    /* painted truck lanes on the west driveway */
    for (const z of [-18, -9, 9, 18]) {
      for (let i = 0; i < 6; i++) {
        planeXZ(g, 0.14, 2.4, -101 + i * 4.2, FY + 0.032, z, MAT.machineWhite, { receive: false });
      }
    }
    planeXZ(g, 0.16, 53, -91, FY + 0.032, 0, MAT.yellow, { receive: false });
    /* painted lanes on the east driveway */
    for (const z of [8, 20, 32]) planeXZ(g, 24, 0.16, 91, FY + 0.032, z, MAT.machineWhite, { receive: false });
    /* south road dashes */
    for (let x = -100; x <= 100; x += 8) planeXZ(g, 3.2, 0.14, x, FY + 0.032, 54, MAT.yellow, { receive: false });
    /* apron edge kerb along the south of the hall */
    bx(g, 160, 0.18, 0.3, 0, FY + 0.09, HZ1 + 1.2, MAT.concreteDark, { cast: false, receive: false });
    /* painted no-park hatch bands beside the docks */
    for (const d of AX.inboundDocks) {
      for (let i = 0; i < 4; i++) planeXZ(g, 0.18, 2.0, -82.6 + i * 1.1, FY + 0.033, d.z, MAT.machineWhite, { receive: false });
    }
  }

  /* ---- three west inbound docks: roller doors, seals, canopies, ramps ---- */
  function buildWestDocks(g) {
    for (let i = 0; i < AX.inboundDocks.length; i++) {
      const z = AX.inboundDocks[i].z;
      /* concrete dock platform */
      bxB(g, 3.1, 0.6, 8.8, WEST_FACE - 1.55, FY, z, B.apron, {});
      /* hazard stripe on the outer face */
      hazPlane(g, 8.6, 0.5, WEST_FACE - 3.12, 0.11, z, -PI / 2);
      /* steel leveler plate in the door mouth */
      bx(g, 1.8, 0.06, 2.9, WEST_FACE - 1.0, 0.48, z, MAT.galv, { cast: false });
      /* roller door: dark recess + ribbed steel slats */
      bx(g, 0.1, DOOR_H, DOOR_W - 0.1, WEST_FACE - 0.03, 0.45 + DOOR_H / 2, z, MAT.machineDark, { cast: false });
      for (let k = 0; k < 9; k++) {
        bx(g, 0.13, 0.42, DOOR_W - 0.16, WEST_FACE - 0.09, 0.66 + k * 0.47, z, MAT.galv, { cast: false });
      }
      /* door frame */
      bx(g, 0.24, DOOR_H + 0.8, 0.2, WEST_FACE - 0.14, 0.45 + (DOOR_H + 0.8) / 2, z - DOOR_W / 2 - 0.17, B.steel, {});
      bx(g, 0.24, DOOR_H + 0.8, 0.2, WEST_FACE - 0.14, 0.45 + (DOOR_H + 0.8) / 2, z + DOOR_W / 2 + 0.17, B.steel, {});
      bx(g, 0.24, 0.3, DOOR_W + 0.74, WEST_FACE - 0.14, 0.45 + DOOR_H + 0.33, z, B.steel, {});
      /* rubber dock seals */
      bx(g, 0.36, DOOR_H + 0.2, 0.32, WEST_FACE - 0.36, 0.45 + DOOR_H / 2 + 0.05, z - DOOR_W / 2 - 0.36, MAT.rubber, { cast: false });
      bx(g, 0.36, DOOR_H + 0.2, 0.32, WEST_FACE - 0.36, 0.45 + DOOR_H / 2 + 0.05, z + DOOR_W / 2 + 0.36, MAT.rubber, { cast: false });
      bx(g, 0.36, 0.32, DOOR_W + 1.04, WEST_FACE - 0.36, 0.45 + DOOR_H + 0.48, z, MAT.rubber, { cast: false });
      /* rubber bumpers */
      bx(g, 0.38, 0.64, 0.44, WEST_FACE - 0.52, 0.94, z - 2.05, MAT.rubber, { cast: false });
      bx(g, 0.38, 0.64, 0.44, WEST_FACE - 0.52, 0.94, z + 2.05, MAT.rubber, { cast: false });
      /* cantilever canopy + tie rods */
      bx(g, 6.4, 0.15, 6.4, WEST_FACE - 2.95, 5.5, z, MAT.galv, { rotZ: 0.05 });
      bx(g, 0.16, 0.42, 6.4, WEST_FACE - 6.14, 5.3, z, B.steel, { rotZ: 0.05 });
      lineBetween(g, [WEST_FACE - 5.85, 5.28, z - 2.55], [WEST_FACE - 0.1, 7.0, z - 2.55], 0.035, MAT.galv);
      lineBetween(g, [WEST_FACE - 5.85, 5.28, z + 2.55], [WEST_FACE - 0.1, 7.0, z + 2.55], 0.035, MAT.galv);
      /* canopy downlight */
      bx(g, 1.7, 0.12, 0.36, WEST_FACE - 1.4, 5.28, z, MAT.ledWarm, { cast: false });
      /* wheel stops on the driveway */
      bxB(g, 1.9, 0.17, 0.32, WEST_FACE - 4.7, FY, z - 2.5, MAT.yellow, { cast: false });
      bxB(g, 1.9, 0.17, 0.32, WEST_FACE - 4.7, FY, z + 2.5, MAT.yellow, { cast: false });
      /* bollards flanking the ramp */
      cylB(g, 0.13, 0.15, 1.05, 10, WEST_FACE - 3.35, FY, z - 4.6, MAT.yellow, { cast: false });
      cylB(g, 0.13, 0.15, 1.05, 10, WEST_FACE - 3.35, FY, z + 4.6, MAT.yellow, { cast: false });
    }
    /* west wall man doors between the dock doors */
    for (const z of [-31.5, 31.5]) {
      bx(g, 0.12, 2.25, 1.15, WEST_FACE - 0.05, 1.28, z, MAT.galv, { cast: false });
      bx(g, 0.16, 2.45, 1.35, WEST_FACE - 0.02, 1.36, z, B.steel, { cast: false });
      bx(g, 0.1, 0.14, 0.5, WEST_FACE - 0.2, 2.5, z, MAT.ledWarm, { cast: false });
      bxB(g, 1.3, 0.14, 1.5, WEST_FACE - 0.4, 0.0, z, MAT.concreteDark, { cast: false });
    }
  }

  /* ---- east outbound dispatch doors + canopies ---- */
  function buildEastDocks(g) {
    for (const d of AX.outboundDocks) {
      const z = d.z;
      /* interior roller door */
      bx(g, 0.12, 5.4, 5.0, HX1 - 0.06, 2.7, z, MAT.machineDark, { cast: false });
      for (let k = 0; k < 10; k++) {
        bx(g, 0.14, 0.48, 4.9, HX1 - 0.12, 0.75 + k * 0.5, z, MAT.galv, { cast: false });
      }
      bx(g, 0.26, 5.7, 0.22, HX1 - 0.15, 2.85, z - 2.6, B.steel, {});
      bx(g, 0.26, 5.7, 0.22, HX1 - 0.15, 2.85, z + 2.6, B.steel, {});
      bx(g, 0.26, 0.34, 5.44, HX1 - 0.15, 5.62, z, B.steel, {});
      bx(g, 0.3, 0.62, 0.42, HX1 - 0.26, 0.95, z - 1.9, MAT.rubber, { cast: false });
      bx(g, 0.3, 0.62, 0.42, HX1 - 0.26, 0.95, z + 1.9, MAT.rubber, { cast: false });
      bx(g, 1.7, 0.12, 0.36, HX1 - 0.7, 6.0, z, MAT.ledWarm, { cast: false });
      /* exterior platform + canopy */
      bxB(g, 3.0, 0.6, 8.0, EAST_FACE + 1.5, FY, z, B.apron, {});
      hazPlane(g, 7.8, 0.5, EAST_FACE + 3.02, 0.11, z, PI / 2);
      bx(g, 5.6, 0.15, 5.8, EAST_FACE + 2.7, 5.6, z, MAT.galv, { rotZ: -0.05 });
      bx(g, 0.38, 0.6, 0.4, EAST_FACE + 0.5, 0.94, z - 1.9, MAT.rubber, { cast: false });
      bx(g, 0.38, 0.6, 0.4, EAST_FACE + 0.5, 0.94, z + 1.9, MAT.rubber, { cast: false });
    }
    /* east wall man doors */
    for (const z of [4, 36]) {
      bx(g, 0.1, 2.25, 1.15, EAST_FACE + 0.05, 1.28, z, MAT.galv, { cast: false });
      bx(g, 0.14, 2.45, 1.35, EAST_FACE + 0.02, 1.36, z, B.steel, { cast: false });
      bx(g, 0.1, 0.14, 0.5, EAST_FACE + 0.2, 2.5, z, MAT.ledWarm, { cast: false });
    }
  }

  /* ---- low site context: containers, service road furniture, markings ---- */
  function buildSiteContext(g) {
    /* two static containers */
    bxB(g, 12.2, 2.62, 2.6, 92, FY, 50, MAT.container, { rotY: 0.22, cast: true, receive: true });
    bxB(g, 12.2, 2.62, 2.6, -88, FY, 51, B.maroon, { rotY: -0.14, cast: true, receive: true });
    /* corner castings on both */
    for (const p of [[92, 50, 0.22], [-88, 51, -0.14]]) {
      const c = Math.cos(p[2]), s = Math.sin(p[2]);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const ox = sx * 5.9, oz = sz * 1.1;
          bx(g, 0.36, 0.24, 0.36, p[0] + ox * c + oz * s, FY + 2.52, p[1] - ox * s + oz * c, B.steel, { cast: false });
        }
      }
    }
    /* yard line markings + a painted staging grid near the guard post */
    for (let i = 0; i < 5; i++) planeXZ(g, 3.2, 0.12, 96 + i * 3.4, FY + 0.032, 44, MAT.machineWhite, { receive: false });
    for (let i = 0; i < 5; i++) planeXZ(g, 0.12, 3.2, 96, FY + 0.032, 41.5 + i * 1.6, MAT.machineWhite, { receive: false });
    /* painted edge line along the apron */
    planeXZ(g, 0.18, 126, -108, FY + 0.032, 0, MAT.yellow, { receive: false });
    planeXZ(g, 0.18, 126, 108, FY + 0.032, 0, MAT.yellow, { receive: false });
  }

  /* ---- chain-link perimeter fence, gates, guard post ---- */
  function fenceRun(g, x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
    const n = Math.max(1, Math.round(len / 3.2));
    const rotY = -Math.atan2(dz, dx);
    for (let i = 0; i < n; i++) {
      const ax = x0 + (dx * i) / n, az = z0 + (dz * i) / n;
      plane(g, len / n - 0.05, 2.32, ax + dx / (2 * n), FY + 1.26, az + dz / (2 * n), B.fence, { rotY: rotY, cast: false, receive: false });
      bx(g, 0.1, 2.56, 0.1, ax, FY + 1.28, az, MAT.galv, { cast: false });
    }
    bx(g, 0.1, 2.56, 0.1, x1, FY + 1.28, z1, MAT.galv, { cast: false });
    bx(g, len, 0.07, 0.07, (x0 + x1) / 2, FY + 2.5, (z0 + z1) / 2, MAT.galv, { cast: false, rotY: rotY });
  }

  function fenceGate(g, x, z0, z1, leaves) {
    const zc = (z0 + z1) / 2, len = z1 - z0;
    /* gate posts */
    bx(g, 0.24, 3.0, 0.24, x, FY + 1.5, z0, B.steel, { cast: false });
    bx(g, 0.24, 3.0, 0.24, x, FY + 1.5, z1, B.steel, { cast: false });
    /* sliding leaves: galvanised frame + mesh panels */
    for (let i = 0; i < leaves; i++) {
      const zl = z0 + (len / leaves) * (i + 0.5);
      const w = len / leaves - 0.12;
      const ox = x + (i % 2 ? 0.07 : -0.07);
      const np = Math.max(2, Math.round(w / 3.2));
      for (let k = 0; k < np; k++) {
        const pw = w / np - 0.04;
        plane(g, pw, 2.2, ox, FY + 1.24, zl - w / 2 + (k + 0.5) * (w / np), B.fence, { rotY: PI / 2, cast: false, receive: false });
        bx(g, 0.07, 2.26, 0.07, ox, FY + 1.25, zl - w / 2 + k * (w / np), MAT.galv, { cast: false });
      }
      bx(g, 0.09, 2.3, 0.09, ox, FY + 1.25, zl - w / 2, MAT.galv, { cast: false });
      bx(g, 0.09, 2.3, 0.09, ox, FY + 1.25, zl + w / 2, MAT.galv, { cast: false });
      bx(g, 0.09, 0.09, w, ox, FY + 2.36, zl, MAT.galv, { cast: false });
      bx(g, 0.09, 0.09, w, ox, FY + 0.14, zl, MAT.galv, { cast: false });
      bx(g, 0.06, 0.06, w, ox, FY + 1.25, zl, MAT.galv, { cast: false, rotX: 0.28 });
    }
    /* gate motor + sign */
    bx(g, 0.5, 0.7, 0.6, x + 0.5, FY + 0.35, z0 - 0.3, MAT.machineGrey, { cast: false });
    signQuad(g, 9, 2.6, 1.3, x - 0.3, FY + 2.1, zc, -PI / 2);
    /* boom barrier: yellow arm with black bands */
    bx(g, 0.1, 1.1, 0.1, x - 2.6, FY + 0.55, zc, MAT.yellow, { cast: false });
    bx(g, 0.09, 0.09, 4.6, x - 2.6, FY + 1.05, zc - 2.3, MAT.yellow, { cast: false });
    for (let k = 0; k < 4; k++) {
      bx(g, 0.1, 0.1, 0.34, x - 2.6, FY + 1.05, zc - 0.9 - k * 1.1, MAT.machineDark, { cast: false });
    }
  }

  function buildFenceAndGates(g) {
    /* v1.0 site perimeter (fence line) with two vehicle gates. The south
       run is cutaway-only; the full shell extends the campus southward. */
    fenceRun(CUT_GROUP || g, -112, 62, 112, 62);
    fenceRun(g, -112, -62, 112, -62);
    fenceRun(g, -112, -62, -112, -14);
    fenceRun(g, -112, 0, -112, 62);
    fenceGate(g, -112, -14, 0, 2);
    fenceRun(g, 112, -62, 112, 8);
    fenceRun(g, 112, 22, 112, 62);
    fenceGate(g, 112, 8, 22, 2);

    /* small guard post at the east gate */
    const gx = 105.5, gz = 36;
    bxB(g, 3.6, 0.28, 3.0, gx, FY, gz, MAT.concreteDark, { cast: false });
    bxB(g, 3.3, 2.7, 2.7, gx, FY + 0.28, gz, MAT.wallInner, { cast: true, receive: true });
    bx(g, 3.8, 0.2, 3.2, gx, FY + 3.06, gz, B.roof, { cast: true });
    plane(g, 2.4, 1.1, gx - 1.66, FY + 1.8, gz, MAT.glassDark, { rotY: -PI / 2 });
    plane(g, 2.0, 1.0, gx, FY + 1.8, gz + 1.36, MAT.glassDark, {});
    bx(g, 0.9, 2.1, 0.1, gx + 0.7, FY + 1.34, gz + 1.37, MAT.galv, { cast: false });
    bx(g, 0.3, 0.14, 0.18, gx - 1.5, FY + 3.25, gz + 1.2, MAT.ledWarm, { cast: false });
    bx(g, 4.2, 0.12, 3.6, gx, FY + 3.24, gz, B.steel, { cast: false });
    signQuad(g, 14, 2.2, 1.1, gx - 1.35, FY + 2.35, gz + 1.37, 0);
  }

  /* ---- light masts, bollards, hydrant, small exterior details ---- */
  function buildSiteFurniture(g) {
    const masts = [[-102, 46], [96, 44], [-104, -34]];
    for (const p of masts) {
      cylB(g, 0.2, 0.28, 12.0, 10, p[0], FY, p[1], MAT.galv, { cast: true });
      bx(g, 2.8, 0.16, 0.24, p[0], FY + 11.9, p[1], MAT.galv, { cast: false });
      for (const ox of [-1.0, 0, 1.0]) {
        bx(g, 0.62, 0.14, 0.4, p[0] + ox, FY + 11.78, p[1], MAT.machineDark, { cast: false });
        bx(g, 0.5, 0.05, 0.3, p[0] + ox, FY + 11.7, p[1], MAT.ledWarm, { cast: false });
      }
      bxB(g, 0.9, 0.4, 0.9, p[0], FY, p[1], MAT.concreteDark, { cast: false });
    }
    /* bollard line around the hall corners / driveways */
    const bollards = [
      [-84, -34], [-84, -12], [-84, 12], [-84, 34], [-82, 38],
      [84, -34], [84, 0], [84, 34], [82, 38],
      [-104, -30], [-104, 30], [104, 4], [104, 34],
    ];
    for (const p of bollards) {
      cylB(g, 0.13, 0.16, 1.0, 10, p[0], FY, p[1], MAT.yellow, { cast: false });
      cylB(g, 0.14, 0.14, 0.08, 10, p[0], FY + 0.86, p[1], MAT.machineDark, { cast: false });
    }
    /* fire hydrant */
    cylB(g, 0.15, 0.18, 0.85, 10, -86, FY, -30, MAT.orangeDeep, { cast: false });
    cylB(g, 0.2, 0.2, 0.16, 10, -86, FY + 0.9, -30, MAT.orangeDeep, { cast: false });
    for (const ox of [-0.22, 0.22]) {
      cylB(g, 0.08, 0.08, 0.24, 8, -86 + ox, FY + 0.55, -30, MAT.galv, { cast: false, rotZ: PI / 2 });
    }
    /* a few low utility boxes along the west apron */
    for (const p of [[-85, 20], [-85, -18], [86, 18]]) {
      bxB(g, 0.9, 0.9, 0.6, p[0], FY, p[1], MAT.machineGrey, { cast: false });
      bx(g, 0.94, 0.08, 0.64, p[0], FY + 0.94, p[1], MAT.machineDark, { cast: false });
    }
  }

  /* ============================================================
     7b · UTILITY YARD + ENERGY PIPE BRIDGE (outside the north wall)
     ============================================================ */
  function buildUtilityYard(g) {
    const u = AX.utilityYard;
    const cx = (u.x0 + u.x1) / 2, cz = (u.z0 + u.z1) / 2;
    /* gravel pad + kerb */
    bxB(g, u.x1 - u.x0 + 2.0, 0.22, u.z1 - u.z0 + 2.0, cx, FY - 0.05, cz, B.gravel, { cast: false, receive: true });
    bxB(g, u.x1 - u.x0 + 2.4, 0.3, 0.24, cx, FY - 0.1, u.z1 + 1.1, MAT.concreteDark, { cast: false });
    /* fence around the yard (3 sides) */
    fenceRun(g, u.x0 - 1.0, u.z0 - 1.0, u.x0 + (u.x1 - u.x0) + 1.0, u.z0 - 1.0);
    fenceRun(g, u.x0 - 1.0, u.z0 - 1.0, u.x0 - 1.0, u.z1 + 0.6);
    fenceRun(g, u.x1 + 1.0, u.z0 - 1.0, u.x1 + 1.0, u.z1 + 0.6);
    /* gate in the yard fence, facing the yard approach */
    bx(g, 0.9, 0.1, 0.1, -45, FY + 2.3, u.z0 - 1.0, MAT.galv, { cast: false });

    /* ---- two oil-filled transformers with radiator fins ---- */
    for (const tx of [-44.2, -38.6]) {
      const tz = -50.6;
      bxB(g, 4.0, 0.34, 2.9, tx, FY, tz, MAT.concreteDark, { cast: false });
      bx(g, 3.0, 2.1, 2.0, tx, FY + 1.35, tz, MAT.machineGrey, { receive: true });
      /* tank lid + conservator */
      bx(g, 3.2, 0.16, 2.2, tx, FY + 2.44, tz, MAT.machineDark, { cast: false });
      tubeX(g, 0.34, 2.2, tx, FY + 2.95, tz - 0.4, MAT.machineGrey, { cast: false });
      /* radiator fins on both long sides */
      for (let k = 0; k < 9; k++) {
        bx(g, 0.05, 1.5, 0.22, tx - 1.55, FY + 1.25, tz - 0.8 + k * 0.2, MAT.machineDark, { cast: false });
        bx(g, 0.05, 1.5, 0.22, tx + 1.55, FY + 1.25, tz - 0.8 + k * 0.2, MAT.machineDark, { cast: false });
      }
      /* bushings on top */
      for (const ox of [-0.9, 0, 0.9]) {
        cylB(g, 0.1, 0.14, 0.85, 8, tx + ox, FY + 2.52, tz + 0.55, MAT.machineWhite, { cast: false });
        cylB(g, 0.05, 0.05, 0.2, 6, tx + ox, FY + 3.36, tz + 0.55, MAT.galv, { cast: false });
      }
      /* warning plate */
      hazPlane(g, 0.9, 0.36, tx, FY + 1.1, tz + 1.02, 0);
    }

    /* ---- three air-cooled chillers ---- */
    const chill = [[-32.4, -50.8], [-27.6, -50.8], [-30.0, -46.8]];
    for (const p of chill) {
      bxB(g, 3.4, 0.3, 1.4, p[0], FY, p[1], MAT.concreteDark, { cast: false });
      bx(g, 3.2, 1.9, 1.25, p[0], FY + 1.25, p[1], MAT.machineGrey, {});
      bx(g, 3.3, 0.1, 1.35, p[0], FY + 2.25, p[1], MAT.machineDark, { cast: false });
      for (const ox of [-1.05, 0, 1.05]) {
        cylB(g, 0.42, 0.42, 0.12, 14, p[0] + ox, FY + 2.32, p[1], MAT.machineDark, { cast: false });
        cylB(g, 0.1, 0.1, 0.05, 8, p[0] + ox, FY + 2.4, p[1], MAT.galv, { cast: false });
      }
      /* grille slits */
      for (let k = 0; k < 5; k++) bx(g, 2.6, 0.05, 0.03, p[0], FY + 0.8 + k * 0.2, p[1] + 0.64, MAT.machineDark, { cast: false });
    }

    /* ---- two vertical storage tanks ---- */
    for (const p of [[-45.4, -45.4], [-42.0, -45.4]]) {
      bxB(g, 3.6, 0.35, 3.6, p[0], FY, p[1], MAT.concreteDark, { cast: false });
      cylB(g, 1.45, 1.45, 5.2, 18, p[0], FY + 0.35, p[1], MAT.machineWhite, { receive: true });
      cylB(g, 1.5, 1.5, 0.18, 18, p[0], FY + 5.55, p[1], MAT.galv, { cast: false });
      cylB(g, 0.75, 0.75, 0.2, 14, p[0], FY + 5.73, p[1], MAT.galv, { cast: false });
      for (let k = 0; k < 3; k++) {
        cylB(g, 1.49, 1.49, 0.09, 18, p[0], FY + 1.1 + k * 1.4, p[1], MAT.galv, { cast: false });
      }
      /* ladder cage hint + pipe stubs */
      bx(g, 0.1, 5.0, 0.1, p[0] + 1.35, FY + 2.8, p[1] + 0.2, MAT.galv, { cast: false });
      tubeX(g, 0.16, 1.6, p[0] - 1.9, FY + 1.0, p[1], MAT.galv, { cast: false });
      hazPlane(g, 1.4, 0.4, p[0], FY + 0.5, p[1] + 1.46, 0);
    }

    /* ---- energy pipe bridge across the north wall ---- */
    const ey = AX.energyEntry;
    const rackZ0 = u.z1 + 0.2, rackZ1 = HZ0 - 0.1;
    /* rack frame: 2 portal columns + cross beam outside, penetration collar at wall */
    for (const zz of [rackZ0, -41.4]) {
      bx(g, 0.24, 4.6, 0.24, ey.x - 2.6, FY + 2.3, zz, B.steel, { cast: true });
      bx(g, 0.24, 4.6, 0.24, ey.x + 2.6, FY + 2.3, zz, B.steel, { cast: true });
      bx(g, 5.7, 0.22, 0.24, ey.x, FY + 4.55, zz, B.steel, { cast: true });
    }
    bx(g, 0.16, 4.6, 0.16, ey.x - 2.6, FY + 2.3, -40.9, B.steel, { cast: false });
    bx(g, 0.16, 4.6, 0.16, ey.x + 2.6, FY + 2.3, -40.9, B.steel, { cast: false });
    /* three insulated pipes: from the yard, through the wall, then up inside */
    const pipeXs = [ey.x - 1.5, ey.x, ey.x + 1.5];
    for (let pi = 0; pi < 3; pi++) {
      const px = pipeXs[pi];
      const zRow = -37.9 + pi * 0.55;
      const pts = [
        new T.Vector3(px, 3.15, rackZ0 - 1.6),
        new T.Vector3(px, 3.15, rackZ0 + 0.4),
        new T.Vector3(px, 3.15, -41.4),
        new T.Vector3(px, 3.2, -40.4),
        new T.Vector3(px, 3.6, -39.6),
        new T.Vector3(px, 6.0, -38.6),
        new T.Vector3(px, 12.1, zRow),
        new T.Vector3(px + 2.4, 12.1, zRow),
      ];
      const curve = new T.CatmullRomCurve3(pts);
      const geo = new T.TubeGeometry(curve, 30, 0.19, 7, false);
      const pm = new T.Mesh(geo, MAT.galv);
      pm.castShadow = false;
      pm.receiveShadow = false;
      g.add(pm);
      /* insulation bands along the outdoor run */
      for (let k = 0; k < 4; k++) {
        cylB(g, 0.22, 0.22, 0.1, 8, px, 3.15, rackZ0 - 1.2 + k * 0.85, MAT.machineDark, { cast: false });
      }
      /* inside: header run east along the truss bottom chord */
      tubeX(g, 0.17, 34.0 - (px + 2.4), (px + 2.4 + 34.0) / 2, 12.1, zRow, MAT.galv, { cast: false });
      for (let xx = -28; xx <= 32; xx += 12) {
        lineBetween(g, [xx, 12.15, zRow], [xx, TY, zRow], 0.02, B.steel);
      }
      /* wall clamps */
      for (const yy of [4.6, 7.4, 10.2]) {
        bx(g, 0.5, 0.12, 0.16, px, yy, HZ0 + 0.3, B.steel, { cast: false });
      }
    }
    /* wall penetration plate + flanges */
    bx(g, 4.6, 2.6, 0.2, ey.x, 3.1, HZ0 - 0.12, B.steel, { cast: false });
    for (const px of pipeXs) {
      tubeZ(g, 0.36, 0.14, px, 3.15, HZ0 - 0.02, MAT.galv, { cast: false });
      tubeZ(g, 0.36, 0.14, px, 3.15, HZ0 - 0.28, MAT.galv, { cast: false });
    }
    /* energy-entry beacon (data flows start here) */
    const sp = glowSprite(g, 0xffb45c, 7.5, 0.6, TEX.glow);
    sp.position.set(ey.x, ey.y + 0.9, HZ0 + 0.9);
    PULSES.push({ s: sp, base: 0.45, amp: 0.16, ph: 0.4, f: 1.4 });
    bx(g, 0.5, 0.5, 0.16, ey.x, ey.y + 0.2, HZ0 + 0.16, MAT.ledAmber, { cast: false });
    bx(g, 0.9, 0.3, 0.05, ey.x, 4.6, HZ0 + 0.14, B.steel, { cast: false });
    /* yard sign board on the fence */
    signQuad(g, 14, 3.2, 1.6, -36, FY + 1.9, u.z0 - 1.02, 0);
  }

  /* ============================================================
     7c · 3.0 COMPLETE SHELL — retained 2.0 architecture: roof, high-bay
          volume, full facades, operations centre and campus
     ============================================================ */
  const SH = {
    baseTop: 1.1,
    win0: 8.5,
    win1: 11.5,
    mainEave: EAVE,
    mainTop: EAVE + 0.85,          /* 16.65 incl. parapet */
    hbEave: 23.75,
    hbTop: 24.20,
    lv0: 17.2,
    lv1: 19.6,
    hbX1: -47.5,                   /* high-bay / main-hall step */
    hbInnerX1: -48.0,
    southFace: HZ1 + WALL_T,       /* 40.5 */
    roofBottom: EAVE + 0.32,       /* clears the existing eave cap */
    roofTop: EAVE + 0.58,
    hbRoofBottom: 23.75,           /* 23.2 m clear below the deepest roof truss */
    hbRoofTop: 24.01,
  };

  function uvScale(mesh, su, sv) {
    const uv = mesh && mesh.geometry && mesh.geometry.attributes.uv;
    if (!uv) return mesh;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    uv.needsUpdate = true;
    return mesh;
  }

  /* A wall strip running along z (perpendicular to x). UVs are scaled in
     metres so the shared shell textures retain their real-world rhythm. */
  function bandZ(g, xc, thick, z0, z1, y0, y1, mat) {
    const m = bx(g, thick, y1 - y0, z1 - z0, xc, (y0 + y1) / 2, (z0 + z1) / 2, mat,
      { cast: false, receive: true });
    if (mat === B.shellClad) uvScale(m, (z1 - z0) / 4, (y1 - y0) / 3);
    else if (mat === B.shellWindow) uvScale(m, (z1 - z0) / 12, (y1 - y0) / 3);
    else if (mat === B.roofMetal) uvScale(m, (z1 - z0) / 6, (y1 - y0) / 4);
    return m;
  }

  function bandX(g, zc, thick, x0, x1, y0, y1, mat) {
    const m = bx(g, x1 - x0, y1 - y0, thick, (x0 + x1) / 2, (y0 + y1) / 2, zc, mat,
      { cast: false, receive: true });
    if (mat === B.shellClad) uvScale(m, (x1 - x0) / 4, (y1 - y0) / 3);
    else if (mat === B.shellWindow) uvScale(m, (x1 - x0) / 12, (y1 - y0) / 3);
    else if (mat === B.roofMetal) uvScale(m, (x1 - x0) / 6, (y1 - y0) / 4);
    return m;
  }

  /* Horizontal louver blades sit proud of the louver backing band. */
  function louverZ(g, xFace, extSign, z0, z1, y0, y1) {
    const zc = (z0 + z1) / 2, len = z1 - z0, xf = xFace + extSign * 0.045;
    for (let y = y0 + 0.18; y < y1 - 0.08; y += 0.23) {
      bx(g, 0.10, 0.075, len - 0.16, xf, y, zc, MAT.galv, { cast: false, receive: false });
    }
    for (let z = z0; z <= z1 + 0.001; z += 6) {
      bx(g, 0.16, y1 - y0, 0.09, xf, (y0 + y1) / 2, z, B.steel, { cast: false });
    }
    bx(g, 0.18, 0.12, len, xf, y1, zc, B.steel, { cast: false });
    bx(g, 0.18, 0.12, len, xf, y0, zc, B.steel, { cast: false });
  }

  function louverX(g, zFace, extSign, x0, x1, y0, y1) {
    const xc = (x0 + x1) / 2, len = x1 - x0, zf = zFace + extSign * 0.045;
    for (let y = y0 + 0.18; y < y1 - 0.08; y += 0.23) {
      bx(g, len - 0.16, 0.075, 0.10, xc, y, zf, MAT.galv, { cast: false, receive: false });
    }
    for (let x = x0; x <= x1 + 0.001; x += 6) {
      bx(g, 0.09, y1 - y0, 0.16, x, (y0 + y1) / 2, zf, B.steel, { cast: false });
    }
    bx(g, len, 0.12, 0.18, xc, y1, zf, B.steel, { cast: false });
    bx(g, len, 0.12, 0.18, xc, y0, zf, B.steel, { cast: false });
  }

  /* Exterior wall band stack: concrete plinth, ribbed cladding, glazing,
     high-bay ventilation louver, upper cladding. Each call covers one
     clear span so door openings stay genuinely open. */
  function wallBandsZ(g, xc, thick, extSign, z0, z1, yStart, yTop) {
    const bands = [
      [0, SH.baseTop, MAT.concreteDark],
      [SH.baseTop, SH.win0, B.shellClad],
      [SH.win0, SH.win1, B.shellWindow],
      [SH.win1, 15.8, B.shellClad],
      [15.8, SH.lv0, B.shellClad],
      [SH.lv0, SH.lv1, MAT.machineDark],
      [SH.lv1, SH.hbTop, B.shellClad],
    ];
    for (const b of bands) {
      const a = Math.max(yStart, b[0]), e = Math.min(yTop, b[1]);
      if (e - a > 0.02) bandZ(g, xc, thick, z0, z1, a, e, b[2]);
    }
    if (yTop > SH.lv0 && yStart < SH.lv1) {
      const a = Math.max(SH.lv0, yStart), e = Math.min(SH.lv1, yTop);
      louverZ(g, xc + extSign * thick / 2, extSign, z0, z1, a, e);
    }
    /* window head / sill shadow reveals */
    for (const yy of [SH.win0, SH.win1]) {
      if (yy > yStart && yy < yTop) {
        bx(g, thick + 0.10, 0.10, z1 - z0, xc + extSign * 0.02, yy, (z0 + z1) / 2,
          MAT.machineDark, { cast: false });
      }
    }
  }

  function wallBandsX(g, zc, thick, extSign, x0, x1, yStart, yTop) {
    const bands = [
      [0, SH.baseTop, MAT.concreteDark],
      [SH.baseTop, SH.win0, B.shellClad],
      [SH.win0, SH.win1, B.shellWindow],
      [SH.win1, 15.8, B.shellClad],
      [15.8, SH.lv0, B.shellClad],
      [SH.lv0, SH.lv1, MAT.machineDark],
      [SH.lv1, SH.hbTop, B.shellClad],
    ];
    for (const b of bands) {
      const a = Math.max(yStart, b[0]), e = Math.min(yTop, b[1]);
      if (e - a > 0.02) bandX(g, zc, thick, x0, x1, a, e, b[2]);
    }
    if (yTop > SH.lv0 && yStart < SH.lv1) {
      const a = Math.max(SH.lv0, yStart), e = Math.min(SH.lv1, yTop);
      louverX(g, zc + extSign * thick / 2, extSign, x0, x1, a, e);
    }
    for (const yy of [SH.win0, SH.win1]) {
      if (yy > yStart && yy < yTop) {
        bx(g, x1 - x0, 0.10, thick + 0.10, (x0 + x1) / 2, yy, zc + extSign * 0.02,
          MAT.machineDark, { cast: false });
      }
    }
  }

  function roofSlab(g, x0, x1, z0, z1, y0, y1, mat) {
    const m = bx(g, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2,
      mat, { cast: true, receive: true });
    return m;
  }

  function roofSkylight(g, x, z, w, d, roofTop) {
    /* raised monitor with translucent cap; avoids cutting the main roof. */
    const h = 0.52;
    bx(g, w + 0.40, h, 0.18, x, roofTop + h / 2, z - d / 2, B.steel, { cast: false });
    bx(g, w + 0.40, h, 0.18, x, roofTop + h / 2, z + d / 2, B.steel, { cast: false });
    bx(g, 0.18, h, d, x - w / 2, roofTop + h / 2, z, B.steel, { cast: false });
    bx(g, 0.18, h, d, x + w / 2, roofTop + h / 2, z, B.steel, { cast: false });
    const glass = planeXZ(g, w, d, x, roofTop + h - 0.02, z, B.shellWindow, {});
    uvScale(glass, w / 10, d / 4);
    for (let zz = z - d / 2 + 5; zz < z + d / 2; zz += 5.5) {
      bx(g, w + 0.2, 0.10, 0.12, x, roofTop + h, zz, B.steel, { cast: false });
    }
    bx(g, 0.12, 0.10, d, x, roofTop + h, z, B.steel, { cast: false });
  }

  function roofRTU(g, x, z, w, d, h, topY) {
    const top = topY === undefined ? SH.roofTop : topY;
    bxB(g, w + 0.35, 0.10, d + 0.35, x, top, z, MAT.concreteDark, { cast: false });
    bxB(g, w, h, d, x, top + 0.10, z, MAT.machineGrey, { receive: true });
    bx(g, w + 0.10, 0.08, d + 0.10, x, top + 0.10 + h, z, MAT.machineDark, { cast: false });
    for (const ox of [-w * 0.24, w * 0.24]) {
      cylB(g, Math.min(0.55, d * 0.28), Math.min(0.55, d * 0.28), 0.12, 14,
        x + ox, top + h + 0.16, z, MAT.machineDark, { cast: false });
      cylB(g, 0.16, 0.16, 0.05, 8, x + ox, top + h + 0.28, z, MAT.galv, { cast: false });
    }
    for (let k = 0; k < 5; k++) {
      bx(g, w * 0.82, 0.06, 0.03, x, top + 0.35 + k * 0.22, z + d / 2 + 0.02,
        MAT.machineDark, { cast: false });
    }
    /* curb / service walk pad */
    bx(g, w + 1.0, 0.06, d + 0.8, x, top + 0.02, z, MAT.concreteDark, { cast: false, receive: true });
  }

  function roofPurlins(g, x0, x1, z0, z1, y) {
    for (let z = z0 + 2; z < z1; z += 4) {
      bx(g, x1 - x0, 0.14, 0.14, (x0 + x1) / 2, y, z, B.steel, { cast: false });
    }
  }

  function gutterBoxZ(g, x, z0, z1, y) {
    bx(g, 0.22, 0.18, z1 - z0, x, y, (z0 + z1) / 2, MAT.galv, { cast: false });
  }

  function gutterBoxX(g, z, x0, x1, y) {
    bx(g, x1 - x0, 0.18, 0.22, (x0 + x1) / 2, y, z, MAT.galv, { cast: false });
  }

  function downpipe(g, x, z, y0, y1) {
    addCylinderBase(g, 0.075, 0.075, y1 - y0, 8, x, y0, z, MAT.galv, { cast: false });
    for (let y = y0 + 2.5; y < y1; y += 4.0) {
      bx(g, 0.32, 0.10, 0.08, x, y, z + (z > HZ1 ? -0.08 : 0.08), B.steel, { cast: false });
    }
  }

  function facadePilasterZ(g, x, z, y0, y1) {
    bx(g, 0.16, y1 - y0, 0.22, x, (y0 + y1) / 2, z, B.steel, { cast: false });
  }
  function facadePilasterX(g, z, x, y0, y1) {
    bx(g, 0.22, y1 - y0, 0.16, x, (y0 + y1) / 2, z, B.steel, { cast: false });
  }

  function addWallRoofCaps(g) {
    const capMat = B.steel;
    /* Main hall parapet copings (north/east retain their original cap,
       new full walls carry the west/south return). */
    bx(g, HX1 - SH.hbX1, 0.10, 0.62, (HX1 + SH.hbX1) / 2, SH.mainTop + 0.05, HZ0 - 0.25, capMat, { cast: false });
    bx(g, 0.62, 0.10, 80.4, HX1 + 0.25, SH.mainTop + 0.05, 0, capMat, { cast: false });
    bx(g, HX1 - SH.hbX1, 0.10, 0.62, (HX1 + SH.hbX1) / 2, SH.mainTop + 0.05, HZ1 + 0.25, capMat, { cast: false });
    /* high-bay parapet cap */
    bx(g, SH.hbX1 - HX0, 0.10, 0.64, (SH.hbX1 + HX0) / 2, SH.hbTop + 0.05, HZ1 + 0.24, capMat, { cast: false });
    bx(g, SH.hbX1 - HX0, 0.10, 0.64, (SH.hbX1 + HX0) / 2, SH.hbTop + 0.05, HZ0 - 0.24, capMat, { cast: false });
    bx(g, 0.64, 0.10, 80.6, HX0 - 0.23, SH.hbTop + 0.05, 0, capMat, { cast: false });
    bx(g, 0.72, 0.12, 81.0, SH.hbX1, SH.hbTop + 0.05, 0, capMat, { cast: false });
  }

  /* Sloped sawtooth panel. rotX = -atan(rise/run) lifts the south end. */
  function roofSlope(g, x0, x1, zA, yA, zB, yB, mat, thick, cast) {
    const run = zB - zA, rise = yB - yA;
    const len = Math.hypot(run, rise), ang = Math.atan2(rise, run);
    const m = bx(g, x1 - x0, thick, len, (x0 + x1) / 2, (yA + yB) / 2, (zA + zB) / 2,
      mat, { rotX: -ang, cast: !!cast, receive: true });
    if (mat === B.shellWindow) uvScale(m, (x1 - x0) / 12, len / 3);
    else if (mat === B.roofMetal) uvScale(m, (x1 - x0) / 8, len / 4);
    return m;
  }

  /* Vertical triangular end closure for one sawtooth bay. */
  function sawEnd(g, x, zA, zB, yLow, yHigh, mat) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute([
      x, yLow, zA, x, yLow, zB, x, yHigh, zB,
    ], 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1], 2));
    geo.computeVertexNormals();
    const m = new T.Mesh(geo, mat);
    m.castShadow = false; m.receiveShadow = true;
    g.add(m);
    return m;
  }

  /* A shallow-tilted photovoltaic array; supports/frames are built by the
     caller so the pergola and carport versions can share the panel field. */
  function solarArray(g, x0, x1, z0, z1, yMid) {
    const w = x1 - x0, d = z1 - z0;
    const m = bx(g, w, 0.10, d, (x0 + x1) / 2, yMid, (z0 + z1) / 2, B.solar,
      { rotX: 0.055, cast: true, receive: true });
    uvScale(m, w / 16, d / 8);
    for (const zz of [z0 + 0.12, z1 - 0.12]) {
      bx(g, w + 0.16, 0.08, 0.10, (x0 + x1) / 2, yMid - 0.15, zz, B.steel, { cast: false });
    }
    for (let x = x0 + 1.5; x < x1; x += 4.0) {
      bx(g, 0.07, 0.08, d, x, yMid - 0.15, (z0 + z1) / 2, B.steel, { cast: false });
    }
    return m;
  }

  function buildSawtooth(g) {
    const sx0 = SH.hbX1 + 0.35, sx1 = HX1 - 0.35;
    const sz0 = HZ0 + 3.4, sz1 = HZ1 - 3.4;
    const bays = 5, bw = (sz1 - sz0) / bays;
    const lowY = SH.roofTop + 0.04, highY = SH.roofTop + 2.80;
    for (let i = 0; i < bays; i++) {
      const a = sz0 + i * bw, b = a + bw;
      const split = 0.56;
      const zMid = a + bw * split;
      const yMid = lowY + (highY - lowY) * split;
      /* lower opaque roof slope + upper glazed strip, both following the same pitch */
      roofSlope(g, sx0, sx1, a, lowY, zMid, yMid, B.roofMetal, 0.16, true);
      roofSlope(g, sx0, sx1, zMid, yMid, b, highY, B.shellWindow, 0.13, false);
      /* ribs on the opaque lower slope make the sawtooth read at a distance */
      for (let x = sx0 + 7.0; x < sx1 - 1; x += 8.0) {
        bx(g, 0.12, 0.12, Math.hypot(zMid - a, yMid - lowY), x,
          (lowY + yMid) / 2 + 0.10, (a + zMid) / 2, B.steel,
          { rotX: -Math.atan2(yMid - lowY, zMid - a), cast: false });
      }
      /* south-facing vertical monitor glazing + frames */
      const glass = plane(g, sx1 - sx0, highY - lowY, (sx0 + sx1) / 2,
        (lowY + highY) / 2, b + 0.025, B.shellWindow, {});
      uvScale(glass, (sx1 - sx0) / 12, (highY - lowY) / 3);
      bx(g, sx1 - sx0, 0.20, 0.18, (sx0 + sx1) / 2, highY, b + 0.08, B.steel, { cast: false });
      bx(g, sx1 - sx0, 0.12, 0.14, (sx0 + sx1) / 2, lowY, b + 0.08, B.steel, { cast: false });
      bx(g, sx1 - sx0, 0.09, 0.11, (sx0 + sx1) / 2, (lowY + highY) / 2, b + 0.08, B.steel, { cast: false });
      for (let x = sx0; x <= sx1 + 0.01; x += 4.6) {
        bx(g, 0.11, highY - lowY, 0.12, x, (lowY + highY) / 2, b + 0.10, B.steel, { cast: false });
      }
      /* steel end closures + a slim valley gutter */
      sawEnd(g, sx0, a, b, lowY, highY, B.roofMetal);
      sawEnd(g, sx1, a, b, lowY, highY, B.roofMetal);
      bx(g, sx1 - sx0, 0.10, 0.32, (sx0 + sx1) / 2, lowY + 0.02, a, MAT.steelDark, { cast: false });
      bx(g, sx1 - sx0, 0.14, 0.14, (sx0 + sx1) / 2, highY + 0.10, b, B.steel, { cast: false });
    }
    return { x0: sx0, x1: sx1, z0: sz0, z1: sz1 };
  }

  function buildMainRoof(g) {
    /* weather-tight base deck at 16.12–16.38 m; the visible roof is the
       five-bay sawtooth field above it. */
    const x0 = SH.hbX1, x1 = HX1, z0 = HZ0, z1 = HZ1;
    roofSlab(g, x0, x1, z0, z1, SH.roofBottom, SH.roofTop, B.roof);
    buildSawtooth(g);

    /* flat perimeter strips retain compact plant and gooseneck exhausts */
    for (const r of [[-34, 38.25], [4, 38.25], [66, 38.25], [-24, -38.25], [44, -38.25]]) {
      roofRTU(g, r[0], r[1], 3.4, 2.35, 1.3);
    }
    /* paint-shop exhausts and small vents, relocated out of the sawtooth bays */
    for (const ox of [-0.55, 0.55]) {
      cylB(g, 0.30, 0.30, 2.7, 14, -1.5 + ox, SH.roofTop, -38.15, MAT.galv, { cast: false });
      cylB(g, 0.38, 0.34, 0.14, 14, -1.5 + ox, SH.roofTop + 2.68, -38.15, MAT.machineDark, { cast: false });
    }
    for (const p of [[-40, 38.4], [32, 38.4], [72, 38.4], [14, -38.3], [64, -38.3]]) {
      cylB(g, 0.22, 0.28, 0.34, 12, p[0], SH.roofTop, p[1], MAT.machineGrey, { cast: false });
      cylB(g, 0.40, 0.36, 0.08, 12, p[0], SH.roofTop + 0.34, p[1], MAT.galv, { cast: false });
    }
    bxB(g, 1.4, 0.36, 1.1, 72, SH.roofTop, -38.25, MAT.machineGrey, { cast: false });
    bx(g, 1.55, 0.10, 1.25, 72, SH.roofTop + 0.40, -38.25, MAT.machineDark, { cast: false });

    /* under-deck structure, eave purlins and four-sided drainage */
    roofPurlins(g, x0, x1, z0, z1, SH.roofBottom - 0.07);
    for (let x = HX0; x <= HX1; x += GRID) {
      if (x < SH.hbX1) continue;
      bx(g, 0.20, 0.30, z1 - z0, x, SH.roofBottom + 0.10, 0, B.steel, { cast: false });
    }
    gutterBoxZ(g, HX1 + 0.58, HZ0, HZ1, 16.50);
    gutterBoxX(g, HZ0 - 0.58, SH.hbX1, HX1, 16.50);
    gutterBoxX(g, HZ1 + 0.58, SH.hbX1, HX1, 16.50);
    for (const z of [-34, 0, 34]) downpipe(g, HX1 + 0.62, z, 0.8, 16.25);
    for (const x of [-28, 2, 32, 62]) downpipe(g, x, HZ1 + 0.62, 0.8, 16.25);
  }

  function buildHighBayVolume(g) {
    const wx = WEST_FACE + WALL_T / 2;
    const wz0 = HZ0 - WALL_T, wz1 = HZ1 + WALL_T;
    const GB = 5.60;                         /* top of the solid tower podium */
    const zSeg = [[-29, -23], [-17, -8], [8, 17], [23, 29]];

    /* ---- solid podium: west keeps the three loading doors open ---- */
    function baseSpanZ(z0, z1, yStart) {
      if (yStart < 1.1) bandZ(g, wx, WALL_T, z0, z1, yStart, Math.min(1.1, GB), MAT.concreteDark);
      const a = Math.max(yStart, 1.1);
      if (a < GB) bandZ(g, wx, WALL_T, z0, z1, a, GB, B.shellClad);
    }
    for (const c of [-20, 0, 20]) {
      baseSpanZ(c - DOOR_W / 2, c + DOOR_W / 2, 0.45 + DOOR_H);
    }
    for (const p of [[wz0, -22.25], [-17.75, -2.25], [2.25, 17.75], [22.25, wz1]]) {
      baseSpanZ(p[0], p[1], 0);
    }
    bx(g, WALL_T + 0.14, 0.20, 81.0, wx - 0.04, GB + 0.04, 0, B.steel, { cast: false });
    for (const c of [-20, 0, 20]) {
      bx(g, WALL_T + 0.12, 0.18, DOOR_W + 0.2, wx - 0.03, 0.45 + DOOR_H, c, B.steel, { cast: false });
    }
    /* tower podium on the south, with a service louvre bay */
    bandX(g, HZ1 + WALL_T / 2, WALL_T, HX0, SH.hbX1, 0, 1.1, MAT.concreteDark);
    bandX(g, HZ1 + WALL_T / 2, WALL_T, HX0, SH.hbX1, 1.1, GB, B.shellClad);
    bx(g, 0.35, 0.26, 0.22, HX0 + 0.5, 1.1, HZ1 + WALL_T + 0.04, B.steel, { cast: false });
    const lvX0 = -75.6, lvX1 = -67.6, lvY0 = 2.25, lvY1 = 4.85;
    bx(g, lvX1 - lvX0 + 0.4, lvY1 - lvY0 + 0.4, 0.18, (lvX0 + lvX1) / 2, (lvY0 + lvY1) / 2,
      HZ1 + WALL_T + 0.03, MAT.machineDark, { cast: false });
    louverX(g, HZ1 + WALL_T + 0.14, 1, lvX0, lvX1, lvY0, lvY1);
    bx(g, 2.4, 2.2, 0.12, -52.4, 2.0, HZ1 + WALL_T + 0.07, MAT.galv, { cast: false });
    bx(g, 0.12, 0.5, 0.12, -52.9, 1.9, HZ1 + WALL_T + 0.16, MAT.machineDark, { cast: false });
    signQuad(g, 19, 5.2, 1.6, -64.0, 4.75, HZ1 + WALL_T + 0.16, 0);

    /* ---- glazed curtain wall: tinted glass + steel mullion grid ---- */
    const gy = (GB + SH.hbEave) / 2, gh = SH.hbEave - GB;
    plane(g, wz1 - wz0, gh, WEST_FACE - 0.025, gy, 0, B.curtainGlass, { rotY: -PI / 2 });
    plane(g, SH.hbX1 - HX0, gh, (HX0 + SH.hbX1) / 2, gy, HZ1 + WALL_T + 0.025, B.curtainGlass, {});
    for (let z = wz0 + 2.0; z < wz1; z += 4.0) {
      bx(g, 0.10, gh, 0.10, WEST_FACE - 0.10, gy, z, B.steel, { cast: false });
    }
    for (let x = HX0 + 2.0; x < SH.hbX1; x += 4.0) {
      bx(g, 0.10, gh, 0.10, x, gy, HZ1 + WALL_T + 0.10, B.steel, { cast: false });
    }
    for (const yy of [GB, 8.8, 12.0, 15.2, 18.4, 21.6, SH.hbEave]) {
      bx(g, 0.12, 0.10, wz1 - wz0, WEST_FACE - 0.10, yy, 0, B.steel, { cast: false });
      bx(g, SH.hbX1 - HX0, 0.10, 0.12, (HX0 + SH.hbX1) / 2, yy, HZ1 + WALL_T + 0.10, B.steel, { cast: false });
    }

    /* ---- steel exoskeleton + light fins on the west and south elevations ---- */
    const wFins = [-40.3, -32.2, -24.1, -16.0, -8.0, 8.0, 16.0, 24.1, 32.2, 40.3];
    for (const z of wFins) {
      bx(g, 0.86, SH.hbTop, 0.30, WEST_FACE - 0.43, SH.hbTop / 2, z, B.steel, { receive: true });
      bx(g, 1.12, 0.30, 0.62, WEST_FACE - 0.43, 0.15, z, MAT.concreteDark, { cast: false });
    }
    const sFins = [-77.6, -69.6, -53.8, -47.9];
    for (const x of sFins) {
      bx(g, 0.30, SH.hbTop, 0.86, x, SH.hbTop / 2, HZ1 + WALL_T + 0.43, B.steel, { receive: true });
      bx(g, 0.62, 0.30, 1.12, x, 0.15, HZ1 + WALL_T + 0.43, MAT.concreteDark, { cast: false });
    }
    for (const yy of [5.66, 15.88, SH.hbEave - 0.05]) {
      bx(g, 0.32, 0.24, wz1 - wz0, WEST_FACE - 0.62, yy, 0, B.steel, { cast: false });
      bx(g, SH.hbX1 - HX0, 0.24, 0.32, (HX0 + SH.hbX1) / 2, yy, HZ1 + WALL_T + 0.62, B.steel, { cast: false });
    }
    /* X-bracing reads clearly as a structural exoskeleton above the hall roof */
    for (const zz of [[-40.0, -24.3], [24.3, 40.0]]) {
      lineBetween(g, [WEST_FACE - 0.68, 16.25, zz[0]], [WEST_FACE - 0.68, 23.45, zz[1]], 0.065, B.steel);
      lineBetween(g, [WEST_FACE - 0.68, 23.45, zz[0]], [WEST_FACE - 0.68, 16.25, zz[1]], 0.065, B.steel);
    }
    for (const xx of [[-77.6, -69.6], [-53.8, -47.9]]) {
      lineBetween(g, [xx[0], 16.25, HZ1 + WALL_T + 0.68], [xx[1], 23.45, HZ1 + WALL_T + 0.68], 0.065, B.steel);
      lineBetween(g, [xx[0], 23.45, HZ1 + WALL_T + 0.68], [xx[1], 16.25, HZ1 + WALL_T + 0.68], 0.065, B.steel);
    }
    /* vertical light fins */
    for (const z of [-32.2, -8.0, 8.0, 32.2]) {
      bx(g, 0.07, 15.7, 0.07, WEST_FACE - 0.90, 14.8, z, B.towerLight, { cast: false, receive: false });
    }
    for (const x of [-77.6, -53.8]) {
      bx(g, 0.07, 15.7, 0.07, x, 14.8, HZ1 + WALL_T + 0.90, B.towerLight, { cast: false, receive: false });
    }
    /* dark crown band above the glass */
    bandZ(g, wx, WALL_T, wz0, wz1, SH.hbEave, SH.hbTop, B.roofMetal);
    bandX(g, HZ1 + WALL_T / 2, WALL_T, HX0, SH.hbX1, SH.hbEave, SH.hbTop, B.roofMetal);

    /* ---- lit rack rhythm visible through the glazing ---- */
    for (const seg of zSeg) {
      for (let lvl = 0; lvl < 12; lvl++) {
        const y = 1.2 + lvl * 1.6;
        bx(g, 0.08, 0.055, seg[1] - seg[0] - 0.7, -75.40, y, (seg[0] + seg[1]) / 2,
          B.towerLight, { cast: false, receive: false });
      }
    }
    for (const x of [-73.3, -66.5, -59.7, -52.9]) {
      bx(g, 0.065, 19.4, 0.06, x, 10.2, 29.14, B.towerLight, { cast: false, receive: false });
    }
    for (const p of [[-71.5, 12.0, 0, 26, 0.14], [-66.0, 18.0, -12, 24, 0.12]]) {
      const sp = glowSprite(g, 0xffc180, p[3], p[4], TEX.glow);
      sp.position.set(p[0], p[1], p[2]);
    }

    /* ---- large illuminated AS/RS boards on the two public faces ---- */
    bx(g, 12.7, 3.35, 0.22, -62.75, 21.15, HZ1 + WALL_T + 0.15, MAT.machineDark, { cast: false });
    signQuad(g, 16, 12.2, 2.9, -62.75, 21.15, HZ1 + WALL_T + 0.27, 0);
    bx(g, 11.8, 0.06, 0.05, -62.75, 22.66, HZ1 + WALL_T + 0.30, MAT.ledWarm, { cast: false, receive: false });
    bx(g, 11.8, 0.06, 0.05, -62.75, 19.64, HZ1 + WALL_T + 0.30, MAT.ledWarm, { cast: false, receive: false });
    bx(g, 0.22, 3.35, 12.4, WEST_FACE - 0.74, 21.15, 0, MAT.machineDark, { cast: false });
    signQuad(g, 16, 11.7, 2.9, WEST_FACE - 0.86, 21.15, 0, -PI / 2);
    bx(g, 0.05, 0.06, 11.2, WEST_FACE - 0.90, 22.66, 0, MAT.ledWarm, { cast: false, receive: false });
    bx(g, 0.05, 0.06, 11.2, WEST_FACE - 0.90, 19.64, 0, MAT.ledWarm, { cast: false, receive: false });

    /* north/east upper walls stay largely solid for the service/plant side */
    wallBandsX(g, HZ0 - WALL_T / 2, WALL_T, -1, HX0, SH.hbX1, SH.mainEave, SH.hbTop);
    wallBandsZ(g, SH.hbInnerX1 + WALL_T / 2, WALL_T, 1, HZ0, HZ1, SH.mainEave, SH.hbTop);

    /* high-bay roof structure: lowest steel stays above 23.2 m clearance */
    for (const x of [-72, -60, SH.hbInnerX1]) {
      const top = SH.hbRoofBottom - 0.10, bot = 23.25;
      bx(g, 0.24, 0.24, HZ1 - HZ0, x, bot, 0, B.steel, { cast: false });
      bx(g, 0.24, 0.24, HZ1 - HZ0, x, top, 0, B.steel, { cast: false });
      for (let z = HZ0 + 4; z < HZ1; z += 8) {
        bx(g, 0.16, top - bot, 0.16, x, (top + bot) / 2, z, B.steel, { cast: false });
        const len = Math.hypot(8, top - bot);
        const ang = Math.atan2(top - bot, 8);
        bx(g, 0.13, 0.13, len, x, (top + bot) / 2, z + 4, B.steel,
          { rotX: (Math.round(z / 8) % 2 ? ang : -ang), cast: false });
      }
    }
    roofSlab(g, HX0, SH.hbInnerX1, HZ0, HZ1, SH.hbRoofBottom, SH.hbRoofTop, B.roof);
    roofPurlins(g, HX0, SH.hbInnerX1, HZ0, HZ1, SH.hbRoofBottom - 0.07);
    roofSkylight(g, -63, 0, 4.0, 52, SH.hbRoofTop);
    for (const p of [[-74, -22], [-52, 22]]) roofRTU(g, p[0], p[1], 3.0, 2.0, 1.05, SH.hbRoofTop);
    gutterBoxZ(g, HX0 - 0.58, HZ0, HZ1, SH.hbRoofTop + 0.10);
    gutterBoxZ(g, SH.hbX1 + 0.04, HZ0, HZ1, SH.hbRoofTop + 0.10);
    gutterBoxX(g, HZ0 - 0.58, HX0, SH.hbX1, SH.hbRoofTop + 0.10);
    gutterBoxX(g, HZ1 + 0.58, HX0, SH.hbX1, SH.hbRoofTop + 0.10);
    for (const z of [-37, 37]) downpipe(g, WEST_FACE - 0.10, z, 0.8, SH.hbRoofTop + 0.20);
    for (const x of [-73, -49]) downpipe(g, x, HZ1 + WALL_T + 0.10, 0.8, SH.hbRoofTop + 0.20);
  }

  /* Exterior architectural lighting is part of the shell model, not a studio
     light: thin cove lines mark both roof levels, a vertical amber marker
     reads the 16.65 / 23.45 m step, canopy bars light the docks and the
     warm sprites give the emissive strips a readable falloff in the dark. */
  function buildShellLighting(sg) {
    const warm = MAT.ledWarm, cool = MAT.ledWhite, amber = MAT.ledAmber;
    const south = HZ1 + WALL_T + 0.04, north = HZ0 - WALL_T - 0.04;
    const west = HX0 - WALL_T - 0.04, east = HX1 + WALL_T + 0.04;

    /* main-hall eave cove line (cool white) */
    bx(sg, HX1 - SH.hbX1, 0.055, 0.07, (HX1 + SH.hbX1) / 2, 16.60, south, cool, { cast: false, receive: false });
    bx(sg, HX1 - SH.hbX1, 0.055, 0.07, (HX1 + SH.hbX1) / 2, 16.60, north, cool, { cast: false, receive: false });
    bx(sg, 0.07, 0.055, HZ1 - HZ0, east, 16.60, 0, cool, { cast: false, receive: false });
    /* high-bay tower crown cove (warm white) */
    const crownY = SH.hbEave - 0.06;
    bx(sg, 0.07, 0.06, HZ1 - HZ0 + 1.0, west, crownY, 0, warm, { cast: false, receive: false });
    bx(sg, SH.hbX1 - HX0, 0.06, 0.07, (SH.hbX1 + HX0) / 2, crownY, south, warm, { cast: false, receive: false });
    bx(sg, SH.hbX1 - HX0, 0.06, 0.07, (SH.hbX1 + HX0) / 2, crownY, north, warm, { cast: false, receive: false });
    bx(sg, 0.07, 0.06, HZ1 - HZ0, SH.hbX1 + 0.03, crownY, 0, warm, { cast: false, receive: false });
    /* vertical amber seam at the massing step + lit front corner of the
       high-bay volume, so the 6.8 m difference survives the distance. */
    bx(sg, 0.16, 7.30, 0.07, SH.hbX1 - 0.045, 20.35, south, amber, { cast: false, receive: false });
    bx(sg, 0.16, 7.30, 0.07, SH.hbX1 - 0.045, 20.35, north, amber, { cast: false, receive: false });

    /* loading-dock canopy bars + warm spill under each canopy */
    for (const d of AX.inboundDocks) {
      bx(sg, 5.0, 0.035, 0.11, WEST_FACE - 3.15, 5.30, d.z, warm, { cast: false, receive: false });
      const sp = glowSprite(sg, 0xffd2a0, 8.5, 0.26, TEX.glow);
      sp.position.set(WEST_FACE - 3.2, 4.80, d.z);
    }
    /* east outbound canopies receive the same under-canopy bar + spill */
    for (const d of AX.outboundDocks) {
      bx(sg, 4.8, 0.035, 0.11, EAST_FACE + 2.7, 5.44, d.z, warm, { cast: false, receive: false });
      const sp = glowSprite(sg, 0xffd2a0, 8.0, 0.24, TEX.glow);
      sp.position.set(EAST_FACE + 2.4, 4.95, d.z);
    }
    /* facade wall-wash fixtures at the base of the main and high-bay walls */
    for (const x of [-40, 6, 70]) {
      bx(sg, 0.34, 0.22, 0.30, x, 0.55, HZ1 + 0.78, MAT.machineDark, { cast: false });
      bx(sg, 0.22, 0.05, 0.16, x, 0.69, HZ1 + 0.80, warm, { cast: false, receive: false });
      const sp = glowSprite(sg, 0xffd4a4, 7.5, 0.15, TEX.glow);
      sp.position.set(x, 1.85, HZ1 + 1.05);
    }
    for (const z of [-30, -10, 10, 30]) {
      bx(sg, 0.30, 0.22, 0.34, HX0 - WALL_T - 0.28, 0.55, z, MAT.machineDark, { cast: false });
      bx(sg, 0.16, 0.05, 0.22, HX0 - WALL_T - 0.30, 0.69, z, warm, { cast: false, receive: false });
      const sp = glowSprite(sg, 0xffd4a4, 8.5, 0.15, TEX.glow);
      sp.position.set(HX0 - WALL_T - 0.75, 1.95, z);
    }
  }

  /* An open steel stair flight between two z/y stations. Treads are real
     boxes, stringers/rails follow the flight angle; no collision geometry. */
  function stairFlight(g, x0, x1, zA, zB, yA, yB) {
    const run = zB - zA, rise = yB - yA;
    const len = Math.hypot(run, rise), ang = Math.atan2(rise, run);
    const n = Math.max(6, Math.round(Math.abs(rise) / 0.22));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      bx(g, x1 - x0, 0.055, Math.abs(run) / n * 0.92, (x0 + x1) / 2,
        yA + rise * t, zA + run * t, B.steel, { cast: false });
    }
    for (const xx of [x0 + 0.06, x1 - 0.06]) {
      bx(g, 0.08, 0.22, len, xx, (yA + yB) / 2, (zA + zB) / 2, B.steel,
        { rotX: -ang, cast: false });
      bx(g, 0.055, 0.055, len, xx, (yA + yB) / 2 + 1.0, (zA + zB) / 2, B.steel,
        { rotX: -ang, cast: false });
      bx(g, 0.04, 0.04, len, xx, (yA + yB) / 2 + 0.55, (zA + zB) / 2, B.steel,
        { rotX: -ang, cast: false });
      for (const t of [0, 0.5, 1]) {
        bx(g, 0.055, 1.02, 0.055, xx, yA + rise * t + 0.51, zA + run * t,
          B.steel, { cast: false });
      }
    }
  }

  /* Current 2.0 retained the operations centre: a three-storey glazed wing on the south-east
     frontage, with a steel stair tower, roof terrace and a double-height
     lobby tied to the campus boulevard. */
  function buildOperationsCenter(g) {
    const x0 = 26, cx0 = 32, x1 = 64;
    const z0 = HZ1 + WALL_T, z1 = 49.7;
    const f2 = 4.20, f3 = 7.70, rf = 11.20;
    const zc = (z0 + z1) / 2;
    const gw = x1 - cx0;
    const coreW = cx0 - x0;

    /* solid service / circulation core on the west end */
    bx(g, coreW, rf, z1 - z0, (x0 + cx0) / 2, rf / 2, zc, MAT.machineDark,
      { receive: true });
    for (const z of [42.0, 44.7, 47.4]) {
      bx(g, 0.08, rf - 0.8, 0.18, x0 - 0.030, rf / 2, z, B.steel, { cast: false });
    }
    bx(g, coreW + 0.28, 0.18, z1 - z0 + 0.28, (x0 + cx0) / 2, rf + 0.09, zc, B.steel, { cast: false });
    for (const y of [f2, f3]) {
      bx(g, 0.06, 0.16, z1 - z0, x0 - 0.04, y, zc, B.steel, { cast: false });
    }
    signQuad(g, 17, 5.0, 1.35, x0 - 0.09, 6.6, zc, -PI / 2);

    /* floor plates + roof (lobby bay is double-height) */
    bx(g, 10.0, 0.22, z1 - z0, 37.0, f2 - 0.11, zc, B.steel, { cast: false, receive: true });
    bx(g, 10.0, 0.22, z1 - z0, 59.0, f2 - 0.11, zc, B.steel, { cast: false, receive: true });
    bx(g, gw, 0.22, z1 - z0, (cx0 + x1) / 2, f3 - 0.11, zc, B.steel, { cast: false, receive: true });
    bx(g, gw, 0.22, z1 - z0, (cx0 + x1) / 2, rf - 0.11, zc, B.steel, { cast: false, receive: true });

    /* curtain wall: transparent glass + dark steel grid on south and east */
    const gb = 0.25, gt = rf;
    plane(g, gw, gt - gb, (cx0 + x1) / 2, (gb + gt) / 2, z1 + 0.055, B.curtainGlass, {});
    plane(g, z1 - z0, gt - gb, x1 + 0.055, (gb + gt) / 2, zc, B.curtainGlass, { rotY: PI / 2 });
    bx(g, gw + 0.2, 0.26, 0.24, (cx0 + x1) / 2, 0.14, z1 + 0.08, MAT.concreteDark, { cast: false });
    bx(g, 0.24, 0.26, z1 - z0, x1 + 0.08, 0.14, zc, MAT.concreteDark, { cast: false });
    for (let x = cx0 + 1.8; x < x1; x += 2.4) {
      bx(g, 0.095, gt - gb, 0.105, x, (gb + gt) / 2, z1 + 0.13, B.steel, { cast: false });
    }
    for (let z = z0 + 1.5; z < z1; z += 2.25) {
      bx(g, 0.105, gt - gb, 0.095, x1 + 0.13, (gb + gt) / 2, z, B.steel, { cast: false });
    }
    for (const y of [0.32, f2, f3, rf]) {
      bx(g, gw + 0.1, 0.15, 0.18, (cx0 + x1) / 2, y, z1 + 0.16, MAT.machineDark, { cast: false });
      bx(g, 0.18, 0.15, z1 - z0, x1 + 0.16, y, zc, MAT.machineDark, { cast: false });
    }
    /* entrance portal, canopy and illuminated sign */
    for (const x of [41.8, 45.8, 50.0, 54.2]) {
      bx(g, 0.17, f2 + 0.15, 0.20, x, (f2 + 0.15) / 2, z1 + 0.24, MAT.machineDark, { cast: false });
    }
    bx(g, 12.8, 0.18, 0.20, 48.0, f2 + 0.10, z1 + 0.23, MAT.machineDark, { cast: false });
    bx(g, 18.0, 0.15, 2.25, 48.0, f2 + 0.05, z1 + 1.06, B.steel, { cast: false });
    bx(g, 16.6, 0.045, 0.13, 48.0, f2 - 0.06, z1 + 2.07, MAT.ledWarm, { cast: false, receive: false });
    for (const x of [39.6, 56.4]) {
      bx(g, 0.16, f2 - 0.1, 0.16, x, (f2 - 0.1) / 2, z1 + 1.95, B.steel, { cast: false });
      lineBetween(g, [x, f2 - 0.10, z1 + 0.35], [x, f2 - 0.03, z1 + 1.85], 0.032, MAT.galv);
    }
    bx(g, 9.2, 1.95, 0.16, 48.0, 5.52, z1 + 0.20, MAT.machineDark, { cast: false });
    signQuad(g, 17, 8.8, 1.67, 48.0, 5.52, z1 + 0.30, 0);

    /* interior floor furniture / ceiling light grids */
    const desk = (x, y, z, w) => {
      bx(g, w || 2.1, 0.075, 0.86, x, y + 0.78, z, MAT.machineWhite, { cast: false });
      for (const ox of [-w * 0.38, w * 0.38]) {
        bx(g, 0.08, 0.74, 0.72, x + ox, y + 0.40, z, B.steel, { cast: false });
      }
      bx(g, 0.55, 0.34, 0.045, x, y + 1.08, z - 0.14, MAT.machineDark, { cast: false });
      bx(g, 0.46, 0.28, 0.02, x, y + 1.08, z - 0.17, MAT.screen, { cast: false });
      bx(g, 0.42, 0.42, 0.36, x, y + 0.36, z + 0.72, MAT.machineDark, { cast: false });
    };
    for (const x of [34.6, 38.0]) desk(x, f2, 47.6, 2.0);
    for (const x of [57.0, 60.4]) desk(x, f2, 47.6, 2.0);
    for (const x of [34.4, 38.2, 42.0, 46.2, 50.4, 54.2, 58.0, 61.8]) desk(x, f3, 47.6, 2.2);
    /* ground floor reception + feature wall */
    bx(g, 8.6, 2.25, 0.22, 48.0, 1.30, z0 + 0.26, MAT.machineDark, { cast: false });
    for (const x of [45.0, 48.0, 51.0]) {
      bx(g, 2.2, 1.18, 0.04, x, 1.80, z0 + 0.40, MAT.screenAmber, { cast: false });
    }
    bx(g, 4.4, 0.95, 0.95, 48.0, 0.55, 44.6, MAT.machineWhite, { cast: false });
    bx(g, 4.0, 0.12, 0.10, 48.0, 1.12, 44.9, MAT.ledWarm, { cast: false });
    bx(g, 0.65, 0.44, 0.08, 48.0, 1.36, 44.72, MAT.screen, { cast: false });
    for (const x of [35.0, 40.0, 43.0, 46.0, 49.0, 52.0, 55.0, 60.0]) {
      bx(g, 2.4, 0.045, 0.13, x, 3.83, 44.5, MAT.ledWarm, { cast: false, receive: false });
      bx(g, 2.4, 0.045, 0.13, x, 7.33, 44.5, MAT.ledWarm, { cast: false, receive: false });
      bx(g, 2.4, 0.045, 0.13, x, 7.33, 42.1, MAT.ledWarm, { cast: false, receive: false });
      bx(g, 2.4, 0.045, 0.13, x, 10.83, 44.5, MAT.ledWarm, { cast: false, receive: false });
      bx(g, 2.4, 0.045, 0.13, x, 10.83, 42.1, MAT.ledWarm, { cast: false, receive: false });
    }
    for (const p of [[48, 3.0, 44.0, 11, 0.10], [48, 6.5, 44.0, 11, 0.08], [48, 9.4, 44.0, 11, 0.08]]) {
      const sp = glowSprite(g, 0xffd6aa, p[3], p[4], TEX.glow);
      sp.position.set(p[0], p[1], p[2]);
    }
    /* structural columns at the glazing line */
    for (const x of [32.2, 42.0, 54.0, 63.8]) {
      bx(g, 0.30, rf, 0.30, x, rf / 2, 48.9, B.steel, { cast: false });
    }

    /* roof terrace: pavers, glass balustrade, pergola + plant screen */
    planeXZ(g, gw, z1 - z0, (cx0 + x1) / 2, rf + 0.022, zc, MAT.concreteDark, { receive: true });
    for (let x = cx0 + 3; x < x1; x += 4.0) {
      planeXZ(g, 0.055, z1 - z0 - 0.4, x, rf + 0.032, zc, MAT.machineDark, { receive: false });
    }
    const railBase = rf + 0.08, railH = 1.12;
    const railX = (x, za, zb) => {
      plane(g, zb - za, railH, x, railBase + railH / 2, (za + zb) / 2, B.curtainGlass, { rotY: PI / 2 });
      bx(g, 0.055, 0.065, zb - za, x, railBase + railH, (za + zb) / 2, B.steel, { cast: false });
      for (let z = za; z <= zb + 0.01; z += 2.8) {
        bx(g, 0.06, railH, 0.06, x, railBase + railH / 2, z, B.steel, { cast: false });
      }
    };
    const railZ = (z, xa, xb) => {
      plane(g, xb - xa, railH, (xa + xb) / 2, railBase + railH / 2, z, B.curtainGlass, {});
      bx(g, xb - xa, 0.065, 0.055, (xa + xb) / 2, railBase + railH, z, B.steel, { cast: false });
      for (let x = xa; x <= xb + 0.01; x += 2.8) {
        bx(g, 0.06, railH, 0.06, x, railBase + railH / 2, z, B.steel, { cast: false });
      }
    };
    railZ(z1 - 0.10, cx0, x1);
    railZ(z0 + 0.10, cx0, 42.2);
    railX(cx0 + 0.08, z0, z1);
    railX(x1 - 0.08, 43.4, z1);
    railX(x1 - 0.08, z0, 42.2);
    /* pergola with rooftop PV over the east half of the terrace */
    for (const p of [[52.0, 42.4], [62.2, 42.4], [52.0, 48.3], [62.2, 48.3], [57.1, 42.4], [57.1, 48.3]]) {
      bx(g, 0.14, 2.75, 0.14, p[0], rf + 1.35, p[1], B.steel, { cast: false });
    }
    solarArray(g, 52.0, 62.2, 41.9, 48.8, rf + 2.72);
    for (const p of [[51.0, 48.5], [55.6, 48.5], [60.2, 48.5]]) {
      bx(g, 2.2, 0.08, 0.9, p[0], rf + 0.78, p[1], MAT.machineWhite, { cast: false });
      for (const ox of [-0.72, 0.72]) {
        bx(g, 0.38, 0.72, 0.38, p[0] + ox, rf + 0.40, p[1] - 0.55, MAT.machineDark, { cast: false });
        bx(g, 0.38, 0.72, 0.38, p[0] + ox, rf + 0.40, p[1] + 0.55, MAT.machineDark, { cast: false });
      }
    }
    bx(g, 18.0, 0.05, 0.12, 48.0, rf + 1.18, z1 - 0.18, MAT.ledWarm, { cast: false, receive: false });
    /* core roof plant and parapet */
    roofRTU(g, 29.0, 44.6, 3.3, 2.2, 1.15, rf);
    bx(g, coreW + 0.2, 0.28, 0.16, (x0 + cx0) / 2, rf + 0.24, z0 + 0.17, B.steel, { cast: false });
    bx(g, coreW + 0.2, 0.28, 0.16, (x0 + cx0) / 2, rf + 0.24, z1 - 0.17, B.steel, { cast: false });
    bx(g, 0.16, 0.28, z1 - z0, x0 + 0.08, rf + 0.24, zc, B.steel, { cast: false });
    bx(g, 0.16, 0.28, z1 - z0, cx0 + 0.02, rf + 0.24, zc, B.steel, { cast: false });

    /* external steel stair: ground -> floor 2 -> floor 3 -> roof terrace */
    const sx0 = x1 + 0.08, sx1 = x1 + 2.65;
    stairFlight(g, sx0, sx1, 49.1, 43.3, 0.18, f2);
    bx(g, sx1 - sx0, 0.10, 1.05, (sx0 + sx1) / 2, f2, 42.8, MAT.machineDark, { cast: false });
    stairFlight(g, sx0, sx1, 43.2, 49.1, f2, f3);
    bx(g, sx1 - sx0, 0.10, 1.05, (sx0 + sx1) / 2, f3, 49.2, MAT.machineDark, { cast: false });
    stairFlight(g, sx0, sx1, 49.1, 43.3, f3, rf);
    bx(g, sx1 - sx0, 0.10, 1.15, (sx0 + sx1) / 2, rf, 42.8, MAT.machineDark, { cast: false });
    for (const z of [42.55, 49.15]) {
      bx(g, 0.14, rf + 0.8, 0.14, sx1, (rf + 0.8) / 2, z, B.steel, { cast: false });
      bx(g, 0.14, rf + 0.8, 0.14, x1 + 0.10, (rf + 0.8) / 2, z, B.steel, { cast: false });
    }
    /* door portals to the stair landings */
    for (const p of [[f2, 42.8], [f3, 48.8]]) {
      bx(g, 0.16, 2.15, 0.13, x1 + 0.08, p[0] + 1.08, p[1] - 0.58, MAT.machineDark, { cast: false });
      bx(g, 0.16, 2.15, 0.13, x1 + 0.08, p[0] + 1.08, p[1] + 0.58, MAT.machineDark, { cast: false });
      bx(g, 0.16, 0.14, 1.3, x1 + 0.08, p[0] + 2.18, p[1], MAT.machineDark, { cast: false });
    }
    const spOffice = glowSprite(g, 0xffd2a0, 9.0, 0.18, TEX.glow);
    spOffice.position.set(48, f2 - 0.35, z1 + 1.2);
  }

  /* ---------- 2.0 campus frontage helpers (retained campus) ---------- */
  function parkedCar(g, x, z, mat) {
    const cg = new T.Group();
    cg.position.set(x, FY + 0.02, z);
    g.add(cg);
    bx(cg, 1.82, 0.46, 4.15, 0, 0.58, 0, mat, { cast: false });
    bx(cg, 1.55, 0.47, 2.10, 0, 1.03, -0.10, MAT.carGlass, { cast: false });
    bx(cg, 1.42, 0.075, 1.15, 0, 1.29, -0.20, mat, { cast: false });
    for (const sx of [-0.88, 0.88]) {
      for (const sz of [-1.30, 1.30]) {
        addCylinder(cg, 0.31, 0.31, 0.22, 12, sx, 0.32, sz, MAT.rubber, { rotZ: PI / 2, cast: false });
      }
    }
    bx(cg, 0.32, 0.13, 0.04, -0.55, 0.70, 2.09, MAT.ledWhite, { cast: false });
    bx(cg, 0.32, 0.13, 0.04, 0.55, 0.70, 2.09, MAT.ledWhite, { cast: false });
    bx(cg, 0.32, 0.10, 0.04, -0.55, 0.72, -2.09, MAT.ledRed, { cast: false });
    bx(cg, 0.32, 0.10, 0.04, 0.55, 0.72, -2.09, MAT.ledRed, { cast: false });
    bx(cg, 1.46, 0.07, 0.08, 0, 0.38, 2.06, B.steel, { cast: false });
    bx(cg, 1.46, 0.07, 0.08, 0, 0.38, -2.06, B.steel, { cast: false });
  }

  function campusLamp(g, x, z, armDx) {
    const h = 6.5;
    bxB(g, 0.32, 0.16, 0.32, x, FY, z, MAT.concreteDark, { cast: false });
    cylB(g, 0.09, 0.13, h, 10, x, FY, z, MAT.machineDark, { cast: false });
    lineBetween(g, [x, FY + h - 0.35, z], [x + armDx, FY + h - 0.08, z], 0.042, B.steel);
    bx(g, 0.82, 0.085, 0.19, x + armDx * 1.03, FY + h - 0.06, z, MAT.machineDark, { cast: false });
    bx(g, 0.56, 0.035, 0.11, x + armDx * 1.06, FY + h - 0.12, z, MAT.ledWhite, { cast: false, receive: false });
  }

  function solarCarport(g, x0, x1, z0, z1, postXs) {
    for (const x of postXs) {
      for (const z of [z0 + 0.38, z1 - 0.38]) {
        bx(g, 0.16, 4.72, 0.16, x, FY + 2.36, z, B.steel, { cast: false });
        bxB(g, 0.32, 0.10, 0.32, x, FY, z, MAT.concreteDark, { cast: false });
      }
      bx(g, 0.16, 0.16, z1 - z0 - 0.62, x, FY + 4.72, (z0 + z1) / 2, B.steel, { cast: false });
    }
    bx(g, x1 - x0, 0.16, 0.20, (x0 + x1) / 2, FY + 4.72, z0 + 0.38, B.steel, { cast: false });
    bx(g, x1 - x0, 0.16, 0.20, (x0 + x1) / 2, FY + 4.72, z1 - 0.38, B.steel, { cast: false });
    solarArray(g, x0 - 0.10, x1 + 0.10, z0 - 0.08, z1 + 0.08, FY + 4.96);
    bx(g, x1 - x0 - 0.6, 0.04, 0.08, (x0 + x1) / 2, FY + 4.62, z1 - 0.50, MAT.ledWarm, { cast: false, receive: false });
    bx(g, x1 - x0 + 0.2, 0.18, 0.10, (x0 + x1) / 2, FY + 4.80, z1 + 0.12, B.steel, { cast: false });
  }

  function parkingLot(g, x0, x1, z0, z1, signSlot, cars) {
    const nStart = x0 + 0.6;
    const bays = Math.floor((x1 - x0 - 1.2) / 2.6);
    const zN = z0 + 2.7, zS = z1 - 2.7;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    planeXZ(g, x1 - x0 + 1.0, z1 - z0 + 0.8, cx, FY + 0.030, cz, MAT.asphalt, { receive: true });
    for (let i = 0; i <= bays; i++) {
      const x = nStart + i * 2.6;
      for (const rz of [zN, zS]) {
        planeXZ(g, 0.085, 4.55, x, FY + 0.043, rz, MAT.machineWhite, { receive: false });
      }
    }
    for (const rz of [zN - 2.3, zN + 2.3, zS - 2.3, zS + 2.3]) {
      planeXZ(g, bays * 2.6, 0.085, nStart + bays * 1.3, FY + 0.043, rz, MAT.machineWhite, { receive: false });
    }
    for (let x = nStart + 1.3; x < nStart + bays * 2.6; x += 5.2) {
      planeXZ(g, 2.0, 0.075, x, FY + 0.043, (zN + zS) / 2, MAT.machineWhite, { receive: false });
    }
    const postXs = [];
    for (let i = 0; i <= bays; i += 4) postXs.push(nStart + i * 2.6);
    solarCarport(g, x0 - 0.1, x1 + 0.1, z0 - 0.35, zN + 2.65, postXs);
    solarCarport(g, x0 - 0.1, x1 + 0.1, zS - 2.65, z1 + 0.35, postXs);
    /* lot entrance sign on a slim galvanized post */
    const sx = x0 + 1.9, sz = z0 - 1.85;
    bxB(g, 0.42, 0.22, 0.42, sx, FY, sz, MAT.concreteDark, { cast: false });
    bx(g, 0.11, 3.5, 0.11, sx, FY + 1.75, sz, B.steel, { cast: false });
    bx(g, 2.9, 1.55, 0.12, sx, FY + 3.28, sz + 0.06, MAT.machineDark, { cast: false });
    signQuad(g, signSlot, 2.7, 1.35, sx, FY + 3.28, sz + 0.135, 0);
    for (const c of cars) {
      const [row, idx, mi] = c;
      parkedCar(g, nStart + (idx + 0.5) * 2.6, row === 0 ? zN + 0.08 : zS - 0.08,
        MAT.paintBody[mi % MAT.paintBody.length]);
    }
  }

  function barrierArm(g, px, pz, dir) {
    const arm = new T.Group();
    arm.position.set(px, FY + 1.02, pz);
    arm.rotation.z = dir * 1.08;
    g.add(arm);
    bx(arm, 4.6, 0.12, 0.12, dir * 2.3, 0, 0, MAT.yellow, { cast: false });
    for (let k = 0; k < 4; k++) {
      bx(arm, 0.34, 0.13, 0.13, dir * (0.5 + k * 1.15), 0, 0, MAT.machineDark, { cast: false });
    }
    bxB(g, 0.42, 1.06, 0.42, px, FY, pz, MAT.machineDark, { cast: false });
    bx(g, 0.50, 0.12, 0.50, px, FY + 1.10, pz, MAT.yellow, { cast: false });
  }

  function buildFrontCampus(g) {
    const zF = 92.0, gL = 42.0, gR = 54.0;
    /* extended campus ground; 2.5 m strip outside the fence frames the gate */
    bx(g, 224, 0.18, 29.6, 0, FY - 0.08, 79.7, B.apron, { cast: false, receive: true });
    bx(g, 36, 0.16, 13.4, 48, FY - 0.074, 98.9, B.apron, { cast: false, receive: true });
    /* outer fence: side extensions + new south run, broken by the main gate */
    fenceRun(g, -112, 62, -112, zF);
    fenceRun(g, 112, 62, 112, zF);
    fenceRun(g, -112, zF, gL, zF);
    fenceRun(g, gR, zF, 112, zF);
    bxB(g, gL + 112, 0.42, 0.28, (-112 + gL) / 2, FY, zF, MAT.concreteDark, { cast: false });
    bxB(g, 112 - gR, 0.42, 0.28, (gR + 112) / 2, FY, zF, MAT.concreteDark, { cast: false });

    /* central boulevard: gate -> service road, plus the public approach outside */
    planeXZ(g, 11, 36.2, 48, FY + 0.032, 74.1, MAT.asphalt, { receive: true });
    planeXZ(g, 11, 13.4, 48, FY + 0.020, 99.1, MAT.asphalt, { receive: true });
    for (const x of [42.7, 53.3]) {
      planeXZ(g, 0.14, 35.4, x, FY + 0.044, 74.2, MAT.machineWhite, { receive: false });
      planeXZ(g, 0.14, 13.0, x, FY + 0.034, 99.2, MAT.machineWhite, { receive: false });
    }
    for (let z = 58.4; z <= 89.4; z += 5.2) {
      planeXZ(g, 0.14, 2.4, 48, FY + 0.046, z, MAT.machineWhite, { receive: false });
    }
    for (let z = 94.0; z <= 104.0; z += 4.4) {
      planeXZ(g, 0.14, 2.1, 48, FY + 0.036, z, MAT.machineWhite, { receive: false });
    }
    /* zebra crossing from the office entrance to the boulevard */
    for (let z = 52.5; z <= 55.6; z += 0.72) {
      planeXZ(g, 9.6, 0.38, 48, FY + 0.048, z, MAT.machineWhite, { receive: false });
    }
    planeXZ(g, 9.7, 0.22, 48, FY + 0.048, 56.0, MAT.machineWhite, { receive: false });

    /* parking lots under solar canopies (visitor west, staff east) */
    parkingLot(g, -14.0, 39.5, 58.3, 76.9, 20, [
      [0, 2, 0], [0, 8, 4], [0, 15, 6], [1, 5, 2], [1, 13, 1], [1, 17, 5],
    ]);
    parkingLot(g, 57.5, 101.0, 58.3, 76.9, 21, [
      /* east lot north row: bays 0–3 are the 2.0 charging/delivery bays */
      [0, 0, 3], [0, 2, 1], [0, 3, 0], [0, 10, 7], [0, 14, 2], [1, 4, 6], [1, 10, 0], [1, 15, 4],
    ]);

    /* 2.0 supercharging / delivery row: the first four bays of the east
       staff row (x 58.1–68.5, z 58.6–63.2) under the existing solar carport.
       This is an exterior visual cue only — no charging station, pick proxy
       or KIT2 model is registered here (the EV module owns the interior test). */
    for (const x of [59.4, 62.0, 64.6, 67.2]) {
      /* teal EV bay threshold + slim DC fast-charge pedestal at each bay nose */
      planeXZ(g, 1.8, 0.10, x, FY + 0.047, 63.38, MAT.ledGreen, { receive: false });
      bxB(g, 0.34, 0.12, 0.34, x, FY, 63.55, MAT.concreteDark, { cast: false });
      bx(g, 0.25, 1.95, 0.22, x, FY + 1.10, 63.55, MAT.machineDark, { cast: false });
      bx(g, 0.32, 0.10, 0.28, x, FY + 2.13, 63.55, B.steel, { cast: false });
      plane(g, 0.22, 0.30, x, FY + 1.65, 63.66, MAT.screen, {});
      bx(g, 0.16, 0.045, 0.05, x, FY + 1.40, 63.675, MAT.ledGreen, { cast: false, receive: false });
      bx(g, 0.16, 0.32, 0.08, x + 0.20, FY + 1.34, 63.53, MAT.machineWhite, { cast: false });
      lineBetween(g, [x + 0.18, FY + 1.24, 63.55], [x + 0.32, FY + 0.78, 63.66], 0.022, MAT.rubber);
      lineBetween(g, [x + 0.32, FY + 0.78, 63.66], [x + 0.18, FY + 0.46, 63.82], 0.022, MAT.rubber);
    }
    /* illuminated charging / delivery pylon on the lot edge */
    bxB(g, 0.44, 0.22, 0.44, 66.3, FY, 56.3, MAT.concreteDark, { cast: false });
    bx(g, 0.11, 3.7, 0.11, 66.3, FY + 1.85, 56.3, B.steel, { cast: false });
    bx(g, 3.9, 1.9, 0.12, 66.3, FY + 3.34, 56.36, MAT.machineDark, { cast: false });
    signQuad(g, 24, 3.66, 1.72, 66.3, FY + 3.34, 56.43, 0);
    /* Large fascia board hung from the existing solar carport over the four
       charging bays so the 3.0 charging/delivery cue reads from the landing. */
    bx(g, 9.8, 2.0, 0.14, 63.3, FY + 4.35, 63.86, MAT.machineDark, { cast: false });
    signQuad(g, 24, 9.4, 1.85, 63.3, FY + 4.35, 63.95, 0);
    bx(g, 9.2, 0.05, 0.06, 63.3, FY + 3.34, 63.97, MAT.ledGreen, { cast: false, receive: false });
    bx(g, 9.2, 0.05, 0.06, 63.3, FY + 5.36, 63.97, MAT.ledGreen, { cast: false, receive: false });

    /* forecourt: pale concrete, twin reflecting basins and low light lines */
    planeXZ(g, 26.2, 14.0, 29.1, FY + 0.036, 84.7, B.apron, { receive: true });
    planeXZ(g, 26.2, 14.0, 66.9, FY + 0.036, 84.7, B.apron, { receive: true });
    for (const z of [78.0, 91.2]) {
      for (const xm of [29.1, 66.9]) {
        planeXZ(g, 26.2, 0.16, xm, FY + 0.048, z, MAT.concreteDark, { receive: false });
      }
    }
    for (const xx of [[24.5, 36.0], [60.0, 71.5]]) {
      const xa = xx[0], xb = xx[1], xm = (xa + xb) / 2;
      bxB(g, xb - xa, 0.36, 4.6, xm, FY, 83.4, MAT.concreteDark, { cast: false });
      planeXZ(g, xb - xa - 0.5, 4.1, xm, FY + 0.372, 83.4, MAT.glassDark, { receive: true });
      bx(g, xb - xa - 0.4, 0.045, 0.06, xm, FY + 0.40, 85.72, MAT.ledWarm, { cast: false, receive: false });
      for (const ox of [xa, xb]) {
        cylB(g, 0.12, 0.14, 0.86, 10, ox, FY, 86.1, MAT.machineDark, { cast: false });
        cylB(g, 0.125, 0.125, 0.09, 10, ox, FY + 0.68, 86.1, MAT.ledWarm, { cast: false, receive: false });
      }
    }
    /* boulevard lamps (two pairs in the forecourt, three pairs at the lots) */
    for (const z of [63, 71, 79, 87, 99]) {
      campusLamp(g, 41.1, z, 1.9);
      campusLamp(g, 54.9, z, -1.9);
    }

    /* main gate portal + illuminated campus board */
    for (const x of [41.65, 54.35]) {
      bxB(g, 0.95, 0.38, 1.35, x, FY, zF, MAT.concreteDark, { cast: false });
      bxB(g, 0.85, 7.55, 1.10, x, FY + 0.38, zF, B.steel, { cast: false });
      bx(g, 0.42, 5.1, 0.06, x - 0.20, FY + 4.0, zF + 0.59, MAT.machineDark, { cast: false });
      bx(g, 0.42, 5.1, 0.06, x + 0.20, FY + 4.0, zF + 0.59, MAT.machineDark, { cast: false });
      bx(g, 0.06, 4.2, 0.07, x, FY + 4.1, zF + 0.63, MAT.ledWarm, { cast: false, receive: false });
    }
    bx(g, 14.5, 0.62, 1.05, 48, FY + 7.32, zF, B.steel, { cast: false });
    bx(g, 12.4, 0.07, 0.10, 48, FY + 4.86, zF + 0.66, MAT.ledWarm, { cast: false, receive: false });
    bx(g, 11.7, 2.36, 0.20, 48, FY + 6.06, zF + 0.44, MAT.machineDark, { cast: false });
    signQuad(g, 18, 11.2, 2.12, 48, FY + 6.06, zF + 0.55, 0);

    /* glazed gatehouse, east of the opening */
    const hx0 = 55.2, hx1 = 60.6, hz0 = 88.3, hz1 = 91.7;
    const hcx = (hx0 + hx1) / 2, hcz = (hz0 + hz1) / 2;
    bxB(g, hx1 - hx0 + 1.3, 0.22, hz1 - hz0 + 1.2, hcx, FY, hcz, MAT.concreteDark, { cast: false });
    bxB(g, hx1 - hx0, 0.16, hz1 - hz0, hcx, FY + 0.22, hcz, MAT.machineDark, { cast: false });
    bxB(g, hx1 - hx0, 2.62, 0.14, hcx, FY + 0.38, hz0 + 0.07, MAT.machineDark, { cast: false });
    bxB(g, 0.14, 2.62, hz1 - hz0, hx1 - 0.07, FY + 0.38, hcz, MAT.machineDark, { cast: false });
    plane(g, hx1 - hx0 - 0.16, 2.56, hcx, FY + 1.70, hz1 - 0.02, B.curtainGlass, {});
    plane(g, hz1 - hz0 - 0.16, 2.56, hx0 + 0.02, FY + 1.70, hcz, B.curtainGlass, { rotY: -PI / 2 });
    for (const x of [hx0, hx1, hcx]) {
      for (const z of [hz0, hz1]) bx(g, 0.11, 2.8, 0.11, x, FY + 1.62, z, B.steel, { cast: false });
    }
    bxB(g, hx1 - hx0 + 1.5, 0.22, hz1 - hz0 + 1.5, hcx, FY + 2.84, hcz, B.steel, { cast: false });
    bx(g, hx1 - hx0 + 0.8, 0.07, 0.08, hcx, FY + 3.08, hz1 + 0.68, MAT.ledWarm, { cast: false, receive: false });
    bx(g, 1.9, 0.86, 0.62, hcx, FY + 0.82, hcz + 0.2, MAT.machineWhite, { cast: false });
    bx(g, 0.62, 0.42, 0.06, hcx, FY + 1.28, hcz - 0.16, MAT.screen, { cast: false });
    bx(g, 2.0, 0.05, 0.16, hcx, FY + 2.72, hcz, MAT.ledWarm, { cast: false, receive: false });
    bx(g, 3.0, 1.25, 0.16, hcx, FY + 3.28, hz1 + 0.82, MAT.machineDark, { cast: false });
    signQuad(g, 22, 2.8, 1.1, hcx, FY + 3.28, hz1 + 0.91, 0);
    /* two-lane boom barriers, shown raised for the night shift */
    barrierArm(g, 42.75, 90.65, 1);
    barrierArm(g, 53.25, 90.65, -1);
    for (const x of [39.5, 56.5]) {
      for (const z of [91.0]) {
        cylB(g, 0.12, 0.14, 0.92, 10, x, FY, z, MAT.machineDark, { cast: false });
        cylB(g, 0.125, 0.125, 0.09, 10, x, FY + 0.72, z, MAT.ledWarm, { cast: false, receive: false });
      }
    }

    /* upgraded loading-dock forecourt: fresh illuminated dock boards */
    for (const d of AX.inboundDocks) {
      bx(g, 0.18, 1.65, 3.0, WEST_FACE - 0.96, FY + 6.72, d.z, MAT.machineDark, { cast: false });
      signQuad(g, 9, 2.8, 1.35, WEST_FACE - 1.08, FY + 6.72, d.z, -PI / 2);
    }
    for (const d of AX.outboundDocks) {
      bx(g, 0.18, 1.65, 3.0, EAST_FACE + 0.96, FY + 6.72, d.z, MAT.machineDark, { cast: false });
      signQuad(g, 10, 2.8, 1.35, EAST_FACE + 1.08, FY + 6.72, d.z, PI / 2);
    }

    /* solar + storage hub east of the staff lot */
    bxB(g, 8.0, 0.16, 12.0, 105.0, FY, 66.8, MAT.concreteDark, { cast: false });
    for (const z of [63.5, 70.0]) {
      bxB(g, 2.7, 2.8, 6.0, 105.6, FY + 0.16, z, MAT.container, { cast: false });
      for (const oz of [-1.7, 0, 1.7]) {
        bx(g, 0.08, 2.0, 1.3, 104.22, FY + 1.55, z + oz, MAT.machineDark, { cast: false });
      }
      bx(g, 1.8, 0.16, 1.8, 105.6, FY + 3.06, z, MAT.machineDark, { cast: false });
      for (const oz of [-0.5, 0.5]) {
        cylB(g, 0.52, 0.52, 0.12, 12, 105.6, FY + 3.14, z + oz, MAT.galv, { cast: false });
      }
      bx(g, 0.07, 0.10, 1.4, 104.18, FY + 2.3, z, MAT.ledGreen, { cast: false, receive: false });
    }
    bx(g, 0.12, 2.8, 0.12, 102.3, FY + 1.4, 61.4, B.steel, { cast: false });
    signQuad(g, 14, 2.6, 1.30, 102.3, FY + 2.65, 61.46, 0);
  }

  function buildFullShell(parent) {
    const sg = new T.Group();
    sg.name = "building-full-shell";

    buildMainRoof(sg);
    buildHighBayVolume(sg);

    /* Main-hall south wall. The high-bay section is now the glass tower. */
    wallBandsX(sg, HZ1 + WALL_T / 2, WALL_T, 1, SH.hbX1, HX1, 0, SH.mainTop);

    /* External pilasters / downpipe rhythm break the long elevations. */
    for (const x of [-36, -24, -12, 0, 12, 24, 36, 48, 60, 72]) {
      facadePilasterX(sg, HZ1 + 0.04, x, 1.1, SH.mainTop - 0.1);
    }
    /* eave shadow line around the hall (above the window band) */
    bx(sg, 156.4, 0.16, 0.20, 0, SH.mainEave, HZ0 + 0.11, MAT.machineDark, { cast: false });
    bx(sg, 0.20, 0.16, 80.4, HX1 - 0.11, SH.mainEave, 0, MAT.machineDark, { cast: false });
    bx(sg, HX1 - SH.hbX1, 0.16, 0.20, (HX1 + SH.hbX1) / 2, SH.mainEave, HZ1 - 0.11, MAT.machineDark, { cast: false });
    bx(sg, 0.20, 0.16, 80.4, HX0 + 0.11, SH.mainEave, 0, MAT.machineDark, { cast: false });
    addWallRoofCaps(sg);
    /* Existing N/E walls stop at their old eave cap (16.12 m). Carry them
       up to the new parapet line so the main roof is fully contained. */
    wallBandsX(sg, HZ0 - WALL_T / 2, WALL_T, -1, SH.hbX1, HX1, 16.12, SH.mainTop);
    wallBandsZ(sg, HX1 + WALL_T / 2, WALL_T, 1, HZ0 - WALL_T, HZ1 + WALL_T, 16.12, SH.mainTop);
    /* Full-shell wayfinding: exterior boards use the same physical atlas. */
    signQuad(sg, 0, 8.0, 4.0, 10, 13.6, HZ1 + 0.58, 0);
    signQuad(sg, 1, 4.2, 2.1, -18, 6.3, HZ1 + 0.58, 0);
    /* 2.0 product billboard on the east half of the main fascia, clear of
       the pilasters at x=60/72 and above the operations-centre roof. */
    bx(sg, 6.9, 2.9, 0.16, 67.4, 13.5, HZ1 + 0.48, MAT.machineDark, { cast: false });
    signQuad(sg, 23, 6.6, 2.6, 67.4, 13.5, HZ1 + 0.58, 0);
    bx(sg, 6.0, 0.055, 0.06, 67.4, 12.08, HZ1 + 0.60, MAT.ledWarm, { cast: false, receive: false });

    buildOperationsCenter(sg);
    buildFrontCampus(sg);
    buildShellLighting(sg);

    sg.visible = false;
    mergeStatic(sg);
    parent.add(sg);
    return sg;
  }

  /* ============================================================
     7d · CLOSE ARCHITECTURE — services, safety and maintenance
     ------------------------------------------------------------
     These live in KIT2 close-range groups so the overview stays as
     clean as v1. Everything has a physical reason: cable routes,
     hydrant pans, access platforms, charging-bay kerbs, etc.
     ============================================================ */
  function closeArch(parent, name, maxDist, tags) {
    if (window.KIT2 && KIT2.closeGroup) {
      return KIT2.closeGroup(parent, name, { maxDist: maxDist, tags: tags || ["architecture"] });
    }
    const cg = new T.Group();
    cg.name = name;
    parent.add(cg);
    return cg;
  }

  function finishClose(cg) {
    cg.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh) return;
      o.castShadow = false;
      o.receiveShadow = true;
    });
    mergeStatic(cg);
    return cg;
  }

  function floorTrenchX(cg, x0, x1, z, width) {
    planeXZ(cg, x1 - x0, width, (x0 + x1) / 2, 0.034, z, MAT.steelDark, { receive: false });
    bx(cg, x1 - x0, 0.018, 0.045, (x0 + x1) / 2, 0.045, z - width / 2, MAT.galv, { cast: false, receive: false });
    bx(cg, x1 - x0, 0.018, 0.045, (x0 + x1) / 2, 0.045, z + width / 2, MAT.galv, { cast: false, receive: false });
    for (let x = x0 + 0.30; x < x1; x += 0.58) {
      bx(cg, 0.045, 0.024, width * 0.78, x, 0.047, z, MAT.galv, { cast: false, receive: false });
    }
  }

  function drainGrate(cg, x, z, w, d) {
    planeXZ(cg, w, d, x, 0.036, z, MAT.steelDark, { receive: false });
    for (let ox = -w / 2 + 0.10; ox < w / 2; ox += 0.16) {
      bx(cg, 0.035, 0.022, d * 0.84, x + ox, 0.047, z, MAT.galv, { cast: false, receive: false });
    }
    for (let oz = -d / 2 + 0.09; oz < d / 2; oz += 0.18) {
      bx(cg, w * 0.86, 0.022, 0.035, x, 0.048, z + oz, MAT.galv, { cast: false, receive: false });
    }
  }

  function bollardY(cg, x, z, h) {
    cylB(cg, 0.105, 0.125, h || 0.95, 10, x, 0, z, MAT.yellow, { cast: false });
    cylB(cg, 0.115, 0.115, 0.10, 10, x, 0.72, z, MAT.machineDark, { cast: false });
  }

  function northServiceRun(cg, x0, x1) {
    const zt = HZ0 + 0.43;
    /* galvanised cable tray on brackets */
    bx(cg, x1 - x0, 0.055, 0.44, (x0 + x1) / 2, 3.62, zt + 0.04, MAT.galv, { cast: false });
    bx(cg, x1 - x0, 0.14, 0.045, (x0 + x1) / 2, 3.70, zt + 0.24, MAT.galv, { cast: false });
    bx(cg, x1 - x0, 0.14, 0.045, (x0 + x1) / 2, 3.70, zt - 0.16, MAT.galv, { cast: false });
    for (let x = x0 + 1.0; x < x1; x += 3.0) {
      bx(cg, 0.06, 0.22, 0.36, x, 3.52, zt + 0.02, B.steel, { cast: false });
      lineBetween(cg, [x, 3.62, zt + 0.02], [x, 4.95, HZ0 + 0.10], 0.018, B.steel);
    }
    /* compressed-air header (galvanised) and a smaller fire-water main
       (safety orange) below the cable tray; drops are added per zone. */
    tubeX(cg, 0.058, x1 - x0, (x0 + x1) / 2, 4.42, zt - 0.02, MAT.galv, { cast: false });
    tubeX(cg, 0.075, x1 - x0, (x0 + x1) / 2, 4.82, zt + 0.16, MAT.orangeDeep, { cast: false });
    for (let x = x0 + 2.0; x < x1; x += 6.0) {
      bx(cg, 0.09, 0.20, 0.06, x, 4.62, HZ0 + 0.18, B.steel, { cast: false });
    }
  }

  function northServiceDrop(cg, x, yTop, valveY) {
    const z = HZ0 + 0.55;
    lineBetween(cg, [x, yTop, HZ0 + 0.41], [x, yTop, z], 0.052, MAT.galv);
    lineBetween(cg, [x, yTop, z], [x, valveY || 2.4, z], 0.052, MAT.galv);
    cylB(cg, 0.10, 0.10, 0.11, 10, x, (valveY || 2.4) - 0.06, z, MAT.orangeDeep, { cast: false });
    cylB(cg, 0.07, 0.07, 0.22, 8, x, (valveY || 2.4) + 0.12, z, MAT.galv, { cast: false });
  }

  function fireCabinetX(cg, x, y, z, facing) {
    /* wall-mounted extinguisher cabinet; facing = -1 for west wall, +1 east */
    bx(cg, 0.22, 0.72, 0.54, x, y, z, MAT.orangeDeep, { cast: false });
    bx(cg, 0.04, 0.48, 0.36, x + facing * 0.12, y + 0.04, z, MAT.machineWhite, { cast: false });
    bx(cg, 0.05, 0.10, 0.10, x + facing * 0.14, y + 0.26, z, MAT.ledRed, { cast: false });
    bx(cg, 0.26, 0.06, 0.60, x, y + 0.42, z, B.steel, { cast: false });
  }

  /* North-wall cabinets face south (+z); keep them off the X-facing helper. */
  function fireCabinetNorth(cg, x, y, z) {
    bx(cg, 0.54, 0.72, 0.22, x, y, z, MAT.orangeDeep, { cast: false });
    bx(cg, 0.36, 0.48, 0.04, x, y + 0.04, z + 0.12, MAT.machineWhite, { cast: false });
    bx(cg, 0.10, 0.10, 0.05, x, y + 0.26, z + 0.15, MAT.ledRed, { cast: false });
    bx(cg, 0.60, 0.06, 0.26, x, y + 0.42, z, B.steel, { cast: false });
  }

  function kerbRectXZ(cg, x0, x1, z0, z1, h, gapSide, baseY) {
    h = h || 0.11;
    const b = baseY || 0;
    const t = 0.14;
    bx(cg, x1 - x0, h, t, (x0 + x1) / 2, b + h / 2, z0, MAT.concreteDark, { cast: false });
    bx(cg, x1 - x0, h, t, (x0 + x1) / 2, b + h / 2, z1, MAT.concreteDark, { cast: false });
    if (gapSide !== "west") bx(cg, t, h, z1 - z0, x0, b + h / 2, (z0 + z1) / 2, MAT.concreteDark, { cast: false });
    if (gapSide !== "east") bx(cg, t, h, z1 - z0, x1, b + h / 2, (z0 + z1) / 2, MAT.concreteDark, { cast: false });
  }

  function safetyShower(cg, x, z) {
    planeXZ(cg, 1.5, 1.5, x, 0.040, z, B.haz, { receive: false });
    bx(cg, 0.10, 2.35, 0.10, x + 0.30, 1.175, z + 0.14, MAT.galv, { cast: false });
    lineBetween(cg, [x + 0.30, 2.25, z + 0.14], [x + 0.02, 2.16, z + 0.02], 0.045, MAT.galv);
    cylB(cg, 0.16, 0.22, 0.12, 12, x + 0.02, 2.13, z + 0.02, MAT.machineWhite, { cast: false });
    /* eye-wash bowl and pull rods */
    cylB(cg, 0.22, 0.18, 0.18, 12, x + 0.10, 0.82, z + 0.20, MAT.machineWhite, { cast: false });
    bx(cg, 0.32, 0.06, 0.32, x + 0.10, 0.80, z + 0.20, MAT.galv, { cast: false });
    bx(cg, 0.38, 0.05, 0.05, x + 0.10, 2.40, z + 0.60, MAT.orangeDeep, { cast: false });
    bx(cg, 0.05, 0.05, 0.38, x + 0.10, 2.22, z + 0.44, MAT.orangeDeep, { cast: false });
    bx(cg, 0.40, 0.10, 0.40, x + 0.10, 0.05, z + 0.20, MAT.yellow, { cast: false });
  }

  function roofCatwalk(cg) {
    const x0 = 21.0, x1 = 61.0, zc = -35.0, w = 1.15;
    const deckY = RY + 0.40;
    bx(cg, x1 - x0, 0.07, w, (x0 + x1) / 2, deckY, zc, MAT.galv, { cast: false });
    for (let x = x0 + 0.2; x < x1; x += 2.0) {
      bx(cg, 0.08, 0.11, w, x, deckY - 0.09, zc, B.steel, { cast: false });
    }
    for (const zz of [zc - w / 2, zc + w / 2]) {
      for (let x = x0; x <= x1; x += 2.5) {
        bx(cg, 0.055, 1.05, 0.055, x, deckY + 0.53, zz, B.steel, { cast: false });
      }
      bx(cg, x1 - x0, 0.055, 0.055, (x0 + x1) / 2, deckY + 1.06, zz, B.steel, { cast: false });
      bx(cg, x1 - x0, 0.04, 0.04, (x0 + x1) / 2, deckY + 0.58, zz, MAT.galv, { cast: false });
      for (let x = x0; x < x1; x += 4.0) {
        bx(cg, 1.0, 0.04, 0.04, x, deckY + 0.58, zz, MAT.galv, { cast: false });
      }
    }
    /* east-end access ladder from the hall floor */
    const lx = 61.55;
    for (const zz of [zc - 0.27, zc + 0.27]) {
      bx(cg, 0.07, 4.62, 0.07, lx, 2.31, zz, B.steel, { cast: false });
    }
    for (let y = 0.32; y < 4.58; y += 0.34) {
      bx(cg, 0.04, 0.04, 0.58, lx, y, zc, MAT.galv, { cast: false });
    }
    for (const y of [2.1, 3.4]) {
      const hoop = new T.TorusGeometry(0.37, 0.025, 5, 12, PI);
      const hm = new T.Mesh(hoop, MAT.galv);
      hm.rotation.set(0, 0, PI / 2);
      hm.position.set(lx, y, zc);
      hm.castShadow = false; hm.receiveShadow = false;
      cg.add(hm);
    }
    bx(cg, 0.70, 0.07, 1.15, 61.35, deckY - 0.02, zc, MAT.galv, { cast: false });
  }

  function compressedAirStation(cg) {
    const cx = 68.55, cz = -36.35;
    /* containment kerb and drip pan, deliberately open toward the aisle */
    bxB(cg, 5.3, 0.16, 2.8, cx, 0, cz, MAT.concreteDark, { cast: false });
    kerbRectXZ(cg, cx - 2.55, cx + 2.55, cz - 1.3, cz + 1.3, 0.10, "west", 0.16);
    floorTrenchX(cg, cx - 1.5, cx + 1.5, cz + 1.48, 0.25);
    /* vertical receiver */
    const rx = 66.55, rz = -36.55;
    bxB(cg, 1.5, 0.14, 1.5, rx, 0.16, rz, MAT.concreteDark, { cast: false });
    cylB(cg, 0.62, 0.68, 2.15, 18, rx, 0.30, rz, MAT.machineWhite, { receive: true });
    cylB(cg, 0.66, 0.66, 0.12, 18, rx, 2.45, rz, MAT.galv, { cast: false });
    cylB(cg, 0.20, 0.24, 0.28, 12, rx, 2.56, rz, MAT.machineDark, { cast: false });
    for (const lx of [rx - 0.45, rx + 0.45]) {
      for (const lz of [rz - 0.45, rz + 0.45]) {
        bx(cg, 0.14, 0.95, 0.14, lx, 0.48, lz, MAT.galv, { cast: false });
      }
    }
    bx(cg, 0.05, 0.22, 0.22, rx + 0.66, 1.6, rz, MAT.machineDark, { cast: false });
    /* compressor skid */
    const kx = 69.25, kz = -36.5;
    bxB(cg, 2.2, 0.20, 1.35, kx, 0.16, kz, MAT.machineGrey, { receive: true });
    bxB(cg, 2.05, 1.05, 1.20, kx, 0.36, kz, MAT.machineWhite, { receive: true });
    bx(cg, 2.10, 0.09, 1.25, kx, 1.46, kz, MAT.machineDark, { cast: false });
    for (let i = 0; i < 6; i++) bx(cg, 1.65, 0.045, 0.03, kx, 0.55 + i * 0.14, kz + 0.62, MAT.machineDark, { cast: false });
    cylB(cg, 0.22, 0.22, 0.10, 14, kx + 0.72, 1.50, kz, MAT.machineDark, { cast: false });
    /* dryer and control box */
    bxB(cg, 0.72, 1.30, 0.72, 70.65, 0.16, -36.30, MAT.machineGrey, { receive: true });
    bx(cg, 0.75, 0.08, 0.75, 70.65, 1.49, -36.30, MAT.machineDark, { cast: false });
    bx(cg, 0.38, 0.55, 0.20, 70.65, 1.05, -35.90, MAT.screen, { cast: false });
    /* branch from the north-wall compressed-air header */
    lineBetween(cg, [rx, 4.42, -39.59], [rx, 4.42, -38.35], 0.055, MAT.galv);
    lineBetween(cg, [rx, 4.42, -38.35], [rx, 2.72, -38.35], 0.055, MAT.galv);
    lineBetween(cg, [rx, 2.72, -38.35], [rx, 2.72, -36.55], 0.055, MAT.galv);
    lineBetween(cg, [rx, 2.72, -36.55], [rx, 2.30, -36.55], 0.055, MAT.galv);
    lineBetween(cg, [kx - 0.4, 1.35, -36.50], [kx - 0.4, 1.35, -37.10], 0.045, MAT.galv);
    lineBetween(cg, [kx - 0.4, 1.35, -37.10], [rx, 2.72, -37.10], 0.045, MAT.galv);
    lineBetween(cg, [70.65, 1.50, -36.30], [70.65, 2.50, -36.30], 0.04, MAT.galv);
    lineBetween(cg, [70.65, 2.50, -36.30], [70.65, 2.50, -38.35], 0.04, MAT.galv);
    /* safety bollards at the open corner */
    bollardY(cg, cx - 2.78, cz + 1.53);
    bollardY(cg, cx + 2.78, cz + 1.53);
    bollardY(cg, cx + 2.78, cz - 1.53);
    fireCabinetNorth(cg, 67.25, 1.30, -39.86);
  }

  function buildArchitecturalDetails(parent) {
    /* Z01 — cell/material high-bay service strip, AGV charging plate and rack-end protection */
    let cg = closeArch(parent, "arch-Z01", 135, ["architecture", "Z01", "services"]);
    northServiceRun(cg, -75.5, -51.0);
    fireCabinetX(cg, -77.80, 1.36, -30.0, 1);
    bollardY(cg, -77.34, 31.2);
    floorTrenchX(cg, -75.5, -51.2, -33.15, 0.28);
    drainGrate(cg, -51.0, -33.15, 0.55, 0.55);
    /* low charging-bay kerb, left open toward the AGV lane */
    kerbRectXZ(cg, -67.35, -63.45, -6.35, -3.65, 0.11, "east");
    bollardY(cg, -67.45, -6.45);
    bollardY(cg, -67.45, -3.55);
    finishClose(cg);

    /* Z02 — GIGA casting/stamping service trench, wall headers and drops
       (retained 2.0 press-line grid) */
    cg = closeArch(parent, "arch-Z02", 105, ["architecture", "Z02", "services"]);
    northServiceRun(cg, -47.0, -14.6);
    northServiceDrop(cg, -42.0, 4.42, 2.55);
    northServiceDrop(cg, -24.0, 4.42, 2.55);
    floorTrenchX(cg, -46.6, -13.6, -27.35, 0.32);
    drainGrate(cg, -13.35, -27.35, 0.58, 0.58);
    drainGrate(cg, -46.35, -27.35, 0.58, 0.58);
    bollardY(cg, -47.15, -25.2);
    bollardY(cg, -13.15, -25.2);
    finishClose(cg);

    /* Z03/Z04 — clean air / fire services, paint-area drain, safety station */
    cg = closeArch(parent, "arch-Z03Z04", 105, ["architecture", "Z03", "Z04", "safety"]);
    northServiceRun(cg, -14.0, 17.0);
    northServiceDrop(cg, -9.2, 4.42, 2.35);
    floorTrenchX(cg, -8.2, 12.5, -5.25, 0.30);
    drainGrate(cg, 12.8, -5.25, 0.60, 0.60);
    safetyShower(cg, -10.7, -30.4);
    bollardY(cg, -9.4, -5.96);
    bollardY(cg, 13.6, -5.96);
    fireCabinetNorth(cg, 17.10, 1.30, -39.86);
    finishClose(cg);

    /* Z06/Z07 — assembly-line cable trench, EOL safety and wall alarms.
       (These details follow the old assembly/EOL geometry, now Z06/Z07.) */
    cg = closeArch(parent, "arch-Z06Z07", 112, ["architecture", "Z06", "Z07", "services"]);
    floorTrenchX(cg, 18.4, 61.4, 20.00, 0.32);
    drainGrate(cg, 61.75, 20.00, 0.60, 0.60);
    fireCabinetNorth(cg, 62.55, 1.30, -39.86);
    bollardY(cg, 62.15, 17.4);
    bollardY(cg, 62.15, 22.6);
    bollardY(cg, 74.2, 5.3);
    bollardY(cg, 74.2, 26.7);
    finishClose(cg);

    /* Z08 support / site — support-block rooftop maintenance catwalk +
       compressed-air station (old Z07 support close group, renumbered). */
    cg = closeArch(parent, "arch-Z08", 120, ["architecture", "Z08", "support", "site", "services"]);
    roofCatwalk(cg);
    northServiceRun(cg, 61.4, 76.2);
    compressedAirStation(cg);
    fireCabinetX(cg, 61.32, 1.32, -30.3, 1);
    finishClose(cg);
  }

  function syncShellMode() {
    const full = SHELL_STATE.mode === "full";
    if (SHELL_GROUP) SHELL_GROUP.visible = full;
    if (CUT_GROUP) CUT_GROUP.visible = !full;
    if (window.KIT2) window.KIT2.shellMode = SHELL_STATE.mode;
    if (window.FACTORY_SHELL) {
      window.FACTORY_SHELL.mode = SHELL_STATE.mode;
      window.FACTORY_SHELL.group = SHELL_GROUP;
      window.FACTORY_SHELL.ready = SHELL_READY;
    }
  }

  function setShellMode(mode) {
    if (mode !== "full" && mode !== "cutaway") return SHELL_STATE.mode;
    SHELL_STATE.mode = mode;
    syncShellMode();
    return mode;
  }

  function registerShellModel(parent) {
    if (!window.KIT2 || !window.KIT2.registerModel) return;
    window.KIT2.registerModel({
      id: "BUILDING",
      zone: "SITE",
      title: "DF-01 2.0 · GIGA FACTORY · MODEL 3 纯电轿车 / complete factory shell",
      kind: "building",
      stationIds: [],
      group: parent,
      parts: {
        fullShell: SHELL_GROUP,
        cutawayShell: CUT_GROUP,
      },
      anchors: {
        exterior: SHELL_EXTERIOR_VIEW,
        mainRoofCenter: { x: 15.25, y: SH.roofTop, z: 0 },
        highBayRoofCenter: { x: -63, y: SH.hbRoofTop, z: 0 },
        highBayEave: { x: -63, y: SH.hbEave, z: 0 },
        sawtoothRidge: { x: 15.25, y: SH.roofTop + 2.80, z: 0 },
        operationsCenter: { x: 45, y: 6.2, z: 45 },
        mainGate: { x: 48, y: 4.0, z: 92 },
        solarCanopy: { x: 12.75, y: 5.1, z: 67.6 },
        model3Billboard: { x: 67.4, y: 13.5, z: 40.6 },
        superchargingDelivery: { x: 63.3, y: 3.2, z: 61.0 },
      },
      tags: ["building", "shell", "full-envelope", "high-bay", "architecture", "2.0", "giga-factory", "model-3"],
    });
  }

  window.FACTORY_SHELL = {
    mode: SHELL_STATE.mode,
    group: SHELL_GROUP,
    exteriorView: SHELL_EXTERIOR_VIEW,
    ready: SHELL_READY,
    getMode: function () { return SHELL_STATE.mode; },
    setMode: function (mode) { return setShellMode(mode); },
    toggle: function () {
      return setShellMode(SHELL_STATE.mode === "full" ? "cutaway" : "full");
    },
  };

  /* ============================================================
     8 · PICK PROXIES + ANIMATION + BUILD
     ============================================================ */
  function buildPicks(g) {
    for (const z of ZONES) {
      /* Z08 is hidden support: keep its rooms/data, but do not expose it as
         a production-zone pick proxy or HUD target in 3.0. */
      if (z.id === "Z08") continue;
      const cx = (z.x0 + z.x1) / 2, cz = (z.z0 + z.z1) / 2;
      addPickProxy(g, {
        kind: "zone", id: z.id, title: z.zh, zone: z.id,
        anchor: { x: cx, y: 2, z: cz },
      }, z.x1 - z.x0 - 1.2, 0.9, z.z1 - z.z0 - 1.2, cx, 1.2, cz);
    }

    /* one cheap tick: breathe the few glow sprites (no allocations) */
    addTick((t) => {
      for (let i = 0; i < PULSES.length; i++) {
        const p = PULSES[i];
        p.s.material.opacity = p.base + p.amp * Math.sin(t * p.f + p.ph);
      }
    });
  }

  window.buildBuilding = function () {
    if (!TEX.concrete) { buildTextures(); buildMaterials(); }
    if (!B.floor) makeMats();

    const g = new T.Group();
    g.name = "building";
    scene.add(g);

    CUT_GROUP = new T.Group();
    CUT_GROUP.name = "building-cutaway-shell";
    g.add(CUT_GROUP);

    buildFloor(g);
    buildShell(g, CUT_GROUP);
    buildRooms(g);
    buildExterior(g);
    buildUtilityYard(g);
    buildPicks(g);

    /* shadow budget: only big volumes cast; greebles and glow surfaces never do */
    const NO_CAST = [B.apron, B.floor, B.signs, B.haz, B.fence, B.gravel, B.window,
      MAT.galv, MAT.ledWarm, MAT.ledWhite, MAT.ledAmber, MAT.ledGreen,
      MAT.screen, MAT.screenAmber, MAT.glassClear, MAT.glassDark,
      MAT.rubber, MAT.yellow, MAT.orangeDeep, MAT.machineDark,
      MAT.machineWhite, MAT.cardboard, MAT.asphalt];
    g.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh) return;
      if (NO_CAST.indexOf(o.material) >= 0) o.castShadow = false;
    });

    /* The sectioned walls are merged on their own so they can be removed
       as a single unit in full-shell mode. */
    mergeStatic(CUT_GROUP);
    CUT_GROUP.traverse((o) => { if (o.isMesh) o.userData.noMerge = true; });
    mergeStatic(g);

    SHELL_GROUP = buildFullShell(g);
    buildArchitecturalDetails(g);
    SHELL_READY = true;
    registerShellModel(g);
    syncShellMode();
    const api = window.FACTORY_SHELL;
    if (api) {
      api.group = SHELL_GROUP;
      api.ready = true;
      api.mode = SHELL_STATE.mode;
    }
    return g;
  };
})();
