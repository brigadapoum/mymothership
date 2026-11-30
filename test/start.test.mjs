// Экран начала: логика, данные галереи и пробная отрисовка слоя без Foundry.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fitStage, ageText, takenMap, sameMap } from "../scripts/start-logic.js";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const crewData = JSON.parse(fs.readFileSync(path.join(root, "assets", "vp", "crew.json"), "utf8"));

test("сцена вписывается по центру свободной области", () => {
  const l = fitStage({ left: 100, top: 0, right: 1060, bottom: 1080 });
  assert.equal(l.scale, 0.5);
  assert.equal(l.left, 100);
  assert.equal(l.top, 270);
});

test("возраст по-русски", () => {
  assert.equal(ageText(52), "52 года");
  assert.equal(ageText(41), "41 год");
  assert.equal(ageText(66), "66 лет");
  assert.equal(ageText(12), "12 лет");
  assert.equal(ageText(null), "");
});

test("кто занят: владельцы и персонаж игрока, смотритель не в счёт", () => {
  const map = takenMap(
    [{ slug: "kovalchik", ownerIds: ["u1", "gm"] }, { slug: "ted", ownerIds: [] }, { slug: "oke", ownerIds: [] }],
    [
      { id: "u1", name: "Аня", isGM: false, characterSlug: "kovalchik" },
      { id: "u2", name: "Боря", isGM: false, characterSlug: "ted" },
      { id: "gm", name: "Смотритель", isGM: true, characterSlug: "oke" }
    ]
  );
  assert.deepEqual(map, { kovalchik: "Аня", ted: "Боря" });
  assert.ok(sameMap({ a: "1", b: "2" }, { b: "2", a: "1" }));
  assert.ok(!sameMap({ a: "1" }, {}));
});

test("галерея: экипаж 8 по старшинству, пометки как в макете", () => {
  const c = crewData.crew;
  assert.deepEqual(c.map((x) => x.slug), ["ferro", "okafor", "kovalchik", "oke", "otieno", "vargo", "kruger", "ted"]);
  assert.deepEqual(c.filter((x) => x.npc).map((x) => x.slug), ["ferro", "vargo"]);
  assert.deepEqual(c.filter((x) => x.company).map((x) => x.slug), ["okafor", "kruger", "ted"]);
  assert.deepEqual(c.filter((x) => !x.cls).map((x) => x.slug), ["ferro", "vargo"]);
  assert.equal(c.find((x) => x.slug === "ted").age, null);
  for (const x of c) {
    const actor = JSON.parse(fs.readFileSync(path.join(root, "src", "packs", "vp-crew", `${x.slug}.json`), "utf8"));
    assert.equal(actor._id, x.actorId, `${x.slug}: id актёра в компендиуме не совпадает`);
    assert.equal(actor.flags.mymothership.crew, x.slug);
  }
});

test("предпросмотр для игроков без тайн", () => {
  for (const x of crewData.crew) {
    assert.ok(!/Тайна|тварь|Тварь|приказ Компании|капсул/.test(x.preview), `${x.slug}: в предпросмотре лишнее`);
  }
});

function stubFoundry({ isGM, taken = {} }) {
  const settings = { vpTaken: taken };
  globalThis.Hooks = { once() {}, on() {} };
  globalThis.window = { innerWidth: 1920, innerHeight: 1080, addEventListener() {} };
  globalThis.document = { querySelector: () => null };
  globalThis.game = {
    user: { isGM },
    settings: { get: (m, k) => settings[k], register() {}, registerMenu() {} },
    playlists: { getName: () => null, find: () => null },
    actors: { find: () => null },
    scenes: { find: () => null }
  };
}

test("слой рисуется: у игрока без кнопок смотрителя, у смотрителя с ними", async () => {
  const { _test } = await import("../scripts/start-screen.js");
  _test.setData(crewData.crew);

  stubFoundry({ isGM: false, taken: { kovalchik: "Аня" } });
  const player = _test.stageHtml();
  assert.ok(player.includes("Восходящий<br>поток"));
  assert.ok(player.includes("«Пеликан» [МПАД-7/12]"));
  assert.ok(player.includes("«Четырнадцатая» [KG-414]"));
  assert.equal((player.match(/data-start="open"/g) ?? []).length, 8);
  assert.ok(player.includes("Занят · Аня"));
  assert.equal((player.match(/is-company/g) ?? []).length, 3);
  assert.equal((player.match(/is-npc/g) ?? []).length, 2);
  assert.ok(!player.includes("data-start=\"give\""));
  assert.ok(!player.includes("Отдать игроку"));
  assert.ok(!player.includes("data-start=\"take\""), "забирать может только смотритель");
  assert.ok(!player.includes("Минус восемь"));

  stubFoundry({ isGM: true, taken: { kovalchik: "Аня" } });
  const gm = _test.stageHtml();
  assert.ok(!gm.includes("вступлени"), "кнопки вступления больше нет");
  // отдать можно 5 свободных персонажей игроков: 8 − капитан − Сэм − занятая Лола
  assert.equal((gm.match(/data-start="give"/g) ?? []).length, 5);
  // забрать — только у занятой Лолы
  assert.equal((gm.match(/data-start="take"/g) ?? []).length, 1);
  assert.ok(gm.includes('data-start="take" data-slug="kovalchik"'));
  assert.ok(gm.includes("8 человек") && gm.includes("Восемь человек экипажа"));
});


test("листы экипажа: заметки пусты, у каждого есть симпатия или антипатия", () => {
  const dir = path.join(root, "src", "packs", "vp-crew");
  const crew = JSON.parse(fs.readFileSync(path.join(root, "assets", "vp", "crew.json"), "utf8")).crew;
  for (const c of crew) {
    const a = JSON.parse(fs.readFileSync(path.join(dir, `${c.slug}.json`), "utf8"));
    if (a.type === "character") assert.equal(a.system.notes, "", `${c.slug}: заметки не пусты`);
    assert.ok(/Симпатия:|Антипатия:/.test(a.system.biography), `${c.slug}: нет связей`);
    assert.ok(!/Связи|Тайна/.test(a.system.biography), `${c.slug}: в биографии старые разделы`);
  }
});

test("биографии и карточки галереи — без спойлеров сюжета", () => {
  const dir = path.join(root, "src", "packs", "vp-crew");
  const bad = /твар|жреб|двигател|марионет|кормлен|кладк/i;
  for (const c of crewData.crew) {
    const a = JSON.parse(fs.readFileSync(path.join(dir, `${c.slug}.json`), "utf8"));
    const bio = a.system.biography.replace("двигатель, раструб", "");
    assert.ok(!bad.test(bio), `${c.slug}: спойлер в биографии`);
    assert.ok(!bad.test(c.preview ?? ""), `${c.slug}: спойлер в карточке галереи`);
  }
});

test("запас: убранные после теста — в компендиуме, но не в галерее", () => {
  const dir = path.join(root, "src", "packs", "vp-crew");
  const gallery = new Set(crewData.crew.map((x) => x.slug));
  const folder = JSON.parse(fs.readFileSync(path.join(dir, "folder-reserve.json"), "utf8"));
  for (const slug of ["lahti", "haddad", "tanabe", "holm"]) {
    const a = JSON.parse(fs.readFileSync(path.join(dir, `${slug}.json`), "utf8"));
    assert.equal(a.folder, folder._id, `${slug}: не в папке «Запас»`);
    assert.ok(a.flags.mymothership.reserve && !a.flags.mymothership.pregen);
    assert.ok(!gallery.has(slug), `${slug}: в галерее`);
  }
});
