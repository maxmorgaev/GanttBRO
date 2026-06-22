/* ============================================================
   GanttBRO v2 — бары инициатив (тонкие) + drag/resize
   Рендер запланированных инициатив (есть start и end) из состояния
   по датам; pointer-перетаскивание (move) и изменение длительности
   (resize-left/right) с минимальной длительностью и клампом к
   горизонту. Модель `dragAction` повторяет v1. Бэклог (без дат) — U8,
   режимы/дорожки — U12, конфликты — U13.
   Чистая часть (геометрия/даты) тестируется node:test (KTD8).
   ============================================================ */

import { RANGE_START, RANGE_END, dayIndex } from "./timeline.js";

export const MIN_DURATION = 7; // минимальная длительность бара, дней (как в v1)

const MS_DAY = 86400000;

// ---------- Чистая логика дат/геометрии ----------

/** Длительность в днях включительно (start..end). */
export function durationDays(start, end) {
  return daysBetweenISO(start, end) + 1;
}

/**
 * Сдвиг (move): обе даты на deltaDays, длительность сохраняется,
 * с клампом всего бара к горизонту [rangeStart, rangeEnd].
 */
export function moveDates(start, end, deltaDays, rangeStart = RANGE_START, rangeEnd = RANGE_END) {
  let s = addDaysISO(start, deltaDays);
  let e = addDaysISO(end, deltaDays);
  if (s < rangeStart) {
    e = addDaysISO(e, daysBetweenISO(s, rangeStart)); // сдвиг вперёд на недобор
    s = rangeStart;
  }
  if (e > rangeEnd) {
    s = addDaysISO(s, -daysBetweenISO(rangeEnd, e)); // сдвиг назад на перебор
    e = rangeEnd;
  }
  return { start: s, end: e };
}

/**
 * Resize левого края: start = clamp(start+delta, rangeStart, end-(min-1)).
 * Нельзя инвертировать и нарушить минимум.
 */
export function resizeStart(start, end, deltaDays, rangeStart = RANGE_START, min = MIN_DURATION) {
  const raw = addDaysISO(start, deltaDays);
  const maxStart = addDaysISO(end, -(min - 1));
  return clampISO(raw, rangeStart, maxStart);
}

/**
 * Resize правого края: end = clamp(end+delta, start+(min-1), rangeEnd).
 */
export function resizeEnd(start, end, deltaDays, rangeEnd = RANGE_END, min = MIN_DURATION) {
  const raw = addDaysISO(end, deltaDays);
  const minEnd = addDaysISO(start, min - 1);
  return clampISO(raw, minEnd, rangeEnd);
}

/** Пиксельная дельта → целые дни (по ширине дня). */
export function pxToDays(dx, dayWidth) {
  return Math.round(dx / dayWidth);
}

/** Геометрия бара: left и width в пикселях для текущего зума. */
export function barGeometry(item, dayWidth, labelWidth = 0) {
  return {
    left: labelWidth + dayIndex(item.start) * dayWidth,
    width: durationDays(item.start, item.end) * dayWidth,
  };
}

// ---------- Рендер + взаимодействия ----------

const STATUS_DOT = {
  "В работе": "dot--active",
  "Планируется": "dot--planned",
  "Требует сроков": "dot--needs",
  "Завершено": "dot--done",
};
const LABEL_INSIDE_MIN = 64; // ширина бара, при которой подпись помещается внутри

let active = null; // текущий drag: {id, type, startX, originalStart, originalEnd, barEl, item, callbacks, dayWidth, labelWidth}
let listenersBound = false;

/**
 * Отрисовать бары запланированных инициатив в слой .tl-bars.
 * @param {HTMLElement} timelineEl
 * @param {{initiatives:object[], selectedId:string|null, isDemo:boolean,
 *          dayWidth:number, labelWidth:number}} ctx
 * @param {{onSelect?:Function, onChange?:Function, onCommit?:Function}} [callbacks]
 */
export function renderBars(timelineEl, ctx, callbacks = {}) {
  bindGlobalOnce();
  const layer = timelineEl.querySelector(".tl-bars");
  layer.replaceChildren();

  const headerH = cssNumber("--tl-header-h", 64);
  const rowH = cssNumber("--row-h", 30);
  const scheduled = ctx.initiatives.filter((item) => item.start && item.end);

  // Высота таймлайна под количество строк (min-height:100% держит минимум).
  timelineEl.style.height = `${headerH + scheduled.length * rowH}px`;

  scheduled.forEach((item, index) => {
    const row = el("div", "tl-row" + (index % 2 ? " is-alt" : ""));
    row.style.top = `${headerH + index * rowH}px`;
    row.dataset.id = item.id;

    // Левый лейбл строки (sticky): статус-точка + название
    const label = el("div", "tl-row__label");
    label.appendChild(el("span", `dot ${STATUS_DOT[item.status] || "dot--needs"}`));
    label.appendChild(el("span", "tl-row__name", item.title));
    row.appendChild(label);

    // Бар
    const { left, width } = barGeometry(item, ctx.dayWidth, ctx.labelWidth);
    const bar = el("div", "bar");
    bar.style.left = `${left}px`;
    bar.style.width = `${Math.max(width, 10)}px`;
    bar.dataset.id = item.id;
    bar.tabIndex = 0;
    bar.setAttribute("aria-label", item.title);
    bar.title = `${item.title}\n${formatRu(item.start)} → ${formatRu(item.end)}`;
    if (item.status === "Завершено") bar.classList.add("is-done");
    if (item.id === ctx.selectedId) bar.classList.add("is-selected");

    if (!ctx.isDemo) bar.appendChild(handle("left"));
    if (width >= LABEL_INSIDE_MIN) bar.appendChild(el("span", "bar__label", item.title));
    if (!ctx.isDemo) bar.appendChild(handle("right"));

    row.appendChild(bar);

    // Короткий бар — подпись снаружи справа
    if (width < LABEL_INSIDE_MIN) {
      const outside = el("span", "bar__outside", item.title);
      outside.style.left = `${left + Math.max(width, 10) + 6}px`;
      row.appendChild(outside);
    }

    bindBarEvents(bar, item, ctx, callbacks);
    layer.appendChild(row);
  });
}

function bindBarEvents(bar, item, ctx, callbacks) {
  if (ctx.isDemo) {
    bar.addEventListener("click", () => callbacks.onSelect?.(item.id));
    return;
  }
  bar.addEventListener("pointerdown", (event) => {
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
  if (listenersBound) return;
  listenersBound = true;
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
    active.callbacks.onChange?.(item.id, { start: item.start, end: item.end });
  }
}

function onPointerUp() {
  if (!active) return;
  const { id, type, changed, callbacks } = active;
  active = null;
  if (changed) callbacks.onCommit?.(id, type);
  else if (type === "move") callbacks.onSelect?.(id);
}

function repositionBar(bar, item, ctx) {
  const { left, width } = barGeometry(item, ctx.dayWidth, ctx.labelWidth);
  bar.style.left = `${left}px`;
  bar.style.width = `${Math.max(width, 10)}px`;
  bar.title = `${item.title}\n${formatRu(item.start)} → ${formatRu(item.end)}`;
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

// ---------- Утилиты дат (UTC) ----------
function parseISO(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}
function toISO(ts) {
  const dt = new Date(ts);
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${dt.getUTCFullYear()}-${m}-${d}`;
}
function addDaysISO(iso, days) {
  return toISO(parseISO(iso) + days * MS_DAY);
}
function daysBetweenISO(a, b) {
  return Math.round((parseISO(b) - parseISO(a)) / MS_DAY);
}
function clampISO(iso, lo, hi) {
  if (iso < lo) return lo;
  if (iso > hi) return hi;
  return iso;
}
