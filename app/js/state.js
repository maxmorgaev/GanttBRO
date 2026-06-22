/* ============================================================
   GanttBRO v2 — единое состояние (single source of truth)
   Держит нормализованную модель и оповещает рендер-модули об
   изменениях. Рендера здесь нет — подписчики (timeline/bars/
   backlog/inspector) подключаются в U4+. Зависит только от
   model.js (чистая логика), без DOM.
   ============================================================ */

import { normalizePlan, quarterLabel } from "./model.js";

export const state = {
  isDemo: false,
  initiatives: [],
  teams: [],
  selectedId: null,
  mode: "load", // 'load' | 'teams' — переключатель режимов в U12
  updatedAt: null,
};

const listeners = new Set();

/**
 * Подписаться на изменения состояния.
 * @param {(state: object) => void} fn
 * @returns {() => void} функция отписки
 */
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Оповестить подписчиков о текущем состоянии. */
export function notify() {
  for (const fn of listeners) fn(state);
}

/**
 * Загрузить ответ сервера (plan GET) в состояние: нормализация
 * инициатив и команд, сохранение явных статусов, дефолты новых полей.
 * @param {object} planResponse - тело ответа api.php ?action=plan
 * @param {{isDemo?: boolean}} [opts]
 * @returns {object} state
 */
export function hydrate(planResponse = {}, { isDemo = false } = {}) {
  const { initiatives, teams, updatedAt } = normalizePlan(planResponse);
  state.isDemo = isDemo;
  state.initiatives = initiatives;
  state.teams = teams;
  state.updatedAt = updatedAt;
  if (!state.initiatives.some((item) => item.id === state.selectedId)) {
    state.selectedId = null;
  }
  notify();
  return state;
}

/**
 * Полезная нагрузка для plan POST — только персистируемые поля.
 * Бэкенд (U3) сохраняет initiatives + teams.
 * @returns {{initiatives: object[], teams: object[]}}
 */
export function toPlan() {
  return {
    initiatives: structuredClone(state.initiatives),
    teams: structuredClone(state.teams),
  };
}

/** Команда по id (или null). */
export function teamById(id) {
  return state.teams.find((team) => team.id === id) || null;
}

/** Выбранная инициатива (или null). */
export function selected() {
  return state.initiatives.find((item) => item.id === state.selectedId) || null;
}

/** Подпись квартала выбранной инициативы (из её start). */
export function selectedQuarter() {
  const item = selected();
  return item ? quarterLabel(item.start) : null;
}
