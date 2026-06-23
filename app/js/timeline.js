/* ============================================================
   GanttBRO v2 — движок таймлайна: диапазон, шкала, сетка
   Фиксированный широкий горизонт (KTD4): 2026-01-01 … 2029-12-31,
   горизонтальная прокрутка. Сетка (кварталы/месяцы/недели)
   генерируется из диапазона функциями, а не зашитыми датами;
   «сегодня» — реальная дата. Бары — в U6, заливка праздников — в U5.
   Чистая часть (даты/геометрия) тестируется node:test (KTD8).
   ============================================================ */

import { PLAN_RANGE_START, PLAN_RANGE_END } from "./model.js";
import { holidayRuns } from "./holidays.js";

export const RANGE_START = PLAN_RANGE_START; // 2026-01-01
export const RANGE_END = PLAN_RANGE_END; // 2029-12-31

// Уровни зума — пикселей на день. Узкий горизонт в ~4 года требует
// плотной шкалы по умолчанию, чтобы весь диапазон был обозрим.
export const ZOOM_LEVELS = [3, 4, 5.6, 8, 11, 15];
export const DEFAULT_ZOOM_INDEX = 2;

const MS_DAY = 86400000;
const MONTHS_RU = [
  "январь", "февраль", "март", "апрель", "май", "июнь",
  "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь",
];

const START_TS = parseISO(RANGE_START);
const END_TS = parseISO(RANGE_END);
const START_YEAR = new Date(START_TS).getUTCFullYear();
const END_YEAR = new Date(END_TS).getUTCFullYear();

// Всего дней в диапазоне (включительно).
export const TOTAL_DAYS = Math.round((END_TS - START_TS) / MS_DAY) + 1;

// ---------- Утилиты дат (UTC, без сдвигов часовых поясов) ----------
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

// ---------- Шкала: день ↔ x ----------

/** Индекс дня от начала диапазона (0 = RANGE_START). */
export function dayIndex(iso) {
  return Math.round((parseISO(iso) - START_TS) / MS_DAY);
}

/** ISO-дата в пиксель-координату X (с учётом ширины левой колонки). */
export function dateToX(iso, dayWidth, labelWidth = 0) {
  return labelWidth + dayIndex(iso) * dayWidth;
}

/** Пиксель-координата X в ISO-дату; клампится к диапазону. */
export function xToDate(x, dayWidth, labelWidth = 0) {
  const day = Math.round((x - labelWidth) / dayWidth);
  const clamped = Math.max(0, Math.min(TOTAL_DAYS - 1, day));
  return toISO(START_TS + clamped * MS_DAY);
}

/** Дата в пределах горизонта плана? */
export function isInRange(iso) {
  return typeof iso === "string" && iso >= RANGE_START && iso <= RANGE_END;
}

// ---------- Сегодня (реальная дата) ----------

/** Локальная сегодняшняя дата как ISO YYYY-MM-DD. */
export function todayISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** X-координата «сегодня» или null, если дата вне диапазона. */
export function todayX(dayWidth, labelWidth = 0, now = new Date()) {
  const iso = todayISO(now);
  return isInRange(iso) ? dateToX(iso, dayWidth, labelWidth) : null;
}

// ---------- Генераторы сетки из диапазона ----------

/**
 * Месяцы диапазона. days учитывает реальную длину месяца
 * (например, февраль 2028 = 29 дней).
 * @returns {{year:number, month:number, label:string, startIso:string,
 *            startIndex:number, days:number}[]}
 */
export function months() {
  const out = [];
  let y = START_YEAR;
  let m = 0;
  while (Date.UTC(y, m, 1) <= END_TS) {
    const monStart = Date.UTC(y, m, 1);
    const monEnd = Date.UTC(y, m + 1, 1);
    out.push({
      year: y,
      month: m,
      label: MONTHS_RU[m],
      startIso: toISO(monStart),
      startIndex: Math.round((monStart - START_TS) / MS_DAY),
      days: Math.round((monEnd - monStart) / MS_DAY),
    });
    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
  }
  return out;
}

/**
 * Кварталы диапазона.
 * @returns {{year:number, q:number, label:string, startIndex:number, days:number}[]}
 */
export function quarters() {
  const out = [];
  for (let y = START_YEAR; y <= END_YEAR; y += 1) {
    for (let q = 1; q <= 4; q += 1) {
      const qStart = Date.UTC(y, (q - 1) * 3, 1);
      const qEnd = Date.UTC(y, q * 3, 1);
      out.push({
        year: y,
        q,
        label: `Q${q} ${y}`,
        startIndex: Math.round((qStart - START_TS) / MS_DAY),
        days: Math.round((qEnd - qStart) / MS_DAY),
      });
    }
  }
  return out;
}

/**
 * Недельные засечки — каждый понедельник. Идём по дням непрерывно,
 * поэтому выравнивание сохраняется через границы годов.
 * @returns {{index:number, iso:string}[]}
 */
export function weekTicks() {
  const out = [];
  for (let i = 0; i <= TOTAL_DAYS; i += 1) {
    const ts = START_TS + i * MS_DAY;
    if (new Date(ts).getUTCDay() === 1) {
      out.push({ index: i, iso: toISO(ts) });
    }
  }
  return out;
}

// ============================================================
//  Рендер сетки в DOM
// ============================================================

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

/**
 * Отрисовать сетку таймлайна в элемент `.timeline` (слои .tl-grid /
 * .tl-bars / .tl-header). Бары не рисуются (U6); заливка праздников — U5.
 * @param {HTMLElement} timelineEl
 * @param {{dayWidth?:number, labelWidth?:number, now?:Date}} [opts]
 * @returns {{dayWidth:number, totalWidth:number, todayX:number|null, labelWidth:number}}
 */
export function renderTimeline(timelineEl, opts = {}) {
  const dayWidth = opts.dayWidth ?? ZOOM_LEVELS[DEFAULT_ZOOM_INDEX];
  const labelWidth = opts.labelWidth ?? cssNumber("--label-w", 164);
  const now = opts.now ?? new Date();

  const grid = timelineEl.querySelector(".tl-grid");
  const bars = timelineEl.querySelector(".tl-bars");
  const header = timelineEl.querySelector(".tl-header");

  grid.replaceChildren();
  header.replaceChildren();
  if (bars) bars.replaceChildren(); // слой баров пуст до U6

  const totalWidth = labelWidth + TOTAL_DAYS * dayWidth;
  timelineEl.style.width = `${totalWidth}px`;

  // Бледная заливка праздников РФ — первым слоем сетки (под засечками).
  // Выходные фоном не заливаем (решение U2): их ритм задают границы недель.
  for (const run of holidayRuns(RANGE_START, RANGE_END)) {
    const fill = el("div", "tl-fill tl-fill--holiday");
    fill.style.left = `${labelWidth + dayIndex(run.startIso) * dayWidth}px`;
    fill.style.width = `${run.days * dayWidth}px`;
    grid.appendChild(fill);
  }

  // Угол левой колонки
  header.appendChild(el("div", "tl-corner", "Инициатива"));

  // Кварталы (верхняя полоса шапки) + границы кварталов
  for (const q of quarters()) {
    const band = el("div", "tl-quarter", q.label);
    band.style.left = `${labelWidth + q.startIndex * dayWidth}px`;
    band.style.width = `${q.days * dayWidth}px`;
    header.appendChild(band);
    if (q.startIndex > 0) {
      const divider = el("div", "tl-divider tl-divider--quarter");
      divider.style.left = `${labelWidth + q.startIndex * dayWidth}px`;
      grid.appendChild(divider);
    }
  }

  // Месяцы (нижняя полоса шапки) + границы месяцев
  for (const mon of months()) {
    const left = labelWidth + mon.startIndex * dayWidth;
    const width = mon.days * dayWidth;
    const monthEl = el("div", "tl-month");
    if (width < 70) monthEl.classList.add("is-narrow");
    monthEl.style.left = `${left}px`;
    monthEl.style.width = `${width}px`;
    monthEl.appendChild(el("span", "tl-month__name", mon.label));
    monthEl.appendChild(el("span", "tl-month__year mono", String(mon.year)));
    header.appendChild(monthEl);
    if (mon.startIndex > 0 && mon.month !== 0) {
      // границу года рисует более заметная линия квартала (январь)
      const divider = el("div", "tl-divider tl-divider--month");
      divider.style.left = `${left}px`;
      grid.appendChild(divider);
    }
  }

  // Недельные засечки
  for (const tick of weekTicks()) {
    const week = el("div", "tl-week");
    week.style.left = `${labelWidth + tick.index * dayWidth}px`;
    grid.appendChild(week);
  }

  // «Сегодня» — реальная дата (если в диапазоне). Вертикальная линия идёт
  // по рабочей области, а ярлык-флаг рендерим в шапке, чтобы он не
  // перекрывал верхнюю инициативу.
  const tx = todayX(dayWidth, labelWidth, now);
  if (tx != null) {
    const today = el("div", "tl-today");
    today.style.left = `${tx}px`;
    grid.appendChild(today);

    const flag = el("div", "tl-today-flag", "сегодня");
    flag.style.left = `${tx}px`;
    header.appendChild(flag);
  }

  return { dayWidth, totalWidth, todayX: tx, labelWidth };
}
