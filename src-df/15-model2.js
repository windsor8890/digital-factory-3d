/* ============================================================
   15 · model2 — semantic model registry + distance LOD for DF-01 2.0
   ------------------------------------------------------------
   This layer is deliberately additive: the existing builders keep
   producing their merged geometry, while 2.0 hero detail is registered
   as a close-range group and described in the model manifest.

   API
     KIT2.group(name[, parent])
     KIT2.closeGroup(parent, name, { maxDist, minDist?, tags? })
     KIT2.registerModel({ id, zone, stationIds, parts, anchors, ... })
     KIT2.forStation(stationId)
     KIT2.anchorFor(stationId, name)
     KIT2.update(camera)                 // called by boot each frame
     KIT2.summary()                      // QA / docs

   Close groups are regular THREE groups, added to the scene and filled
   with meshes by the zone builders. They are visibility-switched using
   their world-space bounding box; no geometry or material is cloned.
   ============================================================ */
(function () {
  "use strict";

  const models = new Map();
  const details = [];
  const _center = new T.Vector3();
  const _size = new T.Vector3();
  const _box = new T.Box3();
  const _max = new T.Vector3();

  function boxOf(group) {
    if (!group) return null;
    if (!group.updateMatrixWorld) return null;
    group.updateMatrixWorld(true);
    _box.setFromObject(group);
    if (_box.isEmpty()) return null;
    return _box;
  }

  function addUnique(arr, values) {
    if (!values) return arr;
    for (const v of values) if (arr.indexOf(v) < 0) arr.push(v);
    return arr;
  }

  const KIT2 = {
    version: "2.0",
    models: models,
    details: details,
    shellMode: "cutaway",

    group: function (name, parent) {
      const g = new T.Group();
      g.name = name || "kit2-group";
      if (parent) parent.add(g);
      return g;
    },

    /* Create a group whose visibility follows camera distance.
       Call after the parent's own mergeStatic pass so its meshes stay
       independent, fill it, merge it, and let KIT2.update do the rest. */
    closeGroup: function (parent, name, opts) {
      const o = opts || {};
      const g = new T.Group();
      g.name = name || "kit2-close";
      if (parent) parent.add(g);
      const rec = {
        group: g,
        maxDist: o.maxDist === undefined ? 55 : o.maxDist,
        minDist: o.minDist === undefined ? 0 : o.minDist,
        tags: o.tags ? o.tags.slice() : [],
        box: null,
        visible: true,
      };
      details.push(rec);
      return g;
    },

    /* Register or merge a semantic model description.
       id is stable (usually the station id, e.g. PR-01 / AS-01);
       parts/anchors are maps so several builders can contribute to it. */
    registerModel: function (def) {
      if (!def || !def.id) return null;
      let m = models.get(def.id);
      if (!m) {
        m = { id: def.id, zone: def.zone || null, stationIds: [], parts: {}, anchors: {}, tags: [], group: null };
        models.set(def.id, m);
      }
      if (def.zone) m.zone = def.zone;
      if (def.title) m.title = def.title;
      if (def.kind) m.kind = def.kind;
      m.stationIds = addUnique(m.stationIds, def.stationIds || (def.id ? [def.id] : []));
      if (def.parts) Object.assign(m.parts, def.parts);
      if (def.anchors) Object.assign(m.anchors, def.anchors);
      if (def.tags) addUnique(m.tags, def.tags);
      if (def.group) {
        m.group = def.group;
        const b = boxOf(def.group);
        if (b) m.bounds = { min: b.min.toArray(), max: b.max.toArray() };
      }
      if (def.lod) Object.assign(m, { lod: def.lod });
      return m;
    },

    forStation: function (stationId) {
      for (const m of models.values()) {
        if (m.stationIds && m.stationIds.indexOf(stationId) >= 0) return m;
      }
      return models.get(stationId) || null;
    },

    anchorFor: function (stationId, name) {
      const m = KIT2.forStation(stationId);
      if (!m || !m.anchors) return null;
      return m.anchors[name || "focus"] || null;
    },

    update: function (camera) {
      if (!camera) return;
      const p = camera.position;
      for (let i = 0; i < details.length; i++) {
        const rec = details[i];
        if (!rec.box) {
          const b = boxOf(rec.group);
          rec.box = b ? b.clone() : null;
        }
        if (!rec.box) {
          if (rec.group.visible) rec.group.visible = false;
          rec.visible = false;
          continue;
        }
        rec.box.getCenter(_center);
        const d = p.distanceTo(_center);
        const on = d <= rec.maxDist && d >= rec.minDist;
        if (rec.group.visible !== on) rec.group.visible = on;
        rec.visible = on;
      }
    },

    summary: function () {
      let visible = 0;
      for (const r of details) if (r.visible) visible++;
      return {
        version: KIT2.version,
        shellMode: KIT2.shellMode,
        models: models.size,
        closeGroups: details.length,
        closeGroupsVisible: visible,
        modelIds: Array.from(models.keys()),
      };
    },
  };

  window.KIT2 = KIT2;
  window.MODEL2 = KIT2;
})();
