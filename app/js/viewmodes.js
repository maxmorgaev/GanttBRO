/* ============================================================
   GanttBRO v2 — режимы просмотра «Загрузка ↔ Команды» (R18, R21)
   Флаг mode хранится в localStorage. «Загрузка» (load) — плоский слой,
   команды скрыты (по умолчанию). «Команды» (teams) — дорожки (lanes.js).
   Демо принудительно в «Загрузке» и не пишет localStorage (чтобы виды
   владельца и стейкхолдеров не пересекались на общем браузере — см.
   Open Questions плана). Переключатель скрыт в демо (CSS .demo-mode).
   Чистого расчёта здесь нет — DOM-переключатель; логика тривиальна.
   ============================================================ */

const MODE_KEY = "ganttbro:mode";

export const MODES = [
  { id: "load", label: "Загрузка" },
  { id: "teams", label: "Команды" },
];

/** Прочитать сохранённый режим. Демо — всегда «load». */
export function readMode(isDemo = false) {
  if (isDemo) return "load";
  try {
    return localStorage.getItem(MODE_KEY) === "teams" ? "teams" : "load";
  } catch {
    return "load";
  }
}

/** Сохранить режим. Демо — не пишет. */
export function writeMode(mode, isDemo = false) {
  if (isDemo) return;
  try {
    localStorage.setItem(MODE_KEY, mode === "teams" ? "teams" : "load");
  } catch {
    /* localStorage недоступен — игнорируем */
  }
}

/**
 * Отрисовать сегмент-переключатель режимов в контейнер.
 * @param {HTMLElement} host
 * @param {{mode:string}} ctx
 * @param {(mode:string)=>void} onChange
 */
export function renderModeSwitch(host, ctx, onChange) {
  host.replaceChildren();
  host.classList.add("mode-switch");
  host.setAttribute("role", "tablist");

  for (const mode of MODES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mode-switch__btn" + (mode.id === ctx.mode ? " is-active" : "");
    btn.textContent = mode.label;
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(mode.id === ctx.mode));
    btn.addEventListener("click", () => {
      if (mode.id !== ctx.mode) onChange(mode.id);
    });
    host.appendChild(btn);
  }
}
