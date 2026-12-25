/* ============================================================
   45 · logistics — Z01 电芯与材料立库 / CELL & MATERIAL STORE
   Builds: high-bay racking (4 double rows / 3 crane aisles /
   12 levels), 3 animated stacker cranes, rack-end transfer
   conveyor + shipping buffer, inbound docks (west) with 3 backed
   trailers, outbound docks (east) with 2 trailers + car ramp,
   east yard containers / truck lanes / gate + guard hut,
   4 AGVs on AX.agvRoute, 2 counterbalance forklifts.
   3.0: rack loads are EV cell modules, giga castings and stamped
   parts; cell stillages are staged at inbound, the AGV loop and the
   Z05 north edge.  DOCK-OUT is zoned Z07.
   Stations: ASRS-01 ASRS-02 ASRS-03 · DOCK-IN · AGV-01 · DOCK-OUT
   ============================================================ */
(function () {
  "use strict";

  /* ----------------------------------------------------------
     layout (metres, +x east / +z south / +y up)
     ---------------------------------------------------------- */
  const RACK_ROW_X = [-73.3, -66.5, -59.7, -52.9]; // double-rack row centres
  const AISLE_X = [-69.9, -63.1, -56.3];           // crane aisle centres
  const RACK_HW = 2.2;          // half width of a double row (2.2 m each side)
  const RACK_TOP = 19.8;
  const LEVELS = 12;
  const LEVEL_Y0 = 1.2;         // centre line of lowest pallet
  const LEVEL_PITCH = 1.6;
  const BAY = 1.5;
  const RACK_SEGS = [           // z segments (cross aisles at z = ±20, central gap ±8)
    { z0: 8.0, z1: 17.0 },
    { z0: 23.0, z1: 29.0 },
    { z0: -17.0, z1: -8.0 },
    { z0: -29.0, z1: -23.0 },
  ];
  const CRANE_ZMAX = 31.0;
  const CRANE_ZMIN = -30.9;
  const CONV_Z = 33.0;
  const CONV_Y = 0.85;
  const CONV_X0 = -74.0;
  const CONV_X1 = -49.4;
  const PAD_OFF = 2.0;          // P&D transfer conveyor offset from aisle centre
  const PICK_EXT = 1.55;
  const DEPOSIT_EXT = 1.3;
  const PALLET_Y = (lvl) => LEVEL_Y0 + lvl * LEVEL_PITCH;
  const CHARGE_BAY = { x: -66.0, z: -5.0 };
  const WEST = { wallIn: -77.75, wallOut: -78.25, doorH: 4.2, doorW: 4.5 };
  const EAST = { wallIn: 77.75, wallOut: 78.25, doorH: 4.2, doorW: 4.5 };
  /* 2.0 material staging: Z01 AGV feed and the Z05 north-edge cell-kit
     transfer.  The Z05 gantry straddles the z=3 AGV lane with its legs
     outside the vehicle envelope; the ground stillages sit just north
     of the lane so the loop stays clear. */
  const Z01_AGV_STAGE = { x0: -54.4, x1: -50.9, z0: 3.95, z1: 6.85 };
  const Z05_KIT_STAGE = { x0: 2.0, x1: 8.0, z0: 1.95, z1: 4.0, deckY: 2.67 };

  /* local palette used by the vertex-coloured (instanced) machines */
  const C = {
    steel: 0x9aa1a5, steelDark: 0x3a4045, dark: 0x2c3136, galv: 0x9aa1a5,
    yellow: 0xe2a92b, orange: 0xd95c1e, white: 0xd9d4c8, cream: 0xd2cbbd,
    rubber: 0x17181a, wood: 0x9a7a4e, woodDark: 0x7d5f3a, card: 0xb08f63,
    card2: 0xa27f52, machine: 0x8f959a, glass: 0x2c3a41, glassClear: 0x93a8b2,
    red: 0xd8402c, green: 0x86c9a2, amber: 0xf0a13c, ledWhite: 0xfff2d8,
    concrete: 0x8a867e,
  };

  /* deterministic local random stream (independent of the shared rng) */
  const lrng = mulberry32(20261104 + 45);
  function lrand(a, b) { return a + (b - a) * lrng(); }
  function lpick(arr) { return arr[(lrng() * arr.length) | 0]; }

  /* ----------------------------------------------------------
     scratch objects — never allocate inside the tick
     ---------------------------------------------------------- */
  const _m4 = new T.Matrix4();
  const _p = new T.Vector3();
  const _q = new T.Quaternion();
  const _e = new T.Euler();
  const _s = new T.Vector3();
  const _col = new T.Color();

  /* ----------------------------------------------------------
     vertex-coloured geometry helpers (for instanced machines)
     ---------------------------------------------------------- */
  function paintGeo(g, hex) {
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    _col.setHex(hex);
    const r = _col.r, gg = _col.g, b = _col.b;
    for (let i = 0; i < n; i++) {
      col[i * 3] = r;
      col[i * 3 + 1] = gg;
      col[i * 3 + 2] = b;
    }
    g.setAttribute("color", new T.BufferAttribute(col, 3));
    return g;
  }
  function pushBox(list, w, h, d, x, y, z, hex, o) {
    const g = new T.BoxGeometry(w, h, d);
    if (o) {
      if (o.rx) g.rotateX(o.rx);
      if (o.ry) g.rotateY(o.ry);
      if (o.rz) g.rotateZ(o.rz);
    }
    g.translate(x, y, z);
    paintGeo(g, hex);
    list.push(g);
    return g;
  }
  function pushCyl(list, rT, rB, h, seg, x, y, z, hex, o) {
    const g = new T.CylinderGeometry(rT, rB, h, seg || 10, 1, false);
    if (o) {
      if (o.rx) g.rotateX(o.rx);
      if (o.ry) g.rotateY(o.ry);
      if (o.rz) g.rotateZ(o.rz);
    }
    g.translate(x, y, z);
    paintGeo(g, hex);
    list.push(g);
    return g;
  }
  function mergeColored(list) { return mergeGeoms(list); }

  /* static vertex-coloured utility batch — one merged draw call for
     markings / ramps / cabinets / small painted parts (fewer materials) */
  const SV = [];
  function svBox(w, h, d, x, y, z, hex, o) { pushBox(SV, w, h, d, x, y, z, hex, o); }
  function svCyl(rT, rB, h, seg, x, y, z, hex, o) { pushCyl(SV, rT, rB, h, seg, x, y, z, hex, o); }
  function svFlat(w, d, x, z, hex, y) { pushBox(SV, w, 0.014, d, x, y === undefined ? 0.03 : y, z, hex); }
  function flushStaticVC(sg) {
    if (!SV.length) return null;
    const mat = vcDetailMat();
    const m = new T.Mesh(mergeGeoms(SV), mat);
    m.receiveShadow = true;
    m.castShadow = false;
    sg.add(m);
    SV.length = 0;
    S.vcStaticMat = mat;
    return m;
  }

  function vcMetal() {
    return new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.44, metalness: 0.62, envMapIntensity: 0.85,
    });
  }
  function vcMatte() {
    return new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.66, metalness: 0.16, envMapIntensity: 0.72,
    });
  }

  /* ----------------------------------------------------------
     2.0 shared close-detail material + merge helpers
     ---------------------------------------------------------- */
  function vcDetailMat() {
    if (!S.vcDetailMat) {
      S.vcDetailMat = new T.MeshStandardMaterial({
        vertexColors: true, roughness: 0.6, metalness: 0.24, envMapIntensity: 0.7,
      });
    }
    return S.vcDetailMat;
  }

  /* Square-section beam between two arbitrary points (rack bracing,
     conveyor guards, suspension arms). */
  function pushBeam(list, ax, ay, az, bx, by, bz, width, depth, hex) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz) || 0.001;
    const g = new T.BoxGeometry(width, len, depth);
    const dir = new T.Vector3(dx, dy, dz).normalize();
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir));
    g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    paintGeo(g, hex);
    list.push(g);
    return g;
  }

  /* Round rod between two points (hydraulic lines, cables, limit rods). */
  function pushRod(list, ax, ay, az, bx, by, bz, r, seg, hex) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz) || 0.001;
    const g = new T.CylinderGeometry(r, r, len, seg || 6, 1, false);
    const dir = new T.Vector3(dx, dy, dz).normalize();
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir));
    g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    paintGeo(g, hex);
    list.push(g);
    return g;
  }

  /* ----------------------------------------------------------
     2.0 form helpers — extruded side profiles and glazing
     Profiles are defined in local x/y, extruded across z and
     centred.  The resulting solids keep the existing palette and
     merge into the same materials as the legacy geometry.
     ---------------------------------------------------------- */
  function profileGeo(pts, width, opts) {
    const o = opts || {};
    const bs = o.bevelSize === undefined ? 0.035 : o.bevelSize;
    const bt = o.bevelThickness === undefined ? 0.035 : o.bevelThickness;
    const bevel = o.bevel !== false;
    const depth = Math.max(0.01, width - (bevel ? 2 * bt : 0));
    const shp = new T.Shape();
    shp.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) shp.lineTo(pts[i][0], pts[i][1]);
    shp.closePath();
    const g = new T.ExtrudeGeometry(shp, {
      depth: depth,
      bevelEnabled: bevel,
      bevelSegments: o.bevelSegments === undefined ? 2 : o.bevelSegments,
      bevelSize: bs,
      bevelThickness: bt,
      curveSegments: o.curveSegments === undefined ? 1 : o.curveSegments,
    });
    g.translate(0, 0, -depth / 2);
    return g;
  }

  function addProfileMesh(parent, pts, width, mat, opts) {
    const o = opts || {};
    const g = profileGeo(pts, width, o);
    const m = new T.Mesh(g, mat);
    m.castShadow = o.cast !== false;
    m.receiveShadow = true;
    if (o.x !== undefined || o.y !== undefined || o.z !== undefined) {
      m.position.set(o.x || 0, o.y || 0, o.z || 0);
    }
    parent.add(m);
    return m;
  }

  /* Plan-view extrusion: points are [x,z], extruded vertically from
     baseY to baseY + height.  Useful for rounded counterweights and
     vehicle chassis pallets. */
  function planGeo(ptsXZ, height, opts) {
    const o = opts || {};
    const bs = o.bevelSize === undefined ? 0.035 : o.bevelSize;
    const bt = o.bevelThickness === undefined ? 0.035 : o.bevelThickness;
    const bevel = o.bevel !== false;
    const depth = Math.max(0.01, height - (bevel ? 2 * bt : 0));
    const shp = new T.Shape();
    shp.moveTo(ptsXZ[0][0], -ptsXZ[0][1]);
    for (let i = 1; i < ptsXZ.length; i++) shp.lineTo(ptsXZ[i][0], -ptsXZ[i][1]);
    shp.closePath();
    const g = new T.ExtrudeGeometry(shp, {
      depth: depth,
      bevelEnabled: bevel,
      bevelSegments: o.bevelSegments === undefined ? 2 : o.bevelSegments,
      bevelSize: bs,
      bevelThickness: bt,
      curveSegments: 1,
    });
    g.rotateX(-PI / 2);
    g.translate(0, (o.baseY || 0) + (bevel ? bt : 0), 0);
    return g;
  }

  /* Flat glazing/panel shape in x-y, placed at z.  The mirrored copy is
     rotated 180 degrees so its front face points to the other side. */
  function addSideShape(parent, pts, z, mat, mirror, cast) {
    const shp = new T.Shape();
    for (let i = 0; i < pts.length; i++) {
      const x = mirror ? -pts[i][0] : pts[i][0];
      if (i === 0) shp.moveTo(x, pts[i][1]); else shp.lineTo(x, pts[i][1]);
    }
    shp.closePath();
    const m = new T.Mesh(new T.ShapeGeometry(shp), mat);
    m.position.z = z;
    if (mirror) m.rotation.y = Math.PI;
    m.castShadow = !!cast;
    m.receiveShadow = false;
    parent.add(m);
    return m;
  }

  /* Tapered glazing quad with an explicit outward hint; winding is
     corrected so the glass is visible from the outside. */
  function addQuadFace(parent, pts, outward, mat) {
    const v = pts.map((p) => new T.Vector3(p[0], p[1], p[2]));
    const n = new T.Vector3().subVectors(v[1], v[0]).cross(new T.Vector3().subVectors(v[2], v[0]));
    const flip = n.dot(outward) < 0;
    const idx = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    const pos = new Float32Array(v.length * 3);
    for (let i = 0; i < v.length; i++) { pos[i * 3] = v[i].x; pos[i * 3 + 1] = v[i].y; pos[i * 3 + 2] = v[i].z; }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new T.Mesh(g, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    parent.add(m);
    return m;
  }

  /* Vertex-coloured quad for a merged kit (windshields, panels). */
  function pushQuad(list, pts, hex, outward) {
    const v = pts.map((p) => new T.Vector3(p[0], p[1], p[2]));
    const n = new T.Vector3().subVectors(v[1], v[0]).cross(new T.Vector3().subVectors(v[2], v[0]));
    const flip = outward && n.dot(outward) < 0;
    const idx = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    const pos = [];
    for (const i of idx) pos.push(v[i].x, v[i].y, v[i].z);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3));
    g.computeVertexNormals();
    paintGeo(g, hex);
    list.push(g);
    return g;
  }

  function addDetailMesh(parent, geoms, opts) {
    if (!geoms || !geoms.length) return null;
    const m = new T.Mesh(mergeGeoms(geoms), vcDetailMat());
    m.castShadow = !!(opts && opts.cast);
    m.receiveShadow = !(opts && opts.receive === false);
    m.name = (opts && opts.name) || "logistics-detail";
    parent.add(m);
    return m;
  }

  function addInstancedDetail(parent, geo, mat, count, name) {
    const m = new T.InstancedMesh(geo, mat, count);
    m.name = name || "logistics-detail-instanced";
    m.castShadow = false;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(m);
    return m;
  }

  /* KIT2 is provided by 15-model2.js.  A plain group fallback keeps this
     module usable in isolated/stubbed builds without altering KIT2. */
  function detailCloseGroup(parent, name, maxDist, tags) {
    if (window.KIT2 && typeof window.KIT2.closeGroup === "function") {
      return window.KIT2.closeGroup(parent, name, {
        maxDist: maxDist,
        tags: tags || ["logistics", "model2-close"],
      });
    }
    const g = new T.Group();
    g.name = name;
    parent.add(g);
    return g;
  }
  /* neutral carton-wrap texture (load colour comes from the instance tint) */
  function makeCartonTexture() {
    return canvasTexture(128, 128, (ctx, w, h) => {
      ctx.fillStyle = "#b9b4ab";
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 32) {
        ctx.fillStyle = "rgba(58,54,48,0.16)";
        ctx.fillRect(x, 0, 2, h);
      }
      ctx.fillStyle = "rgba(58,54,48,0.2)";
      ctx.fillRect(0, h * 0.46, w, 3);
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = "rgba(" + (rng() > 0.5 ? "255,255,255" : "40,38,34") + "," + (0.02 + rng() * 0.05).toFixed(3) + ")";
        ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 6, 1 + rng() * 2);
      }
    });
  }

  /* ----------------------------------------------------------
     3.0 small-format atlas: rack levels, dock doors, yard/gate IDs,
     cell-module / casting / stamped-part payload plates.
     One texture + one shared material keep all new labels to a single
     draw call per close-detail group.
     ---------------------------------------------------------- */
  const LABEL_COLS = 6, LABEL_ROWS = 5;
  const LABEL_DEFS = [
    ["L01", "RACK LEVEL"], ["L02", "RACK LEVEL"], ["L03", "RACK LEVEL"], ["L04", "RACK LEVEL"],
    ["L05", "RACK LEVEL"], ["L06", "RACK LEVEL"], ["L07", "RACK LEVEL"], ["L08", "RACK LEVEL"],
    ["L09", "RACK LEVEL"], ["L10", "RACK LEVEL"], ["L11", "RACK LEVEL"], ["L12", "RACK LEVEL"],
    ["D1", "CELL MATERIAL IN"], ["D2", "CELL MATERIAL IN"], ["D3", "CELL MATERIAL IN"],
    ["D4", "EOL/CHG OUT 01"], ["D5", "EOL/CHG OUT 02"],
    ["Z01", "CELL STORE"], ["Z07", "DISPATCH"], ["GATE 1", "EAST YARD · Z07"],
    ["CHARGE", "CELL KIT AGV"], ["DF-01 2.0", "EV SEDAN"], ["EV CELL", "Z01 · CELL MODULE"],
    ["GIGA CAST", "AL · EV SEDAN"], ["STAMPED", "BODY PANEL"],
  ];

  function labelMat() {
    if (S.labelMat) return S.labelMat;
    const CW = 256, CH = 96;
    const tex = canvasTexture(CW * LABEL_COLS, CH * LABEL_ROWS, (ctx) => {
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      for (let i = 0; i < LABEL_DEFS.length; i++) {
        const cx = (i % LABEL_COLS) * CW;
        const cy = Math.floor(i / LABEL_COLS) * CH;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = "#171a1d";
        ctx.fillRect(0, 0, CW, CH);
        ctx.fillStyle = "#f2a73b";
        ctx.fillRect(0, 0, CW, 4);
        ctx.strokeStyle = "rgba(242,167,59,0.62)";
        ctx.lineWidth = 2;
        ctx.strokeRect(2, 2, CW - 4, CH - 4);
        ctx.fillStyle = "#ece7dd";
        ctx.font = "600 38px 'Bahnschrift','Microsoft YaHei UI',sans-serif";
        ctx.fillText(LABEL_DEFS[i][0], 15, 39);
        ctx.fillStyle = "rgba(242,167,59,0.92)";
        ctx.font = "400 14px 'Cascadia Mono',Consolas,monospace";
        ctx.fillText(LABEL_DEFS[i][1], 16, 73);
        ctx.restore();
      }
    });
    tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
    tex.generateMipmaps = false;
    tex.minFilter = T.LinearFilter;
    tex.magFilter = T.LinearFilter;
    const mat = new T.MeshStandardMaterial({
      map: tex, roughness: 0.72, metalness: 0.04,
      emissive: 0x1b140b, emissiveMap: tex, emissiveIntensity: 0.32,
    });
    mat.name = "logistics-close-labels";
    S.labelMat = mat;
    S.labelTex = tex;
    return mat;
  }

  function pushLabel(list, w, h, x, y, z, cell, rotY) {
    const g = new T.PlaneGeometry(w, h);
    const uv = g.attributes.uv;
    const col = cell % LABEL_COLS;
    const row = Math.floor(cell / LABEL_COLS);
    const u0 = col / LABEL_COLS, u1 = (col + 1) / LABEL_COLS;
    const v1 = 1 - row / LABEL_ROWS, v0 = 1 - (row + 1) / LABEL_ROWS;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    }
    if (rotY) g.rotateY(rotY);
    g.translate(x, y, z);
    list.push(g);
    return g;
  }

  function addLabelMesh(parent, geoms, name) {
    if (!geoms || !geoms.length) return null;
    const m = new T.Mesh(mergeGeoms(geoms), labelMat());
    m.castShadow = false;
    m.receiveShadow = false;
    m.name = name || "logistics-close-labels";
    parent.add(m);
    return m;
  }

  /* matrix writer for InstancedMesh parts */
  function setPart(mesh, i, x, y, z, ry, sc) {
    _p.set(x, y, z);
    _e.set(0, ry || 0, 0);
    _q.setFromEuler(_e);
    const s = sc === undefined ? 1 : sc;
    _s.set(s, s, s);
    _m4.compose(_p, _q, _s);
    mesh.setMatrixAt(i, _m4);
  }
  function setPartFull(mesh, i, x, y, z, ry, sx, sy, sz) {
    _p.set(x, y, z);
    _e.set(0, ry || 0, 0);
    _q.setFromEuler(_e);
    _s.set(sx, sy, sz);
    _m4.compose(_p, _q, _s);
    mesh.setMatrixAt(i, _m4);
  }

  /* ----------------------------------------------------------
     module state (filled by build, consumed by tick)
     ---------------------------------------------------------- */
  const S = {
    group: null,
    staticG: null,
    cranes: [],
    craneMesh: {},
    craneSprite: [],
    agv: [],
    agvMesh: {},
    agvProxy: [],
    fork: [],
    forkMesh: {},
    convMesh: null,
    convPallets: [],
    route: null,
    signals: null,
    sigIdx: { crane: [], agv: [], fl: [], dockIn: [], dockOut: [], st: {} },
    stations: {},
    timers: {},
    /* 2.0 close-detail pass (filled after the legacy static merge) */
    vcDetailMat: null,
    close: {},
    rackLoads: null,
    trailerSpecs: [],
    tractorSpecs: [],
    yardContainers: [],
    labelMat: null,
  };

  /* 2.0 unit-size load kits for rack variety (instances are scaled per slot).
     Units are built around y=0 with their base at y=-0.5 so the same
     item-y math as the 2.0 rack loads keeps every load on its pallet. */
  function cellUnitGeo() {
    const g = [];
    /* stillage skid + tray */
    pushBox(g, 0.94, 0.12, 0.84, 0, -0.44, 0, C.steelDark);
    pushBox(g, 0.86, 0.50, 0.74, 0, -0.12, 0, 0x3f5868);
    /* silver lower tray band, silver lid, orange HV connector, ID plate */
    pushBox(g, 0.80, 0.10, 0.026, 0, -0.30, 0.374, 0xb9c2c5);
    pushBox(g, 0.88, 0.08, 0.78, 0, 0.19, 0, 0xc3cacd);
    pushBox(g, 0.26, 0.12, 0.20, 0.27, 0.29, 0.16, C.orange);
    pushBox(g, 0.28, 0.14, 0.022, -0.23, 0.02, 0.378, 0xf2efe8);
    return mergeColored(g);
  }
  function castingUnitGeo() {
    const g = [];
    /* steel skid + stacked die-cast aluminium underbody/front castings */
    pushBox(g, 0.96, 0.12, 0.86, 0, -0.44, 0, C.steelDark);
    pushBox(g, 0.92, 0.22, 0.82, 0, -0.27, 0, 0x929b9f);
    pushBox(g, 0.86, 0.20, 0.76, 0, -0.04, 0, 0x9da6aa);
    pushBox(g, 0.82, 0.13, 0.11, 0, 0.11, 0.21, 0xadb5b8);
    pushBox(g, 0.82, 0.13, 0.11, 0, 0.11, -0.21, 0xadb5b8);
    pushBox(g, 0.12, 0.10, 0.10, 0.33, 0.16, 0.26, C.orange);
    return mergeColored(g);
  }
  function stampUnitGeo() {
    const g = [];
    /* returnable stillage + stamped body panels, one upright door skin */
    pushBox(g, 0.94, 0.12, 0.86, 0, -0.44, 0, C.steelDark);
    pushBox(g, 0.86, 0.07, 0.74, 0.01, -0.31, 0.02, 0xb7bfc2);
    pushBox(g, 0.86, 0.07, 0.74, -0.01, -0.21, -0.01, 0xa7b0b4);
    pushBox(g, 0.82, 0.48, 0.06, 0, 0.02, -0.28, 0xc2c9cb);
    pushBox(g, 0.88, 0.04, 0.10, 0, 0.26, 0.18, C.orange);
    return mergeColored(g);
  }

  /* Visible cell-module stillage/crate: open orange/steel frame holding
     four battery cell modules.  Used in inbound/staging, at the AGV loop
     and on the Z05 cell-kit transfer gantry. */
  function cellStillageGeo() {
    const g = [];
    pushBox(g, 1.36, 0.12, 1.12, 0, 0.06, 0, C.steelDark);
    pushBox(g, 1.26, 0.08, 1.02, 0, 0.16, 0, C.steel);
    for (const sx of [-0.60, 0.60]) {
      for (const sz of [-0.48, 0.48]) pushBox(g, 0.07, 0.86, 0.07, sx, 0.60, sz, C.orange);
      pushBox(g, 0.07, 0.07, 1.03, sx, 1.04, 0, C.steelDark);
    }
    for (const sz of [-0.48, 0.48]) pushBox(g, 1.27, 0.07, 0.07, 0, 1.04, sz, C.steelDark);
    for (const sx of [-0.28, 0.28]) {
      for (const sz of [-0.23, 0.23]) {
        pushBox(g, 0.46, 0.38, 0.42, sx, 0.41, sz, 0x3f5868);
        pushBox(g, 0.48, 0.05, 0.44, sx, 0.625, sz, 0xc3cacd);
        pushBox(g, 0.14, 0.07, 0.08, sx + 0.10, 0.47, sz + 0.215, C.orange);
      }
    }
    pushBox(g, 0.90, 0.035, 0.10, 0, 0.95, 0.18, C.orange);
    pushBox(g, 0.32, 0.18, 0.022, -0.32, 0.78, 0.555, 0xf2efe8);
    pushBox(g, 0.32, 0.045, 0.024, -0.32, 0.885, 0.558, C.orange);
    return mergeColored(g);
  }
  /* ==========================================================
     Z01 · AS/RS racking
     ========================================================== */
  function buildRacking(sg) {
    const uprights = [];
    const beams = [];
    const pallets = [];
    const boxes = [];
    const cells = [];
    const castings = [];
    const stamps = [];
    // 2.0 Z01 payload mix: cartons (variety), EV cell modules, giga
    // castings and stamped body panels.  Boxes keep the kraft tonality;
    // the EV materials carry their own metallic/blue/orange kit colours.
    const boxTints = [0x7b6a55, 0x6b7074, 0x4e5b64, 0x8a8172, 0x6f6a60, 0x7d7466];
    const palletTints = [0xb9b0a2, 0xa89f92, 0xc2b9ab, 0x9e9588];

    for (let r = 0; r < RACK_ROW_X.length; r++) {
      const rowX = RACK_ROW_X[r];
      for (let s = 0; s < RACK_SEGS.length; s++) {
        const seg = RACK_SEGS[s];
        const bays = Math.round((seg.z1 - seg.z0) / BAY);
        // --- upright frames ---
        for (let f = 0; f <= bays; f++) {
          const z = seg.z0 + f * BAY;
          const xo = [-RACK_HW + 0.06, -0.1, 0.1, RACK_HW - 0.06];
          for (let k = 0; k < 4; k++) {
            uprights.push({ x: rowX + xo[k], y: RACK_TOP / 2, z: z, sx: 0.12, sy: RACK_TOP, sz: 0.12 });
          }
        }
        // --- beams + loads, level by level ---
        for (let lvl = 0; lvl < LEVELS; lvl++) {
          const beamY = LEVEL_Y0 - 0.15 + lvl * LEVEL_PITCH;
          const py = PALLET_Y(lvl);
          for (let side = -1; side <= 1; side += 2) {
            const bx = rowX + side * 1.1;
            // two pallet-support rails per side
            beams.push({ x: bx - 0.55, y: beamY, z: (seg.z0 + seg.z1) / 2, sx: 0.11, sy: 0.16, sz: seg.z1 - seg.z0 });
            beams.push({ x: bx + 0.55, y: beamY, z: (seg.z0 + seg.z1) / 2, sx: 0.11, sy: 0.16, sz: seg.z1 - seg.z0 });
            for (let b = 0; b < bays; b++) {
              if (lrng() > 0.64) continue; // ~35 % of slots stay empty so the steel grid reads
              const sz = seg.z0 + (b + 0.5) * BAY;
              const scl = lrand(0.96, 1.04);
              pallets.push({
                x: bx, y: py, z: sz, sx: scl, sy: 1, sz: scl,
                color: lpick(palletTints),
              });
              if (lrng() < 0.04) continue; // a few pallet-only slots
              /* 2.0 storage logic: Aisle A = cell modules, Aisle B = giga
                 castings, Aisle C = stamped parts.  Aisle faces are ~88 %
                 their EV material; outer faces add carton variety. */
              const outerFace = (r === 0 && side === -1) || (r === 3 && side === 1);
              let primary;
              if (r === 0) primary = "cells";
              else if (r === 1) primary = side < 0 ? "cells" : "castings";
              else if (r === 2) primary = side < 0 ? "castings" : "stamps";
              else primary = "stamps";
              const useBox = lrng() < (outerFace ? 0.55 : 0.12);
              if (useBox) {
                const bh = lrng() < 0.38 ? lrand(0.26, 0.44) : lrand(0.52, 0.82); // half-height stacks
                boxes.push({
                  x: bx + lrand(-0.03, 0.03), y: py + 0.07 + bh / 2,
                  z: sz + lrand(-0.05, 0.05),
                  sx: lrand(0.72, 0.92), sy: bh, sz: lrand(0.62, 0.9),
                  ry: lrng() > 0.86 ? 0.12 : 0,
                  color: lpick(boxTints),
                });
              } else if (primary === "cells") {
                const th = lrand(0.66, 0.92);
                cells.push({
                  x: bx + lrand(-0.025, 0.025), y: py + 0.07 + th / 2,
                  z: sz + lrand(-0.04, 0.04),
                  sx: lrand(0.76, 0.94), sy: th, sz: lrand(0.68, 0.86),
                  ry: lrng() > 0.88 ? 0.06 : 0,
                });
              } else if (primary === "castings") {
                const th = lrand(0.82, 1.10);
                castings.push({
                  x: bx + lrand(-0.02, 0.02), y: py + 0.07 + th / 2,
                  z: sz + lrand(-0.03, 0.03),
                  sx: lrand(0.82, 0.96), sy: th, sz: lrand(0.76, 0.92),
                  ry: lrng() > 0.86 ? 0.05 : 0,
                });
              } else {
                const th = lrand(0.82, 1.06);
                stamps.push({
                  x: bx + lrand(-0.025, 0.025), y: py + 0.07 + th / 2,
                  z: sz + lrand(-0.04, 0.04),
                  sx: lrand(0.78, 0.94), sy: th, sz: lrand(0.74, 0.90),
                  ry: lrng() > 0.86 ? 0.05 : 0,
                });
              }
            }
          }
        }
        // --- end-frame diagonal braces (static, merged) ---
        for (let e2 = 0; e2 < 2; e2++) {
          const ez = e2 === 0 ? seg.z0 + 0.1 : seg.z1 - 0.1;
          for (let side = -1; side <= 1; side += 2) {
            const bx = rowX + side * 1.1;
            for (let lvl = 0; lvl < LEVELS; lvl += 6) {
              const by = LEVEL_Y0 + lvl * LEVEL_PITCH + 0.8;
              addBox(sg, 0.07, 2.6, 0.07, bx, by, ez, MAT.steelDark, { rotX: 0.62 });
            }
          }
        }
      }
    }

    /* --- collision guards: safety yellow at each aisle end --- */
    for (let a = 0; a < AISLE_X.length; a++) {
      for (const zEnd of [-29.6, 29.6]) {
        for (const dx of [-1.52, 1.52]) {
          addCylinderBase(sg, 0.13, 0.16, 1.15, 8, AISLE_X[a] + dx, 0, zEnd, MAT.yellow, { cast: true });
          addBox(sg, 0.3, 0.18, 0.3, AISLE_X[a] + dx, 0.09, zEnd, MAT.hazard, {});
        }
        // hazard band on the floor at the aisle mouth
        addPlaneXZ(sg, 2.3, 0.55, AISLE_X[a], 0.012, zEnd + (zEnd > 0 ? -0.85 : 0.85), MAT.hazard, {});
      }
    }
    // aisle floor guide lines
    for (let a = 0; a < AISLE_X.length; a++) {
      addPlaneXZ(sg, 0.09, 60.0, AISLE_X[a] - 1.12, 0.011, 0.2, MAT.yellow, {});
      addPlaneXZ(sg, 0.09, 60.0, AISLE_X[a] + 1.12, 0.011, 0.2, MAT.yellow, {});
    }

    /* --- instanced rack members --- */
    const unit = new T.BoxGeometry(1, 1, 1);
    addInstanced(sg, unit, MAT.steelDark, uprights, { cast: true, receive: true });
    addInstanced(sg, unit, MAT.steel, beams, { cast: false, receive: true });

    const palletGeo = new T.BoxGeometry(1.2, 0.14, 1.0);
    addInstanced(sg, palletGeo, MAT.pallet, pallets, { cast: false, receive: true });
    addInstanced(sg, unit, S.mats.carton, boxes, { cast: false, receive: true });
    addInstanced(sg, cellUnitGeo(), vcDetailMat(), cells, { cast: false, receive: true });
    addInstanced(sg, castingUnitGeo(), vcDetailMat(), castings, { cast: false, receive: true });
    addInstanced(sg, stampUnitGeo(), vcDetailMat(), stamps, { cast: false, receive: true });

    /* Keep the deterministic load records for the close-detail pass. */
    S.rackLoads = { boxes: boxes, cells: cells, castings: castings, stamps: stamps };

    /* --- crane rail (bottom) + top guide rail --- */
    for (let a = 0; a < AISLE_X.length; a++) {
      const ax = AISLE_X[a];
      addBoxBase(sg, 0.18, 0.07, 62.0, ax, 0.0, 0.2, MAT.steelDark, { cast: false }); // bottom rail
      addBoxBase(sg, 0.10, 0.03, 62.0, ax, 0.07, 0.2, MAT.steel, { cast: false });    // running surface
      addBox(sg, 0.16, 0.14, 62.6, ax, 22.3, 0.2, MAT.steel, { cast: true });         // top guide rail
      // top rail supports: ties at rack top + posts up to the rail
      for (let z = -28; z <= 28; z += 6) {
        addBox(sg, 6.8, 0.18, 0.22, ax, RACK_TOP + 0.06, z, MAT.steelDark, { cast: true });
        addBox(sg, 0.14, 2.5, 0.14, ax, RACK_TOP + 1.25, z, MAT.steelDark, { cast: true });
        addBox(sg, 0.1, 0.1, 1.0, ax, 22.02, z, MAT.steelDark, { cast: false });
      }
      // crane power rail (festoon conductor) along one side
      addBox(sg, 0.07, 0.09, 62.0, ax - 1.05, 19.6, 0.2, MAT.steel, { cast: false });
      // aisle mouth floor hazard strips (drive-over, no collision)
      addPlaneXZ(sg, 2.0, 0.5, ax, 0.012, 31.0, MAT.hazard, {});
      addPlaneXZ(sg, 2.0, 0.5, ax, 0.012, -30.8, MAT.hazard, {});
    }

    /* --- high-bay LED strip lights along the rack tops --- */
    for (let r = 0; r < RACK_ROW_X.length; r++) {
      for (let z = -27; z <= 27; z += 9) {
        addBox(sg, 0.14, 0.06, 2.6, RACK_ROW_X[r], RACK_TOP + 0.2, z, MAT.ledWarm, { cast: false, receive: false });
      }
    }

    /* --- rack guards / floor markings for the P&D area --- */
    svFlat(26.0, 3.4, -62.5, 31.4, C.concrete, 0.011);
    for (let a = 0; a < AISLE_X.length; a++) {
      addBoxBase(sg, 0.12, 1.0, 0.12, AISLE_X[a] - 2.0, 0, 30.1, MAT.yellow, { cast: true });
      addBoxBase(sg, 0.12, 1.0, 0.12, AISLE_X[a] + 2.0, 0, 30.1, MAT.yellow, { cast: true });
    }
  }

  /* ==========================================================
     Z01 · stacker cranes (instanced vertex-coloured parts)
     ========================================================== */
  function craneBridgeGeo() {
    const g = [];
    // low-profile travelling base
    pushBox(g, 2.12, 0.26, 1.46, 0, 0.49, 0, C.steelDark);
    pushBox(g, 2.42, 0.26, 1.64, 0, 0.76, 0, C.cream);
    pushBox(g, 2.28, 0.07, 1.58, 0, 0.915, 0, C.steelDark);
    for (const mx of [-1.15, 1.15]) {
      pushBox(g, 0.12, 0.33, 1.44, mx, 0.69, 0, C.orange);
      pushBox(g, 0.028, 0.16, 1.00, mx + Math.sign(mx) * 0.078, 0.69, 0, C.ledWhite);
      pushBox(g, 0.18, 0.20, 0.22, mx * 0.93, 0.47, 0, C.rubber);
    }
    for (const sz of [-1, 1]) {
      pushBox(g, 0.86, 0.035, 0.028, 0, 0.84, sz * 0.835, C.amber);
      pushBox(g, 2.34, 0.05, 0.06, 0, 0.87, sz * 0.80, C.steelDark);
    }
    // bogie wheels
    for (const wx of [-0.86, 0.86]) {
      for (const wz of [-0.62, 0.62]) {
        pushBox(g, 0.34, 0.24, 0.36, wx, 0.34, wz, C.steelDark);
        pushCyl(g, 0.19, 0.19, 0.17, 12, wx, 0.19, wz, C.rubber, { rz: PI / 2 });
        pushCyl(g, 0.095, 0.095, 0.19, 10, wx, 0.19, wz, C.steel, { rz: PI / 2 });
      }
    }
    // electrical / drive cabinet on the base (automated crane, no cab)
    pushBox(g, 0.66, 0.50, 0.46, -0.70, 1.14, -0.60, C.cream);
    pushBox(g, 0.70, 0.055, 0.50, -0.70, 1.40, -0.60, C.orange);
    pushBox(g, 0.44, 0.24, 0.025, -0.70, 1.16, -0.842, C.dark);
    pushBox(g, 0.32, 0.145, 0.015, -0.70, 1.16, -0.858, C.glassClear);
    pushBox(g, 0.065, 0.045, 0.025, -0.55, 1.05, -0.845, C.ledWhite);
    for (const mx of [-1.0, 1.0]) {
      pushRod(g, mx, 0.92, -0.82, mx, 1.44, -0.82, 0.024, 6, C.steelDark);
    }
    pushRod(g, -1.0, 1.44, -0.82, 1.0, 1.44, -0.82, 0.024, 6, C.steelDark);
    pushRod(g, -0.95, 1.44, -0.82, -0.95, 1.03, -0.82, 0.018, 5, C.steel);

    // clean twin-mast structure: two white insulated masts with graphite
    // sliding faces, orange collars, a central lift ram and slim ties.
    for (const mz of [-0.38, 0.38]) {
      pushBox(g, 0.34, 20.16, 0.20, 0, 11.18, mz, C.cream);
      pushBox(g, 0.22, 19.76, 0.022, 0, 11.18, mz + Math.sign(mz) * 0.108, C.steelDark);
      pushBox(g, 0.37, 0.23, 0.23, 0, 1.08, mz, C.orange);
      pushBox(g, 0.37, 0.18, 0.23, 0, 21.18, mz, C.orange);
      pushBox(g, 0.085, 0.05, 0.05, 0, 19.4, mz + Math.sign(mz) * 0.125, C.amber);
      pushBox(g, 0.085, 0.05, 0.05, 0, 16.2, mz + Math.sign(mz) * 0.125, C.amber);
      pushBox(g, 0.085, 0.05, 0.05, 0, 12.9, mz + Math.sign(mz) * 0.125, C.amber);
      for (let i = 0; i < 8; i++) {
        const y = 2.2 + i * 2.48;
        pushBox(g, 0.38, 0.11, 0.31, 0, y, mz, C.steelDark);
        pushBox(g, 0.20, 0.035, 0.05, 0, y + 0.075, mz + Math.sign(mz) * 0.06, C.amber);
      }
    }
    for (let i = 0; i < 9; i++) {
      const y = 2.2 + i * 2.48;
      pushBox(g, 0.17, 0.11, 0.60, 0, y, 0, C.steelDark);
      pushBox(g, 0.21, 0.035, 0.30, 0, y + 0.075, 0, C.orange);
    }
    pushCyl(g, 0.075, 0.075, 19.35, 10, 0, 11.10, 0, C.steel);
    pushBox(g, 0.18, 0.28, 0.18, 0, 1.12, 0, C.steelDark);
    pushBox(g, 0.20, 0.18, 0.20, 0, 21.02, 0, C.orange);

    // aerodynamic top drive head: white sculpted shell, graphite belt,
    // twin hoist drums and top guide rollers.
    pushBox(g, 0.92, 0.16, 1.18, 0, 21.36, 0, C.steelDark);
    const tdProf = [
      [-0.58, 21.36], [0.58, 21.36], [0.64, 21.56], [0.55, 21.88],
      [0.35, 22.02], [0.17, 22.12], [-0.17, 22.12], [-0.35, 22.02],
      [-0.55, 21.88], [-0.64, 21.56],
    ];
    const td = profileGeo(tdProf, 1.34, { bevelSize: 0.030, bevelThickness: 0.035, bevelSegments: 2 });
    paintGeo(td, C.cream);
    g.push(td);
    pushBox(g, 0.42, 0.075, 1.38, 0, 22.16, 0, C.orange);
    pushBox(g, 0.94, 0.10, 1.26, 0, 21.56, 0, C.steelDark);
    for (const mz of [-0.70, 0.70]) {
      pushCyl(g, 0.255, 0.255, 0.12, 16, 0, 21.78, mz, C.steelDark, { rx: PI / 2 });
      pushCyl(g, 0.115, 0.115, 0.15, 12, 0, 21.78, mz + Math.sign(mz) * 0.025, C.steel, { rx: PI / 2 });
      pushCyl(g, 0.050, 0.050, 0.18, 10, 0, 21.78, mz + Math.sign(mz) * 0.035, C.orange, { rx: PI / 2 });
    }
    for (const mz of [-0.42, 0.42]) {
      pushCyl(g, 0.13, 0.13, 0.145, 10, 0, 22.18, mz, C.steelDark, {});
      pushBox(g, 0.36, 0.08, 0.22, 0, 22.20, mz, C.cream);
    }
    pushBox(g, 0.40, 0.07, 0.48, 0, 22.23, 0, C.cream);
    pushBox(g, 0.14, 0.065, 0.84, 0, 22.285, 0, C.orange);
    pushBox(g, 0.76, 0.055, 0.10, 0, 21.42, 0.64, C.steelDark);
    pushBox(g, 0.76, 0.055, 0.10, 0, 21.42, -0.64, C.steelDark);
    pushBox(g, 0.08, 0.25, 0.76, 0.39, 21.92, 0, C.steelDark);
    pushBox(g, 0.08, 0.25, 0.76, -0.39, 21.92, 0, C.steelDark);
    pushBox(g, 0.17, 0.11, 0.17, 0, 22.42, 0, C.dark);
    return mergeColored(g);
  }

  /* Emissive amber signal spine added as its own instanced mesh. */
  function craneSignalGeo() {
    const g = [];
    for (const mx of [-0.178, 0.178]) {
      for (const mz of [-0.38, 0.38]) {
        pushBox(g, 0.022, 19.35, 0.046, mx, 11.18, mz, C.amber);
      }
    }
    for (const mx of [-0.602, 0.602]) pushBox(g, 0.024, 0.055, 0.98, mx, 21.82, 0, C.amber);
    for (const mz of [-0.688, 0.688]) pushBox(g, 0.94, 0.055, 0.024, 0, 21.82, mz, C.amber);
    pushBox(g, 0.46, 0.05, 0.03, 0, 22.265, 0, C.amber);
    return mergeColored(g);
  }
  function craneCarriageGeo() {
    const g = [];
    pushBox(g, 1.28, 0.22, 1.46, 0, 0.02, 0, C.steelDark);
    pushBox(g, 1.34, 0.10, 1.52, 0, -0.12, 0, C.steelDark);
    for (const sx of [-0.56, 0.56]) for (const sz of [-0.64, 0.64]) {
      pushBox(g, 0.18, 0.44, 0.16, sx, 0.14, sz, C.steelDark);
      pushBox(g, 0.20, 0.16, 0.18, sx, 0.34, sz, C.orange);
      pushBox(g, 0.22, 0.11, 0.20, sx, -0.13, sz, C.cream);
    }
    // sculpted white carriage deck around the mast
    const deck = planGeo([
      [-0.60, -0.66], [-0.50, -0.71], [0.50, -0.71], [0.60, -0.66],
      [0.62, 0.56], [0.50, 0.68], [-0.50, 0.68], [-0.62, 0.56],
    ], 0.34, { baseY: 0.13, bevelSize: 0.045, bevelThickness: 0.04, bevelSegments: 2 });
    paintGeo(deck, C.cream);
    g.push(deck);
    pushBox(g, 1.02, 0.07, 1.10, 0, 0.48, 0.04, C.steelDark);
    // front load frame / fork mount
    pushBox(g, 1.08, 0.36, 0.14, 0, 0.04, 0.74, C.steelDark);
    pushBox(g, 0.68, 0.17, 0.09, 0, 0.23, 0.79, C.cream);
    pushBox(g, 0.82, 0.035, 0.11, 0, 0.31, 0.79, C.orange);

    // modern glazed operator pod on the +z face
    const podBase = planGeo([
      [-0.44, 0.56], [-0.44, 1.19], [-0.38, 1.28], [0.38, 1.28],
      [0.44, 1.19], [0.44, 0.56],
    ], 0.54, { baseY: 0.44, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2 });
    paintGeo(podBase, C.cream);
    g.push(podBase);
    const podGlass = planGeo([
      [-0.47, 0.55], [-0.47, 1.27], [-0.40, 1.37], [0.40, 1.37],
      [0.47, 1.27], [0.47, 0.55],
    ], 0.53, { baseY: 0.94, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 });
    paintGeo(podGlass, C.glass);
    g.push(podGlass);
    const podRoof = planGeo([
      [-0.46, 0.55], [-0.46, 1.24], [-0.38, 1.34], [0.38, 1.34],
      [0.46, 1.24], [0.46, 0.55],
    ], 0.31, { baseY: 1.46, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2 });
    paintGeo(podRoof, C.cream);
    g.push(podRoof);
    // white mullions, orange roof band and low amber eye
    for (const sx of [-0.44, 0.44]) {
      pushBox(g, 0.045, 0.55, 0.06, sx, 1.20, 1.28, C.cream);
      pushBox(g, 0.045, 0.55, 0.06, sx, 1.20, 0.62, C.cream);
      pushBox(g, 0.045, 0.055, 0.84, sx, 1.78, 0.96, C.orange);
    }
    pushBox(g, 0.08, 0.55, 0.045, 0, 1.20, 1.36, C.cream);
    pushBox(g, 0.74, 0.06, 0.055, 0, 1.78, 1.32, C.orange);
    pushBox(g, 0.54, 0.08, 0.045, 0, 1.59, 1.385, C.steelDark);
    pushBox(g, 0.42, 0.04, 0.03, 0, 1.59, 1.405, C.ledWhite);
    pushBox(g, 0.08, 0.05, 0.04, 0.29, 1.59, 1.404, C.amber);
    pushBox(g, 0.08, 0.05, 0.04, -0.29, 1.59, 1.404, C.amber);
    pushBox(g, 0.25, 0.09, 0.21, 0.30, 1.81, 0.82, C.dark);
    pushCyl(g, 0.065, 0.065, 0.07, 10, 0.30, 1.86, 0.82, C.steel);
    return mergeColored(g);
  }
  function craneForkGeo() {
    const g = [];
    // new load handler: white side-shift frame, graphite carriage and
    // tapered steel forks with amber tips; load attach points unchanged.
    pushBox(g, 0.38, 0.44, 0.92, 0, 0.02, 0, C.steelDark);
    pushBox(g, 0.32, 0.20, 0.82, -0.025, 0.28, 0, C.cream);
    pushBox(g, 0.06, 0.12, 0.84, 0.18, 0.30, 0, C.orange);
    pushBox(g, 0.10, 0.72, 0.86, 0.26, 0.16, 0, C.steel);
    for (const sz of [-0.32, 0.32]) {
      pushBox(g, 1.14, 0.075, 0.16, 0.70, -0.13, sz, C.steelDark);
      pushBox(g, 0.62, 0.080, 0.175, 0.62, -0.13, sz, C.steel);
      pushBox(g, 0.12, 0.10, 0.19, 1.31, -0.14, sz, C.orange);
      pushBox(g, 0.10, 0.035, 0.11, 1.36, -0.18, sz, C.ledWhite);
      pushBox(g, 0.14, 0.14, 0.166, 0.06, -0.16, sz, C.orange);
    }
    pushBox(g, 0.08, 0.06, 0.74, 0.32, -0.22, 0, C.steelDark);
    pushBox(g, 0.035, 0.035, 0.18, 0.36, -0.22, 0.24, C.amber);
    return mergeColored(g);
  }
  function craneLoadPallet(g) {
    pushBox(g, 1.2, 0.09, 1.0, 0, -0.005, 0, C.woodDark);
    for (const dz of [-0.36, 0, 0.36]) pushBox(g, 1.18, 0.055, 0.16, 0, 0.045, dz, C.wood);
    pushBox(g, 0.26, 0.02, 0.92, -0.35, 0.085, 0, C.wood);
    pushBox(g, 0.26, 0.02, 0.92, 0.35, 0.085, 0, C.wood);
  }
  /* 2.0 crane loads mirror the rack payloads: cell modules, giga
     castings and stamped panels.  The pallet base is unchanged so the
     existing fork attach / detach poses remain valid. */
  function craneCellLoadGeo() {
    const g = [];
    craneLoadPallet(g);
    pushBox(g, 1.04, 0.08, 0.88, 0, 0.13, 0, C.steelDark);
    for (const sx of [-0.25, 0.25]) {
      pushBox(g, 0.48, 0.50, 0.82, sx, 0.42, 0, 0x3f5868);
      pushBox(g, 0.50, 0.06, 0.84, sx, 0.70, 0, 0xc3cacd);
      pushBox(g, 0.20, 0.12, 0.022, sx - 0.08, 0.42, 0.414, 0xf2efe8);
      pushBox(g, 0.18, 0.10, 0.10, sx + 0.08, 0.79, 0.18, C.orange);
    }
    pushBox(g, 0.94, 0.05, 0.10, 0, 0.78, 0.30, C.orange);
    pushBox(g, 0.94, 0.05, 0.10, 0, 0.78, -0.30, C.steelDark);
    return mergeColored(g);
  }
  function craneCastingLoadGeo() {
    const g = [];
    craneLoadPallet(g);
    pushBox(g, 0.98, 0.08, 0.90, 0, 0.13, 0, C.steelDark);
    pushBox(g, 0.94, 0.26, 0.84, 0, 0.31, 0, 0x929b9f);
    pushBox(g, 0.88, 0.24, 0.78, 0, 0.56, 0, 0x9da6aa);
    for (const dz of [-0.22, 0.22]) pushBox(g, 0.84, 0.12, 0.12, 0, 0.74, dz, 0xadb5b8);
    pushBox(g, 0.48, 0.14, 0.02, 0, 0.31, 0.428, 0x5f676b);
    for (const dx of [-0.33, 0.33]) pushBox(g, 0.10, 0.12, 0.10, dx, 0.75, 0.28, C.orange);
    return mergeColored(g);
  }
  function craneStampLoadGeo() {
    const g = [];
    craneLoadPallet(g);
    pushBox(g, 1.00, 0.08, 0.88, 0, 0.13, 0, C.steelDark);
    const cols = [0xb7bfc2, 0xa7b0b4, 0xc2c9cb, 0x9fa8ad];
    for (let i = 0; i < 4; i++) {
      pushBox(g, 0.86, 0.07, 0.76, (i % 2 ? 0.02 : -0.015), 0.21 + i * 0.115, (i % 2 ? -0.015 : 0.015), cols[i], { ry: i % 2 ? 0.025 : -0.018 });
    }
    for (const dx of [-0.46, 0.46]) pushBox(g, 0.07, 0.58, 0.12, dx, 0.47, 0.10, C.orange);
    pushBox(g, 0.92, 0.05, 0.10, 0, 0.75, 0.24, C.orange);
    pushBox(g, 0.92, 0.05, 0.10, 0, 0.75, -0.24, C.orange);
    return mergeColored(g);
  }

  function buildCranes(parent) {
    const bridgeGeo = craneBridgeGeo();
    const carriageGeo = craneCarriageGeo();
    const forkGeo = craneForkGeo();
    const mBridge = vcMetal();
    const mCarriage = vcMetal();
    const mFork = vcMetal();
    const mLoad = vcMatte();

    const mk = (geo, mat, n) => {
      const m = new T.InstancedMesh(geo, mat, n);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      parent.add(m);
      return m;
    };
    S.craneMesh.bridge = mk(bridgeGeo, mBridge, 3);
    S.craneMesh.carriage = mk(carriageGeo, mCarriage, 3);
    S.craneMesh.fork = mk(forkGeo, mFork, 3);
    S.craneMesh.signal = mk(craneSignalGeo(), MAT.ledAmber, 3);
    S.craneMesh.signal.castShadow = false;
    S.craneMesh.signal.receiveShadow = false;
    S.craneMesh.loads = [
      mk(craneCellLoadGeo(), mLoad, 3),
      mk(craneCastingLoadGeo(), mLoad, 3),
      mk(craneStampLoadGeo(), mLoad, 3),
    ];
    S.craneMesh.load = S.craneMesh.loads[0];
    S.craneMesh.fork.castShadow = false;
    S.craneMesh.loads.forEach((m) => { m.castShadow = false; });

    for (let i = 0; i < 3; i++) {
      S.cranes.push({
        z: CRANE_ZMAX - i * 7, y: 0.87, ext: 0, load: 0, side: 1,
        phase: i * 0.31, cycle: 0, period: 56 + i * 5, seed: 91 + i * 37, aisle: i,
        tgtZ: -6 + i * 8, tgtY: 0.87,
      });
      craneTargets(S.cranes[i]);
    }
    poseCranes(0);
  }

  function craneTargets(c) {
    const rr = mulberry32(c.seed + c.cycle * 7919);
    c.tgtZ = -28.2 + rr() * 56.4;
    c.tgtY = PALLET_Y(Math.floor(rr() * LEVELS)) - 0.05;
    c.side = rr() > 0.5 ? 1 : -1;
    /* 2.0: crane A carries cell modules, B carries giga castings, C
       carries stamped panels — matching its storage aisle. */
    c.loadKind = c.aisle;
  }

  function smooth01(x) { const t = x < 0 ? 0 : x > 1 ? 1 : x; return t * t * (3 - 2 * t); }

  function poseCranes(dt) {
    for (let i = 0; i < 3; i++) {
      const c = S.cranes[i];
      const p = c.phase;
      let z, y = 0.87, ext = 0, load = 0, side = c.side;
      if (p < 0.34) {
        z = lerp(CRANE_ZMAX, c.tgtZ, smooth01(p / 0.34));
        side = c.side;
      } else if (p < 0.45) {
        z = c.tgtZ;
        y = lerp(0.87, c.tgtY, smooth01((p - 0.34) / 0.11));
        side = c.side;
      } else if (p < 0.52) {
        z = c.tgtZ;
        y = c.tgtY;
        ext = lerp(0, PICK_EXT, smooth01((p - 0.45) / 0.07));
        side = c.side;
        load = p > 0.49 ? 1 : 0;
      } else if (p < 0.62) {
        z = c.tgtZ;
        y = c.tgtY;
        ext = lerp(PICK_EXT, 0, smooth01((p - 0.52) / 0.10));
        side = c.side;
        load = 1;
      } else if (p < 0.80) {
        const t = smooth01((p - 0.62) / 0.18);
        z = lerp(c.tgtZ, CRANE_ZMAX, t);
        y = lerp(c.tgtY, 0.87, t);
        side = c.side;
        load = 1;
      } else if (p < 0.90) {
        z = CRANE_ZMAX;
        y = 0.87;
        ext = lerp(0, DEPOSIT_EXT, smooth01((p - 0.80) / 0.10));
        side = c.side;
        load = p < 0.885 ? 1 : 0;
      } else {
        z = CRANE_ZMAX;
        y = 0.87;
        ext = lerp(DEPOSIT_EXT, 0, smooth01((p - 0.90) / 0.10));
        side = c.side;
        load = 0;
      }
      c.z = z; c.y = y; c.ext = ext; c.load = load; c.side = side;
      const ax = AISLE_X[i];
      setPart(S.craneMesh.bridge, i, ax, 0, z, 0);
      if (S.craneMesh.signal) setPart(S.craneMesh.signal, i, ax, 0, z, 0);
      setPart(S.craneMesh.carriage, i, ax, y, z, side > 0 ? 0 : PI);
      // fork slide: extends from the carriage toward the picked/placed side
      setPart(S.craneMesh.fork, i, ax + side * ext, y, z, side > 0 ? 0 : PI);
      for (let k = 0; k < S.craneMesh.loads.length; k++) {
        const lm = S.craneMesh.loads[k];
        if (load && c.loadKind === k) {
          setPartFull(lm, i, ax + side * (ext + 0.72), y + 0.05, z, side > 0 ? 0 : PI, 1, 1, 1);
        } else {
          setPart(lm, i, ax, -50, z, 0, 0.0001);
        }
        lm.instanceMatrix.needsUpdate = true;
      }
      if (S.craneMesh.closeBridge) {
        const ox = ax - AISLE_X[1];
        setPart(S.craneMesh.closeBridge, i, ox, 0, z, 0);
        setPart(S.craneMesh.closeCarriage, i, ox, y, z, side > 0 ? 0 : PI);
        setPart(S.craneMesh.closeFork, i, ox + side * ext, y, z, side > 0 ? 0 : PI);
      }
    }
    S.craneMesh.bridge.instanceMatrix.needsUpdate = true;
    if (S.craneMesh.signal) S.craneMesh.signal.instanceMatrix.needsUpdate = true;
    S.craneMesh.carriage.instanceMatrix.needsUpdate = true;
    S.craneMesh.fork.instanceMatrix.needsUpdate = true;
    S.craneMesh.load.instanceMatrix.needsUpdate = true;
    if (S.craneMesh.closeBridge) {
      S.craneMesh.closeBridge.instanceMatrix.needsUpdate = true;
      S.craneMesh.closeCarriage.instanceMatrix.needsUpdate = true;
      S.craneMesh.closeFork.instanceMatrix.needsUpdate = true;
    }
  }

  /* ==========================================================
     Z01 · rack-end transfer conveyor + shipping buffer
     ========================================================== */
  function conveyorRun(sg, along, a0, a1, fixed, y, width) {
    // along: "x" => runs along x at z = fixed; "z" => runs along z at x = fixed
    const len = Math.abs(a1 - a0);
    const mid = (a0 + a1) / 2;
    if (along === "x") {
      addBox(sg, len, 0.12, 0.16, mid, y - 0.11, fixed - width / 2, MAT.steel, { cast: true });
      addBox(sg, len, 0.12, 0.16, mid, y - 0.11, fixed + width / 2, MAT.steel, { cast: true });
      addBox(sg, len, 0.06, width, mid, y - 0.24, fixed, MAT.steelDark, { cast: false });
      for (let x = Math.min(a0, a1) + 1; x < Math.max(a0, a1); x += 3.2) {
        addBoxBase(sg, 0.1, y - 0.3, 0.1, x, 0, fixed - width / 2 + 0.06, MAT.steel, { cast: true });
        addBoxBase(sg, 0.1, y - 0.3, 0.1, x, 0, fixed + width / 2 - 0.06, MAT.steel, { cast: true });
        addBox(sg, 0.08, 0.06, width, x, 0.12, fixed, MAT.steelDark, { cast: false });
      }
    } else {
      addBox(sg, 0.16, 0.12, len, fixed - width / 2, y - 0.11, mid, MAT.steel, { cast: true });
      addBox(sg, 0.16, 0.12, len, fixed + width / 2, y - 0.11, mid, MAT.steel, { cast: true });
      addBox(sg, width, 0.06, len, fixed, y - 0.24, mid, MAT.steelDark, { cast: false });
      for (let z = Math.min(a0, a1) + 1; z < Math.max(a0, a1); z += 3.2) {
        addBoxBase(sg, 0.1, y - 0.3, 0.1, fixed - width / 2 + 0.06, 0, z, MAT.steel, { cast: true });
        addBoxBase(sg, 0.1, y - 0.3, 0.1, fixed + width / 2 - 0.06, 0, z, MAT.steel, { cast: true });
        addBox(sg, width, 0.06, 0.08, fixed, 0.12, z, MAT.steelDark, { cast: false });
      }
    }
  }

  function buildConveyor(sg, parent) {
    // main take-away conveyor: along x at the south rack ends, heading east
    conveyorRun(sg, "x", CONV_X0, CONV_X1, CONV_Z, CONV_Y, 1.15);
    // six P&D spur conveyors: one either side of every crane aisle
    for (let a = 0; a < AISLE_X.length; a++) {
      for (const side of [-1, 1]) {
        const cx = AISLE_X[a] + side * PAD_OFF;
        conveyorRun(sg, "z", 30.35, CONV_Z - 0.6, cx, CONV_Y, 1.4);
        // sensor post + pallet stop at the P&D station
        addBoxBase(sg, 0.1, 1.3, 0.1, cx - 0.72, 0, 30.5, MAT.steel, { cast: true });
        svBox(0.22, 0.26, 0.05, cx - 0.72, 1.2, 30.5, C.dark);
        addBox(sg, 1.3, 0.1, 0.1, cx, CONV_Y + 0.03, 30.45, MAT.yellow, { cast: false });
        // floor marking of the station
        addPlaneXZ(sg, 2.3, 1.9, cx, 0.012, 31.4, MAT.hazard, {});
      }
    }
    // transfer turntable where main conveyor leaves Z01
    svBox(1.9, 0.12, 1.9, CONV_X1, CONV_Y - 0.2, CONV_Z, C.steel);

    // rollers (instanced)
    const rollerGeo = new T.CylinderGeometry(0.055, 0.055, 1, 5, 1, false);
    rollerGeo.rotateX(PI / 2); // axis along z
    const rollerItems = [];
    for (let x = CONV_X0 + 0.3; x < CONV_X1; x += 0.46) {
      rollerItems.push({ x: x, y: CONV_Y + 0.02, z: CONV_Z, sx: 1, sy: 1, sz: 1.1 });
    }
    for (let a = 0; a < AISLE_X.length; a++) {
      for (const side of [-1, 1]) {
        const cx = AISLE_X[a] + side * PAD_OFF;
        for (let z = 30.5; z < CONV_Z - 0.7; z += 0.46) {
          rollerItems.push({ x: cx, y: CONV_Y + 0.02, z: z, ry: PI / 2, sz: 1.35 });
        }
      }
    }
    addInstanced(sg, rollerGeo, MAT.steel, rollerItems, { cast: false, receive: true });

    // moving pallets on the take-away conveyor (instanced, animated)
    const convGeo = new T.BoxGeometry(1.15, 0.14, 1.0);
    const conv = new T.InstancedMesh(convGeo, MAT.pallet, 6);
    conv.castShadow = false;
    conv.receiveShadow = true;
    conv.frustumCulled = false;
    conv.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(conv);
    S.convMesh = conv;
    for (let i = 0; i < 6; i++) {
      S.convPallets.push({ d: (i / 6) * (CONV_X1 - CONV_X0 - 0.6) });
    }

    /* --- 2.0 material buffer / cell-kit staging near x≈-49 --- */
    const bx = -49.0, bz = 30.9;
    svFlat(3.3, 4.0, bx, bz, C.concrete, 0.004);
    addPlaneXZ(sg, 3.5, 0.12, bx, 0.016, bz - 2.06, MAT.yellow, {});
    addPlaneXZ(sg, 3.5, 0.12, bx, 0.016, bz + 2.06, MAT.yellow, {});
    addPlaneXZ(sg, 0.12, 4.0, bx - 1.72, 0.016, bz, MAT.yellow, {});
    addPlaneXZ(sg, 0.12, 4.0, bx + 1.72, 0.016, bz, MAT.yellow, {});
    // carton stacks remain in the back row; cell stillages are instanced
    // by buildCellStaging in the front row (x≈-50 / -48, z≈29.95).
    const stk = [
      [-49.7, 31.45, 1], [-48.2, 31.45, 1],
    ];
    for (const s2 of stk) {
      for (let h = 0; h < s2[2]; h++) {
        addBox(sg, 1.2, 0.14, 1.0, s2[0], 0.07 + h * 1.05, s2[1], MAT.pallet, { cast: true });
        if (h === s2[2] - 1) {
          addBox(sg, 0.85, 0.8, 0.8, s2[0], 0.54 + h * 1.05, s2[1], MAT.cardboard, { cast: true });
        }
      }
    }
    // buffer sign posts (behind the take-away conveyor)
    addBoxBase(sg, 0.08, 2.9, 0.08, bx - 1.5, 0, bz + 2.9, MAT.steel, { cast: true });
    addBoxBase(sg, 0.08, 2.9, 0.08, bx + 1.5, 0, bz + 2.9, MAT.steel, { cast: true });
  }

  /* ==========================================================
     docks — leveler ramps, seals, bumpers, markings
     ========================================================== */
  function buildDockInside(sg, wallIn, wallOut, dir, doorZ) {
    const g = new T.Group();
    sg.add(g);
    const len = 3.9, wid = 3.5;
    const tilt = Math.atan2(1.11, len);
    const cx = wallIn + dir * (len / 2 + 0.05);
    // sloped leveler plate: high at the trailer bed, flush with the hall floor
    svBox(len, 0.1, wid, cx, 0.585, doorZ, C.galv, { rz: -dir * tilt });
    // side lips / kerbs
    addBox(g, len, 0.14, 0.12, cx, 0.70, doorZ - wid / 2 + 0.06, MAT.yellow, { rotZ: -dir * tilt, cast: true });
    addBox(g, len, 0.14, 0.12, cx, 0.70, doorZ + wid / 2 - 0.06, MAT.yellow, { rotZ: -dir * tilt, cast: true });
    // pit frame in the floor
    addBoxBase(g, len + 0.4, 0.09, 0.3, cx, 0, doorZ - wid / 2 - 0.2, MAT.hazard, { cast: false });
    addBoxBase(g, len + 0.4, 0.09, 0.3, cx, 0, doorZ + wid / 2 + 0.2, MAT.hazard, { cast: false });
    addBoxBase(g, 0.3, 0.09, wid + 0.7, wallIn + dir * (len + 0.25), 0, doorZ, MAT.hazard, { cast: false });
    // dock bumpers (outside face)
    for (const dz of [-1.85, 1.85]) {
      addBox(g, 0.34, 0.55, 0.5, wallOut - dir * 0.18, 0.85, doorZ + dz, MAT.rubber, { cast: true });
    }
    // dock seal / shelter pads
    for (const dz of [-2.3, 2.3]) {
      addBox(g, 0.34, 3.6, 0.5, wallOut - dir * 0.17, 2.2, doorZ + dz, MAT.rubber, { cast: true });
    }
    addBox(g, 0.34, 0.6, 5.1, wallOut - dir * 0.17, 4.45, doorZ, MAT.rubber, { cast: true });
    // light bar + lamp head above the doorway (inside)
    addBoxBase(g, 0.09, 0.1, 0.09, wallIn + dir * 0.55, 4.55, doorZ + 1.9, MAT.steel, {});
    svBox(0.5, 0.16, 0.72, wallIn + dir * 0.32, 4.5, doorZ, C.dark);
    addBox(g, 0.34, 0.07, 0.56, wallIn + dir * 0.2, 4.44, doorZ, MAT.ledWarm, { cast: false, receive: false });
    // control cabinet
    svBox(0.42, 1.35, 0.62, wallIn + dir * 0.62, 0.675, doorZ + 2.85, C.dark);
    svBox(0.02, 0.3, 0.4, wallIn + dir * 0.42, 1.05, doorZ + 2.85, 0x9fb6c2);
    // floor markings
    addPlaneXZ(g, 1.1, 4.6, wallIn + dir * 1.5, 0.02, doorZ, MAT.hazard, {});
    addBoxBase(g, 0.16, 0.9, 0.16, wallIn + dir * 2.9, 0, doorZ - 2.5, MAT.yellow, {});
    addBoxBase(g, 0.16, 0.9, 0.16, wallIn + dir * 2.9, 0, doorZ + 2.5, MAT.yellow, {});
    return g;
  }

  /* --- trailer body (local: rear at x=0, extends +x) --- */
  function buildTrailer(sg, xRear, z, rotY, opt) {
    S.trailerSpecs.push({ x: xRear, z: z, rotY: rotY, opt: opt || {} });
    const g = new T.Group();
    g.position.set(xRear, 0, z);
    g.rotation.y = rotY;
    sg.add(g);
    const W = 2.5, bed = 1.15, top = 3.82, L = 13.2, bc = 0.14 + L / 2;
    const bodyMat = opt.dark ? MAT.truckDark : MAT.truckWhite;
    const accentMat = opt.dark ? MAT.truckWhite : MAT.truckDark;
    /* low electric-trailer platform */
    addBox(g, L - 0.32, 0.20, 0.28, bc - 0.06, 0.96, -0.56, MAT.truckDark, { cast: true });
    addBox(g, L - 0.32, 0.20, 0.28, bc - 0.06, 0.96, 0.56, MAT.truckDark, { cast: true });
    for (let i = 0; i < 6; i++) {
      addBox(g, 0.18, 0.15, 2.16, 0.92 + i * 2.18, 0.96, 0, MAT.truckDark, { cast: false });
    }
    addBox(g, L, 0.10, 2.38, bc, bed - 0.055, 0, MAT.steelDark, { cast: false });

    /* One continuous aero profile: softly chamfered roof, raked composite
       nose, rounded vertical corners and a full-height flat side. */
    const bodyProf = [
      [0.12, bed - 0.035], [0.12, top - 0.32], [0.34, top - 0.06], [0.62, top],
      [11.38, top], [11.96, top - 0.045], [12.46, top - 0.26],
      [12.86, top - 0.64], [13.12, top - 0.88], [13.12, bed + 0.05], [12.94, bed - 0.035],
    ];
    const noseProf = [
      [11.38, bed - 0.035], [11.38, top], [11.96, top - 0.045], [12.46, top - 0.26],
      [12.86, top - 0.64], [13.12, top - 0.88], [13.12, bed + 0.05], [12.94, bed - 0.035],
    ];
    if (opt.open) {
      /* open variant: same aero outer profile as thin side shells, a flat
         composite roof and a solid aero nose cap; the rear stays open. */
      for (const sz of [-1, 1]) {
        addProfileMesh(g, bodyProf, 0.080, bodyMat, {
          z: sz * (W / 2 - 0.045), bevelSize: 0.018, bevelThickness: 0.010,
          bevelSegments: 1, cast: true,
        });
      }
      addBox(g, 10.76, 0.068, 2.30, 6.00, top - 0.020, 0, bodyMat, { cast: true });
      addBox(g, 10.76, 0.055, 0.08, 6.00, top - 0.06, -W / 2 + 0.06, MAT.truckDark, { cast: false });
      addBox(g, 10.76, 0.055, 0.08, 6.00, top - 0.06, W / 2 - 0.06, MAT.truckDark, { cast: false });
      addProfileMesh(g, noseProf, W, bodyMat, {
        bevelSize: 0.030, bevelThickness: 0.030, bevelSegments: 2, cast: true,
      });
      // pallets inside
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
          const px = 1.4 + r * 2.6, pz = c === 0 ? -0.55 : 0.55;
          addBox(g, 1.15, 0.14, 1.0, px, bed + 0.07, pz, MAT.pallet, { cast: true });
          addBox(g, 0.9, 0.72, 0.8, px, bed + 0.5, pz, MAT.cardboard, { cast: true });
        }
      }
      // rear frame + two doors swung outward
      addBox(g, 0.16, 2.56, 0.16, 0.05, bed + 1.27, -W / 2 + 0.06, MAT.truckDark, { cast: true });
      addBox(g, 0.16, 2.56, 0.16, 0.05, bed + 1.27, W / 2 - 0.06, MAT.truckDark, { cast: true });
      addBox(g, 0.16, 0.18, W, 0.05, top - 0.12, 0, MAT.truckDark, { cast: true });
      for (const side of [-1, 1]) {
        const dg = new T.Group();
        dg.position.set(0.08, 0, side * (W / 2 - 0.035));
        dg.rotation.y = side * 2.30;
        g.add(dg);
        addBox(dg, 0.065, 2.42, 1.14, 0.02, bed + 1.25, -side * 0.60, bodyMat, { cast: true });
        addBox(dg, 0.08, 2.44, 0.08, 0.035, bed + 1.25, -side * 1.14, MAT.truckDark, { cast: false });
        addBox(dg, 0.085, 0.08, 1.05, 0.045, bed + 2.44, -side * 0.58, accentMat, { cast: false });
        for (let i = 0; i < 3; i++) {
          addCylinder(dg, 0.028, 0.028, 2.20, 6, 0.085, bed + 1.25, -side * (0.20 + i * 0.4), MAT.steel, {});
        }
      }
    } else {
      /* closed monocoque aero van shell */
      addProfileMesh(g, bodyProf, W, bodyMat, {
        bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2, cast: true,
      });
      // flush composite rear doors over the shell
      addBox(g, 0.060, 2.47, 1.15, 0.050, bed + 1.285, -0.595, bodyMat, { cast: true });
      addBox(g, 0.060, 2.47, 1.15, 0.050, bed + 1.285, 0.595, bodyMat, { cast: true });
      addBox(g, 0.070, 2.54, 0.06, 0.070, bed + 1.285, 0, MAT.truckDark, { cast: false });
      for (const sz of [-1, 1]) {
        addBox(g, 0.075, 2.56, 0.08, 0.060, bed + 1.285, sz * (W / 2 - 0.08), MAT.truckDark, { cast: false });
      }
      addBox(g, 0.075, 0.09, W, 0.060, top - 0.125, 0, MAT.truckDark, { cast: false });
      addBox(g, 0.075, 0.09, W, 0.060, bed - 0.01, 0, MAT.truckDark, { cast: false });
    }

    /* rear bumper, under-ride guard and a full-width LED signature */
    addBox(g, 0.18, 0.16, 2.34, 0.00, 0.54, 0, MAT.truckDark, { cast: true });
    addBox(g, 0.14, 0.25, 2.34, -0.01, 0.38, 0, MAT.truckDark, { cast: true });
    for (const sz of [-1, 1]) {
      addBox(g, 0.08, 0.66, 0.08, 0.015, 0.83, sz * 0.86, MAT.truckDark, { cast: false });
      addBox(g, 0.035, 0.82, 0.065, -0.025, 1.60, sz * 1.06, MAT.ledRed, { cast: false, receive: false });
      addBox(g, 0.035, 0.08, 0.16, -0.025, 1.04, sz * 0.86, MAT.ledWarm, { cast: false, receive: false });
    }
    addBox(g, 0.035, 0.060, 1.62, -0.025, 0.96, 0, MAT.ledRed, { cast: false, receive: false });
    addBox(g, 0.035, 0.050, 0.72, -0.025, top - 0.48, 0, MAT.ledWarm, { cast: false, receive: false });

    // rear axles / wheels
    for (const ax of [1.7, 3.0]) {
      for (const dz of [-1.1, 1.1]) {
        addCylinder(g, 0.5, 0.5, 0.3, 10, ax, 0.5, dz, MAT.tyre, { rotX: PI / 2 });
        addBox(g, 0.5, 0.12, 0.36, ax, 0.5, dz, MAT.steelDark, { cast: false });
        const outer = dz + Math.sign(dz) * 0.166;
        addCylinder(g, 0.335, 0.335, 0.030, 14, ax, 0.5, outer, MAT.steelDark, { rotX: PI / 2 });
        addCylinder(g, 0.145, 0.145, 0.035, 12, ax, 0.5, outer + Math.sign(dz) * 0.01, MAT.steel, { rotX: PI / 2 });
      }
      addBox(g, 2.0, 0.1, 2.3, ax + 0.0, 1.02, 0, MAT.steelDark, { cast: false });
    }
    // low wheel-arch trims + rear flaps
    for (const dz of [-1.18, 1.18]) {
      addBox(g, 2.60, 0.08, 0.34, 2.35, 1.075, dz, MAT.truckDark, { cast: false });
      addBox(g, 0.055, 0.35, 0.34, 1.18, 0.76, dz, MAT.rubber, { cast: false });
    }
    // landing legs
    addBox(g, 0.16, 0.86, 0.16, 10.8, 0.45, -0.62, MAT.steelDark, { cast: true });
    addBox(g, 0.16, 0.86, 0.16, 10.8, 0.45, 0.62, MAT.steelDark, { cast: true });
    addBox(g, 0.4, 0.1, 0.3, 10.8, 0.05, -0.62, MAT.steelDark, { cast: false });
    addBox(g, 0.4, 0.1, 0.3, 10.8, 0.05, 0.62, MAT.steelDark, { cast: false });
    /* integrated lower aero skirts, livery belt and hidden chassis */
    for (const dz of [-W / 2 - 0.015, W / 2 + 0.015]) {
      addBox(g, 0.84, 0.44, 0.055, 0.62, 0.72, dz, MAT.truckDark, { cast: false });
      addBox(g, 9.08, 0.50, 0.055, 8.26, 0.71, dz, MAT.truckDark, { cast: false });
      addBox(g, 9.08, 0.055, 0.065, 8.26, 0.47, dz, accentMat, { cast: false });
      addBox(g, 10.60, 0.055, 0.030, 6.05, 3.72, dz, MAT.orange, { cast: false });
      addBox(g, 6.90, 0.14, 0.028, 6.30, 2.52, dz, accentMat, { cast: false });
    }
    /* roof fairing / aerodynamic spine over the nose */
    addBox(g, 3.00, 0.035, 1.84, 9.85, top + 0.010, 0, MAT.truckDark, { cast: false });
    return g;
  }

  /* --- tractor unit (local: fifth wheel at x=0, nose +x) --- */
  function buildTractor(sg, x, z, rotY, cabMat) {
    S.tractorSpecs.push({ x: x, z: z, rotY: rotY });
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    sg.add(g);
    /* electric tractor: low spine, skateboard battery, no diesel tanks */
    addBox(g, 5.48, 0.22, 0.80, 2.64, 1.04, 0, MAT.truckDark, { cast: true });
    addBox(g, 1.18, 0.18, 1.15, 0.55, 1.33, 0, MAT.steelDark, { cast: false }); // fifth wheel
    addBox(g, 1.24, 0.42, 1.62, 3.58, 0.77, 0, MAT.steelDark, { cast: true });
    addBox(g, 1.05, 0.08, 1.68, 3.58, 0.52, 0, MAT.truckDark, { cast: false });
    // white/graphite side blades between rear and steer axles
    for (const dz of [-1, 1]) {
      addBox(g, 1.18, 0.42, 0.055, 3.72, 0.80, dz * 1.17, MAT.truckDark, { cast: false });
      addBox(g, 1.18, 0.060, 0.065, 3.72, 0.975, dz * 1.17, cabMat, { cast: false });
      addBox(g, 0.74, 0.16, 0.060, 3.72, 0.66, dz * 1.17, MAT.orange, { cast: false });
    }

    /* cab body: one continuous side profile with sculpted roof and raked
       windshield, extruded across the full width with a soft bevel. */
    const cabProf = [
      [2.88, 1.18], [2.88, 3.76], [3.04, 4.14], [3.80, 4.24],
      [4.50, 4.06], [5.18, 2.95], [5.42, 2.42], [5.54, 1.62], [5.38, 1.20], [5.10, 1.18],
    ];
    addProfileMesh(g, cabProf, 2.34, cabMat, {
      bevelSize: 0.045, bevelThickness: 0.050, bevelSegments: 2, cast: true,
    });
    // aerodynamic roof fairing
    const fairProf = [
      [2.96, 4.16], [3.03, 4.42], [3.38, 4.53], [3.94, 4.40],
      [4.28, 4.20], [3.82, 4.24], [3.10, 4.15],
    ];
    addProfileMesh(g, fairProf, 2.02, cabMat, {
      bevelSize: 0.030, bevelThickness: 0.030, bevelSegments: 2, cast: true,
    });
    // large flush side glazing and a B-pillar
    const sideGlass = [[3.18, 2.68], [4.78, 2.70], [4.40, 3.82], [3.18, 3.80]];
    addSideShape(g, sideGlass, 1.174, MAT.glassDark, false, false);
    addSideShape(g, sideGlass, -1.174, MAT.glassDark, true, false);
    for (const dz of [-1, 1]) {
      const bz = dz * 1.178;
      addBox(g, 0.060, 1.20, 0.026, 3.94, 3.25, bz, cabMat, { cast: false });
    }
    // raked windshield
    addQuadFace(g, [
      [4.66, 3.96, -0.87], [4.66, 3.96, 0.87],
      [5.12, 3.14, 0.87], [5.12, 3.14, -0.87],
    ], new T.Vector3(1, 0.55, 0), MAT.glassDark);
    // roof light blade
    addBox(g, 0.075, 0.032, 1.02, 4.43, 4.09, 0, MAT.ledWarm, { cast: false, receive: false });

    /* lower graphite bumper and a clean EV nose */
    addBox(g, 0.26, 0.30, 2.18, 5.40, 1.24, 0, MAT.truckDark, { cast: true });
    addBox(g, 0.20, 0.28, 0.74, 5.50, 0.70, 0, MAT.truckDark, { cast: true });
    addBox(g, 0.045, 0.060, 1.70, 5.478, 2.14, 0, MAT.ledWarm, { cast: false, receive: false });
    for (const dz of [-1, 1]) {
      addBox(g, 0.040, 0.52, 0.055, 5.485, 1.88, dz * 0.88, MAT.ledWarm, { cast: false, receive: false });
      addBox(g, 0.045, 0.085, 0.26, 5.54, 1.28, dz * 0.64, MAT.ledWarm, { cast: false, receive: false });
      // camera wing mirrors
      addBox(g, 0.050, 0.050, 0.28, 4.94, 3.18, dz * 1.28, MAT.truckDark, { cast: false });
      addBox(g, 0.14, 0.22, 0.13, 4.86, 3.10, dz * 1.39, MAT.truckDark, { cast: false });
      addBox(g, 0.065, 0.035, 0.035, 4.81, 3.10, dz * 1.46, MAT.ledWhite, { cast: false, receive: false });
      // side HV charging/service port accent
      addBox(g, 0.15, 0.22, 0.025, 3.05, 1.43, dz * 1.181, MAT.truckDark, { cast: false });
      addBox(g, 0.060, 0.080, 0.018, 3.05, 1.45, dz * 1.197, MAT.orange, { cast: false });
    }
    // battery side identifiers
    for (const dz of [-1, 1]) {
      addBox(g, 0.38, 0.040, 0.045, 2.20, 1.10, dz * 1.17, MAT.ledWarm, { cast: false, receive: false });
    }

    /* wheels — same kinematic footprint, new aero covers and fender lips */
    for (const dz of [-1.02, 1.02]) {
      addCylinder(g, 0.55, 0.55, 0.34, 12, 4.95, 0.55, dz, MAT.tyre, { rotX: PI / 2 });
      const outer = dz + Math.sign(dz) * 0.185;
      addCylinder(g, 0.360, 0.360, 0.030, 14, 4.95, 0.55, outer, MAT.steelDark, { rotX: PI / 2 });
      addCylinder(g, 0.105, 0.105, 0.040, 10, 4.95, 0.55, outer + Math.sign(dz) * 0.012, MAT.steel, { rotX: PI / 2 });
    }
    for (const ax of [1.3, 2.55]) {
      for (const dz of [-1.0, 1.0]) {
        addCylinder(g, 0.55, 0.55, 0.50, 12, ax, 0.55, dz, MAT.tyre, { rotX: PI / 2 });
        const outer = dz + Math.sign(dz) * 0.265;
        addCylinder(g, 0.385, 0.385, 0.030, 14, ax, 0.55, outer, MAT.steelDark, { rotX: PI / 2 });
        addCylinder(g, 0.115, 0.115, 0.040, 10, ax, 0.55, outer + Math.sign(dz) * 0.012, MAT.steel, { rotX: PI / 2 });
      }
      addBox(g, 2.10, 0.10, 2.3, ax, 1.10, 0, MAT.steelDark, { cast: false });
    }
    // rear fenders / aerodynamic wheel-arch lips
    for (const dz of [-1, 1]) {
      addBox(g, 2.70, 0.075, 0.42, 1.95, 1.10, dz * 1.17, MAT.truckDark, { cast: false });
      addBox(g, 2.30, 0.065, 0.34, 1.95, 1.16, dz * 1.17, cabMat, { cast: false });
    }
    // rear platform edge and air/electric service tray
    addBox(g, 1.4, 0.06, 1.7, 1.15, 1.18, 0, MAT.truckDark, { cast: false });
    addBox(g, 0.34, 0.12, 1.2, 0.25, 1.22, 0, MAT.steelDark, { cast: false });
    return g;
  }

  /* ==========================================================
     Z01 inbound / Z07 outbound dock environment
     ========================================================== */
  function buildInbound(sg, parent) {
    const docks = AX.inboundDocks;
    for (let i = 0; i < docks.length; i++) {
      const d = docks[i];
      buildDockInside(sg, WEST.wallIn, WEST.wallOut, 1, d.z);
      // trailer backed in (dark van, tan van, open van)
      const dark = i === 0;
      const open = i === 1;
      buildTrailer(sg, WEST.wallOut - 0.35, d.z, PI, { dark: dark, open: open });
      if (i < 2) buildTractor(sg, WEST.wallOut - 0.35 - 13.15, d.z, PI, MAT.truckWhite);
      // wheel chocks
      for (const dz of [-1.3, 1.3]) {
        addBox(sg, 0.5, 0.22, 0.26, WEST.wallOut - 1.7, 0.11, d.z + dz, MAT.yellow, { cast: true });
      }
      // painted dock bay on the apron
      svFlat(14.0, 0.14, WEST.wallOut - 7.2, d.z - 1.85, 0xcfcabb);
      svFlat(14.0, 0.14, WEST.wallOut - 7.2, d.z + 1.85, 0xcfcabb);
    }
    // waiting tractor (detached, queued on the west apron)
    buildTractor(sg, -82.5, 25.0, PI, MAT.truckWhite);
    // queued rig waiting on the north lane
    buildTrailer(sg, -103.0, -25.0, 0, { dark: true, open: false });
    buildTractor(sg, -89.85, -25.0, 0, MAT.truckDark);
    // apron lane markings
    for (const z of [-26.4, -0.1, 26.4]) {
      addPlaneXZ(sg, 25.0, 0.12, -91.0, 0.018, z, MAT.yellow, {});
    }
    addPlaneXZ(sg, 0.14, 52, -78.9, 0.018, 0, MAT.hazard, {});
    // inbound material staging: one carton stack per side; cell stillages
    // fill the remaining positions (instanced by buildCellStaging).
    for (const z of [-20, 20]) {
      addBox(sg, 1.2, 0.14, 1.0, -72.6, 0.07, z - 1.5, MAT.pallet, { cast: true });
      addBox(sg, 0.86, 0.62, 0.78, -72.6, 0.45, z - 1.5, MAT.cardboard, { cast: true });
    }
  }

  function buildOutbound(sg, parent) {
    const docks = AX.outboundDocks;
    for (let i = 0; i < docks.length; i++) {
      const d = docks[i];
      buildDockInside(sg, EAST.wallIn, EAST.wallOut, -1, d.z);
      buildTrailer(sg, EAST.wallOut + 0.35, d.z, 0, { dark: i === 1, open: i === 0 });
      buildTractor(sg, EAST.wallOut + 0.35 + 13.15, d.z, 0, i === 0 ? MAT.truckWhite : MAT.truckDark);
      for (const dz of [-1.3, 1.3]) {
        addBox(sg, 0.5, 0.22, 0.26, EAST.wallOut + 1.7, 0.11, d.z + dz, MAT.yellow, { cast: true });
      }
      addPlaneXZ(sg, 14.0, 0.14, EAST.wallOut + 7.2, 0.02, d.z - 1.85, MAT.yellow, {});
      addPlaneXZ(sg, 14.0, 0.14, EAST.wallOut + 7.2, 0.02, d.z + 1.85, MAT.yellow, {});
    }
    // portable car-loading ramp at the southern dock (drive-up into the trailer)
    const rz = AX.outboundDocks[1].z + 3.1;
    const rampLen = 4.4, rampW = 3.2, rampTilt = Math.atan2(1.1, rampLen);
    addBox(sg, rampLen, 0.16, rampW, EAST.wallIn - rampLen / 2 - 0.2, 0.6, rz, MAT.steel, { rotZ: rampTilt, cast: true });
    for (const dz of [-rampW / 2 + 0.1, rampW / 2 - 0.1]) {
      addBox(sg, rampLen, 0.3, 0.12, EAST.wallIn - rampLen / 2 - 0.2, 0.72, rz + dz, MAT.yellow, { rotZ: rampTilt, cast: true });
      addBox(sg, rampLen, 0.08, 0.08, EAST.wallIn - rampLen / 2 - 0.2, 1.35, rz + dz, MAT.yellow, { cast: false });
    }
    addBox(sg, 0.16, 0.5, rampW, EAST.wallIn - 0.1, 1.35, rz, MAT.yellow, { cast: false });
    addPlaneXZ(sg, 2.6, 5.4, EAST.wallIn - 5.4, 0.02, rz, MAT.hazard, {});
  }

  /* ==========================================================
     east yard — containers, gate, parking, lanes
     ========================================================== */
  function buildEastYard(sg, parent) {
    // container stack — static, vertex-coloured, varied colours
    const contItems = [
      { x: 90, y: 0, z: -18.2, color: 0x8a6a4a },
      { x: 90, y: 0, z: -15.4, color: 0x3f5a66 },
      { x: 90, y: 0, z: -12.6, color: 0x7a4a3a },
      { x: 90, y: 2.56, z: -15.4, color: 0x5d6b4d },
      { x: 99.4, y: 0, z: -8.0, ry: PI / 2, color: 0x8a8276 },
      { x: 85.0, y: 0, z: -7.6, ry: PI / 2, color: 0x46606a },
    ];
    S.yardContainers = contItems;
    for (const c of contItems) {
      const ry = c.ry || 0;
      svBox(12.2, 2.5, 2.44, c.x, c.y + 1.25, c.z, c.color, { ry: ry });
      svBox(12.3, 0.12, 2.5, c.x, c.y + 2.52, c.z, 0x8f8f8f, { ry: ry });
      svBox(12.3, 0.14, 2.5, c.x, c.y + 0.06, c.z, 0x6f6f6f, { ry: ry });
      for (const dx of [-6.05, 6.05]) {
        svBox(0.16, 2.4, 2.5, c.x + (ry ? 0 : dx), c.y + 1.25, c.z + (ry ? dx : 0), 0x8a8a8a);
      }
    }

    // painted truck lanes from the gate to the docks
    for (const d of AX.outboundDocks) {
      addPlaneXZ(sg, 24.0, 0.12, 90.0, 0.018, d.z - 1.9, MAT.yellow, {});
      addPlaneXZ(sg, 24.0, 0.12, 90.0, 0.018, d.z + 1.9, MAT.yellow, {});
    }
    svFlat(0.16, 34.0, 82.0, 20.0, 0xcfcabb);
    // trailer parking bays (south-east corner of the yard)
    for (let i = 0; i < 3; i++) {
      svFlat(15.0, 0.12, 93.0, 34.0 + i * 3.0, 0xcfcabb);
      addBox(sg, 1.2, 0.2, 0.3, 100.0, 0.1, 35.5 + i * 3.0, MAT.yellow, { cast: true });
    }
    buildTrailer(sg, 84.0, 35.5, 0, { dark: false, open: false });
    // yard tractor between the dock lanes
    buildTractor(sg, 94.0, 20.0, PI / 2, MAT.truckWhite);

    // gate posts + boom + guard hut at the east site edge
    const gx = 103.0;
    for (const gz of [12.0, 28.0]) {
      svBox(0.66, 3.0, 0.66, gx, 1.5, gz, C.concrete);
      svBox(0.8, 0.16, 0.8, gx, 3.08, gz, C.steelDark);
    }
    // boom barrier (lowered) from the southern post
    const boom = new T.Group();
    boom.position.set(gx - 0.2, 1.0, 28.0);
    boom.rotation.y = PI / 2;
    sg.add(boom);
    addBox(boom, 7.6, 0.14, 0.14, 3.8, 0, 0, MAT.steel, { cast: true });
    for (let i = 0; i < 6; i++) {
      addBox(boom, 0.6, 0.18, 0.18, 0.6 + i * 1.25, 0, 0, MAT.yellow, { cast: true });
    }
    addBoxBase(sg, 0.4, 0.5, 0.4, gx - 0.8, 0, 24.4, MAT.steelDark, { cast: true });
    // guard hut
    svBox(2.6, 0.12, 2.6, gx + 0.4, 0.06, 31.4, C.concrete);
    addBoxBase(sg, 2.3, 2.35, 2.3, gx + 0.4, 0.12, 31.4, MAT.truckWhite, { cast: true });
    addBox(sg, 2.5, 0.16, 2.5, gx + 0.4, 2.55, 31.4, MAT.truckDark, { cast: true });
    addBox(sg, 0.06, 1.0, 1.6, gx - 0.78, 1.65, 31.4, MAT.glassDark, { cast: false });
    addBox(sg, 1.2, 1.0, 0.06, gx + 0.4, 1.65, 30.24, MAT.glassDark, { cast: false });
    addBox(sg, 0.35, 0.08, 1.1, gx - 0.82, 2.6, 31.4, MAT.truckDark, { cast: false });
    // lane edge + stop line at the gate
    svFlat(0.2, 20.0, gx - 2.0, 20.0, 0xcfcabb);
    svFlat(12.0, 0.25, gx - 8.0, 24.0, 0xcfcabb);
  }

  /* ==========================================================
     AGV fleet — AX.agvRoute loop
     ========================================================== */
  function agvBodyGeo() {
    const g = [];
    /* low, sculpted autonomous carrier shell */
    const shell = profileGeo([
      [-1.18, 0.18], [1.04, 0.18], [1.22, 0.24], [1.25, 0.30],
      [1.14, 0.38], [0.64, 0.42], [-0.64, 0.42], [-1.02, 0.34], [-1.16, 0.26],
    ], 1.04, { bevelSize: 0.040, bevelThickness: 0.040, bevelSegments: 2 });
    paintGeo(shell, C.cream);
    g.push(shell);
    // graphite underbody + bumper lips
    pushBox(g, 2.04, 0.10, 0.94, 0, 0.15, 0, C.steelDark);
    pushBox(g, 0.16, 0.10, 0.94, 1.22, 0.20, 0, C.dark);
    pushBox(g, 0.16, 0.10, 0.94, -1.14, 0.20, 0, C.dark);
    // dark side sensor belt and rocker light line
    for (const dz of [-1, 1]) {
      pushBox(g, 1.62, 0.070, 0.022, 0, 0.315, dz * 0.548, C.dark);
      pushBox(g, 0.52, 0.032, 0.026, -0.16, 0.278, dz * 0.554, C.amber);
      pushBox(g, 0.22, 0.070, 0.030, -0.92, 0.305, dz * 0.554, C.orange);
    }
    // integrated load cradle, flush with the low deck
    for (const dz of [-0.56, 0.56]) {
      pushBox(g, 0.96, 0.045, 0.055, -0.04, 0.445, dz, C.steelDark);
      for (const dx of [-0.43, 0.37]) {
        pushBox(g, 0.13, 0.085, 0.11, dx, 0.445, dz, C.orange);
        pushCyl(g, 0.026, 0.026, 0.08, 6, dx, 0.47, dz, C.steel);
      }
    }
    for (const dx of [-0.60, 0.58]) {
      pushBox(g, 0.060, 0.055, 0.84, dx, 0.435, 0, C.steelDark);
      pushBox(g, 0.08, 0.035, 0.62, dx, 0.470, 0, C.steel);
    }
    // new flat light signatures (front cool-white, rear red)
    pushBox(g, 0.035, 0.048, 0.86, 1.242, 0.305, 0, C.ledWhite);
    pushBox(g, 0.050, 0.040, 0.15, 1.228, 0.305, 0.49, C.amber);
    pushBox(g, 0.050, 0.040, 0.15, 1.228, 0.305, -0.49, C.amber);
    pushBox(g, 0.035, 0.046, 0.80, -1.176, 0.300, 0, C.ledRed);
    for (const dz of [-0.15, 0.15]) {
      pushCyl(g, 0.035, 0.035, 0.06, 8, 1.265, 0.255, dz, C.steel, { rx: PI / 2 });
      pushCyl(g, 0.035, 0.035, 0.06, 8, -1.185, 0.250, dz, C.orange, { rx: PI / 2 });
    }
    // camera/sensor masts at the rear; the existing AGV beacon lands on this
    pushBox(g, 0.065, 0.80, 0.065, -0.95, 0.78, 0, C.steelDark);
    pushBox(g, 0.16, 0.08, 0.16, -0.95, 1.18, 0, C.dark);
    pushCyl(g, 0.035, 0.035, 0.055, 8, -0.95, 1.245, 0, C.steel);
    // low-profile wheels, new track and aero hubs
    for (const wx of [-0.82, 0.82]) {
      for (const wz of [-0.61, 0.61]) {
        pushCyl(g, 0.158, 0.158, 0.16, 12, wx, 0.158, wz, C.rubber, { rx: PI / 2 });
        const outer = wz + Math.sign(wz) * 0.092;
        pushCyl(g, 0.090, 0.090, 0.022, 10, wx, 0.158, outer, C.steelDark, { rx: PI / 2 });
        pushCyl(g, 0.035, 0.035, 0.025, 8, wx, 0.158, outer + Math.sign(wz) * 0.01, C.steel, { rx: PI / 2 });
      }
    }
    // low roof sensor puck, forward camera bar and corner markers
    pushBox(g, 0.10, 0.055, 0.54, 0.78, 0.435, 0, C.dark);
    pushBox(g, 0.030, 0.035, 0.11, 0.842, 0.438, -0.19, C.ledWhite);
    pushBox(g, 0.030, 0.035, 0.11, 0.842, 0.438, 0.19, C.ledWhite);
    for (const dz of [-0.48, 0.48]) {
      pushBox(g, 0.15, 0.03, 0.10, 1.16, 0.39, dz, C.dark);
      pushBox(g, 0.05, 0.025, 0.06, 1.175, 0.392, dz, C.amber);
    }
    return mergeColored(g);
  }
  function agvLoadGeo() {
    const g = [];
    pushBox(g, 1.15, 0.14, 1.0, 0, 0.07, 0, C.wood);
    for (const dx of [-0.43, 0, 0.43]) for (const dz of [-0.34, 0.34]) {
      pushBox(g, 0.16, 0.055, 0.20, dx, 0.01, dz, C.woodDark);
    }
    pushBox(g, 0.95, 0.62, 0.86, 0, 0.45, 0, C.card);
    pushBox(g, 0.97, 0.1, 0.3, 0, 0.3, 0, C.woodDark);
    pushBox(g, 0.7, 0.06, 0.88, 0, 0.78, 0, C.card2);
    for (const dx of [-0.31, 0.31]) pushBox(g, 0.035, 0.64, 0.88, dx, 0.46, 0, 0xc7bca8);
    pushBox(g, 0.34, 0.03, 0.88, 0, 0.655, 0, 0xb3a68f);
    pushBox(g, 0.34, 0.03, 0.88, 0, 0.245, 0, 0xb3a68f);
    return mergeColored(g);
  }

  function buildAGVs(sg, parent) {
    const route = AX.agvRoute;
    const segs = [];
    let total = 0;
    for (let i = 0; i < route.length; i++) {
      const a = route[i];
      const b = route[(i + 1) % route.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      segs.push({ x0: a[0], z0: a[1], x1: b[0], z1: b[1], len: len, cum: total, h: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) });
      total += len;
    }
    S.route = { segs: segs, total: total };

    const bodyMat = vcMetal();
    const loadMat = vcMatte();
    const bodyGeo = agvBodyGeo();
    const loadGeo = agvLoadGeo();
    const mk = (geo, mat, n) => {
      const m = new T.InstancedMesh(geo, mat, n);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      parent.add(m);
      return m;
    };
    S.agvMesh.body = mk(bodyGeo, bodyMat, 4);
    S.agvMesh.load = mk(loadGeo, loadMat, 4);
    S.agvMesh.load.castShadow = false;

    // charger pedestal at the charge bay
    svBox(0.5, 1.5, 0.7, CHARGE_BAY.x + 1.7, 0.75, CHARGE_BAY.z, C.dark);
    svBox(0.02, 0.4, 0.5, CHARGE_BAY.x + 1.43, 1.1, CHARGE_BAY.z, 0x9fb6c2);
    addCylinder(sg, 0.06, 0.06, 1.0, 8, CHARGE_BAY.x + 1.7, 0.06, CHARGE_BAY.z - 0.5, MAT.rubber, { rotX: PI / 2 });
    addPlaneXZ(sg, 3.6, 2.6, CHARGE_BAY.x + 0.6, 0.014, CHARGE_BAY.z, MAT.hazard, {});
    svFlat(3.4, 2.4, CHARGE_BAY.x + 0.6, CHARGE_BAY.z, C.concrete, 0.008);
    addBoxBase(sg, 0.14, 0.9, 0.14, CHARGE_BAY.x - 1.2, 0, CHARGE_BAY.z - 1.0, MAT.yellow, {});

    for (let i = 0; i < 4; i++) {
      S.agv.push({
        dist: (i / 3) * total, yaw: 0, x: 0, z: 0, batt: 0.9 - i * 0.15,
        charging: i === 3, loaded: i !== 3, scl: 0.94 + lrng() * 0.1,
      });
      S.agvProxy.push(addPickProxy(parent, {
        kind: "agv", id: "AGV-0" + (i + 1), title: "电芯供料 AGV 0" + (i + 1) + " · CELL KIT AGV",
        zone: "Z01", anchor: { x: -60, y: 1.6, z: 0 },
      }, 2.6, 1.3, 1.5, 0, 1, 0));
    }
    poseAGVs(0);
  }

  function routeAt(dist) {
    const R = S.route;
    let d = dist % R.total;
    if (d < 0) d += R.total;
    let i = 0;
    while (i < R.segs.length - 1 && R.segs[i + 1].cum <= d) i++;
    const s = R.segs[i];
    const t = (d - s.cum) / (s.len || 1);
    return { x: s.x0 + (s.x1 - s.x0) * t, z: s.z0 + (s.z1 - s.z0) * t, h: s.h, i: i, rem: s.len * (1 - t) };
  }
  function angLerp(a, b, t) {
    let d = ((b - a + PI) % TAU + TAU) % TAU - PI;
    return a + d * t;
  }

  function poseAGVs(dt) {
    for (let i = 0; i < S.agv.length; i++) {
      const a = S.agv[i];
      const st = S.stations.agv;
      let speed = 1.4;
      if (st && st.state === "idle") speed *= 0.45;
      if (st && st.state === "down") speed = 0;
      if (a.charging) speed = 0;
      if (speed > 0) {
        const r = routeAt(a.dist + 2.0);
        // gentle deceleration into curves
        const slow = 0.5 + 0.5 * Math.min(1, r.rem / 3.0);
        a.dist += dt * SIM.speed * speed * slow;
        if (a.dist > S.route.total) a.dist -= S.route.total;
      }
      let x, z, h;
      if (a.charging) {
        x = CHARGE_BAY.x; z = CHARGE_BAY.z; h = 0;
      } else {
        const r = routeAt(a.dist);
        x = r.x; z = r.z; h = r.h;
      }
      const k = dt > 0 ? 1 - Math.exp(-dt * 6.5) : 1;
      a.yaw = dt > 0 ? angLerp(a.yaw, h, k) : h;
      a.x = x; a.z = z;
      setPart(S.agvMesh.body, i, x, 0, z, a.yaw);
      if (S.agvMesh.close) setPart(S.agvMesh.close, i, x, 0, z, a.yaw);
      if (a.loaded) setPartFull(S.agvMesh.load, i, x, 0.44, z, a.yaw, a.scl, a.scl, a.scl);
      else setPart(S.agvMesh.load, i, x, -50, z, 0, 0.0001);
      if (S.agvProxy[i]) S.agvProxy[i].position.set(x, 0.8, z);
      // battery drift
      a.batt = a.charging ? Math.min(1, a.batt + dt * 0.02) : Math.max(0.22, a.batt - dt * 0.007);
    }
    S.agvMesh.body.instanceMatrix.needsUpdate = true;
    S.agvMesh.load.instanceMatrix.needsUpdate = true;
    if (S.agvMesh.close) S.agvMesh.close.instanceMatrix.needsUpdate = true;
  }

  /* ==========================================================
     forklifts — compact counterbalance trucks
     ========================================================== */
  function forkliftBodyGeo() {
    const g = [];
    /* electric counterbalance truck: rounded orange lower hull,
       cream composite upper shell, graphite belly and new cab. */
    pushBox(g, 1.46, 0.10, 0.96, -0.28, 0.13, 0, C.steelDark);
    const hull = planGeo([
      [-1.04, -0.32], [-1.01, -0.46], [-0.84, -0.565], [0.16, -0.565],
      [0.40, -0.51], [0.50, -0.35], [0.50, 0.35], [0.40, 0.51],
      [0.16, 0.565], [-0.84, 0.565], [-1.01, 0.46], [-1.04, 0.32],
    ], 0.44, { baseY: 0.18, bevelSize: 0.045, bevelThickness: 0.045, bevelSegments: 2 });
    paintGeo(hull, C.orange);
    g.push(hull);
    const upper = planGeo([
      [-1.00, -0.27], [-0.98, -0.42], [-0.82, -0.51], [-0.12, -0.51],
      [0.14, -0.48], [0.32, -0.41], [0.41, -0.28], [0.41, 0.28],
      [0.32, 0.41], [0.14, 0.48], [-0.12, 0.51], [-0.82, 0.51],
      [-0.98, 0.42], [-1.00, 0.27],
    ], 0.60, { baseY: 0.52, bevelSize: 0.040, bevelThickness: 0.040, bevelSegments: 2 });
    paintGeo(upper, C.cream);
    g.push(upper);
    // graphite belt line and charging/status ports
    for (const sz of [-1, 1]) {
      pushBox(g, 0.90, 0.055, 0.030, -0.28, 0.84, sz * 0.562, C.dark);
      pushBox(g, 0.24, 0.12, 0.025, -0.74, 0.64, sz * 0.556, C.dark);
      pushBox(g, 0.070, 0.060, 0.018, -0.74, 0.64, sz * 0.571, C.orange);
      pushBox(g, 0.22, 0.050, 0.030, 0.16, 0.72, sz * 0.556, C.orange);
      pushBox(g, 0.26, 0.045, 0.020, 0.16, 0.72, sz * 0.570, C.ledWhite);
    }
    // operator platform, dash and compact seat
    pushBox(g, 0.90, 0.045, 0.86, -0.16, 1.125, 0, C.steelDark);
    pushBox(g, 0.24, 0.20, 0.78, 0.18, 1.19, 0, C.dark);
    pushBox(g, 0.022, 0.15, 0.38, 0.295, 1.34, -0.10, C.steelDark);
    pushBox(g, 0.016, 0.10, 0.30, 0.310, 1.35, -0.10, C.ledWhite);
    pushBox(g, 0.55, 0.03, 0.50, -0.18, 1.155, 0, C.dark);
    pushBox(g, 0.52, 0.17, 0.50, -0.18, 1.24, 0, C.dark);
    for (const sz of [-1, 1]) pushBox(g, 0.46, 0.10, 0.07, -0.18, 1.28, sz * 0.275, C.orange);
    pushBox(g, 0.14, 0.58, 0.48, -0.44, 1.48, 0, C.dark, { rz: 0.12 });
    pushBox(g, 0.12, 0.15, 0.32, -0.48, 1.80, 0, C.dark, { rz: 0.12 });
    pushBox(g, 0.035, 0.42, 0.20, -0.365, 1.50, 0, C.orange, { rz: 0.12 });
    // steering column and wheel
    pushRod(g, 0.20, 1.10, 0, 0.10, 1.46, 0, 0.028, 6, C.steelDark);
    const sw = new T.TorusGeometry(0.155, 0.023, 6, 18);
    sw.rotateY(PI / 2);
    sw.rotateZ(-0.18);
    sw.translate(0.085, 1.48, 0);
    paintGeo(sw, C.dark);
    g.push(sw);
    pushCyl(g, 0.045, 0.045, 0.06, 8, 0.060, 1.48, 0, C.steel, { rz: PI / 2 });

    /* panoramic open cab: graphite posts, sloped windshield and an
       aerodynamic white roof with integrated work lights. */
    for (const sz of [-1, 1]) {
      pushRod(g, 0.20, 1.08, sz * 0.445, 0.075, 2.20, sz * 0.415, 0.029, 6, C.steelDark);
      pushRod(g, -0.80, 1.08, sz * 0.445, -0.71, 2.20, sz * 0.415, 0.029, 6, C.steelDark);
    }
    const roofProf = [
      [-0.86, 2.17], [-0.80, 2.34], [-0.48, 2.43], [-0.05, 2.44],
      [0.18, 2.36], [0.33, 2.22], [0.22, 2.16], [-0.62, 2.14],
    ];
    const roof = profileGeo(roofProf, 0.94, { bevelSize: 0.030, bevelThickness: 0.035, bevelSegments: 2 });
    paintGeo(roof, C.cream);
    g.push(roof);
    pushBox(g, 0.08, 0.035, 0.86, -0.815, 2.295, 0, C.orange);
    pushBox(g, 0.13, 0.08, 0.74, 0.335, 2.185, 0, C.steelDark);
    for (const sz of [-0.27, 0.27]) {
      pushBox(g, 0.06, 0.065, 0.22, 0.405, 2.185, sz, C.steelDark);
      pushBox(g, 0.022, 0.045, 0.16, 0.438, 2.185, sz, C.ledWhite);
    }
    pushQuad(g, [
      [0.055, 2.185, -0.40], [0.055, 2.185, 0.40],
      [0.365, 1.14, 0.40], [0.365, 1.14, -0.40],
    ], C.dark, new T.Vector3(1, 0.34, 0));
    // roof sensor + beacon mast (the existing signal lands at y=2.62)
    pushBox(g, 0.075, 0.19, 0.075, -0.10, 2.535, 0, C.steelDark);
    pushBox(g, 0.19, 0.07, 0.19, -0.10, 2.455, 0, C.dark);
    pushBox(g, 0.13, 0.03, 0.13, -0.10, 2.635, 0, C.steel);
    pushBox(g, 0.16, 0.06, 0.16, -0.36, 2.47, 0.12, C.dark);
    pushBox(g, 0.06, 0.025, 0.06, -0.36, 2.51, 0.12, C.ledWhite);

    /* triplex-style mast: white outer channels, graphite inner rails,
       central lift ram, tilt rams and an orange top crosshead. */
    pushBox(g, 0.28, 0.54, 0.88, 0.52, 0.67, 0, C.steelDark);
    for (const sz of [-1, 1]) {
      pushBox(g, 0.13, 2.02, 0.16, 0.62, 1.32, sz * 0.42, C.cream);
      pushBox(g, 0.018, 1.84, 0.065, 0.688, 1.32, sz * 0.42, C.steelDark);
      pushBox(g, 0.075, 1.94, 0.080, 0.605, 1.30, sz * 0.255, C.steelDark);
      pushBox(g, 0.020, 0.42, 0.085, 0.692, 1.98, sz * 0.42, C.orange);
      pushRod(g, 0.30, 0.58, sz * 0.35, 0.60, 0.99, sz * 0.35, 0.028, 6, C.steel);
    }
    pushBox(g, 0.24, 0.15, 1.02, 0.62, 2.36, 0, C.orange);
    pushBox(g, 0.28, 0.17, 1.02, 0.62, 0.34, 0, C.steelDark);
    pushCyl(g, 0.055, 0.055, 1.92, 10, 0.62, 1.34, 0, C.steel);
    pushCyl(g, 0.07, 0.07, 0.18, 10, 0.62, 2.40, 0, C.dark);
    pushBox(g, 0.025, 0.09, 0.24, 0.706, 2.31, 0, C.steelDark);
    pushBox(g, 0.030, 0.05, 0.20, 0.719, 2.33, 0, C.ledWhite);

    /* lights and auxiliary sensors */
    for (const sz of [-1, 1]) {
      pushBox(g, 0.08, 0.10, 0.19, 0.512, 0.59, sz * 0.35, C.steelDark);
      pushBox(g, 0.035, 0.060, 0.15, 0.555, 0.59, sz * 0.35, C.ledWhite);
      pushBox(g, 0.07, 0.10, 0.19, -1.055, 0.50, sz * 0.36, C.steelDark);
      pushBox(g, 0.025, 0.060, 0.14, -1.095, 0.50, sz * 0.36, C.red);
      pushBox(g, 0.035, 0.09, 0.08, 0.10, 0.74, sz * 0.558, C.amber);
    }
    // rounded rear counterweight vents and reflective band
    for (const sz of [-0.24, 0, 0.24]) pushBox(g, 0.025, 0.18, 0.14, -1.060, 0.38, sz, C.steelDark);
    // wheel set: new wider stance, low-profile tyres and aero hub covers
    for (const sz of [-0.64, 0.64]) {
      pushCyl(g, 0.30, 0.30, 0.20, 12, 0.50, 0.30, sz, C.rubber, { rx: PI / 2 });
      pushCyl(g, 0.17, 0.17, 0.022, 12, 0.50, 0.30, sz + Math.sign(sz) * 0.112, C.steelDark, { rx: PI / 2 });
      pushCyl(g, 0.065, 0.065, 0.028, 10, 0.50, 0.30, sz + Math.sign(sz) * 0.124, C.steel, { rx: PI / 2 });
    }
    for (const sz of [-0.58, 0.58]) {
      pushCyl(g, 0.24, 0.24, 0.18, 10, -0.62, 0.24, sz, C.rubber, { rx: PI / 2 });
      pushCyl(g, 0.135, 0.135, 0.022, 10, -0.62, 0.24, sz + Math.sign(sz) * 0.102, C.steelDark, { rx: PI / 2 });
      pushCyl(g, 0.050, 0.050, 0.026, 8, -0.62, 0.24, sz + Math.sign(sz) * 0.114, C.steel, { rx: PI / 2 });
    }
    return mergeColored(g);
  }
  function forkliftForkGeo() {
    const g = [];
    // compact side-shift carriage + load backrest frame
    pushBox(g, 0.16, 0.70, 0.94, 0, 0.32, 0, C.dark);
    pushBox(g, 0.10, 0.86, 0.90, 0.105, 0.38, 0, C.steelDark);
    for (const sz of [-0.42, 0.42]) {
      pushBox(g, 0.075, 0.96, 0.075, 0.13, 0.90, sz, C.steelDark);
      pushBox(g, 0.075, 0.14, 0.10, 0.13, 0.44, sz, C.orange);
    }
    pushBox(g, 0.085, 0.085, 0.94, 0.13, 1.37, 0, C.orange);
    pushBox(g, 0.055, 0.48, 0.72, 0.13, 0.92, 0, C.cream);
    // new forged forks with polished wear strips and orange heels
    for (const sz of [-0.30, 0.30]) {
      pushBox(g, 1.13, 0.075, 0.15, 0.615, 0.040, sz, C.steelDark);
      pushBox(g, 0.70, 0.018, 0.11, 0.80, 0.080, sz, C.steel);
      pushBox(g, 0.16, 0.075, 0.16, 0.055, 0.040, sz, C.steelDark);
      pushBox(g, 0.035, 0.085, 0.17, 0.07, 0.040, sz, C.orange);
      pushBox(g, 0.10, 0.022, 0.10, 1.20, 0.025, sz, C.steel);
    }
    pushBox(g, 0.9, 0.13, 0.92, 0.66, 0.15, 0, C.wood);
    pushBox(g, 0.78, 0.52, 0.74, 0.66, 0.48, 0, C.card);
    for (const dz of [-0.28, 0.28]) pushBox(g, 0.80, 0.54, 0.035, 0.66, 0.48, dz, 0xc7bca8);
    pushBox(g, 0.28, 0.03, 0.76, 0.66, 0.52, 0, 0xb3a68f);
    return mergeColored(g);
  }

  function buildForklifts(sg, parent) {
    const bodyMat = vcMetal();
    const forkMat = vcMatte();
    const mk = (geo, mat) => {
      const m = new T.InstancedMesh(geo, mat, 2);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      parent.add(m);
      return m;
    };
    S.forkMesh.body = mk(forkliftBodyGeo(), bodyMat);
    S.forkMesh.fork = mk(forkliftForkGeo(), forkMat);
    S.forkMesh.fork.castShadow = false;
    S.fork.push({
      mode: "x", // travels along x (central gap lane)
      x0: -68.0, x1: -51.5, z: -6.7, t: 0.2, dir: 1, turn: 0,
      period: 30.0, lift: 0.9, yaw: PI / 2,
    });
    S.fork.push({
      mode: "z", // east dispatch lane
      z0: 27.0, z1: 13.0, x: -49.2, t: 0.6, dir: 1, turn: 0,
      period: 26.0, lift: 0.6, yaw: 0,
    });
    poseForklifts(0);
  }

  /* ==========================================================
     3.0 cell-kit staging
     - inbound/staging: cell stillages alternate with cartons
     - material buffer at the rack-end conveyor
     - Z01 AGV feed pad in the central cross aisle (clear of z=±3)
     - Z05 north-edge transfer: ground stillages on a staging pad
       (z 0.55..1.95) + an overhead gantry whose legs sit at z 2.05/3.95
       and whose deck (y=2.67) carries two more stillages.  The z=3 AGV
       lane passes under the deck with 2.34 m clearance; no post or pad
       enters the AGV envelope (z 2.3..3.7).
     ========================================================== */
  function buildCellStaging(sg, parent) {
    const items = [];
    const addStillage = (x, z, y, s, ry) => {
      const sc = s === undefined ? 1 : s;
      items.push({ x: x, y: y || 0, z: z, ry: ry || 0, sx: sc, sy: sc, sz: sc });
    };
    /* inbound doors: replace the old second/third carton rows */
    addStillage(-71.2, -18.5, 0, 1, 0);
    addStillage(-69.8, -21.5, 0, 1, 0);
    addStillage(-71.2, 21.5, 0, 1, 0);
    addStillage(-69.8, 18.5, 0, 1, 0);
    /* rack-end material buffer */
    addStillage(-49.95, 29.95, 0, 1, 0);
    addStillage(-48.05, 29.95, 0, 1, 0);
    /* Z01 AGV feed staging, central cross aisle */
    addStillage(-53.4, 6.0, 0, 1, 0);
    addStillage(-51.9, 6.0, 0, 1, 0);
    addStillage(-52.65, 4.7, 0, 1, 0);
    /* Z05 north-edge staging pad (just north of the z=3 AGV lane) */
    addStillage(2.9, 1.35, 0, 1, 0);
    addStillage(4.9, 1.35, 0, 1, 0);
    addStillage(6.9, 1.35, 0, 1, 0);
    /* stillages on the transfer gantry deck over the AGV lane */
    addStillage(3.35, 3.0, Z05_KIT_STAGE.deckY, 0.86, 0);
    addStillage(6.65, 3.0, Z05_KIT_STAGE.deckY, 0.86, 0);
    addInstanced(sg, cellStillageGeo(), vcDetailMat(), items, { cast: true, receive: true });

    /* --- Z01 AGV feed pad + sign posts --- */
    const ax0 = Z01_AGV_STAGE.x0, ax1 = Z01_AGV_STAGE.x1;
    const az0 = Z01_AGV_STAGE.z0, az1 = Z01_AGV_STAGE.z1;
    svFlat(ax1 - ax0, az1 - az0, (ax0 + ax1) / 2, (az0 + az1) / 2, 0x3b4043, 0.004);
    addPlaneXZ(sg, ax1 - ax0, 0.10, (ax0 + ax1) / 2, 0.017, az0 + 0.03, MAT.hazard, {});
    addPlaneXZ(sg, ax1 - ax0, 0.08, (ax0 + ax1) / 2, 0.017, az1 - 0.02, MAT.orange, {});
    addPlaneXZ(sg, 0.08, az1 - az0, ax0 + 0.02, 0.017, (az0 + az1) / 2, MAT.orange, {});
    addPlaneXZ(sg, 0.08, az1 - az0, ax1 - 0.02, 0.017, (az0 + az1) / 2, MAT.orange, {});
    for (const sx of [-53.55, -51.65]) {
      addBox(sg, 0.10, 2.85, 0.10, sx, 1.425, 7.51, MAT.steelDark, { cast: true });
      addBox(sg, 0.28, 0.08, 0.28, sx, 0.04, 7.51, MAT.yellow, { cast: false });
      addBox(sg, 0.14, 0.22, 0.14, sx, 0.48, 7.51, MAT.hazard, { cast: false });
    }
    addBox(sg, 2.10, 0.06, 0.08, -52.6, 2.86, 7.51, MAT.steelDark, { cast: false });

    /* --- Z05 cell-kit transfer gantry over the z=3 AGV lane --- */
    const gx0 = Z05_KIT_STAGE.x0, gx1 = Z05_KIT_STAGE.x1;
    const gz0 = Z05_KIT_STAGE.z0, gz1 = Z05_KIT_STAGE.z1;
    const gcy = 3.0;
    for (const px of [2.15, 7.85]) {
      for (const pz of [2.05, 3.95]) {
        addBox(sg, 0.16, 2.58, 0.16, px, 1.29, pz, MAT.steelDark, { cast: true });
        addBox(sg, 0.26, 0.08, 0.26, px, 0.04, pz, MAT.yellow, { cast: false });
        addBox(sg, 0.21, 0.28, 0.21, px, 0.66, pz, MAT.hazard, { cast: false });
        addBox(sg, 0.17, 0.16, 0.17, px, 2.40, pz, MAT.orange, { cast: false });
      }
    }
    for (const pz of [2.05, 3.95]) {
      addBox(sg, 5.92, 0.18, 0.16, 5.0, 2.42, pz, MAT.steelDark, { cast: true });
    }
    for (const px of [2.15, 5.0, 7.85]) {
      addBox(sg, 0.16, 0.18, 1.90, px, 2.42, gcy, MAT.steelDark, { cast: true });
    }
    addBox(sg, 5.90, 0.16, 1.86, 5.0, 2.59, gcy, MAT.steelDark, { cast: true });
    for (const pz of [2.09, 3.91]) {
      addBox(sg, 5.80, 0.07, 0.06, 5.0, 2.72, pz, MAT.yellow, { cast: false });
      addBox(sg, 4.80, 0.035, 0.028, 5.0, 2.34, pz + (pz > 3 ? 0.055 : -0.055), MAT.ledAmber, { cast: false, receive: false });
    }
    /* clearance stripe on the lane-facing beams */
    addBox(sg, 5.60, 0.055, 0.045, 5.0, 2.37, 2.14, MAT.hazard, { cast: false });
    addBox(sg, 5.60, 0.055, 0.045, 5.0, 2.37, 3.86, MAT.hazard, { cast: false });
    /* sign frame on both gantry faces (sign planes are in buildSignAtlas) */
    for (const pz of [2.07, 3.93]) {
      for (const px of [4.0, 6.0]) {
        addBox(sg, 0.06, 0.78, 0.06, px, 3.06, pz, MAT.steelDark, { cast: true });
      }
      addBox(sg, 2.10, 0.06, 0.08, 5.0, 3.43, pz, MAT.steelDark, { cast: false });
      addBox(sg, 2.10, 0.06, 0.08, 5.0, 2.80, pz, MAT.steelDark, { cast: false });
    }
    addBox(sg, 0.32, 0.48, 0.20, 2.15, 1.82, 4.00, MAT.steelDark, { cast: true });
    svBox(0.24, 0.22, 0.02, 2.15, 1.92, 4.108, 0x9fb6c2);
    svBox(0.18, 0.035, 0.02, 2.15, 1.80, 4.108, C.orange);
    addBox(sg, 0.10, 0.065, 0.10, 2.15, 2.08, 4.00, MAT.ledWhite, { cast: false, receive: false });

    /* Z05 ground staging pad, north of the lane; edge at z=1.98 keeps
       a 0.32 m gap to the AGV envelope (z=2.3). */
    svFlat(5.9, 1.42, 5.0, 1.24, 0x3b4043, 0.004);
    addPlaneXZ(sg, 5.9, 0.10, 5.0, 0.017, 1.96, MAT.hazard, {});
    addPlaneXZ(sg, 5.9, 0.08, 5.0, 0.017, 0.56, MAT.orange, {});
    addPlaneXZ(sg, 0.08, 1.40, 2.08, 0.017, 1.24, MAT.orange, {});
    addPlaneXZ(sg, 0.08, 1.40, 7.92, 0.017, 1.24, MAT.orange, {});
    /* three painted chevrons pointing at the Z05 line */
    for (let k = 0; k < 3; k++) {
      svFlat(0.42, 0.10, 3.6 + k * 0.7, 2.07, C.amber, 0.018);
      svFlat(0.42, 0.10, 5.6 + k * 0.7, 2.07, C.amber, 0.018);
    }
  }

  function poseForklifts(dt) {
    for (let i = 0; i < 2; i++) {
      const f = S.fork[i];
      const st = S.stations.asrs[0];
      let spd = 1;
      if (st && st.state === "idle") spd = 0.5;
      if (st && st.state === "down") spd = 0;
      f.t += (dt * SIM.speed * spd) / f.period;
      if (f.t >= 1) f.t -= 1;
      const t = f.t;
      let x, z, yaw;
      // 0..0.38 travel A->B, 0.38..0.5 turn, 0.5..0.88 travel B->A, 0.88..1 turn
      if (t < 0.38) {
        const k = smooth01(t / 0.38);
        if (f.mode === "x") { x = lerp(f.x0, f.x1, k); z = f.z; yaw = 0; }
        else { x = f.x; z = lerp(f.z0, f.z1, k); yaw = PI / 2; }
      } else if (t < 0.5) {
        const k = (t - 0.38) / 0.12;
        const base = f.mode === "x" ? 0 : PI / 2;
        yaw = base + PI * smooth01(k);
        if (f.mode === "x") { x = f.x1; z = f.z; } else { x = f.x; z = f.z1; }
      } else if (t < 0.88) {
        const k = smooth01((t - 0.5) / 0.38);
        if (f.mode === "x") { x = lerp(f.x1, f.x0, k); z = f.z; yaw = PI; }
        else { x = f.x; z = lerp(f.z1, f.z0, k); yaw = -PI / 2; }
      } else {
        const k = (t - 0.88) / 0.12;
        const base = f.mode === "x" ? PI : -PI / 2;
        yaw = base + PI * smooth01(k);
        if (f.mode === "x") { x = f.x0; z = f.z; } else { x = f.x; z = f.z0; }
      }
      // fork lift bob
      f.lift = 0.45 + 0.9 * (0.5 + 0.5 * Math.sin(SIM.t * 0.45 + i * 2.3));
      f.x = x; f.z = z; f.yaw = yaw;
      setPart(S.forkMesh.body, i, x, 0, z, yaw);
      // fork assembly: local mast at x=0.62, lifts along y
      const mx = x + 0.62 * Math.cos(yaw);
      const mz = z - 0.62 * Math.sin(yaw);
      setPart(S.forkMesh.fork, i, mx, f.lift, mz, yaw);
      if (S.forkMesh.closeBody) {
        setPart(S.forkMesh.closeBody, i, x, 0, z, yaw);
        setPart(S.forkMesh.closeFork, i, mx, f.lift, mz, yaw);
      }
    }
    S.forkMesh.body.instanceMatrix.needsUpdate = true;
    S.forkMesh.fork.instanceMatrix.needsUpdate = true;
    if (S.forkMesh.closeBody) {
      S.forkMesh.closeBody.instanceMatrix.needsUpdate = true;
      S.forkMesh.closeFork.instanceMatrix.needsUpdate = true;
    }
  }

  /* ==========================================================
     2.0 CLOSE-DETAIL GEOMETRY — moving plant
     The close groups are filled after the legacy static merge, then
     merged themselves.  Their meshes are instanced for all moving
     assets so the originals' animation loops stay untouched.
     ========================================================== */

  /* Stacker-crane mast service side: ladder, energy chain, cable
     bundle, guide rail, limit flags and a service point.  The carriage
     runs in the central envelope, so mast detail sits on the outer
     faces of the 0.9 x 1.0 m mast. */
  function craneBridgeDetailGeo() {
    const g = [];
    // maintenance ladder on the -x side (outside the carriage envelope)
    for (const lz of [-0.27, 0.27]) pushBox(g, 0.035, 19.3, 0.035, -0.71, 11.25, lz, C.steelDark);
    for (let y = 1.55; y < 20.9; y += 0.62) pushBox(g, 0.035, 0.035, 0.56, -0.71, y, 0, C.steel);
    for (const y of [2.8, 6.8, 10.8, 14.8, 18.8]) {
      pushBox(g, 0.50, 0.05, 0.06, -0.44, y, -0.30, C.steelDark);
      pushBox(g, 0.50, 0.05, 0.06, -0.44, y, 0.30, C.steelDark);
    }
    // vertical energy chain + travelling cable bundle on the -z face
    // (kept opposite the glazed operator pod)
    for (let i = 0; i < 28; i++) {
      const y = 1.55 + i * 0.67;
      pushBox(g, 0.16, 0.30, 0.09, 0.30, y, -0.875, i % 2 ? C.steelDark : C.steel);
      if (i % 5 === 0) pushBox(g, 0.22, 0.08, 0.38, 0.30, y, -0.68, C.steelDark);
    }
    pushRod(g, 0.53, 1.35, -0.90, 0.53, 20.25, -0.90, 0.024, 5, C.dark);
    pushRod(g, 0.44, 1.35, -0.91, 0.44, 20.25, -0.91, 0.016, 5, 0x8b7046);
    pushRod(g, -0.20, 1.35, -0.84, -0.20, 20.8, -0.84, 0.018, 5, C.steelDark);
    // guide rail / limit flags on the +x face
    pushBox(g, 0.06, 18.9, 0.12, 0.72, 10.9, -0.08, C.steelDark);
    for (const y of [2.1, 6.4, 11.1, 15.8, 20.2]) {
      pushBox(g, 0.09, 0.20, 0.34, 0.77, y, -0.12, C.yellow);
      pushBox(g, 0.07, 0.12, 0.10, 0.77, y - 0.30, -0.12, C.dark);
      pushBox(g, 0.03, 0.05, 0.05, 0.83, y - 0.30, -0.12, C.amber);
    }
    // top loop of the energy chain into the new top drive
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      pushBox(g, 0.16, 0.09, 0.15, 0.08 + t * 0.40, 21.28 + Math.sin(t * PI) * 0.18, -0.875, i % 2 ? C.steel : C.steelDark);
    }
    pushBox(g, 0.44, 0.08, 0.18, 0.28, 21.28, -0.70, C.steelDark);
    pushBox(g, 0.30, 0.11, 0.30, -0.20, 21.18, -0.80, C.orange);
    // service box + fire extinguisher at the base
    pushBox(g, 0.32, 0.46, 0.15, 0.20, 0.86, -0.87, C.dark);
    pushBox(g, 0.20, 0.13, 0.016, 0.20, 0.97, -0.956, 0x9fb6c2);
    pushBox(g, 0.18, 0.045, 0.03, 0.20, 0.78, -0.95, C.orange);
    pushCyl(g, 0.10, 0.10, 0.40, 10, 0.30, 0.44, 0.78, C.red);
    pushBox(g, 0.06, 0.07, 0.06, 0.30, 0.69, 0.78, C.dark);
    // mast-mounted work light and service beacon
    pushBox(g, 0.12, 0.10, 0.16, -0.42, 3.0, 0.34, C.dark);
    pushBox(g, 0.025, 0.06, 0.12, -0.49, 3.0, 0.34, C.ledWhite);
    pushBox(g, 0.07, 0.07, 0.07, 0.25, 2.7, -0.54, C.amber);
    return mergeColored(g);
  }

  function craneCarriageDetailGeo() {
    const g = [];
    // guide rollers at the four mast corners
    for (const sx of [-0.57, 0.57]) for (const sz of [-0.65, 0.65]) {
      pushBox(g, 0.16, 0.26, 0.14, sx, 0.08, sz, C.steelDark);
      pushCyl(g, 0.070, 0.070, 0.10, 8, sx, 0.14, sz, C.steel, { rz: PI / 2 });
      pushBox(g, 0.12, 0.08, 0.12, sx, -0.14, sz, C.orange);
    }
    // safety gear, slack-rope switch and load-sensing beam under the deck
    pushBox(g, 0.19, 0.30, 0.14, 0.56, -0.14, 0.20, C.yellow);
    pushBox(g, 0.19, 0.30, 0.14, 0.56, -0.14, -0.20, C.dark);
    pushBox(g, 0.16, 0.10, 0.18, -0.56, 0.02, 0.20, C.dark);
    pushBox(g, 1.10, 0.08, 0.12, 0, -0.24, 0.56, C.steelDark);
    for (const sx of [-0.34, 0, 0.34]) {
      pushBox(g, 0.10, 0.10, 0.06, sx, -0.24, 0.64, C.dark);
      pushBox(g, 0.04, 0.04, 0.025, sx, -0.24, 0.68, C.amber);
    }
    // chain anchors / load pins
    for (const sz of [-0.38, 0.38]) {
      pushBox(g, 0.12, 0.18, 0.12, 0, -0.17, sz, C.steel);
      pushCyl(g, 0.06, 0.06, 0.10, 8, 0.22, 0.08, sz, C.galv, { rx: PI / 2 });
    }
    // service rail and sensor bar around the new glazed pod roof
    pushRod(g, 0.44, 1.88, 0.62, 0.44, 1.88, 1.30, 0.022, 5, C.steelDark);
    pushRod(g, -0.44, 1.88, 0.62, -0.44, 1.88, 1.30, 0.022, 5, C.steelDark);
    pushRod(g, -0.44, 1.88, 1.30, 0.44, 1.88, 1.30, 0.022, 5, C.steelDark);
    for (const sx of [-0.44, 0.44]) {
      pushRod(g, sx, 1.80, 0.62, sx, 1.88, 0.62, 0.018, 5, C.orange);
      pushRod(g, sx, 1.80, 1.30, sx, 1.88, 1.30, 0.018, 5, C.orange);
    }
    pushBox(g, 0.46, 0.07, 0.08, 0, 1.80, 1.33, C.steelDark);
    pushBox(g, 0.34, 0.030, 0.025, 0, 1.80, 1.375, C.amber);
    for (const sx of [-0.30, 0.30]) {
      pushBox(g, 0.14, 0.06, 0.14, sx, 1.82, 1.14, C.dark);
      pushCyl(g, 0.037, 0.037, 0.05, 8, sx, 1.87, 1.14, C.steel);
      pushBox(g, 0.08, 0.04, 0.06, sx, 1.81, 0.66, C.amber);
    }
    // flush door handles and a wiper on the pod glazing
    for (const sx of [-0.47, 0.47]) {
      pushBox(g, 0.028, 0.12, 0.24, sx, 1.18, 1.02, C.steelDark);
      pushBox(g, 0.018, 0.035, 0.16, sx + Math.sign(sx) * 0.018, 1.20, 1.02, C.steel);
    }
    pushRod(g, -0.24, 1.18, 1.395, 0.25, 1.47, 1.395, 0.012, 5, C.steelDark);
    // hanging control hoses.
    pushRod(g, 0.34, -0.14, -0.70, 0.38, -0.58, -0.52, 0.022, 5, C.rubber);
    pushRod(g, 0.34, -0.14, -0.70, 0.32, -0.46, -0.36, 0.014, 5, C.orange);
    pushBox(g, 0.28, 0.28, 0.16, 0.34, -0.78, -0.36, C.dark);
    pushBox(g, 0.14, 0.06, 0.04, 0.34, -0.14, -0.74, C.amber);
    return mergeColored(g);
  }

  function craneForkDetailGeo() {
    const g = [];
    for (const sz of [-0.32, 0.32]) {
      // telescopic rail sections + fork tip wear strips
      pushBox(g, 0.50, 0.035, 0.08, 0.00, -0.18, sz, C.steel);
      pushBox(g, 0.40, 0.030, 0.07, 0.34, -0.18, sz, C.galv);
      pushBox(g, 0.07, 0.12, 0.19, 1.30, -0.13, sz, C.yellow);
      pushBox(g, 0.04, 0.04, 0.19, 1.34, -0.19, sz, 0x1c1f22);
      pushBox(g, 0.11, 0.035, 0.19, 0.22, -0.065, sz, C.steelDark);
    }
    // pallet stop / centring finger and fork-level photoeye
    for (const sz of [-0.54, 0.54]) {
      pushBox(g, 0.10, 0.30, 0.06, 0.34, 0.08, sz, C.yellow);
      pushBox(g, 0.18, 0.08, 0.05, 0.58, -0.04, sz, C.dark);
    }
    pushBox(g, 0.07, 0.06, 0.56, 0.68, -0.24, 0, C.dark);
    pushBox(g, 0.035, 0.035, 0.20, 0.84, -0.24, 0.25, C.amber);
    pushBox(g, 0.035, 0.035, 0.20, 0.84, -0.24, -0.25, C.steelDark);
    return mergeColored(g);
  }

  function agvDetailGeo() {
    const g = [];
    // front corner safety scanners + bumper bands
    for (const sz of [-0.42, 0.42]) {
      pushBox(g, 0.13, 0.14, 0.16, 1.15, 0.34, sz, C.steelDark);
      pushCyl(g, 0.062, 0.062, 0.11, 10, 1.20, 0.35, sz, C.dark, { rz: PI / 2 });
      pushCyl(g, 0.030, 0.030, 0.12, 8, 1.215, 0.35, sz, C.steel, { rz: PI / 2 });
      pushBox(g, 0.035, 0.045, 0.16, 1.265, 0.30, sz, C.steelDark);
    }
    // compact forward camera bar on the nose shoulder
    pushBox(g, 0.10, 0.085, 0.34, 1.16, 0.385, 0, C.dark);
    for (const sz of [-0.13, 0.13]) pushCyl(g, 0.032, 0.032, 0.06, 8, 1.215, 0.385, sz, C.steel, { rz: PI / 2 });
    // corner LiDAR pucks ahead of the load envelope and at the mast head
    for (const sz of [-0.25, 0.25]) {
      pushCyl(g, 0.050, 0.060, 0.06, 10, 0.80, 0.445, sz, C.dark);
      pushCyl(g, 0.030, 0.030, 0.045, 8, 0.80, 0.495, sz, C.steel);
    }
    pushBox(g, 0.10, 0.10, 0.10, -0.95, 1.16, 0.0, C.dark);
    pushCyl(g, 0.045, 0.045, 0.055, 8, -0.95, 0.83, 0.0, C.steel, { rz: PI / 2 });
    // side scanner pods and slim marker bars
    for (const sz of [-1, 1]) {
      pushBox(g, 0.24, 0.10, 0.035, -0.65, 0.34, sz * 0.556, C.steelDark);
      pushCyl(g, 0.040, 0.040, 0.05, 8, -0.65, 0.34, sz * 0.575, C.dark, { rx: PI / 2 });
      pushBox(g, 0.50, 0.032, 0.022, -0.15, 0.29, sz * 0.558, C.amber);
      pushBox(g, 0.18, 0.055, 0.022, 0.52, 0.285, sz * 0.558, C.steelDark);
    }
    // load cradle photoeyes and pallet guides (outside the pallet envelope)
    for (const sz of [-0.56, 0.56]) {
      for (const dx of [-0.46, 0.38]) {
        pushBox(g, 0.11, 0.06, 0.10, dx, 0.478, sz, C.dark);
        pushBox(g, 0.035, 0.030, 0.06, dx, 0.515, sz, C.amber);
      }
      pushBox(g, 0.62, 0.040, 0.050, -0.05, 0.485, sz + Math.sign(sz) * 0.012, C.steel);
    }
    // rear charging contacts and robot-docking sensor
    for (const sz of [-0.22, 0.22]) {
      pushBox(g, 0.06, 0.13, 0.20, -1.195, 0.29, sz, C.orange);
      pushBox(g, 0.025, 0.05, 0.13, -1.232, 0.29, sz, C.amber);
    }
    pushBox(g, 0.045, 0.09, 0.28, -1.20, 0.32, 0, C.steelDark);
    pushBox(g, 0.020, 0.045, 0.12, -1.23, 0.34, 0, C.ledWhite);
    // wheel arch lips and service/battery panel
    for (const sx of [-0.82, 0.82]) {
      for (const sz of [-0.69, 0.69]) {
        pushBox(g, 0.42, 0.07, 0.050, sx, 0.30, sz, C.steelDark);
        pushBox(g, 0.30, 0.050, 0.030, sx, 0.31, sz + Math.sign(sz) * 0.018, C.orange);
      }
    }
    for (const sz of [-1, 1]) {
      pushBox(g, 0.24, 0.17, 0.028, 0.14, 0.30, sz * 0.552, C.dark);
      pushBox(g, 0.15, 0.045, 0.018, 0.13, 0.33, sz * 0.568, 0x9fb6c2);
      pushBox(g, 0.055, 0.035, 0.018, 0.19, 0.27, sz * 0.568, C.amber);
    }
    // box-side carrying brackets
    for (const sx of [-0.56, 0.56]) pushBox(g, 0.09, 0.15, 0.045, sx, 0.44, -0.60, C.steelDark);
    return mergeColored(g);
  }

  function forkliftDetailGeo() {
    const g = [];
    // roof strobe collar for the existing signal beacon
    pushCyl(g, 0.046, 0.046, 0.060, 10, -0.10, 2.585, 0, C.amber);
    // rear work lights on the aero canopy
    pushBox(g, 0.20, 0.060, 0.16, -0.78, 2.30, 0, C.steelDark);
    for (const sz of [-0.24, 0.24]) pushBox(g, 0.040, 0.040, 0.10, -0.885, 2.30, sz, C.ledWhite);
    // camera-wing mirrors on the rear posts
    for (const sz of [-1, 1]) {
      pushRod(g, -0.66, 2.14, sz * 0.44, -0.82, 2.06, sz * 0.58, 0.018, 5, C.dark);
      pushBox(g, 0.07, 0.15, 0.16, -0.84, 2.04, sz * 0.60, C.steelDark);
      pushBox(g, 0.025, 0.09, 0.11, -0.875, 2.04, sz * 0.607, C.steel);
      pushBox(g, 0.012, 0.045, 0.07, -0.895, 2.06, sz * 0.607, C.ledWhite);
    }
    // rear grab rail, counterweight vents and service lights
    pushRod(g, -1.015, 1.02, -0.30, -1.015, 1.02, 0.30, 0.025, 6, C.steel);
    for (const sz of [-1, 1]) {
      pushRod(g, -1.015, 1.02, sz * 0.30, -0.95, 0.92, sz * 0.30, 0.025, 6, C.steel);
      pushBox(g, 0.055, 0.10, 0.22, -1.045, 0.80, sz * 0.32, C.red);
      pushBox(g, 0.030, 0.18, 0.11, -1.030, 0.73, sz * 0.24, C.steelDark);
      pushBox(g, 0.10, 0.05, 0.16, -1.075, 0.44, sz * 0.24, C.amber);
    }
    // triplex mast chains, hoses and guide hardware
    for (const sz of [-0.20, 0.20]) {
      pushRod(g, 0.698, 0.38, sz, 0.698, 2.30, sz, 0.018, 5, C.steelDark);
      pushRod(g, 0.710, 0.38, sz, 0.710, 2.30, sz, 0.008, 5, C.steel);
      for (let y = 0.78; y < 2.2; y += 0.56) pushBox(g, 0.052, 0.20, 0.06, 0.70, y, sz, C.steel);
      pushCyl(g, 0.052, 0.052, 0.075, 10, 0.70, 2.30, sz, C.dark, { rx: PI / 2 });
    }
    for (const sz of [-0.505, 0.505]) {
      pushRod(g, 0.56, 0.38, sz, 0.56, 2.20, sz, 0.018, 5, C.rubber);
      pushRod(g, 0.48, 0.38, sz, 0.48, 2.10, sz, 0.012, 5, C.orange);
      pushBox(g, 0.08, 0.08, 0.08, 0.52, 0.58, sz, C.steelDark);
    }
    pushBox(g, 0.20, 0.08, 0.22, 0.70, 2.34, 0, C.steelDark);
    pushBox(g, 0.035, 0.05, 0.16, 0.805, 2.34, 0, C.ledWhite);
    // entry steps and side details
    for (const sz of [-1, 1]) {
      pushBox(g, 0.36, 0.055, 0.22, -0.12, 0.18, sz * 0.62, C.steelDark);
      pushBox(g, 0.24, 0.035, 0.16, -0.12, 0.24, sz * 0.62, C.steel);
      pushBox(g, 0.16, 0.05, 0.10, -0.55, 0.24, sz * 0.62, C.steelDark);
      pushBox(g, 0.055, 0.045, 0.14, -0.74, 0.80, sz * 0.558, C.amber);
      pushBox(g, 0.055, 0.045, 0.14, 0.22, 0.88, sz * 0.55, C.amber);
    }
    return mergeColored(g);
  }

  function forkliftForkDetailGeo() {
    const g = [];
    // load backrest grid
    for (const sz of [-0.36, -0.12, 0.12, 0.36]) pushBox(g, 0.035, 1.00, 0.035, 0.12, 0.87, sz, C.steelDark);
    for (const y of [0.48, 0.78, 1.08, 1.35]) pushBox(g, 0.035, 0.035, 0.82, 0.12, y, 0, C.steelDark);
    // lift chains and chain rollers
    for (const sz of [-0.42, 0.42]) {
      pushRod(g, 0.06, 0.12, sz, 0.06, 1.32, sz, 0.022, 5, C.steel);
      pushCyl(g, 0.05, 0.05, 0.08, 8, 0.06, 1.38, sz, C.dark, { rx: PI / 2 });
    }
    // fork tips and fork-level sensors
    for (const sz of [-0.30, 0.30]) {
      pushBox(g, 0.08, 0.045, 0.16, 1.20, 0.055, sz, C.steelDark);
      pushBox(g, 0.035, 0.028, 0.10, 1.25, 0.055, sz, C.amber);
    }
    pushBox(g, 0.055, 0.06, 0.74, 0.20, 1.32, 0, C.steelDark);
    for (const sz of [-0.25, 0.25]) pushBox(g, 0.030, 0.035, 0.10, 0.20, 1.36, sz, C.amber);
    pushBox(g, 0.10, 0.08, 0.68, 0.02, 0.13, 0, C.steelDark);
    pushBox(g, 0.045, 0.05, 0.20, 0.70, -0.01, 0.0, C.amber);
    return mergeColored(g);
  }

  /* ==========================================================
     2.0 CLOSE GROUPS — moving plant
     ========================================================== */
  function buildCraneClose(parent) {
    const g = detailCloseGroup(parent, "lg-close-cranes", 100, ["z01", "cell-store", "crane", "energy-chain", "ev-sedan"]);
    g.position.x = AISLE_X[1];
    S.craneMesh.closeBridge = addInstancedDetail(g, craneBridgeDetailGeo(), vcDetailMat(), 3, "lg-close-crane-mast");
    S.craneMesh.closeCarriage = addInstancedDetail(g, craneCarriageDetailGeo(), vcDetailMat(), 3, "lg-close-crane-carriage");
    S.craneMesh.closeFork = addInstancedDetail(g, craneForkDetailGeo(), vcDetailMat(), 3, "lg-close-crane-fork");
    S.close.cranes = g;
    mergeStatic(g);
  }

  function buildAgvClose(parent) {
    const g = detailCloseGroup(parent, "lg-close-agv-fleet", 170, ["z01", "cell-store", "agv", "sensors", "ev-sedan"]);
    S.agvMesh.close = addInstancedDetail(g, agvDetailGeo(), vcDetailMat(), 4, "lg-close-agv-body");
    S.close.agv = g;
    mergeStatic(g);
  }

  function buildForkliftClose(parent) {
    const g = detailCloseGroup(parent, "lg-close-forklift-fleet", 170, ["z01", "cell-store", "forklift", "sensors", "ev-sedan"]);
    S.forkMesh.closeBody = addInstancedDetail(g, forkliftDetailGeo(), vcDetailMat(), 2, "lg-close-forklift-body");
    S.forkMesh.closeFork = addInstancedDetail(g, forkliftForkDetailGeo(), vcDetailMat(), 2, "lg-close-forklift-fork");
    S.close.forklift = g;
    mergeStatic(g);
  }

  /* ==========================================================
     3.0 CLOSE GROUP — racking + EV material loads
     ========================================================== */
  function buildRackClose(parent) {
    const g = detailCloseGroup(parent, "lg-close-racks", 100, ["z01", "cell-store", "racking", "loads", "cell-module", "casting", "stamped", "ev-sedan"]);
    S.close.racks = g;
    const vc = [], labels = [];
    const dr = mulberry32(20261104 + 4501);
    const drand = (a, b) => a + (b - a) * dr();
    const loads = S.rackLoads || { boxes: [], cells: [], castings: [], stamps: [] };

    for (let r = 0; r < RACK_ROW_X.length; r++) {
      const rowX = RACK_ROW_X[r];
      for (let s = 0; s < RACK_SEGS.length; s++) {
        const seg = RACK_SEGS[s];
        const bays = Math.round((seg.z1 - seg.z0) / BAY);
        for (const side of [-1, 1]) {
          const fx = rowX + side * (RACK_HW - 0.06);
          // base plates at segment ends
          for (const zz of [seg.z0, seg.z1]) pushBox(vc, 0.30, 0.04, 0.30, fx, 0.02, zz, C.steelDark);
          // X-bracing in the first and last bay, lower service zone
          const useBays = bays > 2 ? [0, bays - 1] : [0];
          for (const bi of useBays) {
            const z0 = seg.z0 + bi * BAY, z1 = z0 + BAY;
            for (const y0 of [0.28, 3.55]) {
              const y1 = y0 + 3.12;
              pushBeam(vc, fx, y0, z0, fx, y1, z1, 0.05, 0.05, C.steelDark);
              pushBeam(vc, fx, y1, z0, fx, y0, z1, 0.05, 0.05, C.steelDark);
              pushBox(vc, 0.07, 0.07, z1 - z0 + 0.10, fx, y0, (z0 + z1) / 2, C.steelDark);
              pushBox(vc, 0.07, 0.07, z1 - z0 + 0.10, fx, y1, (z0 + z1) / 2, C.steelDark);
            }
          }
          // upright protectors at floor level
          for (const zz of [seg.z0, seg.z1]) {
            pushBox(vc, 0.21, 0.34, 0.21, fx, 0.30, zz, C.yellow);
            pushBox(vc, 0.215, 0.04, 0.215, fx, 0.20, zz, C.dark);
            pushBox(vc, 0.215, 0.04, 0.215, fx, 0.38, zz, C.dark);
          }
        }
        // level markers on the eastern outer upright, at both segment ends
        const lx = rowX + RACK_HW - 0.02;
        for (const end of [0, 1]) {
          const zEnd = end ? seg.z1 : seg.z0;
          const dir = end ? 1 : -1;
          for (let lvl = 0; lvl < LEVELS; lvl++) {
            const yy = PALLET_Y(lvl);
            pushBox(vc, 0.52, 0.19, 0.03, lx, yy, zEnd + dir * 0.12, C.dark);
            pushBox(vc, 0.56, 0.04, 0.035, lx, yy + 0.12, zEnd + dir * 0.12, C.steelDark);
            pushLabel(labels, 0.46, 0.155, lx, yy, zEnd + dir * 0.137, lvl, dir > 0 ? 0 : PI);
          }
        }
      }
    }

    /* crane-aisle end stops, limit flags and cable hangers */
    for (const ax of AISLE_X) {
      for (const ez of [-1, 1]) {
        pushBox(vc, 0.34, 0.22, 0.32, ax, 22.30, ez * 31.0, C.yellow);
        pushBox(vc, 0.24, 0.16, 0.24, ax, 0.17, ez * 31.05, C.galv);
        pushBox(vc, 0.14, 0.26, 0.16, ax, 0.65, ez * 30.55, C.dark);
        pushBox(vc, 0.09, 0.12, 0.04, ax, 0.65, ez * 30.55 + ez * 0.09, C.amber);
        pushBox(vc, 0.12, 0.18, 0.10, ax, 21.94, ez * 30.6, C.steelDark);
      }
      for (const z of [-24, -12, 0, 12, 24]) {
        pushBox(vc, 0.26, 0.10, 0.12, ax - 0.70, 22.0, z, C.steelDark);
        pushBox(vc, 0.07, 0.08, 0.14, ax - 0.84, 21.88, z, C.yellow);
      }
    }

    /* closer load treatment: wraps + carton labels, EV cell ID plates,
       casting data plates and stamped-panel labels. */
    for (const it of loads.boxes) {
      const sx = it.sx, sy = it.sy, sz = it.sz, ry = it.ry || 0;
      if (dr() < 0.34) {
        pushBox(vc, sx * 1.02, 0.035, sz * 1.02, it.x, it.y + sy * 0.18, it.z, 0xd6cfbf, { ry: ry });
      }
      if (sy < 0.47 && dr() < 0.34) {
        const th = drand(0.22, 0.34);
        pushBox(vc, sx * 0.82, th, sz * 0.80,
          it.x + drand(-0.02, 0.02), it.y + sy / 2 + th / 2 + 0.01,
          it.z + drand(-0.03, 0.03), 0xb59c7d, { ry: ry });
      }
      if (dr() < 0.12 && Math.abs(ry) < 0.02) {
        pushLabel(labels, 0.20, 0.08, it.x, it.y + sy * 0.08, it.z + sz / 2 + 0.006, 21, 0);
      }
    }
    for (const it of loads.cells) {
      if (dr() < 0.38) {
        pushLabel(labels, 0.22, 0.072, it.x - 0.24 * it.sx, it.y + 0.01 * it.sy,
          it.z + 0.38 * it.sz + 0.008, 22, 0);
      }
      if (dr() < 0.28) {
        pushBox(vc, it.sx * 0.86, 0.035, 0.045, it.x, it.y - 0.44 * it.sy,
          it.z + 0.43 * it.sz, 0x30363a);
      }
    }
    for (const it of loads.castings) {
      if (dr() < 0.36) {
        pushLabel(labels, 0.24, 0.075, it.x - 0.16 * it.sx, it.y - 0.23 * it.sy,
          it.z + 0.418 * it.sz + 0.010, 23, 0);
      }
      if (dr() < 0.25) {
        pushBox(vc, 0.08, 0.035, 0.08, it.x + 0.34 * it.sx, it.y + 0.17 * it.sy,
          it.z + 0.30 * it.sz, C.orange);
      }
    }
    for (const it of loads.stamps) {
      if (dr() < 0.34) {
        pushLabel(labels, 0.22, 0.072, it.x - 0.16 * it.sx, it.y - 0.22 * it.sy,
          it.z + 0.40 * it.sz + 0.008, 24, 0);
      }
      if (dr() < 0.24) {
        pushBox(vc, it.sx * 0.84, 0.028, 0.032, it.x, it.y - 0.18 * it.sy,
          it.z + 0.40 * it.sz + 0.008, 0x4f6c8a);
      }
    }

    addDetailMesh(g, vc, { name: "lg-close-racks-solid" });
    addLabelMesh(g, labels, "lg-close-racks-labels");
    mergeStatic(g);
    return g;
  }

  /* ==========================================================
     2.0 CLOSE GROUPS — dock doors, levelers, seals & platforms
     ========================================================== */
  function buildDockClose(parent, name, wallIn, wallOut, dir, doors, cellBase, maxDist, tags) {
    const g = detailCloseGroup(parent, name, maxDist, tags);
    const vc = [], labels = [];
    const DW = 4.5, DH = 4.2;
    for (let di = 0; di < doors.length; di++) {
      const dz = doors[di].z;
      const inX = wallIn + dir * 0.10;
      /* sectional-door guide tracks, rollers and inner edge seals */
      for (const sgn of [-1, 1]) {
        pushBox(vc, 0.09, DH + 0.34, 0.12, inX, 2.58, dz + sgn * (DW / 2 + 0.02), C.steelDark);
        pushBox(vc, 0.12, 0.16, 0.16, inX + dir * 0.04, 4.82, dz + sgn * (DW / 2 - 0.03), C.steel);
        for (const hy of [1.35, 2.35, 3.35]) {
          pushBox(vc, 0.11, 0.13, 0.20, inX + dir * 0.04, hy, dz + sgn * (DW / 2 - 0.04), C.steel);
          pushCyl(vc, 0.035, 0.035, 0.06, 8, inX + dir * 0.11, hy, dz + sgn * (DW / 2 - 0.04), C.rubber, { rz: PI / 2 });
        }
        for (let k = 0; k < 6; k++) {
          pushBox(vc, 0.055, 0.50, 0.055, inX + dir * 0.015, 0.92 + k * 0.55, dz + sgn * (DW / 2 + 0.13), C.rubber);
        }
      }
      /* header drum, bottom rubber seal and manual release chain */
      pushBox(vc, 0.30, 0.24, DW + 0.30, wallIn + dir * 0.25, 4.83, dz, C.steelDark);
      pushBox(vc, 0.18, 0.10, DW + 0.42, wallIn + dir * 0.28, 4.99, dz, C.steel);
      pushBox(vc, 0.08, 0.10, DW - 0.10, wallIn + dir * 0.17, 0.51, dz, C.rubber);
      for (let k = 0; k < 9; k++) {
        pushBox(vc, 0.035, 0.14, 0.025, inX + dir * 0.14, 4.30 - k * 0.17, dz - DW / 2 + 0.52 + (k % 2 ? 0.028 : -0.028), C.steelDark);
      }
      pushBox(vc, 0.07, 0.23, 0.10, inX + dir * 0.14, 2.78, dz - DW / 2 + 0.52, C.red);
      /* door photoeye, limit switch and header interlock */
      pushBox(vc, 0.12, 0.19, 0.18, inX + dir * 0.12, 0.64, dz + DW / 2 - 0.30, C.dark);
      pushBox(vc, 0.035, 0.06, 0.09, inX + dir * 0.18, 0.64, dz + DW / 2 - 0.30, C.amber);
      pushBox(vc, 0.10, 0.20, 0.14, inX + dir * 0.08, 4.45, dz + DW / 2 - 0.80, C.dark);
      /* layer: dock bay sign */
      pushBox(vc, 0.055, 0.34, 0.86, wallIn + dir * 0.22, 5.27, dz, C.dark);
      pushLabel(labels, 0.72, 0.255, wallIn + dir * 0.255, 5.27, dz, cellBase + di, dir * PI / 2);
      /* hydraulic leveler: rams, linkage, pit drain and toe-guard edges */
      for (const sgn of [-1, 1]) {
        pushRod(vc, wallIn + dir * 0.50, 0.12, dz + sgn * 0.92, wallIn + dir * 2.02, 0.56, dz + sgn * 0.92, 0.050, 8, C.steel);
        pushBox(vc, 0.19, 0.16, 0.24, wallIn + dir * 1.90, 0.55, dz + sgn * 0.92, C.steelDark);
        pushBox(vc, 0.22, 0.18, 0.18, wallIn + dir * 0.57, 0.27, dz + sgn * 1.52, C.steelDark);
        pushBox(vc, 0.34, 0.055, 0.10, wallIn + dir * 2.50, 0.63, dz + sgn * 1.82, C.yellow);
        pushCyl(vc, 0.040, 0.040, 0.11, 8, wallIn + dir * 2.84, 0.52, dz + sgn * 1.82, C.steel);
      }
      pushBox(vc, 0.08, 0.10, 3.10, wallIn + dir * 3.90, 0.59, dz, C.steelDark);
      pushBox(vc, 0.34, 0.035, 2.70, wallIn + dir * 4.48, 0.025, dz, C.dark);
      for (let k = 0; k < 5; k++) {
        pushBox(vc, 0.045, 0.05, 0.55, wallIn + dir * 4.48, 0.054, dz - 1.05 + k * 0.52, 0x5c6468);
      }
      /* swing-arm dock work light over the door header */
      pushRod(vc, wallIn + dir * 0.32, 4.94, dz + 2.34, wallIn + dir * 1.12, 4.56, dz + 2.58, 0.028, 5, C.steelDark);
      pushRod(vc, wallIn + dir * 1.12, 4.56, dz + 2.58, wallIn + dir * 1.54, 4.66, dz + 2.58, 0.026, 5, C.steelDark);
      pushBox(vc, 0.34, 0.16, 0.24, wallIn + dir * 1.67, 4.54, dz + 2.58, C.dark);
      pushBox(vc, 0.25, 0.055, 0.17, wallIn + dir * 1.72, 4.44, dz + 2.58, C.ledWhite);
      /* interior control bollard + low dock bumper rail */
      const cx = wallIn + dir * 0.92;
      pushBox(vc, 0.24, 1.10, 0.24, cx, 0.55, dz - 2.85, C.dark);
      pushBox(vc, 0.27, 0.12, 0.27, cx, 1.08, dz - 2.85, C.yellow);
      pushBox(vc, 0.26, 0.05, 0.26, cx, 0.06, dz - 2.85, C.steelDark);
      for (const sgn of [-1, 1]) {
        pushBox(vc, 0.18, 0.14, 0.20, cx + 0.005, 1.22, dz - 2.91 + (sgn > 0 ? 0.17 : 0), C.steelDark);
        pushCyl(vc, 0.036, 0.036, 0.05, 8, cx - dir * 0.14, 1.22, dz - 2.91 + (sgn > 0 ? 0.17 : 0), sgn > 0 ? C.amber : C.steel, { rz: PI / 2 });
      }
      pushBox(vc, 0.07, 0.08, 2.90, wallIn + dir * 0.38, 0.33, dz, C.yellow);
      /* wheel guide curbs at the inner mouth */
      for (const sgn of [-1, 1]) {
        pushBox(vc, 0.75, 0.16, 0.14, wallIn + dir * 0.80, 0.08, dz + sgn * 2.40, C.yellow);
        pushBox(vc, 0.70, 0.03, 0.15, wallIn + dir * 0.80, 0.16, dz + sgn * 2.40, C.dark);
      }
    }
    addDetailMesh(g, vc, { name: name + "-solid" });
    addLabelMesh(g, labels, name + "-labels");
    mergeStatic(g);
    return g;
  }

  function buildDocksClose(parent) {
    S.close.dockIn = buildDockClose(parent, "lg-close-dock-in", WEST.wallIn, WEST.wallOut, 1,
      AX.inboundDocks, 12, 95, ["z01", "cell-store", "dock", "doors", "inbound", "ev-sedan"]);
    S.close.dockOut = buildDockClose(parent, "lg-close-dock-out", EAST.wallIn, EAST.wallOut, -1,
      AX.outboundDocks, 15, 95, ["z07", "dock", "doors", "outbound", "eol", "EOL-01", "chg", "CHG-01", "handoff", "ev-sedan"]);
  }

  /* ==========================================================
     2.0 CLOSE GROUPS — trailers & tractors (all site vehicles)
     ========================================================== */
  function addTrailerCloseDetails(g, spec, idx) {
    const rnd = mulberry32(9201 + idx * 131);
    const opt = spec.opt || {};
    const W = 2.5, bed = 1.15, top = 3.82, L = 13.2, bc = 0.14 + L / 2;
    /* running gear: the 2.0 aero covers carry the outer wheel detail */
    for (const ax of [1.7, 3.0]) {
      for (const sgn of [-1, 1]) {
        pushBox(g, 0.94, 0.055, 0.10, ax, 0.68, sgn * 1.08, C.steelDark);
        pushBox(g, 0.15, 0.17, 0.12, ax - 0.45, 0.79, sgn * 1.08, C.dark);
        pushBox(g, 0.15, 0.17, 0.12, ax + 0.45, 0.79, sgn * 1.08, C.dark);
        pushCyl(g, 0.105, 0.105, 0.17, 10, ax - 0.30, 0.63, sgn * 0.94, C.dark, { rz: PI / 2 });
      }
    }
    /* rear underride guard, plate and lamp guards */
    pushBox(g, 0.08, 0.11, 2.18, 0.02, 0.50, 0, C.steelDark);
    for (const sgn of [-1, 1]) {
      pushBox(g, 0.08, 0.70, 0.08, 0.02, 0.84, sgn * 0.84, C.steelDark);
      pushBox(g, 0.07, 0.10, 0.42, -0.015, 0.74, sgn * 0.95, C.steelDark);
      pushBox(g, 0.035, 0.15, 0.22, -0.06, 0.73, sgn * 0.95, C.ledRed);
      pushBox(g, 0.035, 0.08, 0.15, -0.06, 1.01, sgn * 1.15, C.amber);
    }
    pushBox(g, 0.018, 0.19, 0.52, -0.05, 0.59, 0, 0xd9d4c8);
    pushBox(g, 0.024, 0.035, 0.36, -0.058, 0.66, 0, 0x9b3b2c);
    /* roof vents + marker lamps */
    for (const z of [-0.42, 0.42]) pushBox(g, 0.52, 0.07, 0.36, 6.9, top + 0.04, z, 0xbdb8ad);
    for (const z of [-0.95, -0.45, 0, 0.45, 0.95]) pushBox(g, 0.07, 0.045, 0.15, 0.75, top + 0.055, z, C.ledWhite);
    /* side marker lamps / reflective strips */
    const xs = [2.5, 4.8, 6.3, 8.1, 10.1, 11.3];
    for (const sgn of [-1, 1]) {
      for (let k = 0; k < xs.length; k++) {
        pushBox(g, 0.20, 0.065, 0.018, xs[k], 1.22, sgn * 1.263,
          k % 3 === 0 ? C.ledWhite : (k % 3 === 1 ? C.amber : C.red));
      }
      for (const x of [6.15, 8.25, 10.35]) pushBox(g, 0.06, 0.11, 0.09, x, 0.97, sgn * 1.22, C.steelDark);
    }
    /* door hardware for closed trailers */
    if (!opt.open) {
      for (const sgn of [-1, 1]) {
        pushRod(g, 0.005, 1.34, sgn * 0.38, 0.005, 3.59, sgn * 0.38, 0.018, 5, C.steel);
        pushBox(g, 0.025, 0.07, 0.30, -0.02, 2.30, sgn * 0.38, C.steelDark);
        pushBox(g, 0.05, 0.24, 0.085, 0.012, 1.44, sgn * 1.12, C.steelDark);
        pushBox(g, 0.05, 0.24, 0.085, 0.012, 2.35, sgn * 1.12, C.steelDark);
        pushBox(g, 0.05, 0.24, 0.085, 0.012, 3.40, sgn * 1.12, C.steelDark);
      }
      pushBox(g, 0.025, 0.12, 0.10, -0.02, 2.20, 0, C.dark);
    }
    /* integrated roof-top refrigeration unit on closed trailers */
    if (!opt.open && rnd() > 0.28) {
      pushBox(g, 0.86, 0.60, 1.02, 10.92, 4.12, 0, 0xbdb8ad);
      pushBox(g, 0.035, 0.46, 0.86, 11.37, 4.13, 0, C.dark);
      for (let k = 0; k < 5; k++) pushBox(g, 0.055, 0.03, 0.74, 11.40, 3.96 + k * 0.10, 0, 0x555c60);
      pushCyl(g, 0.18, 0.18, 0.035, 12, 11.40, 4.25, 0, C.dark, { rz: PI / 2 });
      pushCyl(g, 0.045, 0.045, 0.040, 8, 11.42, 4.25, 0, C.steel, { rz: PI / 2 });
      pushBox(g, 0.80, 0.07, 1.06, 10.92, 4.44, 0, C.steelDark);
      for (const sgn of [-1, 1]) pushBox(g, 0.62, 0.06, 0.045, 10.92, 4.09, sgn * 0.53, C.steelDark);
    }
    /* cargo tie-downs / load bars in open trailers */
    if (opt.open) {
      for (let r = 0; r < 3; r++) {
        const px = 1.4 + r * 2.6;
        pushBox(g, 0.07, 0.022, 1.92, px, bed + 0.883, 0, 0x2c3135);
        pushBox(g, 0.10, 0.055, 1.98, px + 0.35, bed + 0.96, 0, C.yellow);
        pushBox(g, 0.15, 0.30, 0.08, px - 0.22, bed + 0.99, 1.08, C.orange);
      }
      for (const sgn of [-1, 1]) {
        for (const x of [0.22, 2.82, 5.42, 8.02, 10.62]) {
          pushBox(g, 0.07, 2.20, 0.075, x, bed + 1.11, sgn * 1.08, C.steelDark);
        }
        pushBox(g, 10.7, 0.07, 0.075, 5.42, bed + 2.23, sgn * 1.08, C.steel);
      }
    }
    /* landing-gear cross shaft / crank */
    pushRod(g, 10.70, 0.67, -0.62, 10.70, 0.67, 0.62, 0.035, 6, C.steelDark);
    pushRod(g, 10.70, 0.67, 0.62, 11.05, 0.55, 1.10, 0.030, 6, C.steel);
    pushBox(g, 0.20, 0.055, 0.16, 11.10, 0.53, 1.14, C.orange);
    /* side skirt mounting arms */
    for (const sgn of [-1, 1]) for (const x of [6.25, 8.25, 10.25]) {
      pushBox(g, 0.08, 0.14, 0.055, x, 0.99, sgn * 1.23, C.steelDark);
    }
  }

  function addTractorCloseDetails(g, spec, idx) {
    const rnd = mulberry32(9301 + idx * 137);
    /* wheel hubs + lug pattern (steer axle + two rear axles) */
    for (const ax of [4.95, 1.3, 2.55]) {
      const rear = ax !== 4.95;
      for (const sgn of [-1, 1]) {
        const zf = sgn * (rear ? 1.262 : 1.205);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * TAU + PI / 4;
          pushCyl(g, 0.018, 0.018, 0.018, 6, ax + Math.cos(a) * 0.14, 0.55 + Math.sin(a) * 0.14,
            zf + sgn * 0.02, 0xadb2b4, { rx: PI / 2 });
        }
        if (rear) pushBox(g, 0.86, 0.055, 0.10, ax, 0.78, sgn * 1.04, C.steelDark);
      }
    }
    /* cab steps, flush hatch handles, wipers, charge and radar details */
    for (const sgn of [-1, 1]) {
      pushBox(g, 0.50, 0.09, 0.30, 4.08, 0.62, sgn * 1.20, C.dark);
      pushBox(g, 0.44, 0.08, 0.25, 4.24, 0.91, sgn * 1.20, C.steel);
      pushBox(g, 0.55, 0.045, 0.05, 4.14, 0.58, sgn * 1.35, C.steel);
      pushBox(g, 0.22, 0.055, 0.040, 4.20, 2.43, sgn * 1.188, C.steelDark);
      pushBox(g, 0.08, 0.028, 0.030, 4.18, 2.46, sgn * 1.205, C.steel);
      pushRod(g, 5.13, 3.16, sgn * 0.36, 4.96, 3.54, sgn * 0.36, 0.012, 5, C.dark);
      pushBox(g, 0.035, 0.055, 0.10, 5.16, 3.13, sgn * 0.36, C.dark);
      pushBox(g, 0.035, 0.07, 0.17, 5.51, 1.30, sgn * 1.00, C.amber);
      pushBox(g, 0.050, 0.035, 0.022, 3.05, 1.48, sgn * 1.205, C.amber);
      pushCyl(g, 0.035, 0.035, 0.03, 8, 5.56, 1.33, sgn * 0.55, C.steelDark, { rz: PI / 2 });
      pushBox(g, 0.018, 1.20, 0.018, 3.18, 2.68, sgn * 1.18, C.steelDark);
      pushBox(g, 0.018, 1.20, 0.018, 4.88, 2.68, sgn * 1.18, C.steelDark);
    }
    /* front plate on the low EV splitter + bumper sonar pods */
    pushBox(g, 0.025, 0.20, 0.48, 5.605, 0.68, 0, C.steelDark);
    pushBox(g, 0.018, 0.16, 0.42, 5.622, 0.68, 0, 0xd9d4c8);
    pushBox(g, 0.012, 0.03, 0.30, 5.632, 0.74, 0, 0x34404a);
    for (const z of [-0.42, 0, 0.42]) pushCyl(g, 0.028, 0.028, 0.025, 8, 5.56, 1.22, z, C.steelDark, { rz: PI / 2 });
    /* roof horn/sensor pod on the aero fairing and a roof antenna */
    for (const z of [-0.36, 0.36]) {
      pushCyl(g, 0.030, 0.048, 0.28, 8, 3.60, 4.535, z, C.dark, { rz: PI / 2 });
      pushCyl(g, 0.038, 0.038, 0.018, 8, 3.74, 4.535, z, C.steel, { rz: PI / 2 });
    }
    pushRod(g, 3.92, 4.42, -0.52, 4.07, 4.75, -0.52, 0.012, 5, C.steelDark);
    /* fifth-wheel release handle and hanging air lines */
    pushRod(g, 0.26, 1.20, 0.62, 0.44, 1.12, 0.58, 0.025, 5, C.yellow);
    pushRod(g, 1.28, 1.25, 0.32, 1.08, 0.74, 0.38, 0.022, 5, C.rubber);
    pushRod(g, 1.28, 1.25, -0.32, 1.08, 0.74, -0.38, 0.022, 5, C.red);
    pushBox(g, 1.06, 0.08, 0.33, 1.00, 0.70, 0.38, C.steelDark);
    /* rear mudflaps, trailer air connection and marker lights */
    for (const sgn of [-1, 1]) {
      pushBox(g, 0.06, 0.40, 0.36, 1.96, 0.32, sgn * 1.03, C.rubber);
      pushBox(g, 0.30, 0.06, 0.10, 2.78, 0.43, sgn * 0.84, C.steelDark);
      pushBox(g, 0.08, 0.05, 0.18, 2.82, 1.16, sgn * 1.185, C.amber);
    }
    pushRod(g, 0.18, 1.12, -0.32, 0.18, 1.12, 0.32, 0.035, 6, C.steelDark);
    pushBox(g, 0.22, 0.07, 0.16, 0.05, 1.28, 0.0, C.dark);
  }

  function buildTruckClose(parent) {
    const west = detailCloseGroup(parent, "lg-close-trucks-west", 108, ["z01", "trucks", "trailers", "tractors", "inbound", "ev-sedan"]);
    const east = detailCloseGroup(parent, "lg-close-trucks-east", 108, ["z07", "trucks", "trailers", "tractors", "outbound", "ev-sedan"]);
    S.close.trucksWest = west;
    S.close.trucksEast = east;
    const flush = (cluster, x, z, rotY, vc) => {
      const dg = new T.Group();
      dg.position.set(x, 0, z);
      dg.rotation.y = rotY;
      cluster.add(dg);
      addDetailMesh(dg, vc, { name: "lg-close-truck-detail" });
    };
    for (let i = 0; i < S.trailerSpecs.length; i++) {
      const s = S.trailerSpecs[i];
      const vc = [];
      addTrailerCloseDetails(vc, s, i);
      const cx = s.x + Math.cos(s.rotY) * 6.6;
      flush(cx < 0 ? west : east, s.x, s.z, s.rotY, vc);
    }
    for (let i = 0; i < S.tractorSpecs.length; i++) {
      const s = S.tractorSpecs[i];
      const vc = [];
      addTractorCloseDetails(vc, s, i);
      const cx = s.x + Math.cos(s.rotY) * 2.8;
      flush(cx < 0 ? west : east, s.x, s.z, s.rotY, vc);
    }
    mergeStatic(west);
    mergeStatic(east);
  }

  /* ==========================================================
     2.0 CLOSE GROUP — AGV charging bay
     ========================================================== */
  function buildAgvBayClose(parent) {
    const g = detailCloseGroup(parent, "lg-close-agv-bay", 78, ["z01", "cell-store", "agv", "charging", "ev-sedan"]);
    S.close.agvBay = g;
    const vc = [], labels = [];
    const bx = CHARGE_BAY.x, bz = CHARGE_BAY.z;
    const px = bx + 1.7, pz = bz;
    /* flush floor charge track + guide rails */
    pushBox(vc, 1.86, 0.012, 0.30, bx - 0.10, 0.014, bz, 0x3a4045);
    for (const sgn of [-1, 1]) {
      pushBox(vc, 1.62, 0.014, 0.045, bx - 0.10, 0.025, bz + sgn * 0.085, C.orange);
      pushBox(vc, 0.10, 0.065, 1.32, bx - 1.10, 0.035, bz + sgn * 0.37, C.yellow);
      pushBox(vc, 0.10, 0.065, 0.90, bx + 0.85, 0.035, bz + sgn * 0.60, C.yellow);
    }
    pushBox(vc, 0.12, 0.06, 2.24, bx + 1.28, 0.10, bz, C.dark);
    for (const sgn of [-1, 1]) {
      pushBox(vc, 0.24, 0.95, 0.16, bx - 1.42, 0.48, bz + sgn * 1.25, C.yellow);
      pushBox(vc, 0.26, 0.08, 0.18, bx - 1.42, 0.10, bz + sgn * 1.25, C.dark);
      pushBox(vc, 0.26, 0.06, 0.18, bx - 1.42, 0.52, bz + sgn * 1.25, C.dark);
    }
    /* charger pedestal service face: vents at sides, beacon + cap light */
    for (let k = 0; k < 5; k++) {
      pushBox(vc, 0.08, 0.055, 0.31, px - 0.03, 0.38 + k * 0.13, pz + 0.37, 0x555d61);
    }
    pushBox(vc, 0.05, 0.28, 0.62, px - 0.28, 1.43, pz, C.dark);
    pushBox(vc, 0.10, 0.07, 0.62, px - 0.02, 1.55, pz, C.steelDark);
    pushBox(vc, 0.16, 0.07, 0.46, px - 0.18, 1.57, pz, 0x9aa1a5);
    pushCyl(vc, 0.07, 0.07, 1.25, 10, px - 0.28, 0.88, pz - 0.35, C.steelDark, { rx: PI / 2 });
    pushCyl(vc, 0.15, 0.15, 0.035, 12, px - 0.20, 0.90, pz - 0.52, C.dark, { rx: PI / 2 });
    /* static charging cable / plug from the pedestal to the parked AGV nose */
    pushRod(vc, px - 0.20, 0.80, pz - 0.30, bx + 1.26, 0.255, pz - 0.15, 0.030, 6, C.rubber);
    pushRod(vc, px - 0.20, 0.80, pz - 0.30, bx + 1.26, 0.255, pz + 0.15, 0.024, 6, C.steelDark);
    pushBox(vc, 0.11, 0.13, 0.17, bx + 1.20, 0.25, pz - 0.15, C.orange);
    pushBox(vc, 0.035, 0.065, 0.11, bx + 1.275, 0.25, pz - 0.15, C.amber);
    /* twin LED status pylon, service coil and small local beacons */
    pushBox(vc, 0.09, 0.86, 0.09, px + 0.19, 0.47, pz + 0.48, C.steelDark);
    pushCyl(vc, 0.075, 0.075, 0.10, 10, px + 0.19, 0.95, pz + 0.48, C.green);
    pushCyl(vc, 0.075, 0.075, 0.10, 10, px + 0.19, 1.08, pz + 0.48, C.amber);
    pushBox(vc, 0.24, 0.16, 0.18, px - 0.02, 1.40, pz + 0.38, C.dark);
    pushCyl(vc, 0.045, 0.045, 0.55, 8, px - 0.04, 1.30, pz + 0.52, C.steel, { rx: PI / 2 });
    /* label on service face */
    pushLabel(labels, 0.54, 0.21, px - 0.307, 1.43, pz, 20, -PI / 2);
    /* small yellow guard halo around the bay */
    for (const sx of [-1.5, 1.5]) {
      for (const sz of [-1.2, 1.2]) {
        pushBox(vc, 0.09, 0.55, 0.09, bx + sx, 0.275, bz + sz, C.yellow);
        pushBox(vc, 0.10, 0.06, 0.10, bx + sx, 0.56, bz + sz, C.dark);
      }
    }
    addDetailMesh(g, vc, { name: "lg-close-agv-bay-solid" });
    addLabelMesh(g, labels, "lg-close-agv-bay-labels");
    mergeStatic(g);
    return g;
  }

  /* ==========================================================
     2.0 CLOSE GROUP — container yard, gate and guard hut
     ========================================================== */
  function addContainerCloseDetails(vc, labels, idx) {
    const L = 12.2, W = 2.44, H = 2.5;
    /* corner castings + bottom/top rails */
    for (const sx of [-1, 1]) for (const sy of [0.14, 2.36]) for (const sz of [-1, 1]) {
      pushBox(vc, 0.23, 0.23, 0.23, sx * 6.06, sy, sz * 1.17, 0x8d8c84);
    }
    for (const sz of [-1, 1]) {
      pushBox(vc, L + 0.16, 0.10, 0.10, 0, 0.10, sz * 1.22, C.steelDark);
      pushBox(vc, L + 0.16, 0.08, 0.10, 0, 2.42, sz * 1.22, C.steelDark);
      /* corrugated side ribs */
      for (let x = -5.55; x <= 5.55; x += 0.555) {
        pushBox(vc, 0.085, 2.16, 0.035, x, 1.26, sz * 1.235, 0x7e7e77);
      }
    }
    /* forklift pockets / underframe cross members */
    for (const sx of [-3.2, 3.2]) {
      pushBox(vc, 0.34, 0.18, 2.34, sx, 0.15, 0, 0x353a3d);
      pushBox(vc, 0.42, 0.06, 2.40, sx, 0.055, 0, C.steelDark);
    }
    /* doors on the +x end: lock rods, handles, hinges */
    for (const z of [-0.82, -0.28, 0.28, 0.82]) {
      pushRod(vc, 6.145, 0.38, z, 6.145, 2.36, z, 0.022, 5, C.steel);
      pushBox(vc, 0.035, 0.055, 0.22, 6.18, 1.30, z, C.steelDark);
    }
    for (const z of [-1.04, 1.04]) {
      for (const y of [0.58, 1.30, 2.10]) pushBox(vc, 0.07, 0.16, 0.16, 6.12, y, z, C.steelDark);
    }
    pushBox(vc, 0.06, 0.08, 2.12, 6.10, 2.34, 0, C.steelDark);
    /* identification plaque on the camera-facing side */
    pushBox(vc, 1.16, 0.40, 0.026, -3.1, 1.95, 1.255, C.dark);
    pushLabel(labels, 1.02, 0.34, -3.1, 1.95, 1.275, 21, 0);
  }

  function buildYardClose(parent) {
    const g = detailCloseGroup(parent, "lg-close-yard", 95, ["z07", "yard", "gate", "dispatch", "ev-sedan"]);
    S.close.yard = g;
    const gx = 103.0;

    /* all six containers (two are rotated a quarter turn) */
    for (let i = 0; i < S.yardContainers.length; i++) {
      const c = S.yardContainers[i];
      const dg = new T.Group();
      dg.position.set(c.x, c.y, c.z);
      dg.rotation.y = c.ry || 0;
      g.add(dg);
      const cvc = [], clab = [];
      addContainerCloseDetails(cvc, clab, i);
      addDetailMesh(dg, cvc, { name: "lg-close-container" });
      addLabelMesh(dg, clab, "lg-close-container-labels");
    }

    const vc = [], labels = [];
    /* guard hut: window frames/mullions, sill, canopy, roof plant, wall light */
    const hx = gx + 0.40, hz = 31.4;
    pushBox(vc, 0.055, 0.060, 1.88, hx - 1.19, 2.20, hz, C.steelDark);
    pushBox(vc, 0.055, 0.060, 1.88, hx - 1.19, 1.10, hz, C.steelDark);
    pushBox(vc, 0.075, 1.16, 0.055, hx - 1.19, 1.65, hz - 0.88, C.steelDark);
    pushBox(vc, 0.075, 1.16, 0.055, hx - 1.19, 1.65, hz + 0.88, C.steelDark);
    pushBox(vc, 0.075, 1.16, 0.055, hx - 1.15, 1.65, hz - 0.62, C.steelDark);
    pushBox(vc, 0.075, 1.16, 0.055, hx - 1.15, 1.65, hz + 0.62, C.steelDark);
    pushBox(vc, 0.09, 0.10, 1.78, hx - 1.20, 1.08, hz, C.steelDark);
    pushBox(vc, 0.90, 0.055, 1.90, hx - 1.36, 2.28, hz, C.steelDark);
    for (const sgn of [-1, 1]) pushRod(vc, hx - 1.72, 2.27, hz + sgn * 0.78, hx - 1.15, 2.54, hz + sgn * 0.78, 0.025, 5, C.steelDark);
    /* south-side window mullions */
    pushBox(vc, 1.34, 0.060, 0.055, hx, 2.20, hz - 1.165, C.steelDark);
    pushBox(vc, 1.34, 0.060, 0.055, hx, 1.10, hz - 1.165, C.steelDark);
    pushBox(vc, 0.060, 1.16, 0.055, hx - 0.63, 1.65, hz - 1.165, C.steelDark);
    pushBox(vc, 0.060, 1.16, 0.055, hx + 0.63, 1.65, hz - 1.165, C.steelDark);
    pushBox(vc, 0.055, 1.16, 0.055, hx - 0.26, 1.65, hz - 1.15, C.steelDark);
    pushBox(vc, 0.055, 1.16, 0.055, hx + 0.34, 1.65, hz - 1.15, C.steelDark);
    pushBox(vc, 1.30, 0.08, 0.085, hx, 1.08, hz - 1.20, C.steelDark);
    /* roof AC unit + fan guard, drain and conduit */
    pushBox(vc, 0.86, 0.36, 0.72, hx + 0.42, 2.76, hz + 0.40, 0xb7b4ab);
    pushCyl(vc, 0.20, 0.20, 0.035, 12, hx + 0.42, 2.96, hz + 0.40, C.dark);
    pushCyl(vc, 0.055, 0.055, 0.04, 8, hx + 0.42, 2.98, hz + 0.40, C.steel);
    for (let k = 0; k < 5; k++) pushBox(vc, 0.50, 0.025, 0.035, hx + 0.42, 2.69, hz + 0.10 + k * 0.15, 0x5e6467);
    pushBox(vc, 0.055, 2.30, 0.055, hx - 1.33, 1.30, hz + 1.02, C.steelDark);
    pushBox(vc, 0.34, 0.13, 0.20, hx - 1.26, 2.40, hz - 0.38, C.dark);
    pushBox(vc, 0.025, 0.06, 0.14, hx - 1.31, 2.40, hz - 0.38, C.amber);
    pushBox(vc, 0.95, 0.055, 0.18, hx - 1.22, 0.52, hz - 1.02, C.concrete || C.steelDark);
    /* gate sign on the guard hut */
    pushBox(vc, 0.045, 0.64, 0.94, hx - 1.22, 2.84, hz, C.dark);
    pushLabel(labels, 0.82, 0.31, hx - 1.246, 2.88, hz, 19, -PI / 2);
    /* gate posts: hazard sleeves, reflectors, top caps and lane electronics */
    for (const gz of [12.0, 28.0]) {
      for (const y of [0.55, 1.10, 1.65]) {
        pushBox(vc, 0.70, 0.23, 0.70, gx, y, gz, C.dark);
        pushBox(vc, 0.72, 0.07, 0.72, gx, y + 0.10, gz, C.yellow);
      }
      pushBox(vc, 0.24, 0.12, 0.10, gx - 0.36, 2.34, gz, C.ledWhite);
      pushBox(vc, 0.10, 0.12, 0.24, gx - 0.36, 2.34, gz, C.amber);
      pushCyl(vc, 0.16, 0.16, 0.05, 10, gx, 3.14, gz, C.steelDark);
    }
    pushBox(vc, 0.46, 1.02, 0.52, gx - 0.92, 0.51, 25.0, C.dark);
    pushBox(vc, 0.35, 0.38, 0.03, gx - 1.16, 0.48, 25.0, 0x9fb6c2);
    pushBox(vc, 0.06, 0.16, 0.34, gx - 0.70, 1.23, 25.0, C.amber);
    pushBox(vc, 0.73, 0.72, 0.62, gx - 0.25, 0.94, 28.0, C.dark);
    pushBox(vc, 0.12, 0.38, 0.08, gx - 0.52, 1.25, 24.85, C.steelDark);
    /* boom barrier detail (same transform as the legacy boom) */
    const boom = new T.Group();
    boom.position.set(gx - 0.20, 1.00, 28.20);
    boom.rotation.y = PI / 2;
    g.add(boom);
    const bvc = [];
    for (let k = 0; k < 7; k++) {
      pushBox(bvc, 0.36, 0.035, 0.035, 0.8 + k * 1.0, 0.09, 0, k % 2 ? C.steel : C.yellow);
      pushBox(bvc, 0.36, 0.035, 0.035, 0.8 + k * 1.0, -0.09, 0, k % 2 ? C.steel : C.yellow);
    }
    pushCyl(bvc, 0.09, 0.09, 0.18, 8, 0.0, 0, 0, C.steelDark, { rx: PI / 2 });
    pushBox(bvc, 0.18, 0.18, 0.18, 7.66, 0.0, 0, C.steelDark);
    pushBox(bvc, 0.07, 0.08, 0.07, 7.73, 0.0, 0, C.ledRed);
    addDetailMesh(boom, bvc, { name: "lg-close-gate-boom" });
    /* wheel chocks at the yard trailer */
    for (const z of [34.42, 36.58]) {
      pushBox(vc, 0.30, 0.20, 0.26, 85.0, 0.10, z, C.yellow);
      pushBox(vc, 0.22, 0.14, 0.20, 86.0, 0.07, z, C.yellow);
    }
    addDetailMesh(g, vc, { name: "lg-close-yard-solid" });
    addLabelMesh(g, labels, "lg-close-yard-labels");
    mergeStatic(g);
    return g;
  }

  /* ==========================================================
     signs — 3.0 atlas (Z01 cell/material, Z05 cell-kit feed, Z07
     dispatch handoff) => single merged draw call
     ========================================================== */
  const SIGN_CELLS = [
    ["电芯与材料立库", "Z01 · CELL & MATERIAL STORE"],
    ["电芯巷道 A", "AISLE A · CELL MODULE STORAGE"],
    ["压铸件巷道 B", "AISLE B · GIGA CASTING STORAGE"],
    ["冲压件巷道 C", "AISLE C · STAMPED PARTS STORAGE"],
    ["供料暂存", "CELL KIT & MATERIAL BUFFER · AGV FEED"],
    ["发运月台", "Z07 · OUTBOUND DOCKS · EOL/CHG"],
    ["Z05 电芯套件", "CELL KIT TRANSFER · Z05 BATTERY & DRIVE"],
    ["检测超充 → 发运", "EOL · CHG → OUTBOUND DOCKS"],
  ];

  function buildSignAtlas(sg) {
    const CW = 512, CH = 128, cols = 2, rows = 4;
    const tex = canvasTexture(CW * cols, CH * rows, (ctx) => {
      for (let i = 0; i < SIGN_CELLS.length; i++) {
        const cx = (i % cols) * CW, cy = Math.floor(i / cols) * CH;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = "#1b1e21";
        ctx.fillRect(0, 0, CW, CH);
        ctx.strokeStyle = "rgba(242,167,59,0.8)";
        ctx.lineWidth = 2;
        ctx.strokeRect(2, 2, CW - 4, CH - 4);
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#ece7dd";
        ctx.font = "600 46px 'Bahnschrift','Microsoft YaHei UI',sans-serif";
        ctx.fillText(SIGN_CELLS[i][0], 26, 46);
        ctx.fillStyle = "rgba(242,167,59,0.9)";
        ctx.font = "400 19px 'Cascadia Mono',Consolas,monospace";
        ctx.fillText(SIGN_CELLS[i][1], 27, 92);
        ctx.restore();
      }
    });
    const mat = new T.MeshStandardMaterial({
      map: tex, emissive: 0x2a1d0c, emissiveMap: tex, emissiveIntensity: 0.55,
      roughness: 0.62, metalness: 0.05,
    });
    S.signMat = mat;
    const addAtlasSign = (w, h, x, y, z, rotY, cell) => {
      const g = new T.PlaneGeometry(w, h);
      const uv = g.attributes.uv;
      const col = cell % cols, row = Math.floor(cell / cols);
      const u0 = col / cols, u1 = (col + 1) / cols;
      const v1 = 1 - row / rows, v0 = 1 - (row + 1) / rows;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
      }
      const m = new T.Mesh(g, mat);
      m.position.set(x, y, z);
      m.rotation.y = rotY || 0;
      m.castShadow = false;
      m.receiveShadow = false;
      sg.add(m);
      return m;
    };
    // west header
    addAtlasSign(6.4, 1.6, WEST.wallIn + 0.06, 6.3, 10.6, PI / 2, 0);
    // three crane aisle labels mounted on the rack end frames
    for (let a = 0; a < 3; a++) {
      const ax = AISLE_X[a];
      svBox(1.95, 0.6, 0.1, ax + 1.55, 5.6, 29.08, C.dark);
      svBox(0.1, 0.5, 0.22, ax + 1.0, 5.6, 29.04, C.steelDark);
      svBox(0.1, 0.5, 0.22, ax + 2.1, 5.6, 29.04, C.steelDark);
      addAtlasSign(1.7, 0.5, ax + 1.55, 5.6, 29.14, 0, 1 + a);
    }
    // shipping buffer sign
    addAtlasSign(2.9, 0.8, -49.0, 2.86, 33.85, 0, 4);
    // dispatch sign on the interior of the east (full height) wall
    addAtlasSign(6.0, 1.5, EAST.wallIn - 0.06, 6.4, 20.0, -PI / 2, 5);
    // EOL / CHG -> outbound handoff on the Z07 east wall
    addAtlasSign(5.2, 1.3, EAST.wallIn - 0.06, 5.6, 32.8, -PI / 2, 7);
    // Z01 AGV cell-kit staging sign (posts built in buildCellStaging)
    addAtlasSign(2.0, 0.55, -52.6, 2.52, 7.56, 0, 4);
    // Z05 cell-kit transfer gantry, readable from both Z05 and the AGV loop
    addAtlasSign(1.85, 0.50, 5.0, 3.12, 3.985, 0, 6);
    addAtlasSign(1.85, 0.50, 5.0, 3.12, 2.015, PI, 6);
  }

  /* ==========================================================
     selection proxies
     ========================================================== */
  function buildPicks(sg, parent) {
    // one proxy for the whole 2.0 cell & material racking block
    addPickProxy(parent, {
      kind: "machine", id: "ASRS-RACKS", title: "电芯与材料立库货架 · 12 层 / CELL STORE RACKS", zone: "Z01",
      anchor: { x: -63, y: 12, z: 0 }, pickRank: 0,
    }, 25.0, 21.0, 58.0, -63.0, 10.6, 0.0);
    // stacking crane proxies for all 3 aisles (A/B/C)
    for (let i = 0; i < 3; i++) {
      const lane = "ABC"[i];
      addPickProxy(parent, {
        kind: "machine", id: "ASRS-0" + (i + 1),
        title: "电芯与材料堆垛机 0" + (i + 1) + " · 巷道 " + lane + " / CELL STORE CRANE " + lane,
        zone: "Z01", anchor: { x: AISLE_X[i], y: 12, z: 0 },
      }, 2.6, 21.0, 4.0, AISLE_X[i], 11.0, 0.0);
    }
    // inbound & outbound dock bays
    addPickProxy(parent, {
      kind: "dock", id: "DOCK-IN", title: "电芯与材料入库 · 3 门 / CELL INBOUND", zone: "Z01",
      anchor: { x: WEST.wallIn + 0.6, y: 4.0, z: 0 },
    }, 2.4, 4.8, 46.0, WEST.wallIn, 2.4, 0.0);
    addPickProxy(parent, {
      kind: "dock", id: "DOCK-OUT", title: "发运月台 · 2 门 / OUTBOUND DOCKS", zone: "Z07",
      anchor: { x: EAST.wallIn - 0.6, y: 4.0, z: 20 },
    }, 2.4, 4.8, 22.0, EAST.wallIn, 2.4, 20.0);
    // two trucks at the docks
    addPickProxy(parent, {
      kind: "truck", id: "TRK-IN-02", title: "电芯/材料入库挂车 02 · 13.6 m", zone: "Z01",
      anchor: { x: WEST.wallOut - 6, y: 2.4, z: 0 },
    }, 14.0, 3.6, 2.6, WEST.wallOut - 6.6, 2.1, 0.0);
    addPickProxy(parent, {
      kind: "truck", id: "TRK-OUT-01", title: "发运挂车 01 · 装车中 / OUTBOUND 01", zone: "Z07",
      anchor: { x: EAST.wallOut + 6, y: 2.4, z: AX.outboundDocks[0].z },
    }, 14.0, 3.6, 2.6, EAST.wallOut + 6.6, 2.1, AX.outboundDocks[0].z);
  }

  /* ==========================================================
     station beacons & traffic signals (one instanced mesh)
     ========================================================== */
  function buildSignals(parent) {
    const items = [];
    const idx = S.sigIdx;
    // crane mast-top beacons (positions updated every frame)
    for (let i = 0; i < 3; i++) {
      idx.crane.push(items.length);
      items.push({ x: AISLE_X[i] + 0.52, y: 23.0, z: 30, sc: 2.6, hex: 0x9ed6b4, dyn: "crane" });
    }
    // inbound dock traffic lights (3) + outbound (2)
    for (const d of AX.inboundDocks) {
      idx.dockIn.push(items.length);
      items.push({ x: WEST.wallIn + 0.42, y: 4.05, z: d.z + 2.15, sc: 0.9, hex: 0x9ed6b4, dyn: "dockIn" });
    }
    for (const d of AX.outboundDocks) {
      idx.dockOut.push(items.length);
      items.push({ x: EAST.wallIn - 0.42, y: 4.05, z: d.z + 2.15, sc: 0.9, hex: 0x9ed6b4, dyn: "dockOut" });
    }
    // station beacons
    idx.st.dockIn = items.length;
    items.push({ x: WEST.wallIn + 0.5, y: 5.35, z: 0, sc: 1.3, hex: 0x9ed6b4, dyn: "stDockIn" });
    idx.st.dockOut = items.length;
    items.push({ x: EAST.wallIn - 0.5, y: 5.35, z: 20, sc: 1.3, hex: 0x9ed6b4, dyn: "stDockOut" });
    idx.st.agv = items.length;
    items.push({ x: CHARGE_BAY.x + 1.7, y: 1.95, z: CHARGE_BAY.z, sc: 1.1, hex: 0x9ed6b4, dyn: "stAgv" });
    // AGV + forklift beacons (positions updated every frame)
    for (let i = 0; i < 4; i++) {
      idx.agv.push(items.length);
      items.push({ x: 0, y: 1.3, z: 0, sc: 0.8, hex: 0x9ed6b4, dyn: "agv" });
    }
    for (let i = 0; i < 2; i++) {
      idx.fl.push(items.length);
      items.push({ x: 0, y: 2.6, z: 0, sc: 0.8, hex: 0x9ed6b4, dyn: "fork" });
    }
    const geo = new T.SphereGeometry(0.13, 6, 3);
    const mat = new T.MeshStandardMaterial({
      color: 0x0c0e10, emissive: 0xffffff, emissiveIntensity: 3.1, roughness: 0.4, metalness: 0.0,
    });
    const mesh = new T.InstancedMesh(geo, mat, items.length);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    parent.add(mesh);
    S.signals = mesh;
    S.sigItems = items;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      setPart(mesh, i, it.x, it.y, it.z, 0, it.sc);
      mesh.setColorAt(i, _col.setHex(it.hex));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }

  function stateHex(st) {
    if (!st) return PAL.green;
    if (st.state === "down") return 0xff5638;
    if (st.state === "idle") return 0xf2a73b;
    return 0x86d6a6;
  }

  function updateSignals() {
    const mesh = S.signals;
    const st = S.stations;
    const pulse = 0.78 + 0.32 * Math.sin(SIM.t * 3.1);
    const bright = 0.8 + 0.25 * Math.sin(SIM.t * 2.2);
    let k;
    // cranes: follow the travelling mast
    for (let i = 0; i < 3; i++) {
      k = S.sigIdx.crane[i];
      const it = S.sigItems[k];
      it.z = S.cranes[i].z;
      setPart(mesh, k, AISLE_X[i] + 0.52, 23.0, it.z, 0, it.sc);
      _col.setHex(stateHex(st.asrs[i])).multiplyScalar(pulse);
      mesh.setColorAt(k, _col);
    }
    // crane glow sprites removed (single draw-call budget) — data layer draws beacon glow
    // dock traffic lights
    for (let i = 0; i < S.sigIdx.dockIn.length; i++) {
      k = S.sigIdx.dockIn[i];
      _col.setHex(stateHex(st.dockIn)).multiplyScalar(bright);
      mesh.setColorAt(k, _col);
    }
    for (let i = 0; i < S.sigIdx.dockOut.length; i++) {
      k = S.sigIdx.dockOut[i];
      _col.setHex(stateHex(st.dockOut)).multiplyScalar(bright);
      mesh.setColorAt(k, _col);
    }
    // station beacons
    _col.setHex(stateHex(st.dockIn)).multiplyScalar(pulse);
    mesh.setColorAt(S.sigIdx.st.dockIn, _col);
    _col.setHex(stateHex(st.dockOut)).multiplyScalar(pulse);
    mesh.setColorAt(S.sigIdx.st.dockOut, _col);
    _col.setHex(stateHex(st.agv)).multiplyScalar(pulse);
    mesh.setColorAt(S.sigIdx.st.agv, _col);
    // AGV beacons
    for (let i = 0; i < 4; i++) {
      k = S.sigIdx.agv[i];
      const a = S.agv[i];
      setPart(mesh, k, a.x - 0.95 * Math.cos(a.yaw), 1.32, a.z + 0.95 * Math.sin(a.yaw), 0, S.sigItems[k].sc);
      _col.setHex(a.charging ? 0xf2a73b : stateHex(st.agv)).multiplyScalar(pulse);
      mesh.setColorAt(k, _col);
    }
    // forklift beacons
    for (let i = 0; i < 2; i++) {
      k = S.sigIdx.fl[i];
      const f = S.fork[i];
      setPart(mesh, k, f.x - 0.1, 2.62, f.z, 0, S.sigItems[k].sc);
      _col.setHex(stateHex(st.asrs[0])).multiplyScalar(pulse);
      mesh.setColorAt(k, _col);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }

  /* ==========================================================
     2.0 CLOSE PASS + semantic registrations
     ========================================================== */
  function buildLogisticsClose(parent) {
    S.close = {};
    buildRackClose(parent);
    buildCraneClose(parent);
    buildDocksClose(parent);
    buildTruckClose(parent);
    buildAgvClose(parent);
    buildForkliftClose(parent);
    buildAgvBayClose(parent);
    buildYardClose(parent);
    // close-group instances for moving plant need a first pose
    poseCranes(0);
    poseAGVs(0);
    poseForklifts(0);
  }

  function registerLogisticsModels() {
    const K = window.KIT2;
    if (!K || typeof K.registerModel !== "function") return;
    const focus = [
      /* aisle A: an elevated three-quarter view shows the whole crane mast
         above the rack tops rather than only the rack faces. */
      { tx: AISLE_X[0], ty: 9.0, tz: 2.0, azim: -0.86, elev: 0.42, dist: 28, fov: 40 },
      { tx: AISLE_X[1], ty: 9.0, tz: 0.0, azim: 0.02, elev: 0.29, dist: 24, fov: 37 },
      { tx: AISLE_X[2], ty: 9.0, tz: 0.0, azim: 0.01, elev: 0.29, dist: 24, fov: 37 },
    ];
    for (let i = 0; i < 3; i++) {
      const st = S.stations.asrs[i];
      K.registerModel({
        id: st.id, zone: st.zone, title: st.name, kind: st.kind, stationIds: [st.id],
        parts: {
          rackingClose: S.close.racks,
          craneClose: S.close.cranes,
          craneBridge: S.craneMesh.bridge,
          craneCarriage: S.craneMesh.carriage,
          craneFork: S.craneMesh.fork,
          craneLoads: S.craneMesh.loads,
          craneDetailBridge: S.craneMesh.closeBridge,
          craneDetailCarriage: S.craneMesh.closeCarriage,
          craneDetailFork: S.craneMesh.closeFork,
        },
        anchors: { focus: focus[i] },
        tags: ["logistics", "z01", "cell-store", "stacker-crane", "crane", "ev-sedan"],
      });
    }
    K.registerModel({
      id: "DOCK-IN", zone: "Z01", title: S.stations.dockIn.name, kind: "dock", stationIds: ["DOCK-IN"],
      parts: {
        dockClose: S.close.dockIn,
        trucksWest: S.close.trucksWest,
        rackingClose: S.close.racks,
        forkliftClose: S.close.forklift,
      },
      anchors: {
        focus: { tx: WEST.wallOut - 0.75, ty: 2.8, tz: 0.0, azim: -1.05, elev: 0.27, dist: 25, fov: 38 },
      },
      tags: ["logistics", "z01", "cell-store", "dock", "doors", "inbound", "ev-sedan"],
    });
    K.registerModel({
      id: "AGV-01", zone: "Z01", title: S.stations.agv.name, kind: "agv", stationIds: ["AGV-01"],
      parts: {
        fleetBody: S.agvMesh.body,
        fleetLoads: S.agvMesh.load,
        fleetClose: S.close.agv,
        chargingBay: S.close.agvBay,
        forkliftClose: S.close.forklift,
      },
      anchors: {
        focus: { tx: CHARGE_BAY.x, ty: 1.20, tz: CHARGE_BAY.z, azim: 1.47, elev: 0.30, dist: 19, fov: 42 },
      },
      tags: ["logistics", "z01", "cell-store", "agv", "charging", "cell-kit", "ev-sedan"],
    });
    K.registerModel({
      id: "DOCK-OUT", zone: "Z07", title: S.stations.dockOut.name, kind: "dock", stationIds: ["DOCK-OUT"],
      parts: {
        dockClose: S.close.dockOut,
        trucksEast: S.close.trucksEast,
        yardClose: S.close.yard,
      },
      anchors: {
        focus: { tx: EAST.wallOut + 0.75, ty: 2.8, tz: 20.0, azim: 1.05, elev: 0.27, dist: 25, fov: 38 },
      },
      tags: ["logistics", "z07", "dock", "doors", "dispatch", "eol", "EOL-01", "chg", "CHG-01", "handoff", "ev-sedan"],
    });
  }

  /* ==========================================================
     tick
     ========================================================== */
  function tick(t, dt) {
    const spd = SIM.speed || 1;
    // cranes
    for (let i = 0; i < 3; i++) {
      const c = S.cranes[i];
      const st = S.stations.asrs[i];
      const run = st.state === "run" ? 1 : st.state === "idle" ? 0.35 : 0;
      if (run > 0) {
        c.phase += (dt * spd * run) / c.period;
        if (c.phase >= 1) {
          c.phase -= 1;
          c.cycle++;
          craneTargets(c);
        }
      }
    }
    poseCranes(dt);
    // conveyor pallets (~0.4 m/s, stopped with the inbound flow)
    const convRun = S.stations.dockIn.state === "down" ? 0 : 1;
    const span = CONV_X1 - CONV_X0 - 0.6;
    for (let i = 0; i < S.convPallets.length; i++) {
      const cp = S.convPallets[i];
      cp.d = (cp.d + dt * spd * 0.42 * convRun) % span;
      const x = CONV_X0 + 0.3 + cp.d;
      setPartFull(S.convMesh, i, x, CONV_Y + 0.09, CONV_Z, 0, 1, 1, 1);
    }
    S.convMesh.instanceMatrix.needsUpdate = true;
    // AGV fleet + forklifts
    poseAGVs(dt);
    poseForklifts(dt);
    updateSignals();

    // SIM agv + zone wip (throttled)
    S.timers.agv = (S.timers.agv || 0) + dt;
    if (S.timers.agv > 0.5) {
      S.timers.agv = 0;
      const st = S.stations.agv;
      SIM.agv.total = 4;
      SIM.agv.active = st.state === "down" ? 0 : st.state === "idle" ? 2 : 3;
      for (let i = 0; i < 4; i++) SIM.agv.battery[i] = Math.round(S.agv[i].batt * 100) / 100;
    }
    S.timers.wip = (S.timers.wip || 0) + dt;
    if (S.timers.wip > 2.5) {
      S.timers.wip = 0;
      const n = 230 + Math.round(70 * (0.5 + 0.5 * Math.sin(SIM.t * 0.21)));
      SIM.wip("Z01", n);
    }
  }

  /* ==========================================================
     builder
     ========================================================== */
  window.buildLogistics = function () {
    /* re-entrant state for the 2.0 close-detail pass */
    S.cranes = [];
    S.craneMesh = {};
    S.craneSprite = [];
    S.agv = [];
    S.agvMesh = {};
    S.agvProxy = [];
    S.fork = [];
    S.forkMesh = {};
    S.convMesh = null;
    S.convPallets = [];
    S.signals = null;
    S.sigIdx = { crane: [], agv: [], fl: [], dockIn: [], dockOut: [], st: {} };
    S.timers = {};
    S.vcDetailMat = null;
    S.vcStaticMat = null;
    S.labelMat = null;
    S.labelTex = null;
    S.close = {};
    S.rackLoads = null;
    S.trailerSpecs = [];
    S.tractorSpecs = [];
    S.yardContainers = [];

    const group = new T.Group();
    group.name = "logistics";
    scene.add(group);
    S.group = group;

    const sg = new T.Group();
    sg.name = "logistics-static";
    group.add(sg);
    S.staticG = sg;

    // module-local materials
    S.mats = {
      containerDark: new T.MeshStandardMaterial({
        map: TEX.container, color: 0x4a525a, roughness: 0.66, metalness: 0.28, envMapIntensity: 0.7,
      }),
      carton: new T.MeshStandardMaterial({
        map: makeCartonTexture(), roughness: 0.88, metalness: 0.02, envMapIntensity: 0.5,
      }),
    };

    // --- stations ---
    S.stations.asrs = [];
    for (let i = 0; i < 3; i++) {
      S.stations.asrs.push(SIM.registerStation({
        id: "ASRS-0" + (i + 1), zone: "Z01",
        name: "电芯与材料堆垛机 0" + (i + 1) + " · 巷道 " + "ABC"[i] + " / CELL STORE CRANE " + "ABC"[i],
        kind: "crane", cycle: 58 + i * 5,
        beacon: { x: AISLE_X[i] + 0.52, y: 23.2, z: 0 },
        allowFault: true,
      }));
    }
    S.stations.dockIn = SIM.registerStation({
      id: "DOCK-IN", zone: "Z01", name: "电芯与材料入库 · 3 门 / CELL INBOUND", kind: "dock", cycle: 74,
      beacon: { x: WEST.wallIn + 0.6, y: 5.6, z: 0 },
    });
    S.stations.agv = SIM.registerStation({
      id: "AGV-01", zone: "Z01", name: "电芯供料 AGV · 4 台 / CELL KIT AGV", kind: "agv", cycle: 46,
      beacon: { x: CHARGE_BAY.x + 1.7, y: 2.2, z: CHARGE_BAY.z },
    });
    S.stations.dockOut = SIM.registerStation({
      id: "DOCK-OUT", zone: "Z07", name: "发运月台 · 2 门 / OUTBOUND DOCKS", kind: "dock", cycle: 82,
      beacon: { x: EAST.wallIn - 0.6, y: 5.6, z: 20 },
    });

    // --- geometry ---
    buildRacking(sg);
    buildCranes(group);
    buildConveyor(sg, group);
    buildInbound(sg, group);
    buildOutbound(sg, group);
    buildEastYard(sg, group);
    buildAGVs(sg, group);
    buildForklifts(sg, group);
    buildCellStaging(sg, group);
    buildSignAtlas(sg);
    buildPicks(sg, group);
    buildSignals(group);

    // static vertex-coloured utility batch (ramps, markings, small cabinets)
    flushStaticVC(sg);

    // merge all static geometry (one draw per material)
    mergeStatic(sg);

    // shadow-pass budget: only structure + vehicles cast (not paint / greebles)
    const castMats = [MAT.steel, MAT.steelDark, MAT.container, S.mats.containerDark,
      MAT.truckDark, MAT.truckWhite, MAT.tyre, MAT.pallet, MAT.cardboard];
    sg.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh) return;
      if (castMats.indexOf(o.material) < 0) o.castShadow = false;
    });

    /* 2.0 close detail is created only after the legacy static merge so
       each group keeps its own distance LOD and draw-call budget. */
    buildLogisticsClose(group);
    registerLogisticsModels();

    // run one pose so the first frame is correct
    updateSignals();

    addTick(tick);
  };
})();
