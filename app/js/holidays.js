/* ============================================================
   GanttBRO v2 — производственный календарь РФ (KTD5)
   Захардкоженная таблица праздников и обязательных переносов на
   2026–2029, без внешних запросов. Выходные определяются по дню
   недели. Заливается ТОЛЬКО праздник: выходные фоном не заливаем
   (решение U2, см. docs/plans) — ритм недель задают границы недель.
   Чистая логика (тестируется node:test, KTD8).
   ============================================================ */

const MS_DAY = 86400000;
const YEARS = [2026, 2027, 2028, 2029];

// Статутные нерабочие праздничные дни (ст. 112 ТК РФ) — одинаковы каждый год.
const FIXED = [
  [1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [1, 7], [1, 8], // новогодние + Рождество
  [2, 23], // День защитника Отечества
  [3, 8], // Международный женский день
  [5, 1], // Праздник Весны и Труда
  [5, 9], // День Победы
  [6, 12], // День России
  [11, 4], // День народного единства
];

// Обязательные переносы выходного дня по ст. 112 (праздник совпал с
// выходным → день отдыха на ближайший рабочий день). Декретные «мосты»
// и переносы новогодних суббот/воскресений добавляются по выходу
// постановления Правительства (см. риск «Актуальность праздников» в плане).
const TRANSFER_HOLIDAYS = [
  "2026-03-09", // ← 8 марта (вс)
  "2026-05-11", // ← 9 мая (сб)
  "2027-05-03", // ← 1 мая (сб)
  "2027-05-10", // ← 9 мая (вс)
  "2027-06-14", // ← 12 июня (сб)
  "2028-11-06", // ← 4 ноября (сб)
  "2029-11-05", // ← 4 ноября (вс)
];

// Перенесённые рабочие дни (рабочие субботы/воскресенья по постановлению).
// Заполняется по выходу производственного календаря; сейчас пусто.
export const WORKING_WEEKENDS = new Set();

export const HOLIDAYS = buildHolidays();

function buildHolidays() {
  const set = new Set();
  for (const year of YEARS) {
    for (const [month, day] of FIXED) {
      set.add(`${year}-${pad(month)}-${pad(day)}`);
    }
  }
  for (const iso of TRANSFER_HOLIDAYS) set.add(iso);
  return set;
}

// ---------- Предикаты ----------

/** Суббота или воскресенье (по дню недели, UTC). */
export function isWeekend(iso) {
  return weekday(iso) === 0 || weekday(iso) === 6;
}

/** Нерабочий праздничный день (включая обязательные переносы). */
export function isHoliday(iso) {
  return HOLIDAYS.has(iso);
}

/** Рабочий день: не праздник и не выходной (кроме рабочих суббот). */
export function isWorkingDay(iso) {
  if (isHoliday(iso)) return false;
  if (isWeekend(iso)) return WORKING_WEEKENDS.has(iso);
  return true;
}

/** Выходной либо праздник (нерабочий день). */
export function isDayOff(iso) {
  return !isWorkingDay(iso);
}

// ---------- Непрерывные блоки праздников (для заливки) ----------

/**
 * Слитные интервалы праздничных дней в диапазоне [startIso, endIso].
 * Используется таймлайном для бледной заливки колонок праздников.
 * @returns {{startIso: string, days: number}[]}
 */
export function holidayRuns(startIso, endIso) {
  const runs = [];
  const end = parseISO(endIso);
  let ts = parseISO(startIso);
  let runStart = null;
  let runLen = 0;
  while (ts <= end) {
    if (isHoliday(toISO(ts))) {
      if (runStart === null) {
        runStart = toISO(ts);
        runLen = 0;
      }
      runLen += 1;
    } else if (runStart !== null) {
      runs.push({ startIso: runStart, days: runLen });
      runStart = null;
    }
    ts += MS_DAY;
  }
  if (runStart !== null) runs.push({ startIso: runStart, days: runLen });
  return runs;
}

// ---------- Утилиты дат (UTC) ----------
function weekday(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
function parseISO(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}
function toISO(ts) {
  const dt = new Date(ts);
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}
function pad(n) {
  return String(n).padStart(2, "0");
}
