/* ============================================================
   GanttBRO v2 — инспектор (правая панель) + диалог добавления
   R7, R14, R15, R16. Состав инспектора: название, команда (опц.),
   статус, даты, описание, зависимости (как есть), история, действия
   (вернуть в бэклог / показать). Квартал — read-only подпись из
   start (model.quarterLabel), НЕ редактируемое поле. Поля
   «Направление» и «Квартал»-инпут убраны (миграция drop direction).
   Диалог добавления: название, команда (опц.), даты, описание.
   Чистая логика (подпись квартала, опции команд, история, валидация
   и сборка новой инициативы) тестируется node:test (KTD8).
   Пользовательские строки попадают в DOM только через textContent
   (KTD9) — здесь через el(tag, cls, text) и .value/.textContent.
   ============================================================ */

import { STATUSES, quarterLabel } from "./model.js";
import { conflictPartners } from "./conflicts.js";
import { renderCommentsSection } from "./comments.js";

// ---------- Чистая логика ----------

/**
 * Read-only подпись квартала из даты начала (R7). Без даты — «Бэклог».
 * @param {string|null} start
 * @returns {string} «Q3 2026» | «Бэклог»
 */
export function quarterCaption(start) {
  return quarterLabel(start) || "Бэклог";
}

/**
 * Опции селекта команды: ведущая «без команды» + команды по order.
 * @param {object[]} teams
 * @param {string|null} selectedTeamId
 * @returns {{value:string, label:string, selected:boolean}[]}
 */
export function teamOptions(teams, selectedTeamId = null) {
  const sorted = [...(teams || [])].sort((a, b) => a.order - b.order);
  return [
    { value: "", label: "— Без команды —", selected: !selectedTeamId },
    ...sorted.map((team) => ({
      value: team.id,
      label: team.name,
      selected: team.id === selectedTeamId,
    })),
  ];
}

/** Значение селекта команды → team-поле (пустая строка снимает команду). */
export function teamValue(raw) {
  return raw ? raw : null;
}

/**
 * Метка времени для записи истории: «дд.мм чч:мм» (локальное время).
 * @param {Date} [date]
 * @returns {string}
 */
export function historyStamp(date = new Date()) {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${dd}.${mm} ${hh}:${min}`;
}

/**
 * Дописать запись истории: «note · stamp» в начало, без дубля подряд,
 * с ограничением длины. Чистая — возвращает новый массив.
 * @param {string[]} history
 * @param {string} note
 * @param {string} stamp
 * @param {number} [max=6]
 * @returns {string[]}
 */
export function pushHistory(history, note, stamp, max = 6) {
  const list = Array.isArray(history) ? history.slice() : [];
  if (!note) return list;
  const entry = `${note} · ${stamp}`;
  if (list[0] === entry) return list;
  list.unshift(entry);
  return list.slice(0, max);
}

/**
 * Валидация формы добавления (без направления). ISO-строки дат
 * сравниваются лексикографически.
 * @param {{title?:string, start?:string, end?:string}} fields
 * @returns {{ok:boolean, error:string|null}}
 */
export function validateNewInitiative({ title, start, end } = {}) {
  if (!title || !title.trim()) {
    return { ok: false, error: "Введите название инициативы." };
  }
  if ((start && !end) || (!start && end)) {
    return { ok: false, error: "Укажите обе даты или оставьте обе пустыми." };
  }
  if (start && end && start > end) {
    return { ok: false, error: "Дата окончания должна быть позже даты начала." };
  }
  return { ok: true, error: null };
}

/**
 * Собрать новую инициативу в v2-форме (дефолты новых полей; без
 * `direction`). Запланированной считается пара дат → статус
 * «Планируется», иначе «Требует сроков».
 * @param {{title:string, team?:string|null, start?:string|null,
 *          end?:string|null, comment?:string}} fields
 * @param {{id:string, stamp:string}} meta
 * @returns {object} инициатива (форма model.js)
 */
export function buildInitiative(
  { title, team = null, start = null, end = null, comment = "" },
  { id, stamp }
) {
  const scheduled = Boolean(start && end);
  const note = scheduled ? "Инициатива добавлена в план" : "Инициатива добавлена без сроков";
  return {
    id,
    title: title.trim(),
    status: scheduled ? "Планируется" : "Требует сроков",
    start: scheduled ? start : null,
    end: scheduled ? end : null,
    comment: (comment || "").trim(),
    dependencies: [],
    history: [`${note} · ${stamp}`],
    team: teamValue(team),
    priority: null,
    conflictGroup: null,
  };
}

// ---------- Рендер ----------

/**
 * Отрисовать инспектор в его контейнер. Без выбора — пустое состояние.
 * Демо — поля заблокированы, действия/добавление зависимостей скрыты.
 * @param {HTMLElement} host - элемент .inspector
 * @param {{selected:object|null, teams:object[], initiatives:object[],
 *          isDemo:boolean, comments?:object[], demoAuthor?:string}} ctx
 * @param {{onEdit?:Function, onUnschedule?:Function, onFocus?:Function,
 *          onAddDependency?:Function, onRemoveDependency?:Function,
 *          onSubmitComment?:(author:string, text:string)=>Promise<void>}} [cb]
 */
export function renderInspector(host, ctx, cb = {}) {
  host.replaceChildren();
  const { selected, isDemo } = ctx;

  if (!selected) {
    host.appendChild(emptyState(isDemo));
    return;
  }

  host.appendChild(headBlock(selected, cb));
  host.appendChild(bodyBlock(selected, ctx, cb));
}

function emptyState(isDemo) {
  const wrap = el("div", "inspector__empty");
  wrap.appendChild(el("h2", null, "Выберите инициативу"));
  wrap.appendChild(
    el(
      "p",
      null,
      isDemo
        ? "Кликните по полосе на графике или по элементу бэклога, чтобы посмотреть детали."
        : "Кликните по полосе на графике или по элементу бэклога, чтобы увидеть детали и изменить параметры."
    )
  );
  return wrap;
}

function headBlock(item, cb = {}) {
  const head = el("div", "inspector__head");
  const copy = el("div");
  copy.appendChild(el("p", "eyebrow", "Инициатива"));
  copy.appendChild(el("h2", "inspector__title", item.title));
  head.appendChild(copy);

  // Крестик скрытия инспектора (R7 — возврат поведения legacy)
  const close = el("button", "icon-btn inspector__close", "×");
  close.type = "button";
  close.title = "Скрыть инспектор";
  close.setAttribute("aria-label", "Скрыть инспектор");
  close.addEventListener("click", () => cb.onClose?.());
  head.appendChild(close);
  return head;
}

function bodyBlock(item, ctx, cb) {
  const body = el("div", "inspector__body");
  const { isDemo } = ctx;

  // Название
  const title = field("Название");
  const titleInput = input("text", item.title, isDemo);
  titleInput.maxLength = 120;
  titleInput.addEventListener("change", () => {
    const value = titleInput.value.trim();
    if (value && value !== item.title) cb.onEdit?.({ title: value }, "Изменено название");
  });
  title.appendChild(titleInput);
  body.appendChild(title);

  // Команда (необязательная)
  const team = field("Команда");
  const teamSelect = selectControl(teamOptions(ctx.teams, item.team), isDemo);
  teamSelect.addEventListener("change", () => {
    const next = teamValue(teamSelect.value);
    cb.onEdit?.({ team: next }, next ? "Назначена команда" : "Снята команда");
  });
  team.appendChild(teamSelect);
  body.appendChild(team);

  // Статус
  const status = field("Статус");
  const statusSelect = selectControl(
    STATUSES.map((value) => ({ value, label: value, selected: value === item.status })),
    isDemo
  );
  statusSelect.addEventListener("change", () => {
    cb.onEdit?.({ status: statusSelect.value }, "Изменён статус");
  });
  status.appendChild(statusSelect);
  body.appendChild(status);

  // Даты (две колонки). Классы js-insp-* — для живого обновления при
  // перетаскивании бара (см. main.js → updateInspectorDates).
  const dates = el("div", "inspector__row");
  const startField = field("Начало");
  const startInput = input("date", item.start || "", isDemo);
  startInput.classList.add("js-insp-start");
  const endField = field("Окончание");
  const endInput = input("date", item.end || "", isDemo);
  endInput.classList.add("js-insp-end");
  const onDateChange = () => {
    const start = startInput.value || null;
    const end = endInput.value || null;
    cb.onEdit?.({ start, end }, "Изменены даты");
  };
  startInput.addEventListener("change", onDateChange);
  endInput.addEventListener("change", onDateChange);
  startField.appendChild(startInput);
  endField.appendChild(endInput);
  dates.append(startField, endField);
  body.appendChild(dates);

  // Квартал — read-only подпись из start (НЕ инпут)
  const quarter = el("div");
  quarter.appendChild(el("div", "inspector__section-label", "Квартал"));
  const quarterValue = el("span", "inspector__quarter");
  quarterValue.appendChild(el("span", "js-insp-quarter", quarterCaption(item.start)));
  quarter.appendChild(quarterValue);
  body.appendChild(quarter);

  // Описание
  const desc = field("Описание");
  const descArea = el("textarea", "textarea");
  descArea.rows = 6;
  descArea.value = item.comment || "";
  descArea.disabled = isDemo;
  descArea.addEventListener("change", () => {
    if (descArea.value !== (item.comment || "")) {
      cb.onEdit?.({ comment: descArea.value }, "Изменено описание");
    }
  });
  desc.appendChild(descArea);
  body.appendChild(desc);

  // Зависимости (как есть)
  body.appendChild(dependenciesBlock(item, ctx, cb));

  // Конфликты (U13)
  body.appendChild(conflictsBlock(item, ctx, cb));

  // История
  body.appendChild(historyBlock(item));

  // Комментарии — серверный тред (U15, R15). Форма доступна только в демо.
  body.appendChild(
    renderCommentsSection(
      {
        selected: item,
        comments: ctx.comments || [],
        isDemo,
        demoAuthor: ctx.demoAuthor || "",
      },
      { onSubmit: cb.onSubmitComment }
    )
  );

  // Действия (скрыты в демо)
  if (!isDemo) body.appendChild(actionsBlock(item, cb));

  return body;
}

function dependenciesBlock(item, ctx, cb) {
  const block = el("div");
  const headRow = el("div", "inspector__section-head");
  headRow.appendChild(el("span", "inspector__section-label", "Зависимости"));
  if (!ctx.isDemo) {
    const addBtn = el("button", "link-btn", "Добавить");
    addBtn.type = "button";
    addBtn.addEventListener("click", () => cb.onAddDependency?.());
    headRow.appendChild(addBtn);
  }
  block.appendChild(headRow);

  const list = el("div", "dep-list");
  const deps = item.dependencies || [];
  if (!deps.length) {
    list.appendChild(el("div", "dep-empty", "Зависимости не указаны."));
  } else {
    for (const depId of deps) {
      const dep = ctx.initiatives.find((it) => it.id === depId);
      const card = el("div", "dep-card");
      card.appendChild(el("span", "dep-card__arrow", "→"));
      const text = el("span", "dep-card__text");
      text.appendChild(el("strong", null, dep ? dep.title : depId));
      text.appendChild(el("small", null, dep ? dep.status : "Не найдена"));
      card.appendChild(text);
      if (!ctx.isDemo) {
        const remove = el("button", "dep-card__remove", "×");
        remove.type = "button";
        remove.setAttribute("aria-label", "Удалить зависимость");
        remove.addEventListener("click", () => cb.onRemoveDependency?.(depId));
        card.appendChild(remove);
      }
      list.appendChild(card);
    }
  }
  block.appendChild(list);
  return block;
}

function conflictsBlock(item, ctx, cb) {
  const block = el("div");
  const headRow = el("div", "inspector__section-head");
  headRow.appendChild(el("span", "inspector__section-label", "Конфликты"));
  if (!ctx.isDemo) {
    const addBtn = el("button", "link-btn", "Добавить");
    addBtn.type = "button";
    addBtn.addEventListener("click", () => cb.onAddConflict?.());
    headRow.appendChild(addBtn);
  }
  block.appendChild(headRow);

  const partners = conflictPartners(ctx.initiatives, item.id);
  const list = el("div", "dep-list");
  if (!partners.length) {
    list.appendChild(el("div", "dep-empty", "Не в конфликт-группе."));
  } else {
    for (const partner of partners) {
      const card = el("div", "dep-card dep-card--conflict");
      card.appendChild(el("span", "dep-card__arrow", "⚔"));
      const text = el("span", "dep-card__text");
      text.appendChild(el("strong", null, partner.title));
      text.appendChild(el("small", null, partner.status));
      card.appendChild(text);
      if (!ctx.isDemo) {
        const remove = el("button", "dep-card__remove", "×");
        remove.type = "button";
        remove.setAttribute("aria-label", "Убрать из конфликт-группы");
        remove.addEventListener("click", () => cb.onRemoveConflict?.(partner.id));
        card.appendChild(remove);
      }
      list.appendChild(card);
    }
    if (!ctx.isDemo) {
      const leave = el("button", "link-btn dep-leave", "Выйти из группы");
      leave.type = "button";
      leave.addEventListener("click", () => cb.onLeaveConflict?.());
      list.appendChild(leave);
    }
  }
  block.appendChild(list);
  return block;
}

// История изменений свёрнута по умолчанию (<details>): нужна редко, в
// казусных моментах. Раскрывается стрелкой в заголовке секции (R7).
function historyBlock(item) {
  const block = el("details", "inspector__history");
  const summary = document.createElement("summary");
  const label = el("span", "inspector__section-label", "История");
  const records = (item.history || []).slice(0, 6);
  if (records.length) label.textContent = `История · ${records.length}`;
  summary.appendChild(label);
  summary.appendChild(el("span", "inspector__history-chevron"));
  block.appendChild(summary);

  const list = el("div", "history-list");
  if (!records.length) {
    list.appendChild(el("div", "dep-empty", "Изменений пока нет."));
  } else {
    for (const record of records) {
      const card = el("div", "history-card");
      const sep = record.lastIndexOf(" · ");
      const text = sep >= 0 ? record.slice(0, sep) : record;
      const when = sep >= 0 ? record.slice(sep + 3) : "";
      card.appendChild(el("div", "history-card__text", text));
      if (when) card.appendChild(el("div", "history-card__when", when));
      list.appendChild(card);
    }
  }
  block.appendChild(list);
  return block;
}

function actionsBlock(item, cb) {
  const actions = el("div", "inspector__actions");
  const unschedule = el("button", "btn btn--ghost", "Вернуть в бэклог");
  unschedule.type = "button";
  unschedule.disabled = !item.start;
  unschedule.addEventListener("click", () => cb.onUnschedule?.());
  const focus = el("button", "btn btn--primary", "Показать");
  focus.type = "button";
  focus.disabled = !item.start;
  focus.addEventListener("click", () => cb.onFocus?.());
  actions.append(unschedule, focus);
  return actions;
}

// ---------- Диалог добавления ----------

/**
 * Подключить статический диалог добавления. Кнопка открытия наполняет
 * селект команды актуальным списком и сбрасывает форму; submit валидирует
 * и собирает инициативу, передавая её в onCreate. Демо — открытие
 * заблокировано (кнопка скрыта снаружи).
 * @param {{dialog, form, openBtn, title, team, start, end, comment, error,
 *          cancelBtn, closeBtn}} els
 * @param {{isDemo:boolean, getTeams:()=>object[], onCreate:(item)=>void}} opts
 */
export function wireAddDialog(els, opts) {
  const showError = (message) => {
    els.error.textContent = message;
    els.error.classList.toggle("hidden", !message);
  };

  const open = () => {
    if (opts.isDemo) return;
    fillTeamSelect(els.team, opts.getTeams());
    els.form.reset();
    els.team.value = "";
    showError("");
    els.dialog.showModal();
    window.setTimeout(() => els.title.focus(), 0);
  };

  const close = () => els.dialog.close();

  els.openBtn?.addEventListener("click", open);
  els.cancelBtn?.addEventListener("click", close);
  els.closeBtn?.addEventListener("click", close);

  els.form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (opts.isDemo) return;
    const fields = {
      title: els.title.value,
      team: teamValue(els.team.value),
      start: els.start.value || null,
      end: els.end.value || null,
      comment: els.comment.value,
    };
    const check = validateNewInitiative(fields);
    if (!check.ok) {
      showError(check.error);
      return;
    }
    const item = buildInitiative(fields, {
      id: `initiative-${Date.now()}`,
      stamp: historyStamp(),
    });
    close();
    opts.onCreate?.(item);
  });

  return { open, close };
}

function fillTeamSelect(select, teams) {
  select.replaceChildren();
  for (const opt of teamOptions(teams, null)) {
    const node = document.createElement("option");
    node.value = opt.value;
    node.textContent = opt.label;
    select.appendChild(node);
  }
}

// ---------- DOM-помощники ----------

function field(labelText) {
  const wrap = el("label", "field");
  wrap.appendChild(el("span", "field__label", labelText));
  return wrap;
}

function input(type, value, disabled) {
  const node = el("input", "input");
  node.type = type;
  if (value != null) node.value = value;
  node.disabled = Boolean(disabled);
  return node;
}

function selectControl(options, disabled) {
  const select = el("select", "select");
  select.disabled = Boolean(disabled);
  for (const opt of options) {
    const node = document.createElement("option");
    node.value = opt.value;
    node.textContent = opt.label;
    if (opt.selected) node.selected = true;
    select.appendChild(node);
  }
  return select;
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text; // только textContent (KTD9)
  return node;
}
