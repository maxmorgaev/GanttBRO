const LEGACY_STORAGE_KEY = "mos-gantt-q3-q4-2026";
const SAVE_DELAY = 350;
const API_URL = "./api.php";
const MS_DAY = 24 * 60 * 60 * 1000;
const timelineStart = parseDate("2026-06-01");
const timelineEnd = parseDate("2026-12-31");
const totalDays = daysBetween(timelineStart, timelineEnd) + 1;
const timelineHeaderHeight = 72;
const minDuration = 7;
const ZOOM_LEVELS = [4, 5.5, 7, 8.5, 10, 12, 14];
const DEFAULT_ZOOM_INDEX = 2;
const COMMENTS_POLL_MS = 30000;
const DEMO_AUTHOR_KEY = "mos-gantt-demo-author";
const isDemoRoute = new URLSearchParams(window.location.search).get("demo") === "1";

const directions = {
  "Медиа": { color: "#1769e0", soft: "#eaf2ff" },
  "Моя Москва": { color: "#159ca3", soft: "#e8f7f8" },
  "Спецпроекты": { color: "#f05a47", soft: "#fff0ee" },
  "Мосбилет / сезонные": { color: "#f59b0b", soft: "#fff6e7" },
  "Доп. активность": { color: "#48a934", soft: "#ecf8e9" },
  "МАКС и рекомендации": { color: "#7a8a9a", soft: "#f0f3f6" },
};

const defaultInitiatives = [
  {
    id: "duma-elections",
    title: "Выборы в Государственную думу",
    direction: "Медиа",
    status: "В работе",
    start: "2026-07-01",
    end: "2026-08-28",
    comment:
      "Виджеты поиска избирательного участка на основе карт 2ГИС с навигацией, авторизацией и автоматическим предложением нужного участка голосования.",
    dependencies: [],
    history: ["Создана инициатива", "Назначено направление Медиа"],
  },
  {
    id: "moscow-online",
    title: "Москва на связи",
    direction: "Моя Москва",
    status: "В работе",
    start: "2026-07-10",
    end: "2026-09-04",
    comment:
      "Инфо-сервис для поиска важных городских сервисов в моменты ограничения связи в городе. Проработка началась в Q2, прод ожидается в Q3.",
    dependencies: [],
    history: ["Перенесено из Q2 в Q3"],
  },
  {
    id: "content-product",
    title: "Контентный продукт",
    direction: "Медиа",
    status: "Планируется",
    start: "2026-07-20",
    end: "2026-12-18",
    comment:
      "Фаза 1: временное решение на инфраструктуре Новостей. Дальше можно развивать как отдельный контентный продукт.",
    dependencies: [],
    history: ["Фаза 1 добавлена в план"],
  },
  {
    id: "mayor-photos",
    title: "Скачивание фото в Мэре",
    direction: "Моя Москва",
    status: "В работе",
    start: "2026-08-20",
    end: "2026-10-28",
    comment:
      "Высокоприоритетный запрос пресс-службы Мэра: скачивание фото в высоком разрешении. Затрагивает бэк, фронт и бизнес-процесс бильд-редакции.",
    dependencies: [],
    history: ["Приоритет повышен пресс-службой"],
  },
  {
    id: "postamat",
    title: "Московский Постамат",
    direction: "Доп. активность",
    status: "Планируется",
    start: "2026-09-07",
    end: "2026-12-15",
    comment:
      "В рамках требований ФЗ и ДЭПиР нужно проработать интеграцию с ЦОДД для верификации статусов курьеров.",
    dependencies: [],
    history: ["Добавлена как дополнительная активность"],
  },
  {
    id: "utm-news",
    title: "UTM-метки в Новостях",
    direction: "Медиа",
    status: "В работе",
    start: "2026-07-27",
    end: "2026-10-12",
    comment:
      "Автоматическая разметка всех ссылок в новостях UTM-метками для оценки эффективности рекламных публикаций.",
    dependencies: [],
    history: ["Запрошено редакцией Новостей"],
  },
  {
    id: "stories-redesign",
    title: "Сторис: редизайн",
    direction: "Медиа",
    status: "В работе",
    start: "2026-08-10",
    end: "2026-10-16",
    comment:
      "Редизайн сторис на стороне Медиа в Q3. «Моя Москва» подхватит развитие в Q4: навигация, просмотр, реакции.",
    dependencies: ["content-product", "utm-news"],
    history: ["Изменен срок окончания: 30.09.2026 → 16.10.2026", "Добавлены зависимости"],
  },
  {
    id: "mosbilet-articles",
    title: "Статьи Мосбилета",
    direction: "Мосбилет / сезонные",
    status: "Планируется",
    start: "2026-09-01",
    end: "2026-10-31",
    comment:
      "Статьи Мосбилета должны появляться в потоке Новостей и в обвесах, поскольку редакция ожидает поведения, близкого к новостям.",
    dependencies: ["content-product"],
    history: ["Запланировано на Q4 с подготовкой в Q3"],
  },
  {
    id: "winter-moscow",
    title: "Зима в Москве",
    direction: "Мосбилет / сезонные",
    status: "Планируется",
    start: "2026-10-19",
    end: "2026-12-18",
    comment: "Регулярный сезонный проект. Нужна подготовка спецпродуктов, контента и публикационных сценариев.",
    dependencies: [],
    history: ["Регулярный сезонный проект добавлен в Q4"],
  },
  {
    id: "special-admin",
    title: "Админка спецпроектов",
    direction: "Спецпроекты",
    status: "Планируется",
    start: "2026-08-03",
    end: "2026-10-14",
    comment:
      "Доработать админку Спецпроектов для гибкости публикации и роста скорости команды при подготовке спецпроектов.",
    dependencies: [],
    history: ["Добавлено по потребности Спецпроектов"],
  },
  {
    id: "my-district",
    title: "Мой район",
    direction: "Доп. активность",
    status: "Планируется",
    start: "2026-08-10",
    end: "2026-12-17",
    comment:
      "От редакции пришли запросы на оптимизацию работы через админки Моего района.",
    dependencies: [],
    history: ["Добавлено по запросам редакции"],
  },
  {
    id: "max-app",
    title: "Приложение mos.ru в МАКС",
    direction: "МАКС и рекомендации",
    status: "Требует сроков",
    start: null,
    end: null,
    comment:
      "Сделать из бота сущность для рассылки уведомлений всех продуктов Правительства Москвы.",
    dependencies: [],
    history: ["Сроки требуют уточнения"],
  },
  {
    id: "max-reco",
    title: "реком.сервис",
    direction: "МАКС и рекомендации",
    status: "Требует сроков",
    start: null,
    end: null,
    comment:
      "Ожидаемый пользователями функционал на основе проведенного исследования для приложения mos.ru в МАКС.",
    dependencies: ["max-app"],
    history: ["Сроки требуют уточнения"],
  },
  {
    id: "max-cam",
    title: "ЦАМ в боте МАХ",
    direction: "МАКС и рекомендации",
    status: "Требует сроков",
    start: null,
    end: null,
    comment: "Ожидаемый функционал на основе проведенного исследования. Направление: Медиа.",
    dependencies: ["max-app"],
    history: ["Сроки требуют уточнения"],
  },
  {
    id: "banner-ab",
    title: "Баннеры: АБ-тесты",
    direction: "МАКС и рекомендации",
    status: "Требует сроков",
    start: null,
    end: null,
    comment:
      "В рамках стратегических инициатив нужно оптимизировать баннерную коммуникацию через АБ-тесты.",
    dependencies: [],
    history: ["Сроки требуют уточнения"],
  },
  {
    id: "banner-reco",
    title: "Баннеры: рекомендации",
    direction: "МАКС и рекомендации",
    status: "Требует сроков",
    start: null,
    end: null,
    comment:
      "Рекомендательная система будет использоваться в ЛК и на страницах ГУ для улучшения вовлеченности и глубины просмотра.",
    dependencies: ["banner-ab"],
    history: ["Сроки требуют уточнения"],
  },
];

const els = {
  authScreen: document.querySelector("#authScreen"),
  appShell: document.querySelector("#appShell"),
  loginForm: document.querySelector("#loginForm"),
  authEyebrow: document.querySelector("#authEyebrow"),
  authTitle: document.querySelector("#authTitle"),
  authDescription: document.querySelector("#authDescription"),
  usernameField: document.querySelector("#usernameField"),
  loginUsername: document.querySelector("#loginUsername"),
  loginPassword: document.querySelector("#loginPassword"),
  loginError: document.querySelector("#loginError"),
  loginBtn: document.querySelector("#loginBtn"),
  currentUser: document.querySelector("#currentUser"),
  logoutBtn: document.querySelector("#logoutBtn"),
  saveState: document.querySelector("#saveState"),
  saveStateText: document.querySelector("#saveStateText"),
  workspace: document.querySelector(".workspace"),
  mainMenuButton: document.querySelector("#mainMenuButton"),
  appMenu: document.querySelector("#appMenu"),
  sidebarToggle: document.querySelector("#sidebarToggle"),
  directionsSection: document.querySelector("#directionsSection"),
  directionSectionToggle: document.querySelector("#directionSectionToggle"),
  filtersSection: document.querySelector("#filtersSection"),
  filterSectionToggle: document.querySelector("#filterSectionToggle"),
  directionFilters: document.querySelector("#directionFilters"),
  backlogCounter: document.querySelector("#backlogCounter"),
  backlogList: document.querySelector("#backlogList"),
  totalCounter: document.querySelector("#totalCounter"),
  shownCounter: document.querySelector("#shownCounter"),
  timeline: document.querySelector("#timeline"),
  timelineGrid: document.querySelector("#timelineGrid"),
  timelineBars: document.querySelector("#timelineBars"),
  ganttScroll: document.querySelector("#ganttScroll"),
  ganttTooltip: document.querySelector("#ganttTooltip"),
  legend: document.querySelector("#legend"),
  searchInput: document.querySelector("#searchInput"),
  searchControl: document.querySelector("#searchControl"),
  searchToggle: document.querySelector("#searchToggle"),
  notificationWrap: document.querySelector("#notificationWrap"),
  notificationButton: document.querySelector("#notificationButton"),
  notificationBadge: document.querySelector("#notificationBadge"),
  notificationMenu: document.querySelector("#notificationMenu"),
  notificationSummary: document.querySelector("#notificationSummary"),
  notificationList: document.querySelector("#notificationList"),
  statusFilter: document.querySelector("#statusFilter"),
  quarterFilter: document.querySelector("#quarterFilter"),
  hideDone: document.querySelector("#hideDone"),
  showDependencies: document.querySelector("#showDependencies"),
  clearFilters: document.querySelector("#clearFilters"),
  undoBtn: document.querySelector("#undoBtn"),
  redoBtn: document.querySelector("#redoBtn"),
  addInitiativeBtn: document.querySelector("#addInitiativeBtn"),
  importBtn: document.querySelector("#importBtn"),
  importFile: document.querySelector("#importFile"),
  exportBtn: document.querySelector("#exportBtn"),
  resetBtn: document.querySelector("#resetBtn"),
  zoomOutBtn: document.querySelector("#zoomOutBtn"),
  zoomInBtn: document.querySelector("#zoomInBtn"),
  zoomLevel: document.querySelector("#zoomLevel"),
  initiativeDialog: document.querySelector("#initiativeDialog"),
  initiativeForm: document.querySelector("#initiativeForm"),
  closeInitiativeDialog: document.querySelector("#closeInitiativeDialog"),
  cancelInitiativeBtn: document.querySelector("#cancelInitiativeBtn"),
  newTitle: document.querySelector("#newTitle"),
  newDirection: document.querySelector("#newDirection"),
  newStart: document.querySelector("#newStart"),
  newEnd: document.querySelector("#newEnd"),
  newComment: document.querySelector("#newComment"),
  initiativeFormError: document.querySelector("#initiativeFormError"),
  inspectorEmpty: document.querySelector("#inspectorEmpty"),
  inspectorContent: document.querySelector("#inspectorContent"),
  selectedTitle: document.querySelector("#selectedTitle"),
  commentAnchor: document.querySelector("#commentAnchor"),
  closeInspector: document.querySelector("#closeInspector"),
  editTitle: document.querySelector("#editTitle"),
  editDirection: document.querySelector("#editDirection"),
  editStatus: document.querySelector("#editStatus"),
  editStart: document.querySelector("#editStart"),
  editEnd: document.querySelector("#editEnd"),
  editQuarter: document.querySelector("#editQuarter"),
  editComment: document.querySelector("#editComment"),
  dependenciesSection: document.querySelector("#dependenciesSection"),
  dependencyList: document.querySelector("#dependencyList"),
  addDependency: document.querySelector("#addDependency"),
  historySection: document.querySelector("#historySection"),
  historySectionToggle: document.querySelector("#historySectionToggle"),
  historyPanel: document.querySelector("#historyPanel"),
  historyList: document.querySelector("#historyList"),
  commentsSection: document.querySelector("#commentsSection"),
  commentsSectionToggle: document.querySelector("#commentsSectionToggle"),
  commentsPanel: document.querySelector("#commentsPanel"),
  commentList: document.querySelector("#commentList"),
  commentForm: document.querySelector("#commentForm"),
  commentAuthor: document.querySelector("#commentAuthor"),
  commentText: document.querySelector("#commentText"),
  commentFormError: document.querySelector("#commentFormError"),
  sendCommentBtn: document.querySelector("#sendCommentBtn"),
  inspectorActions: document.querySelector(".inspector-actions"),
  unscheduleBtn: document.querySelector("#unscheduleBtn"),
  focusBtn: document.querySelector("#focusBtn"),
};

const state = {
  isDemo: isDemoRoute,
  initiatives: [],
  comments: [],
  unreadCount: 0,
  selectedId: null,
  sidebarCollapsed: isDemoRoute,
  directionsCollapsed: true,
  filtersCollapsed: true,
  historyCollapsed: true,
  commentsCollapsed: true,
  inspectorCollapsed: true,
  zoomIndex: DEFAULT_ZOOM_INDEX,
  filters: {
    directions: new Set(Object.keys(directions)),
    search: "",
    status: "all",
    quarter: "all",
    hideDone: false,
    showDependencies: true,
  },
};

let history = [snapshot()];
let historyIndex = 0;
let dragAction = null;
let dragBacklogId = null;
let backlogDropTarget = null;
let dayWidth = getDayWidth();
let saveTimer = null;
let saveRequestedVersion = 0;
let saveCompletedVersion = 0;
let saveInProgress = false;
let commentsPollTimer = null;

init();

async function init() {
  configureAccessMode();
  renderDirectionFilters();
  renderLegend();
  bindEvents();
  try {
    const session = await apiRequest(state.isDemo ? "demo_session" : "session");
    if (session.authenticated) await openWorkspace(session.username);
    else showLogin();
  } catch (error) {
    showLogin(getConnectionErrorMessage(error));
  }
}

function configureAccessMode() {
  document.body.classList.toggle("demo-mode", state.isDemo);
  els.authEyebrow.textContent = state.isDemo ? "GanttBRO · демо" : "GanttBRO";
  els.authTitle.textContent = state.isDemo ? "Просмотр плана команды" : "Вход в рабочее пространство";
  els.authDescription.textContent = state.isDemo
    ? "Введите пароль, чтобы открыть план в режиме просмотра и оставить комментарий."
    : "План хранится на сервере и будет доступен с любого браузера после входа.";
  els.usernameField.classList.toggle("hidden", state.isDemo);
  els.loginUsername.required = !state.isDemo;
  els.loginUsername.tabIndex = state.isDemo ? -1 : 0;
  els.loginPassword.autocomplete = state.isDemo ? "current-password" : "current-password";
  els.loginBtn.textContent = state.isDemo ? "Открыть план" : "Войти";
  setDemoHidden(els.mainMenuButton, state.isDemo);
  setDemoHidden(els.undoBtn, state.isDemo);
  setDemoHidden(els.redoBtn, state.isDemo);
  setDemoHidden(els.addInitiativeBtn, state.isDemo);
  setDemoHidden(els.notificationWrap, state.isDemo);
}

function setDemoHidden(element, shouldHide) {
  element.hidden = shouldHide;
  element.classList.toggle("hidden", shouldHide);
}

function getConnectionErrorMessage(error) {
  if (error?.message && error.message !== "Ошибка сервера.") {
    return `Не удалось подключиться к серверу: ${error.message}`;
  }
  return "Не удалось подключиться к серверу. Попробуйте обновить страницу.";
}

function snapshot() {
  return JSON.stringify(state.initiatives);
}

function restoreSnapshot(value) {
  if (state.isDemo) return;
  state.initiatives = JSON.parse(value);
  if (!state.initiatives.some((item) => item.id === state.selectedId)) {
    state.selectedId = null;
  }
  persist(false);
  render();
}

function commitChange(note = "Изменено") {
  if (state.isDemo) {
    render();
    return;
  }
  updateSelectedHistory(note);
  const current = snapshot();
  if (history[historyIndex] === current) return;
  history = history.slice(0, historyIndex + 1);
  history.push(current);
  historyIndex = history.length - 1;
  if (history.length > 50) {
    history.shift();
    historyIndex -= 1;
  }
  persist();
  render();
}

function updateSelectedHistory(note) {
  const selected = getSelected();
  if (!selected || !note) return;
  selected.history = selected.history || [];
  const stamped = `${note} · ${new Date().toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`;
  if (selected.history[0] !== stamped) selected.history.unshift(stamped);
  selected.history = selected.history.slice(0, 6);
}

function persist(showTime = true) {
  if (state.isDemo) return;
  saveRequestedVersion += 1;
  if (showTime) setSaveState("saving", "Сохраняем на сервере…");
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(flushServerSave, SAVE_DELAY);
  updateUndoRedo();
}

async function flushServerSave() {
  if (saveInProgress || saveCompletedVersion >= saveRequestedVersion) return;
  saveInProgress = true;
  setSaveState("saving", "Сохраняем на сервере…");
  let failed = false;
  const version = saveRequestedVersion;
  const initiatives = structuredClone(state.initiatives);
  try {
    await apiRequest("plan", {
      method: "POST",
      body: JSON.stringify({ initiatives }),
    });
    saveCompletedVersion = version;
    if (saveCompletedVersion === saveRequestedVersion) {
      const time = new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
      setSaveState("saved", `Сохранено на сервере ${time}`);
    }
  } catch (error) {
    failed = true;
    const message = error.status === 401 ? "Сессия завершена" : "Ошибка сохранения";
    setSaveState("error", message, error.message);
    if (error.status === 401) showLogin("Сессия завершена. Войдите снова.");
  } finally {
    saveInProgress = false;
    if (!failed && saveCompletedVersion < saveRequestedVersion) flushServerSave();
  }
}

function setSaveState(status, text, detail = "") {
  els.saveState.classList.remove("is-saving", "is-saved", "is-error");
  els.saveState.classList.add(`is-${status}`);
  els.saveStateText.textContent = text;
  els.saveState.title = detail || text;
}

function bindEvents() {
  els.loginForm.addEventListener("submit", login);
  els.logoutBtn.addEventListener("click", logout);
  els.mainMenuButton.addEventListener("click", toggleAppMenu);
  els.importBtn.addEventListener("click", () => {
    closeAppMenu();
    els.importFile.click();
  });
  els.importFile.addEventListener("change", importPlan);
  els.exportBtn.addEventListener("click", () => {
    closeAppMenu();
    exportPlan();
  });
  els.resetBtn.addEventListener("click", () => {
    closeAppMenu();
    resetPlan();
  });
  els.zoomOutBtn.addEventListener("click", () => changeZoom(-1));
  els.zoomInBtn.addEventListener("click", () => changeZoom(1));
  els.searchToggle.addEventListener("click", openSearch);
  els.notificationButton.addEventListener("click", toggleNotificationMenu);
  els.commentForm.addEventListener("submit", submitComment);

  const updateSearch = () => {
    state.filters.search = els.searchInput.value.trim().toLowerCase();
    render();
  };
  els.searchInput.addEventListener("input", updateSearch);
  els.searchInput.addEventListener("search", updateSearch);
  els.searchInput.addEventListener("change", updateSearch);
  els.searchInput.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (els.searchInput.value) {
      els.searchInput.value = "";
      updateSearch();
    }
    closeSearch();
    els.searchToggle.focus();
  });
  els.statusFilter.addEventListener("change", () => {
    state.filters.status = els.statusFilter.value;
    render();
  });
  els.quarterFilter.addEventListener("change", () => {
    state.filters.quarter = els.quarterFilter.value;
    render();
  });
  els.hideDone.addEventListener("change", () => {
    state.filters.hideDone = els.hideDone.checked;
    render();
  });
  els.showDependencies.addEventListener("change", () => {
    state.filters.showDependencies = els.showDependencies.checked;
    render();
  });

  els.sidebarToggle.addEventListener("click", toggleSidebar);
  els.directionSectionToggle.addEventListener("click", toggleDirectionsSection);
  els.filterSectionToggle.addEventListener("click", toggleFiltersSection);
  document.addEventListener("pointerdown", (event) => {
    if (!els.appMenu.hidden && !event.target.closest(".app-menu-wrap")) closeAppMenu();
    if (!els.notificationMenu.hidden && !event.target.closest(".notification-wrap")) closeNotificationMenu();
    if (els.searchControl.classList.contains("is-expanded") && !event.target.closest(".search-control") && !els.searchInput.value) closeSearch();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    closeAppMenu();
    closeNotificationMenu();
    if (!els.searchInput.value && document.activeElement !== els.searchInput) closeSearch();
  });

  els.clearFilters.addEventListener("click", () => {
    state.filters.directions = new Set(Object.keys(directions));
    state.filters.search = "";
    state.filters.status = "all";
    state.filters.quarter = "all";
    state.filters.hideDone = false;
    els.searchInput.value = "";
    els.statusFilter.value = "all";
    els.quarterFilter.value = "all";
    els.hideDone.checked = false;
    renderDirectionFilters();
    render();
  });

  els.undoBtn.addEventListener("click", () => {
    if (historyIndex <= 0) return;
    historyIndex -= 1;
    restoreSnapshot(history[historyIndex]);
  });

  els.redoBtn.addEventListener("click", () => {
    if (historyIndex >= history.length - 1) return;
    historyIndex += 1;
    restoreSnapshot(history[historyIndex]);
  });

  els.addInitiativeBtn.addEventListener("click", openInitiativeDialog);
  els.closeInitiativeDialog.addEventListener("click", closeInitiativeDialog);
  els.cancelInitiativeBtn.addEventListener("click", closeInitiativeDialog);
  els.initiativeForm.addEventListener("submit", createInitiative);
  els.initiativeDialog.addEventListener("click", (event) => {
    if (event.target === els.initiativeDialog) closeInitiativeDialog();
  });
  els.closeInspector.addEventListener("click", () => {
    state.selectedId = null;
    state.inspectorCollapsed = true;
    renderInspector();
    renderBars();
  });
  els.focusBtn.addEventListener("click", focusSelected);
  els.unscheduleBtn.addEventListener("click", unscheduleSelected);
  els.addDependency.addEventListener("click", addDependency);
  els.historySectionToggle.addEventListener("click", toggleHistorySection);
  els.commentsSectionToggle.addEventListener("click", toggleCommentsSection);
  els.commentAnchor.addEventListener("click", jumpToCommentForm);

  els.editTitle.addEventListener("change", updateTitleFromInspector);
  els.editTitle.addEventListener("blur", updateTitleFromInspector);
  els.editTitle.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    updateTitleFromInspector();
  });
  els.editDirection.addEventListener("change", () => updateSelected({ direction: els.editDirection.value }, "Изменено направление"));
  els.editStatus.addEventListener("change", () => updateSelected({ status: els.editStatus.value }, "Изменен статус"));
  els.editStart.addEventListener("change", updateDatesFromInspector);
  els.editEnd.addEventListener("change", updateDatesFromInspector);
  els.editComment.addEventListener("change", () => updateSelected({ comment: els.editComment.value }, "Обновлено описание"));

  els.timeline.addEventListener("dragover", onTimelineDragOver);
  els.timeline.addEventListener("dragleave", clearDropGuide);
  els.timeline.addEventListener("drop", onTimelineDrop);
  els.backlogList.addEventListener("dragover", onBacklogDragOver);
  els.backlogList.addEventListener("dragleave", onBacklogDragLeave);
  els.backlogList.addEventListener("drop", onBacklogDrop);
  els.ganttScroll.addEventListener("scroll", hideGanttTooltip);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
}

async function login(event) {
  event.preventDefault();
  els.loginBtn.disabled = true;
  els.loginError.classList.add("hidden");
  try {
    const body = state.isDemo
      ? { password: els.loginPassword.value }
      : {
          username: els.loginUsername.value.trim(),
          password: els.loginPassword.value,
        };
    const result = await apiRequest(state.isDemo ? "demo_login" : "login", {
      method: "POST",
      body: JSON.stringify(body),
    });
    els.loginPassword.value = "";
    await openWorkspace(result.username);
  } catch (error) {
    showLogin(error.message || "Не удалось войти.");
  } finally {
    els.loginBtn.disabled = false;
  }
}

async function logout() {
  window.clearTimeout(saveTimer);
  window.clearTimeout(commentsPollTimer);
  try {
    while (!state.isDemo && saveInProgress) await new Promise((resolve) => window.setTimeout(resolve, 50));
    if (!state.isDemo && saveCompletedVersion < saveRequestedVersion) {
      await apiRequest("plan", {
        method: "POST",
        body: JSON.stringify({ initiatives: state.initiatives }),
      });
    }
    await apiRequest(state.isDemo ? "demo_logout" : "logout", { method: "POST" });
  } catch (error) {
    console.warn("Could not close the session", error);
  }
  state.initiatives = [];
  state.comments = [];
  state.unreadCount = 0;
  showLogin();
}

async function openWorkspace(username) {
  window.clearTimeout(commentsPollTimer);
  const response = await apiRequest(state.isDemo ? "demo_plan" : "plan");
  let initiatives = response.initiatives;
  let needsInitialSave = !Array.isArray(initiatives);

  if (needsInitialSave) {
    initiatives = readLegacyInitiatives() || structuredClone(defaultInitiatives);
  }

  state.initiatives = normalizeInitiatives(initiatives);
  state.selectedId = null;
  state.inspectorCollapsed = true;
  history = [snapshot()];
  historyIndex = 0;
  saveRequestedVersion = 0;
  saveCompletedVersion = 0;
  els.currentUser.textContent = username;
  els.authScreen.classList.add("hidden");
  els.appShell.classList.remove("hidden");
  els.appShell.classList.toggle("is-demo", state.isDemo);
  els.logoutBtn.textContent = state.isDemo ? "Закрыть" : "Выйти";
  await loadComments();
  render();
  startCommentsPolling();

  if (state.isDemo) {
    setSaveState("saved", "Демо: только просмотр");
  } else if (needsInitialSave) {
    try {
      setSaveState("saving", "Создаём файл плана…");
      await apiRequest("plan", {
        method: "POST",
        body: JSON.stringify({ initiatives: state.initiatives }),
      });
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      setSaveState("saved", "План создан на сервере");
    } catch (error) {
      saveRequestedVersion = 1;
      saveCompletedVersion = 0;
      setSaveState("error", "План открыт без сохранения", error.message);
    }
  } else {
    setSaveState("saved", "План загружен с сервера");
  }
}

function showLogin(message = "") {
  els.appShell.classList.add("hidden");
  els.authScreen.classList.remove("hidden");
  els.loginError.textContent = message;
  els.loginError.classList.toggle("hidden", !message);
  window.setTimeout(() => (state.isDemo ? els.loginPassword : els.loginUsername).focus(), 0);
}

function readLegacyInitiatives() {
  try {
    const saved = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY));
    return Array.isArray(saved) && saved.length ? saved : null;
  } catch (error) {
    console.warn("Could not migrate the local roadmap", error);
    return null;
  }
}

async function apiRequest(action, options = {}) {
  const headers = { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) };
  const response = await fetch(`${API_URL}?action=${encodeURIComponent(action)}`, { ...options, headers });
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

function render() {
  dayWidth = getDayWidth();
  renderSidebarState();
  renderDirectionsSectionState();
  renderFiltersSectionState();
  renderZoomState();
  renderDirectionFilters();
  renderBacklog();
  renderGrid();
  renderBars();
  renderInspector();
  updateCounters();
  updateUndoRedo();
}

function toggleSidebar() {
  state.sidebarCollapsed = !state.sidebarCollapsed;
  renderSidebarState();
}

function renderSidebarState() {
  const isExpanded = !state.sidebarCollapsed;
  els.workspace.classList.toggle("sidebar-collapsed", state.sidebarCollapsed);
  els.sidebarToggle.setAttribute("aria-expanded", String(isExpanded));
  els.sidebarToggle.setAttribute("aria-label", isExpanded ? "Свернуть боковую панель" : "Развернуть боковую панель");
  els.sidebarToggle.title = isExpanded ? "Свернуть боковую панель" : "Развернуть боковую панель";
}

function toggleDirectionsSection() {
  state.directionsCollapsed = !state.directionsCollapsed;
  renderDirectionsSectionState();
}

function renderDirectionsSectionState() {
  const isExpanded = !state.directionsCollapsed;
  els.directionsSection.classList.toggle("is-collapsed", state.directionsCollapsed);
  els.directionSectionToggle.setAttribute("aria-expanded", String(isExpanded));
}

function toggleFiltersSection() {
  state.filtersCollapsed = !state.filtersCollapsed;
  renderFiltersSectionState();
}

function renderFiltersSectionState() {
  const isExpanded = !state.filtersCollapsed;
  els.filtersSection.classList.toggle("is-collapsed", state.filtersCollapsed);
  els.filterSectionToggle.setAttribute("aria-expanded", String(isExpanded));
  els.filterSectionToggle.setAttribute("aria-label", isExpanded ? "Свернуть фильтры" : "Раскрыть фильтры");
}

function toggleAppMenu() {
  if (state.isDemo) return;
  const shouldOpen = els.appMenu.hidden;
  els.appMenu.hidden = !shouldOpen;
  els.mainMenuButton.setAttribute("aria-expanded", String(shouldOpen));
  els.mainMenuButton.setAttribute("aria-label", shouldOpen ? "Закрыть меню" : "Открыть меню");
  if (shouldOpen) window.setTimeout(() => els.appMenu.querySelector("button")?.focus(), 0);
}

function closeAppMenu() {
  els.appMenu.hidden = true;
  els.mainMenuButton.setAttribute("aria-expanded", "false");
  els.mainMenuButton.setAttribute("aria-label", "Открыть меню");
}

function openSearch() {
  els.searchControl.classList.add("is-expanded");
  els.searchToggle.setAttribute("aria-expanded", "true");
  els.searchToggle.setAttribute("aria-label", "Закрыть поиск");
  els.searchInput.tabIndex = 0;
  window.setTimeout(() => els.searchInput.focus(), 0);
}

function closeSearch() {
  if (els.searchInput.value) return;
  els.searchControl.classList.remove("is-expanded");
  els.searchToggle.setAttribute("aria-expanded", "false");
  els.searchToggle.setAttribute("aria-label", "Открыть поиск");
  els.searchInput.tabIndex = -1;
}

function changeZoom(direction) {
  const nextIndex = clampNumber(state.zoomIndex + direction, 0, ZOOM_LEVELS.length - 1);
  if (nextIndex === state.zoomIndex) return;

  const viewportWidth = els.ganttScroll.clientWidth;
  const centerX = els.ganttScroll.scrollLeft + viewportWidth / 2;
  const centeredDay = (centerX - getLabelWidth()) / dayWidth;
  state.zoomIndex = nextIndex;
  render();

  window.requestAnimationFrame(() => {
    const nextCenter = getLabelWidth() + centeredDay * dayWidth;
    els.ganttScroll.scrollLeft = Math.max(0, nextCenter - viewportWidth / 2);
  });
}

function renderZoomState() {
  const percent = Math.round((dayWidth / ZOOM_LEVELS[DEFAULT_ZOOM_INDEX]) * 100);
  els.zoomLevel.textContent = `${percent}%`;
  els.zoomOutBtn.disabled = state.zoomIndex === 0;
  els.zoomInBtn.disabled = state.zoomIndex === ZOOM_LEVELS.length - 1;
}

function renderDirectionFilters() {
  const counts = countByDirection();
  els.directionFilters.innerHTML = "";
  Object.entries(directions).forEach(([direction, meta]) => {
    const row = document.createElement("div");
    row.className = "direction-row";
    row.innerHTML = `
      <label>
        <input type="checkbox" ${state.filters.directions.has(direction) ? "checked" : ""} />
        <span class="color-dot" style="--dot:${meta.color}"></span>
        <span class="direction-name">${direction}</span>
      </label>
      <span class="direction-count">${counts[direction] || 0}</span>
    `;
    row.querySelector("input").addEventListener("change", (event) => {
      if (event.target.checked) state.filters.directions.add(direction);
      else state.filters.directions.delete(direction);
      render();
    });
    els.directionFilters.appendChild(row);
  });
}

function renderLegend() {
  els.legend.innerHTML = "";
  Object.entries(directions).forEach(([direction, meta]) => {
    const item = document.createElement("div");
    item.className = "legend-item";
    item.innerHTML = `<span class="color-dot" style="--dot:${meta.color}"></span>${direction}`;
    els.legend.appendChild(item);
  });
}

function renderBacklog() {
  const unscheduled = state.initiatives.filter((item) => !item.start || !item.end).filter(matchesFilters);
  els.backlogCounter.textContent = unscheduled.length;
  els.backlogList.innerHTML = "";

  unscheduled.forEach((item) => {
    const meta = directions[item.direction] || directions["МАКС и рекомендации"];
    const node = document.createElement("div");
    node.className = "backlog-item";
    if (state.isDemo) node.classList.add("is-readonly");
    if (item.id === state.selectedId) node.classList.add("selected");
    node.dataset.id = item.id;
    node.tabIndex = 0;
    node.setAttribute("aria-label", item.title);
    node.setAttribute("aria-describedby", "ganttTooltip");
    node.innerHTML = `
      <span class="color-dot" style="--dot:${meta.color}"></span>
      <span class="backlog-title">${escapeHtml(item.title)}</span>
    `;
    if (!state.isDemo) {
      node.insertAdjacentHTML("afterbegin", '<span class="drag-grip" aria-hidden="true" draggable="true"></span>');
    }
    const grip = node.querySelector(".drag-grip");
    grip?.addEventListener("click", (event) => event.stopPropagation());
    node.addEventListener("click", () => selectBacklogInitiative(item.id));
    node.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      selectBacklogInitiative(item.id);
    });
    node.addEventListener("mouseenter", (event) => showOverflowTooltip(node.querySelector(".backlog-title"), item.title, event.clientX, event.clientY));
    node.addEventListener("mousemove", (event) => positionGanttTooltip(event.clientX, event.clientY));
    node.addEventListener("mouseleave", hideGanttTooltip);
    node.addEventListener("focus", () => {
      if (!node.matches(":focus-visible")) return;
      const label = node.querySelector(".backlog-title");
      if (!isTextOverflowing(label)) return;
      const rect = node.getBoundingClientRect();
      showGanttTooltip(item.title, rect.left + rect.width / 2, rect.top);
    });
    node.addEventListener("blur", hideGanttTooltip);
    grip?.addEventListener("dragstart", (event) => {
      dragBacklogId = item.id;
      backlogDropTarget = null;
      node.classList.add("dragging");
      event.dataTransfer.setData("text/plain", item.id);
      event.dataTransfer.effectAllowed = "move";
    });
    grip?.addEventListener("dragend", () => {
      dragBacklogId = null;
      backlogDropTarget = null;
      node.classList.remove("dragging");
      clearDropGuide();
      clearBacklogDropMarker();
      hideGanttTooltip();
    });
    els.backlogList.appendChild(node);
  });
}

function selectBacklogInitiative(id) {
  activateInitiative(id);
}

function activateInitiative(id) {
  selectInitiative(id);
  renderBacklog();
  renderBars();
  renderInspector();
}

function renderGrid() {
  const rows = getVisibleScheduled();
  const labelWidth = getLabelWidth();
  const timelineWidth = labelWidth + totalDays * dayWidth;
  const timelineHeight = timelineHeaderHeight + rows.length * 58;

  els.timeline.style.width = `${timelineWidth}px`;
  els.timeline.style.height = `${Math.max(timelineHeight, els.ganttScroll.clientHeight)}px`;
  els.timelineGrid.innerHTML = "";

  const header = document.createElement("div");
  header.className = "grid-row header-row";
  header.style.top = "0px";
  header.innerHTML = `<div class="grid-label"><span class="label-text">Инициатива</span></div>`;
  els.timelineGrid.appendChild(header);

  renderQuarterBand(header, "Q2", "2026-06-01", "2026-06-30");
  renderQuarterBand(header, "Q3", "2026-07-01", "2026-09-30");
  renderQuarterBand(header, "Q4", "2026-10-01", "2026-12-31");
  monthRanges().forEach((range) => renderMonthBand(header, range));
  renderWeekTicks(header, timelineHeight);
  renderPeriodDividers(header);
  renderTodayLine(timelineHeight);

  rows.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "grid-row";
    row.style.top = `${timelineHeaderHeight + index * 58}px`;
    const meta = directions[item.direction];
    row.innerHTML = `
      <div class="grid-label" title="${escapeHtml(item.title)}">
        <span class="color-dot" style="--dot:${meta.color}"></span>
        <span class="label-text">${escapeHtml(item.title)}</span>
      </div>
    `;
    els.timelineGrid.appendChild(row);
  });
}

function renderQuarterBand(header, label, start, end) {
  const labelWidth = getLabelWidth();
  const left = labelWidth + daysBetween(timelineStart, parseDate(start)) * dayWidth;
  const width = (daysBetween(parseDate(start), parseDate(end)) + 1) * dayWidth;
  const band = document.createElement("div");
  band.className = "quarter-band";
  band.style.left = `${left}px`;
  band.style.width = `${width}px`;
  band.textContent = label;
  header.appendChild(band);
}

function renderMonthBand(header, range) {
  const labelWidth = getLabelWidth();
  const left = labelWidth + daysBetween(timelineStart, range.start) * dayWidth;
  const width = (daysBetween(range.start, range.end) + 1) * dayWidth;
  const band = document.createElement("div");
  band.className = "month-band";
  band.style.left = `${left}px`;
  band.style.width = `${width}px`;
  band.innerHTML = `<strong>${range.label}</strong><span>2026</span>`;
  header.appendChild(band);
}

function renderWeekTicks(header, height) {
  const labelWidth = getLabelWidth();
  for (let day = 7; day < totalDays; day += 7) {
    const left = labelWidth + day * dayWidth;
    const tick = document.createElement("div");
    tick.className = "week-tick";
    tick.style.left = `${left}px`;
    tick.style.height = `${Math.max(0, height - timelineHeaderHeight)}px`;
    els.timelineGrid.appendChild(tick);

    const marker = document.createElement("div");
    marker.className = "week-marker";
    marker.style.left = `${left}px`;
    header.appendChild(marker);
  }
}

function renderPeriodDividers(header) {
  const quarterStarts = new Set(["2026-07-01", "2026-10-01"]);
  monthRanges()
    .slice(1)
    .forEach((range) => {
      const date = formatDate(range.start);
      const boundaryClass = quarterStarts.has(date) ? "quarter-boundary" : "month-boundary";
      const left = getLabelWidth() + daysBetween(timelineStart, range.start) * dayWidth;

      const marker = document.createElement("div");
      marker.className = `period-marker ${boundaryClass}`;
      marker.style.left = `${left}px`;
      header.appendChild(marker);

      const divider = document.createElement("div");
      divider.className = `time-divider ${boundaryClass}`;
      divider.style.left = `${left}px`;
      els.timelineGrid.appendChild(divider);
    });
}

function renderTodayLine(height) {
  const today = parseDate("2026-06-05");
  if (today < timelineStart || today > timelineEnd) return;
  const line = document.createElement("div");
  line.className = "today-line";
  line.style.left = `${getLabelWidth() + daysBetween(timelineStart, today) * dayWidth}px`;
  line.style.height = `${height}px`;
  els.timelineGrid.appendChild(line);
}

function renderBars() {
  const rows = getVisibleScheduled();
  const labelWidth = getLabelWidth();
  hideGanttTooltip();
  els.timelineBars.innerHTML = "";

  const dropGuide = document.createElement("div");
  dropGuide.className = "drop-guide";
  dropGuide.id = "dropGuide";
  els.timelineBars.appendChild(dropGuide);

  rows.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "bar-row";
    row.style.top = `${timelineHeaderHeight + index * 58}px`;
    row.dataset.id = item.id;

    if (state.filters.showDependencies && state.selectedId === item.id && item.dependencies?.length) {
      item.dependencies.forEach((dependencyId) => {
        const dep = state.initiatives.find((candidate) => candidate.id === dependencyId);
        if (!dep?.start || !dep?.end) return;
        const zone = document.createElement("div");
        zone.className = "dependency-zone";
        zone.style.left = `${labelWidth + daysBetween(timelineStart, parseDate(dep.start)) * dayWidth}px`;
        zone.style.width = `${(daysBetween(parseDate(dep.start), parseDate(dep.end)) + 1) * dayWidth}px`;
        row.appendChild(zone);
      });
    }

    const meta = directions[item.direction];
    const start = parseDate(item.start);
    const end = parseDate(item.end);
    const left = labelWidth + daysBetween(timelineStart, start) * dayWidth;
    const width = Math.max(38, (daysBetween(start, end) + 1) * dayWidth - 4);
    const bar = document.createElement("div");
    bar.className = `gantt-bar ${item.id === state.selectedId ? "selected" : ""} ${item.status === "Завершено" ? "completed" : ""} ${state.isDemo ? "is-readonly" : ""}`;
    bar.style.left = `${left}px`;
    bar.style.width = `${width}px`;
    bar.style.setProperty("--bar-color", meta.color);
    bar.style.setProperty("--bar-border", darken(meta.color));
    bar.dataset.id = item.id;
    bar.tabIndex = 0;
    bar.setAttribute("aria-label", item.title);
    bar.setAttribute("aria-describedby", "ganttTooltip");
    bar.innerHTML = state.isDemo
      ? `<span class="bar-label">${escapeHtml(item.title)}</span>`
      : `
        <span class="resize-handle left" data-edge="left"></span>
        <span class="bar-grip" aria-hidden="true"></span>
        <span class="bar-label">${escapeHtml(item.title)}</span>
        <span class="resize-handle right" data-edge="right"></span>
      `;
    bar.addEventListener("mouseenter", (event) => showOverflowTooltip(bar.querySelector(".bar-label"), item.title, event.clientX, event.clientY));
    bar.addEventListener("mousemove", (event) => positionGanttTooltip(event.clientX, event.clientY));
    bar.addEventListener("mouseleave", hideGanttTooltip);
    bar.addEventListener("focus", () => {
      if (!bar.matches(":focus-visible")) return;
      const label = bar.querySelector(".bar-label");
      if (!isTextOverflowing(label)) return;
      const rect = bar.getBoundingClientRect();
      showGanttTooltip(item.title, rect.left + rect.width / 2, rect.top);
    });
    bar.addEventListener("blur", hideGanttTooltip);
    bar.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      activateInitiative(item.id);
    });
    if (state.isDemo) {
      bar.addEventListener("click", () => activateInitiative(item.id));
    } else {
      bar.addEventListener("pointerdown", (event) => {
        hideGanttTooltip();
        onBarPointerDown(event);
      });
    }
    row.appendChild(bar);
    els.timelineBars.appendChild(row);
  });
}

function showGanttTooltip(title, clientX, clientY) {
  els.ganttTooltip.textContent = title;
  els.ganttTooltip.classList.remove("hidden");
  positionGanttTooltip(clientX, clientY);
}

function showOverflowTooltip(label, title, clientX, clientY) {
  if (!isTextOverflowing(label)) {
    hideGanttTooltip();
    return;
  }
  showGanttTooltip(title, clientX, clientY);
}

function isTextOverflowing(element) {
  if (!element) return false;
  return element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1;
}

function positionGanttTooltip(clientX, clientY) {
  if (els.ganttTooltip.classList.contains("hidden")) return;
  const gap = 12;
  const rect = els.ganttTooltip.getBoundingClientRect();
  const left = clampNumber(clientX - rect.width / 2, gap, window.innerWidth - rect.width - gap);
  const above = clientY - rect.height - gap;
  const top = above >= gap ? above : Math.min(window.innerHeight - rect.height - gap, clientY + gap);
  els.ganttTooltip.style.left = `${left}px`;
  els.ganttTooltip.style.top = `${top}px`;
}

function hideGanttTooltip() {
  els.ganttTooltip.classList.add("hidden");
}

function renderInspector() {
  const selected = getSelected();
  const shouldCollapse = state.inspectorCollapsed || !selected;
  els.workspace.classList.toggle("inspector-collapsed", shouldCollapse);
  const emptyText = els.inspectorEmpty.querySelector("p");
  if (emptyText) {
    emptyText.textContent = state.isDemo
      ? "Кликните по полосе на графике или по элементу в очереди, чтобы посмотреть детали и оставить комментарий."
      : "Кликните по полосе на графике или по элементу в очереди, чтобы посмотреть детали и изменить параметры.";
  }

  if (shouldCollapse) {
    els.inspectorEmpty.classList.remove("hidden");
    els.inspectorContent.classList.add("hidden");
    return;
  }

  els.inspectorEmpty.classList.add("hidden");
  els.inspectorContent.classList.remove("hidden");
  els.selectedTitle.textContent = selected.title;
  els.commentAnchor.classList.toggle("hidden", !state.isDemo);
  els.editTitle.value = selected.title;
  fillDirectionSelect();
  els.editDirection.value = selected.direction;
  els.editStatus.value = selected.status;
  els.editStart.value = selected.start || "";
  els.editEnd.value = selected.end || "";
  els.editStart.disabled = false;
  els.editEnd.disabled = false;
  els.editQuarter.value = selected.start && selected.end ? getQuarterLabel(selected.start, selected.end) : "Бэклог";
  els.editComment.value = selected.comment || "";
  [els.editTitle, els.editDirection, els.editStatus, els.editStart, els.editEnd, els.editComment].forEach((control) => {
    control.disabled = state.isDemo;
  });
  els.dependenciesSection.hidden = state.isDemo;
  els.historySection.hidden = state.isDemo;
  els.commentsSection.classList.toggle("is-demo-comments", state.isDemo);
  els.commentsSectionToggle.tabIndex = state.isDemo ? -1 : 0;
  els.commentsSectionToggle.setAttribute("aria-disabled", String(state.isDemo));
  if (state.isDemo) state.commentsCollapsed = false;
  renderInspectorSectionStates();
  els.addDependency.hidden = state.isDemo;
  els.unscheduleBtn.disabled = !selected.start;
  els.focusBtn.disabled = !selected.start;
  els.inspectorActions.classList.toggle("hidden", state.isDemo);
  renderDependencyList(selected);
  renderHistory(selected);
  renderInitiativeComments(selected);
}

function fillDirectionSelect() {
  if (els.editDirection.options.length) return;
  Object.keys(directions).forEach((direction) => {
    const option = document.createElement("option");
    option.value = direction;
    option.textContent = direction;
    els.editDirection.appendChild(option);
  });
}

function fillNewDirectionSelect() {
  if (els.newDirection.options.length) return;
  Object.keys(directions).forEach((direction) => {
    const option = document.createElement("option");
    option.value = direction;
    option.textContent = direction;
    els.newDirection.appendChild(option);
  });
}

function toggleHistorySection() {
  if (state.isDemo) return;
  state.historyCollapsed = !state.historyCollapsed;
  renderInspectorSectionStates();
}

function toggleCommentsSection() {
  if (!state.isDemo) {
    state.commentsCollapsed = !state.commentsCollapsed;
  }
  renderInspectorSectionStates();
}

function renderInspectorSectionStates() {
  renderCollapsibleInspectorSection(els.historySection, els.historySectionToggle, state.historyCollapsed);
  renderCollapsibleInspectorSection(els.commentsSection, els.commentsSectionToggle, state.commentsCollapsed);
}

function renderCollapsibleInspectorSection(section, toggle, isCollapsed) {
  section.classList.toggle("is-collapsed", isCollapsed);
  toggle.setAttribute("aria-expanded", String(!isCollapsed));
}

function jumpToCommentForm(event) {
  event.preventDefault();
  if (!state.isDemo) return;
  state.commentsCollapsed = false;
  renderInspectorSectionStates();
  window.requestAnimationFrame(() => {
    els.commentForm.scrollIntoView({ behavior: "smooth", block: "start" });
    const target = els.commentAuthor.value.trim() ? els.commentText : els.commentAuthor;
    window.setTimeout(() => target.focus(), 220);
  });
}

function openInitiativeDialog() {
  if (state.isDemo) return;
  fillNewDirectionSelect();
  els.initiativeForm.reset();
  els.newDirection.value = "Медиа";
  els.initiativeFormError.textContent = "";
  els.initiativeFormError.classList.add("hidden");
  els.initiativeDialog.showModal();
  window.setTimeout(() => els.newTitle.focus(), 0);
}

function closeInitiativeDialog() {
  els.initiativeDialog.close();
}

function createInitiative(event) {
  event.preventDefault();
  if (state.isDemo) return;
  const title = els.newTitle.value.trim();
  const start = els.newStart.value;
  const end = els.newEnd.value;

  if (!title) {
    showInitiativeFormError("Введите название инициативы.");
    return;
  }
  if ((start && !end) || (!start && end)) {
    showInitiativeFormError("Укажите обе даты или оставьте обе пустыми.");
    return;
  }
  if (start && parseDate(start) > parseDate(end)) {
    showInitiativeFormError("Дата окончания должна быть позже даты начала.");
    return;
  }

  const scheduled = Boolean(start && end);
  const item = {
    id: `initiative-${Date.now()}`,
    title,
    direction: els.newDirection.value,
    status: scheduled ? "Планируется" : "Требует сроков",
    start: scheduled ? start : null,
    end: scheduled ? end : null,
    comment: els.newComment.value.trim(),
    dependencies: [],
    history: [scheduled ? "Инициатива добавлена в план" : "Инициатива добавлена без сроков"],
  };

  state.initiatives.push(item);
  state.selectedId = null;
  state.inspectorCollapsed = true;
  closeInitiativeDialog();
  commitChange("Добавлена новая инициатива");

  if (scheduled) {
    const rowIndex = getVisibleScheduled().findIndex((candidate) => candidate.id === item.id);
    if (rowIndex >= 0) {
      els.ganttScroll.scrollTo({ top: timelineHeaderHeight + rowIndex * 58, behavior: "smooth" });
    }
  }
}

function showInitiativeFormError(message) {
  els.initiativeFormError.textContent = message;
  els.initiativeFormError.classList.remove("hidden");
}

function renderDependencyList(selected) {
  els.dependencyList.innerHTML = "";
  if (!selected.dependencies?.length) {
    const empty = document.createElement("div");
    empty.className = "dependency-card dependency-empty";
    empty.textContent = "Зависимости не указаны.";
    els.dependencyList.appendChild(empty);
    return;
  }
  selected.dependencies.forEach((dependencyId) => {
    const dep = state.initiatives.find((item) => item.id === dependencyId);
    const card = document.createElement("div");
    card.className = "dependency-card";
    card.innerHTML = `
      <span>→</span>
      <span>${escapeHtml(dep ? dep.title : dependencyId)}<br><small>${escapeHtml(dep?.status || "Статус неизвестен")}</small></span>
      ${state.isDemo ? "" : '<button type="button" aria-label="Удалить зависимость">×</button>'}
    `;
    card.querySelector("button")?.addEventListener("click", () => {
      selected.dependencies = selected.dependencies.filter((id) => id !== dependencyId);
      commitChange("Удалена зависимость");
    });
    els.dependencyList.appendChild(card);
  });
}

function renderHistory(selected) {
  els.historyList.innerHTML = "";
  (selected.history || []).slice(0, 4).forEach((record, index) => {
    const card = document.createElement("div");
    card.className = "history-card";
    card.innerHTML = `<strong>${index === 0 ? "Последнее изменение" : "Запись"}</strong><span>${escapeHtml(record)}</span>`;
    els.historyList.appendChild(card);
  });
}

function renderInitiativeComments(selected) {
  const comments = getCommentsForInitiative(selected.id);
  els.commentList.innerHTML = "";

  if (!comments.length) {
    const empty = document.createElement("div");
    empty.className = "comment-empty";
    empty.textContent = "Комментариев пока нет.";
    els.commentList.appendChild(empty);
  } else {
    comments.forEach((comment) => {
      const card = document.createElement("article");
      card.className = "comment-card";

      const meta = document.createElement("div");
      meta.className = "comment-meta";
      const author = document.createElement("strong");
      author.textContent = comment.author;
      const date = document.createElement("span");
      date.textContent = formatCommentDate(comment.createdAt);
      meta.append(author, date);

      const text = document.createElement("p");
      text.textContent = comment.text;
      card.append(meta, text);
      els.commentList.appendChild(card);
    });
  }

  els.commentForm.classList.toggle("hidden", !state.isDemo);
  if (state.isDemo && !els.commentAuthor.value) {
    els.commentAuthor.value = localStorage.getItem(DEMO_AUTHOR_KEY) || "";
  }
}

async function submitComment(event) {
  event.preventDefault();
  if (!state.isDemo) return;

  const selected = getSelected();
  const author = els.commentAuthor.value.trim();
  const text = els.commentText.value.trim();

  els.commentFormError.classList.add("hidden");
  if (!selected) {
    showCommentFormError("Выберите инициативу.");
    return;
  }
  if (!author) {
    showCommentFormError("Укажите имя.");
    return;
  }
  if (!text) {
    showCommentFormError("Введите комментарий.");
    return;
  }

  els.sendCommentBtn.disabled = true;
  try {
    const response = await apiRequest("comments", {
      method: "POST",
      body: JSON.stringify({
        initiativeId: selected.id,
        author,
        text,
      }),
    });
    localStorage.setItem(DEMO_AUTHOR_KEY, author);
    state.comments = normalizeComments(response.comments || [...state.comments, response.comment]);
    state.unreadCount = Number(response.unreadCount) || state.unreadCount;
    els.commentText.value = "";
    renderInspector();
  } catch (error) {
    showCommentFormError(error.message || "Не удалось отправить комментарий.");
  } finally {
    els.sendCommentBtn.disabled = false;
  }
}

function showCommentFormError(message) {
  els.commentFormError.textContent = message;
  els.commentFormError.classList.remove("hidden");
}

async function loadComments({ silent = false } = {}) {
  try {
    const response = await apiRequest("comments");
    state.comments = normalizeComments(response.comments || []);
    state.unreadCount = Number(response.unreadCount) || 0;
    renderNotifications();
    if (!state.inspectorCollapsed && getSelected()) renderInitiativeComments(getSelected());
  } catch (error) {
    if (!silent) console.warn("Could not load comments", error);
    if (!silent && error.status === 401) showLogin("Сессия завершена. Войдите снова.");
  }
}

function startCommentsPolling() {
  window.clearTimeout(commentsPollTimer);
  if (state.isDemo) return;

  commentsPollTimer = window.setTimeout(async function pollComments() {
    await loadComments({ silent: true });
    commentsPollTimer = window.setTimeout(pollComments, COMMENTS_POLL_MS);
  }, COMMENTS_POLL_MS);
}

async function toggleNotificationMenu() {
  if (state.isDemo) return;
  const shouldOpen = els.notificationMenu.hidden;
  els.notificationMenu.hidden = !shouldOpen;
  els.notificationButton.setAttribute("aria-expanded", String(shouldOpen));

  if (shouldOpen) {
    renderNotifications();
    if (state.unreadCount > 0) await markCommentsRead();
  }
}

function closeNotificationMenu() {
  els.notificationMenu.hidden = true;
  els.notificationButton.setAttribute("aria-expanded", "false");
}

function renderNotifications() {
  if (state.isDemo) return;
  const unread = state.unreadCount;
  els.notificationBadge.textContent = unread > 99 ? "99+" : String(unread);
  els.notificationBadge.classList.toggle("hidden", unread <= 0);
  els.notificationSummary.textContent = unread > 0 ? `${unread} новых` : `${state.comments.length} всего`;
  els.notificationList.innerHTML = "";

  if (!state.comments.length) {
    const empty = document.createElement("div");
    empty.className = "notification-empty";
    empty.textContent = "Комментариев пока нет.";
    els.notificationList.appendChild(empty);
    return;
  }

  const sorted = [...state.comments].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  sorted.forEach((comment) => {
    const item = document.createElement("button");
    item.className = "notification-item";
    item.type = "button";

    const title = document.createElement("strong");
    title.textContent = getInitiativeTitle(comment.initiativeId);
    const meta = document.createElement("span");
    meta.textContent = `${comment.author} · ${formatCommentDate(comment.createdAt)}`;
    const text = document.createElement("p");
    text.textContent = comment.text;

    item.append(title, meta, text);
    item.addEventListener("click", () => {
      state.commentsCollapsed = false;
      activateInitiative(comment.initiativeId);
      closeNotificationMenu();
      if (getSelected()?.start) window.requestAnimationFrame(focusSelected);
    });
    els.notificationList.appendChild(item);
  });
}

async function markCommentsRead() {
  try {
    const response = await apiRequest("comments_read", { method: "POST" });
    state.comments = normalizeComments(response.comments || state.comments);
    state.unreadCount = 0;
    renderNotifications();
  } catch (error) {
    console.warn("Could not mark comments as read", error);
  }
}

function getCommentsForInitiative(initiativeId) {
  return state.comments
    .filter((comment) => comment.initiativeId === initiativeId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function getInitiativeTitle(initiativeId) {
  return state.initiatives.find((item) => item.id === initiativeId)?.title || "Инициатива удалена";
}

function formatCommentDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function onBarPointerDown(event) {
  if (state.isDemo) return;
  const bar = event.currentTarget;
  const item = state.initiatives.find((candidate) => candidate.id === bar.dataset.id);
  if (!item) return;
  event.preventDefault();
  const edge = event.target.dataset.edge;
  dragAction = {
    id: item.id,
    type: edge ? `resize-${edge}` : "move",
    startX: event.clientX,
    startY: event.clientY,
    originalStart: item.start,
    originalEnd: item.end,
    rowIds: getVisibleScheduled().map((row) => row.id),
    changed: false,
  };
  bar.setPointerCapture?.(event.pointerId);
}

function onPointerMove(event) {
  if (state.isDemo) return;
  if (!dragAction) return;
  const item = state.initiatives.find((candidate) => candidate.id === dragAction.id);
  if (!item) return;
  const deltaDays = Math.round((event.clientX - dragAction.startX) / dayWidth);
  let start = parseDate(dragAction.originalStart);
  let end = parseDate(dragAction.originalEnd);

  if (dragAction.type === "move") {
    start = addDays(start, deltaDays);
    end = addDays(end, deltaDays);
    if (start < timelineStart) {
      end = addDays(end, daysBetween(start, timelineStart));
      start = timelineStart;
    }
    if (end > timelineEnd) {
      start = addDays(start, -daysBetween(timelineEnd, end));
      end = timelineEnd;
    }
  }

  if (dragAction.type === "resize-left") {
    start = clampDate(addDays(start, deltaDays), timelineStart, addDays(end, -(minDuration - 1)));
  }

  if (dragAction.type === "resize-right") {
    end = clampDate(addDays(end, deltaDays), addDays(start, minDuration - 1), timelineEnd);
  }

  const nextStart = formatDate(start);
  const nextEnd = formatDate(end);
  if (item.start !== nextStart || item.end !== nextEnd) {
    item.start = nextStart;
    item.end = nextEnd;
    dragAction.changed = true;
    renderBars();
    if (!state.inspectorCollapsed && state.selectedId === item.id) renderInspector();
  }
}

function onPointerUp(event) {
  if (!dragAction) return;
  const id = dragAction.id;
  const changed = dragAction.changed;
  const type = dragAction.type;
  const rowChanged = type === "move" ? reorderFromPointer(id, dragAction, event.clientY) : false;
  dragAction = null;
  if (changed || rowChanged) {
    if (changed && rowChanged) commitChange("Изменены сроки и порядок");
    else if (changed) commitChange(type === "move" ? "Изменены сроки перетаскиванием" : "Изменена длительность");
    else commitChange("Изменен порядок инициатив");
    return;
  }

  if (type === "move") {
    activateInitiative(id);
  }
}

function reorderFromPointer(id, action, clientY) {
  if (!action.rowIds?.length) return false;
  const originalVisibleIndex = action.rowIds.indexOf(id);
  if (originalVisibleIndex < 0) return false;
  const verticalDelta = clientY - action.startY;
  if (Math.abs(verticalDelta) < 24) return false;

  const rowOffset = Math.round(verticalDelta / 58);
  const targetVisibleIndex = clampNumber(originalVisibleIndex + rowOffset, 0, action.rowIds.length - 1);
  if (targetVisibleIndex === originalVisibleIndex) return false;
  return moveInitiativeToVisibleIndex(id, targetVisibleIndex);
}

function moveInitiativeToVisibleIndex(id, targetVisibleIndex) {
  const currentIndex = state.initiatives.findIndex((item) => item.id === id);
  if (currentIndex < 0) return false;

  const [item] = state.initiatives.splice(currentIndex, 1);
  const visibleAfterRemoval = state.initiatives.filter((candidate) => candidate.start && candidate.end).filter(matchesFilters);
  const target = visibleAfterRemoval[targetVisibleIndex];

  let insertIndex;
  if (target) {
    insertIndex = state.initiatives.findIndex((candidate) => candidate.id === target.id);
  } else if (visibleAfterRemoval.length) {
    const lastVisible = visibleAfterRemoval[visibleAfterRemoval.length - 1];
    insertIndex = state.initiatives.findIndex((candidate) => candidate.id === lastVisible.id) + 1;
  } else {
    insertIndex = state.initiatives.length;
  }

  state.initiatives.splice(insertIndex, 0, item);
  return insertIndex !== currentIndex;
}

function onTimelineDragOver(event) {
  if (state.isDemo) return;
  if (!dragBacklogId) return;
  event.preventDefault();
  clearBacklogDropMarker();
  const guide = document.querySelector("#dropGuide");
  if (!guide) return;
  const x = clientXToTimelineX(event.clientX);
  guide.style.left = `${Math.max(getLabelWidth(), Math.min(getLabelWidth() + totalDays * dayWidth, x))}px`;
  guide.classList.add("visible");
}

function onTimelineDrop(event) {
  if (state.isDemo) return;
  if (!dragBacklogId) return;
  event.preventDefault();
  clearBacklogDropMarker();
  const item = state.initiatives.find((candidate) => candidate.id === dragBacklogId);
  if (!item) return;
  const date = xToDate(clientXToTimelineX(event.clientX));
  const duration = item.id.includes("banner") ? 35 : 42;
  item.start = formatDate(date);
  item.end = formatDate(clampDate(addDays(date, duration - 1), timelineStart, timelineEnd));
  item.status = "Планируется";
  dragBacklogId = null;
  clearDropGuide();
  commitChange("Инициатива запланирована из очереди");
}

function onBacklogDragOver(event) {
  if (state.isDemo) return;
  if (!dragBacklogId) return;
  const dragged = state.initiatives.find((item) => item.id === dragBacklogId);
  if (!dragged || dragged.start || dragged.end) return;

  const target = getBacklogDropTarget(event);
  if (!target) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";
  clearDropGuide();
  backlogDropTarget = target;
  renderBacklogDropMarker(target);
}

function onBacklogDragLeave(event) {
  if (state.isDemo) return;
  if (!dragBacklogId || els.backlogList.contains(event.relatedTarget)) return;
  backlogDropTarget = null;
  clearBacklogDropMarker();
}

function onBacklogDrop(event) {
  if (state.isDemo) return;
  if (!dragBacklogId) return;
  const dragged = state.initiatives.find((item) => item.id === dragBacklogId);
  if (!dragged || dragged.start || dragged.end) return;

  event.preventDefault();
  const target = backlogDropTarget || getBacklogDropTarget(event);
  const changed = reorderBacklogItem(dragBacklogId, target);
  dragBacklogId = null;
  backlogDropTarget = null;
  clearBacklogDropMarker();
  clearDropGuide();
  if (changed) commitChange("Изменен порядок бэклога");
  else renderBacklog();
}

function getBacklogDropTarget(event) {
  const items = [...els.backlogList.querySelectorAll(".backlog-item:not(.dragging)")];
  if (!items.length) return { targetId: null, position: "after" };

  for (const item of items) {
    const rect = item.getBoundingClientRect();
    if (event.clientY < rect.top || event.clientY > rect.bottom) continue;
    return {
      targetId: item.dataset.id,
      position: event.clientY < rect.top + rect.height / 2 ? "before" : "after",
    };
  }

  const first = items[0];
  const last = items[items.length - 1];
  if (event.clientY < first.getBoundingClientRect().top) return { targetId: first.dataset.id, position: "before" };
  return { targetId: last.dataset.id, position: "after" };
}

function renderBacklogDropMarker(target) {
  clearBacklogDropMarker();
  if (!target) return;

  const targetNode = target.targetId ? els.backlogList.querySelector(`.backlog-item[data-id="${cssEscape(target.targetId)}"]`) : null;
  if (targetNode) {
    targetNode.classList.add(target.position === "before" ? "drop-before" : "drop-after");
    return;
  }

  els.backlogList.classList.add("drop-empty");
}

function clearBacklogDropMarker() {
  els.backlogList.classList.remove("drop-empty");
  els.backlogList.querySelectorAll(".drop-before, .drop-after").forEach((item) => item.classList.remove("drop-before", "drop-after"));
}

function reorderBacklogItem(id, target) {
  if (!target) return false;
  const currentIndex = state.initiatives.findIndex((item) => item.id === id);
  if (currentIndex < 0) return false;

  const [item] = state.initiatives.splice(currentIndex, 1);
  let insertIndex = state.initiatives.length;

  if (target.targetId) {
    const targetIndex = state.initiatives.findIndex((candidate) => candidate.id === target.targetId);
    if (targetIndex >= 0) insertIndex = target.position === "before" ? targetIndex : targetIndex + 1;
  }

  state.initiatives.splice(insertIndex, 0, item);
  state.selectedId = id;
  state.inspectorCollapsed = false;
  return state.initiatives.findIndex((candidate) => candidate.id === id) !== currentIndex;
}

function clearDropGuide() {
  const guide = document.querySelector("#dropGuide");
  guide?.classList.remove("visible");
}

function updateDatesFromInspector() {
  if (state.isDemo) return;
  const selected = getSelected();
  if (!selected) return;
  const hasStart = Boolean(els.editStart.value);
  const hasEnd = Boolean(els.editEnd.value);
  if (!hasStart && !hasEnd) {
    selected.start = null;
    selected.end = null;
    selected.status = "Требует сроков";
    commitChange("Инициатива возвращена в бэклог");
    return;
  }
  if (!hasStart || !hasEnd) {
    renderInspector();
    return;
  }

  const start = parseDate(els.editStart.value);
  const end = parseDate(els.editEnd.value);
  if (start > end) {
    renderInspector();
    return;
  }
  selected.start = formatDate(clampDate(start, timelineStart, timelineEnd));
  selected.end = formatDate(clampDate(end, addDays(parseDate(selected.start), minDuration - 1), timelineEnd));
  if (selected.status === "Требует сроков") selected.status = "Планируется";
  commitChange("Изменены даты в инспекторе");
}

function updateTitleFromInspector() {
  if (state.isDemo) return;
  const selected = getSelected();
  if (!selected) return;
  const title = els.editTitle.value.trim();
  if (!title) {
    els.editTitle.value = selected.title;
    return;
  }
  if (title === selected.title) {
    els.editTitle.value = title;
    return;
  }
  updateSelected({ title }, "Изменено название");
}

function updateSelected(patch, note) {
  if (state.isDemo) return;
  const selected = getSelected();
  if (!selected) return;
  Object.assign(selected, patch);
  commitChange(note);
}

function addDependency() {
  if (state.isDemo) return;
  const selected = getSelected();
  if (!selected) return;
  const candidates = state.initiatives.filter((item) => item.id !== selected.id && !selected.dependencies?.includes(item.id));
  if (!candidates.length) return;
  const list = candidates.map((item, index) => `${index + 1}. ${item.title}`).join("\n");
  const answer = window.prompt(`Введите номер зависимости:\n${list}`);
  const index = Number(answer) - 1;
  if (!Number.isInteger(index) || !candidates[index]) return;
  selected.dependencies = selected.dependencies || [];
  selected.dependencies.push(candidates[index].id);
  commitChange("Добавлена зависимость");
}

function unscheduleSelected() {
  if (state.isDemo) return;
  const selected = getSelected();
  if (!selected) return;
  selected.start = null;
  selected.end = null;
  selected.status = "Требует сроков";
  commitChange("Инициатива возвращена в бэклог");
}

function focusSelected() {
  const selected = getSelected();
  if (!selected?.start) return;
  const left = daysBetween(timelineStart, parseDate(selected.start)) * dayWidth;
  els.ganttScroll.scrollTo({ left: Math.max(0, left - 140), behavior: "smooth" });
}

function exportPlan() {
  if (state.isDemo) return;
  const payload = {
    generatedAt: new Date().toISOString(),
    period: "Июнь-Q4 2026",
    initiatives: state.initiatives,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "mos-roadmap-q3-q4-2026.json";
  link.click();
  URL.revokeObjectURL(url);
}

async function importPlan(event) {
  if (state.isDemo) return;
  const [file] = event.target.files;
  event.target.value = "";
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    window.alert("Файл слишком большой. Максимальный размер — 2 МБ.");
    return;
  }

  try {
    const parsed = JSON.parse(await file.text());
    const source = Array.isArray(parsed) ? parsed : parsed?.initiatives;
    if (!Array.isArray(source)) throw new Error("В файле нет массива initiatives.");
    const imported = normalizeInitiatives(source, true);
    const ok = window.confirm(`Импортировать инициативы: ${imported.length}? Текущий план будет заменен.`);
    if (!ok) return;

    state.initiatives = imported;
    state.selectedId = null;
    state.inspectorCollapsed = true;
    history = [snapshot()];
    historyIndex = 0;
    persist();
    render();
  } catch (error) {
    window.alert(`Не удалось импортировать файл: ${error.message}`);
  }
}

function resetPlan() {
  if (state.isDemo) return;
  const ok = window.confirm("Сбросить план к исходной версии? Текущий план на сервере будет заменен.");
  if (!ok) return;
  state.initiatives = structuredClone(defaultInitiatives);
  state.selectedId = null;
  state.inspectorCollapsed = true;
  history = [snapshot()];
  historyIndex = 0;
  persist();
  render();
}

function updateUndoRedo() {
  if (state.isDemo) {
    els.undoBtn.disabled = true;
    els.redoBtn.disabled = true;
    return;
  }
  els.undoBtn.disabled = historyIndex <= 0;
  els.redoBtn.disabled = historyIndex >= history.length - 1;
}

function updateCounters() {
  const visible = getVisibleScheduled().length;
  els.totalCounter.textContent = `Всего инициатив: ${state.initiatives.length}`;
  els.shownCounter.textContent = `Показано: ${visible}`;
}

function getVisibleScheduled() {
  return state.initiatives.filter((item) => item.start && item.end).filter(matchesFilters);
}

function matchesFilters(item) {
  if (!state.filters.directions.has(item.direction)) return false;
  if (state.filters.hideDone && item.status === "Завершено") return false;
  if (state.filters.status !== "all" && item.status !== state.filters.status) return false;
  if (state.filters.quarter !== "all" && !itemInQuarter(item, state.filters.quarter)) return false;
  if (state.filters.search) {
    const haystack = `${item.title} ${item.direction} ${item.comment}`.toLowerCase();
    if (!haystack.includes(state.filters.search)) return false;
  }
  return true;
}

function itemInQuarter(item, quarter) {
  if (!item.start || !item.end) return quarter === "all";
  const start = parseDate(item.start);
  const end = parseDate(item.end);
  if (quarter === "Q2") return start <= parseDate("2026-06-30") && end >= parseDate("2026-06-01");
  if (quarter === "Q3") return start <= parseDate("2026-09-30") && end >= parseDate("2026-07-01");
  if (quarter === "Q4") return start <= parseDate("2026-12-31") && end >= parseDate("2026-10-01");
  return true;
}

function countByDirection() {
  return state.initiatives.reduce((acc, item) => {
    acc[item.direction] = (acc[item.direction] || 0) + 1;
    return acc;
  }, {});
}

function getSelected() {
  return state.initiatives.find((item) => item.id === state.selectedId);
}

function selectInitiative(id) {
  state.selectedId = id;
  state.inspectorCollapsed = false;
}

function getQuarterLabel(start, end) {
  const inQ3 = itemInQuarter({ start, end }, "Q3");
  const inQ4 = itemInQuarter({ start, end }, "Q4");
  const inQ2 = itemInQuarter({ start, end }, "Q2");
  if (inQ2 && inQ4) return "Q2-Q4 2026";
  if (inQ2 && inQ3) return "Q2-Q3 2026";
  if (inQ3 && inQ4) return "Q3-Q4 2026";
  if (inQ2) return "Q2 2026";
  if (inQ3) return "Q3 2026";
  if (inQ4) return "Q4 2026";
  return "Вне периода";
}

function getDayWidth() {
  return ZOOM_LEVELS[state.zoomIndex];
}

function getLabelWidth() {
  return 132;
}

function clientXToTimelineX(clientX) {
  const rect = els.timeline.getBoundingClientRect();
  return clientX - rect.left;
}

function xToDate(x) {
  const day = Math.round((x - getLabelWidth()) / dayWidth);
  return clampDate(addDays(timelineStart, day), timelineStart, timelineEnd);
}

function monthRanges() {
  return [
    ["Июнь", "2026-06-01", "2026-06-30"],
    ["Июль", "2026-07-01", "2026-07-31"],
    ["Август", "2026-08-01", "2026-08-31"],
    ["Сентябрь", "2026-09-01", "2026-09-30"],
    ["Октябрь", "2026-10-01", "2026-10-31"],
    ["Ноябрь", "2026-11-01", "2026-11-30"],
    ["Декабрь", "2026-12-01", "2026-12-31"],
  ].map(([label, start, end]) => ({ label, start: parseDate(start), end: parseDate(end) }));
}

function parseDate(value) {
  return new Date(`${value}T00:00:00`);
}

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function daysBetween(start, end) {
  return Math.round((stripTime(end) - stripTime(start)) / MS_DAY);
}

function stripTime(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function clampDate(date, min, max) {
  if (date < min) return new Date(min);
  if (date > max) return new Date(max);
  return new Date(date);
}

function clampNumber(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function cssEscape(value) {
  if (window.CSS?.escape) return window.CSS.escape(value);
  return String(value).replace(/["\\]/g, "\\$&");
}

function darken(hex) {
  const color = hex.replace("#", "");
  const rgb = [0, 2, 4].map((start) => parseInt(color.slice(start, start + 2), 16));
  return `rgb(${rgb.map((value) => Math.max(0, value - 42)).join(", ")})`;
}

function normalizeInitiatives(source, strict = false) {
  const statuses = new Set(["В работе", "Планируется", "Требует сроков", "Завершено"]);
  const usedIds = new Set();
  const idMap = new Map();

  const normalized = source.map((raw, index) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error(`Инициатива №${index + 1} имеет неверный формат.`);
    }
    const title = cleanText(raw.title, 120);
    if (!title) throw new Error(`У инициативы №${index + 1} нет названия.`);

    const originalId = cleanText(raw.id, 160) || `imported-${index + 1}`;
    let id = originalId;
    while (usedIds.has(id)) id = `${originalId}-${index + 1}`;
    usedIds.add(id);
    if (!idMap.has(originalId)) idMap.set(originalId, id);

    const hasStart = typeof raw.start === "string" && raw.start.length > 0;
    const hasEnd = typeof raw.end === "string" && raw.end.length > 0;
    let start = hasStart ? validPlanDate(raw.start) : null;
    let end = hasEnd ? validPlanDate(raw.end) : null;
    if ((hasStart && !start) || (hasEnd && !end) || (start && !end) || (!start && end) || (start && parseDate(start) > parseDate(end))) {
      if (strict) throw new Error(`У инициативы «${title}» некорректные даты.`);
      start = null;
      end = null;
    }

    return {
      id,
      title,
      direction: Object.hasOwn(directions, raw.direction) ? raw.direction : "МАКС и рекомендации",
      status: statuses.has(raw.status) ? raw.status : start && end ? "Планируется" : "Требует сроков",
      start,
      end,
      comment: cleanText(raw.comment, 10000),
      dependencies: Array.isArray(raw.dependencies) ? raw.dependencies.map((value) => cleanText(value, 160)).filter(Boolean) : [],
      history: Array.isArray(raw.history) ? raw.history.map((value) => cleanText(value, 500)).filter(Boolean).slice(0, 20) : [],
    };
  });

  normalized.forEach((item) => {
    item.dependencies = [...new Set(item.dependencies.map((id) => idMap.get(id)).filter((id) => id && id !== item.id))];
  });
  return normalized;
}

function normalizeComments(source) {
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

function validPlanDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = parseDate(value);
  if (Number.isNaN(date.getTime()) || formatDate(date) !== value) return null;
  if (date < timelineStart || date > timelineEnd) return null;
  return value;
}

function cleanText(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
