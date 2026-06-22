/* ============================================================
   GanttBRO v2 — модель данных: нормализация, миграция, квартал
   Чистые функции без DOM (тестируются node:test, KTD8).
   Форма данных — KTD3:
     Initiative { id, title, status, start|null, end|null,
                  comment, dependencies[], history[],
                  team:string|null, priority:'P1'|'P2'|'P3'|null,
                  conflictGroup:string|null }
     Plan       { updatedAt, initiatives[], teams[] }
     Team       { id, name, color, order }
   Миграция v1→v2: `direction` отбрасывается; новые поля → дефолты.
   ============================================================ */

// Допустимый горизонт плана (KTD4). Таймлайн (U4) использует тот же диапазон.
export const PLAN_RANGE_START = "2026-01-01";
export const PLAN_RANGE_END = "2029-12-31";

export const STATUSES = ["В работе", "Планируется", "Требует сроков", "Завершено"];
export const PRIORITIES = ["P1", "P2", "P3"];

const STATUS_SET = new Set(STATUSES);
const PRIORITY_SET = new Set(PRIORITIES);
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const DEFAULT_TEAM_COLOR = "#58657e"; // нейтральный графит (= --team-none)

/**
 * Нормализовать список инициатив в v2-форму с дефолтами.
 * @param {unknown} source - сырой массив (v1 или v2)
 * @param {{strict?: boolean}} [opts] - strict=true бросает на плохих данных
 *   (импорт), иначе невалидное чинится/отбрасывается (загрузка).
 * @returns {object[]}
 */
export function normalizeInitiatives(source, { strict = false } = {}) {
  if (!Array.isArray(source)) {
    if (strict) throw new Error("Ожидался массив инициатив.");
    return [];
  }

  const usedIds = new Set();
  const idMap = new Map();

  const normalized = source
    .map((raw, index) => {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        if (strict) throw new Error(`Инициатива №${index + 1} имеет неверный формат.`);
        return null;
      }
      const title = cleanText(raw.title, 120);
      if (!title) {
        if (strict) throw new Error(`У инициативы №${index + 1} нет названия.`);
        return null;
      }

      const originalId = cleanText(raw.id, 160) || `imported-${index + 1}`;
      let id = originalId;
      while (usedIds.has(id)) id = `${originalId}-${index + 1}`;
      usedIds.add(id);
      if (!idMap.has(originalId)) idMap.set(originalId, id);

      const hasStart = typeof raw.start === "string" && raw.start.length > 0;
      const hasEnd = typeof raw.end === "string" && raw.end.length > 0;
      let start = hasStart ? validDate(raw.start) : null;
      let end = hasEnd ? validDate(raw.end) : null;
      if (
        (hasStart && !start) ||
        (hasEnd && !end) ||
        (start && !end) ||
        (!start && end) ||
        (start && end && start > end)
      ) {
        if (strict) throw new Error(`У инициативы «${title}» некорректные даты.`);
        start = null;
        end = null;
      }

      return {
        id,
        title,
        // Явный статус сохраняется (в т.ч. «Завершено» с датами при импорте);
        // дефолт выводится из дат только при отсутствии валидного статуса.
        status: STATUS_SET.has(raw.status)
          ? raw.status
          : start && end
            ? "Планируется"
            : "Требует сроков",
        start,
        end,
        comment: cleanText(raw.comment, 10000),
        dependencies: Array.isArray(raw.dependencies)
          ? raw.dependencies.map((value) => cleanText(value, 160)).filter(Boolean)
          : [],
        history: Array.isArray(raw.history)
          ? raw.history.map((value) => cleanText(value, 500)).filter(Boolean).slice(0, 20)
          : [],
        // Новые поля v2 — дефолты (миграция v1 проставляет их же).
        team: cleanText(raw.team, 160) || null,
        priority: PRIORITY_SET.has(raw.priority) ? raw.priority : null,
        conflictGroup: cleanText(raw.conflictGroup, 160) || null,
      };
    })
    .filter(Boolean);

  // Переотобразить зависимости на финальные id (с учётом дедупликации id).
  normalized.forEach((item) => {
    item.dependencies = [
      ...new Set(item.dependencies.map((id) => idMap.get(id)).filter((id) => id && id !== item.id)),
    ];
  });
  return normalized;
}

/**
 * Нормализовать список команд. Дубликаты id и команды без имени
 * отбрасываются; цвет вне формата → дефолт; порядок переиндексируется 0..n.
 * @param {unknown} source
 * @returns {object[]}
 */
export function normalizeTeams(source) {
  if (!Array.isArray(source)) return [];
  const used = new Set();
  const teams = [];

  source.forEach((raw, index) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return;
    const name = cleanText(raw.name, 120);
    if (!name) return;
    const id = cleanText(raw.id, 160) || `team-${index + 1}`;
    if (used.has(id)) return;
    used.add(id);
    teams.push({
      id,
      name,
      color: validColor(raw.color) || DEFAULT_TEAM_COLOR,
      order: Number.isInteger(raw.order) ? raw.order : teams.length,
    });
  });

  teams.sort((a, b) => a.order - b.order).forEach((team, i) => {
    team.order = i;
  });
  return teams;
}

/**
 * Нормализовать ответ plan GET в чистую модель плана.
 * @param {object} [plan]
 * @param {{strict?: boolean}} [opts]
 * @returns {{initiatives: object[], teams: object[], updatedAt: string|null}}
 */
export function normalizePlan(plan = {}, { strict = false } = {}) {
  return {
    initiatives: normalizeInitiatives(plan?.initiatives, { strict }),
    teams: normalizeTeams(plan?.teams),
    updatedAt: typeof plan?.updatedAt === "string" ? plan.updatedAt : null,
  };
}

/**
 * Нормализовать серверный тред комментариев (U15, R15). Чистая, как
 * `normalizeComments` в legacy/app.js: чинит поля, проставляет дефолты,
 * отбрасывает записи без `initiativeId`/`text`. Применяется на загрузке
 * и после отправки (форма инспектора / polling).
 * @param {unknown} source - массив сырых комментариев из api.php
 * @returns {{id:string, initiativeId:string, author:string, text:string,
 *            createdAt:string}[]}
 */
export function normalizeComments(source) {
  if (!Array.isArray(source)) return [];
  return source
    .filter((raw) => raw && typeof raw === "object" && !Array.isArray(raw))
    .map((raw, index) => ({
      id: cleanText(raw.id, 160) || `comment-${index + 1}`,
      initiativeId: cleanText(raw.initiativeId, 160),
      author: cleanText(raw.author, 80) || "Без имени",
      text: cleanText(raw.text, 2000),
      createdAt: cleanText(raw.createdAt, 80),
    }))
    .filter((comment) => comment.initiativeId && comment.text);
}

/**
 * Комментарии одной инициативы, новые сверху (по `createdAt`).
 * @param {object[]} comments
 * @param {string} initiativeId
 * @returns {object[]}
 */
export function commentsForInitiative(comments, initiativeId) {
  return (Array.isArray(comments) ? comments : [])
    .filter((comment) => comment.initiativeId === initiativeId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

/**
 * Подпись квартала по дате начала: «Q3 2026». Без даты — null.
 * @param {string|null} start
 * @returns {string|null}
 */
export function quarterLabel(start) {
  if (typeof start !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(start)) return null;
  const year = start.slice(0, 4);
  const month = Number(start.slice(5, 7));
  const quarter = Math.floor((month - 1) / 3) + 1;
  return `Q${quarter} ${year}`;
}

/**
 * Проверить ISO-дату (YYYY-MM-DD): реальная дата в горизонте плана.
 * @param {unknown} value
 * @returns {string|null} та же строка или null
 */
export function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null; // несуществующая дата (например, 2026-02-30)
  }
  if (value < PLAN_RANGE_START || value > PLAN_RANGE_END) return null;
  return value;
}

function validColor(value) {
  return typeof value === "string" && COLOR_RE.test(value) ? value : null;
}

function cleanText(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}
