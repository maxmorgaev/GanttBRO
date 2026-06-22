/* ============================================================
   GanttBRO v2 — контекстное меню (правый клик) + удаление/возврат
   R11, R12, R13 (AE5: удалить vs вернуть в бэклог).
   На баре таймлайна: «Вернуть в бэклог» (снять даты) + «Удалить».
   На карточке бэклога: «Удалить». Удаление убирает инициативу из
   плана полностью и чистит висячие ссылки-зависимости; возврат —
   снимает start/end и переводит в «Требует сроков». Подтверждение
   на удаление — в main.js (window.confirm). Демо — меню не
   показывается (правка/удаление недоступны).
   Чистая логика (remove/unschedule) тестируется node:test (KTD8).
   ============================================================ */

// ---------- Чистая логика ----------

/**
 * Удалить инициативу из плана полностью и убрать её из списков
 * зависимостей других инициатив (без висячих ссылок). Чистая:
 * возвращает новый массив, исходный не мутируется.
 * @param {object[]} initiatives
 * @param {string} id
 * @returns {object[]}
 */
export function removeInitiative(initiatives, id) {
  return initiatives
    .filter((item) => item.id !== id)
    .map((item) =>
      (item.dependencies || []).includes(id)
        ? { ...item, dependencies: item.dependencies.filter((dep) => dep !== id) }
        : item
    );
}

/**
 * Вернуть инициативу в бэклог: снять даты, статус → «Требует сроков».
 * Инициатива остаётся в плане. Чистая: новый массив, новый объект
 * только у затронутой инициативы.
 * @param {object[]} initiatives
 * @param {string} id
 * @returns {object[]}
 */
export function unscheduleInitiative(initiatives, id) {
  return initiatives.map((item) =>
    item.id === id ? { ...item, start: null, end: null, status: "Требует сроков" } : item
  );
}

// ---------- Меню (UI) ----------

let openMenu = null; // {el, cleanup}

/**
 * Открыть контекстное меню в точке (x, y). Пункты:
 * {label, danger?, disabled?, onClick}. Закрывается по выбору, клику
 * вне, Escape, прокрутке, resize.
 * @param {number} x
 * @param {number} y
 * @param {{label:string, danger?:boolean, disabled?:boolean, onClick:Function}[]} items
 */
export function openContextMenu(x, y, items) {
  closeContextMenu();
  const menu = el("div", "context-menu");
  menu.setAttribute("role", "menu");

  for (const item of items) {
    const btn = el(
      "button",
      `context-menu__item${item.danger ? " is-danger" : ""}`,
      item.label
    );
    btn.type = "button";
    btn.setAttribute("role", "menuitem");
    if (item.disabled) {
      btn.disabled = true;
    } else {
      btn.addEventListener("click", () => {
        closeContextMenu();
        item.onClick?.();
      });
    }
    menu.appendChild(btn);
  }

  document.body.appendChild(menu);
  positionMenu(menu, x, y);

  // Закрытие по любому внешнему взаимодействию.
  const onDocPointer = (event) => {
    if (!menu.contains(event.target)) closeContextMenu();
  };
  const onKey = (event) => {
    if (event.key === "Escape") closeContextMenu();
  };
  // pointerdown в capture-фазе — закрыть до того, как клик дойдёт до цели.
  document.addEventListener("pointerdown", onDocPointer, true);
  document.addEventListener("keydown", onKey);
  window.addEventListener("scroll", closeContextMenu, true);
  window.addEventListener("resize", closeContextMenu);
  window.addEventListener("blur", closeContextMenu);

  openMenu = {
    el: menu,
    cleanup() {
      document.removeEventListener("pointerdown", onDocPointer, true);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", closeContextMenu, true);
      window.removeEventListener("resize", closeContextMenu);
      window.removeEventListener("blur", closeContextMenu);
    },
  };
}

/** Закрыть открытое меню (если есть). */
export function closeContextMenu() {
  if (!openMenu) return;
  openMenu.cleanup();
  openMenu.el.remove();
  openMenu = null;
}

// Сдвинуть меню так, чтобы оно не вылезало за вьюпорт.
function positionMenu(menu, x, y) {
  const { offsetWidth: w, offsetHeight: h } = menu;
  const maxX = window.innerWidth - w - 8;
  const maxY = window.innerHeight - h - 8;
  menu.style.left = `${Math.max(8, Math.min(x, maxX))}px`;
  menu.style.top = `${Math.max(8, Math.min(y, maxY))}px`;
}

/**
 * Навесить контекстное меню на контейнер через делегирование. На
 * `contextmenu` ищет ближайший элемент с data-id внутри контейнера и
 * показывает меню из `resolve(id)`. В демо — ничего не делает (нативное
 * меню браузера остаётся).
 * @param {HTMLElement} container
 * @param {{isDemo?:boolean, resolve:(id:string)=>(object[]|null)}} opts
 * @returns {() => void} функция отписки
 */
export function attachContextMenu(container, opts) {
  const handler = (event) => {
    if (opts.isDemo) return;
    const target = event.target.closest("[data-id]");
    if (!target || !container.contains(target)) return;
    const items = opts.resolve(target.dataset.id);
    if (!items || !items.length) return;
    event.preventDefault();
    openContextMenu(event.clientX, event.clientY, items);
  };
  container.addEventListener("contextmenu", handler);
  return () => container.removeEventListener("contextmenu", handler);
}

// ---------- DOM-помощник ----------
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text; // только textContent (KTD9)
  return node;
}
