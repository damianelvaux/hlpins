// hogwarts-pins client: the pins window (ui/menu.html) and the name plates above heads (ui/pins.html).
(() => {
  const R = "hogwarts-pins";
  const MENU_URL = `fw://resources/${R}/ui/menu.html`;
  const PLATES_URL = `fw://resources/${R}/ui/pins.html`;
  let cfg = { openKey: "", plates: { enabled: true, hideNativeNametags: true, showOwn: false, range: 2000, size: 40, lift: 32 } };

  const safe = (fn, fallback) => { try { return fn(); } catch (_) { return fallback; } };
  const parse = (raw) => { if (raw && typeof raw === "object") return raw; try { return JSON.parse(String(raw)); } catch (_) { return {}; } };
  const server = (name, payload) => safe(() => Events.emitServer(`${R}:${name}`, JSON.stringify(payload ?? {})));

  // ------------------------------------------------------------ the pins window
  const menu = { view: -1, ready: false, open: false, last: null, at: 0 };
  const page = (name, payload) => { if (menu.view >= 0 && menu.ready) safe(() => Web.emit(menu.view, name, payload ?? {})); };
  function ensureMenu() {
    if (menu.view >= 0) return menu.view;
    menu.view = safe(() => Web.createView(MENU_URL, { visible: false, zIndex: 880 }), -1);
    if (menu.view < 0) return -1;
    Web.on(menu.view, "ready", () => { menu.ready = true; if (menu.last) page("bundle", menu.last); });
    Web.on(menu.view, "close", () => hideMenu());
    for (const ev of ["wear", "award", "wear-for", "title", "pin-save", "pin-delete"]) Web.on(menu.view, ev, (p) => server(ev, parse(p)));
    return menu.view;
  }
  function showMenu() {
    if (ensureMenu() < 0) { safe(() => Game.notify("The pins window is unavailable.")); return; }
    menu.open = true; menu.at = Date.now();
    safe(() => Web.showView(menu.view)); safe(() => Web.focusView(menu.view));
    safe(() => Game.lockControls(true));
    server("open");
  }
  function hideMenu() {
    if (!menu.open) return;
    menu.open = false;
    safe(() => Web.focusView(menu.view, false)); safe(() => Web.hideView(menu.view));
    safe(() => Game.lockControls(false));
  }
  Events.on(`${R}:show`, () => showMenu());
  Events.on(`${R}:bundle`, (raw) => { menu.last = parse(raw); page("bundle", menu.last); });
  Events.on(`${R}:toast`, (raw) => page("toast", parse(raw)));

  let keyFn = null, keyName = "";
  function bindKey() {
    if (keyFn) safe(() => Key.unbind(keyName, "down", keyFn));
    keyFn = null; keyName = String(cfg.openKey || "").toLowerCase();
    if (!keyName) return;
    const fn = () => { if (Date.now() - menu.at < 250) return; menu.at = Date.now(); if (menu.open) hideMenu(); else showMenu(); };
    if (safe(() => Key.bind(keyName, "down", fn), false)) keyFn = fn;
  }

  // ------------------------------------------------------------ name plates
  // A full-screen, see-through view. About 30 times a second every nearby player's position is projected onto the
  // screen and sent to the page, which glides each plate there. Only changes are sent.
  const plates = { view: -1, ready: false, you: -1, list: {}, last: "", smooth: {}, track: {}, far: {}, samples: [], stillSince: 0, lastRoot: null };
  const platesOn = () => !(cfg.plates && cfg.plates.enabled === false);
  const plateEmit = (name, payload) => { if (plates.view >= 0 && plates.ready) safe(() => Web.emit(plates.view, name, payload ?? {})); };
  function ensurePlates() {
    if (plates.view >= 0 || !platesOn()) return;
    plates.view = safe(() => Web.createView(PLATES_URL, { visible: true, focus: false, x: 0, y: 0, width: 0, height: 0, zIndex: 600 }), -1);
    if (plates.view < 0) return;
    Web.on(plates.view, "pins-ready", () => { plates.ready = true; plateEmit("pins", { pins: plates.list }); });
  }
  function applyNativeNametags() {
    const hide = platesOn() && cfg.plates.hideNativeNametags !== false;
    safe(() => Nametags.setVisible(!hide));
    if (hide) { safe(() => Nametags.setHealthVisible(false)); safe(() => Nametags.setSelfVisible(false)); }
  }
  Events.on(`${R}:config`, (raw) => {
    const c = parse(raw);
    cfg = { ...cfg, ...c, plates: { ...cfg.plates, ...(c.plates || {}) } };
    bindKey(); applyNativeNametags();
    if (!platesOn() && plates.view >= 0) { safe(() => Web.destroyView(plates.view)); plates.view = -1; plates.ready = false; }
  });
  Events.on(`${R}:plates`, (raw) => {
    const d = parse(raw);
    plates.you = Number(d.you);
    plates.list = d.plates || {};
    ensurePlates();
    plateEmit("pins", { pins: plates.list });
  });

  // Your own head height above your body, learnt as the median of samples taken while standing still and not
  // seated (60 at most), then used for every plate: other players' plates sit on their body position plus it.
  function headHeight(me) {
    const b = safe(() => LocalPlayer.getBonePosition("head"), null);
    const moved = !plates.lastRoot || Math.hypot(me.x - plates.lastRoot.x, me.y - plates.lastRoot.y, me.z - plates.lastRoot.z) >= 1;
    plates.lastRoot = { x: me.x, y: me.y, z: me.z };
    const seated = !!safe(() => LocalPlayer.getAnchor(), null);
    if (moved || seated) plates.stillSince = Date.now();
    const S = plates.samples;
    if (b && Date.now() - plates.stillSince > 1500 && S.length < 60) {
      const raw = b.z - me.z;
      let fits = Number.isFinite(raw);
      if (fits && S.length >= 10) { const m = S.slice().sort((x, y) => x - y)[Math.floor(S.length / 2)]; fits = Math.abs(raw - m) <= 12; }
      if (fits) S.push(raw);
    }
    return S.length ? S.slice().sort((x, y) => x - y)[Math.floor(S.length / 2)] : 64;
  }
  Events.on("anchorReleased", () => { plates.stillSince = Date.now(); });

  function plateFrame() {
    if (plates.view < 0 || !plates.ready) return;
    const pc = cfg.plates || {};
    const range = Number(pc.range) || 2000, big = Number(pc.size) || 40, lift = Number.isFinite(Number(pc.lift)) ? Number(pc.lift) : 32, lead = 0.05;
    const ids = Object.keys(plates.list);
    const me = safe(() => LocalPlayer.getPosition(), null);
    const pos = {};
    if (ids.length && me && !menu.open) {
      const dz = headHeight(me), now = Date.now();
      let scr = null;
      for (const id of ids) {
        if (plates.far[id] > now) continue; // out of range last time: look again in a second, not every frame
        const nid = Number(id), self = nid === plates.you;
        if (self && pc.showOwn !== true) continue;
        const body = self ? me : safe(() => Character.pose(nid), null);
        if (!body || !Number.isFinite(body.z)) continue;
        const head = { x: body.x, y: body.y, z: body.z + dz + lift };
        const d = Math.hypot(head.x - me.x, head.y - me.y, head.z - me.z);
        if (d > range) { plates.far[id] = now + 1000; continue; }
        // lead the plate along the character's movement a little (the page paints a frame or two later)
        const tr = plates.track[id];
        let vx = 0, vy = 0, vz = 0;
        if (tr && now - tr.t < 200 && now > tr.t) {
          const dt = (now - tr.t) / 1000;
          vx = tr.vx + ((head.x - tr.x) / dt - tr.vx) * 0.25; vy = tr.vy + ((head.y - tr.y) / dt - tr.vy) * 0.25; vz = tr.vz + ((head.z - tr.z) / dt - tr.vz) * 0.25;
          if (Math.hypot(vx, vy, vz) > 3000) vx = vy = vz = 0; // teleports
        }
        if (!tr || now > tr.t) plates.track[id] = { x: head.x, y: head.y, z: head.z, t: now, vx, vy, vz };
        const at = { x: head.x + vx * lead, y: head.y + vy * lead, z: head.z + vz * lead };
        let sp = safe(() => Camera.worldToScreen(typeof Vector3 === "function" ? new Vector3(at.x, at.y, at.z) : at), null);
        if (sp && (sp.x > 1.5 || sp.y > 1.5)) { // pixels rather than fractions
          if (!scr) scr = safe(() => Web.getScreenSize(), null) || { width: 1920, height: 1080 };
          sp = { x: sp.x / (scr.width || 1920), y: sp.y / (scr.height || 1080) };
        }
        if (!sp || sp.x < 0 || sp.x > 1 || sp.y < 0 || sp.y > 1) continue;
        const s = Math.round(Math.max(18, Math.min(big, big * 600 / Math.max(1, d))));
        pos[id] = { x: Math.round(sp.x * 100000) / 100000, y: Math.round(sp.y * 100000) / 100000, s };
      }
    }
    const key = JSON.stringify(pos);
    if (key !== plates.last) { plates.last = key; plateEmit("pin-pos", { pos }); }
  }
  setInterval(plateFrame, 33);

  Events.on("resourceStop", (name) => {
    if (name && name !== R) return;
    if (plates.view >= 0) safe(() => Web.destroyView(plates.view));
    if (menu.view >= 0) safe(() => Web.destroyView(menu.view));
    safe(() => Nametags.setVisible(true));
    if (menu.open) safe(() => Game.lockControls(false));
  });
})();
