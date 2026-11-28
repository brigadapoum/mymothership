// Ширма смотрителя Mothership 1e — сцена в навигации, чтобы подглядывать (автор, 2026-11-28).
// Четыре листа A4 из холста «Ширма смотрителя — Mothership 1e» (2×2) одной картинкой:
// assets/vp/screen/shirma.webp (tools/render_screen.py). Игроки сцену не видят (права — только смотритель).

const MODULE_ID = "mymothership";
const SYSTEM_ID = "mothership-fr";
export const SCREEN = { src: `modules/${MODULE_ID}/assets/vp/screen/shirma.webp`, w: 4672, h: 3356, name: "Ширма смотрителя", navName: "Ширма" };

const isScreen = (s) => s?.getFlag?.(MODULE_ID, "screen") === true;
export const screenScene = () => game.scenes?.find(isScreen) ?? null;

/** Создать сцену с ширмой (если её нет) или обновить картинку и размеры. */
export async function ensureScreen() {
  if (!game.user.isGM) return null;
  const data = {
    name: SCREEN.name,
    navName: SCREEN.navName,
    navigation: true,
    width: SCREEN.w, height: SCREEN.h, padding: 0.05,
    backgroundColor: "#0b0c0b",
    background: { src: SCREEN.src },
    grid: { type: CONST.GRID_TYPES.GRIDLESS, size: 100 },
    tokenVision: false,
    fog: { exploration: false },
    ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE },
    flags: { [MODULE_ID]: { screen: true } }
  };
  const have = screenScene();
  if (!have) return Scene.create(data);
  if (have.background?.src !== SCREEN.src || have.width !== SCREEN.w) {
    await have.update({ background: { src: SCREEN.src }, width: SCREEN.w, height: SCREEN.h });
  }
  return have;
}

export function registerScreen() {
  Hooks.once("init", () => {
    game.settings.register(MODULE_ID, "vpScreenCreated", { scope: "world", config: false, type: Boolean, default: false });
  });
  Hooks.once("ready", async () => {
    if (game.system?.id !== SYSTEM_ID || !game.user.isGM) return;
    let created = false;
    try { created = game.settings.get(MODULE_ID, "vpScreenCreated"); } catch { /* нет настройки */ }
    if (screenScene()) return ensureScreen();
    if (created) return; // смотритель удалил сцену сам — не навязываем; вернуть можно в меню «Пеликана»
    await ensureScreen();
    await game.settings.set(MODULE_ID, "vpScreenCreated", true);
    ui.notifications.info("MyMothership: в навигации появилась сцена «Ширма смотрителя» — видна только вам.");
  });
}
