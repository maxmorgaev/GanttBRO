/* ============================================================
   GanttBRO v2 — обёртка над app/api.php
   Единая точка доступа к бэкенду. Повторяет поведение
   legacy/app.js `apiRequest`: JSON-запрос/ответ, ошибки с
   полем `.status`, защита от не-JSON ответа сервера.
   Бэкенд неизменен (в U3 добавится персист `teams`).
   ============================================================ */

export const API_URL = "./api.php";

/**
 * Выполнить запрос к api.php.
 * @param {string} action - значение ?action= (session, login, plan, …)
 * @param {RequestInit} [options] - fetch-опции; при наличии body
 *   автоматически проставляется Content-Type: application/json.
 * @returns {Promise<object>} распарсенный JSON-ответ
 * @throws {Error} с полем `.status` (HTTP-код) при ошибке сервера
 */
export async function apiRequest(action, options = {}) {
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.headers || {}),
  };
  const response = await fetch(`${API_URL}?action=${encodeURIComponent(action)}`, {
    ...options,
    headers,
  });
  const responseText = await response.text();
  let payload = {};
  try {
    payload = responseText ? JSON.parse(responseText) : {};
  } catch (error) {
    payload = {};
  }
  if (!response.ok) {
    const error = new Error(payload.error || `Сервер вернул ошибку ${response.status}.`);
    error.status = response.status;
    throw error;
  }
  if (responseText && !Object.keys(payload).length) {
    const error = new Error("Сервер вернул некорректный ответ вместо JSON.");
    error.status = response.status;
    throw error;
  }
  return payload;
}
