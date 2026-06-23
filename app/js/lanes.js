/* ============================================================
   GanttBRO v2 — дорожки команд + упаковка под-строк (R19, R20)
   Режим «Команды»: запланированные инициативы раскладываются по
   дорожкам команд (в порядке order) + дорожка «Не назначено». Внутри
   дорожки пересекающиеся по времени интервалы жадно упаковываются в
   минимум под-строк (свободные промежутки = свободный ресурс, AE1).
   Перетаскивание бара по вертикали в другую дорожку меняет команду;
   по горизонтали — даты (хелперы дат/геометрии из bars.js). Режим
   «Загрузка» и переключатель — viewmodes.js; в «Загрузке» команды
   скрыты (без дорожек и цвета, R21).
   Чистая логика (overlaps/packLane/buildLanes) тестируется node:test.
   Пользовательские строки в DOM — только через textContent (KTD9).
   ============================================================ */

import { moveDates, resizeStart, resizeEnd, pxToDays, barGeometry } from "./bars.js";

export const UNASSIGNED_NAME = "Не назначено";

// ---------- Чистая логика ----------

/** Пересекаются ли интервалы инициатив по датам (включительно). */
export function overlaps(a, b) {
  return a.start <= b.end && b.start <= a.end;
}

/**
 * Жадная упаковка интервалов в под-строки: сортировка по началу, каждая
 * инициатива — в первую под-строку, где не пересекается с уже
 * размещёнными. Даёт минимум строк (= максимум одновременных пересечений).
 * @param {object[]} items - запланированные инициативы (start && end)
 * @returns {object[][]} массив под-строк (каждая — список инициатив)
 */
export function packLane(items) {
  const sorted = [...items].sort((a, b) =>
    a.start < b.start ? -1 : a.start > b.start ? 1 : a.end < b.end ? -1 : a.end > b.end ? 1 : 0
  );
  const rows = [];
  for (const item of sorted) {
    let placed = false;
    for (const row of rows) {
      // строка отсортирована по началу → последний имеет наибольший end
      if (row[row.length - 1].end < item.start) {
        row.push(item);
        placed = true;
        break;
      }
    }
    if (!placed) rows.push([item]);
  }
  return rows;
}

/**
 * Построить дорожки: по командам (в порядке order) + «Не назначено»
 * (team=null или несуществующая команда). Учитываются только
 * запланированные инициативы (start && end). Пустые дорожки команд
 * сохраняются (свободный ресурс, AE1).
 * @param {object[]} initiatives
 * @param {object[]} teams
 * @returns {{id:string|null, name:string, color:string|null, rows:object[][]}[]}
 */
export function buildLanes(initiatives, teams) {
  const scheduled = initiatives.filter((it) => it.start && it.end);
  const sortedTeams = [...(teams || [])].sort((a, b) => a.order - b.order);
  const teamIds = new Set(sortedTeams.map((t) => t.id));

  const lanes = sortedTeams.map((team) => ({
    id: team.id,
    name: team.name,
    color: team.color,
    rows: packLane(scheduled.filter((it) => it.team === team.id)),
  }));

  const unassigned = scheduled.filter((it) => !it.team || !teamIds.has(it.team));
  lanes.push({ id: null, name: UNASSIGNED_NAME, color: null, rows: packLane(unassigned) });
  return lanes;
}

// ---------- Рендер + взаимодействия ----------

const STATUS_DOT = {
  "В работе": "dot--active",
  "Планируется": "dot--planned",
  "Требует сроков": "dot--needs",
  "Завершено": "dot--done",
};
const LABEL_INSIDE_MIN = 64;

let active = null; // текущий drag в режиме дорожек
let bound = false;

/**
 * Отрисовать дорожки команд (режим «Команды») в слой .tl-bars.
 * @param {HTMLElement} timelineEl
 * @param {{initiatives:object[], teams:object[], selectedId:string|null,
 *          isDemo:boolean, dayWidth:number, labelWidth:number}} ctx
 * @param {{onSelect?:Function, onChange?:Function, onCommit?:Function,
 *          onReassign?:Function}} [callbacks]
 */
export function renderLanes(timelineEl, ctx, callbacks = {}) {
  bindGlobalOnce();
  const layer = timelineEl.querySelector(".tl-bars");
  layer.replaceChildren();

  const headerH = cssNumber("--tl-header-h", 64);
  const rowH = cssNumber("--row-h", 30);
  const barH = cssNumber("--bar-h", 16);
  const barTopOffset = (rowH - barH) / 2;

  const lanes = buildLanes(ctx.initiatives, ctx.teams);
  const laneRects = []; // {laneId, top, height} — для вертикального hit-теста

  // Проход 1: посчитать вертикальные границы дорожек.
  let cursor = headerH;
  for (const lane of lanes) {
    const height = Math.max(1, lane.rows.length) * rowH;
    laneRects.push({ laneId: lane.id, top: cursor, height });
    cursor += height;
  }
  timelineEl.style.height = `${cursor}px`;

  // Проход 2: отрисовать дорожки и бары.
  lanes.forEach((lane, laneIndex) => {
    const rect = laneRects[laneIndex];
    const laneEl = el("div", "tl-lane" + (laneIndex % 2 ? " is-alt" : ""));
    laneEl.style.top = `${rect.top}px`;
    laneEl.style.height = `${rect.height}px`;
    laneEl.dataset.lane = lane.id ?? "";
    if (lane.color) laneEl.style.setProperty("--c", lane.color);

    const head = el("div", "tl-lane__head");
    head.appendChild(el("span", "tl-lane__swatch"));
    head.appendChild(el("span", "tl-lane__name", lane.name));
    const count = lane.rows.reduce((n, r) => n + r.length, 0);
    head.appendChild(el("span", "tl-lane__count", String(count)));
    laneEl.appendChild(head);
    layer.appendChild(laneEl);

    lane.rows.forEach((subRow, ri) => {
      const top = rect.top + ri * rowH + barTopOffset;
      for (const item of subRow) {
        renderLaneBar(layer, item, lane, top, ctx, callbacks, laneRects);
      }
    });
  });
}

function renderLaneBar(layer, item, lane, top, ctx, callbacks, laneRects) {
  const { left, width } = barGeometry(item, ctx.dayWidth, ctx.labelWidth);
  const drawWidth = Math.max(width, 10);

  const bar = el("div", "bar");
  bar.style.left = `${left}px`;
  bar.style.width = `${drawWidth}px`;
  bar.style.top = `${top}px`;
  bar.dataset.id = item.id;
  bar.tabIndex = 0;
  bar.setAttribute("aria-label", item.title);
  bar.title = `${item.title}\n${formatRu(item.start)} → ${formatRu(item.end)}`;
  if (lane.color) bar.style.setProperty("--c", lane.color);
  if (item.status === "Завершено") bar.classList.add("is-done");
  if (item.id === ctx.selectedId) bar.classList.add("is-selected");
  if (ctx.conflictIds?.has(item.id)) bar.classList.add("is-conflict"); // U13

  const insideLabel = el("span", "bar__label", item.title);
  const outsideLabel = el("span", "bar__outside", item.title);
  outsideLabel.style.top = `${top}px`;

  if (!ctx.isDemo) bar.appendChild(handle("left"));
  bar.appendChild(insideLabel);
  if (!ctx.isDemo) bar.appendChild(handle("right"));
  bar._outside = outsideLabel; // ссылка для repositionBar
  layer.appendChild(bar);
  layer.appendChild(outsideLabel);
  applyLaneLabels(insideLabel, outsideLabel, left, width);

  bindLaneBar(bar, item, ctx, callbacks, laneRects);
}

function bindLaneBar(bar, item, ctx, callbacks, laneRects) {
  if (ctx.isDemo) {
    bar.addEventListener("click", () => callbacks.onSelect?.(item.id));
    return;
  }
  bar.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return; // правый клик → contextmenu (U10)
    const edge = event.target.dataset.edge;
    event.preventDefault();
    active = {
      id: item.id,
      type: edge ? `resize-${edge}` : "move",
      startX: event.clientX,
      originalStart: item.start,
      originalEnd: item.end,
      barEl: bar,
      item,
      ctx,
      callbacks,
      laneRects,
      originLane: item.team ?? null,
      targetLane: item.team ?? null,
      changed: false,
    };
    bar.setPointerCapture?.(event.pointerId);
  });
  bar.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    callbacks.onSelect?.(item.id);
  });
}

function bindGlobalOnce() {
  if (bound) return;
  bound = true;
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
}

function onPointerMove(event) {
  if (!active) return;
  const { item, ctx } = active;
  const delta = pxToDays(event.clientX - active.startX, ctx.dayWidth);

  let next;
  if (active.type === "resize-left") {
    next = { start: resizeStart(active.originalStart, active.originalEnd, delta), end: active.originalEnd };
  } else if (active.type === "resize-right") {
    next = { start: active.originalStart, end: resizeEnd(active.originalStart, active.originalEnd, delta) };
  } else {
    next = moveDates(active.originalStart, active.originalEnd, delta);
  }
  if (item.start !== next.start || item.end !== next.end) {
    item.start = next.start;
    item.end = next.end;
    active.changed = true;
    repositionBar(active.barEl, item, ctx);
    active.callbacks.onChange?.(item.id);
  }

  // Вертикаль (только move): целевая дорожка по Y → подсветка.
  if (active.type === "move") {
    const layer = active.barEl.parentElement;
    const y = event.clientY - layer.getBoundingClientRect().top;
    const rect = active.laneRects.find((r) => y >= r.top && y < r.top + r.height);
    const targetLane = rect ? rect.laneId : active.originLane;
    if (targetLane !== active.targetLane) {
      active.targetLane = targetLane;
      highlightLane(layer, targetLane, active.originLane);
    }
  }
}

function onPointerUp() {
  if (!active) return;
  const { id, type, changed, originLane, targetLane, callbacks, barEl } = active;
  active = null;
  clearLaneHighlight(barEl?.parentElement);

  if (type === "move" && targetLane !== originLane) {
    callbacks.onReassign?.(id, targetLane); // teamId | null → пере-рендер + сохранение
  } else if (changed) {
    callbacks.onCommit?.(id); // даты изменены (уже в модели) → пере-рендер + сохранение
  } else if (type === "move") {
    callbacks.onSelect?.(id);
  }
}

function highlightLane(layer, laneId, originLane) {
  clearLaneHighlight(layer);
  if (laneId === originLane) return;
  const target = layer?.querySelector(`.tl-lane[data-lane="${laneId ?? ""}"]`);
  target?.classList.add("is-drop");
}

function clearLaneHighlight(layer) {
  layer?.querySelectorAll(".tl-lane.is-drop").forEach((el) => el.classList.remove("is-drop"));
}

function repositionBar(bar, item, ctx) {
  const { left, width } = barGeometry(item, ctx.dayWidth, ctx.labelWidth);
  bar.style.left = `${left}px`;
  bar.style.width = `${Math.max(width, 10)}px`;
  bar.title = `${item.title}\n${formatRu(item.start)} → ${formatRu(item.end)}`;
  const inside = bar.querySelector(".bar__label");
  const outside = bar._outside;
  if (inside && outside) applyLaneLabels(inside, outside, left, width);
}

// Переключить видимость подписи (внутри/снаружи) по ширине + позиционировать
// внешнюю подпись справа от бара (синхронно при drag/resize).
function applyLaneLabels(inside, outside, left, width) {
  const drawWidth = Math.max(width, 10);
  const showInside = width >= LABEL_INSIDE_MIN;
  inside.classList.toggle("hidden", !showInside);
  outside.classList.toggle("hidden", showInside);
  outside.style.left = `${left + drawWidth + 6}px`;
}

// ---------- Вспомогательное ----------
function handle(edge) {
  const node = el("span", `bar__handle bar__handle--${edge}`);
  node.dataset.edge = edge;
  return node;
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text; // только textContent (KTD9)
  return node;
}

function cssNumber(name, fallback) {
  const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
  return Number.isFinite(value) ? value : fallback;
}

function formatRu(iso) {
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}
