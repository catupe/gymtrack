const STORAGE_KEY = "gymtrack_data_v1";
const THEME_KEY = "gymtrack_theme";

const DEFAULT_DATA = {
  routines: [
    { id: "r_upper", name: "Día A - Tren Superior" },
    { id: "r_lower", name: "Día B - Tren Inferior" }
  ],
  exercises: [
    { id: "ex_1", routineId: "r_upper", name: "Jalones al pecho en máquina" },
    { id: "ex_2", routineId: "r_upper", name: "Remo con polea en máquina" },
    { id: "ex_3", routineId: "r_upper", name: "Apertura de pecho en máquina" },
    { id: "ex_4", routineId: "r_upper", name: "Pecho inclinado en máquina" },
    { id: "ex_5", routineId: "r_upper", name: "Hombros en máquina" },
    { id: "ex_6", routineId: "r_upper", name: "Bíceps con mancuernas" },
    { id: "ex_7", routineId: "r_upper", name: "Hombros laterales con mancuernas" },
    { id: "ex_8", routineId: "r_upper", name: "Hombros frontales con mancuernas" },
    { id: "ex_9", routineId: "r_lower", name: "Pres de piernas en máquina" },
    { id: "ex_10", routineId: "r_lower", name: "Gemelos en máquina" },
    { id: "ex_11", routineId: "r_lower", name: "Cuádriceps en máquina" }
  ],
  logs: []
};

const db = {
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : structuredClone(DEFAULT_DATA);
    } catch {
      return structuredClone(DEFAULT_DATA);
    }
  },
  save(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }
};

let state = db.load();
let activeRoutineId = state.routines[0]?.id || null;
let currentLogExerciseId = null;
let chartInstance = null;

const uid = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
const todayISO = () => new Date().toISOString().split("T")[0];

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  setTimeout(() => el.classList.add("hidden"), 2200);
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || "dark";
  document.documentElement.setAttribute("data-theme", saved);
  document.getElementById("btn-theme").textContent = saved === "dark" ? "☀️" : "🌙";
}
document.getElementById("btn-theme").addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem(THEME_KEY, next);
  document.getElementById("btn-theme").textContent = next === "dark" ? "☀️" : "🌙";
  if (document.getElementById("view-progress").classList.contains("active")) {
    renderProgressChart();
  }
});

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    btn.classList.add("active");
    const viewId = btn.dataset.view;
    document.getElementById(viewId).classList.add("active");
    if (viewId === "view-progress") renderProgressView();
    if (viewId === "view-routines") renderRoutinesManage();
  });
});

document.querySelectorAll(".close-modal").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.getElementById(btn.dataset.close).classList.add("hidden");
  });
});

function getExerciseLogs(exId) {
  return state.logs
    .filter((l) => l.exerciseId === exId)
    .sort((a, b) => b.date.localeCompare(a.date));
}
function getMaxWeight(log) {
  return Math.max(...log.sets.map((s) => Number(s.weight) || 0), 0);
}

function renderWorkoutView() {
  const tabs = document.getElementById("routine-tabs");
  const list = document.getElementById("exercises-list");

  tabs.innerHTML = "";
  state.routines.forEach((r) => {
    const btn = document.createElement("button");
    btn.className = `tab ${r.id === activeRoutineId ? "active" : ""}`;
    btn.textContent = r.name;
    btn.onclick = () => {
      activeRoutineId = r.id;
      renderWorkoutView();
    };
    tabs.appendChild(btn);
  });

  list.innerHTML = "";
  const exercises = state.exercises.filter((e) => e.routineId === activeRoutineId);
  if (exercises.length === 0) {
    list.innerHTML = `<div class="card muted small">No hay ejercicios en esta rutina todavía.</div>`;
    return;
  }

  exercises.forEach((ex) => {
    const logs = getExerciseLogs(ex.id);
    const last = logs[0];
    const subtitle = last
      ? `Último: ${getMaxWeight(last)} kg (${last.sets.length} series) · ${last.date}`
      : "Sin registros aún";

    const card = document.createElement("div");
    card.className = "card exercise-card";
    card.innerHTML = `
      <div class="exercise-info">
        <h3>${ex.name}</h3>
        <span class="muted small">${subtitle}</span>
      </div>
      <span class="muted">›</span>
    `;
    card.onclick = () => openLogModal(ex);
    list.appendChild(card);
  });
}

function openLogModal(ex) {
  currentLogExerciseId = ex.id;
  document.getElementById("log-exercise-name").textContent = ex.name;

  const logs = getExerciseLogs(ex.id);
  const last = logs[0];
  document.getElementById("log-last-record").textContent = last
    ? `Última vez (${last.date}): ${last.sets.map((s) => `${s.weight}kg×${s.reps}`).join(" | ")}`
    : "Primera vez registrando este ejercicio.";

  const container = document.getElementById("sets-container");
  container.innerHTML = "";

  const templateSets = last ? last.sets : [
    { weight: "", reps: 10 },
    { weight: "", reps: 10 },
    { weight: "", reps: 10 }
  ];
  templateSets.forEach((s) => addSetRow(s.weight, s.reps));

  document.getElementById("modal-log").classList.remove("hidden");
}

function addSetRow(weight = "", reps = "") {
  const container = document.getElementById("sets-container");
  const idx = container.children.length + 1;
  const row = document.createElement("div");
  row.className = "set-row";
  row.innerHTML = `
    <span class="set-num">#${idx}</span>
    <input class="input set-weight" type="number" step="0.5" placeholder="kg" value="${weight}" />
    <input class="input set-reps" type="number" step="1" placeholder="reps" value="${reps}" />
    <button class="btn-danger" title="Quitar">✕</button>
  `;
  row.querySelector(".btn-danger").onclick = () => {
    row.remove();
    renumberSets();
  };
  container.appendChild(row);
}

function renumberSets() {
  document.querySelectorAll("#sets-container .set-num").forEach((el, i) => {
    el.textContent = `#${i + 1}`;
  });
}

document.getElementById("btn-add-set").addEventListener("click", () => addSetRow());

document.getElementById("btn-save-log").addEventListener("click", () => {
  const rows = [...document.querySelectorAll("#sets-container .set-row")];
  const sets = rows
    .map((r) => ({
      weight: parseFloat(r.querySelector(".set-weight").value),
      reps: parseInt(r.querySelector(".set-reps").value, 10)
    }))
    .filter((s) => !Number.isNaN(s.weight) && !Number.isNaN(s.reps) && s.reps > 0);

  if (sets.length === 0) {
    showToast("Ingresá al menos una serie válida");
    return;
  }

  state.logs.push({
    id: uid("log"),
    exerciseId: currentLogExerciseId,
    date: todayISO(),
    sets
  });
  db.save(state);
  document.getElementById("modal-log").classList.add("hidden");
  renderWorkoutView();
  showToast("Sesión guardada");
});

document.getElementById("btn-add-exercise").addEventListener("click", () => {
  const select = document.getElementById("new-ex-routine");
  select.innerHTML = state.routines
    .map((r) => `<option value="${r.id}" ${r.id === activeRoutineId ? "selected" : ""}>${r.name}</option>`)
    .join("");
  document.getElementById("new-ex-name").value = "";
  document.getElementById("modal-exercise").classList.remove("hidden");
});

document.getElementById("btn-save-exercise").addEventListener("click", () => {
  const name = document.getElementById("new-ex-name").value.trim();
  const routineId = document.getElementById("new-ex-routine").value;
  if (!name) return;

  state.exercises.push({ id: uid("ex"), routineId, name });
  db.save(state);
  activeRoutineId = routineId;
  document.getElementById("modal-exercise").classList.add("hidden");
  renderWorkoutView();
  showToast("Ejercicio agregado");
});

document.getElementById("btn-add-routine").addEventListener("click", () => {
  document.getElementById("new-routine-name").value = "";
  document.getElementById("modal-routine").classList.remove("hidden");
});

document.getElementById("btn-save-routine").addEventListener("click", () => {
  const name = document.getElementById("new-routine-name").value.trim();
  if (!name) return;

  const newR = { id: uid("r"), name };
  state.routines.push(newR);
  db.save(state);
  activeRoutineId = newR.id;
  document.getElementById("modal-routine").classList.add("hidden");
  renderRoutinesManage();
  renderWorkoutView();
  showToast("Rutina creada");
});

function renderProgressView() {
  const select = document.getElementById("progress-select");
  const prev = select.value;
  select.innerHTML = state.exercises
    .map((ex) => `<option value="${ex.id}">${ex.name}</option>`)
    .join("");
  if (prev && state.exercises.some((e) => e.id === prev)) {
    select.value = prev;
  }
  select.onchange = renderProgressChart;
  renderProgressChart();
}

function renderProgressChart() {
  const exId = document.getElementById("progress-select").value;
  const logs = state.logs
    .filter((l) => l.exerciseId === exId)
    .sort((a, b) => a.date.localeCompare(b.date));

  const byDate = {};
  logs.forEach((l) => {
    const maxW = getMaxWeight(l);
    byDate[l.date] = Math.max(byDate[l.date] || 0, maxW);
  });

  const labels = Object.keys(byDate);
  const values = Object.values(byDate);
  const pr = values.length ? Math.max(...values) : null;
  document.getElementById("pr-badge").textContent = pr !== null ? `PR: ${pr} kg` : "PR: —";

  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  const textColor = isDark ? "#9ca3af" : "#6b7280";
  const gridColor = isDark ? "#2a2f3a" : "#e5e7eb";

  if (chartInstance) chartInstance.destroy();
  const ctx = document.getElementById("progress-chart").getContext("2d");
  chartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [{
        label: "Peso máximo (kg)",
        data: values,
        borderColor: "#3b82f6",
        backgroundColor: "rgba(59, 130, 246, 0.15)",
        tension: 0.3,
        fill: true,
        pointRadius: 4
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: textColor }, grid: { color: gridColor } },
        y: { ticks: { color: textColor }, grid: { color: gridColor }, beginAtZero: false }
      }
    }
  });

  const historyList = document.getElementById("history-list");
  historyList.innerHTML = "";
  const reversed = [...logs].reverse();
  if (!reversed.length) {
    historyList.innerHTML = `<div class="card muted small">Todavía no registraste sesiones para este ejercicio.</div>`;
    return;
  }
  reversed.forEach((l) => {
    const item = document.createElement("div");
    item.className = "card";
    item.innerHTML = `
      <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
        <strong>${l.date}</strong>
        <span class="small" style="color:var(--accent)">Máx: ${getMaxWeight(l)} kg</span>
      </div>
      <div class="muted small">${l.sets.map((s) => `${s.weight} kg × ${s.reps}`).join(" · ")}</div>
    `;
    historyList.appendChild(item);
  });
}

function renderRoutinesManage() {
  const container = document.getElementById("routines-manage-list");
  container.innerHTML = "";
  state.routines.forEach((r) => {
    const count = state.exercises.filter((e) => e.routineId === r.id).length;
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <h3>${r.name}</h3>
          <span class="muted small">${count} ejercicio${count === 1 ? "" : "s"}</span>
        </div>
      </div>
    `;
    container.appendChild(card);
  });
}

document.getElementById("btn-export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `gymtrack-backup-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("Backup descargado");
});

document.getElementById("btn-import-trigger").addEventListener("click", () => {
  document.getElementById("import-file").click();
});
document.getElementById("import-file").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (parsed.routines && parsed.exercises && parsed.logs) {
        state = parsed;
        db.save(state);
        activeRoutineId = state.routines[0]?.id || null;
        renderWorkoutView();
        renderRoutinesManage();
        showToast("Datos importados");
      } else {
        showToast("Archivo inválido");
      }
    } catch {
      showToast("Error al leer el archivo");
    }
  };
  reader.readAsText(file);
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

initTheme();
renderWorkoutView();
