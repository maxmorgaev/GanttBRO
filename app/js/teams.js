/* ============================================================
   GanttBRO v2 — модель команд + назначение (R17, R19)
   CRUD команд: добавить / переименовать / переупорядочить / цвет /
   удалить (инициативы команды → «Не назначено»). Назначение команды
   инициативе (в инспекторе — через editSelected; здесь — pure-хелпер
   для U12 drag и тестов). Стартовые команды — Лубянка, Патрики (через
   поток добавления, без авто-сидинга при загрузке: пустой план
   остаётся пустым, см. U3). Дорожки/режимы — U12.
   Чистая логика тестируется node:test (KTD8). Пользовательские строки
   в DOM — только через textContent (KTD9).
   ============================================================ */

// Палитра команд (яркие на тёмном; совпадает с tokens.css --team-*).
export const TEAM_COLORS = [
  "#2dd4bf", // teal — Лубянка
  "#fb7185", // coral — Патрики
  "#38bdf8", // sky
  "#a78bfa", // violet
  "#fbbf24", // amber
  "#a3e635", // lime
];

// Стартовые имена команд (R17): первые две добавленные.
export const STARTER_TEAM_NAMES = ["Лубянка", "Патрики"];

// ---------- Чистая логика ----------

/** Первый неиспользуемый цвет палитры; если все заняты — по кругу. */
export function nextTeamColor(teams) {
  const used = new Set((teams || []).map((t) => t.color));
  return TEAM_COLORS.find((c) => !used.has(c)) || TEAM_COLORS[(teams?.length || 0) % TEAM_COLORS.length];
}

/** Имя по умолчанию для новой команды: стартовое по позиции, иначе «Команда N». */
export function nextTeamName(teams) {
  const n = teams?.length || 0;
  return STARTER_TEAM_NAMES[n] || `Команда ${n + 1}`;
}

/**
 * Добавить команду. Имя/цвет по умолчанию — из nextTeamName/nextTeamColor.
 * Чистая: новый массив, order = в конец.
 * @param {object[]} teams
 * @param {{id:string, name?:string, color?:string}} meta
 * @returns {object[]}
 */
export function addTeam(teams, { id, name, color } = {}) {
  const list = (teams || []).slice();
  list.push({
    id,
    name: (name && name.trim()) || nextTeamName(list),
    color: color || nextTeamColor(list),
    order: list.length,
  });
  return list;
}

/** Переименовать команду (пустое имя игнорируется). Чистая. */
export function renameTeam(teams, id, name) {
  const clean = typeof name === "string" ? name.trim() : "";
  return teams.map((t) => (t.id === id && clean ? { ...t, name: clean } : t));
}

/** Сменить цвет команды. Чистая. */
export function setTeamColor(teams, id, color) {
  return teams.map((t) => (t.id === id ? { ...t, color } : t));
}

/**
 * Переместить команду на одну позицию (dir: -1 вверх / +1 вниз).
 * На краях — без изменений. Чистая: пересчитывает order 0..n.
 */
export function moveTeam(teams, id, dir) {
  const sorted = [...teams].sort((a, b) => a.order - b.order);
  const i = sorted.findIndex((t) => t.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= sorted.length) return teams;
  [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
  return sorted.map((t, k) => ({ ...t, order: k }));
}

/**
 * Удалить команду: убрать из списка (order 0..n) и снять её со всех
 * инициатив (team → null = «Не назначено»). Чистая: возвращает оба
 * обновлённых массива.
 * @returns {{teams:object[], initiatives:object[]}}
 */
export function removeTeam(teams, initiatives, id) {
  const nextTeams = teams
    .filter((t) => t.id !== id)
    .sort((a, b) => a.order - b.order)
    .map((t, k) => ({ ...t, order: k }));
  const nextInitiatives = initiatives.map((it) =>
    it.team === id ? { ...it, team: null } : it
  );
  return { teams: nextTeams, initiatives: nextInitiatives };
}

/**
 * Назначить/снять команду у инициативы (teamId пустой → «Не назначено»).
 * Чистая.
 */
export function assignTeam(initiatives, initiativeId, teamId) {
  return initiatives.map((it) =>
    it.id === initiativeId ? { ...it, team: teamId || null } : it
  );
}

// ---------- Менеджер команд (UI) ----------

/**
 * Отрисовать список команд в контейнере менеджера. Каждая строка:
 * цвет (клик — следующий цвет палитры), имя (rename), порядок (↑/↓),
 * удалить.
 * @param {HTMLElement} listEl
 * @param {{teams:object[]}} ctx
 * @param {{onRename, onColor, onMove, onRemove}} cb
 */
export function renderTeamsManager(listEl, ctx, cb = {}) {
  listEl.replaceChildren();
  const teams = [...(ctx.teams || [])].sort((a, b) => a.order - b.order);

  if (!teams.length) {
    listEl.appendChild(el("p", "teams-empty", "Команд пока нет. Добавьте первую."));
    return;
  }

  teams.forEach((team, index) => {
    const row = el("div", "team-row");

    const swatch = el("button", "team-row__swatch");
    swatch.type = "button";
    swatch.style.setProperty("--c", team.color);
    swatch.title = "Сменить цвет";
    swatch.setAttribute("aria-label", "Сменить цвет команды");
    swatch.addEventListener("click", () => cb.onColor?.(team.id, cycleColor(team.color)));

    const name = el("input", "input team-row__name");
    name.type = "text";
    name.maxLength = 80;
    name.value = team.name;
    name.addEventListener("change", () => cb.onRename?.(team.id, name.value));

    const up = iconBtn("↑", "Выше");
    up.disabled = index === 0;
    up.addEventListener("click", () => cb.onMove?.(team.id, -1));

    const down = iconBtn("↓", "Ниже");
    down.disabled = index === teams.length - 1;
    down.addEventListener("click", () => cb.onMove?.(team.id, 1));

    const remove = iconBtn("×", "Удалить команду");
    remove.classList.add("team-row__remove");
    remove.addEventListener("click", () => cb.onRemove?.(team.id));

    row.append(swatch, name, up, down, remove);
    listEl.appendChild(row);
  });
}

/** Следующий цвет палитры после текущего (по кругу). */
export function cycleColor(current) {
  const i = TEAM_COLORS.indexOf(current);
  return TEAM_COLORS[(i + 1) % TEAM_COLORS.length];
}

/**
 * Подключить статический диалог менеджера команд. Кнопка открытия
 * показывает диалог и рендерит список; «Добавить» добавляет команду.
 * Демо — заблокировано (кнопка скрыта снаружи).
 * @param {{dialog, openBtn, closeBtn, doneBtn, addBtn, list}} els
 * @param {{isDemo:boolean, render:()=>void, onAdd:()=>void}} opts
 */
export function wireTeamsDialog(els, opts) {
  els.openBtn?.addEventListener("click", () => {
    if (opts.isDemo) return;
    opts.render();
    els.dialog.showModal();
  });
  els.closeBtn?.addEventListener("click", () => els.dialog.close());
  els.doneBtn?.addEventListener("click", () => els.dialog.close());
  els.addBtn?.addEventListener("click", () => {
    if (opts.isDemo) return;
    opts.onAdd();
  });
}

// ---------- DOM-помощники ----------
function iconBtn(glyph, title) {
  const btn = el("button", "icon-btn team-row__btn", glyph);
  btn.type = "button";
  btn.title = title;
  btn.setAttribute("aria-label", title);
  return btn;
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text; // только textContent (KTD9)
  return node;
}
