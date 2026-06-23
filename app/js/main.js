/* ============================================================
   GanttBRO v2 — точка входа: bootstrap + авторизация + сборка вида
   Оркестратор по HLD: main → state, main → timeline/bars.
   Грузит план, наполняет состояние (state.hydrate), монтирует сетку
   (U4/U5) и бары (U6). Drag/resize меняет даты в состоянии и
   сохраняется на сервере (дебаунс). Демо — read-only.
   Паттерны входа из legacy/app.js (init / login / openWorkspace /
   showLogin / configureAccessMode); сохранение — flushServerSave.
   Бэклог/инспектор/режимы/конфликты — в следующих юнитах.
   ============================================================ */

import { apiRequest } from "./api.js";
import {
  renderTimeline,
  dateToX,
  xToDate,
  ZOOM_LEVELS,
  DEFAULT_ZOOM_INDEX,
} from "./timeline.js";
import { renderBars, reorderScheduled } from "./bars.js";
import { renderBacklog, enableTimelineDrop, setPriorityAndOrder } from "./backlog.js";
import {
  renderInspector,
  wireAddDialog,
  pushHistory,
  historyStamp,
  quarterCaption,
} from "./inspector.js";
import {
  attachContextMenu,
  openContextMenu,
  removeInitiative,
  unscheduleInitiative,
} from "./contextmenu.js";
import { parseImport, buildExport, emptyPlan, exportFilename } from "./importexport.js";
import {
  renderTeamsManager,
  wireTeamsDialog,
  addTeam,
  renameTeam,
  setTeamColor,
  moveTeam,
  removeTeam,
  assignTeam,
} from "./teams.js";
import { renderLanes } from "./lanes.js";
import { renderModeSwitch, readMode, writeMode } from "./viewmodes.js";
import { conflictMemberIds, addConflict, removeConflict } from "./conflicts.js";
import {
  renderNotifications,
  refreshCommentList,
  readDemoAuthor,
  saveDemoAuthor,
  COMMENTS_POLL_MS,
} from "./comments.js";
import { normalizeComments } from "./model.js";
import { state as model, hydrate, toPlan } from "./state.js";

const isDemoRoute = new URLSearchParams(window.location.search).get("demo") === "1";

const els = {
  // Экран входа
  authScreen: document.querySelector("#authScreen"),
  loginForm: document.querySelector("#loginForm"),
  authEyebrow: document.querySelector("#authEyebrow"),
  authTitle: document.querySelector("#authTitle"),
  authDescription: document.querySelector("#authDescription"),
  usernameField: document.querySelector("#usernameField"),
  loginUsername: document.querySelector("#loginUsername"),
  loginPassword: document.querySelector("#loginPassword"),
  loginError: document.querySelector("#loginError"),
  loginBtn: document.querySelector("#loginBtn"),
  // Рабочее пространство
  appShell: document.querySelector("#appShell"),
  workspace: document.querySelector("#workspace"),
  collapseSidebar: document.querySelector("#collapseSidebar"),
  timeline: document.querySelector("#timeline"),
  ganttScroll: document.querySelector("#ganttScroll"),
  backlogScroll: document.querySelector("#backlogScroll"),
  backlogCount: document.querySelector("#backlogCount"),
  inspector: document.querySelector("#inspector"),
  addInitiativeBtn: document.querySelector("#addInitiativeBtn"),
  // Диалог добавления
  initiativeDialog: document.querySelector("#initiativeDialog"),
  initiativeForm: document.querySelector("#initiativeForm"),
  closeInitiativeDialog: document.querySelector("#closeInitiativeDialog"),
  cancelInitiativeBtn: document.querySelector("#cancelInitiativeBtn"),
  newTitle: document.querySelector("#newTitle"),
  newTeam: document.querySelector("#newTeam"),
  newStart: document.querySelector("#newStart"),
  newEnd: document.querySelector("#newEnd"),
  newComment: document.querySelector("#newComment"),
  initiativeFormError: document.querySelector("#initiativeFormError"),
  modeSwitch: document.querySelector("#modeSwitch"),
  // Масштаб диаграммы (zoom)
  zoomOutBtn: document.querySelector("#zoomOutBtn"),
  zoomInBtn: document.querySelector("#zoomInBtn"),
  zoomValue: document.querySelector("#zoomValue"),
  // Данные плана (импорт/экспорт/сброс) — бургер-меню
  dataBtn: document.querySelector("#dataBtn"),
  importFile: document.querySelector("#importFile"),
  // Диалог команд
  teamsBtn: document.querySelector("#teamsBtn"),
  teamsDialog: document.querySelector("#teamsDialog"),
  teamsList: document.querySelector("#teamsList"),
  addTeamBtn: document.querySelector("#addTeamBtn"),
  doneTeamsBtn: document.querySelector("#doneTeamsBtn"),
  closeTeamsDialog: document.querySelector("#closeTeamsDialog"),
  saveState: document.querySelector("#saveState"),
  saveStateText: document.querySelector("#saveStateText"),
  userAvatar: document.querySelector("#userAvatar"),
  userName: document.querySelector("#userName"),
  logoutBtn: document.querySelector("#logoutBtn"),
  // Колокольчик уведомлений (комментарии) — только обычный вход
  notifWrap: document.querySelector("#notifWrap"),
  notificationBtn: document.querySelector("#notificationBtn"),
  notificationBadge: document.querySelector("#notificationBadge"),
  notificationMenu: document.querySelector("#notificationMenu"),
  notificationSummary: document.querySelector("#notificationSummary"),
  notificationList: document.querySelector("#notificationList"),
};

// Сессия/UI. Данные плана живут в модуле state.js (`model`).
const state = {
  isDemo: isDemoRoute,
  username: "",
  sidebarCollapsed: isDemoRoute,
  zoomIndex: DEFAULT_ZOOM_INDEX, // уровень масштаба таймлайна
  comments: [], // серверный тред (U15) — отдельно от плана
  unreadCount: 0,
};

let view = null; // результат renderTimeline (dayWidth/labelWidth/…)
let saveTimer = null;
let commentsPollTimer = null;

init();

async function init() {
  configureAccessMode();
  bindEvents();
  renderSidebarState();
  try {
    const session = await apiRequest(state.isDemo ? "demo_session" : "session");
    if (session.authenticated) {
      await openWorkspace(session.username);
    } else {
      showLogin();
    }
  } catch (error) {
    showLogin(getConnectionErrorMessage(error));
  }
}

function configureAccessMode() {
  document.body.classList.toggle("demo-mode", state.isDemo);
  els.authEyebrow.textContent = state.isDemo ? "GanttBRO · демо" : "GanttBRO";
  els.authTitle.textContent = state.isDemo
    ? "Просмотр плана команды"
    : "Вход в рабочее пространство";
  els.authDescription.textContent = state.isDemo
    ? "Введите пароль, чтобы открыть план в режиме просмотра."
    : "План хранится на сервере и доступен с любого браузера после входа.";
  els.usernameField.classList.toggle("hidden", state.isDemo);
  els.loginUsername.required = !state.isDemo;
  els.loginUsername.tabIndex = state.isDemo ? -1 : 0;
  els.loginBtn.textContent = state.isDemo ? "Открыть план" : "Войти";
}

function bindEvents() {
  els.loginForm.addEventListener("submit", login);
  els.logoutBtn.addEventListener("click", logout);
  els.collapseSidebar.addEventListener("click", toggleSidebar);
  wireAddDialog(
    {
      dialog: els.initiativeDialog,
      form: els.initiativeForm,
      openBtn: els.addInitiativeBtn,
      closeBtn: els.closeInitiativeDialog,
      cancelBtn: els.cancelInitiativeBtn,
      title: els.newTitle,
      team: els.newTeam,
      start: els.newStart,
      end: els.newEnd,
      comment: els.newComment,
      error: els.initiativeFormError,
    },
    {
      isDemo: state.isDemo,
      getTeams: () => model.teams,
      onCreate: addInitiative,
    }
  );
  wireTeamsDialog(
    {
      dialog: els.teamsDialog,
      openBtn: els.teamsBtn,
      closeBtn: els.closeTeamsDialog,
      doneBtn: els.doneTeamsBtn,
      addBtn: els.addTeamBtn,
      list: els.teamsList,
    },
    {
      isDemo: state.isDemo,
      render: drawTeamsManager,
      onAdd: addTeamAction,
    }
  );
  // Данные плана (U14) — импорт/экспорт/сброс; в демо кнопка скрыта.
  els.dataBtn.addEventListener("click", openDataMenu);
  els.importFile.addEventListener("change", handleImportFile);
  // Масштаб диаграммы (zoom in / out)
  els.zoomOutBtn.addEventListener("click", () => changeZoom(-1));
  els.zoomInBtn.addEventListener("click", () => changeZoom(+1));
}

// ============================================================
// Масштаб диаграммы (zoom). Меняем dayWidth (ZOOM_LEVELS), сохраняя дату
// под центром вьюпорта, и перерисовываем вид.
// ============================================================

function changeZoom(direction) {
  const next = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, state.zoomIndex + direction));
  if (next === state.zoomIndex || !view) return;

  // Дата под центром вьюпорта — чтобы зум не «убегал».
  const centerX = els.ganttScroll.scrollLeft + els.ganttScroll.clientWidth / 2;
  const centerDate = xToDate(centerX, view.dayWidth, view.labelWidth);

  state.zoomIndex = next;
  renderWorkspace();

  const newCenterX = dateToX(centerDate, view.dayWidth, view.labelWidth);
  els.ganttScroll.scrollLeft = Math.max(0, newCenterX - els.ganttScroll.clientWidth / 2);
  renderZoomState();
}

function renderZoomState() {
  const percent = Math.round((ZOOM_LEVELS[state.zoomIndex] / ZOOM_LEVELS[DEFAULT_ZOOM_INDEX]) * 100);
  els.zoomValue.textContent = `${percent}%`;
  els.zoomOutBtn.disabled = state.zoomIndex === 0;
  els.zoomInBtn.disabled = state.zoomIndex === ZOOM_LEVELS.length - 1;
}

// ============================================================
// Импорт / экспорт / сброс (U14, R26–R28). Демо — всё отключено.
// ============================================================

function openDataMenu() {
  if (state.isDemo) return;
  const rect = els.dataBtn.getBoundingClientRect();
  openContextMenu(rect.right, rect.bottom + 4, [
    { label: "Импорт плана…", onClick: () => els.importFile.click() },
    { label: "Экспорт плана", onClick: exportPlanAction },
    { label: "Сбросить план", danger: true, onClick: resetPlanAction },
  ]);
}

function exportPlanAction() {
  if (state.isDemo) return;
  const payload = buildExport(
    { initiatives: model.initiatives, teams: model.teams },
    { generatedAt: new Date().toISOString() }
  );
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = exportFilename();
  link.click();
  URL.revokeObjectURL(url);
  setSaveState("План экспортирован");
}

async function handleImportFile(event) {
  const [file] = event.target.files || [];
  event.target.value = ""; // позволить повторный выбор того же файла
  if (state.isDemo || !file) return;
  try {
    const text = await file.text();
    const plan = parseImport(text);
    const count = plan.initiatives.length;
    if (!window.confirm(`Импортировать ${count} инициатив(ы)? Текущий план будет заменён.`)) return;
    applyImportedPlan(plan);
    setSaveState("План импортирован");
  } catch (error) {
    window.alert(`Не удалось импортировать: ${error.message}`);
  }
}

function resetPlanAction() {
  if (state.isDemo) return;
  if (!window.confirm("Сбросить план? Все инициативы и команды будут удалены.")) return;
  applyImportedPlan(emptyPlan());
  setSaveState("План сброшен");
}

// Заменить план (импорт/сброс): обновить состояние, перерисовать, сохранить.
function applyImportedPlan(plan) {
  model.initiatives = plan.initiatives;
  model.teams = plan.teams;
  model.selectedId = null;
  renderWorkspace({ scrollToToday: true });
  scheduleSave();
}

// --- Менеджер команд (U11) ---
function drawTeamsManager() {
  renderTeamsManager(
    els.teamsList,
    { teams: model.teams },
    {
      onRename: (id, name) => applyTeams(renameTeam(model.teams, id, name)),
      onColor: (id, color) => applyTeams(setTeamColor(model.teams, id, color)),
      onMove: (id, dir) => applyTeams(moveTeam(model.teams, id, dir)),
      onRemove: (id) => {
        const next = removeTeam(model.teams, model.initiatives, id);
        model.initiatives = next.initiatives;
        applyTeams(next.teams);
      },
    }
  );
}

function addTeamAction() {
  if (state.isDemo) return;
  applyTeams(addTeam(model.teams, { id: `team-${Date.now()}` }));
}

// Применить новый список команд: персист, перерисовка менеджера и вида.
function applyTeams(teams) {
  if (state.isDemo) return;
  model.teams = teams;
  drawTeamsManager();
  drawInspector();
  drawBacklog();
  drawTimelineBody();
  scheduleSave();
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
  closeNotifMenu();
  state.comments = [];
  state.unreadCount = 0;
  try {
    await apiRequest(state.isDemo ? "demo_logout" : "logout", { method: "POST" });
  } catch (error) {
    console.warn("Не удалось закрыть сессию", error);
  }
  state.username = "";
  showLogin();
}

async function openWorkspace(username) {
  const response = await apiRequest(state.isDemo ? "demo_plan" : "plan");
  hydrate(response, { isDemo: state.isDemo });
  model.mode = readMode(state.isDemo); // демо → load принудительно

  state.username = username;
  els.userName.textContent = username;
  els.userAvatar.textContent = initials(username);
  els.logoutBtn.textContent = state.isDemo ? "Закрыть" : "Выйти";

  els.authScreen.classList.add("hidden");
  els.authScreen.hidden = true;
  els.appShell.classList.remove("hidden");
  els.appShell.hidden = false;
  els.appShell.classList.toggle("is-demo", state.isDemo);

  wireDrops();
  wireContextMenus();
  drawModeSwitch();
  renderZoomState();
  renderWorkspace({ scrollToToday: true });

  if (state.isDemo) setSaveState("Демо · только просмотр");
  else if (!model.initiatives.length) setSaveState("План пуст");
  else setSaveState("План загружен");

  // Комментарии (U15): колокольчик — только обычный вход; тред грузим в
  // обоих режимах (демо пишет, владелец читает); polling — только не-демо.
  els.notifWrap.hidden = state.isDemo;
  wireNotifications();
  loadComments();
  startCommentsPolling();
}

function showLogin(message = "") {
  els.appShell.classList.add("hidden");
  els.appShell.hidden = true;
  els.authScreen.classList.remove("hidden");
  els.authScreen.hidden = false;
  els.loginError.textContent = message;
  els.loginError.classList.toggle("hidden", !message);
  window.setTimeout(
    () => (state.isDemo ? els.loginPassword : els.loginUsername).focus(),
    0
  );
}

function renderWorkspace({ scrollToToday = false } = {}) {
  // U4/U5: сетка + праздники. U6/U12: бары/дорожки. U8: бэклог. U9: инспектор.
  view = renderTimeline(els.timeline, { dayWidth: ZOOM_LEVELS[state.zoomIndex] });
  drawTimelineBody();
  drawBacklog();
  drawInspector();
  renderInspectorState();
  if (scrollToToday) {
    els.ganttScroll.scrollLeft =
      view.todayX != null ? Math.max(0, view.todayX - view.labelWidth - 40) : 0;
  }
}

function selectInitiative(id) {
  model.selectedId = id;
  renderInspectorState();
  drawTimelineBody();
  drawBacklog();
  drawInspector();
}

// Крестик инспектора: снять выделение и скрыть панель (поведение legacy).
function closeInspector() {
  model.selectedId = null;
  renderInspectorState();
  drawTimelineBody();
  drawBacklog();
  drawInspector();
}

// Инспектор виден только когда выбрана инициатива (открывается по клику).
function renderInspectorState() {
  els.workspace.classList.toggle("inspector-collapsed", !model.selectedId);
}

// Живое обновление дат/квартала в инспекторе при перетаскивании бара.
function updateInspectorDates(id, dates) {
  if (id !== model.selectedId) return;
  const startEl = els.inspector.querySelector(".js-insp-start");
  const endEl = els.inspector.querySelector(".js-insp-end");
  const quarterEl = els.inspector.querySelector(".js-insp-quarter");
  if (startEl) startEl.value = dates.start || "";
  if (endEl) endEl.value = dates.end || "";
  if (quarterEl) quarterEl.textContent = quarterCaption(dates.start);
}

// Тело таймлайна по режиму: «Загрузка» — плоские бары, «Команды» — дорожки.
function drawTimelineBody() {
  if (model.mode === "teams" && !state.isDemo) drawLanes();
  else drawBars();
}

function drawLanes() {
  renderLanes(
    els.timeline,
    {
      initiatives: model.initiatives,
      teams: model.teams,
      selectedId: model.selectedId,
      isDemo: state.isDemo,
      conflictIds: conflictMemberIds(model.initiatives),
      dayWidth: view.dayWidth,
      labelWidth: view.labelWidth,
    },
    {
      onSelect: selectInitiative,
      onChange: () => setSaveState("Изменено…"),
      onCommit: () => {
        drawTimelineBody();
        drawInspector(); // синхронизировать даты/квартал после перетаскивания
        scheduleSave();
      },
      onReassign: (id, teamId) => {
        model.initiatives = assignTeam(model.initiatives, id, teamId);
        drawTimelineBody();
        drawInspector();
        scheduleSave();
      },
    }
  );
}

// Переключатель режимов (скрыт в демо).
function drawModeSwitch() {
  if (state.isDemo) return;
  renderModeSwitch(els.modeSwitch, { mode: model.mode }, setMode);
}

function setMode(mode) {
  model.mode = mode;
  writeMode(mode, state.isDemo);
  drawModeSwitch();
  drawTimelineBody();
}

function drawBars() {
  renderBars(
    els.timeline,
    {
      initiatives: model.initiatives,
      selectedId: model.selectedId,
      isDemo: state.isDemo,
      conflictIds: conflictMemberIds(model.initiatives),
      dayWidth: view.dayWidth,
      labelWidth: view.labelWidth,
    },
    {
      onSelect: selectInitiative,
      onChange: (id, dates) => {
        setSaveState("Изменено…");
        updateInspectorDates(id, dates); // живые даты в инспекторе при drag
      },
      onCommit: () => {
        drawInspector(); // синхронизировать даты/квартал после перетаскивания
        scheduleSave();
      },
      onReorder: (id, toIndex) => {
        model.initiatives = reorderScheduled(model.initiatives, id, toIndex);
        drawBars();
        drawInspector();
        scheduleSave();
      },
    }
  );
}

function drawBacklog() {
  renderBacklog(
    els.backlogScroll,
    {
      initiatives: model.initiatives,
      selectedId: model.selectedId,
      isDemo: state.isDemo,
      countEl: els.backlogCount,
    },
    {
      onSelect: selectInitiative,
      onReorder: (id, priority, beforeId) => {
        model.initiatives = setPriorityAndOrder(model.initiatives, id, priority, beforeId);
        drawBacklog();
        scheduleSave();
      },
    }
  );
}

function drawInspector() {
  renderInspector(
    els.inspector,
    {
      selected: model.initiatives.find((it) => it.id === model.selectedId) || null,
      teams: model.teams,
      initiatives: model.initiatives,
      isDemo: state.isDemo,
      comments: state.comments,
      demoAuthor: state.isDemo ? readDemoAuthor() : "",
    },
    {
      onEdit: editSelected,
      onUnschedule: unscheduleSelected,
      onFocus: focusSelected,
      onAddDependency: addDependency,
      onRemoveDependency: removeDependency,
      onAddConflict: addConflictToSelected,
      onRemoveConflict: removeConflictMember,
      onLeaveConflict: () => removeConflictMember(model.selectedId),
      onSubmitComment: submitComment,
      onClose: closeInspector,
    }
  );
}

// Правка поля выбранной инициативы: патч + запись в историю + перерисовка.
function editSelected(patch, note) {
  if (state.isDemo) return;
  const item = model.initiatives.find((it) => it.id === model.selectedId);
  if (!item) return;
  Object.assign(item, patch);
  item.history = pushHistory(item.history, note, historyStamp());
  drawInspector();
  drawTimelineBody();
  drawBacklog();
  scheduleSave();
}

// Кнопка инспектора «Вернуть в бэклог» — на выбранной инициативе.
function unscheduleSelected() {
  if (model.selectedId) contextUnschedule(model.selectedId);
}

// Вернуть инициативу в бэклог по id (контекстное меню / инспектор).
function contextUnschedule(id) {
  if (state.isDemo) return;
  const target = model.initiatives.find((it) => it.id === id);
  if (!target || !target.start) return;
  model.initiatives = unscheduleInitiative(model.initiatives, id);
  const item = model.initiatives.find((it) => it.id === id);
  item.history = pushHistory(item.history, "Возвращена в бэклог", historyStamp());
  drawInspector();
  drawTimelineBody();
  drawBacklog();
  scheduleSave();
}

// Удалить инициативу из плана полностью (с подтверждением).
function contextDelete(id) {
  if (state.isDemo) return;
  const item = model.initiatives.find((it) => it.id === id);
  if (!item) return;
  if (!window.confirm(`Удалить инициативу «${item.title}»? Действие необратимо.`)) return;
  model.initiatives = removeInitiative(model.initiatives, id);
  if (model.selectedId === id) model.selectedId = null;
  renderInspectorState();
  drawInspector();
  drawTimelineBody();
  drawBacklog();
  scheduleSave();
}

// Контекстное меню (правый клик): бар — вернуть/удалить, бэклог — удалить.
let contextWired = false;
function wireContextMenus() {
  if (contextWired || state.isDemo) return;
  contextWired = true;
  attachContextMenu(els.timeline, {
    resolve: (id) => {
      const item = model.initiatives.find((it) => it.id === id);
      if (!item) return null;
      return [
        { label: "Вернуть в бэклог", disabled: !item.start, onClick: () => contextUnschedule(id) },
        { label: "Удалить", danger: true, onClick: () => contextDelete(id) },
      ];
    },
  });
  attachContextMenu(els.backlogScroll, {
    resolve: (id) => {
      const item = model.initiatives.find((it) => it.id === id);
      if (!item) return null;
      return [{ label: "Удалить", danger: true, onClick: () => contextDelete(id) }];
    },
  });
}

function focusSelected() {
  const item = model.initiatives.find((it) => it.id === model.selectedId);
  if (!item?.start || !view) return;
  const left = dateToX(item.start, view.dayWidth, view.labelWidth);
  els.ganttScroll.scrollTo({ left: Math.max(0, left - 140), behavior: "smooth" });
}

// Зависимости переносятся «как есть» (R16): простой prompt-выбор из v1.
function addDependency() {
  if (state.isDemo) return;
  const item = model.initiatives.find((it) => it.id === model.selectedId);
  if (!item) return;
  const candidates = model.initiatives.filter(
    (it) => it.id !== item.id && !(item.dependencies || []).includes(it.id)
  );
  if (!candidates.length) return;
  const list = candidates.map((it, i) => `${i + 1}. ${it.title}`).join("\n");
  const answer = window.prompt(`Введите номер зависимости:\n${list}`);
  const index = Number(answer) - 1;
  if (!Number.isInteger(index) || !candidates[index]) return;
  item.dependencies = [...(item.dependencies || []), candidates[index].id];
  item.history = pushHistory(item.history, "Добавлена зависимость", historyStamp());
  drawInspector();
  scheduleSave();
}

function removeDependency(depId) {
  if (state.isDemo) return;
  const item = model.initiatives.find((it) => it.id === model.selectedId);
  if (!item) return;
  item.dependencies = (item.dependencies || []).filter((id) => id !== depId);
  item.history = pushHistory(item.history, "Удалена зависимость", historyStamp());
  drawInspector();
  scheduleSave();
}

// Конфликт-группа (U13): добавить конкурента к выбранной (prompt-выбор).
function addConflictToSelected() {
  if (state.isDemo) return;
  const item = model.initiatives.find((it) => it.id === model.selectedId);
  if (!item) return;
  const candidates = model.initiatives.filter(
    (it) => it.id !== item.id && (!item.conflictGroup || it.conflictGroup !== item.conflictGroup)
  );
  if (!candidates.length) return;
  const listText = candidates.map((it, i) => `${i + 1}. ${it.title}`).join("\n");
  const answer = window.prompt(`Конфликт с какой инициативой?\n${listText}`);
  const index = Number(answer) - 1;
  if (!Number.isInteger(index) || !candidates[index]) return;
  model.initiatives = addConflict(
    model.initiatives,
    item.id,
    candidates[index].id,
    () => `cg-${Date.now()}`
  );
  drawInspector();
  drawTimelineBody();
  scheduleSave();
}

// Убрать инициативу из конфликт-группы (распад при <2).
function removeConflictMember(id) {
  if (state.isDemo || !id) return;
  model.initiatives = removeConflict(model.initiatives, id);
  drawInspector();
  drawTimelineBody();
  scheduleSave();
}

// Создание инициативы из диалога: добавить в план, выбрать, сохранить.
function addInitiative(item) {
  if (state.isDemo) return;
  model.initiatives.push(item);
  selectInitiative(item.id);
  scheduleSave();
}

// Таймлайн как drop-цель для карточек бэклога (планирование из очереди).
let dropWired = false;
function wireDrops() {
  if (dropWired || state.isDemo) return;
  dropWired = true;
  enableTimelineDrop(els.timeline, {
    getView: () => view,
    onSchedule: (id, dates) => {
      const item = model.initiatives.find((it) => it.id === id);
      if (!item) return;
      Object.assign(item, dates);
      drawTimelineBody();
      drawBacklog();
      scheduleSave();
    },
  });
}

// Дебаунс-сохранение плана на сервер (включая teams). Демо — read-only.
function scheduleSave() {
  if (state.isDemo) return;
  window.clearTimeout(saveTimer);
  setSaveState("Сохраняю…");
  saveTimer = window.setTimeout(flushSave, 400);
}

async function flushSave() {
  if (state.isDemo) return;
  try {
    await apiRequest("plan", { method: "POST", body: JSON.stringify(toPlan()) });
    setSaveState("Сохранено");
  } catch (error) {
    setSaveState("Ошибка сохранения");
    if (error.status === 401) showLogin("Сессия завершена. Войдите снова.");
  }
}

// ============================================================
// Комментарии (U15, R15) — серверный тред + колокольчик уведомлений
// ============================================================

// Загрузить тред с сервера. Доступен и в демо (require_comment_access).
// silent — фоновый poll (без логов/редиректа на экран входа).
async function loadComments({ silent = false } = {}) {
  try {
    const response = await apiRequest("comments");
    state.comments = normalizeComments(response.comments || []);
    state.unreadCount = Number(response.unreadCount) || 0;
    if (!state.isDemo) drawNotifications();
    refreshCommentList(els.inspector, {
      selected: model.initiatives.find((it) => it.id === model.selectedId) || null,
      comments: state.comments,
    });
  } catch (error) {
    if (!silent) {
      console.warn("Не удалось загрузить комментарии", error);
      if (error.status === 401) showLogin("Сессия завершена. Войдите снова.");
    }
  }
}

// Периодический опрос (паттерн legacy). В демо не запускается.
function startCommentsPolling() {
  window.clearTimeout(commentsPollTimer);
  if (state.isDemo) return;
  commentsPollTimer = window.setTimeout(async function poll() {
    await loadComments({ silent: true });
    commentsPollTimer = window.setTimeout(poll, COMMENTS_POLL_MS);
  }, COMMENTS_POLL_MS);
}

// Отправка комментария из формы инспектора (демо). Бросает на ошибке —
// форма (comments.js) покажет сообщение; на успехе перерисовываем тред.
async function submitComment(author, text) {
  const item = model.initiatives.find((it) => it.id === model.selectedId);
  if (!item) throw new Error("Выберите инициативу.");
  const response = await apiRequest("comments", {
    method: "POST",
    body: JSON.stringify({ initiativeId: item.id, author, text }),
  });
  saveDemoAuthor(author);
  state.comments = normalizeComments(
    response.comments || [...state.comments, response.comment]
  );
  state.unreadCount = Number(response.unreadCount) || state.unreadCount;
  drawInspector(); // тред обновится, поле текста очистится, имя — из localStorage
}

// Перерисовать дропдаун уведомлений (только обычный вход).
function drawNotifications() {
  if (state.isDemo) return;
  renderNotifications(
    {
      badge: els.notificationBadge,
      summary: els.notificationSummary,
      list: els.notificationList,
    },
    {
      comments: state.comments,
      unreadCount: state.unreadCount,
      titleOf: (id) =>
        model.initiatives.find((it) => it.id === id)?.title || "Инициатива удалена",
    },
    { onJump: jumpToComment }
  );
}

// Клик по уведомлению: выбрать инициативу, прокрутить к бару, закрыть меню.
function jumpToComment(initiativeId) {
  closeNotifMenu();
  selectInitiative(initiativeId);
  const item = model.initiatives.find((it) => it.id === initiativeId);
  if (item?.start) window.requestAnimationFrame(focusSelected);
}

let notifWired = false;
function wireNotifications() {
  if (notifWired || state.isDemo) return;
  notifWired = true;
  els.notificationBtn.addEventListener("click", toggleNotifMenu);
  document.addEventListener("click", (event) => {
    if (els.notificationMenu.hidden) return;
    if (!els.notifWrap.contains(event.target)) closeNotifMenu();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeNotifMenu();
  });
}

async function toggleNotifMenu(event) {
  event.stopPropagation();
  const open = els.notificationMenu.hidden;
  els.notificationMenu.hidden = !open;
  els.notificationBtn.setAttribute("aria-expanded", String(open));
  if (open) {
    drawNotifications();
    if (state.unreadCount > 0) await markCommentsRead();
  }
}

function closeNotifMenu() {
  els.notificationMenu.hidden = true;
  els.notificationBtn.setAttribute("aria-expanded", "false");
}

// Пометить тред прочитанным (обнуляет бейдж на сервере и в состоянии).
async function markCommentsRead() {
  try {
    const response = await apiRequest("comments_read", { method: "POST" });
    state.comments = normalizeComments(response.comments || state.comments);
    state.unreadCount = 0;
    drawNotifications();
  } catch (error) {
    console.warn("Не удалось отметить комментарии прочитанными", error);
  }
}

function toggleSidebar() {
  state.sidebarCollapsed = !state.sidebarCollapsed;
  renderSidebarState();
}

function renderSidebarState() {
  const expanded = !state.sidebarCollapsed;
  els.workspace.classList.toggle("sidebar-collapsed", state.sidebarCollapsed);
  els.collapseSidebar.setAttribute("aria-expanded", String(expanded));
  els.collapseSidebar.setAttribute(
    "aria-label",
    expanded ? "Свернуть панель" : "Развернуть панель"
  );
  els.collapseSidebar.title = expanded ? "Свернуть панель" : "Развернуть панель";
}

function setSaveState(text) {
  els.saveStateText.textContent = text;
  els.saveState.title = text;
}

function initials(name) {
  const trimmed = (name || "").trim();
  if (!trimmed) return "··";
  const parts = trimmed.split(/\s+/);
  const chars = parts.length > 1 ? parts[0][0] + parts[1][0] : trimmed.slice(0, 2);
  return chars.toUpperCase();
}

function getConnectionErrorMessage(error) {
  if (error?.message && error.message !== "Ошибка сервера.") {
    return `Не удалось подключиться к серверу: ${error.message}`;
  }
  return "Не удалось подключиться к серверу. Попробуйте обновить страницу.";
}
