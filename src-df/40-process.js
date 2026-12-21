/* ============================================================
   40 · process — MODEL 2.0 / DF-01 2.0
   Z02 一体化压铸与冲压 GIGA CASTING & STAMPING
   Z03 压铸车身焊装 BODY-IN-WHITE
   Z04 MODEL 3 涂装车间 PAINT SHOP · overhead body conveyor
   stations: GP-01/GP-02 giga casting cells · ST-01 compact stamping line
             XF-01 casting transfer/trim · WB-01..04 weld cell groups
             PT-01 paint booth · OV-01 oven
   Close-range hero detail lives in merged KIT2.closeGroup containers built
   after mergeStatic(ST); Z03/Z04 retain the 2.0 rounded robots and paint
   equipment while their signs, titles, fixtures and castings move to 3.0.
   ============================================================ */
(function () {
  "use strict";

  const PI2 = PI * 0.5;
  const ROOT = new T.Group();
  const ST = new T.Group();
  ROOT.add(ST);

  /* ---------------- scratch (never allocate in ticks) ---------------- */
  const _m0 = new T.Matrix4();
  const _m1 = new T.Matrix4();
  const _m2 = new T.Matrix4();
  const _v0 = new T.Vector3();
  const _v1 = new T.Vector3();
  const _q0 = new T.Quaternion();
  const _e0 = new T.Euler();
  const _c0 = new T.Color();
  const _zAxis = new T.Vector3(0, 0, 1);
  const _yAxis = new T.Vector3(0, 1, 0);
  const _xAxis = new T.Vector3(1, 0, 0);

  /* ---------------- static geometry helpers ---------------- */
  function b(w, h, d, x, y, z, mat, o) { return addBox(ST, w, h, d, x, y, z, mat, o); }
  function bb(w, h, d, x, by, z, mat, o) { return addBoxBase(ST, w, h, d, x, by, z, mat, o); }
  function cyb(rt, rb, h, seg, x, by, z, mat, o) { return addCylinderBase(ST, rt, rb, h, seg, x, by, z, mat, o); }
  function cyc(rt, rb, h, seg, x, y, z, mat, o) { return addCylinder(ST, rt, rb, h, seg, x, y, z, mat, o); }
  function xz(w, d, x, y, z, mat, o) { return addPlaneXZ(ST, w, d, x, y, z, mat, o); }
  function pl(w, h, x, y, z, mat, o) { return addPlane(ST, w, h, x, y, z, mat, o); }

  function beam(a, c, w, h, mat, o) {
    const dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2];
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len < 1e-4) return null;
    const m = new T.Mesh(new T.BoxGeometry(w, h, len), mat);
    m.position.set((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2);
    _v0.set(dx / len, dy / len, dz / len);
    m.quaternion.setFromUnitVectors(_zAxis, _v0);
    m.castShadow = o && o.cast === false ? false : true;
    m.receiveShadow = true;
    ST.add(m);
    return m;
  }

  function hazardBand(cx, cz, len, width, alongX, y) {
    const yy = y === undefined ? 0.014 : y;
    const g = new T.PlaneGeometry(len, width);
    const uv = g.attributes.uv;
    const reps = Math.max(2, Math.round(len / 0.62));
    const vrep = Math.max(0.6, width / 0.62);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * reps, uv.getY(i) * vrep);
    _m0.makeRotationX(-PI2);
    if (!alongX) { _m1.makeRotationY(PI2); _m0.premultiply(_m1); }
    g.applyMatrix4(_m0);
    const m = new T.Mesh(g, M_HAZ);
    m.position.set(cx, yy, cz);
    m.castShadow = false; m.receiveShadow = true;
    ST.add(m);
    return m;
  }

  function floorLine(x0, z0, x1, z1, width, mat, yy) {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.sqrt(dx * dx + dz * dz);
    if (len < 0.05) return null;
    return b(len, 0.016, width, (x0 + x1) / 2, yy === undefined ? 0.011 : yy, (z0 + z1) / 2, mat,
      { cast: false, rotY: Math.atan2(-dz, dx) });
  }

  /* ---------------- instanced helpers ---------------- */
  function geoBox(w, h, d, x, y, z, rx, ry, rz) {
    const g = new T.BoxGeometry(w, h, d);
    if (rx || ry || rz) { _e0.set(rx || 0, ry || 0, rz || 0); _m0.makeRotationFromEuler(_e0); g.applyMatrix4(_m0); }
    if (x || y || z) g.translate(x || 0, y || 0, z || 0);
    return g;
  }
  function geoCyl(rt, rb, h, seg, x, y, z, rx, ry, rz) {
    const g = new T.CylinderGeometry(rt, rb, h, seg || 10);
    if (rx || ry || rz) { _e0.set(rx || 0, ry || 0, rz || 0); _m0.makeRotationFromEuler(_e0); g.applyMatrix4(_m0); }
    if (x || y || z) g.translate(x || 0, y || 0, z || 0);
    return g;
  }
  function geoMerge(list) { return mergeGeoms(list); }

  function inst(geo, mat, n, o) {
    const im = new T.InstancedMesh(geo, mat, n);
    im.castShadow = o && o.cast === false ? false : true;
    im.receiveShadow = true;
    im.instanceMatrix.setUsage(T.DynamicDrawUsage);
    im.frustumCulled = false;
    ROOT.add(im);
    return im;
  }

  /* ============================================================
     MODEL 2.0 · vertex-coloured close-detail helpers
     ------------------------------------------------------------
     Hero close-up additions are authored as coloured primitive
     batches and merged by material inside each KIT2 closeGroup.
     They are built after the original static merge, so the legacy
     merged geometry and its draw-call footprint stay untouched.
     ============================================================ */
  const C2 = {
    steel: 0xb3b9bd, steelDark: 0x4a5057, galv: 0x9aa1a5,
    machine: 0x8f959a, machineDark: 0x30353a, machineWhite: 0xd6d1c5,
    orange: 0xd95c1e, orangeDeep: 0xa8431a, yellow: 0xe2a92b,
    black: 0x1a1c1e, rubber: 0x141516, concrete: 0x7f7a70,
    concreteLight: 0xb2ada1, screen: 0x324d5c, red: 0xd8402c,
    green: 0x86c9a2, amber: 0xf0a13c, paper: 0xd8d5cc,
    ledWhite: 0xfff2d8, ledAmber: 0xf0a13c, filter: 0xc7c3b8, insulation: 0xbfb6a4, pipeBlue: 0x3f6b8c,
    pipeGreen: 0x4f7c69, water: 0x7fa2ad, glassTint: 0x5b7079,
  };

  let D_METAL = null, D_MATTE = null;
  const _detailColor = new T.Color();
  const _dA = new T.Vector3(), _dB = new T.Vector3(), _dDir = new T.Vector3();
  const _dUp = new T.Vector3(0, 1, 0);

  function tintGeo(g, hex) {
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    _detailColor.setHex(hex === undefined ? 0xffffff : hex);
    for (let i = 0; i < n; i++) {
      col[i * 3] = _detailColor.r;
      col[i * 3 + 1] = _detailColor.g;
      col[i * 3 + 2] = _detailColor.b;
    }
    g.setAttribute("color", new T.BufferAttribute(col, 3));
    return g;
  }

  function hoseGeo(pts, r, tubular, radial) {
    const v = [];
    for (let i = 0; i < pts.length; i++) v.push(new T.Vector3(pts[i][0], pts[i][1], pts[i][2]));
    const curve = new T.CatmullRomCurve3(v, false, "catmullrom", 0.25);
    return new T.TubeGeometry(curve, tubular || 12, r || 0.03, radial || 5, false);
  }

  /* 2.0 primary-form helpers: oval cast columns and free-space limbs. */
  function ovalColumn(parent, rt, rb, h, seg, sx, sz, x, baseY, z, mat) {
    const g = new T.CylinderGeometry(rt, rb, h, seg, 1, false);
    const m = new T.Mesh(g, mat);
    m.position.set(x, baseY + h / 2, z);
    m.scale.set(sx, 1, sz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /* Tapered limb from a to c (radius aRA at a, aRB at c). */
  function limbGeo(a, c, rA, rB, seg) {
    const dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) return null;
    const g = new T.CylinderGeometry(rB, rA, len, seg || 16, 1, false);
    const q = new T.Quaternion().setFromUnitVectors(_dUp, new T.Vector3(dx / len, dy / len, dz / len));
    g.applyQuaternion(q);
    g.translate((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2);
    return g;
  }

  function ensureDetailMats() {
    if (D_METAL) return;
    D_METAL = new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.4, metalness: 0.62, envMapIntensity: 0.92,
    });
    D_MATTE = new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.74, metalness: 0.12, envMapIntensity: 0.68,
    });
  }

  function kindMaterial(kind) {
    switch (kind) {
      case "metal": return D_METAL;
      case "led": return MAT.ledWhite;
      case "ledAmber": return MAT.ledAmber;
      case "ledRed": return MAT.ledRed;
      case "glass": return MAT.glassClear;
      case "oven": return M_OVEN_GLOW;
      case "booth": return M_BOOTH_LIGHT;
      case "screen": return MAT.screen;
      default: return D_MATTE;
    }
  }

  function addDetailMesh(parent, geo, mat, x, y, z, o) {
    if (mat && mat.vertexColors && !geo.attributes.color) tintGeo(geo, 0xffffff);
    const m = new T.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (o) {
      if (o.rx) m.rotation.x = o.rx;
      if (o.ry) m.rotation.y = o.ry;
      if (o.rz) m.rotation.z = o.rz;
    }
    // close-only details receive shadows but do not add shadow-map draws.
    m.castShadow = !!(o && o.cast);
    m.receiveShadow = !(o && o.receive === false);
    parent.add(m);
    return m;
  }

  function dBox(parent, w, h, d, x, y, z, hex, kind, o) {
    const mat = kindMaterial(kind || "matte");
    const geo = new T.BoxGeometry(w, h, d);
    if (mat && mat.vertexColors) tintGeo(geo, hex);
    return addDetailMesh(parent, geo, mat, x, y, z, o);
  }

  function dCyl(parent, rt, rb, h, seg, x, y, z, hex, kind, o) {
    const mat = kindMaterial(kind || "metal");
    const geo = new T.CylinderGeometry(rt, rb, h, seg || 10);
    if (mat && mat.vertexColors) tintGeo(geo, hex);
    return addDetailMesh(parent, geo, mat, x, y, z, o);
  }

  function dLine(parent, a, c, r, hex, kind, seg) {
    const mat = kindMaterial(kind || "metal");
    _dA.set(a[0], a[1], a[2]); _dB.set(c[0], c[1], c[2]);
    _dDir.subVectors(_dB, _dA);
    const len = _dDir.length();
    if (len < 0.01) return null;
    const geo = new T.CylinderGeometry(r, r, len, seg || 6);
    if (mat && mat.vertexColors) tintGeo(geo, hex);
    const m = addDetailMesh(parent, geo, mat, (_dA.x + _dB.x) / 2, (_dA.y + _dB.y) / 2, (_dA.z + _dB.z) / 2);
    m.quaternion.setFromUnitVectors(_dUp, _dDir.normalize());
    return m;
  }

  function dHose(parent, pts, r, hex, kind, tubular, radial) {
    const mat = kindMaterial(kind || "matte");
    const geo = hoseGeo(pts, r, tubular, radial);
    if (mat && mat.vertexColors) tintGeo(geo, hex);
    // hoseGeo() bakes absolute points into the vertices; the mesh stays at origin.
    return addDetailMesh(parent, geo, mat, 0, 0, 0, { receive: true });
  }

  function dTorus(parent, radius, tube, rseg, tseg, x, y, z, hex, kind, o) {
    const mat = kindMaterial(kind || "metal");
    const geo = new T.TorusGeometry(radius, tube, rseg || 6, tseg || 16);
    if (mat && mat.vertexColors) tintGeo(geo, hex);
    return addDetailMesh(parent, geo, mat, x, y, z, o);
  }

  function dRailing(parent, x0, z0, x1, z1, y, hex) {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
    if (len < 0.2) return;
    const n = Math.max(1, Math.round(len / 0.95));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      dBox(parent, 0.055, 1.05, 0.055, x0 + dx * t, y + 0.525, z0 + dz * t, hex, "metal", { receive: false });
    }
    dLine(parent, [x0, y + 1.08, z0], [x1, y + 1.08, z1], 0.034, hex, "metal", 7);
    dLine(parent, [x0, y + 0.56, z0], [x1, y + 0.56, z1], 0.023, hex, "metal", 6);
  }

  function dLadder(parent, x, z, y0, y1, width, hex, cage) {
    const w = width || 0.5;
    for (const sx of [-0.5, 0.5]) dBox(parent, 0.06, y1 - y0, 0.06, x + sx * w, (y0 + y1) / 2, z, hex, "metal", { receive: false });
    const n = Math.max(2, Math.floor((y1 - y0) / 0.3));
    for (let i = 1; i < n; i++) {
      const yy = y0 + i * (y1 - y0) / n;
      dLine(parent, [x - w / 2, yy, z], [x + w / 2, yy, z], 0.022, C2.steel, "metal", 5);
    }
    if (cage) {
      for (const sx of [-0.72, 0.72]) dLine(parent, [x + sx * w, y0 + 2.3, z - 0.38], [x + sx * w, y1, z - 0.38], 0.022, hex, "metal", 5);
      for (let yy = y0 + 2.6; yy < y1; yy += 1.3) {
        dLine(parent, [x - 0.72 * w, yy, z - 0.38], [x + 0.72 * w, yy, z - 0.38], 0.025, hex, "metal", 5);
      }
    }
  }

  function dGrate(parent, w, d, x, z, y, frameHex, slatHex) {
    dBox(parent, w, 0.045, d, x, y, z, frameHex, "metal");
    const n = Math.max(3, Math.round(w / 0.17));
    for (let i = 0; i < n; i++) {
      dBox(parent, 0.055, 0.02, d * 0.9, x - w / 2 + (i + 0.5) * w / n, y + 0.03, z, slatHex, "metal", { receive: false });
    }
  }

  function dStripe(parent, len, width, x, y, z, alongX, hexA, hexB) {
    const n = Math.max(2, Math.round(len / 0.34));
    for (let i = 0; i < n; i++) {
      const t = -len / 2 + (i + 0.5) * len / n;
      dBox(parent, alongX ? len / n - 0.025 : width, 0.012, alongX ? width : len / n - 0.025,
        alongX ? x + t : x, y, alongX ? z : z + t, (i & 1) ? hexA : hexB, "matte", { receive: false });
    }
  }

  /* ---------------- materials ---------------- */
  let M_SIGN = null, M_BOOTH_LIGHT = null, M_OVEN_GLOW = null, M_OIL = null, M_HAZ = null;
  let SIGN_TEX = null;
  const SIGN_W = 2048, SIGN_H = 1024;
  const SCELL = {};

  function makeMaterials() {
    M_OIL = new T.MeshStandardMaterial({
      map: TEX.oilStain, transparent: true, opacity: 0.8, depthWrite: false,
      roughness: 0.92, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -1,
    });
    const hzTex = canvasTexture(128, 128, (ctx, w, h) => {
      ctx.fillStyle = "#e2a92b"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#202226"; ctx.lineWidth = 26;
      for (let i = -h; i < w + h; i += 64) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke(); }
    });
    M_HAZ = new T.MeshStandardMaterial({
      map: hzTex, roughness: 0.62, metalness: 0.08,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    M_BOOTH_LIGHT = new T.MeshStandardMaterial({
      color: 0x1b1712, emissive: 0xffe9c2, emissiveIntensity: 2.3, roughness: 0.5, metalness: 0.05,
    });
    M_OVEN_GLOW = new T.MeshStandardMaterial({
      color: 0x24150a, emissive: 0xf2a73b, emissiveIntensity: 2.6, roughness: 0.5, metalness: 0.0,
    });
  }

  function oil(x, z, s, r, yy) {
    const m = addPlaneXZ(ST, s, s, x, yy === undefined ? 0.022 : yy, z, M_OIL, { receive: true, rotY: r || 0 });
    m.castShadow = false; m.renderOrder = 1;
    return m;
  }

  /* ---------------- sign atlas ---------------- */
  function buildSignAtlas() {
    const defs = [
      ["giga", 0, 0, 1024, 256, "一体化压铸与冲压", "GIGA CASTING & STAMPING · Z02 2.0", 1],
      ["body", 1024, 0, 1024, 256, "焊装车间 · BODY SHOP", "GIGA CASTING + STAMPING BIW · Z03 2.0", 1],
      ["paint", 0, 256, 1024, 256, "涂装车间 · PAINT SHOP", "MODEL 3 PAINT · Z04 · BOOTH / OVEN / AHU 2.0", 1],
      ["conv", 1024, 256, 1024, 256, "车身输送 · CONVEYOR", "→ FINAL ASSEMBLY · Z06 · MODEL 3", 1],
    ];
    const tags = [
      "GP-01|后地板压铸机", "GP-02|前端压铸机", "ST-01|紧凑冲压线", "XF-01|搬运/去毛刺",
      "WB-01|压铸 BIW 焊装", "WB-02|压铸 BIW 焊装", "WB-03|压铸 BIW 焊装", "WB-04|压铸 BIW 焊装",
      "WB-05|压铸 BIW 焊装", "WB-06|压铸 BIW 焊装", "WB-07|压铸 BIW 焊装", "WB-08|压铸 BIW 焊装",
      "PT-01|Model 3 涂装", "OV-01|Model 3 烘干", "Z03|压铸车身焊装",
      "REAR|后地板压铸", "FRONT|前端压铸", "STAMP|冲压覆盖件",
    ];
    for (let i = 0; i < tags.length; i++) {
      const col = i % 8, row = (i / 8) | 0;
      const parts = tags[i].split("|");
      defs.push(["tag_" + parts[0], col * 256, 512 + row * 128, 256, 128, parts[0], parts[1], 0]);
    }
    const tex = canvasTexture(SIGN_W, SIGN_H, (ctx, w, h) => {
      ctx.fillStyle = "#111417"; ctx.fillRect(0, 0, w, h);
      for (const d of defs) {
        const key = d[0], x = d[1], y = d[2], cw = d[3], ch = d[4], title = d[5], sub = d[6], wide = d[7];
        ctx.fillStyle = "#1a1e21"; ctx.fillRect(x + 3, y + 3, cw - 6, ch - 6);
        ctx.strokeStyle = wide ? "rgba(242,167,59,0.62)" : "rgba(242,167,59,0.42)";
        ctx.lineWidth = wide ? 4 : 3;
        ctx.strokeRect(x + 9, y + 9, cw - 18, ch - 18);
        ctx.fillStyle = "rgba(242,167,59,0.85)";
        ctx.fillRect(x + 9, y + 9, wide ? 10 : 7, ch - 18);
        ctx.textBaseline = "middle";
        if (wide) {
          ctx.fillStyle = "#ece7dd";
          ctx.font = "600 " + Math.round(ch * 0.36) + "px 'Bahnschrift','Microsoft YaHei UI','Segoe UI',sans-serif";
          ctx.fillText(title, x + cw * 0.055, y + ch * 0.40);
          ctx.fillStyle = "rgba(242,167,59,0.88)";
          ctx.font = "500 " + Math.round(ch * 0.155) + "px 'Cascadia Mono',Consolas,monospace";
          ctx.fillText(sub, x + cw * 0.057, y + ch * 0.75);
        } else {
          ctx.fillStyle = "#ece7dd";
          ctx.font = "600 " + Math.round(ch * 0.44) + "px 'Bahnschrift','Microsoft YaHei UI','Segoe UI',sans-serif";
          ctx.fillText(title, x + cw * 0.09, y + ch * 0.40);
          ctx.fillStyle = "rgba(242,167,59,0.85)";
          ctx.font = "500 " + Math.round(ch * 0.25) + "px 'Microsoft YaHei UI','Segoe UI',sans-serif";
          ctx.fillText(sub, x + cw * 0.09, y + ch * 0.74);
        }
        SCELL[key] = { x: x, y: y, w: cw, h: ch };
      }
    });
    SIGN_TEX = tex;
    M_SIGN = new T.MeshStandardMaterial({
      map: tex, roughness: 0.52, metalness: 0.14,
      emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.4,
    });
  }

  function signPlane(key, w, h, x, y, z, rotY) {
    const c = SCELL[key];
    if (!c) return null;
    const g = new T.PlaneGeometry(w, h);
    const uv = g.attributes.uv;
    const u0 = c.x / SIGN_W, u1 = (c.x + c.w) / SIGN_W;
    const v1 = 1 - c.y / SIGN_H, v0 = 1 - (c.y + c.h) / SIGN_H;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    const m = new T.Mesh(g, M_SIGN);
    m.position.set(x, y, z);
    if (rotY) m.rotation.y = rotY;
    m.castShadow = false; m.receiveShadow = false;
    ST.add(m);
    return m;
  }

  function signBoard(key, w, h, x, y, z, rotY) {
    const r = rotY || 0;
    b(w + 0.12, h + 0.12, 0.09, x, y, z, MAT.machineDark, { cast: false, rotY: r });
    signPlane(key, w, h, x + Math.sin(r) * 0.055, y, z + Math.cos(r) * 0.055, r);
  }

  /* ---------------- stations / beacons ---------------- */
  const STATIONS = [];
  function regStation(id, zone, name, kind, bx, by, bz, cycle) {
    const st = SIM.registerStation({
      id: id, zone: zone, name: name, kind: kind, cycle: cycle || SIM.takt,
      beacon: { x: bx, y: by, z: bz },
    });
    STATIONS.push(st);
    return st;
  }

  function beaconPost(x, baseY, z, h) {
    const hh = h === undefined ? 0.24 : h;
    cyb(0.11, 0.13, 0.05, 8, x, baseY, z, MAT.galv, { cast: false });
    cyb(0.055, 0.075, hh, 8, x, baseY + 0.05, z, MAT.machineDark, { cast: false });
  }

  let BEACON_MESH = null;
  const BEACON_STATE = [];
  let GLOW_GEO = null, GLOW_MAT = null, GLOW_PTS = null, GLOW_COL = null, GLOW_POS = null;
  let FLASH_BASE = 0;
  const ROBOTS = [];
  const FLASH_N = 8;

  function initBeaconVisuals() {
    const n = STATIONS.length;
    const geo = new T.SphereGeometry(0.085, 8, 6);
    const mat = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    BEACON_MESH = new T.InstancedMesh(geo, mat, n);
    BEACON_MESH.frustumCulled = false;
    BEACON_MESH.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    ROOT.add(BEACON_MESH);
    for (let i = 0; i < n; i++) {
      const st = STATIONS[i];
      BEACON_STATE[i] = "";
      _c0.set(0x9ed6b4);
      BEACON_MESH.setColorAt(i, _c0);
    }

    // one additive points cloud: station beacons + weld flashes
    const total = n + FLASH_N;
    GLOW_POS = new Float32Array(total * 3);
    GLOW_COL = new Float32Array(total * 3);
    for (let i = 0; i < n; i++) {
      GLOW_POS[i * 3] = STATIONS[i].beacon.x;
      GLOW_POS[i * 3 + 1] = STATIONS[i].beacon.y;
      GLOW_POS[i * 3 + 2] = STATIONS[i].beacon.z;
    }
    FLASH_BASE = n;
    for (let i = 0; i < FLASH_N; i++) GLOW_POS[(n + i) * 3 + 1] = -999;
    GLOW_GEO = new T.BufferGeometry();
    GLOW_GEO.setAttribute("position", new T.BufferAttribute(GLOW_POS, 3).setUsage(T.DynamicDrawUsage));
    GLOW_GEO.setAttribute("color", new T.BufferAttribute(GLOW_COL, 3).setUsage(T.DynamicDrawUsage));
    GLOW_MAT = new T.PointsMaterial({
      size: 1.5, map: TEX.glow, vertexColors: true, transparent: true,
      blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
    });
    GLOW_PTS = new T.Points(GLOW_GEO, GLOW_MAT);
    GLOW_PTS.frustumCulled = false;
    ROOT.add(GLOW_PTS);
  }

  const _beaconCol = { run: 0x9ed6b4, idle: 0xf2a73b, down: 0xff5638 };
  function updateBeacons() {
    let dirty = false;
    for (let i = 0; i < STATIONS.length; i++) {
      const st = STATIONS[i];
      if (BEACON_STATE[i] === st.state) continue;
      BEACON_STATE[i] = st.state;
      dirty = true;
      const hex = _beaconCol[st.state] || 0x9ed6b4;
      _c0.set(hex);
      BEACON_MESH.setColorAt(i, _c0);
      _c0.set(hex);
      GLOW_COL[i * 3] = _c0.r * 1.5; GLOW_COL[i * 3 + 1] = _c0.g * 1.5; GLOW_COL[i * 3 + 2] = _c0.b * 1.5;
    }
    if (dirty) {
      if (BEACON_MESH.instanceColor) BEACON_MESH.instanceColor.needsUpdate = true;
      GLOW_GEO.attributes.color.needsUpdate = true;
    }
  }

  /* ---------------- weld sparks ---------------- */
  const SPARK_MAX = 160;
  const spPos = new Float32Array(SPARK_MAX * 3);
  const spCol = new Float32Array(SPARK_MAX * 3);
  const spVel = new Float32Array(SPARK_MAX * 3);
  const spLife = new Float32Array(SPARK_MAX);
  let spHead = 0, spGeo = null, spPts = null;

  function initSparks() {
    for (let i = 0; i < SPARK_MAX; i++) spPos[i * 3 + 1] = -999;
    spGeo = new T.BufferGeometry();
    spGeo.setAttribute("position", new T.BufferAttribute(spPos, 3).setUsage(T.DynamicDrawUsage));
    spGeo.setAttribute("color", new T.BufferAttribute(spCol, 3).setUsage(T.DynamicDrawUsage));
    const mat = new T.PointsMaterial({
      size: 0.16, map: TEX.glowTight, vertexColors: true, transparent: true,
      blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
    });
    spPts = new T.Points(spGeo, mat);
    spPts.frustumCulled = false;
    ROOT.add(spPts);
  }

  function spawnSparks(x, y, z, n, power) {
    for (let k = 0; k < n; k++) {
      const i = spHead; spHead = (spHead + 1) % SPARK_MAX;
      spPos[i * 3] = x; spPos[i * 3 + 1] = y; spPos[i * 3 + 2] = z;
      spVel[i * 3] = rand(-1.7, 1.7); spVel[i * 3 + 1] = rand(0.4, 3.4); spVel[i * 3 + 2] = rand(-1.7, 1.7);
      spLife[i] = rand(0.22, 0.55);
      const pw = (power || 1) * 1.5;
      spCol[i * 3] = pw; spCol[i * 3 + 1] = pw * 0.68; spCol[i * 3 + 2] = pw * 0.26;
    }
  }

  function tickSparks(dt) {
    let any = false;
    for (let i = 0; i < SPARK_MAX; i++) {
      if (spLife[i] <= 0) continue;
      any = true;
      spLife[i] -= dt;
      if (spLife[i] <= 0) { spPos[i * 3 + 1] = -999; continue; }
      spVel[i * 3 + 1] -= 8.0 * dt;
      spPos[i * 3] += spVel[i * 3] * dt;
      spPos[i * 3 + 1] += spVel[i * 3 + 1] * dt;
      spPos[i * 3 + 2] += spVel[i * 3 + 2] * dt;
      const f = Math.min(1, spLife[i] * 2.6);
      spCol[i * 3] = 1.7 * f; spCol[i * 3 + 1] = 1.05 * f; spCol[i * 3 + 2] = 0.38 * f;
    }
    if (any) {
      spGeo.attributes.position.needsUpdate = true;
      spGeo.attributes.color.needsUpdate = true;
    }
  }

  /* ---------------- spinners (coil drum, fans) ---------------- */
  const SPIN = [];
  let SPIN_INST = null;
  const SPIN_GEO = () => geoMerge([
    geoCyl(0.1, 0.1, 0.22, 8, 0, 0, 0),
    geoBox(0.14, 0.04, 0.9, 0, 0, 0.42),
    geoBox(0.14, 0.04, 0.9, 0, 0, -0.42),
    geoBox(0.9, 0.04, 0.14, 0.42, 0, 0),
    geoBox(0.9, 0.04, 0.14, -0.42, 0, 0),
  ]);

  function initSpinners() {
    if (!SPIN.length) return;
    SPIN_INST = inst(SPIN_GEO(), MAT.galv, SPIN.length, { cast: false });
    for (let i = 0; i < SPIN.length; i++) {
      const s = SPIN[i];
      _m0.makeRotationY(0);
      _m1.makeRotationX(s.axis === "x" ? PI2 : s.axis === "z" ? PI2 : 0);
      _m0.premultiply(_m1);
      _m0.setPosition(s.x, s.y, s.z);
      SPIN_INST.setMatrixAt(i, _m0);
    }
  }

  function tickSpinners(t) {
    if (!SPIN_INST) return;
    for (let i = 0; i < SPIN.length; i++) {
      const s = SPIN[i];
      const ang = (s.phase || 0) + t * (s.speed || 2);
      _m0.makeRotationY(ang);
      if (s.axis === "x") { _m1.makeRotationX(PI2); _m0.premultiply(_m1); }
      else if (s.axis === "z") { _m1.makeRotationX(PI2); _m0.premultiply(_m1); }
      _m0.setPosition(s.x, s.y, s.z);
      SPIN_INST.setMatrixAt(i, _m0);
    }
    SPIN_INST.instanceMatrix.needsUpdate = true;
  }

  /* ============================================================
     Z02 · GIGA CASTING & STAMPING — MODEL 2.0
     Two giga casting cells (rear underbody / front structure),
     one compact three-press stamping line and the XF-01 casting
     transfer + trim corridor. Replaces the 2.0 four-press line.
     ============================================================ */
  const GP_X = [-41.3, -30.1];
  const GP_HW = 5.0;
  const GP_Z0 = -30.7, GP_Z1 = -19.2;
  const GP_MOVE_CLOSED_Z = -25.4, GP_MOVE_OPEN_Z = -27.0;
  const GP_ST = [];
  const GP_PHASE = [0.12, 0.58];
  let GP_MOVE_INST = null;

  const ST_X = -19.2;
  const ST_Z0 = -30.6, ST_Z1 = -8.8;
  const ST_PRESS_Z = [-26.2, -21.5, -16.8];
  const ST_PHASE = [0.08, 0.40, 0.72];
  const ST_SLIDE_UP = 4.35, ST_SLIDE_DOWN = 2.86;
  let ST_SLIDE_INST = null, ST_ST = null;

  const XF_RAIL_Z = -16.6;
  const XF_RAIL_Y = 10.28;
  const XF_POST_X = [-46.1, -24.8];
  const XF_TRIM_X = [-40.6, -30.6];
  const XF_FIX_Z = -15.8;
  const XF_SHUTTLE_REST = [-40.6, -30.6];
  let XF_SHUTTLE_INST = null, XF_ST = null, XF_PHASE = 0;

  /* ---------------- Z02 2.0 floor + foundry slab ---------------- */
  function buildZ02Floor() {
    const x0 = -46.7, x1 = -14.2, z0 = -31.8, z1 = -7.3;
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const tex = canvasTexture(512, 512, (ctx, W, H) => {
      ctx.fillStyle = "#3a4043"; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 140; i++) {
        const px = (i * 193 + 47) % W, py = (i * 97 + 31) % H, r = 18 + (i * 37) % 54;
        const gr = ctx.createRadialGradient(px, py, 0, px, py, r);
        gr.addColorStop(0, i % 3 === 0 ? "rgba(108,116,120,0.20)" : "rgba(18,22,24,0.26)");
        gr.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = gr; ctx.fillRect(px - r, py - r, r * 2, r * 2);
      }
      ctx.strokeStyle = "rgba(15,18,20,0.55)"; ctx.lineWidth = 4;
      for (let k = 0; k <= 4; k++) {
        const p = k * W / 4;
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(W, p); ctx.stroke();
      }
      ctx.strokeStyle = "rgba(130,138,142,0.16)"; ctx.lineWidth = 1;
      for (let k = 0; k <= 4; k++) {
        const p = k * W / 4;
        ctx.beginPath(); ctx.moveTo(p + 3, 0); ctx.lineTo(p + 3, H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, p + 3); ctx.lineTo(W, p + 3); ctx.stroke();
      }
    });
    tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(12, 9); tex.anisotropy = 8;
    const mat = new T.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.78, metalness: 0.06, envMapIntensity: 0.42 });
    xz(w, d, cx, 0.064, cz, mat, { receive: true });
    // steel edge channels around the foundry slab (also covers the legacy 2.0 floor trench art)
    b(w, 0.05, 0.18, cx, 0.072, z0, MAT.steelDark, { cast: false });
    b(w, 0.05, 0.18, cx, 0.072, z1, MAT.steelDark, { cast: false });
    b(0.18, 0.05, d, x0, 0.072, cz, MAT.steelDark, { cast: false });
    b(0.18, 0.05, d, x1, 0.072, cz, MAT.steelDark, { cast: false });
    // 2.0 bay lines / hazard bands (painted above the foundry slab)
    floorLine(-46.2, -8.2, -25.2, -8.2, 0.11, MAT.yellow, 0.076);
    floorLine(-23.3, -30.4, -23.3, -8.2, 0.10, MAT.yellow, 0.076);
    floorLine(-15.1, -30.4, -15.1, -8.2, 0.10, MAT.yellow, 0.076);
    floorLine(-46.2, -30.9, -25.2, -30.9, 0.09, MAT.machineWhite, 0.076);
    hazardBand(-35.6, -18.85, 20.6, 0.26, true, 0.079);
    hazardBand(-19.2, -9.35, 6.5, 0.22, true, 0.079);
    hazardBand(-19.2, -30.25, 6.5, 0.22, true, 0.079);
    floorLine(-46.2, -18.0, -25.2, -18.0, 0.06, MAT.machineWhite, 0.076);
    floorLine(-25.2, -18.0, -25.2, -8.2, 0.06, MAT.machineWhite, 0.076);
    // coolant / oil traces on the foundry slab
    oil(-44.2, -21.0, 2.0, 0.6, 0.080); oil(-39.2, -10.6, 1.4, 1.9, 0.080);
    oil(-31.4, -10.3, 1.8, 0.4, 0.080); oil(-26.5, -18.9, 1.2, 2.4, 0.080); oil(-18.9, -13.3, 1.5, 0.8, 0.080);
  }

  function buildZ02FloorText() {
    const tex = canvasTexture(2048, 512, (ctx, W, H) => {
      ctx.clearRect(0, 0, W, H);
      const panels = [
        { x: 0, title: "GIGA CASTING", sub: "一体化压铸 · REAR & FRONT STRUCTURE" },
        { x: 1024, title: "STAMPING", sub: "紧凑冲压线 · CLOSURES & BODY PANELS" },
      ];
      for (const p of panels) {
        ctx.fillStyle = "rgba(238,232,218,0.86)";
        ctx.font = "800 124px 'Bahnschrift','Microsoft YaHei UI','Segoe UI',sans-serif";
        ctx.textBaseline = "middle";
        ctx.fillText(p.title, p.x + 76, 196);
        ctx.fillStyle = "rgba(242,167,59,0.90)";
        ctx.font = "600 38px 'Microsoft YaHei UI','Segoe UI',sans-serif";
        ctx.fillText(p.sub, p.x + 80, 360);
      }
    });
    const mat = new T.MeshStandardMaterial({
      map: tex, transparent: true, roughness: 0.72, metalness: 0.04, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, opacity: 0.92,
    });
    const add = (x, z, w, d, u0, u1) => {
      const g = new T.PlaneGeometry(w, d);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), uv.getY(i));
      g.rotateX(-PI2); g.translate(x, 0.084, z);
      const m = new T.Mesh(g, mat);
      m.castShadow = false; m.receiveShadow = true;
      ST.add(m);
    };
    add(-35.0, -9.15, 7.6, 1.75, 0, 0.5);
    add(-19.05, -8.12, 5.0, 1.25, 0.5, 1);
  }

  /* ---------------- giga castings + casting robots ---------------- */
  function rearCastingGeo() {
    return geoMerge([
      geoBox(2.3, 0.14, 1.52, 0, 0.07, 0),
      geoBox(2.18, 0.16, 0.14, 0, 0.2, 0.68), geoBox(2.18, 0.16, 0.14, 0, 0.2, -0.68),
      geoBox(0.18, 0.16, 1.48, -1.02, 0.2, 0), geoBox(0.18, 0.16, 1.48, 1.02, 0.2, 0),
      geoBox(0.14, 0.13, 1.38, -0.55, 0.2, 0), geoBox(0.14, 0.13, 1.38, -0.1, 0.2, 0), geoBox(0.14, 0.13, 1.38, 0.35, 0.2, 0),
      geoCyl(0.22, 0.28, 0.55, 14, -0.62, 0.55, 0.52), geoCyl(0.22, 0.28, 0.55, 14, -0.62, 0.55, -0.52),
      geoBox(0.4, 0.1, 0.44, -0.62, 0.85, 0.52), geoBox(0.4, 0.1, 0.44, -0.62, 0.85, -0.52),
      geoBox(0.32, 0.26, 1.5, -1.16, 0.42, 0), geoBox(0.24, 0.2, 1.4, 0.86, 0.35, 0),
      geoCyl(0.1, 0.12, 0.16, 10, 0.8, 0.46, 0.55), geoCyl(0.1, 0.12, 0.16, 10, 0.8, 0.46, -0.55),
    ]);
  }
  function frontCastingGeo() {
    return geoMerge([
      geoBox(1.95, 0.14, 1.36, 0, 0.07, 0),
      geoBox(1.85, 0.16, 0.14, 0, 0.2, 0.58), geoBox(1.85, 0.16, 0.14, 0, 0.2, -0.58),
      geoBox(0.18, 0.16, 1.32, -0.82, 0.2, 0), geoBox(0.16, 0.16, 1.28, 0.78, 0.2, 0),
      geoBox(0.13, 0.12, 1.22, -0.28, 0.19, 0), geoBox(0.13, 0.12, 1.22, 0.25, 0.19, 0),
      geoCyl(0.2, 0.26, 0.58, 14, 0.46, 0.56, 0.46), geoCyl(0.2, 0.26, 0.58, 14, 0.46, 0.56, -0.46),
      geoBox(0.36, 0.1, 0.4, 0.46, 0.87, 0.46), geoBox(0.36, 0.1, 0.4, 0.46, 0.87, -0.46),
      geoBox(0.26, 0.22, 1.32, -0.82, 0.36, 0), geoBox(0.22, 0.18, 1.2, 0.72, 0.32, 0),
      geoCyl(0.09, 0.11, 0.16, 10, 0.72, 0.44, 0.5), geoCyl(0.09, 0.11, 0.16, 10, 0.72, 0.44, -0.5),
    ]);
  }
  function addStaticCasting(kind, x, y, z, rotY) {
    const m = new T.Mesh(kind === "rear" ? rearCastingGeo() : frontCastingGeo(), MAT.machineGrey);
    m.position.set(x, y, z); m.rotation.y = rotY || 0;
    m.castShadow = true; m.receiveShadow = true;
    ST.add(m);
    return m;
  }

  /* 2.0 casting-handling robot: static pose built from rounded castings. */
  function castingRobotGeo(kind) {
    const gs = [];
    const add = (g, hex) => { tintGeo(g, hex); gs.push(g); return g; };
    const OR = C2.orange, OD = C2.orangeDeep, DK = C2.steelDark, SL = C2.steel, BK = C2.black, MC = C2.machine;
    // pedestal and yaw turret
    add(geoCyl(0.6, 0.68, 0.2, 20, 0, 0.1, 0), DK);
    add(geoCyl(0.5, 0.58, 0.12, 20, 0, 0.2, 0), SL);
    add(geoCyl(0.36, 0.47, 0.58, 20, 0, 0.54, 0), OR);
    add(geoCyl(0.32, 0.37, 0.12, 18, 0, 0.86, 0), OD);
    // joints: shoulder, elbow, wrist (arm reaches local +X)
    const J1 = [0.08, 1.62, 0], J2 = [1.22, 3.02, 0.12], J3 = [2.42, 3.55, 0.3];
    // shoulder housing across Z
    add(geoCyl(0.36, 0.38, 0.86, 20, J1[0], J1[1], J1[2], PI2, 0, 0), DK);
    add(geoCyl(0.22, 0.24, 0.08, 16, J1[0], J1[1], J1[2] + 0.46, PI2, 0, 0), OR);
    add(geoCyl(0.22, 0.24, 0.08, 16, J1[0], J1[1], J1[2] - 0.46, PI2, 0, 0), OR);
    add(geoCyl(0.14, 0.15, 0.06, 14, J1[0], J1[1], J1[2] + 0.51, PI2, 0, 0), SL);
    add(limbGeo([0.12, 1.84, 0.02], [1.1, 2.84, 0.1], 0.3, 0.22, 18), OR);
    // elbow joint
    add(geoCyl(0.24, 0.26, 0.66, 18, J2[0], J2[1], J2[2], PI2, 0, 0), DK);
    add(geoCyl(0.15, 0.16, 0.08, 14, J2[0], J2[1], J2[2] + 0.36, PI2, 0, 0), OR);
    add(geoCyl(0.15, 0.16, 0.08, 14, J2[0], J2[1], J2[2] - 0.36, PI2, 0, 0), OR);
    add(geoCyl(0.12, 0.14, 0.34, 14, 1.02, 2.82, -0.24, PI2, 0, 0), DK);
    add(geoCyl(0.1, 0.1, 0.07, 12, 1.02, 2.82, -0.44, PI2, 0, 0), SL);
    // upper arm
    add(limbGeo([1.32, 2.92, 0.15], [2.3, 3.46, 0.27], 0.22, 0.14, 18), OR);
    // wrist drum
    add(geoCyl(0.15, 0.16, 0.46, 16, J3[0], J3[1], J3[2], PI2, 0, 0), DK);
    add(geoCyl(0.1, 0.11, 0.08, 12, J3[0], J3[1], J3[2] + 0.26, PI2, 0, 0), SL);
    add(geoCyl(0.1, 0.11, 0.08, 12, J3[0], J3[1], J3[2] - 0.26, PI2, 0, 0), SL);
    add(limbGeo([2.36, 3.55, 0.28], [2.82, 3.42, 0.44], 0.13, 0.09, 14), DK);
    if (kind === "trim") {
      add(geoCyl(0.13, 0.15, 0.42, 16, 2.92, 3.36, 0.48), DK);
      add(geoCyl(0.08, 0.1, 0.16, 14, 2.92, 3.6, 0.48), SL);
      add(geoCyl(0.22, 0.22, 0.06, 18, 2.92, 3.16, 0.48), MC);
      add(geoCyl(0.17, 0.17, 0.08, 16, 2.92, 3.08, 0.48), DK);
    } else {
      add(geoBox(0.9, 0.12, 0.7, 2.95, 3.32, 0.46), DK);
      add(geoCyl(0.26, 0.3, 0.18, 14, 2.95, 3.18, 0.46), OD);
      for (const dx of [-0.3, 0.3]) for (const dz of [-0.22, 0.22]) add(geoCyl(0.09, 0.11, 0.16, 10, 2.95 + dx, 3.08, 0.46 + dz), DK);
    }
    // dress-pack hoses
    add(hoseGeo([[0.25, 1.2, -0.3], [0.4, 1.9, -0.42], [1.05, 2.7, -0.4], [1.35, 3.1, -0.28], [2.1, 3.35, -0.15], [2.4, 3.52, 0.05]], 0.045, 14, 5), BK);
    add(hoseGeo([[0.18, 1.3, -0.25], [0.32, 2.0, -0.34], [0.95, 2.8, -0.32], [1.3, 3.2, -0.2], [2.0, 3.45, -0.06], [2.35, 3.58, 0.1]], 0.028, 14, 5), BK);
    add(hoseGeo([[0.38, 1.15, 0.3], [0.45, 1.9, 0.38], [1.04, 2.7, 0.34], [1.36, 3.12, 0.24], [2.08, 3.38, 0.14], [2.4, 3.52, 0.22]], 0.022, 12, 5), C2.pipeBlue);
    return geoMerge(gs);
  }
  function addCastingRobot(x, z, yaw, kind, baseY, scale) {
    const m = new T.Mesh(castingRobotGeo(kind), D_MATTE);
    m.position.set(x, baseY, z); m.rotation.y = yaw; m.scale.setScalar(scale || 1);
    m.castShadow = true; m.receiveShadow = true;
    ST.add(m);
    return m;
  }

  /* ---------------- animated giga moving platen / die half ---------------- */
  function buildGigaMovingGeo() {
    const gs = [];
    const add = (g, hex) => { tintGeo(g, hex); gs.push(g); return g; };
    // main moving platen slab (z-thickness 0.8)
    add(geoBox(6.3, 7.2, 0.8, 0, 4.6, 0), C2.machineGrey);
    add(geoBox(6.5, 0.55, 0.95, 0, 1.1, 0), C2.steelDark);
    add(geoBox(6.5, 0.55, 0.95, 0, 8.0, 0), C2.steelDark);
    add(geoBox(4.6, 0.32, 0.86, 0, 8.24, 0), C2.machineWhite);
    // moving die half, local z +0.4..+1.6
    add(geoBox(3.6, 3.8, 1.2, 0, 4.9, 1.0), C2.steelDark);
    add(geoBox(3.0, 0.24, 0.1, 0, 6.55, 1.61), C2.orange);
    add(geoBox(3.0, 0.24, 0.1, 0, 3.25, 1.61), C2.orange);
    for (const sx of [-1, 1]) {
      add(geoBox(0.22, 5.4, 0.8, sx * 2.7, 4.6, 0.02), C2.machineDark);
      for (const yy of [2.7, 7.2]) {
        add(geoCyl(0.36, 0.36, 1.08, 16, sx * 3.15, yy, 0, PI2, 0, 0), C2.steelDark);
        add(geoCyl(0.43, 0.43, 0.16, 14, sx * 3.15, yy, 0.58, PI2, 0, 0), C2.orange);
      }
    }
    return geoMerge(gs);
  }

  /* shared cell guarding primitives (also used by Z03 weld cells) */
  function lightCurtain(xa, xb, zline, h) {
    const cx = (xa + xb) / 2, w = xb - xa;
    const hh = h === undefined ? 2.0 : h;
    b(0.1, hh, 0.1, xa, hh / 2, zline, MAT.machineDark, { cast: false });
    b(0.1, hh, 0.1, xb, hh / 2, zline, MAT.machineDark, { cast: false });
    b(0.14, 0.1, 0.14, xa, hh - 0.06, zline, MAT.ledRed, { cast: false });
    b(0.14, 0.1, 0.14, xb, hh - 0.06, zline, MAT.ledRed, { cast: false });
    b(0.14, 0.09, 0.14, xa, 0.14, zline, MAT.ledRed, { cast: false });
    b(0.14, 0.09, 0.14, xb, 0.14, zline, MAT.ledRed, { cast: false });
    const n = 6;
    for (let i = 0; i < n; i++) {
      const yy = 0.27 + (i + 0.5) * (hh - 0.52) / n;
      b(w - 0.24, 0.015, 0.018, cx, yy, zline, MAT.ledRed, { cast: false });
    }
  }

  function fenceSeg(x0, z0, x1, z1, h) {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.sqrt(dx * dx + dz * dz);
    if (len < 0.4) return;
    const H = h === undefined ? 2.05 : h;
    const n = Math.max(1, Math.round(len / 2.6));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      b(0.09, H, 0.09, x0 + dx * t, H / 2, z0 + dz * t, MAT.galv, { cast: false });
      b(0.17, 0.05, 0.17, x0 + dx * t, 0.03, z0 + dz * t, MAT.machineDark, { cast: false });
    }
    const rotY = Math.atan2(-dz, dx);
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const mx = x0 + dx * (t0 + t1) / 2, mz = z0 + dz * (t0 + t1) / 2;
      addPlane(ST, len / n - 0.1, H - 0.24, mx, H * 0.5, mz, MAT.fence, { rotY: rotY, receive: false });
    }
    beam([x0, H, z0], [x1, H, z1], 0.07, 0.07, MAT.galv, { cast: false });
    beam([x0, 0.3, z0], [x1, 0.3, z1], 0.05, 0.05, MAT.galv, { cast: false });
  }

  function buildGigaCell(cx, idx) {
    // main foundation / bed
    bb(9.2, 0.42, 10.8, cx, 0.02, -25.1, MAT.machineDark);
    bb(8.8, 0.12, 10.2, cx, 0.44, -25.2, MAT.machineGrey, { cast: false });
    // rear clamp cylinder
    cyc(1.15, 1.15, 1.0, 20, cx, 4.8, -30.05, MAT.machineGrey, { rotX: PI2 });
    cyc(0.44, 0.44, 0.2, 14, cx, 4.8, -30.6, MAT.machineDark, { rotX: PI2 });
    cyc(1.24, 1.24, 0.12, 20, cx, 4.8, -29.62, MAT.machineDark, { rotX: PI2 });
    // rear platen z[-29.6,-28.8]
    bb(8.2, 8.1, 0.8, cx, 0.8, -29.2, MAT.machineDark);
    b(7.6, 7.2, 0.08, cx, 4.6, -28.75, MAT.machineWhite, { cast: false });
    b(7.8, 0.8, 0.1, cx, 8.4, -28.74, MAT.machineWhite, { cast: false });
    for (const sx of [-1, 1]) for (const yy of [2.7, 7.2]) cyc(0.43, 0.43, 0.24, 14, cx + sx * 3.15, yy, -28.68, MAT.machineGrey, { rotX: PI2 });
    // front clamping frame z[-22.6,-21.8], opening x±3.0, y2.0..7.8
    for (const sx of [-1, 1]) {
      bb(1.1, 8.1, 0.8, cx + sx * 3.55, 0.8, -22.2, MAT.machineDark);
      b(0.86, 7.5, 0.08, cx + sx * 3.55, 4.85, -21.77, MAT.machineWhite, { cast: false });
      b(0.1, 5.6, 0.11, cx + sx * 3.0, 4.9, -21.76, MAT.orange, { cast: false });
      // tie bar ears / bolted corners
      for (const yy of [2.7, 7.2]) {
        cyc(0.47, 0.47, 0.16, 16, cx + sx * 3.15, yy, -21.73, MAT.steelDark, { rotX: PI2 });
      }
    }
    bb(8.2, 1.1, 0.8, cx, 7.8, -22.2, MAT.machineDark);
    b(7.8, 0.98, 0.08, cx, 8.35, -21.77, MAT.machineWhite, { cast: false });
    bb(8.2, 1.2, 0.8, cx, 0.8, -22.2, MAT.machineDark);
    b(7.8, 0.96, 0.08, cx, 1.4, -21.77, MAT.machineWhite, { cast: false });
    // top spine / crown tying front and rear platens
    bb(8.2, 0.5, 7.8, cx, 8.9, -25.65, MAT.machineDark);
    b(7.8, 0.3, 7.2, cx, 9.32, -25.7, MAT.machineWhite);
    // four tie bars along z + front/rear nuts and guide collars
    for (const sx of [-1, 1]) for (const yy of [2.7, 7.2]) {
      cyc(0.24, 0.24, 9.0, 14, cx + sx * 3.15, yy, -25.35, MAT.steel, { rotX: PI2 });
      cyc(0.4, 0.4, 0.3, 14, cx + sx * 3.15, yy, -20.86, MAT.machineDark, { rotX: PI2 });
      cyc(0.32, 0.32, 0.13, 12, cx + sx * 3.15, yy, -20.65, MAT.machineGrey, { rotX: PI2 });
      cyc(0.4, 0.4, 0.3, 14, cx + sx * 3.15, yy, -29.84, MAT.machineDark, { rotX: PI2 });
      cyc(0.34, 0.34, 0.16, 12, cx + sx * 3.15, yy, -21.9, MAT.steelDark, { rotX: PI2 });
      cyc(0.34, 0.34, 0.16, 12, cx + sx * 3.15, yy, -28.9, MAT.steelDark, { rotX: PI2 });
    }
    // fixed die half z[-23.8,-22.6]
    bb(3.6, 3.8, 1.2, cx, 3.0, -23.2, MAT.machineDark);
    b(3.0, 0.12, 0.06, cx, 6.7, -22.57, MAT.orange, { cast: false });
    // fixed die water / clamp blocks
    for (const sx of [-1, 1]) for (const yy of [3.2, 6.6]) b(0.34, 0.3, 0.18, cx + sx * 1.35, yy, -22.55, MAT.machineGrey, { cast: false });
    // shot sleeve + injection cylinder through the lower front opening
    cyc(0.42, 0.42, 2.8, 16, cx + 0.55, 3.25, -22.0, MAT.steel, { rotX: PI2 });
    cyc(0.68, 0.68, 0.8, 18, cx + 0.55, 3.25, -20.2, MAT.machineGrey, { rotX: PI2 });
    cyc(0.78, 0.78, 0.12, 18, cx + 0.55, 3.25, -20.58, MAT.machineDark, { rotX: PI2 });
    cyc(0.78, 0.78, 0.12, 18, cx + 0.55, 3.25, -19.86, MAT.machineDark, { rotX: PI2 });
    bb(1.8, 0.35, 2.6, cx + 0.55, 0.44, -21.4, MAT.machineDark);
    // holding furnace at the front-east corner
    bb(2.4, 0.35, 2.0, cx + 3.35, 0.44, -20.7, MAT.machineDark);
    bb(2.0, 2.0, 1.7, cx + 3.35, 0.79, -20.7, MAT.machineDark);
    b(1.7, 0.16, 0.06, cx + 3.35, 2.84, -19.85, MAT.machineGrey, { cast: false });
    b(0.92, 0.62, 0.06, cx + 3.35, 1.55, -19.83, MAT.ledAmber, { cast: false });
    for (const yy of [1.15, 1.95]) b(1.2, 0.08, 0.08, cx + 3.35, yy, -19.82, MAT.machineDark, { cast: false });
    bb(1.4, 0.35, 1.2, cx + 3.35, 2.78, -20.7, MAT.machineGrey);
    polylineTube(ST, [[cx + 3.85, 3.08, -20.6], [cx + 4.1, 4.8, -20.5], [cx + 4.1, 9.4, -20.5], [cx + 4.1, 12.42, -20.5]], 0.27, MAT.galv, 12);
    cyc(0.36, 0.36, 0.16, 14, cx + 4.1, 6.4, -20.5, MAT.steelDark, { rotX: PI2 });
    cyc(0.36, 0.36, 0.16, 14, cx + 4.1, 9.0, -20.5, MAT.steelDark, { rotX: PI2 });
    cyc(0.4, 0.46, 0.35, 14, cx + 4.1, 12.42, -20.5, MAT.steelDark);
    // launder from furnace top to shot sleeve
    polylineTube(ST, [[cx + 2.55, 2.95, -20.9], [cx + 1.9, 3.35, -21.15], [cx + 1.15, 3.4, -21.35]], 0.16, MAT.machineDark, 10);
    // extraction robot inside the cell (reaches into the die)
    addCastingRobot(cx - 2.9, -20.72, 0.98, "extract", 0.44, 1.08);
    // cell guarding: mesh sides/rear + full-width front light curtain
    fenceSeg(cx - 4.9, -30.4, cx - 4.9, -19.6, 2.05);
    fenceSeg(cx + 4.9, -30.4, cx + 4.9, -19.6, 2.05);
    fenceSeg(cx - 4.9, -30.4, cx + 4.9, -30.4, 2.05);
    lightCurtain(cx - 4.4, cx + 4.4, -19.55, 2.2);
    // station beacon mast on the top spine
    cyb(0.045, 0.06, 0.95, 8, cx, 9.47, -26.1, MAT.steelDark, { cast: false });
    cyb(0.1, 0.12, 0.06, 8, cx, 10.36, -26.1, MAT.galv, { cast: false });
    // 2.0 station placard on the front frame top beam
    signBoard("tag_GP-0" + (idx + 1), 1.35, 0.66, cx, 8.35, -21.73, 0);
  }

  /* ---------------- ST-01 compact three-press stamping line ---------------- */
  function buildStampPress(z, idx) {
    const x = ST_X;
    bb(5.0, 0.35, 3.5, x, 0.04, z, MAT.machineDark);
    bb(4.6, 0.55, 3.2, x, 0.39, z, MAT.machineDark);
    bb(4.0, 0.16, 2.8, x, 0.94, z, MAT.galv, { cast: false });
    bb(2.9, 0.68, 2.4, x, 1.08, z, MAT.machineDark);
    b(2.5, 0.16, 2.0, x, 1.62, z, MAT.steel, { cast: false });
    // twin tapered outboard columns
    for (const sx of [-1, 1]) {
      ovalColumn(ST, 0.2, 0.32, 4.55, 20, 0.75, 1.35, x + sx * 1.78, 0.39, z, MAT.machineWhite);
      ovalColumn(ST, 0.32, 0.36, 0.2, 20, 0.79, 1.4, x + sx * 1.78, 0.39, z, MAT.machineDark);
      ovalColumn(ST, 0.28, 0.31, 0.14, 20, 0.79, 1.4, x + sx * 1.78, 2.7, z, MAT.orange);
      ovalColumn(ST, 0.24, 0.29, 0.16, 20, 0.79, 1.4, x + sx * 1.78, 4.78, z, MAT.machineDark);
      b(0.15, 3.45, 0.2, x + sx * 1.54, 3.05, z + 0.8, MAT.steelDark, { cast: false });
      b(0.15, 3.45, 0.2, x + sx * 1.54, 3.05, z - 0.8, MAT.steelDark, { cast: false });
    }
    // crown beam + rounded ivory fairing
    bb(4.8, 0.34, 3.2, x, 4.9, z, MAT.machineDark);
    b(4.6, 0.07, 0.1, x, 5.02, z + 1.6, MAT.orange, { cast: false });
    const crown = new T.Mesh(new T.CapsuleGeometry(0.24, 3.2, 6, 18), MAT.machineWhite);
    crown.rotation.z = PI2; crown.position.set(x, 5.52, z); crown.scale.set(1, 1, 5.4);
    crown.castShadow = true; crown.receiveShadow = true; ST.add(crown);
    // servo drive stack
    bb(1.5, 0.45, 1.25, x, 5.8, z, MAT.machineDark);
    cyb(0.28, 0.34, 0.8, 18, x, 6.25, z, MAT.orange);
    cyb(0.24, 0.28, 0.12, 18, x, 7.05, z, MAT.steelDark);
    cyb(0.075, 0.085, 0.28, 10, x, 7.17, z, MAT.steelDark, { cast: false });
    // side servo canister and cable loop
    cyb(0.12, 0.14, 0.42, 14, x + 0.82, 5.95, z - 0.35, MAT.machineDark, { cast: false });
    b(0.08, 0.5, 0.08, x - 0.82, 5.85, z + 0.3, MAT.black, { cast: false });
    // die guide posts clear of the moving slide
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      cyb(0.075, 0.085, 0.48, 10, x + sx * 1.47, 1.32, z + sz * 0.88, MAT.steel, { cast: false });
    }
    // die clamp blocks on the bolster
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b(0.32, 0.16, 0.32, x + sx * 1.45, 1.02, z + sz * 0.9, MAT.machineDark, { cast: false });
    }
    hazardBand(x, z + 2.05, 3.6, 0.16, true, 0.033);
  }

  function buildStampSlideGeo() {
    const gs = [];
    const add = (g, hex) => { tintGeo(g, hex); gs.push(g); return g; };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(geoBox(0.26, 0.36, 0.36, sx * 1.48, 0.06, sz * 0.8), C2.steelDark);
    add(geoBox(2.96, 0.2, 2.5, 0, 0.1, 0), C2.machineGrey);
    add(geoBox(2.7, 0.09, 2.2, 0, 0.24, 0), C2.machineDark);
    add(geoCyl(0.18, 0.2, 0.14, 16, -0.95, 0.3, -0.7), C2.orange);
    add(geoCyl(0.18, 0.2, 0.14, 16, 0.95, 0.3, -0.7), C2.orange);
    add(geoCyl(0.18, 0.2, 0.14, 16, -0.95, 0.3, 0.7), C2.orange);
    add(geoCyl(0.18, 0.2, 0.14, 16, 0.95, 0.3, 0.7), C2.orange);
    add(geoBox(2.7, 0.6, 2.2, 0, -0.73, 0), C2.steelDark);
    add(geoBox(2.5, 0.1, 2.0, 0, -0.43, 0), C2.machineGrey);
    add(geoBox(2.4, 0.08, 1.9, 0, -1.02, 0), C2.steel);
    for (const sx of [-1, 1]) {
      add(geoBox(0.18, 0.62, 1.3, sx * 1.25, -0.3, 0), C2.orangeDeep);
      add(geoBox(0.16, 0.3, 0.32, sx * 1.2, -0.63, 0.78), C2.machineDark);
      add(geoBox(0.16, 0.3, 0.32, sx * 1.2, -0.63, -0.78), C2.machineDark);
    }
    return geoMerge(gs);
  }

  function buildStampLine() {
    const x = ST_X;
    // coil / uncoiler at the north end
    bb(3.0, 0.28, 2.0, x, 0.02, -29.25, MAT.machineDark);
    for (const sx of [-1, 1]) {
      b(0.28, 1.2, 1.2, x + sx * 0.95, 0.73, -29.25, MAT.machineDark);
      b(0.3, 0.2, 0.7, x + sx * 0.95, 1.42, -29.25, MAT.machineGrey, { cast: false });
    }
    cyc(1.05, 1.05, 1.34, 20, x, 1.65, -29.25, MAT.galv, { rotZ: PI2 });
    for (const sx of [-1, 1]) {
      cyc(1.1, 1.1, 0.06, 20, x + sx * 0.7, 1.65, -29.25, MAT.steelDark, { rotZ: PI2 });
      cyc(0.42, 0.42, 0.08, 14, x + sx * 0.73, 1.65, -29.25, MAT.machineGrey, { rotZ: PI2 });
    }
    cyc(0.24, 0.24, 2.05, 12, x, 1.65, -29.25, MAT.machineDark, { rotZ: PI2 });
    beam([x, 1.2, -28.5], [x, 2.45, -27.95], 0.14, 0.14, MAT.galv);
    cyc(0.16, 0.16, 0.6, 12, x, 2.25, -27.95, MAT.galv, { rotZ: PI2 });
    // straightener / servo feed
    bb(2.2, 0.85, 1.0, x, 0.02, -28.15, MAT.machineDark);
    for (const zz of [-28.35, -27.95]) cyc(0.17, 0.17, 1.55, 12, x, 1.72, zz, MAT.galv, { rotZ: PI2 });
    b(1.8, 0.08, 0.08, x, 1.88, -28.15, MAT.steel, { cast: false });
    // three compact presses
    for (let k = 0; k < 3; k++) buildStampPress(ST_PRESS_Z[k], k);
    // strip / blank transfer tables between presses and out to the runout
    for (const zz of [-23.85, -19.15]) {
      bb(2.2, 0.22, 0.95, x, 0.06, zz, MAT.machineDark);
      for (const sx of [-1, 1]) b(0.1, 0.9, 0.1, x + sx * 0.92, 0.52, zz, MAT.machineDark, { cast: false });
      for (const dz of [-0.28, 0.28]) cyc(0.14, 0.14, 1.45, 10, x, 1.64, zz + dz, MAT.galv, { rotZ: PI2 });
      b(1.55, 0.028, 0.85, x, 1.80, zz, MAT.galv, { cast: false });
    }
    b(1.5, 0.026, 0.5, x, 1.80, -27.85, MAT.galv, { cast: false });
    // runout conveyor + stacker
    for (const zz of [-14.75, -12.55, -10.35]) {
      for (const sx of [-1, 1]) b(0.12, 0.9, 0.12, x + sx * 1.0, 0.45, zz, MAT.machineDark, { cast: false });
    }
    b(2.3, 0.14, 5.25, x, 1.32, -12.45, MAT.machineDark, { cast: false });
    for (const sx of [-1, 1]) b(0.1, 0.2, 5.25, x + sx * 1.1, 1.52, -12.45, MAT.galv, { cast: false });
    for (let zz = -14.7; zz <= -10.15; zz += 0.64) cyc(0.11, 0.11, 2.0, 10, x, 1.57, zz, MAT.galv, { rotZ: PI2 });
    // stamped panel on the runout
    b(1.48, 0.055, 2.25, x, 1.80, -12.35, MAT.galv, { cast: false });
    for (const sx of [-1, 1]) b(0.22, 0.06, 1.9, x + sx * 0.68, 1.86, -12.35, MAT.steel, { cast: false });
    b(1.2, 0.04, 0.18, x, 1.87, -11.6, MAT.steelDark, { cast: false });
    // stacker frame at the south end
    for (const sx of [-1, 1]) for (const zz of [-10.1, -9.45]) b(0.1, 2.7, 0.1, x + sx * 1.15, 1.37, zz, MAT.galv, { cast: false });
    b(2.5, 0.14, 0.14, x, 2.75, -9.78, MAT.galv, { cast: false });
    b(2.2, 0.12, 0.16, x, 2.75, -10.05, MAT.machineDark, { cast: false });
    for (let k = 0; k < 4; k++) b(1.48, 0.045, 1.2, x, 1.95 + k * 0.065, -9.95, MAT.galv, { cast: false, rotX: -0.01 });
    for (const sx of [-1, 1]) b(0.12, 0.5, 0.5, x + sx * 0.8, 2.5, -9.75, MAT.yellow, { cast: false });
    // ST line guarding: full west/rear mesh, low east operator-side fence
    fenceSeg(x - 3.4, -30.35, x - 3.4, -9.6, 2.05);
    fenceSeg(x + 3.4, -30.35, x + 3.4, -9.6, 1.3);
    fenceSeg(x - 3.4, -30.35, x + 3.4, -30.35, 2.05);
    // south sign gantry + beacon mast
    for (const px of [x - 3.3, x + 3.3]) {
      bb(0.26, 6.2, 0.26, px, 0.02, -8.95, MAT.machineGrey);
      bb(0.5, 0.08, 0.5, px, 0.02, -8.95, MAT.machineDark, { cast: false });
      b(0.3, 0.08, 0.3, px, 6.22, -8.95, MAT.machineDark, { cast: false });
    }
    b(7.0, 0.24, 0.26, x, 6.15, -8.95, MAT.galv);
    signBoard("tag_ST-01", 1.6, 0.8, x, 5.42, -8.86, 0);
    cyb(0.045, 0.06, 0.55, 8, x, 6.28, -8.95, MAT.steelDark, { cast: false });
    cyb(0.1, 0.12, 0.06, 8, x, 6.78, -8.95, MAT.galv, { cast: false });
    // line-side material / control cues
    bb(1.3, 0.14, 1.2, x - 2.5, 0.02, -9.9, MAT.machineDark, { cast: false });
    b(1.2, 0.32, 1.1, x - 2.5, 0.3, -9.9, MAT.galv, { cast: false });
    for (const sx of [-0.26, 0.26]) b(0.06, 0.02, 1.0, x - 2.5 + sx, 0.5, -9.9, MAT.yellow, { cast: false });
  }

  /* ---------------- XF-01 casting transfer gantry + trim cells ---------------- */
  function buildXfShuttleGeo() {
    const gs = [];
    const add = (g, hex) => { tintGeo(g, hex); gs.push(g); return g; };
    for (const sx of [-0.48, 0.48]) for (const sz of [-0.32, 0.32]) {
      add(geoBox(0.42, 0.34, 0.32, sx, 0.16, sz), C2.machineDark);
      add(geoCyl(0.15, 0.15, 0.12, 12, sx, 0.18, sz, 0, 0, PI2), C2.orange);
    }
    add(geoBox(1.5, 0.28, 0.9, 0, 0.22, 0), C2.machineGrey);
    add(geoBox(1.3, 0.14, 0.76, 0, 0.42, 0), C2.machineWhite);
    add(geoBox(0.64, 0.3, 0.48, 0, 0.34, -0.46), C2.machineDark);
    // telescoping ram
    add(geoCyl(0.23, 0.25, 0.6, 16, 0, -0.2, 0), C2.machineDark);
    add(geoCyl(0.15, 0.17, 1.5, 16, 0, -1.2, 0), C2.steelDark);
    add(geoCyl(0.095, 0.1, 1.6, 16, 0, -2.6, 0), C2.steel);
    add(geoCyl(0.14, 0.17, 0.22, 14, 0, -3.35, 0), C2.machineDark);
    // vacuum / ladle tooling frame
    for (const sz of [-1, 1]) add(geoBox(3.0, 0.16, 0.38, 0, -3.55, sz * 1.0), C2.machineWhite);
    add(geoBox(0.3, 0.16, 2.2, 0, -3.55, 0), C2.steelDark);
    add(geoBox(2.6, 0.1, 2.2, 0, -3.68, 0), C2.machineDark);
    for (const sx of [-1.1, -0.35, 0.35, 1.1]) for (const sz of [-0.85, 0.85]) {
      add(geoCyl(0.1, 0.12, 0.22, 12, sx, -3.85, sz), C2.machineDark);
      add(geoCyl(0.12, 0.12, 0.05, 12, sx, -3.98, sz), C2.orange);
    }
    // hanging rear casting as the payload
    const cg = tintGeo(rearCastingGeo(), C2.machineGrey);
    cg.translate(0, -5.25, 0); gs.push(cg);
    // dress hoses
    add(hoseGeo([[0.35, 0.38, 0.3], [0.5, -0.5, 0.5], [0.38, -1.8, 0.6], [0.25, -3.2, 0.5]], 0.045, 10, 5), C2.black);
    add(hoseGeo([[-0.35, 0.38, -0.3], [-0.5, -0.5, -0.5], [-0.38, -1.8, -0.6], [-0.25, -3.2, -0.5]], 0.036, 10, 5), C2.black);
    return geoMerge(gs);
  }

  function buildTransferTrim() {
    // gantry end posts
    for (const px of XF_POST_X) {
      bb(0.62, 0.32, 0.62, px, 0.02, XF_RAIL_Z, MAT.machineDark);
      ovalColumn(ST, 0.22, 0.32, 9.1, 20, 0.92, 1.0, px, 0.34, XF_RAIL_Z, MAT.machineWhite);
      ovalColumn(ST, 0.31, 0.35, 0.18, 20, 0.94, 1.02, px, 0.34, XF_RAIL_Z, MAT.machineDark);
      ovalColumn(ST, 0.295, 0.315, 0.12, 20, 0.94, 1.02, px, 2.3, XF_RAIL_Z, MAT.orange);
      ovalColumn(ST, 0.23, 0.31, 0.55, 20, 0.94, 1.02, px, 8.9, XF_RAIL_Z, MAT.machineDark);
    }
    // main transfer girder + white top fairing + linear rail
    bb(21.6, 0.55, 0.85, -35.45, 9.45, XF_RAIL_Z, MAT.machineDark);
    b(21.6, 0.18, 0.98, -35.45, 10.0, XF_RAIL_Z, MAT.machineWhite, { cast: false });
    b(21.6, 0.085, 0.12, -35.45, XF_RAIL_Y - 0.04, XF_RAIL_Z, MAT.black, { cast: false });
    // end drive boxes
    for (const ex of [-46.1, -24.8]) {
      b(0.78, 0.72, 1.15, ex, 9.38, XF_RAIL_Z, MAT.machineDark, { cast: false });
      b(0.6, 0.1, 1.0, ex, 9.8, XF_RAIL_Z, MAT.machineGrey, { cast: false });
      cyc(0.18, 0.18, 0.34, 12, ex, 9.03, XF_RAIL_Z + 0.5, MAT.orange, { rotZ: PI2 });
    }
    // wide GIGA sign frame on the gantry
    for (const px of [-37.65, -33.35]) {
      b(0.12, 1.6, 0.12, px, 10.975, XF_RAIL_Z, MAT.machineGrey, { cast: false });
      b(0.34, 0.07, 0.34, px, 10.215, XF_RAIL_Z, MAT.machineDark, { cast: false });
    }
    b(4.8, 0.12, 0.12, -35.5, 11.83, XF_RAIL_Z, MAT.machineGrey, { cast: false });
    signBoard("giga", 4.8, 1.2, -35.5, 11.14, XF_RAIL_Z + 0.14, 0);
    // XF station placard on the east post + beacon mast above the sign
    signBoard("tag_XF-01", 0.95, 0.47, -24.74, 5.1, XF_RAIL_Z + 0.38, 0);
    cyb(0.045, 0.06, 0.55, 8, -35.5, 11.86, XF_RAIL_Z, MAT.steelDark, { cast: false });
    cyb(0.1, 0.12, 0.06, 8, -35.5, 12.35, XF_RAIL_Z, MAT.galv, { cast: false });
    // trim / inspection cells
    for (let k = 0; k < 2; k++) {
      const tx = XF_TRIM_X[k];
      bb(3.0, 0.5, 2.2, tx, 0.05, XF_FIX_Z, MAT.machineDark);
      bb(2.2, 0.86, 1.6, tx, 0.55, XF_FIX_Z, MAT.machineDark);
      bb(2.7, 0.14, 1.9, tx, 1.41, XF_FIX_Z, MAT.galv);
      addStaticCasting(k === 0 ? "rear" : "front", tx, 1.57, XF_FIX_Z, 0);
      // casting clamps and locators
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        b(0.26, 0.2, 0.26, tx + sx * 1.02, 1.6, XF_FIX_Z + sz * 0.74, MAT.machineDark, { cast: false });
        b(0.16, 0.14, 0.16, tx + sx * 1.02, 1.74, XF_FIX_Z + sz * 0.74, MAT.steel, { cast: false });
      }
      // extraction hood and riser duct
      for (const sx of [-1, 1]) b(0.1, 1.4, 0.1, tx + sx * 1.25, 3.5, XF_FIX_Z, MAT.steelDark, { cast: false });
      b(2.7, 0.14, 2.0, tx, 4.12, XF_FIX_Z, MAT.machineDark, { cast: false });
      b(2.9, 0.4, 2.2, tx, 4.38, XF_FIX_Z, MAT.galv, { cast: false });
      cyb(0.22, 0.25, 2.7, 12, tx, 4.55, XF_FIX_Z + 0.65, MAT.galv, { cast: false });
      cyb(0.28, 0.3, 0.12, 12, tx, 5.1, XF_FIX_Z + 0.65, MAT.steelDark, { cast: false });
      // trim robot
      addCastingRobot(tx - 0.46, -12.95, PI2, "trim", 0.02, 1.0);
      // small flash / deburr bin
      bb(0.9, 0.5, 0.7, tx + 1.75, 0.02, -14.3, MAT.machineDark, { cast: false });
      b(0.94, 0.06, 0.74, tx + 1.75, 0.52, -14.3, MAT.yellow, { cast: false });
    }
    // casting cooling rack in the centre of the trim corridor
    const rx = -35.6, rz = -12.4;
    bb(2.9, 0.12, 2.2, rx, 0.06, rz, MAT.machineDark);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b(0.1, 3.15, 0.1, rx + sx * 1.3, 1.6, rz + sz * 0.92, MAT.galv, { cast: false });
    for (const yy of [0.56, 1.86]) {
      b(2.7, 0.1, 2.05, rx, yy, rz, MAT.galv, { cast: false });
      for (const sx of [-1, 1]) b(0.12, 0.12, 2.05, rx + sx * 1.3, yy + 0.1, rz, MAT.machineDark, { cast: false });
    }
    addStaticCasting("front", rx + 0.05, 0.62, rz, 0);
    addStaticCasting("rear", rx - 0.05, 1.92, rz, 0);
    // cooling spray header and drip tray
    cyc(0.085, 0.085, 2.7, 10, rx, 3.02, rz - 0.72, MAT.pipeBlue, { rotZ: PI2 });
    for (const dx of [-0.9, -0.3, 0.3, 0.9]) {
      b(0.06, 0.28, 0.06, rx + dx, 2.86, rz - 0.72, MAT.pipeBlue, { cast: false });
      b(0.18, 0.08, 0.18, rx + dx, 2.72, rz - 0.72, MAT.steelDark, { cast: false });
    }
    bb(2.7, 0.06, 2.0, rx, 0.02, rz, MAT.steelDark, { cast: false });
    // trim-area entry light curtains (short side guards keep the cell fronts visible)
    lightCurtain(-45.2, -42.6, -10.7, 2.2);
    lightCurtain(-28.8, -26.2, -10.7, 2.2);
    hazardBand(rx, -10.15, 19.4, 0.24, true, 0.033);
    // compact dust collector (west corner) and HMI pedestal (east corner)
    bb(1.8, 0.25, 1.4, -44.8, 0.02, -9.8, MAT.machineDark);
    bb(1.55, 1.75, 1.2, -44.8, 0.27, -9.8, MAT.machineDark);
    b(1.65, 0.16, 1.3, -44.8, 2.0, -9.8, MAT.machineGrey, { cast: false });
    cyb(0.36, 0.42, 0.34, 14, -44.8, 2.16, -9.8, MAT.galv);
    b(1.0, 0.42, 0.06, -44.8, 1.72, -9.18, MAT.machineWhite, { cast: false });
    b(0.8, 0.1, 0.04, -44.8, 1.8, -9.13, MAT.screen, { cast: false });
    b(0.7, 0.72, 0.5, -26.0, 0.72, -9.4, MAT.machineDark);
    b(0.56, 0.08, 0.44, -26.0, 1.1, -9.64, MAT.machineGrey, { cast: false, rotX: -0.35 });
    b(0.46, 0.26, 0.03, -26.0, 1.14, -9.8, MAT.screen, { cast: false, rotX: -0.35 });
    b(0.26, 0.32, 0.26, -26.0, 0.34, -9.4, MAT.machineGrey, { cast: false });
  }

  function gpStroke(u) {
    if (u < 0.28) return smooth(0, 1, u / 0.28);
    if (u < 0.46) return 1;
    if (u < 0.90) return 1 - smooth(0, 1, (u - 0.46) / 0.44);
    return 0;
  }
  function stampStroke(u) {
    if (u < 0.24) return smooth(0, 1, u / 0.24);
    if (u < 0.38) return 1;
    if (u < 0.82) return 1 - smooth(0, 1, (u - 0.38) / 0.44);
    return 0;
  }

  function buildZ02() {
    buildZ02Floor();
    buildZ02FloorText();
    for (let i = 0; i < 2; i++) buildGigaCell(GP_X[i], i);
    buildStampLine();
    buildTransferTrim();

    // ---- Z02 2.0 station registration ----
    for (let i = 0; i < 2; i++) {
      GP_ST.push(regStation(
        "GP-0" + (i + 1), "Z02",
        i === 0 ? "后地板一体化压铸机 · REAR GIGA CAST" : "前端结构一体化压铸机 · FRONT GIGA CAST",
        "casting", GP_X[i], 10.52, -26.1, i === 0 ? 82 : 90
      ));
    }
    ST_ST = regStation("ST-01", "Z02", "紧凑冲压线 · COMPACT STAMPING", "stamping", ST_X, 6.9, -8.95, 56);
    XF_ST = regStation("XF-01", "Z02", "铸件搬运/去毛刺 · CASTING TRANSFER & TRIM", "transfer", -35.5, 12.43, XF_RAIL_Z, 46);

    // ---- animated hero instances ----
    GP_MOVE_INST = inst(buildGigaMovingGeo(), D_METAL, 2);
    for (let i = 0; i < 2; i++) { _m0.makeTranslation(GP_X[i], 0, GP_MOVE_OPEN_Z); GP_MOVE_INST.setMatrixAt(i, _m0); }
    ST_SLIDE_INST = inst(buildStampSlideGeo(), D_METAL, 3);
    for (let k = 0; k < 3; k++) { _m0.makeTranslation(ST_X, ST_SLIDE_UP, ST_PRESS_Z[k]); ST_SLIDE_INST.setMatrixAt(k, _m0); }
    XF_SHUTTLE_INST = inst(buildXfShuttleGeo(), D_MATTE, 2);
    for (let k = 0; k < 2; k++) { _m0.makeTranslation(XF_SHUTTLE_REST[k], XF_RAIL_Y, XF_RAIL_Z); XF_SHUTTLE_INST.setMatrixAt(k, _m0); }

    // ---- pick proxies ----
    for (let i = 0; i < 2; i++) {
      addPickProxy(ROOT, {
        kind: "machine", id: "GP-0" + (i + 1),
        title: i === 0 ? "后地板一体化压铸机 · REAR GIGA CAST" : "前端结构一体化压铸机 · FRONT GIGA CAST",
        zone: "Z02", anchor: { x: GP_X[i], y: 4.9, z: -25.0 },
      }, 10.6, 11.1, 11.6, GP_X[i], 5.55, -25.0);
    }
    addPickProxy(ROOT, {
      kind: "machine", id: "ST-01", title: "紧凑冲压线 · COMPACT STAMPING",
      zone: "Z02", anchor: { x: ST_X, y: 3.5, z: -20.0 },
    }, 8.3, 7.7, 22.2, ST_X, 3.85, -19.7);
    addPickProxy(ROOT, {
      kind: "machine", id: "XF-01", title: "铸件搬运/去毛刺 · CASTING TRANSFER & TRIM",
      zone: "Z02", anchor: { x: -35.5, y: 4.9, z: -14.4 },
    }, 21.9, 12.8, 10.8, -35.5, 6.4, -13.8);
  }

  function tickZ02(t, dt) {
    // giga casting clamp stroke: moving platen travels along z
    for (let i = 0; i < 2; i++) {
      const st = GP_ST[i];
      if (st && st.state !== "down") GP_PHASE[i] += (dt / (8.4 + i * 0.5)) * (st.state === "idle" ? 0.45 : 1);
      const s = gpStroke((GP_PHASE[i] % 1 + 1) % 1);
      _m0.makeTranslation(GP_X[i], 0, GP_MOVE_OPEN_Z + (GP_MOVE_CLOSED_Z - GP_MOVE_OPEN_Z) * s);
      GP_MOVE_INST.setMatrixAt(i, _m0);
    }
    GP_MOVE_INST.instanceMatrix.needsUpdate = true;

    // compact stamping slides
    for (let k = 0; k < 3; k++) {
      if (ST_ST && ST_ST.state !== "down") ST_PHASE[k] += (dt / (2.5 + k * 0.2)) * (ST_ST.state === "idle" ? 0.45 : 1);
      const s = stampStroke((ST_PHASE[k] % 1 + 1) % 1);
      _m0.makeTranslation(ST_X, ST_SLIDE_UP - (ST_SLIDE_UP - ST_SLIDE_DOWN) * s, ST_PRESS_Z[k]);
      ST_SLIDE_INST.setMatrixAt(k, _m0);
    }
    ST_SLIDE_INST.instanceMatrix.needsUpdate = true;

    // XF casting transfer shuttles
    if (XF_ST && XF_ST.state !== "down") XF_PHASE += (dt / 4.6) * (XF_ST.state === "idle" ? 0.45 : 1);
    for (let k = 0; k < 2; k++) {
      const ph = (XF_PHASE + k * 0.55) * TAU;
      _m0.makeTranslation(XF_SHUTTLE_REST[k] + Math.sin(ph) * 1.15, XF_RAIL_Y, XF_RAIL_Z);
      XF_SHUTTLE_INST.setMatrixAt(k, _m0);
    }
    XF_SHUTTLE_INST.instanceMatrix.needsUpdate = true;
  }


  /* ============================================================
     Z03 · BODY-IN-WHITE (MODEL 3) — 8 six-axis robot weld cells,
     2 conveyors. The rounded 2.0 robots are retained and re-themed for
     gigacasting + stamping BIW assembly.
     ============================================================ */
  const WB_ST = [];
  const WELD_ROWS = [14, 26];
  const WELD_X = [-42, -33, -24, -15];
  const WELD = [];
  const biwX = [-44, -35, -26, -17, -44, -35, -26, -17];
  let BIW_INST = null, CASTING_INST = null;
  let RTUR = null, RLOW = null, RUP = null, RWR = null;

  function biwGeo() {
    const g = [
      geoBox(4.2, 0.1, 1.5, 0, 0.06, 0),
      geoBox(0.16, 0.16, 1.46, 1.95, 0.15, 0),
      geoBox(0.16, 0.16, 1.46, -1.95, 0.15, 0),
      geoBox(4.1, 0.16, 0.12, 0, 0.2, 0.72),
      geoBox(4.1, 0.16, 0.12, 0, 0.2, -0.72),
      geoBox(0.14, 0.14, 1.5, 2.0, 0.28, 0),
      geoBox(0.14, 0.14, 1.5, -2.0, 0.28, 0),
      geoBox(0.09, 0.95, 0.1, 0.9, 0.7, 0.68, 0, 0, 0.18),
      geoBox(0.09, 0.95, 0.1, 0.9, 0.7, -0.68, 0, 0, 0.18),
      geoBox(0.09, 1.0, 0.1, -0.3, 0.72, 0.7),
      geoBox(0.09, 1.0, 0.1, -0.3, 0.72, -0.7),
      geoBox(0.09, 0.95, 0.1, -1.6, 0.7, 0.68, 0, 0, -0.2),
      geoBox(0.09, 0.95, 0.1, -1.6, 0.7, -0.68, 0, 0, -0.2),
      geoBox(3.6, 0.09, 0.09, -0.3, 1.21, 0.66),
      geoBox(3.6, 0.09, 0.09, -0.3, 1.21, -0.66),
      geoBox(0.12, 0.09, 1.4, 1.45, 1.21, 0),
      geoBox(0.12, 0.09, 1.4, -1.95, 1.21, 0),
      geoBox(0.12, 0.22, 1.5, 1.2, 0.98, 0),
      geoBox(0.12, 0.3, 1.5, -2.05, 0.55, 0),
      geoBox(2.3, 0.07, 1.66, -0.3, 1.26, 0),
      geoBox(1.15, 0.07, 1.56, 1.5, 0.95, 0),
      geoBox(0.8, 0.07, 1.56, -1.85, 0.97, 0),
    ];
    return geoMerge(g);
  }

  function robotLinks() {
    /* MODEL 2.0 hero weld robot: rounded/tapered orange castings around
       dark servo/gearbox joints, compact wrist, dress-pack hoses and a
       servo spot gun. Still four shared instanced link groups. */
    const OR = C2.orange, OD = C2.orangeDeep, DK = C2.steelDark;
    const BK = C2.black, ST = C2.steel, M = C2.machine, Y = C2.yellow;
    const add = (list, geo, hex) => { tintGeo(geo, hex); list.push(geo); return geo; };
    const capsule = (r, len, x, y, z, axis) => {
      const g = new T.CapsuleGeometry(r, len, 4, 12);
      if (axis === "x") g.applyMatrix4(new T.Matrix4().makeRotationZ(PI2));
      else if (axis === "z") g.applyMatrix4(new T.Matrix4().makeRotationX(PI2));
      if (x || y || z) g.translate(x || 0, y || 0, z || 0);
      return g;
    };

    // ---- turret / shoulder yaw housing
    const turret = [];
    add(turret, geoCyl(0.45, 0.47, 0.14, 20, 0, 0.07, 0), DK);
    add(turret, geoCyl(0.42, 0.44, 0.055, 20, 0, 0.165, 0), ST);
    add(turret, geoCyl(0.31, 0.42, 0.48, 20, 0, 0.42, 0), OR);
    add(turret, geoCyl(0.285, 0.32, 0.13, 18, 0, 0.71, 0), OD);
    // shoulder hub (X axis), orange harmonic-drive side covers and steel caps
    add(turret, geoCyl(0.34, 0.35, 0.7, 20, 0, 0.95, 0.05, 0, 0, PI2), DK);
    add(turret, geoCyl(0.23, 0.24, 0.07, 16, -0.39, 0.95, 0.05, 0, 0, PI2), OR);
    add(turret, geoCyl(0.23, 0.24, 0.07, 16, 0.39, 0.95, 0.05, 0, 0, PI2), OR);
    add(turret, geoCyl(0.15, 0.16, 0.055, 14, -0.43, 0.95, 0.05, 0, 0, PI2), ST);
    add(turret, geoCyl(0.15, 0.16, 0.055, 14, 0.43, 0.95, 0.05, 0, 0, PI2), ST);
    // shoulder servo pack on the rear
    add(turret, geoCyl(0.16, 0.19, 0.42, 16, 0, 0.56, -0.35, PI2, 0, 0), DK);
    add(turret, geoCyl(0.14, 0.14, 0.07, 14, 0, 0.56, -0.59, PI2, 0, 0), OR);
    add(turret, geoCyl(0.09, 0.09, 0.07, 12, 0, 0.56, -0.63, PI2, 0, 0), ST);
    // cast bearing blocks / dress-pack ports
    add(turret, geoBox(0.32, 0.18, 0.22, 0.28, 0.38, -0.2), OD);
    add(turret, geoBox(0.24, 0.16, 0.18, -0.28, 0.38, -0.2), DK);
    add(turret, geoCyl(0.085, 0.1, 0.16, 12, 0.28, 0.38, 0.18, 0, 0, PI2), DK);
    // dress-pack hoses from base to shoulder
    add(turret, hoseGeo([[0.27, 0.18, -0.34], [0.39, 0.36, -0.45], [0.35, 0.62, -0.37], [0.25, 0.82, -0.18]], 0.045, 12, 5), BK);
    add(turret, hoseGeo([[0.25, 0.18, -0.28], [0.37, 0.38, -0.36], [0.34, 0.64, -0.28], [0.26, 0.84, -0.12]], 0.03, 12, 5), BK);
    add(turret, hoseGeo([[-0.22, 0.16, -0.25], [-0.34, 0.38, -0.35], [-0.3, 0.62, -0.29], [-0.22, 0.82, -0.15]], 0.022, 10, 5), C2.pipeBlue);

    // ---- lower arm + shoulder joint
    const lower = [];
    add(lower, geoCyl(0.28, 0.30, 0.64, 18, 0, 0, 0, 0, 0, PI2), DK);
    add(lower, geoCyl(0.22, 0.24, 0.06, 14, -0.33, 0, 0, 0, 0, PI2), ST);
    add(lower, geoCyl(0.22, 0.24, 0.06, 14, 0.33, 0, 0, 0, 0, PI2), ST);
    add(lower, geoCyl(0.29, 0.34, 0.32, 20, 0, 0.36, 0), OR);
    add(lower, geoCyl(0.185, 0.285, 1.12, 20, 0, 0.82, 0), OR);
    add(lower, geoCyl(0.18, 0.20, 0.12, 16, 0, 0.62, 0), OD);
    add(lower, geoCyl(0.2, 0.22, 0.16, 16, 0, 1.35, 0), DK);
    add(lower, geoCyl(0.13, 0.14, 0.07, 12, 0.25, 1.32, 0, 0, 0, PI2), OR);
    add(lower, geoCyl(0.13, 0.14, 0.07, 12, -0.25, 1.32, 0, 0, 0, PI2), OR);
    // elbow-side servo/gearbox canister on the rear of the arm
    add(lower, geoCyl(0.14, 0.16, 0.34, 16, 0, 1.1, -0.27, PI2, 0, 0), DK);
    add(lower, geoCyl(0.12, 0.12, 0.07, 12, 0, 1.1, -0.47, PI2, 0, 0), OR);
    add(lower, geoCyl(0.08, 0.08, 0.07, 10, 0, 1.1, -0.51, PI2, 0, 0), ST);
    // dress pack along the back of the arm
    add(lower, hoseGeo([[0.2, 0.14, -0.2], [0.3, 0.45, -0.38], [0.29, 0.82, -0.41], [0.2, 1.15, -0.34], [0.12, 1.4, -0.2]], 0.045, 12, 5), BK);
    add(lower, hoseGeo([[0.24, 0.16, -0.16], [0.34, 0.5, -0.31], [0.31, 0.88, -0.34], [0.21, 1.2, -0.27], [0.14, 1.42, -0.14]], 0.028, 12, 5), BK);
    add(lower, hoseGeo([[-0.2, 0.18, -0.18], [-0.28, 0.52, -0.32], [-0.25, 0.9, -0.33], [-0.16, 1.24, -0.25], [-0.1, 1.42, -0.13]], 0.018, 12, 5), C2.pipeBlue);
    add(lower, geoBox(0.34, 0.1, 0.16, 0, 0.7, -0.34), DK);
    add(lower, geoBox(0.32, 0.1, 0.14, 0, 1.18, -0.3), DK);
    add(lower, geoBox(0.12, 0.18, 0.12, 0.22, 0.28, -0.2), OD);

    // ---- upper arm + elbow gearbox
    const upper = [];
    add(upper, geoCyl(0.24, 0.25, 0.58, 18, 0, 0, 0, 0, 0, PI2), DK);
    add(upper, geoCyl(0.17, 0.18, 0.07, 14, -0.33, 0, 0, 0, 0, PI2), OR);
    add(upper, geoCyl(0.17, 0.18, 0.07, 14, 0.33, 0, 0, 0, 0, PI2), OR);
    add(upper, geoCyl(0.12, 0.13, 0.055, 12, -0.37, 0, 0, 0, 0, PI2), ST);
    add(upper, geoCyl(0.12, 0.13, 0.055, 12, 0.37, 0, 0, 0, 0, PI2), ST);
    add(upper, geoCyl(0.21, 0.25, 0.34, 20, 0, 0.25, 0), OR);
    add(upper, geoCyl(0.125, 0.21, 1.0, 20, 0, 0.82, 0), OR);
    add(upper, geoCyl(0.14, 0.16, 0.1, 16, 0, 0.71, 0), OD);
    add(upper, geoCyl(0.16, 0.18, 0.14, 16, 0, 1.3, 0), DK);
    add(upper, geoCyl(0.12, 0.12, 0.07, 12, 0.23, 1.2, 0, 0, 0, PI2), ST);
    // elbow servo, compact wire-feeder canister and yellow wire-guide ring
    add(upper, geoCyl(0.14, 0.16, 0.34, 16, 0, 0.24, -0.27, PI2, 0, 0), DK);
    add(upper, geoCyl(0.115, 0.115, 0.07, 12, 0, 0.24, -0.47, PI2, 0, 0), OR);
    add(upper, geoCyl(0.16, 0.18, 0.34, 16, 0, 0.78, -0.28, PI2, 0, 0), BK);
    add(upper, geoCyl(0.13, 0.13, 0.07, 12, 0, 0.78, -0.49, PI2, 0, 0), DK);
    add(upper, geoCyl(0.08, 0.09, 0.14, 12, 0, 0.78, -0.55, PI2, 0, 0), ST);
    add(upper, geoCyl(0.155, 0.17, 0.055, 16, 0, 1.02, 0), Y);
    add(upper, hoseGeo([[0.15, 0.08, -0.16], [0.25, 0.38, -0.32], [0.24, 0.75, -0.37], [0.16, 1.08, -0.3], [0.09, 1.34, -0.16]], 0.04, 12, 5), BK);
    add(upper, hoseGeo([[0.19, 0.1, -0.12], [0.29, 0.4, -0.26], [0.28, 0.74, -0.31], [0.18, 1.06, -0.25], [0.12, 1.32, -0.12]], 0.026, 12, 5), BK);
    add(upper, hoseGeo([[-0.17, 0.1, -0.14], [-0.26, 0.4, -0.28], [-0.22, 0.76, -0.31], [-0.14, 1.08, -0.23], [-0.08, 1.32, -0.11]], 0.018, 12, 5), C2.pipeBlue);
    add(upper, geoBox(0.28, 0.1, 0.16, 0, 0.55, -0.32), DK);
    add(upper, geoBox(0.24, 0.09, 0.14, 0, 1.06, -0.27), DK);

    // ---- compact wrist, servo spot gun and air/water hoses
    const wrist = [];
    add(wrist, geoCyl(0.17, 0.18, 0.42, 18, 0, 0, 0, 0, 0, PI2), DK);
    add(wrist, geoCyl(0.12, 0.13, 0.06, 12, -0.23, 0, 0, 0, 0, PI2), OR);
    add(wrist, geoCyl(0.12, 0.13, 0.06, 12, 0.23, 0, 0, 0, 0, PI2), OR);
    add(wrist, geoCyl(0.08, 0.09, 0.05, 10, -0.26, 0, 0, 0, 0, PI2), ST);
    add(wrist, geoCyl(0.08, 0.09, 0.05, 10, 0.26, 0, 0, 0, 0, PI2), ST);
    add(wrist, geoCyl(0.085, 0.15, 0.36, 16, 0, 0.24, 0.04), DK);
    add(wrist, geoCyl(0.11, 0.12, 0.06, 14, 0, 0.45, 0.05), ST);
    add(wrist, geoCyl(0.085, 0.095, 0.05, 12, 0, 0.5, 0.06), OR);
    add(wrist, geoCyl(0.1, 0.12, 0.26, 14, 0, 0.32, -0.2, PI2, 0, 0), BK);
    add(wrist, geoCyl(0.085, 0.085, 0.06, 12, 0, 0.32, -0.36, PI2, 0, 0), ST);
    // gun body and rounded C-frame
    add(wrist, geoCyl(0.09, 0.11, 0.24, 14, 0, 0.6, 0), DK);
    add(wrist, capsule(0.045, 0.23, 0, 0.88, 0.15, "z"), DK);
    add(wrist, capsule(0.045, 0.23, 0, 0.66, 0.15, "z"), DK);
    add(wrist, capsule(0.05, 0.13, 0, 0.77, -0.02, "y"), DK);
    add(wrist, capsule(0.02, 0.16, 0.055, 0.88, 0.16, "z"), ST);
    add(wrist, capsule(0.02, 0.16, -0.055, 0.88, 0.16, "z"), ST);
    // electrode holders and copper tips
    add(wrist, geoCyl(0.038, 0.045, 0.09, 12, 0, 0.82, 0.26), M);
    add(wrist, geoCyl(0.038, 0.045, 0.09, 12, 0, 0.70, 0.26), M);
    add(wrist, geoCyl(0.03, 0.034, 0.06, 10, 0, 0.785, 0.26), OD);
    add(wrist, geoCyl(0.03, 0.034, 0.06, 10, 0, 0.735, 0.26), OD);
    add(wrist, geoCyl(0.11, 0.13, 0.28, 14, 0, 0.56, -0.16, PI2, 0, 0), BK);
    add(wrist, geoCyl(0.09, 0.09, 0.07, 12, 0, 0.56, -0.34, PI2, 0, 0), OD);
    // wrist dress hoses
    add(wrist, hoseGeo([[0.13, 0.14, -0.13], [0.2, 0.36, -0.2], [0.17, 0.58, -0.14], [0.08, 0.7, -0.02]], 0.03, 10, 5), BK);
    add(wrist, hoseGeo([[-0.13, 0.14, -0.11], [-0.19, 0.36, -0.17], [-0.16, 0.56, -0.1], [-0.07, 0.68, 0.02]], 0.022, 10, 5), C2.pipeBlue);

    return { turret: geoMerge(turret), lower: geoMerge(lower), upper: geoMerge(upper), wrist: geoMerge(wrist) };
  }

  /* 2.0 giga-cast BIW content: rear underbody + front structure
     castings ride on every welded body shell in the Z03 cells. */
  function biwCastingGeo() {
    return geoMerge([
      // rear underbody casting at the -X end
      geoBox(0.46, 0.58, 1.35, -2.16, 0.47, 0),
      geoBox(0.3, 0.18, 1.5, -2.36, 0.27, 0),
      geoBox(0.7, 0.16, 0.14, -2.2, 0.17, 0.66), geoBox(0.7, 0.16, 0.14, -2.2, 0.17, -0.66),
      geoCyl(0.18, 0.24, 0.52, 14, -2.0, 0.6, 0.52), geoCyl(0.18, 0.24, 0.52, 14, -2.0, 0.6, -0.52),
      geoBox(0.34, 0.1, 0.38, -2.0, 0.88, 0.52), geoBox(0.34, 0.1, 0.38, -2.0, 0.88, -0.52),
      // front structure casting at the +X end
      geoBox(0.4, 0.5, 1.25, 2.12, 0.4, 0),
      geoBox(0.26, 0.16, 1.38, 2.3, 0.23, 0),
      geoBox(0.6, 0.15, 0.14, 2.18, 0.17, 0.58), geoBox(0.6, 0.15, 0.14, 2.18, 0.17, -0.58),
      geoCyl(0.16, 0.22, 0.5, 14, 1.98, 0.58, 0.48), geoCyl(0.16, 0.22, 0.5, 14, 1.98, 0.58, -0.48),
      geoBox(0.3, 0.1, 0.34, 1.98, 0.85, 0.48), geoBox(0.3, 0.1, 0.34, 1.98, 0.85, -0.48),
    ]);
  }
  function bodyConveyor(x0, x1, z) {
    const len = x1 - x0, cx = (x0 + x1) / 2;
    b(len, 0.18, 0.18, cx, 0.62, z - 0.66, MAT.galv);
    b(len, 0.18, 0.18, cx, 0.62, z + 0.66, MAT.galv);
    b(len, 0.1, 0.42, cx, 0.58, z, MAT.steelDark, { cast: false });
    for (let xx = x0 + 0.8; xx < x1; xx += 3.1) {
      for (const sz of [-0.66, 0.66]) b(0.12, 0.62, 0.12, xx, 0.31, z + sz, MAT.galv, { cast: false });
      b(0.1, 0.06, 1.5, xx, 0.56, z, MAT.galv, { cast: false });
    }
    for (let xx = x0 + 0.35; xx < x1 - 0.2; xx += 0.72) {
      cyc(0.095, 0.095, 1.36, 6, xx, 0.75, z, MAT.galv, { rotX: PI2, cast: false });
    }
    for (const ex of [x0, x1]) {
      b(0.2, 1.35, 2.0, ex, 1.32, z, MAT.machineDark, { cast: false });
      b(0.5, 0.55, 0.5, ex + (ex === x0 ? 0.35 : -0.35), 0.5, z + 0.95, MAT.machineDark, { cast: false });
    }
    floorLine(x0, z - 1.05, x1, z - 1.05, 0.08, MAT.yellow);
    floorLine(x0, z + 1.05, x1, z + 1.05, 0.08, MAT.yellow);
  }

  function buildWeldCell(cx, cz, ci) {
    const hw = 3.5, hd = 2.75;
    // guard fences on the two long sides
    fenceSeg(cx - hw, cz - hd, cx + hw, cz - hd, 2.0);
    fenceSeg(cx - hw, cz + hd, cx + hw, cz + hd, 2.0);
    // west light curtain (conveyor opening): parallel red beams between two posts
    const fx = cx - hw;
    for (const sz of [-1, 1]) b(0.09, 2.75, 0.09, fx, 1.375, cz + sz * 1.1, MAT.machineDark, { cast: false });
    for (let i = 0; i < 9; i++) b(0.02, 0.024, 2.2, fx, 0.35 + i * 0.235, cz, MAT.ledRed, { cast: false });
    b(0.1, 0.1, 0.1, fx, 2.7, cz - 1.1, MAT.ledRed, { cast: false });
    b(0.1, 0.1, 0.1, fx, 2.7, cz + 1.1, MAT.ledRed, { cast: false });
    // cell outline + number sign
    floorLine(cx - hw, cz - hd, cx + hw, cz - hd, 0.1, MAT.yellow);
    floorLine(cx + hw, cz - hd, cx + hw, cz + hd, 0.1, MAT.yellow);
    signBoard("tag_WB-0" + (ci + 1), 0.6, 0.3, cx, 2.28, cz + hd + 0.07, 0);
    // 2.0 Model 3 BIW callouts: casting type + stamped closures, on the viewing fence
    const row = ci >> 2;
    const viewZ = row === 0 ? cz - hd - 0.07 : cz + hd + 0.07;
    const viewRot = row === 0 ? PI : 0;
    signBoard(ci % 2 === 0 ? "tag_REAR" : "tag_FRONT", 0.58, 0.29, cx + 1.85, 1.55, viewZ, viewRot);
    signBoard("tag_STAMP", 0.58, 0.29, cx - 1.85, 1.55, viewZ, viewRot);
    // cable tray along the north fence
    b(6.4, 0.1, 0.3, cx, 1.72, cz - hd + 0.16, MAT.galv, { cast: false });
    b(6.4, 0.16, 0.08, cx, 1.63, cz - hd + 0.02, MAT.steelDark, { cast: false });
    // ---- robot rig
    const rx = cx, rz = cz - 2.0;
    const rig = new T.Group();
    rig.position.set(rx, 0, rz);
    const turret = new T.Object3D(); turret.position.set(0, 0.55, 0); rig.add(turret);
    const shoulder = new T.Object3D(); shoulder.position.set(0, 0.95, 0.05); turret.add(shoulder);
    const elbow = new T.Object3D(); elbow.position.set(0, 1.5, 0); shoulder.add(elbow);
    const wrist = new T.Object3D(); wrist.position.set(0, 1.4, 0); elbow.add(wrist);
    rig.updateMatrixWorld(true);
    WELD.push({
      rig: rig, turret: turret, shoulder: shoulder, elbow: elbow, wrist: wrist,
      wb: ci >> 1, phase: 0.31 + ci * 0.37, sparkT: 0,
    });
    // static 2.0 cast robot base: graphite plinth, bearing ring, orange turret collar
    cyb(0.63, 0.7, 0.16, 20, rx, 0, rz, MAT.machineDark);
    cyb(0.54, 0.6, 0.1, 20, rx, 0.16, rz, MAT.machineGrey, { cast: false });
    cyb(0.47, 0.54, 0.27, 20, rx, 0.26, rz, MAT.orange);
    cyb(0.45, 0.48, 0.05, 20, rx, 0.5, rz, MAT.steelDark, { cast: false });
    b(0.26, 0.06, 0.26, rx + 0.48, 0.03, rz + 0.42, MAT.machineDark, { cast: false });
    b(0.12, 0.5, 0.12, rx - 0.5, 0.3, rz + 0.5, MAT.black, { cast: false });
    // robot controller cabinet
    const kx = cx + 2.55, kz = cz - 2.35;
    bb(0.95, 1.7, 0.55, kx, 0, kz, MAT.machineDark);
    b(0.85, 0.05, 0.5, kx, 1.06, kz, MAT.galv, { cast: false });
    pl(0.42, 0.26, kx, 1.46, kz + 0.285, MAT.screen);
    b(0.36, 0.05, 0.04, kx, 0.97, kz + 0.29, MAT.ledWhite, { cast: false });
    b(0.12, 0.06, 0.05, kx + 0.35, 1.55, kz + 0.28, MAT.ledAmber, { cast: false });
    // tip dresser + wire spool stand
    bb(0.5, 0.9, 0.45, cx - 2.6, 0, cz - 2.35, MAT.machineDark);
    b(0.4, 0.06, 0.35, cx - 2.6, 0.95, cz - 2.35, MAT.galv, { cast: false });
    cyb(0.28, 0.28, 0.5, 10, cx - 3.05, 0.6, cz - 1.9, MAT.steelDark, { cast: false });
    // ---- fixture / clamps around the shell dwell position
    b(4.7, 0.12, 1.9, cx, 0.7, cz, MAT.galv, { cast: false });
    for (const sx of [-1.75, 0, 1.75]) b(0.18, 0.34, 1.9, cx + sx, 0.89, cz, MAT.machineDark, { cast: false });
    for (const sx of [-1.65, 1.65]) for (const sz of [-1, 1]) {
      b(0.22, 0.62, 0.22, cx + sx, 0.5, cz + sz * 1.16, MAT.galv, { cast: false });
      b(0.2, 0.16, 0.34, cx + sx, 0.98, cz + sz * (1.16 - 0.14), MAT.machineDark, { cast: false });
      b(0.1, 0.18, 0.1, cx + sx, 1.1, cz + sz * 1.16, MAT.ledRed, { cast: false });
    }
    // ---- fume extraction hood + duct to the truss line
    const hx = cx, hz = cz - 1.65;
    for (const sx of [-1.5, 1.5]) for (const sz of [-1.0, 1.0]) b(0.1, 0.9, 0.1, hx + sx, 4.35, hz + sz, MAT.galv, { cast: false });
    b(3.2, 0.1, 2.2, hx, 4.85, hz, MAT.galv, { cast: false });
    b(3.4, 0.13, 2.4, hx, 4.95, hz, MAT.galv, { cast: false });
    for (let k = 0; k < 5; k++) b(0.14, 0.28, 2.0, hx - 1.3 + k * 0.65, 4.72, hz, MAT.machineDark, { cast: false });
    b(3.5, 0.06, 0.08, hx, 5.04, hz + 1.23, MAT.yellow, { cast: false });
    cyb(0.26, 0.26, 8.3, 10, hx, 5.02, hz, MAT.machineGrey, { cast: false });
    for (const sx of [-1.45, 1.45]) for (const sz of [-0.95, 0.95]) beam([hx, 7.4, hz], [hx + sx, 5.02, hz + sz], 0.04, 0.04, MAT.galv, { cast: false });
    for (const dy of [6.4, 8.4, 10.6]) cyb(0.34, 0.34, 0.1, 10, hx, dy, hz, MAT.galv, { cast: false });
    // ---- cell floor hazard at the aisle side
    hazardBand(cx, cz + hd + 0.45, 6.4, 0.24, true);
  }

  function buildBodySign() {
    const z = 32.6, x0 = -39.6, x1 = -33.6, y = 4.9, cx = (x0 + x1) / 2;
    for (const px of [x0, x1]) {
      bb(0.22, y, 0.22, px, 0, z, MAT.galv);
      bb(0.62, 0.06, 0.62, px, 0, z, MAT.machineDark, { cast: false });
    }
    b(x1 - x0, 0.22, 0.26, cx, y, z, MAT.galv);
    signBoard("body", 3.2, 0.8, cx, y - 0.62, z + 0.11, 0);
    b(3.5, 0.06, 0.1, cx, y - 1.1, z + 0.14, MAT.yellow, { cast: false });
  }

  function buildZ03() {
    for (const rz of WELD_ROWS) bodyConveyor(-46.3, -14.4, rz);
    const parts = robotLinks();
    // one shared vertex-coloured material keeps the four instanced link
    // groups at four draw calls while allowing orange paint, steel castings
    // and black dress-pack hose to coexist in the same robot.
    const robotMat = new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.47, metalness: 0.4, envMapIntensity: 0.82,
    });
    RTUR = inst(parts.turret, robotMat, 8);
    RLOW = inst(parts.lower, robotMat, 8);
    RUP = inst(parts.upper, robotMat, 8);
    RWR = inst(parts.wrist, robotMat, 8);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) buildWeldCell(WELD_X[c], WELD_ROWS[r], r * 4 + c);
    BIW_INST = inst(biwGeo(), MAT.machineWhite, 8);
    for (let i = 0; i < 8; i++) { _m0.makeTranslation(biwX[i], 0.78, WELD_ROWS[i < 4 ? 0 : 1]); BIW_INST.setMatrixAt(i, _m0); }
    CASTING_INST = inst(biwCastingGeo(), MAT.machineGrey, 8);
    for (let i = 0; i < 8; i++) { _m0.makeTranslation(biwX[i], 0.78, WELD_ROWS[i < 4 ? 0 : 1]); CASTING_INST.setMatrixAt(i, _m0); }

    // row aisle markings
    for (const rz of WELD_ROWS) {
      floorLine(-46.4, rz - 3.1, -11.2, rz - 3.1, 0.09, MAT.machineWhite);
      floorLine(-46.4, rz + 3.1, -11.2, rz + 3.1, 0.09, MAT.machineWhite);
    }
    hazardBand(-30, 20, 34, 0.28, true);
    // part racks in the central aisle between rows
    for (let r = 0; r < 3; r++) {
      const rx = -39.5 + r * 8.6, rz = 20.1;
      for (const sx of [-1.1, 1.1]) for (const sz of [-0.6, 0.6]) b(0.12, 1.9, 0.12, rx + sx, 0.95, rz + sz, MAT.galv, { cast: false });
      b(2.4, 0.12, 1.3, rx, 0.55, rz, MAT.galv, { cast: false });
      b(2.4, 0.12, 1.3, rx, 1.5, rz, MAT.galv, { cast: false });
      b(2.1, 0.06, 1.1, rx, 0.62, rz, MAT.galv, { cast: false });
      b(2.1, 0.06, 1.1, rx, 1.57, rz, MAT.galv, { cast: false });
      for (let p = 0; p < 2; p++) b(1.9, 0.9, 0.06, rx, 1.05, rz - 0.2 + p * 0.4, MAT.galv, { cast: false, rotX: 0.08 });
      b(0.4, 0.3, 0.1, rx - 1.0, 2.0, rz + 0.62, MAT.ledAmber, { cast: false });
    }
    // material totes near the east end
    for (let r = 0; r < 4; r++) {
      bb(0.9, 0.85, 0.9, -13.6 - (r % 2) * 1.1, 0, 8.4 + r * 1.0, MAT.machineDark, { cast: false });
      b(0.92, 0.06, 0.92, -13.6 - (r % 2) * 1.1, 0.85, 8.4 + r * 1.0, MAT.yellow, { cast: false });
    }
    // operator pulpit on the south aisle
    const px = -30.5, pz = 31.2;
    bb(2.6, 1.5, 1.9, px, 0, pz, MAT.machineWhite);
    bb(2.6, 0.1, 1.9, px, 1.5, pz, MAT.machineDark, { cast: false });
    b(2.4, 0.9, 0.06, px, 0.95, pz - 0.98, MAT.glassClear, { cast: false });
    for (let k = -1; k <= 1; k++) b(0.1, 0.9, 0.1, px + k * 1.2, 0.95, pz - 0.98, MAT.galv, { cast: false });
    b(0.8, 0.5, 0.06, px, 1.9, pz - 0.98, MAT.machineDark, { cast: false });
    signBoard("body", 1.7, 0.43, px, 1.86, pz - 1.06, PI);
    buildBodySign();

    // ---- stations WB-01..04 (each covers 2 cells) + status masts
    for (let k = 0; k < 4; k++) {
      const row = k < 2 ? 0 : 1;
      const mx = k % 2 === 0 ? -37.5 : -19.5;
      const mz = WELD_ROWS[row] - 2.75;
      b(0.1, 5.2, 0.1, mx, 2.6, mz, MAT.galv, { cast: false });
      b(0.26, 0.06, 0.26, mx, 0.03, mz, MAT.machineDark, { cast: false });
      beaconPost(mx, 5.2, mz, 0.16);
      WB_ST.push(regStation("WB-0" + (k + 1), "Z03", "压铸车身焊装单元 0" + (k + 1) + " · GIGA BIW", "robot", mx, 5.45, mz, 58));
    }
    // pick proxies per weld group
    for (let k = 0; k < 4; k++) {
      const row = k < 2 ? 0 : 1;
      const bx = k % 2 === 0 ? -37.5 : -19.5;
      addPickProxy(ROOT, {
        kind: "machine", id: "WB-0" + (k + 1), title: "压铸车身焊装单元 0" + (k + 1) + " · GIGA BIW CELLS",
        zone: "Z03", anchor: { x: bx, y: 4.6, z: WELD_ROWS[row] },
      }, 16.8, 5.0, 6.2, bx, 2.6, WELD_ROWS[row]);
    }
  }

  function tickZ03(t, dt) {
    for (let i = 0; i < WELD.length; i++) {
      const R = WELD[i];
      const st = WB_ST[R.wb];
      const run = st.state !== "down";
      if (run) R.phase += (dt / (8.0 + i * 0.23)) * (st.state === "idle" ? 0.4 : 1);
      const ph = R.phase * TAU;
      R.turret.rotation.y = 0.24 * Math.sin(ph * 0.5 + i * 0.9);
      R.shoulder.rotation.x = 0.55 + 0.16 * Math.sin(ph + i * 0.7);
      R.elbow.rotation.x = 1.45 + 0.1 * Math.sin(ph + i * 0.7 + 1.1);
      R.wrist.rotation.x = 0.9 + 0.1 * Math.sin(ph + i * 0.4 + 2.0);
      R.rig.updateMatrixWorld(true);
      RTUR.setMatrixAt(i, R.turret.matrixWorld);
      RLOW.setMatrixAt(i, R.shoulder.matrixWorld);
      RUP.setMatrixAt(i, R.elbow.matrixWorld);
      RWR.setMatrixAt(i, R.wrist.matrixWorld);
      const fi = FLASH_BASE + i;
      const welding = run && Math.sin(ph + i * 0.7) > 0.42;
      if (welding) {
        _v0.set(0, 0.76, 0.26).applyMatrix4(R.wrist.matrixWorld);
        R.sparkT -= dt;
        if (R.sparkT <= 0) { R.sparkT = 0.055 + rng() * 0.06; spawnSparks(_v0.x, _v0.y, _v0.z, 2, 1); }
        GLOW_POS[fi * 3] = _v0.x; GLOW_POS[fi * 3 + 1] = _v0.y; GLOW_POS[fi * 3 + 2] = _v0.z;
        const bg = 1.0 + 0.55 * Math.sin(t * 31 + i * 2.1);
        GLOW_COL[fi * 3] = 2.1 * bg; GLOW_COL[fi * 3 + 1] = 1.55 * bg; GLOW_COL[fi * 3 + 2] = 0.85 * bg;
      } else {
        GLOW_POS[fi * 3 + 1] = -999;
        GLOW_COL[fi * 3] = 0; GLOW_COL[fi * 3 + 1] = 0; GLOW_COL[fi * 3 + 2] = 0;
      }
    }
    RTUR.instanceMatrix.needsUpdate = true;
    RLOW.instanceMatrix.needsUpdate = true;
    RUP.instanceMatrix.needsUpdate = true;
    RWR.instanceMatrix.needsUpdate = true;
    GLOW_GEO.attributes.position.needsUpdate = true;
    GLOW_GEO.attributes.color.needsUpdate = true;

    // body shells advancing west -> east, freeze when their group is down
    for (let i = 0; i < 8; i++) {
      const row = i < 4 ? 0 : 1;
      const a = WB_ST[row * 2], b2 = WB_ST[row * 2 + 1];
      let sp = 0;
      if (a.state !== "down" && b2.state !== "down") sp = (a.state === "idle" || b2.state === "idle") ? 0.12 : 0.36;
      biwX[i] += sp * dt;
      if (biwX[i] > -13.9) biwX[i] -= 32.4;
      _m0.makeTranslation(biwX[i], 0.78, WELD_ROWS[row]);
      BIW_INST.setMatrixAt(i, _m0);
      CASTING_INST.setMatrixAt(i, _m0);
    }
    BIW_INST.instanceMatrix.needsUpdate = true;
    CASTING_INST.instanceMatrix.needsUpdate = true;
  }

  /* ============================================================
     Z04 · MODEL 3 PAINT SHOP — 2.0 booth + robots + oven + AHUs,
     re-themed for the Model 3 paint palette and 3.0 process flow.
     ============================================================ */
  const BOOTH = { x0: -9, x1: 6, z0: -31, z1: -8, h: 8 };
  const OVEN = { x0: 6, x1: 13, z0: -29, z1: -10, h: 6 };
  let PT_ST = null, OV_ST = null;
  let PAINT_PATH = null;
  const PB_D = [0, 16, 32, 48];
  const PAINT = [];
  let PAINT_ARM = null;
  let BODY_INST = null, BODY_GLASS = null;
  const _pathOut = new Float32Array(5);

  function makePathLut(ctrl, n) {
    const curve = new T.CatmullRomCurve3(
      ctrl.map((p) => new T.Vector3(p[0], p[1] || 0, p[2])), false, "catmullrom", 0.15);
    const len = curve.getLength();
    const pts = new Float32Array(n * 5);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const p = curve.getPointAt(u);
      const tg = curve.getTangentAt(u);
      pts[i * 5] = p.x; pts[i * 5 + 1] = p.y; pts[i * 5 + 2] = p.z;
      const l = Math.hypot(tg.x, tg.z) || 1;
      pts[i * 5 + 3] = tg.x / l; pts[i * 5 + 4] = tg.z / l;
    }
    return { pts: pts, n: n, len: len, step: len / (n - 1) };
  }

  function samplePath(P, d, out) {
    let t = d % P.len;
    if (t < 0) t += P.len;
    let f = t / P.step;
    let i0 = Math.floor(f);
    if (i0 >= P.n - 1) i0 = P.n - 2;
    const fr = f - i0;
    const a = i0 * 5, b2 = (i0 + 1) * 5;
    out[0] = P.pts[a] + (P.pts[b2] - P.pts[a]) * fr;
    out[1] = P.pts[a + 1] + (P.pts[b2 + 1] - P.pts[a + 1]) * fr;
    out[2] = P.pts[a + 2] + (P.pts[b2 + 2] - P.pts[a + 2]) * fr;
    const hx0 = P.pts[a + 3], hz0 = P.pts[a + 4], hx1 = P.pts[b2 + 3], hz1 = P.pts[b2 + 4];
    let hx = hx0 + (hx1 - hx0) * fr, hz = hz0 + (hz1 - hz0) * fr;
    const l = Math.hypot(hx, hz) || 1;
    out[3] = hx / l; out[4] = hz / l;
    return out;
  }

  function pathBeams(P, off, dy, w, h, mat) {
    const step = 6;
    for (let i = 0; i + step < P.n; i += step) {
      const a = i * 5, b2 = (i + step) * 5;
      const hx = P.pts[a + 3], hz = P.pts[a + 4];
      const nx = -hz, nz = hx;
      const ax = P.pts[a] + nx * off, ay = P.pts[a + 1] + dy, az = P.pts[a + 2] + nz * off;
      const bx = P.pts[b2] + nx * off, by = P.pts[b2 + 1] + dy, bz = P.pts[b2 + 2] + nz * off;
      beam([ax, ay, az], [bx, by, bz], w, h, mat, { cast: false });
    }
  }

  function panelRun(ax, az, bx, bz, y0, y1, mat, thick, cast) {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    if (len < 0.01) return;
    b(len, y1 - y0, thick || 0.18, (ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2, mat,
      { rotY: Math.atan2(-dz, dx), cast: cast === false ? false : true });
  }
  function glassRun(ax, az, bx, bz, y0, y1) {
    panelRun(ax, az, bx, bz, y0, y1, MAT.glassClear, 0.07, false);
  }
  function frameRun(ax, az, bx, bz, y0, y1, step) {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    const rotY = Math.atan2(-dz, dx);
    const n = Math.max(1, Math.round(len / step));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      b(0.16, y1 - y0, 0.27, ax + dx * t, (y0 + y1) / 2, az + dz * t, MAT.galv, { rotY: rotY, cast: false });
    }
    for (const yy of [y0, (y0 + y1) / 2, y1]) {
      b(len, 0.13, 0.25, (ax + bx) / 2, yy, (az + bz) / 2, MAT.galv, { rotY: rotY, cast: false });
    }
  }
  function boothWall(ax, az, bx, bz) {
    panelRun(ax, az, bx, bz, 0, 0.95, MAT.machineWhite, 0.18, true);
    glassRun(ax, az, bx, bz, 0.95, 6.0);
    panelRun(ax, az, bx, bz, 6.0, 8.0, MAT.machineWhite, 0.18, true);
    frameRun(ax, az, bx, bz, 0.95, 6.0, 2.6);
    panelRun(ax, az, bx, bz, 0, 0.14, MAT.machineDark, 0.22, false);
    panelRun(ax, az, bx, bz, 7.86, 8.0, MAT.galv, 0.24, false);
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    const rotY = Math.atan2(-dz, dx);
    const n = Math.max(2, Math.round(len / 1.25));
    for (let i = 1; i < n; i++) b(0.035, 0.95, 0.2, ax + dx * i / n, 0.475, az + dz * i / n, MAT.machineGrey, { rotY: rotY, cast: false });
    // yellow base band inside the booth
    b(len, 0.16, 0.06, (ax + bx) / 2, 0.88, (az + bz) / 2, MAT.yellow, { rotY: rotY, cast: false });
  }

  function paintedBodyGeo() {
    return geoMerge([
      geoBox(4.4, 0.12, 1.7, 0, 0.12, 0),
      geoBox(4.5, 0.56, 1.82, 0, 0.48, 0),
      geoBox(1.15, 0.14, 1.62, 1.6, 0.82, 0),
      geoBox(0.85, 0.14, 1.62, -1.9, 0.83, 0),
      geoBox(4.2, 0.12, 0.1, 0, 0.3, 0.9),
      geoBox(4.2, 0.12, 0.1, 0, 0.3, -0.9),
      geoBox(0.09, 0.55, 0.1, 0.75, 1.02, 0.78, 0, 0, -0.12),
      geoBox(0.09, 0.55, 0.1, 0.75, 1.02, -0.78, 0, 0, -0.12),
      geoBox(0.09, 0.55, 0.1, -0.35, 1.02, 0.8),
      geoBox(0.09, 0.55, 0.1, -0.35, 1.02, -0.8),
      geoBox(0.09, 0.55, 0.1, -1.5, 1.02, 0.78, 0, 0, 0.15),
      geoBox(0.09, 0.55, 0.1, -1.5, 1.02, -0.78, 0, 0, 0.15),
      geoBox(2.35, 0.08, 1.7, -0.3, 1.33, 0),
    ]);
  }
  function paintedGlassGeo() {
    return geoMerge([geoBox(2.15, 0.5, 1.74, -0.3, 1.02, 0)]);
  }

  function buildPaintConveyor() {
    const ctrl = [
      [-7.4, 0.86, -8.7], [-7.4, 0.86, -26.2], [2.6, 0.86, -26.2],
      [4.4, 0.86, -20.4], [-6.2, 0.86, -20.4], [-6.2, 0.86, -14.4], [6.4, 0.86, -14.4],
    ];
    PAINT_PATH = makePathLut(ctrl, 220);
    pathBeams(PAINT_PATH, 0, -0.05, 1.16, 0.08, MAT.black);
    pathBeams(PAINT_PATH, -0.66, 0.05, 0.09, 0.15, MAT.galv);
    pathBeams(PAINT_PATH, 0.66, 0.05, 0.09, 0.15, MAT.galv);
    for (let i = 6; i < PAINT_PATH.n; i += 26) {
      const x = PAINT_PATH.pts[i * 5], z = PAINT_PATH.pts[i * 5 + 2];
      b(0.1, 0.8, 0.1, x, 0.4, z, MAT.galv, { cast: false });
      b(0.1, 0.06, 1.1, x, 0.78, z, MAT.galv, { cast: false });
    }
    // floor guides
    floorLine(-7.6, -8.9, -7.6, -26.3, 0.07, MAT.yellow);
    floorLine(2.8, -26.4, 4.6, -20.2, 0.07, MAT.yellow);
  }

  function buildPaintRobot(x, z, yaw, colHex, ph) {
    /* 2.0 paint robot pedestal: layered graphite base, ivory tapered
       column, orange servo band and graphite wrist yoke. */
    cyb(0.6, 0.68, 0.14, 20, x, 0, z, MAT.machineDark);
    cyb(0.5, 0.56, 0.12, 20, x, 0.14, z, MAT.machineGrey, { cast: false });
    cyb(0.4, 0.5, 0.72, 20, x, 0.26, z, MAT.machineWhite);
    cyb(0.37, 0.4, 0.1, 20, x, 0.98, z, MAT.steelDark, { cast: false });
    cyb(0.23, 0.33, 1.82, 20, x, 1.08, z, MAT.machineWhite);
    cyb(0.265, 0.288, 0.1, 20, x, 2.46, z, MAT.orange, { cast: false });
    cyb(0.3, 0.34, 0.32, 20, x, 2.84, z, MAT.machineDark);
    cyb(0.28, 0.31, 0.22, 20, x, 3.12, z, MAT.machineWhite);
    cyb(0.27, 0.29, 0.18, 20, x, 3.32, z, MAT.machineDark);
    // service conduit and cast junction box on the pedestal
    polylineTube(ST, [[x + 0.48, 0.2, z + 0.12], [x + 0.54, 1.0, z + 0.18], [x + 0.44, 2.2, z + 0.14], [x + 0.32, 3.1, z + 0.06]], 0.04, MAT.black, 12);
    b(0.24, 0.3, 0.18, x - 0.42, 1.12, z + 0.12, MAT.machineDark, { cast: false });
    b(0.16, 0.06, 0.04, x - 0.42, 1.18, z + 0.22, MAT.ledAmber, { cast: false });
    b(0.06, 0.05, 0.38, x + 0.39, 2.18, z, MAT.black, { cast: false });
    const piv = new T.Object3D();
    piv.position.set(x, 3.52, z);
    piv.rotation.y = yaw;
    piv.updateMatrixWorld(true);
    PAINT.push({ piv: piv, yaw: yaw, ph: ph });
    _c0.set(colHex);
    PAINT_ARM.setColorAt(PAINT.length - 1, _c0);
  }
  function buildZ04() {
    const bx0 = BOOTH.x0, bx1 = BOOTH.x1, bz0 = BOOTH.z0, bz1 = BOOTH.z1;
    // ---- booth walls (south wall has the body/personnel entry)
    boothWall(bx0, bz0, bx1, bz0);                       // north
    boothWall(bx0, bz0, bx0, -11.5);                     // west (N part)
    boothWall(bx0, -10.5, bx0, bz1);                     // west (S part)
    panelRun(bx0, -11.5, bx0, -10.5, 2.15, 8.0, MAT.machineWhite, 0.18, true);
    boothWall(bx0, bz1, -8.5, bz1);                      // south (west stub)
    boothWall(-6.7, bz1, bx1, bz1);                      // south (main)
    panelRun(-8.5, bz1, -6.7, bz1, 2.35, 8.0, MAT.machineWhite, 0.18, true);
    panelRun(-8.5, bz1, -6.7, bz1, 0.0, 0.2, MAT.galv, 0.2, false);
    glassRun(-8.5, bz1, -6.7, bz1, 2.35, 6.0);
    frameRun(-8.5, bz1, -6.7, bz1, 2.35, 6.0, 1.7);
    // east wall (shared with the oven) with the oven mouth
    boothWall(bx1, bz0, bx1, -20.0);
    boothWall(bx1, -12.0, bx1, bz1);
    panelRun(bx1, -20.0, bx1, -12.0, 4.9, 8.0, MAT.machineWhite, 0.18, true);
    frameRun(bx1, -20.0, bx1, -12.0, 4.9, 6.0, 2.6);
    // door frames + hazard markings at the openings
    for (const sz of [-1, 1]) b(0.14, 2.4, 0.14, -8.55 + (sz + 1) * 0.925, 1.2, bz1, MAT.galv, { cast: false });
    b(1.9, 0.12, 0.16, -7.6, 2.38, bz1, MAT.galv, { cast: false });
    hazardBand(-7.6, bz1 + 0.85, 2.2, 0.28, true);
    hazardBand(-7.6, bz1 - 0.9, 2.2, 0.28, true);
    floorLine(-6.4, bz1 + 6.0, -6.4, bz1 + 0.6, 0.1, MAT.machineWhite);
    // ---- booth roof: frame + translucent panels
    for (const zz of [bz0, bz1]) b(bx1 - bx0, 0.28, 0.3, (bx0 + bx1) / 2, 8.12, zz, MAT.galv);
    for (let k = 0; k <= 4; k++) {
      const xx = bx0 + (bx1 - bx0) * k / 4;
      b(0.3, 0.28, bz1 - bz0, xx, 8.12, (bz0 + bz1) / 2, MAT.galv);
      beam([xx, 8.0, bz0 + 0.4], [xx, 8.0, bz1 - 0.4], 0.16, 0.16, MAT.galv, { cast: false });
    }
    for (let c = 0; c < 3; c++) {
      for (let r = 0; r < 4; r++) {
        const px = bx0 + 2.5 + c * (bx1 - bx0 - 5) / 2;
        const pz = bz0 + 2.9 + r * (bz1 - bz0 - 5.8) / 3;
        b(4.55, 0.045, 5.6, px, 8.02, pz, MAT.glassClear, { cast: false, receive: false });
      }
    }
    // ceiling light grid (inside)
    for (let c = 0; c < 5; c++) {
      for (let r = 0; r < 3; r++) {
        b(1.5, 0.1, 0.22, bx0 + 2.0 + c * (bx1 - bx0 - 4) / 4, 7.42, bz0 + 3.4 + r * 7.0, M_BOOTH_LIGHT, { cast: false });
      }
    }
    // extract plenum + grilles
    b(4.2, 1.0, 2.6, -1.5, 8.85, -25.6, MAT.galv);
    for (let k = 0; k < 6; k++) b(3.9, 0.05, 0.12, -1.5, 8.32, -26.6 + k * 0.42, MAT.machineDark, { cast: false });
    // ---- interior: conveyor, bodies, paint robots, cabinets
    buildPaintConveyor();
    /* MODEL 2.0 paint robot: rounded tapered castings, servo/gearbox
       drums, compact wrist and a flared bell-cup atomizer. Vertex colours
       keep the per-robot white / red / blue instance tint. */
    const armList = [];
    const aAdd = (geo, hex) => { if (geo) { tintGeo(geo, hex); armList.push(geo); } };
    const capX = (r, len, x, y, z) => {
      const g = new T.CapsuleGeometry(r, len, 4, 14);
      g.applyMatrix4(new T.Matrix4().makeRotationZ(PI2));
      if (x || y || z) g.translate(x || 0, y || 0, z || 0);
      return g;
    };
    // rotating turret ring on the pedestal and white shoulder casting
    aAdd(geoCyl(0.34, 0.36, 0.18, 20, 0, -0.07, 0), C2.machineDark);
    aAdd(geoCyl(0.3, 0.32, 0.06, 20, 0, 0.03, 0), C2.steel);
    aAdd(geoCyl(0.26, 0.28, 0.12, 20, 0, 0.09, 0), C2.machineWhite);
    aAdd(geoCyl(0.2, 0.26, 0.28, 18, 0, 0.06, 0.05), C2.machineWhite);
    // rounded shoulder servo/gearbox drum across X
    aAdd(capX(0.27, 0.16, 0, 0.14, 0.16), C2.machineDark);
    aAdd(geoCyl(0.16, 0.18, 0.08, 16, 0.37, 0.14, 0.16, 0, 0, PI2), C2.steel);
    aAdd(geoCyl(0.16, 0.18, 0.08, 16, -0.37, 0.14, 0.16, 0, 0, PI2), C2.steel);
    // upper arm: tapered white casting, with a compact servo housing on top
    aAdd(limbGeo([0, 0.14, 0.33], [0, 0.22, 1.17], 0.205, 0.16, 18), C2.machineWhite);
    aAdd(geoCyl(0.13, 0.15, 0.3, 16, 0, 0.34, 0.7), C2.machineDark);
    aAdd(geoCyl(0.105, 0.105, 0.09, 12, 0, 0.52, 0.7), C2.orangeDeep);
    // elbow casting and rounded joint drum
    aAdd(geoCyl(0.18, 0.22, 0.16, 18, 0, 0.22, 1.2), C2.machineWhite);
    aAdd(capX(0.22, 0.12, 0, 0.22, 1.26), C2.machineDark);
    aAdd(geoCyl(0.12, 0.13, 0.08, 16, 0.3, 0.22, 1.26, 0, 0, PI2), C2.steel);
    aAdd(geoCyl(0.12, 0.13, 0.08, 16, -0.3, 0.22, 1.26, 0, 0, PI2), C2.steel);
    aAdd(geoCyl(0.11, 0.13, 0.3, 16, 0, 0.46, 1.24, PI2, 0, 0), C2.machineDark);
    aAdd(geoCyl(0.095, 0.095, 0.06, 12, 0, 0.46, 1.43, PI2, 0, 0), C2.steel);
    // forearm sweeping down toward the workpiece
    aAdd(limbGeo([0, 0.12, 1.36], [0, -0.3, 2.18], 0.17, 0.105, 18), C2.machineWhite);
    // compact wrist casting and joint drum
    aAdd(geoCyl(0.13, 0.16, 0.2, 16, 0, -0.25, 2.2), C2.machineWhite);
    aAdd(capX(0.135, 0.08, 0, -0.32, 2.25), C2.machineDark);
    aAdd(geoCyl(0.09, 0.1, 0.06, 14, 0.21, -0.32, 2.25, 0, 0, PI2), C2.steel);
    aAdd(geoCyl(0.09, 0.1, 0.06, 14, -0.21, -0.32, 2.25, 0, 0, PI2), C2.steel);
    // bell-cup atomizer: lance, flared steel bell and dark orifice
    aAdd(limbGeo([0, -0.38, 2.34], [0, -0.64, 2.49], 0.055, 0.075, 16), C2.machineDark);
    aAdd(limbGeo([0, -0.64, 2.49], [0, -0.82, 2.58], 0.075, 0.155, 20), C2.steel);
    aAdd(limbGeo([0, -0.818, 2.581], [0, -0.832, 2.588], 0.135, 0.135, 20), C2.black);
    aAdd(geoCyl(0.085, 0.1, 0.24, 14, 0, -0.43, 2.34, 0.65, 0, 0), C2.machineDark);
    // paint / air / solvent lines routed along the arm and looped at the wrist
    aAdd(hoseGeo([[0.24, 0.24, 0.24], [0.29, 0.36, 0.65], [0.28, 0.34, 1.08], [0.3, 0.34, 1.38], [0.29, 0.08, 1.76], [0.23, -0.18, 2.1], [0.12, -0.36, 2.36]], 0.044, 16, 5), C2.black);
    aAdd(hoseGeo([[0.19, 0.2, 0.26], [0.23, 0.3, 0.66], [0.22, 0.27, 1.08], [0.24, 0.27, 1.39], [0.23, 0.02, 1.77], [0.17, -0.22, 2.11], [0.08, -0.39, 2.36]], 0.026, 16, 5), C2.black);
    aAdd(hoseGeo([[-0.2, 0.22, 0.26], [-0.25, 0.33, 0.66], [-0.24, 0.32, 1.08], [-0.26, 0.32, 1.39], [-0.24, 0.07, 1.77], [-0.19, -0.17, 2.11], [-0.09, -0.35, 2.36]], 0.03, 14, 5), C2.pipeBlue);
    // hose clamps / dress-pack saddles
    aAdd(geoCyl(0.19, 0.2, 0.08, 16, 0, 0.22, 0.55, 0, 0, 0), C2.machineDark);
    aAdd(geoCyl(0.16, 0.17, 0.08, 16, 0, 0.19, 1.13, 0, 0, 0), C2.machineDark);
    aAdd(geoCyl(0.12, 0.13, 0.07, 14, 0, -0.19, 2.03, 0.5, 0, 0), C2.machineDark);
    const armGeo = geoMerge(armList);
    const armMat = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.42, metalness: 0.25, envMapIntensity: 0.9 });
    PAINT_ARM = inst(armGeo, armMat, 4);
    buildPaintRobot(-3.4, -23.4, PI, 0xe7e2d7, 0.2);
    buildPaintRobot(2.4, -23.4, 0, 0x8f3f33, 1.7);
    buildPaintRobot(-3.4, -17.4, 0, 0x3f5f7c, 3.1);
    buildPaintRobot(3.4, -17.4, PI, 0xe7e2d7, 4.4);
    // paint store cabinets along the north wall
    for (let k = 0; k < 3; k++) {
      const cx = -7.2 + k * 1.35;
      bb(1.2, 2.0, 0.55, cx, 0, -30.3, MAT.machineWhite);
      b(1.2, 0.1, 0.6, cx, 2.0, -30.3, MAT.machineDark, { cast: false });
      b(1.24, 0.14, 0.06, cx, 1.55, -30.02, MAT.yellow, { cast: false });
      b(1.1, 0.04, 0.02, cx, 1.15, -30.02, MAT.steelDark, { cast: false });
    }
    // ---- painted-body instanced meshes (booth 4 + overhead 4)
    const bodyMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.55, envMapIntensity: 1.3 });
    BODY_INST = inst(paintedBodyGeo(), bodyMat, 8);
    BODY_GLASS = inst(paintedGlassGeo(), MAT.carGlass, 8, { cast: false });
    const bcols = [0xd9d6cc, 0x9aa4ab, 0x8f3f33, 0x3f5f7c, 0xcfd2cb, 0x2c3238, 0x8f3f33, 0x3f5f7c];
    for (let i = 0; i < 8; i++) { _c0.set(bcols[i]); BODY_INST.setColorAt(i, _c0); }
    // initial matrices
    for (let i = 0; i < 4; i++) {
      samplePath(PAINT_PATH, PB_D[i], _pathOut);
      _m0.makeRotationY(Math.atan2(-_pathOut[4], _pathOut[3]));
      _m0.setPosition(_pathOut[0], 0.86, _pathOut[2]);
      BODY_INST.setMatrixAt(i, _m0);
      BODY_GLASS.setMatrixAt(i, _m0);
    }
    // ---- oven tunnel
    buildOven();
    // ---- roof AHUs
    buildAhu(0.2, 8.0, -21.0, 3.6, 1.7, 2.3, 0);
    buildAhu(-4.8, 8.0, -11.8, 2.4, 1.4, 1.8, 1);
    buildAhu(9.4, 6.0, -13.6, 2.8, 1.6, 1.9, 2);
    // ducts from AHUs into the roof
    b(1.1, 1.0, 1.1, 0.2, 7.6, -21.0, MAT.galv, { cast: false });
    b(0.9, 0.9, 0.9, -4.8, 7.6, -11.8, MAT.galv, { cast: false });
    b(1.0, 1.0, 1.0, 9.4, 5.6, -13.6, MAT.galv, { cast: false });
    // extract duct from plenum north
    b(1.0, 0.8, 3.6, -1.5, 8.9, -29.2, MAT.galv);
    // ---- signs
    signBoard("paint", 3.2, 0.8, -1.4, 6.85, -7.88, 0);
    // exterior paint-supply pipework / louvres on the south face
    for (let k = 0; k < 3; k++) {
      const ppx = 0.6 + k * 1.1;
      b(0.09, 6.2, 0.09, ppx, 3.1, -7.9, MAT.galv, { cast: false });
      b(0.24, 0.16, 0.2, ppx, 1.55, -7.84, MAT.machineDark, { cast: false });
    }
    b(2.4, 0.09, 0.09, 1.7, 6.2, -7.9, MAT.galv, { cast: false });
    b(2.2, 1.1, 0.16, 4.4, 5.3, -7.86, MAT.machineGrey, { cast: false });
    for (let k = 0; k < 5; k++) b(2.0, 0.1, 0.07, 4.4, 4.9 + k * 0.2, -7.78, MAT.machineDark, { cast: false });
    signBoard("tag_PT-01", 0.6, 0.3, -5.4, 2.55, -7.88, 0);
    signBoard("tag_OV-01", 0.6, 0.3, 9.6, 4.3, -9.88, 0);
    // ---- station beacons + pick proxies
    beaconPost(-7.7, 8.0, -9.3, 0.28);
    PT_ST = regStation("PT-01", "Z04", "Model 3 涂装室 · PAINT BOOTH", "booth", -7.7, 8.42, -9.3, 58);
    beaconPost(12.4, 6.0, -11.2, 0.22);
    OV_ST = regStation("OV-01", "Z04", "Model 3 烘干炉 · PAINT OVEN", "oven", 12.4, 6.36, -11.2, 58);
    addPickProxy(ROOT, {
      kind: "machine", id: "PT-01", title: "Model 3 涂装室 · PAINT BOOTH", zone: "Z04",
      anchor: { x: -1.5, y: 5.4, z: -19.5 },
    }, 15.4, 8.2, 23.4, -1.5, 4.1, -19.5);
    addPickProxy(ROOT, {
      kind: "machine", id: "OV-01", title: "Model 3 烘干炉 · PAINT OVEN", zone: "Z04",
      anchor: { x: 9.5, y: 4.2, z: -19.5 },
    }, 7.4, 6.2, 19.4, 9.5, 3.1, -19.5);
  }

  function buildAhu(x, baseY, z, w, h, d, fanCount) {
    bb(w, h, d, x, baseY, z, MAT.machineWhite);
    b(w + 0.06, 0.12, d + 0.06, x, baseY + h, z, MAT.machineDark, { cast: false });
    // raised feet
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b(0.16, 0.35, 0.16, x + sx * (w / 2 - 0.25), baseY + 0.18, z + sz * (d / 2 - 0.25), MAT.galv, { cast: false });
    }
    // access door + grille
    b(w * 0.42, h * 0.6, 0.05, x - w * 0.18, baseY + h * 0.5, z + d / 2 + 0.02, MAT.galv, { cast: false });
    b(w * 0.5, h * 0.22, 0.05, x + w * 0.2, baseY + h * 0.72, z + d / 2 + 0.02, MAT.machineDark, { cast: false });
    // fan hood on top
    for (let k = 0; k < fanCount; k++) {
      const fx = x - (fanCount - 1) * 0.55 + k * 1.1;
      cyb(0.52, 0.52, 0.24, 12, fx, baseY + h + 0.06, z, MAT.machineDark, { cast: false });
      cyb(0.46, 0.46, 0.06, 12, fx, baseY + h + 0.3, z, MAT.galv, { cast: false });
      SPIN.push({ x: fx, y: baseY + h + 0.34, z: z, axis: "y", speed: 7 + k });
    }
    if (fanCount === 0) {
      cyb(0.5, 0.5, 0.24, 12, x + w * 0.2, baseY + h, z, MAT.machineDark, { cast: false });
      SPIN.push({ x: x + w * 0.2, y: baseY + h + 0.2, z: z, axis: "y", speed: 6 });
    }
  }

  function buildOven() {
    const o = OVEN, cx = (o.x0 + o.x1) / 2, cz = (o.z0 + o.z1) / 2;
    // roof
    b(7.2, 0.22, 19.2, cx, 6, cz, MAT.machineWhite);
    b(7.3, 0.12, 19.3, cx, 6.15, cz, MAT.machineDark, { cast: false });
    // south / north / east walls
    panelRun(o.x0, o.z1, o.x1, o.z1, 0, 6, MAT.machineWhite, 0.2, true);
    // exterior heat glow + service pipes on the south face
    b(6.6, 0.16, 0.07, 9.5, 4.62, o.z1 + 0.16, M_OVEN_GLOW, { cast: false });
    b(6.8, 0.18, 0.22, 9.5, 4.42, o.z1 + 0.2, MAT.machineDark, { cast: false });
    for (let k = 0; k < 4; k++) b(0.14, 3.9, 0.14, 7.1 + k * 1.55, 1.95, o.z1 + 0.22, MAT.galv, { cast: false });
    b(5.4, 0.12, 0.12, 9.4, 3.86, o.z1 + 0.22, MAT.galv, { cast: false });
    panelRun(o.x0, o.z0, o.x1, o.z0, 0, 6, MAT.machineWhite, 0.2, true);
    panelRun(o.x1, o.z0, o.x1, -20.5, 0, 6, MAT.machineWhite, 0.2, true);
    panelRun(o.x1, -17.5, o.x1, o.z1, 0, 6, MAT.machineWhite, 0.2, true);
    panelRun(o.x1, -20.5, o.x1, -17.5, 5.4, 6, MAT.machineWhite, 0.2, true);
    panelRun(o.x1, -20.5, o.x1, -17.5, 0, 3.4, MAT.machineWhite, 0.2, true);
    // insulation ribs
    for (let zz = o.z0 + 0.5; zz < o.z1; zz += 1.2) {
      b(0.08, 6, 0.07, o.x1 + 0.12, 3, zz, MAT.galv, { cast: false });
      b(0.07, 6, 0.08, o.x0 - 0.12, 3, zz, MAT.galv, { cast: false });
    }
    for (let xx = o.x0 + 0.6; xx < o.x1; xx += 1.2) {
      b(0.07, 6, 0.08, xx, 3, o.z1 + 0.12, MAT.galv, { cast: false });
      b(0.07, 6, 0.08, xx, 3, o.z0 - 0.12, MAT.galv, { cast: false });
    }
    // glowing oven mouth (west face, inside the booth)
    b(0.16, 0.2, 8.2, 6.02, 4.98, -16, M_OVEN_GLOW, { cast: false });
    b(0.16, 0.2, 8.2, 6.02, 0.36, -16, M_OVEN_GLOW, { cast: false });
    for (const zz of [-20.0, -12.0]) b(0.16, 4.7, 0.2, 6.02, 2.65, zz, M_OVEN_GLOW, { cast: false });
    /* MODEL 2.0: leave the west mouth open to reveal the modelled oven
       interior. The opaque heated backdrop that used to seal the mouth
       is moved to the rear of the tunnel so the glow remains at distance. */
    pl(7.2, 4.2, 12.58, 2.6, -16, M_OVEN_GLOW, { rotY: -PI2 });
    // interior conveyor + dark interior wall
    b(0.2, 4.4, 8.0, 12.8, 2.6, -16, MAT.machineDark, { cast: false });
    b(6.6, 0.06, 1.2, 9.5, 0.86, -16, MAT.black, { cast: false });
    // east exit opening + glow
    pl(2.8, 1.9, 13.06, 4.35, -19.0, M_OVEN_GLOW, { rotY: -PI2 });
    b(3.4, 0.18, 0.24, 13.2, 5.35, -19.0, MAT.machineDark, { cast: false });
    // exhaust stack
    cyb(0.5, 0.56, 9.3, 12, 11.6, 6.1, -26.0, MAT.steelDark);
    for (const yy of [7.4, 9.6, 11.8, 13.8]) cyc(0.62, 0.62, 0.13, 12, 11.6, yy, -26.0, MAT.galv, { cast: false });
    cyc(0.64, 0.3, 0.45, 12, 11.6, 15.55, -26.0, MAT.steelDark, { cast: false });
    // stack ladder
    for (let yy = 6.6; yy < 15.0; yy += 0.55) b(0.5, 0.04, 0.04, 11.0, yy, -26.0, MAT.galv, { cast: false });
    b(0.05, 8.6, 0.05, 10.78, 10.8, -26.0, MAT.galv, { cast: false });
    b(0.05, 8.6, 0.05, 11.22, 10.8, -26.0, MAT.galv, { cast: false });
    // oven roof AHU is built by caller; roof-duct to stack
    b(0.9, 0.7, 5.0, 10.6, 6.0, -23.4, MAT.galv, { cast: false });
    // south side service door + sign
    b(1.1, 2.1, 0.1, 8.2, 1.05, o.z1 + 0.14, MAT.galv, { cast: false });
    b(0.12, 0.12, 0.12, 8.68, 1.05, o.z1 + 0.2, MAT.ledWhite, { cast: false });
    hazardBand(10.8, o.z1 + 0.75, 2.6, 0.26, true);
    signBoard("tag_OV-01", 0.55, 0.28, 11.3, 3.2, o.z1 + 0.13, 0);
  }

  function tickZ04(t, dt) {
    const ptDown = PT_ST.state === "down";
    const lit = ptDown ? 0.3 : 2.3;
    M_BOOTH_LIGHT.emissiveIntensity = lerp(M_BOOTH_LIGHT.emissiveIntensity, lit, Math.min(1, dt * 2));
    _c0.set(ptDown ? 0xff5638 : 0xffe9c2);
    M_BOOTH_LIGHT.emissive.lerp(_c0, Math.min(1, dt * 2));
    const ovDown = OV_ST.state === "down";
    M_OVEN_GLOW.emissiveIntensity = lerp(M_OVEN_GLOW.emissiveIntensity, ovDown ? 0.45 : 2.6, Math.min(1, dt * 2.2));
    _c0.set(ovDown ? 0xff5638 : 0xf2a73b);
    M_OVEN_GLOW.emissive.lerp(_c0, Math.min(1, dt * 2.2));

    for (let i = 0; i < PAINT.length; i++) {
      const R = PAINT[i];
      if (!ptDown) R.ph += dt * 0.36 * (PT_ST.state === "idle" ? 0.5 : 1);
      R.piv.rotation.y = R.yaw + 0.36 * Math.sin(R.ph + i * 1.6);
      R.piv.updateMatrixWorld(true);
      PAINT_ARM.setMatrixAt(i, R.piv.matrixWorld);
    }
    PAINT_ARM.instanceMatrix.needsUpdate = true;

    // painted bodies on the booth serpentine
    for (let i = 0; i < 4; i++) {
      if (!ptDown) PB_D[i] = (PB_D[i] + dt * 0.62) % PAINT_PATH.len;
      samplePath(PAINT_PATH, PB_D[i], _pathOut);
      _m0.makeRotationY(Math.atan2(-_pathOut[4], _pathOut[3]));
      _m0.setPosition(_pathOut[0], 0.86, _pathOut[2]);
      BODY_INST.setMatrixAt(i, _m0);
      BODY_GLASS.setMatrixAt(i, _m0);
    }
  }

  /* ============================================================
     OVERHEAD BODY CONVEYOR — paint → assembly through transferBridge
     ============================================================ */
  const OV_CTRL = [
    [11.4, 4.15, -19.1], [13.35, 4.3, -18.85], [14.9, 5.75, -18.2],
    [16.2, 7.05, -17.0], [16.6, 7.2, -13.2], [16.6, 7.2, -7.6],
    [17.25, 7.2, -3.2], [18.15, 7.2, 2.3], [18.9, 7.2, 7.0], [19.7, 7.2, 9.9],
  ];
  let OV_PATH = null, HANG_INST = null;
  const HANG_D = [0, 0, 0, 0];
  let OV_SPEED = 0.85;
  const BODY_DROP = 1.82;

  function hangerGeo() {
    return geoMerge([
      geoBox(0.6, 0.18, 0.36, 0, 0.02, 0),
      geoBox(0.17, 0.52, 0.17, 0, -0.26, 0),
      geoBox(1.9, 0.16, 0.18, 0, -0.5, 0),
      geoBox(0.14, 0.18, 0.14, -0.85, -0.58, 0),
      geoBox(0.14, 0.18, 0.14, 0.85, -0.58, 0),
      geoBox(1.7, 0.1, 0.14, 0, -0.66, 0),
      geoBox(0.1, 0.1, 0.1, -0.6, -0.4, 0),
      geoBox(0.1, 0.1, 0.1, 0.6, -0.4, 0),
    ]);
  }

  function buildOverhead() {
    OV_PATH = makePathLut(OV_CTRL, 200);
    // rails + chain
    pathBeams(OV_PATH, -0.22, 0, 0.09, 0.14, MAT.galv);
    pathBeams(OV_PATH, 0.22, 0, 0.09, 0.14, MAT.galv);
    pathBeams(OV_PATH, 0, -0.14, 0.26, 0.06, MAT.steelDark);
    // wall brackets off the oven east wall
    for (const zz of [-16.6, -11.2]) {
      beam([13.1, 8.2, zz], [16.78, 8.2, zz], 0.16, 0.2, MAT.galv);
      beam([13.1, 6.6, zz], [16.66, 7.94, zz], 0.11, 0.11, MAT.galv, { cast: false });
      beam([16.78, 8.12, zz], [16.6, 7.3, zz], 0.09, 0.09, MAT.galv, { cast: false });
      beam([13.1, 7.34, zz], [16.6, 7.28, zz], 0.1, 0.1, MAT.galv, { cast: false });
    }
    beam([13.1, 5.4, -19.3], [14.3, 6.5, -18.5], 0.1, 0.1, MAT.galv, { cast: false });
    // portal support frame across the bridge
    const A = [17.85, 9.15, -4.0], B = [19.35, 9.15, 7.1];
    for (const c of [[A[0], A[2]], [B[0], B[2]]]) {
      bb(0.34, 9.3, 0.34, c[0], 0, c[1], MAT.galv);
      bb(0.9, 0.1, 0.9, c[0], 0, c[1], MAT.machineDark, { cast: false });
      for (const s of [-1, 1]) beam([c[0] + s * 0.42, 0.12, c[1]], [c[0] + s * 0.17, 1.1, c[1]], 0.12, 0.12, MAT.galv, { cast: false });
    }
    beam(A, B, 0.34, 0.42, MAT.galv);
    beam([A[0], 8.3, A[2]], [B[0], 8.3, B[2]], 0.18, 0.18, MAT.galv, { cast: false });
    for (let i = 0; i < 10; i++) {
      const t0 = i / 10, t1 = (i + 1) / 10;
      const x0 = A[0] + (B[0] - A[0]) * t0, z0 = A[2] + (B[2] - A[2]) * t0;
      const x1 = A[0] + (B[0] - A[0]) * t1, z1 = A[2] + (B[2] - A[2]) * t1;
      if (i % 2) beam([x0, 8.3, z0], [x1, 9.1, z1], 0.1, 0.1, MAT.galv, { cast: false });
      else beam([x0, 9.1, z0], [x1, 8.3, z1], 0.1, 0.1, MAT.galv, { cast: false });
    }
    // hanger rods from the portal beam down to the track
    const rodPts = [[-3.2, 17.25], [2.3, 18.15], [7.0, 18.9]];
    for (const rp of rodPts) {
      const t = (rp[0] - A[2]) / (B[2] - A[2]);
      const bx = A[0] + (B[0] - A[0]) * t;
      beam([bx, 8.32, rp[0]], [rp[1], 7.26, rp[0]], 0.09, 0.09, MAT.galv, { cast: false });
    }
    // access platform + stair at the first column
    b(1.9, 0.1, 1.7, 17.85, 2.6, -4.2, MAT.galv);
    for (const sx of [-1, 1]) b(0.06, 1.0, 1.7, 17.85 + sx * 0.92, 3.1, -4.2, MAT.galv, { cast: false });
    b(1.9, 0.06, 0.06, 17.85, 3.6, -5.02, MAT.galv, { cast: false });
    for (let k = 0; k < 8; k++) {
      const yy = 2.6 - (k + 0.5) * (2.6 / 8);
      b(1.0, 0.07, 0.34, 17.85, yy, -5.1 - k * 0.35, MAT.galv, { cast: false });
    }
    for (const sx of [-1, 1]) {
      beam([17.85 + sx * 0.5, 2.6, -5.1], [17.85 + sx * 0.5, 0.05, -7.9], 0.06, 1.0, MAT.galv, { cast: false });
      for (let k = 0; k < 4; k++) b(0.05, 0.9, 0.05, 17.85 + sx * 0.5, 2.2 - k * 0.62, -5.3 - k * 0.7, MAT.galv, { cast: false });
    }
    // end vestibule toward assembly (open to the north)
    b(2.1, 0.14, 2.2, 19.7, 8.5, 10.0, MAT.machineDark, { cast: false });
    b(0.14, 3.0, 2.2, 18.65, 7.0, 10.0, MAT.machineDark, { cast: false });
    b(2.1, 3.0, 0.14, 19.7, 7.0, 11.1, MAT.machineDark, { cast: false });
    b(2.1, 3.0, 0.04, 19.7, 7.0, 8.95, MAT.black, { cast: false });
    // sign on the portal beam
    signBoard("conv", 2.2, 0.55, 18.62, 8.7, 3.9, -0.62);
    // hangers
    HANG_INST = inst(hangerGeo(), MAT.galv, 4);
    for (let i = 0; i < 4; i++) {
      HANG_D[i] = (OV_PATH.len / 4) * i + 2.0;
      samplePath(OV_PATH, HANG_D[i], _pathOut);
      _m0.makeRotationY(Math.atan2(-_pathOut[4], _pathOut[3]));
      _m0.setPosition(_pathOut[0], _pathOut[1], _pathOut[2]);
      HANG_INST.setMatrixAt(i, _m0);
      _m0.setPosition(_pathOut[0], _pathOut[1] - BODY_DROP, _pathOut[2]);
      BODY_INST.setMatrixAt(4 + i, _m0);
      BODY_GLASS.setMatrixAt(4 + i, _m0);
    }
    BODY_INST.instanceMatrix.needsUpdate = true;
    BODY_GLASS.instanceMatrix.needsUpdate = true;
    HANG_INST.instanceMatrix.needsUpdate = true;
  }

  function tickOverhead(t, dt) {
    const run = OV_ST.state !== "down";
    if (run) {
      const v = dt * OV_SPEED * (OV_ST.state === "idle" ? 0.4 : 1);
      for (let i = 0; i < 4; i++) {
        HANG_D[i] = (HANG_D[i] + v) % OV_PATH.len;
        samplePath(OV_PATH, HANG_D[i], _pathOut);
        _m0.makeRotationY(Math.atan2(-_pathOut[4], _pathOut[3]));
        _m0.setPosition(_pathOut[0], _pathOut[1], _pathOut[2]);
        HANG_INST.setMatrixAt(i, _m0);
        _m0.setPosition(_pathOut[0], _pathOut[1] - BODY_DROP, _pathOut[2]);
        BODY_INST.setMatrixAt(4 + i, _m0);
        BODY_GLASS.setMatrixAt(4 + i, _m0);
      }
      HANG_INST.instanceMatrix.needsUpdate = true;
    }
    BODY_INST.instanceMatrix.needsUpdate = true;
    BODY_GLASS.instanceMatrix.needsUpdate = true;
  }

  /* ============================================================
     assembly / frame
     ============================================================ */
  function tickAll(t, dt) {
    updateBeacons();
    tickZ02(t, dt);
    tickZ03(t, dt);
    tickZ04(t, dt);
    tickOverhead(t, dt);
    tickSparks(dt);
    tickSpinners(t);
  }

  /* ============================================================
     MODEL 2.0 · Z02 close detail — GIGA CASTING & STAMPING
     ------------------------------------------------------------
     Close groups remain merged in KIT2.closeGroup containers built
     after mergeStatic(ST). They add clamping-line hardware, service
     platforms, tie-bar lube/cooling, die and furnace instrumentation,
     robot/cell services, stamping coil/feed/runout detail, and the
     casting transfer / trim / fume-extraction close-ups.
     ============================================================ */
  function gpClose(g, cx, idx) {
    const zf = -21.72;
    // ---- top service deck, railings and crown hydraulic/lube skid ----
    dGrate(g, 4.8, 1.5, cx - 0.2, -28.0, 9.49, C2.steelDark, C2.steel);
    dRailing(g, cx - 2.52, -28.74, cx + 2.12, -28.74, 9.5, C2.yellow);
    dRailing(g, cx - 2.52, -27.26, cx + 2.12, -27.26, 9.5, C2.yellow);
    dRailing(g, cx - 2.52, -28.74, cx - 2.52, -27.26, 9.5, C2.yellow);
    dRailing(g, cx + 2.12, -28.74, cx + 2.12, -27.26, 9.5, C2.yellow);
    dBox(g, 1.65, 0.52, 0.9, cx + 2.2, 9.75, -23.8, C2.machineDark, "metal");
    dBox(g, 1.45, 0.28, 0.72, cx + 2.2, 10.12, -23.8, C2.machineWhite, "matte");
    dCyl(g, 0.23, 0.25, 0.5, 14, cx + 2.75, 10.28, -23.55, C2.orange, "metal", { rx: PI2 });
    dCyl(g, 0.13, 0.14, 0.16, 12, cx + 2.75, 10.8, -23.55, C2.steelDark, "metal");
    dBox(g, 0.36, 0.26, 0.04, cx + 1.82, 9.82, -23.32, C2.screen, "matte");
    dHose(g, [[cx + 2.72, 10.5, -23.6], [cx + 2.95, 9.8, -24.4], [cx + 2.8, 8.8, -26.6], [cx + 2.4, 8.1, -28.6]], 0.033, C2.pipeBlue, "matte", 12, 5);
    dHose(g, [[cx + 2.55, 10.35, -23.9], [cx + 2.8, 9.7, -24.9], [cx + 2.72, 8.7, -27.1], [cx + 2.35, 8.0, -28.8]], 0.028, C2.black, "matte", 12, 5);
    // lifting eyes along the top spine
    for (const sx of [-3.2, 3.2]) for (const zz of [-27.2, -24.4]) {
      dTorus(g, 0.11, 0.022, 6, 12, cx + sx, 9.63, zz, C2.steel, "metal");
      dBox(g, 0.3, 0.16, 0.32, cx + sx, 9.49, zz, C2.steelDark, "metal", { receive: false });
    }

    // ---- front clamping frame: panel seams, bolts, gauges, hoses ----
    for (const sx of [-1, 1]) {
      for (const yy of [1.15, 3.25, 5.25, 7.0]) {
        dCyl(g, 0.05, 0.05, 0.08, 8, cx + sx * 3.55, yy, zf + 0.02, C2.steel, "metal", { rx: PI2, receive: false });
        dCyl(g, 0.05, 0.05, 0.08, 8, cx + sx * 3.83, yy, zf + 0.02, C2.steel, "metal", { rx: PI2, receive: false });
      }
      dBox(g, 0.05, 6.6, 0.025, cx + sx * 3.55, 4.85, zf - 0.02, C2.steelDark, "metal", { receive: false });
      dBox(g, 0.42, 0.5, 0.08, cx + sx * 3.55, 1.32, zf + 0.01, C2.yellow, "matte");
      dBox(g, 0.36, 0.06, 0.1, cx + sx * 3.55, 1.0, zf + 0.02, C2.black, "matte");
      // pressure gauges on the right-hand column
      if (sx === 1) {
        for (const yy of [4.35, 5.25]) {
          dCyl(g, 0.16, 0.16, 0.045, 14, cx + 3.55, yy, zf + 0.04, C2.machineWhite, "matte", { rx: PI2 });
          dCyl(g, 0.17, 0.17, 0.03, 14, cx + 3.55, yy, zf + 0.015, C2.steelDark, "metal", { rx: PI2 });
          dBox(g, 0.025, 0.11, 0.03, cx + 3.55, yy + 0.05, zf + 0.075, C2.red, "matte");
        }
        dBox(g, 0.42, 0.24, 0.08, cx + 3.55, 3.78, zf + 0.01, C2.machineWhite, "matte");
        dBox(g, 0.3, 0.1, 0.03, cx + 3.55, 3.82, zf + 0.06, C2.screen, "matte");
      }
    }
    // frame opening edge warning bands
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) {
      dBox(g, 0.1, 0.44, 0.08, cx + sx * 3.02, 2.35 + k * 0.92, zf + 0.01, k % 2 ? C2.black : C2.yellow, "matte");
    }
    // bolted top-beam access covers and tie-bar lube lines
    for (const sx of [-1, 1]) {
      dBox(g, 1.5, 0.32, 0.07, cx + sx * 2.1, 8.35, zf + 0.015, C2.steel, "metal");
      for (const dx of [-0.64, 0.64]) dCyl(g, 0.04, 0.04, 0.06, 8, cx + sx * 2.1 + dx, 8.35, zf + 0.055, C2.steelDark, "metal", { rx: PI2, receive: false });
      dLine(g, [cx + sx * 2.9, 8.86, -22.2], [cx + sx * 2.9, 8.86, -28.8], 0.028, C2.pipeBlue, "metal", 6);
      for (const zz of [-23.2, -25.6, -28.0]) dBox(g, 0.14, 0.09, 0.18, cx + sx * 2.9, 8.87, zz, C2.steel, "metal", { receive: false });
    }
    // front tie-bar wipers and lube fittings
    for (const sx of [-1, 1]) for (const yy of [2.7, 7.2]) {
      dCyl(g, 0.33, 0.33, 0.1, 14, cx + sx * 3.15, yy, -20.95, C2.steelDark, "metal", { rx: PI2 });
      dBox(g, 0.5, 0.14, 0.2, cx + sx * 3.15, yy + 0.36, -21.2, C2.machineDark, "metal");
      dCyl(g, 0.035, 0.035, 0.14, 8, cx + sx * 3.15, yy + 0.46, -21.2, C2.steel, "metal");
      dLine(g, [cx + sx * 3.15, yy + 0.5, -21.2], [cx + sx * 3.15, yy + 0.55, -22.4], 0.018, C2.pipeBlue, "metal", 5);
    }

    // ---- fixed die / shot sleeve instrumentation ----
    for (const sx of [-1, 1]) for (const yy of [3.25, 6.55]) {
      dBox(g, 0.34, 0.34, 0.26, cx + sx * 1.9, yy, -23.45, C2.machineDark, "metal");
      dCyl(g, 0.07, 0.075, 0.16, 10, cx + sx * 1.9, yy + 0.24, -23.45, C2.steel, "metal");
    }
    dHose(g, [[cx - 1.72, 5.5, -22.45], [cx - 2.1, 6.2, -22.2], [cx - 2.45, 6.8, -22.08]], 0.032, C2.pipeBlue, "matte", 8, 5);
    dHose(g, [[cx + 1.72, 5.5, -22.45], [cx + 2.05, 6.3, -22.2], [cx + 2.42, 6.85, -22.08]], 0.032, C2.pipeBlue, "matte", 8, 5);
    dHose(g, [[cx - 1.4, 4.3, -22.5], [cx - 1.9, 3.7, -22.2], [cx - 2.3, 3.35, -22.0]], 0.026, C2.black, "matte", 8, 5);
    dBox(g, 0.8, 0.28, 0.24, cx, 7.15, -22.4, C2.machineDark, "metal");
    dCyl(g, 0.13, 0.15, 0.16, 12, cx - 0.28, 7.4, -22.4, C2.steel, "metal");
    dCyl(g, 0.13, 0.15, 0.16, 12, cx + 0.28, 7.4, -22.4, C2.steel, "metal");
    dCyl(g, 0.22, 0.25, 0.1, 14, cx + 0.55, 3.72, -21.75, C2.steelDark, "metal");
    dBox(g, 0.24, 0.16, 0.2, cx + 0.95, 3.56, -21.2, C2.machineDark, "metal");
    // injection accumulators and manifold in front of the furnace
    for (const dz of [-21.65, -21.05]) {
      dCyl(g, 0.2, 0.22, 1.55, 14, cx + 1.56, 1.62, dz, C2.machineDark, "metal");
      dCyl(g, 0.16, 0.18, 0.16, 12, cx + 1.56, 2.46, dz, C2.steelDark, "metal");
      dCyl(g, 0.06, 0.06, 0.12, 8, cx + 1.56, 2.59, dz, C2.steel, "metal");
      dBox(g, 0.28, 0.07, 0.28, cx + 1.56, 0.88, dz, C2.steel, "metal", { receive: false });
    }
    dBox(g, 0.42, 0.32, 0.34, cx + 1.34, 2.25, -20.96, C2.machineDark, "metal");
    dHose(g, [[cx + 1.34, 2.35, -21.25], [cx + 0.98, 2.95, -21.15], [cx + 0.82, 3.2, -20.8]], 0.03, C2.black, "matte", 8, 5);
    dHose(g, [[cx + 1.34, 2.18, -20.85], [cx + 1.1, 2.65, -20.55], [cx + 1.02, 3.0, -20.35]], 0.028, C2.pipeBlue, "matte", 8, 5);

    // ---- furnace instrumentation, ingot staging, exhaust stack ----
    dBox(g, 0.24, 0.24, 0.2, cx + 4.32, 1.72, -20.6, C2.machineDark, "metal");
    dCyl(g, 0.09, 0.1, 0.08, 10, cx + 4.48, 1.72, -20.6, C2.machineWhite, "matte", { rz: PI2 });
    dCyl(g, 0.012, 0.012, 0.06, 6, cx + 4.5, 1.72, -20.6, C2.red, "matte", { rz: PI2 });
    for (const zz of [-21.12, -20.72, -20.32]) {
      dBox(g, 0.16, 0.16, 0.18, cx + 2.38, 1.18, zz, C2.machineDark, "metal");
      dCyl(g, 0.055, 0.065, 0.16, 8, cx + 2.38, 1.36, zz, C2.steel, "metal");
      dCyl(g, 0.06, 0.06, 0.05, 8, cx + 2.38, 1.48, zz, C2.red, "matte", { receive: false });
    }
    dLine(g, [cx + 2.35, 0.95, -21.55], [cx + 2.35, 2.55, -21.55], 0.035, C2.yellow, "metal", 6);
    dCyl(g, 0.11, 0.11, 0.14, 10, cx + 2.35, 2.62, -21.55, C2.steel, "metal");
    for (const yy of [5.5, 7.8, 10.2]) {
      dCyl(g, 0.34, 0.34, 0.12, 14, cx + 4.1, yy, -20.5, C2.steelDark, "metal");
      for (const a of [0, PI2]) {
        const dx = Math.cos(a + 0.3) * 0.38, dz = Math.sin(a + 0.3) * 0.38;
        dCyl(g, 0.035, 0.035, 0.08, 8, cx + 4.1 + dx, yy, -20.5 + dz, C2.steel, "metal", { receive: false });
      }
    }
    dBox(g, 0.7, 0.5, 0.7, cx + 4.1, 10.75, -20.5, C2.steelDark, "metal");
    dBox(g, 0.56, 0.2, 0.04, cx + 4.1, 10.82, -20.14, C2.steel, "metal");
    for (const sx of [-1, 1]) dLine(g, [cx + 4.1 + sx * 0.4, 11.0, -20.5], [cx + 4.1 + sx * 0.65, 12.42, -20.5], 0.035, C2.steel, "metal", 5);
    // alloy ingot staging pallet inside the cell (front-west)
    dBox(g, 1.48, 0.1, 1.18, cx - 3.92, 0.51, -20.28, C2.steelDark, "metal");
    for (const sx of [-0.48, 0.48]) for (const sz of [-0.36, 0.36]) {
      dBox(g, 0.48, 0.2, 0.32, cx - 3.92 + sx, 0.66, -20.28 + sz, C2.machine, "metal");
      dBox(g, 0.48, 0.2, 0.32, cx - 3.92 + sx, 0.87, -20.28 + sz, C2.galv, "metal");
    }
    dBox(g, 0.06, 0.45, 1.2, cx - 3.92, 0.82, -20.28, C2.yellow, "matte", { receive: false });

    // ---- extraction robot base, services and cell access ----
    dCyl(g, 0.86, 0.92, 0.08, 20, cx - 2.9, 0.48, -20.72, C2.steelDark, "metal");
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      dCyl(g, 0.055, 0.065, 0.1, 8, cx - 2.9 + sx * 0.74, 0.54, -20.72 + sz * 0.74, C2.steel, "metal", { receive: false });
    }
    dBox(g, 0.46, 0.7, 0.32, cx - 4.12, 0.8, -20.0, C2.machineWhite, "matte");
    dBox(g, 0.34, 0.18, 0.03, cx - 4.12, 0.97, -19.83, C2.screen, "matte");
    dCyl(g, 0.075, 0.08, 0.05, 10, cx - 4.12, 0.76, -19.82, C2.red, "matte");
    dHose(g, [[cx - 4.0, 0.95, -20.16], [cx - 3.6, 0.7, -20.42], [cx - 3.03, 0.72, -20.6]], 0.028, C2.black, "matte", 8, 5);
    // light-curtain corner sensors, E-stop pedestal and fence interlocks
    for (const sx of [-1, 1]) {
      dBox(g, 0.2, 0.3, 0.18, cx + sx * 4.4, 2.05, -19.55, C2.machineDark, "metal");
      dCyl(g, 0.06, 0.065, 0.08, 8, cx + sx * 4.4, 2.22, -19.47, C2.green, "matte", { receive: false });
      dBox(g, 0.26, 0.16, 0.12, cx + sx * 4.86, 1.45, -20.3, C2.machineDark, "metal");
      dBox(g, 0.18, 0.07, 0.04, cx + sx * 4.86, 1.45, -20.22, C2.yellow, "matte");
    }
    dBox(g, 0.5, 0.08, 0.5, cx + 4.25, 0.08, -18.55, C2.steelDark, "metal");
    dBox(g, 0.22, 1.15, 0.22, cx + 4.25, 0.66, -18.55, C2.machineDark, "metal");
    dBox(g, 0.42, 0.38, 0.24, cx + 4.25, 1.36, -18.55, C2.machineWhite, "matte");
    dBox(g, 0.28, 0.2, 0.035, cx + 4.25, 1.44, -18.42, C2.screen, "matte");
    dCyl(g, 0.085, 0.1, 0.05, 10, cx + 4.25, 1.26, -18.4, C2.red, "matte");
    dCyl(g, 0.055, 0.065, 0.16, 8, cx + 4.25, 1.68, -18.55, C2.steelDark, "metal");
    dCyl(g, 0.062, 0.062, 0.12, 8, cx + 4.25, 1.86, -18.55, C2.green, "matte", { receive: false });
    // cooling-water package north of the cell + die cooling lines
    dBox(g, 2.0, 0.16, 1.2, cx - 2.5, 0.06, -31.35, C2.steelDark, "metal");
    dBox(g, 1.2, 0.9, 0.9, cx - 2.9, 0.52, -31.35, C2.machineDark, "metal");
    dCyl(g, 0.22, 0.24, 0.55, 14, cx - 2.1, 0.76, -31.35, C2.machineGrey, "metal", { rx: PI2 });
    for (const dx of [-0.42, 0.42]) {
      dLine(g, [cx - 2.5 + dx, 0.92, -30.9], [cx - 2.5 + dx, 2.7, -30.85], 0.045, C2.pipeBlue, "metal", 6);
      dCyl(g, 0.09, 0.09, 0.12, 10, cx - 2.5 + dx, 1.65, -30.87, C2.steel, "metal");
    }
    dBox(g, 0.36, 0.24, 0.04, cx - 2.9, 0.85, -30.88, C2.screen, "matte");
  }

  function stClose(g) {
    const x = ST_X;
    // ---- coil / uncoiler close-up ----
    for (const sx of [-1, 1]) {
      dCyl(g, 1.1, 1.1, 0.06, 22, x + sx * 0.7, 1.65, -29.25, C2.steelDark, "metal", { rz: PI2 });
      dCyl(g, 0.45, 0.45, 0.08, 14, x + sx * 0.74, 1.65, -29.25, C2.machineGrey, "metal", { rz: PI2 });
    }
    for (const dx of [-0.35, 0, 0.35]) {
      dCyl(g, 1.13, 1.13, 0.045, 22, x + dx, 1.65, -29.25, C2.black, "matte", { rz: PI2 });
    }
    dBox(g, 0.5, 0.3, 0.5, x, 2.62, -28.55, C2.machineDark, "metal");
    dCyl(g, 0.13, 0.14, 0.58, 12, x, 2.36, -28.25, C2.steel, "metal", { rz: PI2 });
    dCyl(g, 0.06, 0.06, 0.2, 8, x, 2.36, -27.95, C2.machineDark, "metal", { rz: PI2 });
    dHose(g, [[x + 0.25, 2.62, -28.55], [x + 0.4, 2.2, -28.2], [x + 0.35, 1.82, -28.0]], 0.028, C2.pipeBlue, "matte", 8, 5);
    for (const sx of [-1, 1]) {
      dCyl(g, 0.09, 0.1, 0.16, 8, x + sx * 1.04, 1.18, -29.25, C2.steel, "metal", { rz: PI2 });
      dBox(g, 0.22, 0.16, 0.2, x + sx * 1.04, 1.42, -29.25, C2.machineDark, "metal");
    }
    // scrap wrap bin beside the coil
    dBox(g, 1.0, 0.55, 0.75, x - 2.15, 0.34, -27.8, C2.machineDark, "metal");
    dBox(g, 1.04, 0.06, 0.79, x - 2.15, 0.62, -27.8, C2.yellow, "matte");
    for (let k = 0; k < 3; k++) dBox(g, 0.42, 0.04, 0.32, x - 2.2 + k * 0.16, 0.68, -27.8, C2.galv, "metal", { rotY: 0.3 * k });
    // straightener guards, handwheel and gauge
    dBox(g, 2.0, 0.28, 0.95, x, 1.1, -28.15, C2.machineDark, "metal");
    dCyl(g, 0.22, 0.22, 0.08, 14, x - 1.15, 1.25, -28.15, C2.machineGrey, "metal", { rz: PI2 });
    dCyl(g, 0.07, 0.07, 0.16, 10, x - 1.27, 1.25, -28.15, C2.steelDark, "metal", { rz: PI2 });
    dBox(g, 0.4, 0.22, 0.2, x + 0.9, 1.52, -28.15, C2.machineWhite, "matte");
    dCyl(g, 0.11, 0.11, 0.04, 10, x + 0.9, 1.68, -28.05, C2.machineWhite, "matte", { rx: PI2 });
    dCyl(g, 0.014, 0.014, 0.08, 6, x + 0.9, 1.68, -28.02, C2.red, "matte", { rx: PI2 });
    for (const sx of [-1, 1]) dHose(g, [[x + sx * 0.9, 1.05, -28.05], [x + sx * 0.95, 0.7, -27.7], [x + sx * 0.72, 0.42, -27.45]], 0.024, C2.black, "matte", 8, 5);

    // ---- press close details: bolster clamps, die posts, servo cooling, guards ----
    for (let k = 0; k < 3; k++) {
      const z = ST_PRESS_Z[k];
      for (const sx of [-1, 1]) {
        for (const zz of [-0.92, 0.92]) {
          dBox(g, 0.36, 0.2, 0.34, x + sx * 1.42, 1.0, z + zz, C2.steelDark, "metal");
          dCyl(g, 0.055, 0.06, 0.18, 8, x + sx * 1.42, 1.15, z + zz, C2.steel, "metal", { receive: false });
        }
        dBox(g, 0.07, 6.0, 0.06, x + sx * 1.8, 3.1, z + 1.05, C2.machineDark, "metal", { receive: false });
        dBox(g, 0.5, 0.12, 0.8, x + sx * 1.77, 1.26, z - 1.35, C2.yellow, "matte");
        // servo cooling fins and cable conduit
        dCyl(g, 0.36, 0.36, 0.09, 16, x + sx * 0.75, 6.55, z, C2.steelDark, "metal");
        dCyl(g, 0.44, 0.46, 0.06, 18, x + sx * 0.75, 6.88, z, C2.machineDark, "metal");
        dHose(g, [[x + sx * 0.82, 5.82, z - 0.35], [x + sx * 0.96, 5.1, z - 0.55], [x + sx * 0.8, 4.42, z - 0.5]], 0.027, C2.black, "matte", 8, 5);
      }
      // bolster T-slot and die cushion supply
      for (const zz of [-0.72, 0.72]) dBox(g, 3.3, 0.05, 0.15, x, 1.86, z + zz, C2.steel, "metal", { receive: false });
      dBox(g, 0.28, 0.22, 0.28, x + 1.25, 2.04, z - 1.03, C2.machineDark, "metal");
      dCyl(g, 0.07, 0.07, 0.14, 8, x + 1.25, 2.21, z - 1.03, C2.steel, "metal");
      dHose(g, [[x + 1.25, 2.28, z - 1.03], [x + 1.4, 2.7, z - 1.1], [x + 1.55, 3.0, z - 0.98]], 0.025, C2.pipeBlue, "matte", 8, 5);
      // compact side guard panels on the operator side (east)
      dBox(g, 0.08, 1.2, 2.1, x + 2.18, 1.32, z, C2.machineDark, "metal");
      dBox(g, 0.03, 1.05, 1.95, x + 2.23, 1.32, z, C2.glassTint, "glass", { receive: false });
      dBox(g, 0.08, 1.2, 0.08, x + 2.18, 1.32, z - 1.05, C2.steelDark, "metal");
      dBox(g, 0.08, 1.2, 0.08, x + 2.18, 1.32, z + 1.05, C2.steelDark, "metal");
      dBox(g, 0.14, 0.2, 0.16, x + 2.22, 1.48, z - 0.86, C2.machineDark, "metal");
      dCyl(g, 0.05, 0.05, 0.06, 8, x + 2.3, 1.48, z - 0.86, C2.red, "matte", { receive: false });
    }
    // feed-table guides and sensors
    for (const zz of [-23.85, -19.15]) {
      for (const sx of [-1, 1]) {
        dBox(g, 0.1, 0.22, 1.0, x + sx * 0.86, 1.66, zz, C2.steelDark, "metal");
        dCyl(g, 0.07, 0.07, 0.16, 8, x + sx * 0.86, 1.42, zz - 0.3, C2.steel, "metal");
        dCyl(g, 0.07, 0.07, 0.16, 8, x + sx * 0.86, 1.42, zz + 0.3, C2.steel, "metal");
      }
      dBox(g, 0.28, 0.18, 0.16, x - 0.45, 1.95, zz - 0.45, C2.machineDark, "metal");
      dCyl(g, 0.06, 0.06, 0.07, 8, x - 0.45, 2.07, zz - 0.42, C2.steel, "metal");
      dBox(g, 0.16, 0.1, 0.05, x - 0.45, 1.94, zz - 0.36, C2.yellow, "matte");
    }
    // runout rollers / guide rails / panel sensor
    for (let k = 0; k < 7; k++) {
      const zz = -14.6 + k * 0.72;
      dBox(g, 0.18, 0.16, 0.26, x + 1.13, 1.56, zz, C2.steelDark, "metal");
      dCyl(g, 0.085, 0.085, 0.2, 10, x + 1.19, 1.56, zz, C2.steel, "metal", { rz: PI2 });
    }
    dBox(g, 1.2, 0.26, 0.22, x, 2.05, -12.25, C2.machineDark, "metal");
    dCyl(g, 0.08, 0.08, 0.2, 10, x - 0.36, 2.02, -12.25, C2.steel, "metal", { rx: PI2 });
    dBox(g, 0.28, 0.1, 0.06, x, 2.18, -12.25, C2.ledAmber, "ledAmber", { receive: false });
    // stacker frame clamps and stacked blanks
    for (const sx of [-1, 1]) {
      dBox(g, 0.16, 0.18, 0.55, x + sx * 1.08, 2.38, -9.8, C2.steelDark, "metal");
      dCyl(g, 0.075, 0.08, 0.22, 10, x + sx * 1.02, 2.38, -9.56, C2.steel, "metal");
    }
    for (let k = 0; k < 5; k++) {
      dBox(g, 1.44, 0.028, 1.18, x, 2.0 + k * 0.055, -9.95, k % 2 ? C2.machineGrey : C2.galv, "metal", { receive: false });
    }
    // operator pulpit and spare blank stack (east side)
    dBox(g, 0.78, 0.82, 0.52, x + 2.25, 0.45, -9.85, C2.machineDark, "metal");
    dBox(g, 0.72, 0.24, 0.06, x + 2.25, 1.02, -9.57, C2.machineGrey, "matte", { rx: -0.42 });
    dBox(g, 0.56, 0.34, 0.035, x + 2.25, 1.04, -9.5, C2.screen, "matte", { rx: -0.42 });
    dCyl(g, 0.095, 0.11, 0.05, 10, x + 2.1, 0.72, -9.52, C2.red, "matte");
    dCyl(g, 0.06, 0.06, 0.08, 8, x + 2.46, 0.72, -9.52, C2.green, "matte");
    dBox(g, 1.25, 0.3, 1.1, x + 2.28, 0.28, -11.95, C2.machineDark, "metal");
    for (let k = 0; k < 4; k++) dBox(g, 1.12, 0.055, 1.0, x + 2.28, 0.46 + k * 0.06, -11.95, C2.galv, "metal", { receive: false });
    // line E-stop / reset post and low-fence interlocks
    dBox(g, 0.42, 0.08, 0.42, x + 2.5, 0.07, -9.9, C2.steelDark, "metal");
    dBox(g, 0.18, 1.12, 0.18, x + 2.5, 0.65, -9.9, C2.machineDark, "metal");
    dBox(g, 0.34, 0.3, 0.24, x + 2.5, 1.34, -9.9, C2.machineWhite, "matte");
    dCyl(g, 0.1, 0.11, 0.05, 10, x + 2.5, 1.56, -9.78, C2.red, "matte");
    for (const zz of [-26.0, -19.2, -12.5]) {
      dBox(g, 0.2, 0.26, 0.18, x + 3.37, 1.0, zz, C2.machineDark, "metal");
      dBox(g, 0.12, 0.07, 0.04, x + 3.46, 1.0, zz, C2.yellow, "matte");
    }
    dBox(g, 0.18, 0.3, 0.18, x - 3.35, 1.1, -24.4, C2.machineDark, "metal");
    dBox(g, 0.18, 0.3, 0.18, x - 3.35, 1.1, -16.4, C2.machineDark, "metal");
    // lube / hydraulic service cabinet at the coil end
    dBox(g, 0.8, 1.1, 0.6, x + 2.3, 0.58, -27.4, C2.machineDark, "metal");
    dBox(g, 0.72, 0.08, 0.52, x + 2.3, 1.16, -27.4, C2.machineGrey, "matte");
    dCyl(g, 0.11, 0.12, 0.18, 10, x + 2.3, 1.28, -27.4, C2.steel, "metal");
    dBox(g, 0.28, 0.16, 0.04, x + 2.3, 0.82, -27.08, C2.screen, "matte");
    dHose(g, [[x + 2.3, 0.65, -27.1], [x + 2.55, 0.6, -26.7], [x + 2.2, 0.5, -26.2]], 0.022, C2.black, "matte", 8, 5);
  }

  function xfClose(g) {
    // ---- gantry static rail / drive / energy-chain detail ----
    for (const sz of [-0.42, 0.42]) {
      dBox(g, 21.4, 0.06, 0.1, -35.45, XF_RAIL_Y + 0.02, XF_RAIL_Z + sz, C2.steel, "metal", { receive: false });
      dBox(g, 21.4, 0.025, 0.04, -35.45, XF_RAIL_Y + 0.06, XF_RAIL_Z + sz, C2.black, "matte", { receive: false });
    }
    for (const px of [-46.0, -42.5, -37.65, -33.35, -29.0, -24.9]) {
      dBox(g, 0.64, 0.08, 1.02, px, XF_RAIL_Y + 0.02, XF_RAIL_Z, C2.steelDark, "metal", { receive: false });
      for (const dx of [-0.23, 0.23]) dCyl(g, 0.035, 0.035, 0.06, 8, px + dx, XF_RAIL_Y + 0.08, XF_RAIL_Z + 0.34, C2.steel, "metal", { receive: false });
    }
    for (const ex of [-46.1, -24.8]) {
      dBox(g, 0.26, 0.22, 0.26, ex, 9.95, XF_RAIL_Z + 0.28, C2.machineDark, "metal");
      dBox(g, 0.18, 0.1, 0.04, ex, 10.02, XF_RAIL_Z + 0.42, C2.ledAmber, "ledAmber", { receive: false });
      dHose(g, [[ex - 0.5, 9.34, XF_RAIL_Z + 0.52], [ex - 0.68, 9.62, XF_RAIL_Z + 0.56], [ex - 0.72, 9.9, XF_RAIL_Z + 0.45]], 0.024, C2.black, "matte", 8, 5);
      for (const sx of [-0.24, 0.24]) dCyl(g, 0.14, 0.14, 0.08, 12, ex + sx, 9.78, XF_RAIL_Z + 0.5, C2.steel, "metal", { rx: PI2 });
    }
    // gantry post base anchors, service conduits, route markers
    for (const px of XF_POST_X) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        dCyl(g, 0.055, 0.065, 0.1, 8, px + sx * 0.42, 0.1, XF_RAIL_Z + sz * 0.42, C2.steel, "metal", { receive: false });
        dBox(g, 0.18, 0.035, 0.18, px + sx * 0.42, 0.085, XF_RAIL_Z + sz * 0.42, C2.steelDark, "metal", { receive: false });
      }
      dBox(g, 0.3, 0.78, 0.24, px + 0.26, 1.08, XF_RAIL_Z - 0.22, C2.machineWhite, "matte");
      dBox(g, 0.22, 0.16, 0.03, px + 0.26, 1.22, XF_RAIL_Z - 0.09, C2.screen, "matte");
      dCyl(g, 0.06, 0.065, 0.05, 8, px + 0.26, 0.86, XF_RAIL_Z - 0.1, C2.red, "matte");
      dHose(g, [[px + 0.26, 0.88, XF_RAIL_Z - 0.16], [px + 0.4, 1.7, XF_RAIL_Z - 0.3], [px + 0.32, 2.8, XF_RAIL_Z - 0.16]], 0.032, C2.black, "matte", 8, 5);
      dLine(g, [px - 0.2, 0.46, XF_RAIL_Z - 0.26], [px - 0.2, 7.6, XF_RAIL_Z - 0.26], 0.034, C2.pipeBlue, "metal", 6);
      for (const yy of [1.4, 3.5, 5.6, 7.4]) dBox(g, 0.14, 0.08, 0.12, px - 0.2, yy, XF_RAIL_Z - 0.3, C2.steel, "metal", { receive: false });
    }
    // sign-frame bolts, service light bar on beam and beacon mast base
    for (const px of [-37.65, -33.35]) {
      dBox(g, 0.22, 0.16, 0.24, px, 10.32, XF_RAIL_Z + 0.04, C2.steelDark, "metal");
      for (const yy of [10.7, 11.35]) dCyl(g, 0.045, 0.045, 0.07, 8, px, yy, XF_RAIL_Z + 0.1, C2.steel, "metal", { receive: false });
    }
    for (const px of [-42.4, -35.5, -28.4]) {
      dBox(g, 0.9, 0.1, 0.26, px, 10.06, XF_RAIL_Z + 0.28, C2.machineDark, "metal");
      dBox(g, 0.72, 0.035, 0.16, px, 10.0, XF_RAIL_Z + 0.28, C2.ledWhite, "led", { receive: false });
    }

    // ---- trim cells: fixture clamps, robot services, hoods and inspection light ----
    for (let k = 0; k < 2; k++) {
      const tx = XF_TRIM_X[k];
      // casting clamps and machined locating pads
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        dBox(g, 0.3, 0.16, 0.38, tx + sx * 1.04, 1.75, XF_FIX_Z + sz * 0.76, C2.steelDark, "metal");
        dCyl(g, 0.075, 0.085, 0.2, 10, tx + sx * 1.04, 1.9, XF_FIX_Z + sz * 0.72, C2.steel, "metal");
        dCyl(g, 0.04, 0.045, 0.1, 8, tx + sx * 1.04, 2.05, XF_FIX_Z + sz * 0.72, C2.steelDark, "metal", { receive: false });
      }
      for (const sx of [-1, 1]) dBox(g, 0.18, 0.12, 0.5, tx + sx * 0.55, 1.39, XF_FIX_Z + 0.85, C2.yellow, "matte");
      dCyl(g, 0.08, 0.09, 0.22, 10, tx - 0.95, 1.58, XF_FIX_Z - 0.72, C2.steel, "metal");
      dCyl(g, 0.08, 0.09, 0.22, 10, tx + 0.95, 1.58, XF_FIX_Z - 0.72, C2.steel, "metal");
      // dust hood flanges, flex ducts, damper
      for (const sx of [-1, 1]) {
        dCyl(g, 0.11, 0.11, 0.24, 10, tx + sx * 1.12, 4.12, XF_FIX_Z - 0.2, C2.steel, "metal");
        dHose(g, [[tx + sx * 1.12, 4.26, XF_FIX_Z - 0.2], [tx + sx * 1.2, 4.9, XF_FIX_Z - 0.22], [tx + sx * 1.14, 5.25, XF_FIX_Z + 0.1]], 0.075, C2.black, "matte", 8, 5);
      }
      dCyl(g, 0.26, 0.28, 0.16, 12, tx, 5.12, XF_FIX_Z + 0.65, C2.steelDark, "metal");
      dBox(g, 0.5, 0.18, 0.24, tx, 5.46, XF_FIX_Z + 0.65, C2.machineDark, "metal");
      dCyl(g, 0.06, 0.065, 0.08, 8, tx, 5.62, XF_FIX_Z + 0.65, C2.green, "matte", { receive: false });
      // inspection light bar over the casting
      for (const sx of [-1, 1]) dBox(g, 0.08, 1.0, 0.08, tx + sx * 1.28, 4.9, XF_FIX_Z, C2.steelDark, "metal", { receive: false });
      dBox(g, 2.65, 0.1, 0.2, tx, 4.98, XF_FIX_Z, C2.machineDark, "metal", { receive: false });
      dBox(g, 2.42, 0.04, 0.12, tx, 4.9, XF_FIX_Z, C2.ledWhite, "led", { receive: false });
      // trim robot pedestal anchor ring, cable tray and control box
      const rbx = tx - 0.46, rbz = -12.95;
      dCyl(g, 0.84, 0.9, 0.075, 20, rbx, 0.07, rbz, C2.steelDark, "metal");
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) dCyl(g, 0.05, 0.06, 0.09, 8, rbx + sx * 0.72, 0.11, rbz + sz * 0.72, C2.steel, "metal", { receive: false });
      dBox(g, 0.48, 0.5, 0.34, rbx + 1.0, 0.62, rbz + 0.28, C2.machineWhite, "matte");
      dBox(g, 0.36, 0.2, 0.03, rbx + 1.0, 0.72, rbz + 0.46, C2.screen, "matte");
      dHose(g, [[rbx + 0.75, 0.42, rbz + 0.25], [rbx + 0.35, 0.3, rbz + 0.45], [rbx - 0.2, 0.3, rbz + 0.6]], 0.03, C2.black, "matte", 8, 5);
      // deburr scrap bin + tool stand
      dBox(g, 0.86, 0.62, 0.66, tx + 1.8, 0.4, -14.3, C2.machineDark, "metal");
      dBox(g, 0.9, 0.07, 0.7, tx + 1.8, 0.74, -14.3, C2.yellow, "matte");
      for (let j = 0; j < 3; j++) dBox(g, 0.3, 0.03, 0.22, tx + 1.72 + j * 0.12, 0.79, -14.3, C2.galv, "metal", { rotY: 0.35 * j });
      dBox(g, 0.64, 1.0, 0.5, tx - 2.10, 0.56, -13.3, C2.machineDark, "metal");
      for (const sx of [-0.45, 0.45]) dBox(g, 0.1, 0.36, 0.16, tx - 2.10 + sx, 1.2, -13.3, C2.steel, "metal");
      dCyl(g, 0.055, 0.055, 0.42, 8, tx - 2.2, 1.26, -13.3, C2.steel, "metal");
      dCyl(g, 0.13, 0.13, 0.06, 12, tx - 2.2, 1.48, -13.3, C2.machineGrey, "metal");
    }
    // ---- casting cooling rack detail ----
    const rx = -35.6, rz = -12.4;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      dCyl(g, 0.07, 0.08, 0.14, 8, rx + sx * 1.3, 0.14, rz + sz * 0.92, C2.steel, "metal", { receive: false });
    }
    for (const yy of [0.62, 1.92]) {
      dBox(g, 2.5, 0.06, 1.88, rx, yy - 0.08, rz, C2.steelDark, "metal");
      for (const sx of [-1, 1]) {
        dBox(g, 0.14, 0.28, 0.62, rx + sx * 1.04, yy + 0.14, rz + 0.4, C2.machineDark, "metal");
        dCyl(g, 0.06, 0.07, 0.16, 8, rx + sx * 1.04, yy + 0.34, rz + 0.4, C2.steel, "metal");
      }
    }
    for (const sx of [-1, 1]) {
      dLine(g, [rx - 0.9, 0.7 + (sx > 0 ? 1.3 : 0), rz - 0.8], [rx - 0.9, 0.8 + (sx > 0 ? 1.3 : 0), rz + 0.8], 0.032, C2.pipeBlue, "metal", 6);
      for (const dx of [-0.55, 0.0, 0.55]) dCyl(g, 0.055, 0.055, 0.12, 8, rx + dx, 0.78 + (sx > 0 ? 1.3 : 0), rz - 0.14, C2.steel, "metal");
    }
    dBox(g, 1.5, 0.1, 0.5, rx, 2.45, rz + 0.72, C2.machineDark, "metal");
    dCyl(g, 0.09, 0.1, 0.18, 10, rx + 0.45, 2.58, rz + 0.72, C2.machineWhite, "matte");
    dCyl(g, 0.014, 0.014, 0.07, 6, rx + 0.45, 2.58, rz + 0.72, C2.red, "matte");
    // coolant drip tray and floor hose
    dBox(g, 2.7, 0.05, 1.9, rx, 0.06, rz, C2.steelDark, "metal");
    dHose(g, [[rx + 1.32, 0.2, rz - 0.6], [rx + 1.7, 0.16, rz - 0.1], [rx + 2.0, 0.14, rz + 0.35]], 0.035, C2.pipeBlue, "matte", 8, 5);

    // ---- dust collector, trim light curtain sensors and HMI details ----
    for (const zz of [-10.34, -9.26]) {
      dBox(g, 0.06, 1.3, 0.9, -43.98, 1.1, zz + 0.0, C2.machineGrey, "metal");
      for (const yy of [0.56, 1.14, 1.66]) dCyl(g, 0.045, 0.045, 0.07, 8, -43.94, yy, zz, C2.steel, "metal", { rx: PI2 });
    }
    dBox(g, 0.8, 0.36, 0.06, -44.8, 1.72, -9.08, C2.machineWhite, "matte");
    dBox(g, 0.6, 0.2, 0.035, -44.8, 1.78, -9.04, C2.screen, "matte");
    dCyl(g, 0.15, 0.17, 0.26, 12, -44.8, 2.44, -9.8, C2.steelDark, "metal");
    for (let k = 0; k < 4; k++) dBox(g, 0.55, 0.035, 0.08, -44.8, 2.5, -9.62 + k * 0.11, C2.black, "matte", { receive: false });
    dHose(g, [[-44.8, 2.46, -9.72], [-44.82, 3.3, -10.2], [-44.5, 4.18, -13.4], [-42.0, 4.3, -15.4]], 0.085, C2.black, "matte", 12, 5);
    dHose(g, [[-44.8, 2.46, -9.72], [-44.8, 3.2, -10.0], [-44.4, 4.3, -12.8], [-32.5, 4.3, -15.2]], 0.075, C2.black, "matte", 14, 5);
    for (const sx of [-1, 1]) {
      dBox(g, 0.22, 0.3, 0.2, sx < 0 ? -45.2 : -26.2, 2.0, -10.7, C2.machineDark, "metal");
      dCyl(g, 0.055, 0.06, 0.08, 8, sx < 0 ? -45.2 : -26.2, 2.17, -10.62, C2.green, "matte", { receive: false });
      dBox(g, 0.26, 0.14, 0.12, sx < 0 ? -45.2 : -26.2, 1.18, -10.86, C2.machineDark, "metal");
    }
    dBox(g, 0.52, 0.74, 0.42, -26.0, 0.39, -9.4, C2.machineDark, "metal");
    dBox(g, 0.46, 0.06, 0.36, -26.0, 0.79, -9.4, C2.machineGrey, "matte");
    dCyl(g, 0.08, 0.09, 0.06, 10, -26.16, 0.98, -9.5, C2.red, "matte");
    dBox(g, 0.28, 0.2, 0.035, -26.0, 0.94, -9.6, C2.screen, "matte");
    dCyl(g, 0.05, 0.055, 0.08, 8, -25.84, 0.94, -9.5, C2.green, "matte");
    dHose(g, [[-26.0, 0.72, -9.62], [-26.2, 0.45, -9.9], [-26.5, 0.16, -10.2], [-27.2, 0.12, -10.6]], 0.032, C2.black, "matte", 10, 5);
  }

  /* ============================================================
     MODEL 2.0 · Z03 close detail (2.0 robots retained)
     ------------------------------------------------------------
     All eight weld cells are upgraded through one deterministic
     cell builder. Each cell receives a bolted robot island, fixture
     risers/locators/pneumatic clamps, controller door hardware,
     a drop-fed cable tray, a caged fume-duct connection, a spare
     spot-gun rack, safety interlocks and an operator E-stop.
     The moving dress packs live on the robot links themselves;
     3.0 adds gigacasting locator pads and rear/front casting callouts.
     ============================================================ */
  function weldCellClose(g, ci, cx, cz) {
    const hd = 2.75;
    const rx = cx, rz = cz - 2.0;
    const kx = cx + 2.55, kz = cz - 2.35;

    // ---- robot island: union ring, anchor bolts, service block ----
    dBox(g, 2.05, 0.03, 1.75, rx, 0.04, rz, C2.black, "matte");
    dCyl(g, 0.84, 0.9, 0.055, 18, rx, 0.075, rz, C2.steelDark, "metal");
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      dCyl(g, 0.052, 0.062, 0.1, 8, rx + sx * 0.74, 0.09, rz + sz * 0.74, C2.steel, "metal", { receive: false });
      dBox(g, 0.17, 0.035, 0.17, rx + sx * 0.74, 0.055, rz + sz * 0.74, C2.steelDark, "metal", { receive: false });
    }
    dBox(g, 0.3, 0.36, 0.24, rx - 0.62, 0.28, rz + 0.5, C2.machineDark, "metal");
    dBox(g, 0.18, 0.12, 0.04, rx - 0.62, 0.35, rz + 0.63, C2.yellow, "matte");
    dCyl(g, 0.06, 0.06, 0.2, 8, rx - 0.62, 0.64, rz + 0.52, C2.steel, "metal");
    dHose(g, [[rx - 0.62, 0.45, rz + 0.55], [rx - 0.35, 0.18, rz + 0.85], [rx + 0.65, 0.16, rz + 1.0], [rx + 1.35, 0.18, rz + 0.42]], 0.042, C2.black, "matte", 10, 5);
    dHose(g, [[rx + 0.6, 0.18, rz + 0.58], [rx + 1.3, 0.2, rz + 0.18], [cx + 1.85, 0.28, cz - 1.95], [kx - 0.35, 0.42, kz + 0.3]], 0.035, C2.black, "matte", 12, 5);
    dHose(g, [[rx + 0.65, 0.22, rz + 0.46], [rx + 1.4, 0.24, rz + 0.0], [cx + 1.75, 0.5, cz - 2.15], [kx - 0.1, 0.72, kz + 0.22]], 0.028, C2.pipeBlue, "matte", 12, 5);

    // ---- fixture platform: support legs, locators, pneumatic clamps ----
    for (const sx of [-1.65, 1.65]) for (const sz of [-0.62, 0.62]) {
      dBox(g, 0.18, 0.7, 0.18, cx + sx, 0.35, cz + sz, C2.steelDark, "metal");
      dBox(g, 0.36, 0.055, 0.36, cx + sx, 0.03, cz + sz, C2.steel, "metal", { receive: false });
      dBox(g, 0.28, 0.1, 0.28, cx + sx, 0.68, cz + sz, C2.machineDark, "metal");
    }
    for (const sx of [-1.4, 1.4]) for (const sz of [-0.72, 0.72]) {
      dCyl(g, 0.085, 0.1, 0.11, 10, cx + sx, 0.79, cz + sz, C2.steelDark, "metal");
      dCyl(g, 0.035, 0.045, 0.15, 8, cx + sx, 0.86, cz + sz, C2.steel, "metal");
      dBox(g, 0.15, 0.08, 0.12, cx + sx, 0.8, cz + sz + 0.13, C2.machineWhite, "matte");
    }
    // extra vertical clamps at the body sill and front/rear
    for (const sx of [-0.58, 0.58]) for (const sz of [-1, 1]) {
      dBox(g, 0.22, 0.28, 0.24, cx + sx, 0.91, cz + sz * 1.0, C2.machineDark, "metal");
      dBox(g, 0.24, 0.085, 0.5, cx + sx, 1.1, cz + sz * 0.8, C2.steel, "metal", { rx: -sz * 0.16 });
      dCyl(g, 0.075, 0.075, 0.34, 10, cx + sx, 1.0, cz + sz * 1.15, C2.steel, "metal");
      dCyl(g, 0.035, 0.035, 0.08, 8, cx + sx, 1.28, cz + sz * 0.74, C2.steel, "metal", { receive: false });
      dHose(g, [[cx + sx, 0.95, cz + sz * 1.18], [cx + sx + 0.16, 0.8, cz + sz * 1.28], [cx + sx, 0.76, cz + sz * 1.42]], 0.018, C2.black, "matte", 6, 5);
    }
    // 2.0 giga-casting locator pads under the rear underbody / front structure castings
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      dBox(g, 0.34, 0.12, 0.38, cx + sx * 1.94, 0.78, cz + sz * 0.6, C2.steelDark, "metal");
      dCyl(g, 0.065, 0.075, 0.2, 10, cx + sx * 1.94, 0.93, cz + sz * 0.6, C2.steel, "metal", { receive: false });
      dBox(g, 0.24, 0.1, 0.26, cx + sx * 1.94, 1.04, cz + sz * 0.6, C2.machineDark, "metal");
      dCyl(g, 0.045, 0.05, 0.08, 8, cx + sx * 1.94, 1.13, cz + sz * 0.6, C2.yellow, "matte", { receive: false });
    }
    // air manifold and quick-disconnect drops
    dBox(g, 0.3, 0.26, 0.3, cx - 1.95, 0.82, cz - 0.95, C2.machineDark, "metal");
    dBox(g, 0.2, 0.04, 0.2, cx - 1.95, 0.97, cz - 0.95, C2.yellow, "matte", { receive: false });
    for (const sx of [-0.9, 0, 0.9]) {
      dCyl(g, 0.04, 0.04, 0.12, 8, cx + sx, 0.98, cz - 1.08, C2.steel, "metal", { receive: false });
      dHose(g, [[cx + sx, 0.93, cz - 1.08], [cx + sx + 0.06, 0.92, cz - 1.25], [cx + sx + 0.02, 0.86, cz - 1.48]], 0.016, C2.pipeBlue, "matte", 6, 5);
    }
    // fixture-clamp signal cabling along the base
    dBox(g, 3.9, 0.05, 0.08, cx, 0.785, cz + 0.58, C2.steelDark, "metal", { receive: false });
    for (const sx of [-1.1, -0.35, 0.4, 1.1]) {
      dBox(g, 0.12, 0.09, 0.18, cx + sx, 0.83, cz + 0.58, C2.black, "matte", { receive: false });
    }

    // ---- controller: door leaves, hinges, handles, vents, glands ----
    dBox(g, 0.41, 1.38, 0.03, kx - 0.23, 0.86, kz + 0.285, C2.machine, "metal");
    dBox(g, 0.41, 1.38, 0.03, kx + 0.23, 0.86, kz + 0.285, C2.machine, "metal");
    for (const sx of [-0.39, 0.01, -0.39, 0.01]) {
      dBox(g, 0.035, 0.2, 0.04, kx + sx, 0.86, kz + 0.31, C2.steel, "metal", { receive: false });
    }
    dBox(g, 0.035, 0.17, 0.036, kx - 0.02, 0.86, kz + 0.31, C2.steel, "metal", { receive: false });
    dBox(g, 0.035, 0.17, 0.036, kx + 0.44, 0.86, kz + 0.31, C2.steel, "metal", { receive: false });
    for (let k = 0; k < 4; k++) dBox(g, 0.3, 0.035, 0.035, kx - 0.23, 0.38 + k * 0.055, kz + 0.3, C2.black, "matte", { receive: false });
    for (const sx of [-0.25, 0.25]) {
      dCyl(g, 0.04, 0.04, 0.12, 8, kx + sx, 0.58, kz + 0.29, C2.steelDark, "metal", { rx: PI2 });
      dHose(g, [[kx + sx, 0.58, kz + 0.35], [kx + sx + 0.1, 0.4, kz + 0.5], [cx + 2.2, 0.28, cz - 2.4]], 0.023, C2.black, "matte", 8, 5);
    }
    dBox(g, 0.28, 0.08, 0.04, kx + 0.1, 1.83, kz + 0.285, C2.yellow, "matte");

    // ---- cable tray: lid, drops, end junction boxes, supports ----
    for (const seg of [-2.0, 0, 2.0]) {
      dBox(g, 2.0, 0.035, 0.34, cx + seg, 1.8, cz - hd + 0.18, C2.steelDark, "metal", { receive: false });
      dBox(g, 0.04, 0.07, 0.36, cx + seg - 0.97, 1.78, cz - hd + 0.18, C2.steel, "metal", { receive: false });
    }
    for (const sx of [-2.8, -1.2, 0.4, 2.0]) {
      dBox(g, 0.07, 0.16, 0.06, cx + sx, 1.63, cz - hd + 0.16, C2.steelDark, "metal", { receive: false });
      dBox(g, 0.1, 0.1, 0.04, cx + sx, 1.63, cz - hd + 0.04, C2.steel, "metal", { receive: false });
    }
    dLine(g, [cx - 3.05, 1.77, cz - hd + 0.15], [cx + 3.05, 1.77, cz - hd + 0.15], 0.026, C2.black, "matte", 6);
    dLine(g, [cx - 2.8, 1.75, cz - hd + 0.2], [cx + 2.85, 1.75, cz - hd + 0.2], 0.018, C2.pipeBlue, "matte", 6);
    dBox(g, 0.25, 0.32, 0.23, cx - 3.05, 1.58, cz - hd + 0.16, C2.machineWhite, "matte");
    dBox(g, 0.25, 0.32, 0.23, cx + 3.05, 1.58, cz - hd + 0.16, C2.machineWhite, "matte");
    dBox(g, 0.2, 0.11, 0.03, cx - 3.05, 1.6, cz - hd + 0.29, C2.screen, "matte");
    dBox(g, 0.2, 0.11, 0.03, cx + 3.05, 1.6, cz - hd + 0.29, C2.screen, "matte");
    dHose(g, [[cx + 2.3, 1.74, cz - hd + 0.18], [cx + 1.7, 1.4, cz - hd + 0.2], [kx + 0.1, 1.76, kz + 0.2]], 0.028, C2.black, "matte", 10, 5);
    dHose(g, [[cx - 1.2, 1.74, cz - hd + 0.18], [cx - 1.7, 1.25, cz - hd + 0.06], [rx - 0.5, 0.36, rz - 0.38]], 0.03, C2.black, "matte", 10, 5);

    // ---- fume extraction hood: slot grille, duct flange, flexible joint, sensor ----
    const hx = cx, hz = cz - 1.65;
    for (let k = 0; k < 7; k++) {
      dBox(g, 0.24, 0.045, 1.8, hx - 1.2 + k * 0.4, 4.68, hz, C2.steelDark, "metal", { receive: false });
    }
    dBox(g, 3.1, 0.04, 0.26, hx, 4.68, hz + 0.86, C2.steelDark, "metal", { receive: false });
    dCyl(g, 0.35, 0.35, 0.12, 14, hx, 5.2, hz, C2.steel, "metal");
    dCyl(g, 0.36, 0.36, 0.08, 14, hx, 5.56, hz, C2.steelDark, "metal");
    dCyl(g, 0.4, 0.4, 0.05, 14, hx, 5.7, hz, C2.steel, "metal");
    dCyl(g, 0.38, 0.38, 0.04, 14, hx, 6.0, hz, C2.steelDark, "metal");
    dBox(g, 0.3, 0.22, 0.2, hx + 0.46, 5.58, hz, C2.machineDark, "metal");
    dCyl(g, 0.055, 0.055, 0.12, 8, hx + 0.46, 5.72, hz + 0.09, C2.steel, "metal");
    dBox(g, 0.3, 0.36, 0.04, hx, 3.7, hz, C2.machineWhite, "matte");
    dBox(g, 0.2, 0.12, 0.03, hx, 3.77, hz + 0.035, C2.screen, "matte");
    dBox(g, 0.1, 0.05, 0.02, hx + 0.05, 3.67, hz + 0.04, C2.ledAmber, "ledAmber", { receive: false });
    dHose(g, [[hx - 0.44, 3.0, hz - 0.2], [hx - 0.62, 4.2, hz - 0.1], [hx - 0.52, 5.8, hz - 0.05]], 0.022, C2.black, "matte", 10, 5);
    dLine(g, [hx + 1.3, 5.02, hz], [hx + 1.3, 3.8, hz + 0.6], 0.028, C2.steel, "metal", 5);

    // ---- spare spot-gun rack and wire/tip consumables ----
    const tx = cx - 1.95, tz = cz - hd + 0.18;
    dBox(g, 0.96, 1.4, 0.3, tx, 0.82, tz, C2.steelDark, "metal");
    dBox(g, 0.84, 1.18, 0.035, tx, 0.82, tz + 0.17, C2.machine, "metal");
    for (const sx of [-0.43, 0.43]) dBox(g, 0.05, 1.48, 0.05, tx + sx, 0.78, tz + 0.17, C2.steel, "metal");
    for (const sx of [-0.2, 0.2]) {
      dBox(g, 0.28, 0.12, 0.22, tx + sx, 1.28, tz + 0.34, C2.machineDark, "metal", { ry: 0.16 * (sx > 0 ? 1 : -1) });
      dBox(g, 0.09, 0.42, 0.1, tx + sx + 0.12, 1.45, tz + 0.35, C2.steel, "metal", { rz: 0.12 });
      dBox(g, 0.09, 0.42, 0.1, tx + sx - 0.16, 1.35, tz + 0.35, C2.steel, "metal", { rz: -0.12 });
      dCyl(g, 0.038, 0.038, 0.38, 8, tx + sx + 0.2, 1.24, tz + 0.35, C2.black, "matte");
    }
    for (let k = 0; k < 4; k++) {
      dCyl(g, 0.075, 0.075, 0.12, 10, tx - 0.3 + k * 0.2, 0.35, tz + 0.34, C2.machine, "metal");
      dCyl(g, 0.055, 0.055, 0.14, 8, tx - 0.3 + k * 0.2, 0.36, tz + 0.34, C2.steelDark, "metal");
    }
    dBox(g, 0.7, 0.06, 0.3, tx, 0.28, tz + 0.33, C2.steel, "metal");
    dHose(g, [[tx - 0.25, 1.38, tz + 0.23], [tx - 0.45, 1.5, tz + 0.08], [tx - 0.4, 1.76, tz - 0.02]], 0.023, C2.pipeBlue, "matte", 8, 5);
    // wire spool on the stand (reel hub + visible copper wire)
    dCyl(g, 0.29, 0.29, 0.1, 16, cx - 3.05, 1.04, cz - 1.9, C2.steelDark, "metal");
    dCyl(g, 0.2, 0.2, 0.13, 14, cx - 3.05, 1.04, cz - 1.9, C2.orange, "metal");
    dCyl(g, 0.06, 0.06, 0.18, 10, cx - 3.05, 1.04, cz - 1.9, C2.steel, "metal");

    // ---- safety peripherals: interlocks, E-stop, fence electrical boxes ----
    for (const sx of [-2.1, 2.1]) {
      dBox(g, 0.2, 0.28, 0.18, cx + sx, 1.18, cz + hd - 0.08, C2.machineDark, "metal");
      dBox(g, 0.16, 0.07, 0.04, cx + sx, 1.1, cz + hd + 0.03, C2.red, "matte", { receive: false });
      dBox(g, 0.08, 0.1, 0.08, cx + sx + 0.17, 1.18, cz + hd - 0.08, C2.steelDark, "metal");
    }
    dBox(g, 0.22, 0.34, 0.2, cx - 3.55, 1.42, cz + 1.1, C2.yellow, "matte");
    dCyl(g, 0.085, 0.085, 0.04, 10, cx - 3.67, 1.47, cz + 1.1, C2.red, "matte");
    dBox(g, 0.55, 0.68, 0.18, cx + 3.22, 1.3, cz + hd - 0.08, C2.machineWhite, "matte");
    dBox(g, 0.38, 0.2, 0.03, cx + 3.22, 1.45, cz + hd + 0.02, C2.screen, "matte");
    dBox(g, 0.25, 0.06, 0.03, cx + 3.22, 1.22, cz + hd + 0.03, C2.steelDark, "metal");
    dHose(g, [[cx + 3.24, 1.0, cz + hd - 0.17], [cx + 3.0, 0.82, cz + hd + 0.14], [cx + 2.66, 0.1, cz + hd - 0.22]], 0.03, C2.black, "matte", 10, 5);
    // floor cable protector ramp from the island to the north cable tray
    dBox(g, 2.25, 0.055, 0.34, rx + 1.0, 0.045, rz + 0.98, C2.black, "matte");
    dBox(g, 2.25, 0.02, 0.06, rx + 1.0, 0.08, rz + 0.98, C2.yellow, "matte", { receive: false });
    // weld-cell anti-slip mat at the entry curtain
    dBox(g, 2.0, 0.028, 0.7, cx - 3.0, 0.04, cz, C2.black, "matte");
    for (const sz of [-0.34, 0.34]) dBox(g, 2.0, 0.012, 0.055, cx - 3.0, 0.062, cz + sz, C2.yellow, "matte", { receive: false });
  }

  /* AHU skid close detail, shared by all three rooftop units. */
  function ahuClose(g, x, baseY, z, w, h, d, fanCount, idx) {
    const zf = z + d / 2 + 0.034;
    // filter bank to the right of the service door (dark backing + 2 white cassettes)
    dBox(g, w * 0.45, h * 0.44, 0.035, x + w * 0.25, baseY + h * 0.28, z + d / 2 + 0.02, C2.steelDark, "metal");
    for (let k = 0; k < 2; k++) {
      const cx1 = x + w * (0.14 + k * 0.22);
      dBox(g, w * 0.19, h * 0.4, 0.045, cx1, baseY + h * 0.28, zf, C2.filter, "matte");
      for (const q of [-0.055, 0.055]) {
        dBox(g, 0.022, h * 0.36, 0.02, cx1 + w * q, baseY + h * 0.28, zf + 0.025, C2.steelDark, "metal", { receive: false });
      }
      dBox(g, w * 0.21, 0.045, 0.06, cx1, baseY + h * 0.075, zf + 0.01, C2.steel, "metal");
      dBox(g, w * 0.21, 0.045, 0.06, cx1, baseY + h * 0.485, zf + 0.01, C2.steel, "metal");
    }
    // horizontal intake grille slats
    for (let k = 0; k < 4; k++) dBox(g, w * 0.44, 0.04, 0.035, x + w * 0.22, baseY + h * (0.64 + k * 0.06), z + d / 2 + 0.045, C2.machine, "metal", { receive: false });

    // service door hinges, latch and latch handle
    const xd = x - w * 0.18;
    for (const yy of [0.25, 0.75]) dBox(g, 0.055, 0.18, 0.045, xd - w * 0.205, baseY + h * yy, zf, C2.steel, "metal", { receive: false });
    dBox(g, 0.05, 0.28, 0.055, xd + w * 0.185, baseY + h * 0.5, zf, C2.machineDark, "metal", { receive: false });
    dBox(g, 0.18, 0.045, 0.055, xd + w * 0.13, baseY + h * 0.5, zf + 0.01, C2.machineDark, "metal", { receive: false });
    dCyl(g, 0.075, 0.075, 0.025, 12, xd - w * 0.06, baseY + h * 0.56, zf + 0.02, C2.machineWhite, "matte", { rx: PI2 });
    dCyl(g, 0.012, 0.012, 0.06, 6, xd - w * 0.06, baseY + h * 0.56, zf + 0.03, C2.black, "matte", { rx: PI2 });

    // direct-drive fan guards, crossbars and fan motors
    const fanXs = fanCount > 0 ? Array.from({ length: fanCount }, (_, k) => x - (fanCount - 1) * 0.55 + k * 1.1) : [x + w * 0.2];
    for (const fx of fanXs) {
      dTorus(g, 0.44, 0.02, 6, 18, fx, baseY + h + 0.38, z, C2.steel, "metal", { rx: PI2, receive: false });
      for (let k = 0; k < 4; k++) {
        const a = k * PI2 + PI * 0.25;
        dLine(g, [fx + Math.cos(a) * 0.42, baseY + h + 0.38, z + Math.sin(a) * 0.42],
          [fx - Math.cos(a) * 0.12, baseY + h + 0.38, z - Math.sin(a) * 0.12], 0.016, C2.steelDark, "metal", 5);
      }
      dCyl(g, 0.15, 0.17, 0.18, 12, fx, baseY + h + 0.4, z, C2.machineDark, "metal");
      dCyl(g, 0.055, 0.055, 0.14, 8, fx, baseY + h + 0.54, z, C2.steel, "metal");
    }

    // casing seams, lifting eyes, vibration isolators and drain
    for (const sx of [-0.28, 0.28]) dBox(g, 0.035, h * 0.9, 0.03, x + w * sx, baseY + h * 0.5, z + d / 2 + 0.012, C2.steelDark, "metal", { receive: false });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      dTorus(g, 0.105, 0.017, 5, 10, x + sx * (w * 0.42), baseY + h + 0.06, z + sz * (d * 0.35), C2.steel, "metal", { rx: PI2 });
      dBox(g, 0.22, 0.045, 0.28, x + sx * (w / 2 - 0.25), baseY + 0.025, z + sz * (d / 2 - 0.25), C2.rubber, "matte");
    }
    dCyl(g, 0.032, 0.032, 0.32, 8, x - w * 0.38, baseY - 0.14, z + d * 0.35, C2.steelDark, "metal");
    dHose(g, [[x - w * 0.38, baseY - 0.28, z + d * 0.35], [x - w * 0.41, baseY - 0.42, z + d * 0.28], [x - w * 0.44, baseY - 0.43, z + d * 0.14]], 0.022, C2.black, "matte", 6, 5);

    // local control box on the east face, status lamps and service labels
    dBox(g, 0.27, 0.48, 0.36, x + w / 2 + 0.14, baseY + h * 0.58, z + d * 0.18, C2.machineWhite, "matte");
    dBox(g, 0.03, 0.26, 0.22, x + w / 2 + 0.285, baseY + h * 0.6, z + d * 0.18, C2.screen, "matte");
    dCyl(g, 0.038, 0.038, 0.04, 8, x + w / 2 + 0.292, baseY + h * 0.38, z + d * 0.18, C2.ledWhite, "led", { receive: false });
    dCyl(g, 0.038, 0.038, 0.04, 8, x + w / 2 + 0.292, baseY + h * 0.32, z + d * 0.28, C2.red, "matte", { receive: false });
    dBox(g, 0.36, 0.065, 0.05, x + w / 2 + 0.12, baseY + h * 0.86, z + d * 0.28, C2.machineDark, "metal");
    dBox(g, 0.28, 0.12, 0.04, x + w * 0.11, baseY + h * 0.92, z + d / 2 + 0.02, C2.yellow, "matte", { receive: false });
    // flexible collar where the unit sits on its roof curb
    dBox(g, w * 0.94, 0.14, d * 0.94, x, baseY + 0.075, z, C2.steelDark, "metal");
    dBox(g, w * 0.98, 0.045, d * 0.98, x, baseY + 0.16, z, C2.steel, "metal");
    if (idx === 0) {
      dBox(g, 0.9, 0.4, d * 0.55, x - w * 0.26, baseY + h * 0.2, z - d * 0.2, C2.machineDark, "metal");
      dCyl(g, 0.3, 0.3, 0.16, 14, x - w * 0.26, baseY + h * 0.2, z - d * 0.2 + 0.34, C2.steel, "metal", { rx: PI2 });
    }
  }

  function ductCollar(g, x, y, z, w, d, hex, t) {
    const th = t || 0.07;
    dBox(g, w, th, th, x, y, z - d / 2, hex, "metal");
    dBox(g, w, th, th, x, y, z + d / 2, hex, "metal");
    dBox(g, th, th, d, x - w / 2, y, z, hex, "metal");
    dBox(g, th, th, d, x + w / 2, y, z, hex, "metal");
  }

  /* MODEL 2.0 · Z04 paint-booth close detail. */
  function paintBoothClose(g) {
    const bx0 = BOOTH.x0, bx1 = BOOTH.x1, bz0 = BOOTH.z0, bz1 = BOOTH.z1;
    const Z = "matte", M = "metal";

    // ---- floor: threshold strips, drainage grating, safety mat edges ----
    dGrate(g, 0.58, 19.4, bx0 + 0.62, -18.7, 0.035, C2.steelDark, C2.steel);
    dGrate(g, 11.2, 0.52, -1.5, bz0 + 0.75, 0.035, C2.steelDark, C2.steel);
    dBox(g, 0.09, 0.014, 19.4, bx0 + 0.95, 0.047, -18.7, C2.yellow, "matte", { receive: false });
    dBox(g, 0.08, 0.014, 19.4, bx0 + 0.26, 0.047, -18.7, C2.yellow, "matte", { receive: false });
    // robot pits: outer ring, anchor bolts, drain and service box
    const robots = [[-3.4, -23.4], [2.4, -23.4], [-3.4, -17.4], [3.4, -17.4]];
    for (let k = 0; k < robots.length; k++) {
      const rx = robots[k][0], rz = robots[k][1];
      dTorus(g, 0.74, 0.032, 6, 20, rx, 0.036, rz, C2.steelDark, M, { rx: PI2 });
      for (let n = 0; n < 4; n++) {
        const a = n * PI2 + 0.4;
        dCyl(g, 0.05, 0.06, 0.08, 8, rx + Math.cos(a) * 0.64, 0.055, rz + Math.sin(a) * 0.64, C2.steel, M, { receive: false });
      }
      dBox(g, 0.4, 0.28, 0.3, rx + 0.78, 0.3, rz + 0.4, C2.machineWhite, Z);
      dBox(g, 0.28, 0.11, 0.035, rx + 0.78, 0.36, rz + 0.56, C2.screen, Z);
      dCyl(g, 0.06, 0.06, 0.07, 10, rx + 0.78, 0.18, rz + 0.4, C2.red, Z, { receive: false });
      dHose(g, [[rx + 0.62, 0.25, rz + 0.32], [rx + 0.45, 0.12, rz + 0.6], [rx + 0.2, 0.1, rz + 0.82]], 0.03, C2.black, Z, 8, 5);
      dHose(g, [[rx - 0.68, 0.23, rz + 0.35], [rx - 0.8, 0.14, rz + 0.7], [rx - 0.52, 0.1, rz + 0.88]], 0.025, C2.pipeBlue, Z, 8, 5);
    }
    // floor drain / trench at the oven mouth side
    dGrate(g, 0.44, 1.6, 5.3, -16.6, 0.035, C2.steelDark, C2.steel);
    dGrate(g, 0.44, 1.6, 5.3, -19.9, 0.035, C2.steelDark, C2.steel);
    // hazard thresholds at the two airlocks
    dStripe(g, 1.3, 0.14, -7.6, 0.04, bz1 + 0.55, true, C2.yellow, C2.black);
    dStripe(g, 1.05, 0.14, bx0 - 0.5, 0.04, -11.0, false, C2.yellow, C2.black);

    // ---- ceiling filter banks: two rows of pleated filter cells ----
    for (const zf of [bz0 + 1.75, bz1 - 1.7]) {
      for (let k = 0; k < 9; k++) {
        const fx = bx0 + 1.38 + k * 1.56;
        dBox(g, 1.4, 0.07, 1.03, fx, 7.86, zf, C2.steelDark, M);
        dBox(g, 1.26, 0.055, 0.9, fx, 7.815, zf, C2.filter, Z);
        for (const dx of [-0.31, 0, 0.31]) {
          dBox(g, 0.025, 0.035, 0.84, fx + dx, 7.786, zf, C2.steelDark, M, { receive: false });
        }
        dBox(g, 0.5, 0.05, 0.07, fx, 7.785, zf - 0.48, C2.steel, M, { receive: false });
        dBox(g, 0.5, 0.05, 0.07, fx, 7.785, zf + 0.48, C2.steel, M, { receive: false });
      }
    }
    // overhead supply plenum trunk behind the filter rows
    dBox(g, 14.2, 0.2, 0.75, -1.5, 7.76, bz0 + 0.58, C2.machineDark, M);
    dBox(g, 14.2, 0.2, 0.75, -1.5, 7.76, bz1 - 0.58, C2.machineDark, M);
    for (let k = 0; k < 6; k++) {
      dBox(g, 1.1, 0.07, 0.45, bx0 + 1.8 + k * 2.3, 7.64, bz0 + 0.58, C2.filter, Z);
      dBox(g, 1.1, 0.07, 0.45, bx0 + 1.8 + k * 2.3, 7.64, bz1 - 0.58, C2.filter, Z);
    }

    // ---- new maintenance/inspection light rails over the four robot zones ----
    for (let k = 0; k < 4; k++) {
      const rx = robots[k][0], rz = robots[k][1];
      dBox(g, 1.35, 0.1, 0.28, rx, 7.16, rz, C2.machineDark, M);
      dBox(g, 1.16, 0.055, 0.16, rx, 7.085, rz, C2.ledWhite, "led", { receive: false });
      for (const sx of [-0.45, 0.45]) dLine(g, [rx + sx, 7.2, rz], [rx + sx, 7.86, rz], 0.022, C2.steelDark, M, 5);
    }

    // ---- west material air-curtain / strip curtain instead of an open hole ----
    dBox(g, 1.28, 0.27, 0.34, bx0 - 0.04, 2.34, -11.0, C2.steelDark, M);
    for (const zz of [-11.5, -10.5]) dBox(g, 0.18, 2.15, 0.11, bx0 - 0.03, 1.075, zz, C2.steelDark, M);
    dBox(g, 0.2, 0.18, 1.26, bx0 - 0.03, 2.16, -11.0, C2.steel, M);
    for (let k = 0; k < 5; k++) {
      dBox(g, 0.022, 1.38, 0.155, bx0 + 0.02, 1.4, -11.32 + k * 0.16, C2.glassTint, "glass", { receive: false });
    }
    dBox(g, 0.38, 0.24, 0.42, bx0 + 0.24, 2.58, -10.78, C2.machineWhite, Z);
    dBox(g, 0.24, 0.13, 0.03, bx0 + 0.45, 2.6, -10.78, C2.screen, Z);
    dCyl(g, 0.045, 0.045, 0.1, 8, bx0 + 0.48, 2.78, -10.75, C2.ledAmber, "ledAmber", { receive: false });
    dHose(g, [[bx0 + 0.25, 2.24, -10.75], [bx0 + 0.33, 2.04, -10.62], [bx0 + 0.3, 1.86, -10.57]], 0.02, C2.black, Z, 6, 5);

    // ---- south personnel airlock vestibule (outside the booth face) ----
    const ax = -7.6, az0 = bz1, az1 = bz1 + 1.52;
    for (const sx of [-1, 1]) {
      dBox(g, 0.09, 2.54, 1.46, ax + sx * 0.84, 1.27, az0 + 0.76, C2.machineWhite, Z);
      dBox(g, 0.09, 0.13, 1.46, ax + sx * 0.84, 2.58, az0 + 0.76, C2.machineDark, M);
      dBox(g, 0.09, 0.2, 1.46, ax + sx * 0.84, 0.1, az0 + 0.76, C2.steelDark, M);
      dBox(g, 0.12, 2.18, 0.09, ax + sx * 0.5, 1.1, az0 + 1.5, C2.steelDark, M);
    }
    dBox(g, 1.78, 0.13, 1.56, ax, 2.62, az0 + 0.76, C2.machineDark, M);
    dBox(g, 1.7, 0.06, 1.48, ax, 2.71, az0 + 0.76, C2.machineWhite, Z);
    dBox(g, 0.82, 0.22, 0.08, ax, 2.83, az0 + 0.76, C2.steelDark, M);
    for (const y of [0.5, 1.85]) dBox(g, 0.09, 0.14, 0.48, ax - 0.87, y, az0 + 0.76, C2.steel, M, { receive: false });
    // outer door with viewing port and latch
    dBox(g, 1.02, 2.16, 0.06, ax, 1.16, az0 + 1.5, C2.machineWhite, Z);
    dBox(g, 0.34, 0.56, 0.025, ax, 1.55, az0 + 1.535, C2.glassTint, "glass", { receive: false });
    for (const sx of [-0.19, 0.19]) dBox(g, 0.045, 0.62, 0.045, ax + sx, 1.55, az0 + 1.51, C2.steelDark, M, { receive: false });
    for (const yy of [1.23, 1.87]) dBox(g, 0.43, 0.045, 0.045, ax, yy, az0 + 1.51, C2.steelDark, M, { receive: false });
    dBox(g, 0.05, 0.26, 0.07, ax + 0.42, 1.18, az0 + 1.55, C2.steel, M);
    dBox(g, 0.28, 0.055, 0.07, ax + 0.29, 1.2, az0 + 1.555, C2.steel, M);
    dBox(g, 1.25, 0.05, 0.42, ax, 0.055, az1 + 0.17, C2.steelDark, M);
    dBox(g, 1.05, 0.012, 0.35, ax, 0.087, az1 + 0.17, C2.yellow, Z, { receive: false });
    // interlock panel, status beacon and roof air-shower unit
    dBox(g, 0.16, 0.38, 0.34, ax - 0.93, 1.58, az0 + 0.7, C2.machineDark, M);
    dBox(g, 0.025, 0.18, 0.24, ax - 1.02, 1.63, az0 + 0.7, C2.screen, Z);
    dCyl(g, 0.045, 0.045, 0.05, 10, ax - 1.03, 1.43, az0 + 0.64, C2.green, Z, { receive: false });
    dCyl(g, 0.045, 0.045, 0.05, 10, ax - 1.03, 1.43, az0 + 0.78, C2.red, Z, { receive: false });
    dBox(g, 0.66, 0.26, 0.46, ax, 2.92, az0 + 0.76, C2.machineDark, M);
    dCyl(g, 0.19, 0.19, 0.2, 14, ax, 3.12, az0 + 0.76, C2.steel, M);
    dBox(g, 0.5, 0.1, 0.14, ax, 3.26, az0 + 0.76, C2.machineDark, M);
    dHose(g, [[ax - 0.34, 2.85, az0 + 0.6], [ax - 0.28, 2.72, az0 + 0.92], [ax - 0.1, 2.68, az0 + 1.0]], 0.018, C2.black, Z, 6, 5);

    // ---- conveyor service detail: support saddles, photo-eyes, chain guard ----
    dBox(g, 0.075, 0.12, 16.6, -6.73, 0.94, -17.4, C2.yellow, Z, { receive: false });
    dBox(g, 0.17, 0.1, 0.3, -6.64, 0.39, -12.3, C2.steelDark, M);
    dBox(g, 0.17, 0.1, 0.3, -6.64, 0.39, -22.6, C2.steelDark, M);
    dBox(g, 0.09, 0.5, 0.09, -6.64, 0.25, -12.3, C2.steel, M);
    dBox(g, 0.09, 0.5, 0.09, -6.64, 0.25, -22.6, C2.steel, M);
    const sensors = [[-7.25, -10.2], [-7.25, -19.8], [-4.6, -26.0], [1.8, -26.0], [3.9, -20.45]];
    for (const sp of sensors) {
      dBox(g, 0.07, 0.62, 0.07, sp[0], 0.31, sp[1], C2.steel, M);
      dBox(g, 0.22, 0.16, 0.18, sp[0], 0.68, sp[1], C2.machineDark, M);
      dBox(g, 0.03, 0.04, 0.05, sp[0] + 0.12, 0.69, sp[1], C2.red, Z, { receive: false });
      dBox(g, 0.25, 0.04, 0.25, sp[0], 0.025, sp[1], C2.steelDark, M);
    }
    // drive/tension station at the east end of the serpentine
    dBox(g, 0.5, 0.32, 0.52, 5.76, 0.45, -14.4, C2.machineDark, M);
    dCyl(g, 0.16, 0.16, 0.45, 12, 5.42, 0.5, -14.4, C2.steel, M, { rz: PI2 });
    dBox(g, 0.19, 0.46, 0.58, 6.02, 0.55, -14.4, C2.steelDark, M);
    dBox(g, 0.37, 0.12, 0.4, 5.76, 0.18, -14.4, C2.steel, M);
    dHose(g, [[5.9, 0.5, -14.1], [6.16, 1.1, -13.8], [6.2, 1.7, -13.65]], 0.03, C2.black, Z, 8, 5);
    // tray and drip channel under the serpentine's straight runs
    dBox(g, 0.28, 0.035, 15.7, -7.74, 0.52, -17.2, C2.steelDark, M, { receive: false });
    dBox(g, 8.6, 0.035, 0.26, -2.4, 0.52, -26.55, C2.steelDark, M, { receive: false });
    dBox(g, 0.26, 0.035, 5.5, -6.56, 0.52, -17.5, C2.steelDark, M, { receive: false });

    // ---- extract plenum: under-bank filters, access doors, damper, gauge ----
    for (let k = 0; k < 4; k++) {
      const fx = -3.1 + k * 1.02;
      dBox(g, 0.94, 0.09, 2.25, fx, 8.18, -25.6, C2.steelDark, M);
      dBox(g, 0.82, 0.06, 2.05, fx, 8.13, -25.6, C2.filter, Z);
      for (const zz of [-26.2, -25.6, -25.0]) dBox(g, 0.8, 0.04, 0.025, fx, 8.1, zz, C2.steelDark, M, { receive: false });
    }
    for (const fx of [-2.6, -0.4]) {
      dBox(g, 1.2, 0.82, 0.05, fx, 8.62, -24.28, C2.machine, M);
      dBox(g, 0.35, 0.08, 0.06, fx - 0.34, 8.62, -24.22, C2.steel, M);
      dBox(g, 0.14, 0.16, 0.08, fx + 0.36, 8.45, -24.19, C2.steelDark, M);
    }
    dBox(g, 0.36, 0.26, 0.2, -3.56, 8.86, -25.6, C2.machineWhite, Z);
    dBox(g, 0.25, 0.12, 0.035, -3.76, 8.9, -25.6, C2.screen, Z);
    dCyl(g, 0.085, 0.085, 0.025, 12, 0.62, 8.8, -25.2, C2.machineWhite, Z, { rz: -PI2 });
    dBox(g, 1.34, 0.11, 0.9, -1.5, 8.7, -24.18, C2.steelDark, M);
    dBox(g, 1.34, 0.11, 0.9, -1.5, 9.06, -24.18, C2.steel, M);
    ductCollar(g, -1.5, 8.9, -27.55, 1.08, 0.86, C2.steel, 0.08);
    ductCollar(g, -1.5, 8.9, -30.0, 1.08, 0.86, C2.steelDark, 0.08);
    dBox(g, 0.34, 0.22, 0.24, -0.78, 8.75, -29.4, C2.machineWhite, Z);
    dBox(g, 0.22, 0.1, 0.03, -0.98, 8.78, -29.4, C2.screen, Z);
    dCyl(g, 0.07, 0.07, 0.12, 8, -0.78, 8.53, -29.4, C2.steel, M);

    // ---- AHU collars + flexible connectors (AHU bodies are detailed separately) ----
    const ducts = [[0.2, 7.6, -21.0, 1.12, 1.12, 0], [-4.8, 7.6, -11.8, 0.92, 0.92, 1]];
    for (const dxx of ducts) {
      for (const yy of [dxx[1] - 0.45, dxx[1] - 0.16, dxx[1] + 0.16]) {
        ductCollar(g, dxx[0], yy, dxx[2], dxx[3] + 0.14, dxx[4] + 0.14, yy === dxx[1] - 0.16 ? C2.steelDark : C2.steel, 0.075);
      }
      dBox(g, 0.28, 0.25, 0.23, dxx[0] + 0.66, dxx[1] - 0.2, dxx[2] + 0.45, C2.machineDark, M);
      dBox(g, 0.2, 0.11, 0.03, dxx[0] + 0.83, dxx[1] - 0.17, dxx[2] + 0.45, C2.screen, Z);
      dBox(g, 0.12, 0.1, 0.35, dxx[0] + 0.64, dxx[1] - 0.2, dxx[2] + 0.28, C2.steel, M);
    }

    // ---- paint circulation, solvent and fire-protection lines ----
    dLine(g, [bx0 + 0.22, 5.52, -29.7], [bx1 - 0.35, 5.52, -29.7], 0.045, C2.pipeBlue, M, 8);
    dLine(g, [bx0 + 0.22, 5.18, -29.7], [bx1 - 0.35, 5.18, -29.7], 0.035, C2.pipeGreen, M, 8);
    dLine(g, [bx0 + 0.22, 5.86, -29.7], [bx1 - 0.35, 5.86, -29.7], 0.025, C2.red, M, 8);
    for (const xx of [-8.2, -5.7, -3.2, -0.7, 1.8, 4.3]) {
      dCyl(g, 0.065, 0.065, 0.13, 8, xx, 5.4, -29.7, C2.machineDark, M);
      dCyl(g, 0.04, 0.04, 0.2, 8, xx, 5.65, -29.7, C2.steel, M);
      dBox(g, 0.18, 0.08, 0.18, xx, 5.35, -29.7, C2.steelDark, M);
      dHose(g, [[xx, 5.7, -29.7], [xx, 5.95, -28.6], [xx + 0.25, 6.1, -27.2]], 0.022, C2.red, Z, 8, 5);
    }
    for (const xx of [-8.4, -3.1, 2.1]) {
      dLine(g, [xx, 5.25, -9.0], [xx, 5.25, -12.4], 0.035, C2.pipeBlue, M, 7);
      dCyl(g, 0.075, 0.075, 0.16, 8, xx, 5.16, -10.6, C2.steel, M);
      dHose(g, [[xx, 5.25, -10.6], [xx + 0.16, 5.42, -10.5], [xx + 0.2, 5.52, -10.35]], 0.025, C2.pipeGreen, Z, 8, 5);
    }
    // fire sprinkler drops along the booth ceiling
    for (const zz of [-27.9, -13.2]) {
      dLine(g, [bx0 + 1.0, 7.55, zz], [bx1 - 0.6, 7.55, zz], 0.022, C2.red, M, 6);
      for (let xx = bx0 + 1.3; xx < bx1 - 0.7; xx += 2.4) {
        dCyl(g, 0.025, 0.025, 0.18, 6, xx, 7.42, zz, C2.red, Z);
        dCyl(g, 0.055, 0.04, 0.04, 8, xx, 7.31, zz, C2.steelDark, M);
      }
    }
    // wall-side solvent cabinets and emergency switch
    for (const zz of [-12.4, -25.1]) {
      dBox(g, 0.12, 1.25, 0.9, bx0 + 0.16, 1.22, zz, C2.machineWhite, Z);
      dBox(g, 0.1, 0.08, 0.78, bx0 + 0.25, 1.83, zz, C2.yellow, Z);
      dBox(g, 0.04, 0.26, 0.36, bx0 + 0.27, 1.38, zz, C2.screen, Z);
      dCyl(g, 0.05, 0.05, 0.05, 8, bx0 + 0.29, 1.1, zz - 0.26, C2.red, Z, { receive: false });
    }
    // drainage gutter and two downpipes at the booth's outer corners
    dBox(g, 15.1, 0.18, 0.18, -1.5, 8.24, bz1 + 0.72, C2.steelDark, M);
    for (const xx of [-8.85, 5.85]) {
      dBox(g, 0.12, 8.1, 0.12, xx, 4.08, bz1 + 0.86, C2.steelDark, M);
      for (const yy of [1.2, 3.4, 5.7, 7.8]) dBox(g, 0.23, 0.09, 0.17, xx, yy, bz1 + 0.86, C2.steel, M);
    }
  }

  /* MODEL 2.0 · Z04 oven close detail. The old opaque glow plane at
     the west mouth has been moved to the back of the tunnel, so this
     group contains a real interior liner, heater banks, recirculation
     ducts, conveyor, fire protection and process probes. */
  function ovenClose(g) {
    const o = OVEN, x0 = o.x0, x1 = o.x1, z0 = o.z0, z1 = o.z1;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;

    // ---- interior insulation liner: side walls, ceiling, seams ----
    for (const zz of [z0 + 0.14, z1 - 0.14]) {
      for (let k = 0; k < 4; k++) {
        dBox(g, 1.6, 5.48, 0.055, x0 + 0.96 + k * 1.67, 3.06, zz,
          k % 2 ? C2.insulation : C2.machine, "matte");
      }
      for (const xx of [x0 + 0.17, x0 + 1.78, x0 + 3.45, x0 + 5.12, x0 + 6.78]) {
        dBox(g, 0.05, 5.55, 0.045, xx, 3.06, zz + (zz < -20 ? -0.04 : 0.04), C2.steelDark, "metal", { receive: false });
      }
      for (const yy of [1.25, 2.85, 4.45]) {
        dBox(g, 6.6, 0.06, 0.055, cx, yy, zz + (zz < -20 ? -0.04 : 0.04), C2.steelDark, "metal", { receive: false });
      }
    }
    for (let k = 0; k < 6; k++) {
      dBox(g, 6.55, 0.06, 2.94, cx, 5.86, z0 + 1.58 + k * 3.12, C2.insulation, "matte");
    }
    for (let k = 0; k < 7; k++) {
      dBox(g, 6.65, 0.08, 0.075, cx, 5.82, z0 + 0.35 + k * 2.95, C2.steelDark, "metal", { receive: false });
    }
    // roof-level longitudinal beams above the liner
    for (const zz of [z0 + 2.0, z0 + 6.5, z0 + 11.2, z0 + 15.9]) {
      dBox(g, 6.7, 0.14, 0.2, cx, 5.84, zz, C2.steelDark, "metal");
    }

    // ---- radiant heater banks along the ceiling ----
    for (const zz of [-19.3, -17.3, -15.3, -13.3]) {
      dBox(g, 6.2, 0.24, 0.62, cx, 5.67, zz, C2.steelDark, "metal");
      dBox(g, 6.1, 0.06, 0.18, cx, 5.54, zz - 0.2, 0, "oven", { receive: false });
      dBox(g, 6.1, 0.06, 0.18, cx, 5.54, zz + 0.2, 0, "oven", { receive: false });
      for (const xx of [x0 + 0.7, x0 + 3.35, x1 - 0.7]) {
        dBox(g, 0.12, 0.28, 0.7, xx, 5.83, zz, C2.steel, "metal", { receive: false });
      }
    }
    // recirculation ductwork below both side liners, with slot grilles
    for (const zz of [z0 + 0.75, z1 - 0.75]) {
      dBox(g, 5.9, 0.46, 0.42, cx, 4.72, zz, C2.steelDark, "metal");
      dBox(g, 5.9, 0.04, 0.1, cx, 4.7, zz + (zz < -20 ? 0.19 : -0.19), C2.steel, "metal", { receive: false });
      for (let k = 0; k < 8; k++) {
        dBox(g, 0.34, 0.05, 0.045, x0 + 1.0 + k * 0.72, 4.68, zz + (zz < -20 ? 0.215 : -0.215), C2.black, "matte", { receive: false });
      }
      for (const xx of [x0 + 1.2, cx, x1 - 1.2]) {
        dLine(g, [xx, 5.55, zz], [xx, 4.96, zz], 0.035, C2.steelDark, "metal", 5);
      }
      // inner circulation blower, static guard
      dTorus(g, 0.34, 0.025, 6, 16, x0 + 0.62, 4.88, zz, C2.steel, "metal", { ry: PI2 });
      dCyl(g, 0.24, 0.24, 0.16, 14, x0 + 0.52, 4.88, zz, C2.machineDark, "metal", { rz: PI2 });
    }

    // ---- interior roller conveyor and chains ----
    for (const sz of [-0.6, 0.6]) {
      dBox(g, 6.55, 0.13, 0.1, cx, 0.97, -16 + sz, C2.steelDark, "metal");
      dBox(g, 0.1, 0.72, 0.13, x0 + 0.35, 0.46, -16 + sz, C2.steel, "metal");
      dBox(g, 0.1, 0.72, 0.13, x1 - 0.35, 0.46, -16 + sz, C2.steel, "metal");
    }
    for (let k = 0; k < 9; k++) {
      const xx = x0 + 0.65 + k * 0.7;
      dCyl(g, 0.075, 0.075, 1.12, 8, xx, 1.04, -16, C2.steel, "metal", { rx: PI2 });
      dCyl(g, 0.035, 0.035, 1.14, 6, xx, 1.04, -16, C2.steelDark, "metal", { rx: PI2 });
    }
    dBox(g, 6.3, 0.035, 0.09, cx, 1.12, -16, C2.black, "matte", { receive: false });
    dBox(g, 0.38, 0.5, 0.7, x1 - 0.42, 0.67, -16, C2.machineDark, "metal");
    dCyl(g, 0.15, 0.15, 0.42, 10, x1 - 0.16, 0.93, -16, C2.steel, "metal", { rx: PI2 });
    dBox(g, 6.0, 0.04, 0.26, cx, 0.84, -16, C2.steelDark, "metal", { receive: false });
    // dry-off / exhaust plenum intake at the east end
    dBox(g, 0.25, 2.2, 2.4, x1 - 0.18, 4.2, -20.4, C2.steelDark, "metal");
    for (let k = 0; k < 5; k++) dBox(g, 0.06, 0.16, 2.1, x1 - 0.3, 3.4 + k * 0.35, -20.4, C2.black, "matte", { receive: false });
    // floor trench grating at both sides of the conveyor
    dGrate(g, 0.34, 13.6, x0 + 0.55, cz, 0.035, C2.steelDark, C2.steel);
    dBox(g, 0.032, 0.07, 13.6, x0 + 0.76, 0.04, cz, C2.steel, "metal", { receive: false });

    // ---- process monitoring probes and fire-protection loop ----
    dLine(g, [x0 + 0.6, 5.18, cz], [x1 - 0.5, 5.18, cz], 0.024, C2.red, "metal", 7);
    for (const xx of [x0 + 1.0, x0 + 3.2, x0 + 5.4]) {
      dCyl(g, 0.04, 0.04, 0.18, 8, xx, 5.04, cz, C2.red, "matte");
      dCyl(g, 0.07, 0.035, 0.05, 10, xx, 4.94, cz, C2.steelDark, "metal");
      dCyl(g, 0.03, 0.03, 0.22, 8, xx, 5.32, cz, C2.steelDark, "metal");
      dBox(g, 0.26, 0.22, 0.16, xx, 5.45, cz, C2.machineWhite, "matte");
      dHose(g, [[xx, 5.42, cz], [xx + 0.14, 5.55, cz + 0.32], [xx + 0.05, 5.7, cz + 0.62]], 0.018, C2.black, "matte", 8, 5);
    }
    for (const zz of [z0 + 4.0, z1 - 4.2]) {
      dLine(g, [x0 + 0.6, 3.9, zz], [x1 - 0.55, 3.9, zz], 0.04, C2.red, "metal", 6);
      for (const xx of [x0 + 1.3, x0 + 3.6, x0 + 5.8]) dCyl(g, 0.05, 0.05, 0.11, 8, xx, 3.82, zz, C2.steel, "metal");
    }

    // ---- mouth and exit frames / lift-door tracks ----
    dBox(g, 0.24, 0.36, 8.5, x0 - 0.02, 5.05, -16, C2.steelDark, "metal");
    dBox(g, 0.2, 5.05, 0.36, x0 - 0.02, 2.52, -20.1, C2.steelDark, "metal");
    dBox(g, 0.2, 5.05, 0.36, x0 - 0.02, 2.52, -11.9, C2.steelDark, "metal");
    dBox(g, 0.24, 0.16, 8.5, x0 - 0.02, 0.14, -16, C2.steelDark, "metal");
    dBox(g, 0.16, 5.3, 0.2, x0 - 0.2, 2.62, -20.31, C2.steel, "metal");
    dBox(g, 0.16, 5.3, 0.2, x0 - 0.2, 2.62, -11.69, C2.steel, "metal");
    dBox(g, 0.28, 0.3, 0.55, x0 - 0.18, 5.36, -18.8, C2.machineDark, "metal");
    dBox(g, 0.28, 0.3, 0.55, x0 - 0.18, 5.36, -13.2, C2.machineDark, "metal");
    dBox(g, 0.08, 2.06, 0.16, x1 + 0.05, 4.3, -17.46, C2.steel, "metal");
    dBox(g, 0.08, 2.06, 0.16, x1 + 0.05, 4.3, -20.54, C2.steel, "metal");
    dBox(g, 0.08, 0.16, 3.18, x1 + 0.05, 5.34, -19.0, C2.steel, "metal");
    dBox(g, 0.08, 0.16, 3.18, x1 + 0.05, 3.26, -19.0, C2.steel, "metal");
    // outer wall base / insulation cladding bands
    dBox(g, 0.16, 0.32, 19.2, x1 + 0.1, 0.16, cz, C2.steelDark, "metal");
    dBox(g, 7.2, 0.32, 0.16, cx, 0.16, z1 + 0.08, C2.steelDark, "metal");
    dBox(g, 7.2, 0.32, 0.16, cx, 0.16, z0 - 0.08, C2.steelDark, "metal");
    for (const zz of [-26.5, -22.0, -14.5, -11.0]) dBox(g, 0.12, 6.0, 0.1, x1 + 0.13, 3.0, zz, C2.steel, "metal", { receive: false });

    // ---- service door: leaf, view port, hinges, latch, interlock ----
    dBox(g, 1.14, 2.14, 0.06, 8.2, 1.07, z1 + 0.13, C2.machineWhite, "matte");
    dBox(g, 0.34, 0.44, 0.028, 8.2, 1.58, z1 + 0.17, C2.glassTint, "glass", { receive: false });
    for (const xx of [8.02, 8.38]) dBox(g, 0.045, 0.5, 0.04, xx, 1.58, z1 + 0.15, C2.steelDark, "metal", { receive: false });
    for (const yy of [1.3, 1.86]) dBox(g, 0.42, 0.045, 0.04, 8.2, yy, z1 + 0.15, C2.steelDark, "metal", { receive: false });
    for (const yy of [0.45, 1.75]) dBox(g, 0.07, 0.2, 0.045, 7.65, yy, z1 + 0.18, C2.steel, "metal", { receive: false });
    dBox(g, 0.06, 0.28, 0.07, 8.76, 1.1, z1 + 0.2, C2.steel, "metal");
    dBox(g, 0.25, 0.06, 0.07, 8.63, 1.12, z1 + 0.2, C2.steel, "metal");
    dBox(g, 0.2, 0.32, 0.14, 7.43, 1.36, z1 + 0.16, C2.machineDark, "metal");
    dCyl(g, 0.045, 0.045, 0.06, 8, 7.43, 1.4, z1 + 0.25, C2.red, "matte", { receive: false });
    dBox(g, 0.55, 0.18, 0.05, 8.35, 2.54, z1 + 0.14, C2.yellow, "matte", { receive: false });

    // ---- roof access platform around the exhaust stack ----
    dGrate(g, 2.35, 1.72, 11.1, 6.22, -27.0, C2.steelDark, C2.steel);
    dBox(g, 2.42, 0.12, 0.12, 11.1, 6.18, -27.84, C2.steelDark, "metal");
    dBox(g, 2.42, 0.12, 0.12, 11.1, 6.18, -26.16, C2.steelDark, "metal");
    dRailing(g, 9.92, -27.82, 12.28, -27.82, 6.24, C2.yellow);
    dRailing(g, 9.92, -27.82, 9.92, -26.18, 6.24, C2.yellow);
    dRailing(g, 12.28, -27.82, 12.28, -26.18, 6.24, C2.yellow);
    for (const xx of [10.05, 12.15]) {
      dBox(g, 0.12, 0.1, 0.12, xx, 6.1, -27.75, C2.steelDark, "metal");
      dBox(g, 0.12, 0.1, 0.12, xx, 6.1, -26.25, C2.steelDark, "metal");
    }
    // exhaust duct flanges, expansion joint, damper and support shoes
    for (const zz of [-25.75, -24.3, -22.5, -21.0]) {
      dBox(g, 1.15, 0.9, 0.12, 10.6, 6.02, zz, zz === -24.3 ? C2.machineDark : C2.steel, "metal");
    }
    dBox(g, 0.92, 0.78, 0.55, 10.6, 6.02, -24.9, C2.steelDark, "metal");
    dBox(g, 0.32, 0.3, 0.3, 11.22, 6.04, -23.9, C2.machineWhite, "matte");
    dBox(g, 0.2, 0.15, 0.035, 11.4, 6.08, -23.9, C2.screen, "matte");
    dCyl(g, 0.055, 0.055, 0.15, 8, 11.2, 5.83, -23.9, C2.steel, "metal");
    for (const xx of [10.2, 11.0]) dBox(g, 0.16, 0.25, 0.35, xx, 5.83, -23.4, C2.steelDark, "metal");
    // stack access hatch, band, probe port and handrail
    dBox(g, 0.55, 0.7, 0.07, 11.6, 7.6, -25.99, C2.machineWhite, "matte");
    for (const yy of [7.38, 7.9]) dBox(g, 0.68, 0.06, 0.08, 11.6, yy, -25.96, C2.steel, "metal");
    dCyl(g, 0.08, 0.08, 0.09, 10, 11.6, 8.6, -25.74, C2.steel, "metal", { rx: PI2 });
    dBox(g, 0.22, 0.3, 0.18, 11.6, 8.6, -25.63, C2.machineDark, "metal");
    dLine(g, [12.15, 6.3, -25.96], [12.15, 8.9, -25.96], 0.04, C2.yellow, "metal", 6);
    dLine(g, [11.0, 6.3, -25.96], [11.0, 6.72, -25.96], 0.04, C2.yellow, "metal", 6);
    dBox(g, 0.28, 0.28, 0.2, 11.15, 6.38, -26.02, C2.machineDark, "metal");
    // gas train, combustion air and water lines on the south face
    dLine(g, [7.3, 2.32, z1 + 0.18], [12.3, 2.32, z1 + 0.18], 0.062, C2.yellow, "metal", 8);
    dLine(g, [7.4, 2.62, z1 + 0.2], [12.4, 2.62, z1 + 0.2], 0.045, C2.pipeBlue, "metal", 8);
    dLine(g, [7.4, 2.88, z1 + 0.22], [8.7, 2.88, z1 + 0.22], 0.036, C2.red, "metal", 8);
    for (const xx of [7.55, 9.35, 11.4]) {
      dBox(g, 0.3, 0.3, 0.26, xx, 2.3, z1 + 0.17, C2.steelDark, "metal");
      dCyl(g, 0.11, 0.11, 0.11, 10, xx, 2.55, z1 + 0.17, C2.machineWhite, "matte");
      dBox(g, 0.14, 0.07, 0.07, xx, 2.2, z1 + 0.32, C2.red, "matte");
      dBox(g, 0.11, 0.26, 0.12, xx + 0.22, 2.22, z1 + 0.25, C2.steel, "metal");
    }
    dBox(g, 0.8, 1.0, 0.32, 11.4, 1.45, z1 + 0.18, C2.machineDark, "metal");
    dBox(g, 0.55, 0.33, 0.035, 11.4, 1.64, z1 + 0.36, C2.screen, "matte");
    dBox(g, 0.4, 0.07, 0.035, 11.4, 1.32, z1 + 0.37, C2.steel, "metal");
    dCyl(g, 0.065, 0.065, 0.05, 10, 11.82, 1.17, z1 + 0.37, C2.red, "matte");
    dBox(g, 0.42, 0.7, 0.35, 11.8, 2.85, z1 + 0.2, C2.machineWhite, "matte");
    dBox(g, 0.28, 0.18, 0.035, 11.8, 2.98, z1 + 0.39, C2.screen, "matte");
    dCyl(g, 0.045, 0.045, 0.06, 8, 11.66, 2.75, z1 + 0.4, C2.green, "matte", { receive: false });
    dCyl(g, 0.045, 0.045, 0.06, 8, 11.94, 2.75, z1 + 0.4, C2.red, "matte", { receive: false });
    // vertical gas riser and stub into the roof burner duct
    dLine(g, [10.2, 2.32, z1 + 0.18], [10.2, 5.76, z1 + 0.18], 0.052, C2.yellow, "metal", 8);
    dCyl(g, 0.09, 0.09, 0.11, 10, 10.2, 4.8, z1 + 0.18, C2.steel, "metal");
    dLine(g, [10.2, 5.76, z1 + 0.18], [10.2, 5.76, -10.5], 0.052, C2.yellow, "metal", 8);
    dHose(g, [[10.2, 2.32, z1 + 0.2], [10.66, 2.12, z1 + 0.42], [10.9, 2.05, z1 + 0.65]], 0.035, C2.black, "matte", 8, 5);
    // AHU 2 service collars/support brackets where it sits on the oven roof
    for (const yy of [5.42, 5.84]) ductCollar(g, 9.4, yy, -13.6, 1.14, 1.14, C2.steel, 0.075);
    dBox(g, 0.28, 0.26, 0.22, 10.0, 5.75, -13.15, C2.machineDark, "metal");
    dBox(g, 0.2, 0.11, 0.03, 10.17, 5.78, -13.15, C2.screen, "matte");
  }

  /* ============================================================
     MODEL 2.0 · registration + final assembly of close groups
     ------------------------------------------------------------
     Built strictly after mergeStatic(ST). Every hero addition lives
     in a KIT2.closeGroup so overview remains the v1 silhouette and
     the original merged static geometry/draw budget is preserved.
     ============================================================ */
  function buildProcessCloseDetails() {
    if (!window.KIT2) return [];
    const K = window.KIT2;
    ensureDetailMats();
    const models = [];
    const tags2 = ["process", "v3", "close"];

    // ---- Z02: two giga casting cells, compact stamping line, casting transfer/trim ----
    for (let i = 0; i < 2; i++) {
      const id = "GP-0" + (i + 1);
      const cx = GP_X[i];
      const g = K.closeGroup(ROOT, "process-Z02-close-" + id, {
        maxDist: 82, tags: tags2.concat(["Z02", "giga", "casting"]),
      });
      gpClose(g, cx, i);
      mergeStatic(g);
      models.push({
        id: id, zone: "Z02",
        title: i === 0 ? "后地板一体化压铸机 · REAR GIGA CASTING" : "前端结构一体化压铸机 · FRONT GIGA CASTING",
        kind: "casting", stationIds: [id], group: g,
        parts: {
          frame: "four tie-bar clamping frame, front/rear platens, moving platen and die halves, rear clamp cylinder, top crown",
          injection: "shot sleeve, injection cylinder, accumulators, holding furnace, launder, exhaust stack and damper",
          casting: i === 0 ? "rear underbody casting fixture, alloy ingot staging and die cooling lines" : "front structure casting fixture, alloy ingot staging and die cooling lines",
          extraction: "giga extraction robot with vacuum gripper, base anchors and robot services",
          services: "top hydraulic/lube skid, cooling-water package, gauges, stack flanges and service deck with railings",
          safety: "mesh cell guarding, full-width front light curtain, scanners, interlocks and cell E-stop pedestal",
        },
        tags: tags2.concat(["Z02", "giga", "casting", "model3"]),
        anchors: {
          focus: {
            tx: cx, ty: 5.0, tz: -24.9,
            azim: i === 0 ? 0.38 : 0.36, elev: 0.23, dist: 25, fov: 39,
          },
        },
      });
    }

    // ---- Z02: compact stamping line ST-01 ----
    {
      const g = K.closeGroup(ROOT, "process-Z02-close-ST-01", {
        maxDist: 68, tags: tags2.concat(["Z02", "stamping"]),
      });
      stClose(g);
      mergeStatic(g);
      models.push({
        id: "ST-01", zone: "Z02", title: "紧凑冲压线 · COMPACT STAMPING",
        kind: "stamping", stationIds: ["ST-01"], group: g,
        parts: {
          coilFeed: "heavy coil on the uncoiler, mandrel, peeler/hold-down arm, wrap scrap bin and servo straightener",
          presses: "three compact twin-column servo presses with rounded ivory crowns, graphite beds and orange servo drives",
          tooling: "bolster clamps, guide posts, die cushions, T-slot details and lower dies for closures/body panels",
          transfer: "roller feed tables between presses, strip/blank guides, sensors and running stamping panels",
          runout: "runout roller conveyor, side guides, part sensor, stacker frame and stacked panels",
          controls: "operator pulpit, lube/hydraulic service cabinet, gauges and line status lights",
          safety: "mesh west/rear guarding, low east operator fence, interlocked guards and line E-stop/reset post",
          signage: "compact stamping line gantry sign, beacon mast and STAMPING floor art",
        },
        tags: tags2.concat(["Z02", "stamping", "model3"]),
        anchors: {
          focus: { tx: ST_X, ty: 3.3, tz: -20.4, azim: 0.36, elev: 0.25, dist: 22.5, fov: 40 },
        },
      });
    }

    // ---- Z02: XF-01 casting transfer gantry + trim cells ----
    {
      const g = K.closeGroup(ROOT, "process-Z02-close-XF-01", {
        maxDist: 72, tags: tags2.concat(["Z02", "transfer", "trim"]),
      });
      xfClose(g);
      mergeStatic(g);
      models.push({
        id: "XF-01", zone: "Z02", title: "铸件搬运/去毛刺 · CASTING TRANSFER & TRIM",
        kind: "transfer", stationIds: ["XF-01"], group: g,
        parts: {
          gantry: "21.6 m transfer gantry with white tapered end posts, dark/ivory girder, linear rail and end drive packages",
          shuttles: "two moving casting shuttles with vacuum tooling, telescoping ram, hanging castings and dress hoses",
          trimCells: "two trim/deburr cells with fixture tables, casting locators, clamps, inspection lights and deburr tooling",
          robots: "two rounded trim robots with compact wrists and deburring spindles",
          cooling: "two-tier casting cooling rack with front/rear castings, spray header, drip tray and coolant hoses",
          extraction: "fume hoods, flex ducts, central dust collector and stack/flash bins",
          controls: "HMI pedestal, trim E-stop, light-curtain sensors and gantry post service boxes",
          safety: "trim-area light curtain, hazard band, interlocks and guarded robot cells",
          signage: "wide GIGA CASTING sign frame, XF-01 placard and beacon mast",
        },
        tags: tags2.concat(["Z02", "transfer", "trim", "model3"]),
        anchors: {
          focus: { tx: -35.5, ty: 5.5, tz: -14.4, azim: 0.28, elev: 0.27, dist: 22.5, fov: 38 },
        },
      });
    }

    // ---- Z03: four station groups covering all eight weld cells ----
    for (let k = 0; k < 4; k++) {
      const id = "WB-0" + (k + 1);
      const g = K.closeGroup(ROOT, "process-Z03-close-" + id, {
        maxDist: 58, tags: tags2.concat(["Z03", "weld", "giga", "model3"]),
      });
      const pair = k % 2;
      const row = k < 2 ? 0 : 1;
      for (let p = 0; p < 2; p++) {
        const ci = row * 4 + pair * 2 + p;
        weldCellClose(g, ci, WELD_X[pair * 2 + p], WELD_ROWS[row]);
      }
      mergeStatic(g);
      const tx = (WELD_X[pair * 2] + WELD_X[pair * 2 + 1]) / 2;
      const tz = WELD_ROWS[row];
      const fromNorth = row === 0;
      models.push({
        id: id, zone: "Z03", title: "Model 3 压铸车身焊装单元 0" + (k + 1) + " · close model",
        kind: "robot", stationIds: [id], group: g,
        parts: {
          cells: "two complete Model 3 BIW weld cells in this station group",
          robots: "two 2.0-generation rounded six-axis robots with servo/gearbox joints, compact wrists, dress-pack hoses and C-frame servo spot guns",
          castings: "instanced rear underbody + front structure gigacastings carried on every BIW shell, with casting locator pads in each cell",
          fixtures: "gigacasting locator pads, stamped-panel clamps, fixture risers, locator pins, pneumatic clamps, air manifold and signal cabling",
          controls: "robot controller door hardware, cable glands, drop-fed cable tray and junction boxes",
          extraction: "fume hood slot grille, duct flanges, flexible joint, monitor box and spark sensor",
          tooling: "spare spot-gun rack, tips, wire spool stand, tip-dresser consumables",
          safety: "fence interlocks, electrical service box, E-stop, entry mat and light-curtain hardware",
        },
        tags: tags2.concat(["Z03", "weld", "giga", "model3"]),
        anchors: {
          focus: {
            tx: tx, ty: 2.3, tz: tz,
            azim: fromNorth ? Math.PI - 0.28 : 0.55,
            elev: fromNorth ? 0.28 : 0.44, dist: fromNorth ? 19 : 20.5, fov: 38,
          },
        },
      });
    }

    // ---- Z04: paint booth + two roof AHUs ----
    {
      const g = K.closeGroup(ROOT, "process-Z04-close-PT-01", {
        maxDist: 50, tags: tags2.concat(["Z04", "paint", "model3"]),
      });
      paintBoothClose(g);
      ahuClose(g, 0.2, 8.0, -21.0, 3.6, 1.7, 2.3, 0, 0);
      ahuClose(g, -4.8, 8.0, -11.8, 2.4, 1.4, 1.8, 1, 1);
      mergeStatic(g);
      models.push({
        id: "PT-01", zone: "Z04", title: "Model 3 涂装室 · close model",
        kind: "booth", stationIds: ["PT-01"], group: g,
        parts: {
          envelope: "booth envelope, glass-wall hardware, roof gutter/downpipes",
          airHandling: "ceiling filter banks, supply plenums, two rooftop AHUs, extract-plenum filters/dampers",
          lighting: "existing light grid plus inspection light rails above all four robots",
          conveyor: "serpentine conveyor with drive/tension station, sensors, guards and drip channel",
          robots: "four 2.0-generation rounded/tapered pedestal paint robots with servo joints, compact wrists, bell-cup atomizers and routed paint/air hoses",
          paint: "Model 3 palette process: pearl white, deep blue, cold silver, dark red and graphite black with sealer/clearcoat lines",
          airlocks: "south personnel airlock vestibule and west strip-curtain material airlock",
          services: "paint/solvent lines, fire-sprinkler loop, solvent cabinets and floor drainage",
        },
        tags: tags2.concat(["Z04", "paint", "model3"]),
        anchors: {
          focus: { tx: -1.5, ty: 3.0, tz: -19.0, azim: 0.25, elev: 0.12, dist: 21.5, fov: 38 },
          airlock: { tx: -7.6, ty: 1.25, tz: -7.1, azim: 0.1, elev: 0.18, dist: 16, fov: 38 },
        },
      });
    }

    // ---- Z04: oven + roof AHU 2 ----
    {
      const g = K.closeGroup(ROOT, "process-Z04-close-OV-01", {
        maxDist: 50, tags: tags2.concat(["Z04", "oven", "model3"]),
      });
      ovenClose(g);
      ahuClose(g, 9.4, 6.0, -13.6, 2.8, 1.6, 1.9, 2, 2);
      mergeStatic(g);
      models.push({
        id: "OV-01", zone: "Z04", title: "Model 3 烘干炉 · close model",
        kind: "oven", stationIds: ["OV-01"], group: g,
        parts: {
          shell: "tunnel shell, mouth/exit frames, lift-door guides, base bands",
          interior: "insulation liner, radiant heater banks, recirculation ducts/blowers and roller conveyor",
          process: "Model 3 paint bake cycle, fire loop, probes, instrument stations and duct dampers",
          services: "gas train, combustion-air lines, control cabinets, exhaust duct and stack",
          ahu: "roof AHU 2 with fan guards, filter bank, control box and duct collars",
        },
        tags: tags2.concat(["Z04", "oven", "model3"]),
        anchors: {
          focus: { tx: 9.5, ty: 3.1, tz: -19.5, azim: 0.18, elev: 0.27, dist: 21.5, fov: 36 },
          inspection: { tx: 8.0, ty: 2.2, tz: -16.0, azim: -1.41, elev: 0.1, dist: 16, fov: 40 },
        },
      });
    }

    return models;
  }

  function publishProcessModels(models) {
    if (!window.KIT2 || !window.KIT2.registerModel) return;
    for (let i = 0; i < models.length; i++) window.KIT2.registerModel(models[i]);
  }

  function buildQaFloor() {
    if (Q.floor !== "1") return;
    const m = new T.Mesh(new T.PlaneGeometry(220, 130), MAT.floor);
    m.rotation.x = -PI2;
    m.position.set(-8, 0.0, 0);
    m.receiveShadow = true;
    ST.add(m);
  }

  function buildAll() {
    ROOT.name = "process";
    ST.name = "process-static";
    makeMaterials();
    ensureDetailMats();
    buildSignAtlas();
    buildQaFloor();
    buildZ02();
    buildZ03();
    buildZ04();
    buildOverhead();
    initBeaconVisuals();
    initSparks();
    initSpinners();
    mergeStatic(ST);
    const modelDefs = buildProcessCloseDetails();
    scene.add(ROOT);
    publishProcessModels(modelDefs);
    addTick(tickAll);
    SIM.wip("Z02", 6);
    SIM.wip("Z03", 18);
    SIM.wip("Z04", 10);
  }

  window.buildProcess = function () { buildAll(); };
})();
