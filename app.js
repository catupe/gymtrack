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
let editingExerciseId = null;
let editingRoutineId = null;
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
    if (viewId === "view-workout") renderWorkoutView();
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

// RENDER: Entrenar
function renderWorkoutView() {
  const tabs = document.getElementById("routine-tabs");
  const list = document.getElementById("exercises-list");

  if (!state.routines.some((r) => r.id === activeRoutineId)) {
    activeRoutineId = state.routines[0]?.id || null;
  }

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
  if (!activeRoutineId) {
    list.innerHTML = `<div class="card muted small">Creá una rutina en la pestaña "Rutinas" para comenzar.</div>`;
    return;
  }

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
      <div class="card-actions">
        <button class="icon-btn sm btn-edit-ex" title="Editar o mover ejercicio" aria-label="Editar">✏️</button>
        <span class="muted">›</span>
      </div>
    `;
    card.querySelector(".btn-edit-ex").onclick = (e) => {
      e.stopPropagation();
      openExerciseModal(ex);
    };
    card.onclick = () => openLogModal(ex);
    list.appendChild(card);
  });
}

// MODAL: Registrar series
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

// MODAL: Agregar / Editar ejercicio
function openExerciseModal(ex = null, defaultRoutineId = null) {
  editingExerciseId = ex ? ex.id : null;
  document.getElementById("modal-exercise-title").textContent = ex ? "Editar ejercicio" : "Nuevo ejercicio";
  document.getElementById("btn-save-exercise").textContent = ex ? "Guardar cambios" : "Crear ejercicio";
  document.getElementById("btn-delete-exercise").classList.toggle("hidden", !ex);

  const select = document.getElementById("new-ex-routine");
  const selectedRoutine = ex ? ex.routineId : (defaultRoutineId || activeRoutineId);
  select.innerHTML = state.routines
    .map((r) => `<option value="${r.id}" ${r.id === selectedRoutine ? "selected" : ""}>${r.name}</option>`)
    .join("");
  document.getElementById("new-ex-name").value = ex ? ex.name : "";
  document.getElementById("modal-exercise").classList.remove("hidden");
}

document.getElementById("btn-add-exercise").addEventListener("click", () => {
  if (!state.routines.length) {
    showToast("Primero creá una rutina");
    return;
  }
  openExerciseModal(null, activeRoutineId);
});

document.getElementById("btn-save-exercise").addEventListener("click", () => {
  const name = document.getElementById("new-ex-name").value.trim();
  const routineId = document.getElementById("new-ex-routine").value;
  if (!name) {
    showToast("Ingresá un nombre");
    return;
  }

  if (editingExerciseId) {
    const ex = state.exercises.find((e) => e.id === editingExerciseId);
    if (ex) {
      ex.name = name;
      ex.routineId = routineId;
    }
    showToast("Ejercicio actualizado");
  } else {
    state.exercises.push({ id: uid("ex"), routineId, name });
    showToast("Ejercicio agregado");
  }

  db.save(state);
  activeRoutineId = routineId;
  document.getElementById("modal-exercise").classList.add("hidden");
  renderWorkoutView();
  if (editingRoutineId) renderRoutineExercisesInModal(editingRoutineId);
  renderRoutinesManage();
});

document.getElementById("btn-delete-exercise").addEventListener("click", () => {
  if (!editingExerciseId) return;
  const ex = state.exercises.find((e) => e.id === editingExerciseId);
  if (!ex) return;
  if (confirm(`¿Eliminar "${ex.name}"? También se ocultará de su rutina.`)) {
    state.exercises = state.exercises.filter((e) => e.id !== editingExerciseId);
    db.save(state);
    document.getElementById("modal-exercise").classList.add("hidden");
    renderWorkoutView();
    if (editingRoutineId) renderRoutineExercisesInModal(editingRoutineId);
    renderRoutinesManage();
    showToast("Ejercicio eliminado");
  }
});

// MODAL: Agregar / Editar rutina
function openRoutineModal(routine = null) {
  editingRoutineId = routine ? routine.id : null;
  document.getElementById("modal-routine-title").textContent = routine ? "Editar rutina" : "Nueva rutina";
  document.getElementById("btn-save-routine").textContent = routine ? "Guardar cambios" : "Crear rutina";
  document.getElementById("btn-delete-routine").classList.toggle("hidden", !routine);
  document.getElementById("routine-exercises-section").classList.toggle("hidden", !routine);
  document.getElementById("new-routine-name").value = routine ? routine.name : "";

  if (routine) {
    renderRoutineExercisesInModal(routine.id);
  }
  document.getElementById("modal-routine").classList.remove("hidden");
}

function renderRoutineExercisesInModal(routineId) {
  const list = document.getElementById("routine-exercises-list");
  const exercises = state.exercises.filter((e) => e.routineId === routineId);
  list.innerHTML = "";
  if (!exercises.length) {
    list.innerHTML = `<div class="muted small">Esta rutina aún no tiene ejercicios.</div>`;
    return;
  }
  exercises.forEach((ex) => {
    const row = document.createElement("div");
    row.className = "mini-item";
    row.innerHTML = `
      <span>${ex.name}</span>
      <div class="card-actions">
        <button class="icon-btn sm btn-edit-mini" title="Editar">✏️</button>
        <button class="btn-danger btn-remove-mini" title="Quitar">✕</button>
      </div>
    `;
    row.querySelector(".btn-edit-mini").onclick = () => openExerciseModal(ex);
    row.querySelector(".btn-remove-mini").onclick = () => {
      if (confirm(`¿Eliminar "${ex.name}" de esta rutina?`)) {
        state.exercises = state.exercises.filter((e) => e.id !== ex.id);
        db.save(state);
        renderRoutineExercisesInModal(routineId);
        renderWorkoutView();
        renderRoutinesManage();
        showToast("Ejercicio eliminado");
      }
    };
    list.appendChild(row);
  });
}

document.getElementById("btn-add-ex-from-routine").addEventListener("click", () => {
  if (editingRoutineId) {
    openExerciseModal(null, editingRoutineId);
  }
});

document.getElementById("btn-add-routine").addEventListener("click", () => openRoutineModal(null));

document.getElementById("btn-save-routine").addEventListener("click", () => {
  const name = document.getElementById("new-routine-name").value.trim();
  if (!name) {
    showToast("Ingresá un nombre");
    return;
  }

  if (editingRoutineId) {
    const r = state.routines.find((rt) => rt.id === editingRoutineId);
    if (r) r.name = name;
    showToast("Rutina actualizada");
  } else {
    const newR = { id: uid("r"), name };
    state.routines.push(newR);
    activeRoutineId = newR.id;
    showToast("Rutina creada");
  }

  db.save(state);
  document.getElementById("modal-routine").classList.add("hidden");
  renderRoutinesManage();
  renderWorkoutView();
});

document.getElementById("btn-delete-routine").addEventListener("click", () => {
  if (!editingRoutineId) return;
  const r = state.routines.find((rt) => rt.id === editingRoutineId);
  if (!r) return;
  const count = state.exercises.filter((e) => e.routineId === editingRoutineId).length;
  const msg = count > 0
    ? `¿Eliminar "${r.name}" y sus ${count} ejercicio(s)?`
    : `¿Eliminar "${r.name}"?`;
  if (confirm(msg)) {
    state.exercises = state.exercises.filter((e) => e.routineId !== editingRoutineId);
    state.routines = state.routines.filter((rt) => rt.id !== editingRoutineId);
    if (activeRoutineId === editingRoutineId) {
      activeRoutineId = state.routines[0]?.id || null;
    }
    db.save(state);
    document.getElementById("modal-routine").classList.add("hidden");
    renderRoutinesManage();
    renderWorkoutView();
    showToast("Rutina eliminada");
  }
});

// RENDER: Progreso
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

// RENDER: Gestión de rutinas
function renderRoutinesManage() {
  const container = document.getElementById("routines-manage-list");
  container.innerHTML = "";
  if (!state.routines.length) {
    container.innerHTML = `<div class="card muted small">No tenés rutinas creadas todavía.</div>`;
    return;
  }
  state.routines.forEach((r) => {
    const count = state.exercises.filter((e) => e.routineId === r.id).length;
    const card = document.createElement("div");
    card.className = "card exercise-card";
    card.innerHTML = `
      <div class="exercise-info">
        <h3>${r.name}</h3>
        <span class="muted small">${count} ejercicio${count === 1 ? "" : "s"}</span>
      </div>
      <div class="card-actions">
        <button class="icon-btn sm" title="Editar rutina">✏️</button>
      </div>
    `;
    card.onclick = () => openRoutineModal(r);
    container.appendChild(card);
  });
}

// Exportar / Importar backup JSON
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
