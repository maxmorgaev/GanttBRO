/* ============================================================
   GanttBRO v2 — серверный тред комментариев + колокольчик (U15, R15)
   Паритет с legacy/app.js: загрузка/отправка через app/api.php
   (?action=comments GET/POST, comments_read POST), polling, демо-автор
   в localStorage. Демо-режим — единственный, где тред доступен на запись
   (форма инспектора); владелец читает новые комментарии через колокольчик
   в топбаре (бейдж непрочитанных + дропдаун + mark-read).
   Чистая логика (нормализация/выборка) живёт в model.js (тестируется
   node:test, KTD8). Пользовательские строки попадают в DOM только через
   textContent (KTD9) — здесь через el(tag, cls, text).
   ============================================================ */

import { commentsForInitiative } from "./model.js";

export const COMMENTS_POLL_MS = 30000;
const DEMO_AUTHOR_KEY = "mos-gantt-demo-author";

// ---------- Демо-автор (localStorage) ----------

/** Демо-имя автора из localStorage (или пустая строка). */
export function readDemoAuthor() {
  try {
    return window.localStorage.getItem(DEMO_AUTHOR_KEY) || "";
  } catch (error) {
    return ""; // приватный режим / запрет хранилища
  }
}

/** Запомнить демо-имя автора для следующих комментариев. */
export function saveDemoAuthor(author) {
  try {
    window.localStorage.setItem(DEMO_AUTHOR_KEY, author);
  } catch (error) {
    /* приватный режим — молча игнорируем */
  }
}

/**
 * Метка комментария «дд.мм чч:мм» (локальное время, ru-RU).
 * @param {string} value - ISO-строка createdAt
 * @returns {string}
 */
export function formatCommentDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ---------- Секция инспектора ----------

/**
 * Секция «Комментарии» для тела инспектора: список (новые сверху) +
 * форма отправки (только демо). Возвращает DOM-узел.
 * @param {{selected:object, comments:object[], isDemo:boolean,
 *          demoAuthor:string}} ctx
 * @param {{onSubmit?:(author:string, text:string)=>Promise<void>}} [cb]
 * @returns {HTMLElement}
 */
export function renderCommentsSection(ctx, cb = {}) {
  const block = el("div", "comments");
  block.appendChild(el("div", "inspector__section-label", "Комментарии"));

  const list = el("div", "comment-list");
  renderCommentCards(list, ctx);
  block.appendChild(list);

  if (ctx.isDemo) block.appendChild(commentForm(ctx, cb));
  return block;
}

/**
 * Точечно перерисовать только список комментариев внутри host (для
 * polling), не трогая форму и фокус. Без открытой инициативы — no-op.
 * @param {HTMLElement|null} host - элемент .inspector
 * @param {{selected:object|null, comments:object[]}} ctx
 */
export function refreshCommentList(host, ctx) {
  const list = host?.querySelector(".comment-list");
  if (!list || !ctx.selected) return;
  renderCommentCards(list, ctx);
}

function renderCommentCards(list, ctx) {
  list.replaceChildren();
  const items = commentsForInitiative(ctx.comments, ctx.selected.id);
  if (!items.length) {
    list.appendChild(el("div", "comment-empty", "Комментариев пока нет."));
    return;
  }
  for (const comment of items) {
    const card = el("article", "comment-card");
    const meta = el("div", "comment-meta");
    meta.appendChild(el("strong", null, comment.author));
    meta.appendChild(el("span", null, formatCommentDate(comment.createdAt)));
    card.appendChild(meta);
    card.appendChild(el("p", null, comment.text));
    list.appendChild(card);
  }
}

function commentForm(ctx, cb) {
  const form = el("form", "comment-form");

  const authorField = field("Ваше имя");
  const author = el("input", "input");
  author.type = "text";
  author.maxLength = 80;
  author.autocomplete = "name";
  author.value = ctx.demoAuthor || "";
  authorField.appendChild(author);

  const textField = field("Комментарий");
  const text = el("textarea", "textarea");
  text.rows = 4;
  text.maxLength = 2000;
  textField.appendChild(text);

  const error = el("p", "form-error hidden");
  const submit = el("button", "btn btn--primary comment-form__submit", "Отправить комментарий");
  submit.type = "submit";

  form.append(authorField, textField, error, submit);

  const showError = (message) => {
    error.textContent = message || "";
    error.classList.toggle("hidden", !message);
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const authorValue = author.value.trim();
    const textValue = text.value.trim();
    showError("");
    if (!authorValue) {
      showError("Укажите имя.");
      return;
    }
    if (!textValue) {
      showError("Введите комментарий.");
      return;
    }
    submit.disabled = true;
    try {
      await cb.onSubmit?.(authorValue, textValue);
      // Успех: инспектор перерисуется из main.js (поле текста очистится,
      // имя подставится из localStorage). Текущий узел формы будет заменён.
    } catch (err) {
      showError(err?.message || "Не удалось отправить комментарий.");
      submit.disabled = false;
    }
  });

  return form;
}

// ---------- Колокольчик уведомлений (read-путь владельца) ----------

/**
 * Дропдаун уведомлений: бейдж непрочитанных, сводка и список всех
 * комментариев (новые сверху). Демо не вызывает (колокольчик скрыт).
 * @param {{badge:HTMLElement, summary:HTMLElement, list:HTMLElement}} els
 * @param {{comments:object[], unreadCount:number,
 *          titleOf:(id:string)=>string}} ctx
 * @param {{onJump?:(initiativeId:string)=>void}} [cb]
 */
export function renderNotifications(els, ctx, cb = {}) {
  const unread = Number(ctx.unreadCount) || 0;
  els.badge.textContent = unread > 99 ? "99+" : String(unread);
  els.badge.classList.toggle("hidden", unread <= 0);
  els.summary.textContent = unread > 0 ? `${unread} новых` : `${ctx.comments.length} всего`;

  els.list.replaceChildren();
  if (!ctx.comments.length) {
    els.list.appendChild(el("div", "notif-empty", "Комментариев пока нет."));
    return;
  }

  const sorted = [...ctx.comments].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
  for (const comment of sorted) {
    const item = el("button", "notif-item");
    item.type = "button";
    item.appendChild(el("strong", null, ctx.titleOf(comment.initiativeId)));
    item.appendChild(
      el("span", null, `${comment.author} · ${formatCommentDate(comment.createdAt)}`)
    );
    item.appendChild(el("p", null, comment.text));
    item.addEventListener("click", () => cb.onJump?.(comment.initiativeId));
    els.list.appendChild(item);
  }
}

// ---------- DOM-помощники ----------

function field(labelText) {
  const wrap = el("label", "field");
  wrap.appendChild(el("span", "field__label", labelText));
  return wrap;
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text; // только textContent (KTD9)
  return node;
}
