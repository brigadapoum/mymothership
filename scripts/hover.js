// Крупный портрет при наведении на токен — как в Надграде (крупный арт при наведении), но в левом нижнем
// углу свободной области экрана (автор, 2026-11-28). Токен-марионетка показывает портрет-марионетку.
// Отключается в настройках клиента: «Крупный портрет при наведении на токен».
import { parseSrc } from "./puppet.js";
import { freeArea } from "./start-screen.js";

const MODULE_ID = "mymothership";
const BASE = `modules/${MODULE_ID}/assets/vp`;

/** Какую картинку показать: портрет-марионетка → портрет актёра → картинка токена. */
export function portraitFor({ tokenSrc, actorImg }) {
  const who = parseSrc(tokenSrc);
  if (who?.puppet) return `${BASE}/portraits/puppet/${who.name}.webp`;
  if (actorImg && !/mystery-man|icons\/svg\//.test(actorImg)) return actorImg;
  return tokenSrc || "";
}

// Должности экипажа — из assets/vp/crew.json (тот же список, что на экране начала).
let jobs = null;
async function loadJobs() {
  if (jobs) return jobs;
  jobs = new Map();
  try {
    const d = await foundry.utils.fetchJsonWithTimeout(foundry.utils.getRoute(`${BASE}/crew.json`));
    for (const c of d?.crew ?? []) if (c.slug && c.job) jobs.set(c.slug, c.job);
  } catch (err) { console.warn("MyMothership | не прочитан crew.json", err); }
  return jobs;
}

/** Чей это токен: отметка актёра → имя файла токена или портрета модуля. */
export function crewSlug({ actorFlag, tokenSrc, actorImg }) {
  if (actorFlag) return actorFlag;
  for (const src of [tokenSrc, actorImg]) {
    const m = /assets\/vp\/(?:tokens|portraits)\/(?:puppet\/)?([a-z]+)\.webp$/.exec(String(src ?? ""));
    if (m) return m[1];
  }
  return null;
}

/** Подпись под портретом: имя и должность (если известна). */
export function captionFor(name, job) {
  return { name: String(name ?? ""), job: String(job ?? "") };
}

let box = null;
let current = null;

function hoverBox() {
  if (box?.isConnected) return box;
  box = document.createElement("div");
  box.id = "mm-hover";
  box.setAttribute("aria-hidden", "true");
  box.innerHTML = "<img alt=\"\"><div class=\"mm-hover-cap\"><b></b><i></i></div>";
  document.body.appendChild(box);
  return box;
}

function show(token) {
  const src = portraitFor({ tokenSrc: token.document?.texture?.src, actorImg: token.actor?.img });
  if (!src) return hide();
  const el = hoverBox();
  const area = freeArea();
  const H = Math.round(Math.min(window.innerHeight * 0.55, 620));
  const img = el.querySelector("img");
  if (img.getAttribute("src") !== src) img.src = src;
  const slug = crewSlug({ actorFlag: token.actor?.getFlag?.(MODULE_ID, "crew"), tokenSrc: token.document?.texture?.src, actorImg: token.actor?.img });
  const cap = captionFor(token.name, slug ? jobs?.get(slug) : "");
  el.querySelector(".mm-hover-cap b").textContent = cap.name;
  el.querySelector(".mm-hover-cap i").textContent = cap.job;
  el.style.height = `${H}px`;
  el.style.left = `${Math.round(area.left)}px`;
  el.style.bottom = `${Math.round(window.innerHeight - area.bottom)}px`;
  el.classList.add("on");
  current = token;
}

function hide() {
  current = null;
  box?.classList.remove("on");
}

const enabled = () => { try { return game.settings.get(MODULE_ID, "hoverPortrait"); } catch { return true; } };

export function registerHover() {
  Hooks.once("init", () => {
    game.settings.register(MODULE_ID, "hoverPortrait", {
      name: "Крупный портрет при наведении на токен",
      hint: "Наведите мышь на токен — в левом нижнем углу появится крупный портрет персонажа (марионетка — искажённый).",
      scope: "client", config: true, type: Boolean, default: true,
      onChange: (v) => { if (!v) hide(); }
    });
  });
  Hooks.once("ready", () => { loadJobs(); });
  Hooks.on("hoverToken", (token, hovered) => {
    if (!enabled()) return;
    if (hovered) show(token);
    else if (current === token) hide();
  });
  Hooks.on("updateToken", (doc) => { if (current?.document === doc) show(current); });
  Hooks.on("deleteToken", (doc) => { if (current?.document === doc) hide(); });
  Hooks.on("canvasTearDown", () => hide());
}
