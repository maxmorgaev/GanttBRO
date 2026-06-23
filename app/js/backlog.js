/* ============================================================
   GanttBRO v2 — бэклог с приоритетами (R8, R9, R13)
   Инициативы без дат группируются в 4 секции: P1, P2, P3 и
   «Без приоритета» (priority=null). Drag внутри/между секциями
   задаёт приоритет и порядок; drag на таймлайн назначает даты и
   убирает из бэклога. Новые/импортированные → «Без приоритета».
   Чистая часть (группировка/порядок/даты) тестируется node:test.
   ============================================================ */

import { RANGE_START, RANGE_END, xToDate } from "./timeline.js";

const MS_DAY = 86400000;

// Дефолтная длительность при планировании из бэклога (дней).
// Без id-эвристики v1 (см. Open Questions плана) — фиксированные 2 недели.
export const DEFAULT_DURATION = 14;

export const BACKLOG_SECTIONS = [
  { key: "P1", cls: "prio--p1", label: "P1", desc: "нельзя отложить" },
  { key: "P2", cls: "prio--p2", label: "P2", desc: "нужно скоро, нет ресурса" },
  { key: "P3", cls: "prio--p3", label: "P3", desc: "стратегически, не влезает" },
  { key: null, cls: "prio--none", label: "Без приоритета", desc: "" },
];

const STATUS_DOT = {
  "В работе": "dot--active",
  "Планируется": "dot--planned",
  "Требует сроков": "dot--needs",
  "Завершено": "dot--done",
};

// ---------- Чистая логика ----------

/** Инициатива в бэклоге (нет полной пары дат). */
export function isBacklog(item) {
  return !item.start || !item.end;
}

/**
 * Группировка инициатив бэклога по приоритету в 4 секции (по порядку).
 * priority=null → секция «Без приоритета».
 * @returns {{key, cls, label, desc, items:object[]}[]}
 */
export function groupByPriority(initiatives) {
  const backlog = initiatives.filter(isBacklog);
  return BACKLOG_SECTIONS.map((section) => ({
    ...section,
    items: backlog.filter((item) => (item.priority ?? null) === section.key),
  }));
}

/**
 * Сменить приоритет инициативы и переставить её перед `beforeId`
 * (или в конец секции, если beforeId=null). Чистая: возвращает новый
 * массив, исходный не мутируется, у перемещённой — новый объект.
 */
export function setPriorityAndOrder(initiatives, id, priority, beforeId = null) {
  const arr = initiatives.slice();
  const index = arr.findIndex((item) => item.id === id);
  if (index < 0) return arr;
  const [item] = arr.splice(index, 1);
  const moved = { ...item, priority: priority ?? null };
  let insertIndex = arr.length;
  if (beforeId) {
    const at = arr.findIndex((it) => it.id === beforeId);
    if (at >= 0) insertIndex = at;
  }
  arr.splice(insertIndex, 0, moved);
  return arr;
}

/**
 * Даты при планировании из бэклога: start = дата дропа (кламп к
 * горизонту), end = start + duration-1 (кламп к концу). Статус → план.
 */
export function scheduleFromBacklog(dropDateIso, duration = DEFAULT_DURATION, rangeStart = RANGE_START, rangeEnd = RANGE_END) {
  const start = clampISO(dropDateIso, rangeStart, rangeEnd);
  const end = clampISO(addDaysISO(start, duration - 1), rangeStart, rangeEnd);
  return { start, end, status: "Планируется" };
}

// ---------- Рендер + DnD ----------

let draggedId = null; // id перетаскиваемой карточки бэклога

/**
 * Отрисовать секции бэклога в контейнер прокрутки сайдбара.
 * @param {HTMLElement} scrollEl
 * @param {{initiatives:object[], selectedId:string|null, isDemo:boolean,
 *          countEl?:HTMLElement}} ctx
 * @param {{onSelect?:Function, onReorder?:Function}} [callbacks]
 */
export function renderBacklog(scrollEl, ctx, callbacks = {}) {
  const groups = groupByPriority(ctx.initiatives);
  const total = groups.reduce((sum, g) => sum + g.items.length, 0);
  if (ctx.countEl) ctx.countEl.textContent = String(total);

  scrollEl.replaceChildren();

  for (const group of groups) {
    const section = el("section", `prio ${group.cls}`);
    const head = el("div", "prio__head");
    head.appendChild(el("span", "prio__bar"));
    head.appendChild(el("span", "prio__label", group.label));
    head.appendChild(el("span", "prio__desc", group.desc));
    head.appendChild(el("span", "count", String(group.items.length)));
    section.appendChild(head);

    const list = el("div", "prio__list");
    list.dataset.priority = group.key ?? "";

    for (const item of group.items) {
      list.appendChild(backlogCard(item, ctx, callbacks));
    }
    // Пустая секция: заглушка-подсказка (и заодно видимая drop-цель).
    if (!group.items.length) {
      list.appendChild(el("div", "prio__empty", "Перетащите сюда"));
    }

    section.appendChild(list);
    // Drop вешаем на всю секцию (а не только список) — тогда перенос в
    // другой приоритет работает даже над пустой/заголовочной зоной.
    if (!ctx.isDemo) wireSectionDrop(section, list, group.key, callbacks);
    scrollEl.appendChild(section);
  }
}

function backlogCard(item, ctx, callbacks) {
  const card = el("div", "backlog-item");
  if (item.id === ctx.selectedId) card.classList.add("is-selected");
  card.dataset.id = item.id;
  card.tabIndex = 0;
  card.setAttribute("aria-label", item.title);
  card.title = item.title;

  card.appendChild(el("span", "backlog-item__grip"));
  card.appendChild(el("span", `dot ${STATUS_DOT[item.status] || "dot--needs"}`));
  card.appendChild(el("span", "backlog-item__title", item.title));
  card.appendChild(el("span", "backlog-item__meta"));

  card.addEventListener("click", () => callbacks.onSelect?.(item.id));
  card.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    callbacks.onSelect?.(item.id);
  });

  if (!ctx.isDemo) {
    card.draggable = true;
    card.addEventListener("dragstart", (event) => {
      draggedId = item.id;
      card.classList.add("is-dragging");
      event.dataTransfer.setData("text/plain", item.id);
      event.dataTransfer.effectAllowed = "move";
    });
    card.addEventListener("dragend", () => {
      draggedId = null;
      card.classList.remove("is-dragging");
    });
  }
  return card;
}

// Секция как drop-цель: смена приоритета + позиция (перед карточкой под
// курсором). Слушатели на всей секции (head + list), подсветка — на списке.
function wireSectionDrop(section, list, priority, callbacks) {
  section.addEventListener("dragover", (event) => {
    if (!draggedId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    list.classList.add("is-drop");
  });
  section.addEventListener("dragleave", (event) => {
    if (section.contains(event.relatedTarget)) return;
    list.classList.remove("is-drop");
  });
  section.addEventListener("drop", (event) => {
    if (!draggedId) return;
    event.preventDefault();
    list.classList.remove("is-drop");
    const beforeId = beforeIdFromY(list, event.clientY);
    const id = draggedId;
    draggedId = null;
    callbacks.onReorder?.(id, priority, beforeId);
  });
}

// id карточки, перед которой вставить (по вертикали курсора), либо null (в конец).
function beforeIdFromY(list, clientY) {
  const cards = [...list.querySelectorAll(".backlog-item:not(.is-dragging)")];
  for (const card of cards) {
    const rect = card.getBoundingClientRect();
    if (clientY < rect.top + rect.height / 2) return card.dataset.id;
  }
  return null;
}

/**
 * Включить таймлайн как drop-цель для карточек бэклога: drag показывает
 * вертикальную линию-ориентир, drop назначает даты (scheduleFromBacklog).
 * @param {HTMLElement} timelineEl
 * @param {{getView:Function, onSchedule:Function}} opts
 */
export function enableTimelineDrop(timelineEl, opts) {
  let guide = null;

  const ensureGuide = () => {
    if (!guide) {
      guide = el("div", "tl-drop-x");
      timelineEl.querySelector(".tl-bars").appendChild(guide);
    }
    return guide;
  };
  const clearGuide = () => {
    guide?.remove();
    guide = null;
  };

  timelineEl.addEventListener("dragover", (event) => {
    if (!draggedId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const { labelWidth } = opts.getView();
    const x = event.clientX - timelineEl.getBoundingClientRect().left;
    ensureGuide().style.left = `${Math.max(labelWidth, x)}px`;
  });
  timelineEl.addEventListener("dragleave", (event) => {
    if (timelineEl.contains(event.relatedTarget)) return;
    clearGuide();
  });
  timelineEl.addEventListener("drop", (event) => {
    if (!draggedId) return;
    event.preventDefault();
    const { dayWidth, labelWidth } = opts.getView();
    const x = event.clientX - timelineEl.getBoundingClientRect().left;
    const iso = xToDate(x, dayWidth, labelWidth);
    const id = draggedId;
    draggedId = null;
    clearGuide();
    opts.onSchedule?.(id, scheduleFromBacklog(iso));
  });
}

// ---------- Вспомогательное ----------
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text; // только textContent (KTD9)
  return node;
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
function clampISO(iso, lo, hi) {
  if (iso < lo) return lo;
  if (iso > hi) return hi;
  return iso;
}
