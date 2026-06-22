/* ============================================================
   GanttBRO v2 — точка входа: bootstrap + авторизация
   Каркас (U1): экран входа + пустое рабочее пространство.
   Бизнес-логики и рендера инициатив здесь нет — движок и
   рендер-модули (state/model/timeline/bars/…) придут в U3+.
   План загружается, чтобы подтвердить связь с api.php, но не
   отрисовывается: рабочее пространство пока пустое.
   Паттерны входа взяты из legacy/app.js (init / login /
   openWorkspace / showLogin / configureAccessMode).
   ============================================================ */

import { apiRequest } from "./api.js";
import { renderTimeline } from "./timeline.js";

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
  saveState: document.querySelector("#saveState"),
  saveStateText: document.querySelector("#saveStateText"),
  userAvatar: document.querySelector("#userAvatar"),
  userName: document.querySelector("#userName"),
  logoutBtn: document.querySelector("#logoutBtn"),
};

const state = {
  isDemo: isDemoRoute,
  username: "",
  // Сырой план с сервера. Нормализация/модель — в U3, рендер — в U4+.
  plan: null,
  sidebarCollapsed: isDemoRoute,
};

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
  try {
    await apiRequest(state.isDemo ? "demo_logout" : "logout", { method: "POST" });
  } catch (error) {
    console.warn("Не удалось закрыть сессию", error);
  }
  state.plan = null;
  state.username = "";
  showLogin();
}

async function openWorkspace(username) {
  // Подтверждаем связь с бэкендом: грузим план. Рендер инициатив —
  // в U4+, поэтому ответ только сохраняем в state, пространство пустое.
  const response = await apiRequest(state.isDemo ? "demo_plan" : "plan");
  state.plan = response;

  state.username = username;
  els.userName.textContent = username;
  els.userAvatar.textContent = initials(username);
  els.logoutBtn.textContent = state.isDemo ? "Закрыть" : "Выйти";

  els.authScreen.classList.add("hidden");
  els.authScreen.hidden = true;
  els.appShell.classList.remove("hidden");
  els.appShell.hidden = false;
  els.appShell.classList.toggle("is-demo", state.isDemo);

  mountTimeline();

  if (state.isDemo) {
    setSaveState("Демо · только просмотр");
  } else if (!Array.isArray(response.initiatives)) {
    setSaveState("Новый план");
  } else {
    setSaveState("План загружен");
  }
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

function mountTimeline() {
  // U4: сетка диапазона/месяцев/недель + «сегодня». Бары — в U6.
  const view = renderTimeline(els.timeline);
  els.ganttScroll.scrollLeft =
    view.todayX != null ? Math.max(0, view.todayX - view.labelWidth - 40) : 0;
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
