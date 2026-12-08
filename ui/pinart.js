// Pin artwork shared by the menu and the overhead badges. The shapes and emblems are cast-metal artwork
// (ui/pins/s-*.png and e-*.png), stored as greyscale and tinted to the pin's metal with an SVG filter, so any
// shape and emblem can be cast in any metal.
(function () {
  const METALS = {
    gold: { hi: "#fbefc4", mid: "#c39a45", lo: "#5c4114", patina: "#3a2a0c" },
    silver: { hi: "#f4f2ec", mid: "#a29f97", lo: "#4d4a44", patina: "#2c2a26" },
    bronze: { hi: "#efc79c", mid: "#9e6a3c", lo: "#4b2c14", patina: "#2c180a" },
    obsidian: { hi: "#b9b4d6", mid: "#4a4466", lo: "#120f1e", patina: "#07060c" },
    ruby: { hi: "#ffc2b8", mid: "#b3302a", lo: "#4a0d0b", patina: "#220504" },
    emerald: { hi: "#c8f5d2", mid: "#2f8a52", lo: "#0b3a1d", patina: "#04180b" },
    sapphire: { hi: "#c8d8ff", mid: "#3a5fb8", lo: "#0e1e4a", patina: "#060d22" },
  };
  // shape: [image width, image height, inner field x, y, w, h as fractions of the image]
  const SHAPES = {
    shield: [181, 196, 0.099, 0.128, 0.807, 0.735],
    heater: [173, 200, 0.121, 0.135, 0.757, 0.73],
    ornate: [201, 198, 0.114, 0.126, 0.771, 0.727],
    laurel: [196, 183, 0.179, 0.137, 0.648, 0.71],
    round: [212, 174, 0.16, 0.098, 0.679, 0.822],
    compass: [178, 176, 0.197, 0.21, 0.624, 0.614],
    wreath: [201, 186, 0.209, 0.172, 0.582, 0.645],
    oval: [217, 150, 0.092, 0.113, 0.811, 0.793],
    diamond: [205, 192, 0.166, 0.182, 0.673, 0.646],
    starburst: [198, 174, 0.187, 0.184, 0.626, 0.632],
    hexagon: [163, 171, 0.092, 0.129, 0.81, 0.754],
    arch: [161, 176, 0.155, 0.148, 0.683, 0.761],
    tablet: [218, 146, 0.073, 0.178, 0.853, 0.651],
    plaque: [215, 154, 0.074, 0.227, 0.847, 0.552],
    cartouche: [256, 121, 0.082, 0.198, 0.828, 0.554],
    banner: [129, 172, 0.256, 0.081, 0.504, 0.733],
    castlebanner: [126, 176, 0.278, 0.097, 0.452, 0.727],
    ribbon: [256, 81, 0.098, 0.185, 0.793, 0.691],
    none: null,
  };
  const SHAPE_NAMES = { shield: "Shield", heater: "Heater shield", ornate: "Ornate shield", laurel: "Laurel shield", round: "Round medal", compass: "Compass ring", wreath: "Wreath ring", oval: "Oval cameo", diamond: "Diamond", starburst: "Pointed diamond", hexagon: "Hexagon", arch: "Arched window", tablet: "Tablet", plaque: "Plaque", cartouche: "Cartouche", banner: "Hanging banner", castlebanner: "Castle banner", ribbon: "Ribbon scroll", none: "No shape (emblem only)" };
  const EMBLEM_NAMES = { wands: "Crossed wands", wand: "Wand", snitch: "Golden Snitch", broom: "Broom", sortinghat: "Sorting Hat", trophy: "Trophy", lion: "Lion shield", hshield: "Hogwarts shield", owl: "Owl", books: "Books", sealedscroll: "Sealed scroll", potion: "Potion", cauldron: "Cauldron", crystalball: "Crystal ball", spectacles: "Spectacles", key: "Key", hourglass: "Hourglass", quill: "Quill", letter: "Letter", stag: "Stag Patronus", chessknight: "Chess knight", flask: "Flask", goblet: "Goblet", laurelbranch: "Laurel branch", star: "Star", wingedkey: "Winged key", book: "Hogwarts book", scroll: "Scroll", starshield: "Star shield", medal: "Medal", ribbonbanner: "Ribbon", crown: "Crown", wreath: "Laurel wreath", knight: "Knight", compass: "Compass", castle: "Castle banner", compassstar: "Compass star", gm: "GM letters", admin: "ADMIN letters", prefect: "Prefect P" };
  const EMBLEMS = Object.keys(EMBLEM_NAMES);
  // older pins named emblems and shapes that the new artwork replaced
  const EMBLEM_ALIAS = { cup: "trophy", leaf: "laurelbranch", flame: "star", snowflake: "compassstar", shield: "starshield", lightning: "wand", moon: "crystalball", heart: "medal", timeturner: "hourglass", feather: "quill", frog: "medal", serpent: "hshield", eagle: "hshield", badger: "hshield" };
  const SHAPE_ALIAS = { star: "starburst" };
  const emblemId = (e) => (EMBLEM_NAMES[e] ? e : EMBLEM_ALIAS[e] || "star");
  const shapeId = (s) => (s && SHAPES[s] !== undefined ? s : SHAPE_ALIAS[s] || "shield");
  const hex = (c) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(3));
  const ramp = (cols) => { const v = cols.map(hex); return ["R", "G", "B"].map((ch, k) => `<feFunc${ch} type="table" tableValues="${v.map((x) => x[k]).join(" ")}"/>`).join(""); };
  let seq = 0;
  // tight: crop the empty space above and below the artwork (name plates), so a wide, short pin such as a ribbon sits
  // just above the title instead of floating; the width, and so the pin's size, is unchanged.
  function svg(p, size, tight) {
    const id = "pa" + (++seq);
    const m = METALS[p.metal] || METALS.gold;
    const sk = shapeId(p.shape), sh = SHAPES[sk], ek = emblemId(p.emblem);
    let shapeImg = "", box = [8, 8, 84, 94], shapeY = null;
    if (sh) {
      const ss = Math.max(0.5, Math.min(1.5, Number(p.shapeScale) || 1));
      const k = Math.min(96 / sh[0], 106 / sh[1]) * ss, dw = sh[0] * k, dh = sh[1] * k, x = 50 - dw / 2, y = 55 - dh / 2;
      shapeY = [y, y + dh];
      shapeImg = `<image href="${window.PinArtBase || ""}pins/s-${sk}.png" x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${dw.toFixed(2)}" height="${dh.toFixed(2)}" filter="url(#${id}s)"/>`;
      // the emblem sits in the shape's inner area at its normal size, so Shape size never resizes the emblem
      const k0 = k / ss, dw0 = sh[0] * k0, dh0 = sh[1] * k0, x0 = 50 - dw0 / 2, y0 = 55 - dh0 / 2;
      const pad = 0.1, bw = sh[4] * dw0, bh = sh[5] * dh0;
      box = [x0 + sh[2] * dw0 + bw * pad, y0 + sh[3] * dh0 + bh * pad, bw * (1 - 2 * pad), bh * (1 - 2 * pad)];
    }
    const es = Math.max(0.4, Math.min(2, Number(p.emblemScale) || 1));
    if (es !== 1) { const cx = box[0] + box[2] / 2, cy = box[1] + box[3] / 2; box = [cx - box[2] * es / 2, cy - box[3] * es / 2, box[2] * es, box[3] * es]; }
    const shadow = (dx, dy, b, o) => `<feGaussianBlur in="SourceAlpha" stdDeviation="${b}"/><feOffset dx="${dx}" dy="${dy}" result="o"/><feFlood flood-color="#000" flood-opacity="${o}"/><feComposite in2="o" operator="in" result="sh"/>`;
    let vy = 0, vh = 110;
    if (tight) { const top = Math.min(box[1], shapeY ? shapeY[0] : Infinity) - 3, bot = Math.max(box[1] + box[3], shapeY ? shapeY[1] : -Infinity) + 4; vy = Math.max(0, top); vh = Math.max(20, Math.min(110, bot) - vy); }
    const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${vy.toFixed(2)} 100 ${vh.toFixed(2)}" overflow="visible" width="${size}" height="${Math.round(size * vh / 100)}">
      <defs>
        <filter id="${id}s" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feComponentTransfer in="SourceGraphic" result="c">${ramp([m.patina, m.lo, m.mid, m.hi])}</feComponentTransfer>${shadow(1.2, 1.8, 1.4, 0.55)}<feMerge><feMergeNode in="sh"/><feMergeNode in="c"/></feMerge></filter>
        <filter id="${id}e" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feComponentTransfer in="SourceGraphic" result="c">${ramp([m.lo, m.mid, m.hi, "#ffffff"])}</feComponentTransfer>${shadow(0.9, 1.3, 1, 0.8)}<feMerge><feMergeNode in="sh"/><feMergeNode in="c"/></feMerge></filter>
      </defs>
      ${shapeImg}
      <image href="${window.PinArtBase || ""}pins/e-${ek}.png" x="${box[0].toFixed(2)}" y="${box[1].toFixed(2)}" width="${box[2].toFixed(2)}" height="${box[3].toFixed(2)}" preserveAspectRatio="xMidYMid meet" filter="url(#${id}e)"/>
    </svg>`;
    const wrap = document.createElement("span");
    wrap.innerHTML = out; // built only from the fixed tables above
    return wrap.firstElementChild;
  }
  // Pin effects: a wrapper around the badge. CSS is added to the page once. Kept deliberately subtle:
  // soft glows, slow timings and tiny particles. Old ids still work so saved pins don't break.
  const EFFECTS = ["", "twinkle", "swirl", "motes", "shimmer", "fireflies", "glint", "glow", "sparkle", "float", "pulse", "spin", "aura", "flame", "frost", "prism", "spectral", "shadow", "storm", "orbit", "sway", "heartbeat"];
  const EFFECT_NAMES = { "": "No effect", twinkle: "Twinkling stars", swirl: "Magic swirl", motes: "Drifting gold dust", shimmer: "Soft shimmer", fireflies: "Fireflies",
    glint: "Glint", glow: "Soft glow", sparkle: "Sparkles", float: "Floating", pulse: "Gentle pulse", spin: "Slow turn",
    aura: "Aura (metal colour)", flame: "Warm embers", frost: "Frost & snowflakes", prism: "Prismatic tint", spectral: "Spectral (ghostly)",
    shadow: "Wisps of smoke", storm: "Distant lightning", orbit: "Orbiting mote", sway: "Gentle sway", heartbeat: "Heartbeat" };
  const rgba = (h, al) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); if (!m) return `rgba(255,226,150,${al})`; const n = parseInt(m[1], 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${al})`; };
  function css() {
    if (document.getElementById("pinart-fx")) return;
    const s = document.createElement("style"); s.id = "pinart-fx";
    s.textContent = `.pfx { position: relative; display: inline-block; line-height: 0; }
      .pfx svg { display: block; }
      .pfx > span { pointer-events: none; }
      .pfx .pfd { position: absolute; width: 3.5%; min-width: 2px; aspect-ratio: 1; border-radius: 50%; background: #fffbe8; box-shadow: 0 0 3px 1px rgba(255,236,170,0.75); opacity: 0; }
      .pfx .pfd.star { width: 7%; min-width: 4px; background: radial-gradient(circle, #fffdf2 0 18%, rgba(255,240,190,0) 60%); box-shadow: none; }
      .pfx .pfd.star::before, .pfx .pfd.star::after { content: ""; position: absolute; left: 50%; top: 50%; width: 100%; height: 12%; background: linear-gradient(90deg, rgba(255,246,210,0), #fffaf0, rgba(255,246,210,0)); transform: translate(-50%, -50%); }
      .pfx .pfd.star::after { transform: translate(-50%, -50%) rotate(90deg); }
      .pfx-twinkle .pfd { animation: pfxTwk 3.6s ease-in-out infinite; }
      @keyframes pfxTwk { 0%, 100% { opacity: 0; transform: scale(0.4); } 50% { opacity: 0.9; transform: scale(1); } }
      .pfx .pfr { position: absolute; left: 50%; top: 50%; width: 0; height: 0; }
      .pfx .pfr > i { position: absolute; left: 0; top: 0; width: 0; height: 0; animation: pfxRot 5.5s linear infinite; }
      .pfx .pfr > i > b { position: absolute; width: 4px; height: 4px; margin: -2px; border-radius: 50%; background: #fff7dc; box-shadow: 0 0 4px 1px var(--pfx-a); animation: pfxDepth 5.5s linear infinite; }
      .pfx .pfr > i > b.tail { width: 3px; height: 3px; margin: -1.5px; opacity: 0.5; }
      @keyframes pfxRot { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      @keyframes pfxDepth { 0%, 100% { opacity: 0.85; } 50% { opacity: 0.15; } }
      .pfx-motes .pfd, .pfx-fireflies .pfd { animation: pfxMote 6s ease-in-out infinite; }
      @keyframes pfxMote { 0% { opacity: 0; transform: translate(0, 0); } 25% { opacity: 0.8; } 75% { opacity: 0.6; } 100% { opacity: 0; transform: translate(var(--dx), var(--dy)); } }
      .pfx .pfd.fly { background: #f4ffc8; box-shadow: 0 0 4px 2px rgba(200,255,120,0.55); }
      .pfx-fireflies .pfd { animation-name: pfxFly; animation-duration: 7s; }
      @keyframes pfxFly { 0%, 100% { opacity: 0; transform: translate(0, 0); } 20% { opacity: 0.85; } 40% { opacity: 0.2; transform: translate(calc(var(--dx) * 0.6), calc(var(--dy) * 0.4)); } 60% { opacity: 0.8; } 85% { opacity: 0.1; transform: translate(var(--dx), var(--dy)); } }
      .pfx .pfsh { position: absolute; left: 16%; top: 16%; width: 68%; height: 68%; border-radius: 50%; overflow: hidden; mix-blend-mode: screen; }
      .pfx .pfsh::before { content: ""; position: absolute; top: -20%; bottom: -20%; width: 40%; left: -60%; background: linear-gradient(100deg, rgba(255,255,255,0), rgba(255,250,225,0.4), rgba(255,255,255,0)); transform: skewX(-12deg); animation: pfxSweep 6s ease-in-out infinite; }
      @keyframes pfxSweep { 0%, 55% { left: -60%; } 85%, 100% { left: 120%; } }
      .pfx-glow svg { animation: pfxGlow 4s ease-in-out infinite; }
      @keyframes pfxGlow { 0%,100% { filter: drop-shadow(0 0 1px rgba(255,226,150,0.3)); } 50% { filter: drop-shadow(0 0 4px rgba(255,226,150,0.55)); } }
      .pfx-pulse svg { animation: pfxPulse 3.4s ease-in-out infinite; }
      @keyframes pfxPulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.03); } }
      .pfx-float svg { animation: pfxFloat 4.5s ease-in-out infinite; }
      @keyframes pfxFloat { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-3%); } }
      .pfx-spin svg { animation: pfxSpin 10s ease-in-out infinite; }
      @keyframes pfxSpin { 0%, 20% { transform: perspective(200px) rotateY(0deg); } 50%, 70% { transform: perspective(200px) rotateY(180deg); } 100% { transform: perspective(200px) rotateY(360deg); } }
      .pfx-glint svg { animation: pfxGlint 5s ease-in-out infinite; }
      @keyframes pfxGlint { 0%, 70%, 100% { filter: brightness(1); } 80% { filter: brightness(1.22) drop-shadow(0 0 2px rgba(255,255,230,0.5)); } 88% { filter: brightness(1.04); } }
      .pfx .pfs { position: absolute; color: #fff6d0; text-shadow: 0 0 3px rgba(255,232,160,0.7); opacity: 0; line-height: 1; animation: pfxTw 3s ease-in-out infinite; }
      @keyframes pfxTw { 0%,100% { opacity: 0; transform: scale(0.4) rotate(0deg); } 50% { opacity: 0.8; transform: scale(1) rotate(45deg); } }
      .pfx-aura svg { animation: pfxAura 4s ease-in-out infinite; }
      @keyframes pfxAura { 0%,100% { filter: drop-shadow(0 0 1px var(--pfx-a)); } 50% { filter: drop-shadow(0 0 5px var(--pfx-a)); } }
      .pfx-flame svg { animation: pfxFlame 2.4s ease-in-out infinite alternate; }
      @keyframes pfxFlame { 0% { filter: drop-shadow(0 -1px 2px rgba(255,150,40,0.4)); } 100% { filter: drop-shadow(0 -2px 4px rgba(255,140,30,0.55)); } }
      .pfx .pfe { position: absolute; bottom: 14%; width: 2.5%; min-width: 2px; aspect-ratio: 1; border-radius: 50%; background: #ffd27a; box-shadow: 0 0 3px 1px rgba(255,140,30,0.6); opacity: 0; animation: pfxEmber 3.6s ease-out infinite; }
      @keyframes pfxEmber { 0% { opacity: 0; transform: translate(0, 0); } 20% { opacity: 0.85; } 100% { opacity: 0; transform: translate(var(--dx), -90%) scale(0.5); } }
      .pfx-frost svg { animation: pfxFrost 4.5s ease-in-out infinite; }
      @keyframes pfxFrost { 0%,100% { filter: drop-shadow(0 0 1px rgba(180,228,255,0.45)); } 50% { filter: drop-shadow(0 0 4px rgba(190,235,255,0.65)) saturate(0.9); } }
      .pfx .pfs.ice { color: #eef9ff; text-shadow: 0 0 3px rgba(150,210,255,0.7); }
      .pfx-prism svg { animation: pfxPrism 8s ease-in-out infinite; }
      @keyframes pfxPrism { 0%,100% { filter: hue-rotate(-18deg); } 50% { filter: hue-rotate(18deg) brightness(1.04); } }
      .pfx-spectral svg { animation: pfxSpectral 5s ease-in-out infinite; }
      @keyframes pfxSpectral { 0%,100% { opacity: 0.95; filter: drop-shadow(0 0 2px rgba(170,225,255,0.5)) saturate(0.8); transform: translateY(0); } 50% { opacity: 0.7; filter: drop-shadow(0 0 5px rgba(170,225,255,0.6)) saturate(0.6) brightness(1.08); transform: translateY(-2%); } }
      .pfx-shadow svg { animation: pfxShadow 4.5s ease-in-out infinite; }
      @keyframes pfxShadow { 0%,100% { filter: drop-shadow(0 0 2px rgba(30,5,50,0.55)); } 50% { filter: drop-shadow(0 0 5px rgba(60,20,90,0.6)); } }
      .pfx .pfm { position: absolute; width: 22%; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(circle, rgba(50,20,70,0.3), rgba(50,20,70,0)); opacity: 0; animation: pfxSmoke 5s ease-out infinite; }
      @keyframes pfxSmoke { 0% { opacity: 0; transform: translate(0,0) scale(0.6); } 30% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--dx), -50%) scale(1.4); } }
      .pfx-storm svg { animation: pfxStorm 6s ease-out infinite; }
      @keyframes pfxStorm { 0%, 62%, 72%, 100% { filter: drop-shadow(0 0 1px rgba(130,165,255,0.35)); } 64% { filter: brightness(1.3) drop-shadow(0 0 4px rgba(190,210,255,0.7)); } 68% { filter: brightness(1.12) drop-shadow(0 0 3px rgba(190,210,255,0.5)); } }
      .pfx .pfo { position: absolute; left: 50%; top: 50%; width: 0; height: 0; animation: pfxOrbit 6s linear infinite; }
      .pfx .pfo span { position: absolute; width: 4px; height: 4px; margin: -2px; border-radius: 50%; background: #fff7dc; box-shadow: 0 0 4px 1px rgba(255,226,150,0.7); }
      @keyframes pfxOrbit { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      .pfx-sway svg { transform-origin: 50% 0%; animation: pfxSway 5s ease-in-out infinite; }
      @keyframes pfxSway { 0%,100% { transform: rotate(-2deg); } 50% { transform: rotate(2deg); } }
      .pfx-heartbeat svg { animation: pfxBeat 2.4s ease-in-out infinite; }
      @keyframes pfxBeat { 0%, 45%, 100% { transform: scale(1); } 10% { transform: scale(1.04); } 20% { transform: scale(1.005); } 30% { transform: scale(1.03); } }`;
    (document.head || document.documentElement).append(s);
  }
  function badge(p, size, tight) {
    css();
    const w = document.createElement("span");
    w.className = `pfx${p.effect ? ` pfx-${p.effect}` : ""}`;
    w.append(svg(p, size, tight));
    const hi = (METALS[p.metal] || METALS.gold).hi;
    w.style.setProperty("--pfx-c", hi); w.style.setProperty("--pfx-a", rgba(hi, 0.55));
    const bits = (cls, n, fn) => { for (let i = 0; i < n; i++) { const s = document.createElement("span"); s.className = cls; fn(s, i); w.append(s); } };
    const at = (s, x, y) => { s.style.left = x + "%"; s.style.top = y + "%"; };
    const e = p.effect;
    if (e === "twinkle") [[8, 14], [82, 8], [90, 52], [12, 78], [50, -2], [70, 86], [-2, 44]].forEach(([x, y], i) => bits(i % 3 ? "pfd" : "pfd star", 1, (s) => { at(s, x, y); s.style.animationDelay = ((i * 1.37) % 3.6).toFixed(2) + "s"; }));
    if (e === "swirl") {
      const r = Math.round(size * 0.5);
      const ring = document.createElement("span"); ring.className = "pfr"; ring.style.transform = "rotate(-18deg) scaleY(0.38)";
      [0, -1.8, -3.6].forEach((d) => {
        const i = document.createElement("i"); i.style.animationDelay = d + "s";
        [[0, ""], [-0.12, "tail"], [-0.24, "tail"]].forEach(([dd, c]) => { const b = document.createElement("b"); if (c) b.className = c; b.style.left = r + "px"; b.style.animationDelay = (d + dd) + "s"; if (dd) { b.style.transform = `rotate(${dd * 70}deg)`; b.style.transformOrigin = `${-r}px 0`; } i.append(b); });
        ring.append(i);
      });
      w.append(ring);
    }
    if (e === "motes") bits("pfd", 6, (s, i) => { at(s, 14 + i * 14, 62 + (i % 3) * 10); s.style.setProperty("--dx", `${(i % 2 ? 1 : -1) * (3 + (i % 3) * 2)}px`); s.style.setProperty("--dy", `${-Math.round(size * 0.5)}px`); s.style.animationDelay = ((i * 1.1) % 6).toFixed(2) + "s"; });
    if (e === "fireflies") bits("pfd fly", 4, (s, i) => { at(s, [6, 84, 20, 72][i], [30, 20, 82, 70][i]); s.style.setProperty("--dx", `${[8, -9, 10, -7][i]}px`); s.style.setProperty("--dy", `${[-6, 8, -9, 5][i]}px`); s.style.animationDelay = (i * 1.75) + "s"; });
    if (e === "shimmer") bits("pfsh", 1, () => {});
    if (e === "flame") bits("pfe", 4, (s, i) => { s.style.left = `${26 + i * 15}%`; s.style.setProperty("--dx", `${(i % 2 ? 1 : -1) * (3 + i)}px`); s.style.animationDelay = ((i * 0.9) % 3.6) + "s"; });
    if (e === "frost") [[6, 8], [84, 4], [88, 60], [4, 68]].forEach(([x, y], i) => bits("pfs ice", 1, (s) => { s.textContent = "\u2744"; at(s, x, y); s.style.fontSize = `${Math.max(6, Math.round(size * (0.07 + (i % 2) * 0.02)))}px`; s.style.animationDelay = ((i * 0.8) % 3) + "s"; }));
    if (e === "shadow") bits("pfm", 3, (s, i) => { at(s, 18 + i * 24, 52 + (i % 2) * 12); s.style.setProperty("--dx", `${(i % 2 ? 1 : -1) * 4}px`); s.style.animationDelay = (i * 1.6) + "s"; });
    if (e === "orbit") bits("pfo", 1, (s) => { const st = document.createElement("span"); st.style.left = `${Math.round(size * 0.52)}px`; s.append(st); });
    if (e === "sparkle") [[4, 10], [82, 6], [88, 60], [8, 70], [46, -4]].forEach(([x, y], i) => bits("pfs", 1, (s) => { s.textContent = i % 2 ? "\u2727" : "\u2726"; at(s, x, y); s.style.fontSize = `${Math.max(6, Math.round(size * (0.08 + (i % 3) * 0.02)))}px`; s.style.animationDelay = ((i * 0.6) % 3) + "s"; }));
    return w;
  }
  window.PinArt = { svg, badge, METALS, EMBLEMS, SHAPES, EFFECTS, EFFECT_NAMES, SHAPE_NAMES, EMBLEM_NAMES, emblemId, shapeId };
})();
