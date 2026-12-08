// hogwarts-pins server: collectable pins, titles and bespoke name plates for HogwartsMP (ArcaneMP) servers.
// Needs the Foundations resources hmp-core and hmp-mysql. dg-notify (scroll notifications) and hmp-progression
// (the experience bonus) are used when present.
"use strict";
const fs = require("fs");
const path = require("path");

const R = "hogwarts-pins";
const DATA_DIR = path.resolve(process.cwd(), "data");
const CONFIG_PATH = path.join(DATA_DIR, `${R}.json`);
const CATALOG_PATH = path.join(DATA_DIR, `${R}-catalog.json`);
const FORCED_PATH = path.join(DATA_DIR, `${R}-forced.json`);

// ---------------------------------------------------------------- config
const DEFAULT_CONFIG = {
  // Who may do what, by hmp-core group (the same "admin" group hmp-admin uses) and minimum grade.
  permissions: {
    award: { group: "admin", grade: 1 }, // give and take pins, set titles
    edit: { group: "admin", grade: 2 },  // the Pin Editor, and choosing (or locking) the pin someone wears
  },
  // Character ids that always have every permission (handy before any groups are set up).
  ownerCharacterIds: [],
  // A key that opens the pins window, e.g. "f7". Empty: only the /pins command opens it.
  openKey: "",
  plates: {
    enabled: true,            // false: no name plates, the game's own nametags stay
    hideNativeNametags: true, // our plates replace the game's nametags
    showOwn: false,           // your own plate above your own head
    range: 2000,              // cm: plates further away than this are not drawn
    size: 40,                 // badge size up close
    lift: 32,                 // cm above the head where the plate stands
    showNames: true,          // false: only the badge and title, no character name
  },
  // Titles given automatically by group, highest first, e.g. [{ "group": "admin", "grade": 2, "title": "Headmaster" }].
  // A title set with /title wins over these.
  groupTitles: [],
};
const log = { info: (m) => console.log(`[${R}] ${m}`), warn: (m) => console.warn(`[${R}] ${m}`) };
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, "")); } catch (_) { return fallback; } }
function writeJson(file, value) { try { fs.writeFileSync(file, JSON.stringify(value, null, 2), "utf8"); } catch (e) { log.warn(`Saving ${path.basename(file)} failed: ${e && e.message}`); } }
if (!fs.existsSync(CONFIG_PATH)) writeJson(CONFIG_PATH, DEFAULT_CONFIG);
const loaded = readJson(CONFIG_PATH, {}) || {};
const config = {
  ...DEFAULT_CONFIG, ...loaded,
  permissions: { ...DEFAULT_CONFIG.permissions, ...(loaded.permissions || {}) },
  plates: { ...DEFAULT_CONFIG.plates, ...(loaded.plates || {}) },
};

// ---------------------------------------------------------------- helpers
const impCache = new Map();
function imp(name) {
  const hit = impCache.get(name);
  if (hit && Date.now() - hit.at < 60000) return hit.value;
  try { const value = Imports.get(name); if (value) impCache.set(name, { value, at: Date.now() }); return value; } catch (_) { return null; }
}
const MySQL = () => imp("hmp-mysql");
const Core = () => imp("hmp-core");
const parse = (raw) => { if (raw && typeof raw === "object") return raw; try { return JSON.parse(String(raw)); } catch (_) { return {}; } };
function emit(player, name, payload) { try { player.emit(`${R}:${name}`, JSON.stringify(payload ?? {})); } catch (_) {} }
function characterOf(player) { try { return Core().characters.active(player); } catch (_) { return null; } }
function onlinePlayers() { try { return Core().sessions.all().filter((s) => s.character).map((s) => s.player); } catch (_) { return []; } }
function playerForCharacter(characterId) {
  try { const s = Core().sessions.all().find((x) => x.character && Number(x.character.id) === Number(characterId)); return s ? s.player : null; } catch (_) { return null; }
}
function notify(player, title, description, tone, extra) {
  try { const n = imp("dg-notify"); if (n && typeof n.notify === "function") return void n.notify(player, { title, description, tone: tone || "info", sender: "Pins", ...(extra || {}) }); } catch (_) {}
  try { player.sendChat(`[Pins] ${title}: ${description}`); } catch (_) {}
}
function clean(value, max) { const s = String(value ?? "").replace(/[\u0000-\u001F\u007F]/g, " ").trim(); return s.length > max ? s.slice(0, max) : s; }
function need(ok, msg) { if (!ok) throw new Error(msg); }
const nameOf = (player) => (characterOf(player) || {}).name || (player && player.nickname) || "Staff";

// ---------------------------------------------------------------- permissions
async function inGroup(player, rule) {
  if (!rule || !rule.group) return false;
  try { return !!(await Core().groups.has(player, String(rule.group), Number(rule.grade) || 0)); } catch (_) { return false; }
}
async function can(player, what) {
  const me = characterOf(player);
  if (me && (config.ownerCharacterIds || []).map(Number).includes(Number(me.id))) return true;
  if (what === "award" && (await inGroup(player, config.permissions.edit))) return true; // editors can always award
  return inGroup(player, config.permissions[what]);
}

// ---------------------------------------------------------------- database
let dbReady = false;
async function migrate() {
  await MySQL().migrate(R, [
    { version: 1, name: "pins owned", up: `CREATE TABLE IF NOT EXISTS hpins_owned (
        character_id BIGINT UNSIGNED NOT NULL,
        pin_id VARCHAR(64) NOT NULL,
        awarded_by VARCHAR(80) NOT NULL DEFAULT '',
        reason VARCHAR(200) NOT NULL DEFAULT '',
        awarded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        worn TINYINT(1) NOT NULL DEFAULT 0,
        PRIMARY KEY (character_id, pin_id),
        INDEX idx_hpins_pin (pin_id)
      )` },
    { version: 2, name: "titles", up: `CREATE TABLE IF NOT EXISTS hpins_titles (
        character_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
        title VARCHAR(60) NOT NULL,
        colour VARCHAR(7) NOT NULL DEFAULT '',
        effect VARCHAR(16) NOT NULL DEFAULT '',
        set_by VARCHAR(80) NOT NULL DEFAULT '',
        set_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )` },
  ]);
}
(function waitForDb(tries) {
  const db = MySQL();
  if (!db || typeof db.migrate !== "function") { if (tries < 60) setTimeout(() => waitForDb(tries + 1), 1000); else log.warn("hmp-mysql was not found: pins cannot be saved."); return; }
  migrate().then(() => { dbReady = true; log.info("Pin tables ready"); for (const p of onlinePlayers()) void refreshTag(p, true); broadcastTags(); })
    .catch((e) => log.warn(`Database setup failed: ${e && e.message}`));
})(0);
const findCharacter = (name) => MySQL().single("SELECT id, name FROM hmp_characters WHERE status = 'active' AND LOWER(name) = LOWER(?) LIMIT 1", [clean(name, 80)]);

// ---------------------------------------------------------------- the catalogue
const PIN_SHAPES = ["shield", "heater", "ornate", "laurel", "round", "compass", "wreath", "oval", "diamond", "starburst", "hexagon", "arch", "tablet", "plaque", "cartouche", "banner", "castlebanner", "ribbon", "none"];
const PIN_EFFECTS = ["", "twinkle", "swirl", "motes", "shimmer", "fireflies", "glint", "glow", "sparkle", "float", "pulse", "spin", "aura", "flame", "frost", "prism", "spectral", "shadow", "storm", "orbit", "sway", "heartbeat"];
const PIN_RARITIES = ["common", "uncommon", "rare", "epic", "legendary"];
const PIN_METALS = ["gold", "silver", "bronze", "obsidian", "ruby", "emerald", "sapphire"];
const PIN_EMBLEMS = ["wands", "wand", "snitch", "broom", "sortinghat", "trophy", "lion", "hshield", "owl", "books", "sealedscroll", "potion", "cauldron", "crystalball", "spectacles", "key", "hourglass", "quill", "letter", "stag", "chessknight", "flask", "goblet", "laurelbranch", "star", "wingedkey", "book", "scroll", "starshield", "medal", "ribbonbanner", "crown", "wreath", "knight", "compass", "castle", "compassstar", "gm", "admin", "prefect"];
const TITLE_EFFECTS = ["", "glow", "shimmer", "sparkle", "rainbow", "flame", "frost", "pulse"];
const DEFAULT_CATALOG = { pins: [
  { id: "founder", name: "Founding Member", description: "Walked these halls when the castle first opened.", metal: "silver", emblem: "castle" },
  { id: "duelling-champion", name: "Duelling Champion", description: "Undefeated at the Duelling Club.", metal: "gold", emblem: "wands", rarity: "rare" },
  { id: "quidditch-cup", name: "Quidditch Cup Winner", description: "Lifted the Quidditch Cup for their house.", metal: "gold", emblem: "snitch", rarity: "epic" },
  { id: "prefect", name: "Prefect", description: "Appointed a prefect of their house.", metal: "silver", emblem: "prefect" },
  { id: "scholar", name: "Top of the Class", description: "Earned the highest marks in a subject.", metal: "bronze", emblem: "book", shape: "round" },
  { id: "game-master", name: "Game Master", description: "Runs events and stories for the castle.", metal: "obsidian", emblem: "gm", hidden: true },
  { id: "admin", name: "Administrator", description: "Keeps the castle running.", metal: "obsidian", emblem: "admin", hidden: true },
] };
if (!fs.existsSync(CATALOG_PATH)) writeJson(CATALOG_PATH, DEFAULT_CATALOG);
const catalog = readJson(CATALOG_PATH, DEFAULT_CATALOG) || DEFAULT_CATALOG;
const PIN_LIST = (catalog.pins || []).filter((p) => p && p.id && p.name);
const PIN_BY_ID = new Map(PIN_LIST.map((p) => [String(p.id).toLowerCase(), p]));
function savePins() {
  catalog.pins = PIN_LIST.map((p) => ({ ...p }));
  PIN_BY_ID.clear(); for (const p of PIN_LIST) PIN_BY_ID.set(String(p.id).toLowerCase(), p);
  writeJson(CATALOG_PATH, catalog);
}
const forced = readJson(FORCED_PATH, {}) || {}; // character id -> pin id: chosen by staff, the player can't change it
const saveForced = () => writeJson(FORCED_PATH, forced);

function pinSizes(p) {
  const o = {}; const n = (v, lo, hi) => { const x = Math.round(Number(v) * 100) / 100; return Number.isFinite(x) && x !== 1 ? Math.max(lo, Math.min(hi, x)) : null; };
  const s = n(p && p.scale, 0.5, 2), sh = n(p && p.shapeScale, 0.5, 1.5), em = n(p && p.emblemScale, 0.4, 2);
  if (s !== null) o.scale = s; if (sh !== null) o.shapeScale = sh; if (em !== null) o.emblemScale = em;
  return o;
}
const BONUS_KEYS = { health: [0, 500], damage: [0, 50], protection: [0, 50], broom: [0, 100], xp: [0, 100] };
function cleanBonuses(b) {
  const out = {};
  for (const [k, [lo, hi]] of Object.entries(BONUS_KEYS)) { const n = Math.round(Number((b || {})[k]) || 0); if (n) out[k] = Math.max(lo, Math.min(hi, n)); }
  if (b && b.invincible) out.invincible = 1;
  return out;
}
function bonusText(b) {
  const parts = [];
  if (b && b.health) parts.push(`+${b.health} max health`);
  if (b && b.damage) parts.push(`+${b.damage}% spell damage`);
  if (b && b.protection) parts.push(`-${b.protection}% damage taken`);
  if (b && b.broom) parts.push(`+${b.broom}% broom speed`);
  if (b && b.xp) parts.push(`+${b.xp}% experience`);
  if (b && b.invincible) parts.push("invincible (takes no damage)");
  return parts.join(", ");
}
const pinArt = (pin) => ({ id: pin.id, metal: pin.metal, emblem: pin.emblem, shape: pin.shape || "", effect: pin.effect || "", ...pinSizes(pin) });

// ---------------------------------------------------------------- owning and wearing
async function pinsOf(characterId) {
  if (!dbReady || !characterId) return [];
  return MySQL().query("SELECT pin_id, awarded_by, reason, awarded_at, worn FROM hpins_owned WHERE character_id = ? ORDER BY awarded_at", [characterId]);
}
async function bundle(player) {
  const me = characterOf(player);
  const rows = me ? await pinsOf(me.id).catch(() => []) : [];
  const earned = new Map(rows.map((r) => [r.pin_id, r]));
  const canAward = await can(player, "award"), canEdit = await can(player, "edit");
  return {
    me: me ? me.name : "",
    locked: !!(me && forced[String(me.id)]),
    catalog: PIN_LIST.filter((p) => !p.hidden || earned.has(p.id)).map((p) => {
      const r = earned.get(p.id);
      return { ...p, bonusText: bonusText(p.bonuses), earned: !!r, worn: !!(r && r.worn), awardedBy: r ? r.awarded_by : "", reason: r ? r.reason : "" };
    }),
    can: { award: canAward, edit: canEdit },
    all: canAward ? PIN_LIST : undefined,
    options: canEdit ? { shapes: PIN_SHAPES, effects: PIN_EFFECTS, rarities: PIN_RARITIES, metals: PIN_METALS, emblems: PIN_EMBLEMS } : undefined,
    titleEffects: canAward ? TITLE_EFFECTS : undefined,
  };
}
const sendBundle = async (player) => emit(player, "bundle", await bundle(player));

async function awardPin(characterId, pinId, by, reason) {
  const pin = PIN_BY_ID.get(String(pinId).toLowerCase());
  need(pin, `There is no pin called "${pinId}".`);
  need(dbReady, "The pin ledger is unavailable.");
  const exists = await MySQL().single("SELECT pin_id FROM hpins_owned WHERE character_id = ? AND pin_id = ?", [characterId, pin.id]);
  if (exists) return { pin, isNew: false };
  await MySQL().insert("INSERT INTO hpins_owned (character_id, pin_id, awarded_by, reason) VALUES (?, ?, ?, ?)", [characterId, pin.id, clean(by, 80), clean(reason, 200)]);
  const target = playerForCharacter(characterId);
  if (target) {
    notify(target, `New pin: ${pin.name}`, `${pin.description || ""}${reason ? " " + clean(reason, 200) : ""} Wear it from /pins.`.trim(), "success", { pin: pinArt(pin) });
    void sendBundle(target);
  }
  log.info(`Pin ${pin.id} awarded to character #${characterId} by ${by}`);
  return { pin, isNew: true };
}
async function revokePin(characterId, pinId) {
  const pin = PIN_BY_ID.get(String(pinId).toLowerCase());
  if (!pin || !dbReady) return false;
  const n = await MySQL().update("DELETE FROM hpins_owned WHERE character_id = ? AND pin_id = ?", [characterId, pin.id]);
  if (forced[String(characterId)] === pin.id) { delete forced[String(characterId)]; saveForced(); }
  const target = playerForCharacter(characterId);
  if (target) { void sendBundle(target); await refreshTag(target); }
  return Number(n) > 0;
}
async function setWornPin(characterId, pinId) {
  const db = MySQL();
  await db.update("UPDATE hpins_owned SET worn = 0 WHERE character_id = ?", [characterId]);
  if (pinId) await db.update("UPDATE hpins_owned SET worn = 1 WHERE character_id = ? AND pin_id = ?", [characterId, pinId]);
  const online = playerForCharacter(characterId);
  if (online) { void sendBundle(online); await refreshTag(online); }
}
async function wornPinOf(characterId) {
  if (!dbReady) return null;
  const row = await MySQL().single("SELECT pin_id FROM hpins_owned WHERE character_id = ? AND worn = 1 LIMIT 1", [characterId]).catch(() => null);
  return (row && PIN_BY_ID.get(String(row.pin_id).toLowerCase())) || null;
}

// ---------------------------------------------------------------- titles
async function titleOf(player, me) {
  if (me && dbReady) {
    const row = await MySQL().single("SELECT title, colour, effect FROM hpins_titles WHERE character_id = ?", [me.id]).catch(() => null);
    if (row && row.title) return { text: String(row.title), colour: String(row.colour || ""), effect: String(row.effect || "") };
  }
  for (const g of config.groupTitles || []) if (g && g.title && (await inGroup(player, g))) return { text: clean(g.title, 60), colour: String(g.colour || ""), effect: String(g.effect || "") };
  return { text: "", colour: "", effect: "" };
}
async function setTitle(characterId, title, colour, effect, by) {
  need(dbReady, "The title ledger is unavailable.");
  const t = clean(title, 60); need(t, "Write the title.");
  const c = /^#[0-9a-f]{6}$/i.test(String(colour || "")) ? String(colour) : "";
  const e = TITLE_EFFECTS.includes(String(effect || "")) ? String(effect || "") : "";
  await MySQL().update("INSERT INTO hpins_titles (character_id, title, colour, effect, set_by) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE title = VALUES(title), colour = VALUES(colour), effect = VALUES(effect), set_by = VALUES(set_by), set_at = CURRENT_TIMESTAMP", [characterId, t, c, e, clean(by, 80)]);
  const o = playerForCharacter(characterId); if (o) await refreshTag(o);
  return t;
}
async function clearTitle(characterId) {
  need(dbReady, "The title ledger is unavailable.");
  await MySQL().update("DELETE FROM hpins_titles WHERE character_id = ?", [characterId]);
  const o = playerForCharacter(characterId); if (o) await refreshTag(o);
}

// ---------------------------------------------------------------- pin bonuses (while worn)
const baseHealth = new Map(), wornBonus = new Map();
function applyPinBonuses(player, pin) {
  const b = (pin && pin.bonuses) || {};
  const before = JSON.stringify(wornBonus.get(player.id) || {});
  wornBonus.set(player.id, b);
  if (before === JSON.stringify(b)) return;
  try {
    if (b.health) {
      if (!baseHealth.has(player.id)) baseHealth.set(player.id, Number(player.maxHealth) || 0);
      const base = baseHealth.get(player.id);
      if (base > 0) player.setMaxHealth(base + b.health);
    } else if (baseHealth.has(player.id)) { player.setMaxHealth(null); baseHealth.delete(player.id); }
  } catch (e) { log.warn(`Pin health bonus: ${e && e.message}`); }
  try { player.setDamageGivenMultiplier(b.damage ? 1 + b.damage / 100 : null); } catch (_) {}
  try { player.setDamageTakenMultiplier(b.invincible ? 0 : b.protection ? 1 - b.protection / 100 : null); } catch (_) {}
  try { player.setBroomSpeedMultiplier(b.broom ? 1 + b.broom / 100 : null); } catch (_) {}
}
Events.on("hmp:progression:changed", (e) => {
  try {
    const tx = e && e.transaction, p = e && e.player;
    if (!tx || !p || tx.operation !== "add" || !(tx.amount > 0) || tx.resource === R || tx.status === "failed") return;
    const pct = (wornBonus.get(p.id) || {}).xp; if (!pct) return;
    const extra = Math.floor(tx.amount * pct / 100); if (extra < 1) return;
    const P = imp("hmp-progression"); if (!P || !P.progression) return;
    void P.progression.add(p, extra, { reference: `${R}:pin-xp:${tx.reference}`.slice(0, 120), resource: R, reason: `Pin bonus (+${pct}%)` }).catch(() => {});
  } catch (_) {}
});

// ---------------------------------------------------------------- name plates
// Every client gets a map of player id -> { name, title, pin } and draws the plates itself (ui/pins.html).
const tags = new Map(); // player id -> { name, title, colour, titleEffect, pin }
async function refreshTag(player, quiet) {
  const me = characterOf(player); if (!me) return;
  const pin = await wornPinOf(me.id);
  const title = await titleOf(player, me).catch(() => ({ text: "", colour: "", effect: "" }));
  applyPinBonuses(player, pin);
  const tag = { name: me.name, title: title.text, colour: title.colour, titleEffect: title.effect, pin: pin ? pinArt(pin) : null };
  const before = JSON.stringify(tags.get(player.id) || null);
  tags.set(player.id, tag);
  if (!quiet && before !== JSON.stringify(tag)) broadcastTags();
}
function plateOf(tag) {
  const v = { name: config.plates.showNames === false ? "" : tag.name || "", title: tag.title || "", colour: tag.colour || "", titleEffect: tag.titleEffect || "", ...(tag.pin || {}) };
  v.key = JSON.stringify([v.name, v.title, v.colour, v.titleEffect, tag.pin]);
  return v;
}
let broadcastTimer = null;
function broadcastTags() { // batched: many changes at once send one update
  if (broadcastTimer) return;
  broadcastTimer = setTimeout(() => {
    broadcastTimer = null;
    let players = []; try { players = PlayerManager.getAll(); } catch (_) {}
    const online = new Set(players.map((p) => p.id));
    for (const id of [...tags.keys()]) if (!online.has(id)) tags.delete(id);
    const plates = {}; for (const [id, tag] of tags) plates[id] = plateOf(tag);
    for (const p of players) emit(p, "plates", { you: p.id, plates });
  }, 250);
}
function clientConfig(player) { emit(player, "config", { openKey: config.openKey || "", plates: config.plates }); }
Events.on("hmp:character:loaded", (payload) => {
  const player = payload && (payload.player || (payload.session && payload.session.player) || payload);
  if (!player || typeof player.id === "undefined") return;
  setTimeout(async () => { clientConfig(player); await refreshTag(player, true).catch(() => null); broadcastTags(); }, 3000);
});
Events.on("playerDisconnect", (player) => { baseHealth.delete(player.id); wornBonus.delete(player.id); tags.delete(player.id); broadcastTags(); });
// players who joined before a resource restart
setTimeout(() => { for (const p of onlinePlayers()) { clientConfig(p); void refreshTag(p, true); } broadcastTags(); }, 4000);

// ---------------------------------------------------------------- the pins window
async function reply(player, fn) {
  try { const msg = await fn(); if (msg) emit(player, "toast", { text: msg }); }
  catch (e) { emit(player, "toast", { text: (e && e.message) || String(e), error: true }); }
  void sendBundle(player);
}
async function targetOf(name) { need(dbReady, "The pin ledger is unavailable."); const t = await findCharacter(name); need(t, `No character called "${clean(name, 80)}".`); return t; }

Events.onClient(`${R}:open`, (player) => void sendBundle(player));
Events.onClient(`${R}:wear`, (player, raw) => reply(player, async () => {
  const me = characterOf(player); need(me && dbReady, "Choose a character first.");
  const pinId = String(parse(raw).pin || "");
  const f = forced[String(me.id)];
  need(!f || f === pinId, "Your pin was chosen for you by staff and can't be changed for now.");
  if (pinId) need(await MySQL().single("SELECT pin_id FROM hpins_owned WHERE character_id = ? AND pin_id = ?", [me.id, pinId]), "You don't have that pin.");
  await setWornPin(me.id, pinId);
  return "";
}));
Events.onClient(`${R}:award`, (player, raw) => reply(player, async () => {
  const a = parse(raw); need(await can(player, "award"), "You can't award pins.");
  const t = await targetOf(a.name);
  if (a.take) return (await revokePin(t.id, a.pin)) ? `Took the pin from ${t.name}.` : `${t.name} did not have that pin.`;
  const r = await awardPin(t.id, a.pin, nameOf(player), a.reason || "");
  return r.isNew ? `${t.name} received ${r.pin.name}.` : `${t.name} already has ${r.pin.name}.`;
}));
// staff: put a pin on someone (given first if needed); mode "force" also locks it, "unlock" lifts that, "off" takes it off
Events.onClient(`${R}:wear-for`, (player, raw) => reply(player, async () => {
  const a = parse(raw); need(await can(player, "edit"), "You can't choose the pin someone wears.");
  const t = await targetOf(a.name); const key = String(t.id);
  if (a.mode === "unlock") { delete forced[key]; saveForced(); const o = playerForCharacter(t.id); if (o) notify(o, "Pin unlocked", "You can choose your own pin again with /pins."); return `${t.name} can choose their own pin again.`; }
  if (a.mode === "off") { delete forced[key]; saveForced(); await setWornPin(t.id, ""); return `${t.name} no longer wears a pin.`; }
  const pin = PIN_BY_ID.get(String(a.pin || "").toLowerCase()); need(pin, "Choose a pin.");
  const r = await awardPin(t.id, pin.id, nameOf(player), "");
  await setWornPin(t.id, pin.id);
  const lock = a.mode === "force" || !!forced[key];
  if (lock) { forced[key] = pin.id; saveForced(); }
  const o = playerForCharacter(t.id);
  if (o && a.mode === "force") notify(o, "Your pin was chosen for you", `You now wear the ${pin.name} pin, and it can't be changed for now.`, "info", { pin: pinArt(pin) });
  return `${t.name} now wears ${pin.name}${r.isNew ? " (given to them first)" : ""}${lock ? ", locked" : ""}.`;
}));
Events.onClient(`${R}:title`, (player, raw) => reply(player, async () => {
  const a = parse(raw); need(await can(player, "award"), "You can't set titles.");
  const t = await targetOf(a.name);
  if (a.clear) { await clearTitle(t.id); return `${t.name}'s title is cleared.`; }
  const title = await setTitle(t.id, a.title, a.colour, a.effect, nameOf(player));
  return `${t.name} is now titled "${title}".`;
}));
Events.onClient(`${R}:pin-save`, (player, raw) => reply(player, async () => {
  const a = parse(raw); need(await can(player, "edit"), "You can't edit pins.");
  const name = clean(a.name, 40); need(name, "Give the pin a name.");
  const id = String(a.id || "").trim().toLowerCase() || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  need(/^[a-z0-9-]{2,40}$/.test(id), "The pin id may only use letters, numbers and dashes.");
  const pin = { id, name, description: clean(a.description, 160), metal: PIN_METALS.includes(a.metal) ? a.metal : "gold", emblem: PIN_EMBLEMS.includes(a.emblem) ? a.emblem : "star" };
  if (PIN_SHAPES.includes(a.shape) && a.shape !== "shield") pin.shape = a.shape;
  if (PIN_EFFECTS.includes(a.effect) && a.effect) pin.effect = a.effect;
  Object.assign(pin, pinSizes(a));
  if (PIN_RARITIES.includes(a.rarity) && a.rarity !== "common") pin.rarity = a.rarity;
  if (a.hidden) pin.hidden = true;
  const bonuses = cleanBonuses(a.bonuses); if (Object.keys(bonuses).length) pin.bonuses = bonuses;
  const at = PIN_LIST.findIndex((p) => p.id === id);
  if (at >= 0) PIN_LIST[at] = pin; else PIN_LIST.push(pin);
  savePins();
  for (const p of onlinePlayers()) { void refreshTag(p); if (p !== player) void sendBundle(p); }
  return `${name} ${at >= 0 ? "saved" : "created"}.`;
}));
Events.onClient(`${R}:pin-delete`, (player, raw) => reply(player, async () => {
  const a = parse(raw); need(await can(player, "edit"), "You can't delete pins.");
  const at = PIN_LIST.findIndex((p) => p.id === String(a.id)); need(at >= 0, "No such pin.");
  const [pin] = PIN_LIST.splice(at, 1); savePins();
  if (dbReady) await MySQL().update("DELETE FROM hpins_owned WHERE pin_id = ?", [pin.id]);
  for (const [k, v] of Object.entries(forced)) if (v === pin.id) delete forced[k]; saveForced();
  for (const p of onlinePlayers()) { void refreshTag(p); if (p !== player) void sendBundle(p); }
  return `${pin.name} deleted and taken back from everyone.`;
}));

// ---------------------------------------------------------------- chat commands
// /pins opens the window. /pin list|give|take|wear|force|unforce|unwear. /title set|clear.
Events.on("chatCommand", async (player, message, command, args) => {
  const c = String(command || "").replace(/^\//, "").toLowerCase();
  const say = (t) => { try { player.sendChat(`[Pins] ${t}`); } catch (_) {} };
  if (c === "pins") { emit(player, "show", {}); return void sendBundle(player); }
  if (c === "title") {
    const body = String(message || "").trim().replace(/^\/?title\s*/i, "");
    const sub = (body.split(/\s+/)[0] || "").toLowerCase();
    const [rawName, rawTitle, colour, effect] = body.slice(sub.length).split("|").map((s) => s.trim());
    if (sub !== "set" && sub !== "clear") return say("/title set <character name> | <title> [| #colour] [| effect]   /title clear <character name>");
    if (!(await can(player, "award"))) return say("You can't set titles.");
    try {
      const t = await targetOf(rawName || "");
      if (sub === "clear") { await clearTitle(t.id); return say(`${t.name}'s title is cleared.`); }
      return say(`${t.name} is now titled "${await setTitle(t.id, rawTitle, colour, effect, nameOf(player))}".`);
    } catch (e) { return say(e.message); }
  }
  if (c !== "pin") return;
  let words = Array.isArray(args) ? args.map(String) : [];
  const fromMsg = String(message || "").trim().split(/\s+/).slice(1);
  if (fromMsg.length > words.length) words = fromMsg;
  const sub = String(words[0] || "").toLowerCase();
  if (sub === "list" || !sub) {
    say(`Pins: ${PIN_LIST.map((p) => p.id).join(", ")}`);
    return say("/pin give|take <character name> <pin> [reason], /pin wear|force <name> <pin>, /pin unforce|unwear <name>. /pins opens the window.");
  }
  const rest = words.slice(1);
  try {
    if (["wear", "force", "unforce", "unwear"].includes(sub)) {
      if (!(await can(player, "edit"))) return say("You can't choose the pin someone wears.");
      const withPin = sub === "wear" || sub === "force";
      const at = withPin ? rest.findIndex((w) => PIN_BY_ID.has(w.toLowerCase())) : rest.length;
      if (at < 1) return say(`Usage: /pin ${sub} <character name>${withPin ? " <pin>" : ""}`);
      const t = await targetOf(rest.slice(0, at).join(" ")); const key = String(t.id);
      if (sub === "unforce") { delete forced[key]; saveForced(); return say(`${t.name} can choose their own pin again.`); }
      if (sub === "unwear") { delete forced[key]; saveForced(); await setWornPin(t.id, ""); return say(`${t.name} no longer wears a pin.`); }
      const pin = PIN_BY_ID.get(rest[at].toLowerCase());
      await awardPin(t.id, pin.id, nameOf(player), ""); await setWornPin(t.id, pin.id);
      if (sub === "force" || forced[key]) { forced[key] = pin.id; saveForced(); }
      return say(`${t.name} now wears ${pin.name}${forced[key] ? " (locked)" : ""}.`);
    }
    if (sub !== "give" && sub !== "take") return say("Usage: /pin give|take <character name> <pin> [reason]");
    if (!(await can(player, "award"))) return say("You can't award pins.");
    const at = rest.findIndex((w) => PIN_BY_ID.has(w.toLowerCase())); // names may have spaces: the pin is the first word that names one
    if (at < 1) return say(`Usage: /pin ${sub} <character name> <pin> [reason]  (see /pin list)`);
    const t = await targetOf(rest.slice(0, at).join(" "));
    if (sub === "take") return say((await revokePin(t.id, rest[at])) ? `Took the pin from ${t.name}.` : `${t.name} did not have that pin.`);
    const r = await awardPin(t.id, rest[at], nameOf(player), rest.slice(at + 1).join(" "));
    return say(r.isNew ? `${t.name} now has the ${r.pin.name} pin.` : `${t.name} already has that pin.`);
  } catch (e) { return say(e && e.message ? e.message : String(e)); }
});

// ---------------------------------------------------------------- exports for other resources
Exports.register("pins", {
  list: () => PIN_LIST.map((p) => ({ ...p })),
  award: (characterId, pinId, by, reason) => awardPin(Number(characterId), pinId, by || "Server", reason || ""),
  revoke: (characterId, pinId) => revokePin(Number(characterId), pinId),
  owned: async (characterId) => (await pinsOf(Number(characterId))).map((r) => r.pin_id),
  worn: async (characterId) => { const p = await wornPinOf(Number(characterId)); return p ? { ...p } : null; },
  setTitle: (characterId, title, colour, effect) => setTitle(Number(characterId), title, colour, effect, "Server"),
  clearTitle: (characterId) => clearTitle(Number(characterId)),
});
log.info(`Loaded ${PIN_LIST.length} pins`);
