/* ============================================================
   GanttBRO v2 — ПРОТОТИП дизайна (юнит U2)
   Презентационный рендер главного экрана на мок-данных:
   точно расставляет сетку и тонкие бары, чтобы проверять
   визуальный язык «Тёмный пульт» скриншотами.
   Это НЕ движок приложения (timeline.js/bars.js/state.js придут
   в U4+); здесь только верстка демо без бизнес-логики.
   ============================================================ */

// ---- Параметры окна показа (для демо; в проде диапазон 2026–2029) ----
const WIN_START = "2026-05-25"; // понедельник
const WIN_END = "2027-03-01";
const TODAY = "2026-06-22";
const DAY_W = 5.6; // px на день (зум по умолчанию)
const LABEL_W = 164; // = var(--label-w)
const HEADER_H = 64; // = var(--tl-header-h)
const ROW_H = 30; // = var(--row-h)

// ---- Команды (яркие акценты на тёмном) ----
const TEAMS = {
  lub: { name: "Лубянка", color: "#2dd4bf" },
  pat: { name: "Патрики", color: "#fb7185" },
  tve: { name: "Тверская", color: "#38bdf8" },
  arb: { name: "Арбат", color: "#a78bfa" },
  none: { name: "Не назначено", color: "#58657e" },
};

// ---- Праздники РФ в окне показа (захардкожено, как в KTD5) ----
const HOLIDAYS = new Set([
  "2026-06-12", // День России
  "2026-11-04", // День народного единства
  "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04",
  "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08",
  "2027-02-23", // День защитника Отечества
]);

// ---- Запланированные инициативы (на таймлайне) ----
const INITIATIVES = [
  { title: "Лето в Москве: доработки", team: "lub", status: "active", start: "2026-06-01", end: "2026-06-23" },
  { title: "Выборы в Государственную думу", team: "pat", status: "active", start: "2026-06-08", end: "2026-08-02" },
  { title: "Мос питомец: дизайн", team: "tve", status: "planned", start: "2026-06-01", end: "2026-06-30" },
  { title: "Скачивание фото в Мэре", team: "pat", status: "done", start: "2026-06-01", end: "2026-06-09" },
  { title: 'Доработки «Мэра» — Медиа', team: "lub", status: "planned", start: "2026-06-22", end: "2026-07-08" },
  { title: "Москва на связи", team: "arb", status: "planned", start: "2026-07-06", end: "2026-07-27" },
  { title: "Контентный продукт — фаза 1", team: "pat", status: "planned", start: "2026-07-13", end: "2026-08-03" },
  { title: "UTM-метки в Новостях", team: "tve", status: "planned", start: "2026-08-03", end: "2026-08-21", conflict: true },
  { title: "Постаматы: интеграция", team: "arb", status: "planned", start: "2026-08-03", end: "2026-08-31", conflict: true },
  { title: "Контентный продукт — фаза 2", team: "pat", status: "planned", start: "2026-08-31", end: "2026-11-02" },
  { title: "SEO доработки", team: "lub", status: "planned", start: "2026-08-31", end: "2026-10-12" },
  { title: "Зима в Москве", team: "tve", status: "planned", start: "2026-10-12", end: "2026-12-07" },
  { title: "Статьи Мосбилета", team: "arb", status: "planned", start: "2026-11-30", end: "2026-12-25" },
  { title: "Сторис: редизайн", team: "lub", status: "active", start: "2026-12-07", end: "2026-12-28" },
  { title: "Новогодний спецпроект", team: "pat", status: "planned", start: "2026-12-14", end: "2027-01-18" },
];

// ============================================================
//  Утилиты дат (UTC, чтобы не ловить сдвиги часовых поясов)
// ============================================================
const MS_DAY = 86400000;
const MONTHS_RU = ["январь", "февраль", "март", "апрель", "май", "июнь",
  "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];

function parse(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}
function iso(ts) {
  const dt = new Date(ts);
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${dt.getUTCFullYear()}-${m}-${d}`;
}
const dayIndex = (ts) => Math.round((ts - parse(WIN_START)) / MS_DAY);
const xAt = (iso0) => LABEL_W + dayIndex(parse(iso0)) * DAY_W;

const startTs = parse(WIN_START);
const endTs = parse(WIN_END);
const totalDays = dayIndex(endTs) + 1;
const TOTAL_W = LABEL_W + totalDays * DAY_W;

// ============================================================
//  Сборка DOM
// ============================================================
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text; // только textContent (KTD9)
  return node;
}

function renderGridFills(grid) {
  // Заливаем только официальные праздники РФ. Выходные НЕ заливаем —
  // ритм недель задают тонкие вертикальные границы недель (renderWeeks).
  let blockStart = null;
  const flush = (endIdx) => {
    if (blockStart == null) return;
    const fill = el("div", "tl-fill tl-fill--holiday");
    fill.style.left = `${LABEL_W + blockStart * DAY_W}px`;
    fill.style.width = `${(endIdx - blockStart) * DAY_W}px`;
    grid.appendChild(fill);
    blockStart = null;
  };
  for (let i = 0; i < totalDays; i++) {
    const ts = startTs + i * MS_DAY;
    if (HOLIDAYS.has(iso(ts))) {
      if (blockStart == null) blockStart = i;
    } else {
      flush(i);
    }
  }
  flush(totalDays);
}

function renderWeeks(grid) {
  // Вертикальная засечка на каждый понедельник
  for (let i = 0; i <= totalDays; i++) {
    const ts = startTs + i * MS_DAY;
    if (new Date(ts).getUTCDay() === 1) {
      const w = el("div", "tl-week");
      w.style.left = `${LABEL_W + i * DAY_W}px`;
      grid.appendChild(w);
    }
  }
}

function renderHeader(header) {
  // Угол левой колонки
  const corner = el("div", "tl-corner", "Инициатива");
  header.appendChild(corner);

  // Идём по месяцам окна
  let y = new Date(startTs).getUTCFullYear();
  let m = new Date(startTs).getUTCMonth();
  const seenQuarter = new Set();

  while (Date.UTC(y, m, 1) <= endTs) {
    const monStart = Date.UTC(y, m, 1);
    const monEnd = Date.UTC(y, m + 1, 1);
    const clampStart = Math.max(monStart, startTs);
    const clampEnd = Math.min(monEnd, endTs + MS_DAY);
    const left = LABEL_W + dayIndex(clampStart) * DAY_W;
    const width = ((clampEnd - clampStart) / MS_DAY) * DAY_W;

    // Месяц
    const mon = el("div", "tl-month");
    if (width < 70) mon.classList.add("is-narrow");
    mon.style.left = `${left}px`;
    mon.style.width = `${width}px`;
    mon.appendChild(el("span", "tl-month__name", MONTHS_RU[m]));
    mon.appendChild(el("span", "tl-month__year mono", String(y)));
    header.appendChild(mon);

    // Граница месяца
    if (monStart >= startTs) {
      const div = el("div", "tl-divider tl-divider--month");
      div.style.left = `${LABEL_W + dayIndex(monStart) * DAY_W}px`;
      header.parentElement.querySelector(".tl-grid").appendChild(div);
    }

    // Квартал (раз на квартал)
    const q = Math.floor(m / 3) + 1;
    const qKey = `${y}-${q}`;
    if (!seenQuarter.has(qKey)) {
      seenQuarter.add(qKey);
      const qStart = Date.UTC(y, (q - 1) * 3, 1);
      const qEnd = Date.UTC(y, q * 3, 1);
      const cs = Math.max(qStart, startTs);
      const ce = Math.min(qEnd, endTs + MS_DAY);
      const qLeft = LABEL_W + dayIndex(cs) * DAY_W;
      const qWidth = ((ce - cs) / MS_DAY) * DAY_W;
      const qband = el("div", "tl-quarter", `Q${q} ${y}`);
      qband.style.left = `${qLeft}px`;
      qband.style.width = `${qWidth}px`;
      header.appendChild(qband);

      if (qStart >= startTs) {
        const qdiv = el("div", "tl-divider tl-divider--quarter");
        qdiv.style.left = `${LABEL_W + dayIndex(qStart) * DAY_W}px`;
        header.parentElement.querySelector(".tl-grid").appendChild(qdiv);
      }
    }

    m++;
    if (m > 11) { m = 0; y++; }
  }
}

function renderToday(grid) {
  const x = xAt(TODAY);
  const line = el("div", "tl-today");
  line.style.left = `${x}px`;
  grid.appendChild(line);
}

function renderRows(bars) {
  INITIATIVES.forEach((it, i) => {
    const team = TEAMS[it.team] || TEAMS.none;
    const row = el("div", "tl-row" + (i % 2 ? " is-alt" : ""));
    row.style.top = `${HEADER_H + i * ROW_H}px`;
    row.style.width = `${TOTAL_W}px`;

    // Левый лейбл строки: точка статуса + название
    const label = el("div", "tl-row__label");
    const dot = el("span", `dot dot--${it.status}`);
    const name = el("span", "tl-row__name", it.title);
    label.appendChild(dot);
    label.appendChild(name);
    row.appendChild(label);

    // Бар
    const left = xAt(it.start);
    const width = ((parse(it.end) - parse(it.start)) / MS_DAY + 1) * DAY_W;
    const bar = el("div", "bar");
    bar.style.left = `${left}px`;
    bar.style.width = `${Math.max(width, 10)}px`;
    bar.style.setProperty("--c", team.color);
    if (it.status === "done") bar.classList.add("is-done");
    if (it.conflict) bar.classList.add("is-conflict");

    if (width >= 64) {
      bar.appendChild(el("span", "bar__label", it.title));
      row.appendChild(bar);
    } else {
      // Короткий бар — подпись снаружи справа
      row.appendChild(bar);
      const out = el("span", "bar__outside", it.title);
      out.style.left = `${left + width + 6}px`;
      row.appendChild(out);
    }

    bars.appendChild(row);
  });
}

// ============================================================
//  Точка входа
// ============================================================
function mountTimeline() {
  const timeline = document.getElementById("timeline");
  if (!timeline) return;
  timeline.style.width = `${TOTAL_W}px`;
  timeline.style.height = `${HEADER_H + INITIATIVES.length * ROW_H}px`;

  const grid = timeline.querySelector(".tl-grid");
  const header = timeline.querySelector(".tl-header");
  const bars = timeline.querySelector(".tl-bars");

  renderGridFills(grid);
  renderWeeks(grid);
  renderHeader(header);
  renderToday(grid);
  renderRows(bars);

  // Прокрутить к началу июня: «сегодня» в кадре, бары не уезжают под колонку
  const scroll = document.getElementById("ganttScroll");
  if (scroll) scroll.scrollLeft = Math.max(0, xAt("2026-06-01") - LABEL_W - 8);
}

// ---- Сегментный переключатель «Загрузка ↔ Команды» (визуально) ----
function mountSegmented() {
  const seg = document.querySelector("[data-segmented]");
  if (!seg) return;
  const thumb = seg.querySelector(".segmented__thumb");
  const options = [...seg.querySelectorAll(".segmented__option")];
  const place = (btn) => {
    thumb.style.width = `${btn.offsetWidth}px`;
    thumb.style.transform = `translateX(${btn.offsetLeft - 3}px)`;
  };
  options.forEach((btn) => {
    btn.addEventListener("click", () => {
      options.forEach((o) => o.setAttribute("aria-selected", "false"));
      btn.setAttribute("aria-selected", "true");
      place(btn);
    });
  });
  const active = seg.querySelector('[aria-selected="true"]') || options[0];
  // отложить на след. кадр, чтобы offsetWidth был посчитан
  requestAnimationFrame(() => place(active));
}

// ---- Сворачивание левой панели (R3) ----
function mountCollapse() {
  const btn = document.getElementById("collapseSidebar");
  const ws = document.getElementById("workspace");
  if (!btn || !ws) return;
  btn.addEventListener("click", () => ws.classList.toggle("sidebar-collapsed"));
}

document.addEventListener("DOMContentLoaded", () => {
  mountTimeline();
  mountSegmented();
  mountCollapse();
});
