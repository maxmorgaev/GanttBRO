/* ============================================================
   GanttBRO v2 — импорт / экспорт / сброс (R26, R27, R28, R21)
   Импорт принимает v1 `{initiatives}` и v2 `{initiatives, teams}`;
   нормализация (model.js) отбрасывает `direction`, проставляет дефолты
   новых полей (team/priority/conflictGroup), клампит даты к горизонту
   2026–2029 (validDate), сохраняет явные статусы (включая «Завершено»).
   Экспорт отдаёт текущий план с `teams`. Сброс — пустой план. В демо
   правка/импорт/экспорт/сброс отключены (гейтинг в main.js; на сервере
   plan POST требует require_login — демо-сессии не пишут).
   Чистая логика тестируется node:test (KTD8). Строки из импорта в DOM —
   только через textContent (рендерится существующими модулями, KTD9).
   ============================================================ */

import { normalizeInitiatives, normalizeTeams } from "./model.js";

/**
 * Разобрать импортируемый JSON-текст в чистую v2-модель плана.
 * Строгая нормализация инициатив (понятные ошибки), мягкая — команд.
 * @param {string} text - содержимое файла
 * @returns {{initiatives: object[], teams: object[]}}
 * @throws {Error} при некорректном JSON или структуре
 */
export function parseImport(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("Файл не является корректным JSON.");
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Ожидался объект плана с полем «initiatives».");
  }
  if (!Array.isArray(raw.initiatives)) {
    throw new Error("Не похоже на план GanttBRO: нет массива «initiatives».");
  }
  const initiatives = normalizeInitiatives(raw.initiatives, { strict: true });
  const teams = normalizeTeams(raw.teams); // v1 без teams → []
  return { initiatives, teams };
}

/**
 * Собрать объект экспорта текущего плана (с командами). Чистая —
 * метку времени передаём извне (без Date внутри, KTD8).
 * @param {{initiatives: object[], teams: object[]}} plan
 * @param {{generatedAt?: string}} [meta]
 * @returns {{version: number, generatedAt: string|null, initiatives: object[], teams: object[]}}
 */
export function buildExport(plan, { generatedAt = null } = {}) {
  return {
    version: 2,
    generatedAt,
    initiatives: structuredClone(plan.initiatives || []),
    teams: structuredClone(plan.teams || []),
  };
}

/** Пустой план для сброса. */
export function emptyPlan() {
  return { initiatives: [], teams: [] };
}

/** Имя файла экспорта по дате (YYYY-MM-DD). */
export function exportFilename(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `ganttbro-plan-${y}-${m}-${d}.json`;
}
