(() => {
  "use strict";

  const STORAGE_KEY = "agenda_examenes_4eso_v1";

  const DEFAULT_SUBJECTS = [
    { id: "mat", name: "Matemáticas", color: "#4f46e5" },
    { id: "len", name: "Lengua Castellana y Literatura", color: "#e11d48" },
    { id: "ing", name: "Inglés", color: "#0284c7" },
    { id: "gh", name: "Geografía e Historia", color: "#d97706" },
    { id: "fyq", name: "Física y Química", color: "#7c3aed" },
    { id: "byg", name: "Biología y Geología", color: "#16a34a" },
    { id: "tec", name: "Tecnología y Digitalización", color: "#0d9488" },
    { id: "eco", name: "Economía / Optativa", color: "#db2777" },
  ];

  function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function toISODateLocal(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseLocalDate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(base, days) {
    const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
    return toISODateLocal(copy);
  }

  function getSampleExams() {
    const today = new Date();
    return [
      {
        id: uid("ex"),
        subjectId: "mat",
        type: "Parcial",
        title: "Tema 3 y 4 · Ecuaciones, inecuaciones y sistemas",
        date: addDays(today, 2),
        time: "09:15",
        priority: "alta",
        notes: "Llevar calculadora científica. Repasar problemas de planteamiento.",
        completed: false,
        grade: null,
        topics: [
          { id: uid("top"), text: "Ecuaciones de 2º grado y bicuadradas", done: true },
          { id: uid("top"), text: "Sistemas lineales (sustitución, igualación, reducción)", done: true },
          { id: uid("top"), text: "Inecuaciones de primer grado y representación", done: false },
          { id: uid("top"), text: "Problemas de aplicación (pág. 74-76)", done: false },
        ],
      },
      {
        id: uid("ex"),
        subjectId: "gh",
        type: "Global",
        title: "La Primera Guerra Mundial y el período de entreguerras",
        date: addDays(today, 5),
        time: "11:30",
        priority: "media",
        notes: "Entra mapa de Europa antes y después de 1918.",
        completed: false,
        grade: null,
        topics: [
          { id: uid("top"), text: "Causas y alianzas de la Primera Guerra Mundial", done: true },
          { id: uid("top"), text: "Fases del conflicto y Tratado de Versalles", done: false },
          { id: uid("top"), text: "Revolución Rusa de 1917", done: false },
          { id: uid("top"), text: "Crack del 29 y ascenso de los totalitarismos", done: false },
        ],
      },
      {
        id: uid("ex"),
        subjectId: "ing",
        type: "Control",
        title: "Unit 3 · Passive Voice & Environment Vocabulary",
        date: addDays(today, 9),
        time: "10:20",
        priority: "baja",
        notes: "Incluye listening y redacción de opinión (100 palabras).",
        completed: false,
        grade: null,
        topics: [
          { id: uid("top"), text: "Present & Past Passive", done: false },
          { id: uid("top"), text: "Vocabulario de medio ambiente y reciclaje", done: true },
          { id: uid("top"), text: "Conectores para opinion essay", done: false },
        ],
      },
    ];
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.exams) && Array.isArray(parsed.subjects)) {
          return {
            theme: parsed.theme === "dark" ? "dark" : "light",
            subjects: parsed.subjects.length ? parsed.subjects : structuredClone(DEFAULT_SUBJECTS),
            exams: parsed.exams,
          };
        }
      }
    } catch {
      // Fallback to fresh state
    }
    return {
      theme: "light",
      subjects: structuredClone(DEFAULT_SUBJECTS),
      exams: [],
    };
  }

  const state = loadState();

  const ui = {
    view: "list",
    search: "",
    subjectFilter: "all",
    statusFilter: "upcoming",
    calMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    selectedDay: toISODateLocal(new Date()),
    modalTopics: [],
  };

  const auth = {
    isHttp: window.location.protocol.startsWith("http"),
    mode: "login",
    username: null,
  };

  // DOM refs
  const el = {
    authView: document.getElementById("authView"),
    appShell: document.getElementById("appShell"),
    authLoginTab: document.getElementById("authLoginTab"),
    authRegisterTab: document.getElementById("authRegisterTab"),
    authForm: document.getElementById("authForm"),
    authUsername: document.getElementById("authUsername"),
    authPassword: document.getElementById("authPassword"),
    authHint: document.getElementById("authHint"),
    authError: document.getElementById("authError"),
    authSubmitBtn: document.getElementById("authSubmitBtn"),
    userChip: document.getElementById("userChip"),
    logoutBtn: document.getElementById("logoutBtn"),

    themeToggle: document.getElementById("themeToggle"),
    themeIcon: document.getElementById("themeIcon"),
    manageSubjectsBtn: document.getElementById("manageSubjectsBtn"),
    exportBtn: document.getElementById("exportBtn"),
    importInput: document.getElementById("importInput"),
    newExamBtn: document.getElementById("newExamBtn"),
    emptyAddBtn: document.getElementById("emptyAddBtn"),
    loadSamplesBtn: document.getElementById("loadSamplesBtn"),

    statPending: document.getElementById("statPending"),
    statThisWeek: document.getElementById("statThisWeek"),
    statNextTitle: document.getElementById("statNextTitle"),
    statNextCountdown: document.getElementById("statNextCountdown"),
    statProgress: document.getElementById("statProgress"),
    statProgressBar: document.getElementById("statProgressBar"),
    statAvgGrade: document.getElementById("statAvgGrade"),
    statGradedCount: document.getElementById("statGradedCount"),

    tabBtns: document.querySelectorAll(".tab-btn"),
    searchInput: document.getElementById("searchInput"),
    subjectFilter: document.getElementById("subjectFilter"),
    statusFilter: document.getElementById("statusFilter"),

    listView: document.getElementById("listView"),
    calendarView: document.getElementById("calendarView"),
    examList: document.getElementById("examList"),
    emptyState: document.getElementById("emptyState"),

    calendarTitle: document.getElementById("calendarTitle"),
    calendarGrid: document.getElementById("calendarGrid"),
    prevMonthBtn: document.getElementById("prevMonthBtn"),
    nextMonthBtn: document.getElementById("nextMonthBtn"),
    todayBtn: document.getElementById("todayBtn"),
    selectedDayTitle: document.getElementById("selectedDayTitle"),
    selectedDayExams: document.getElementById("selectedDayExams"),
    addOnSelectedDayBtn: document.getElementById("addOnSelectedDayBtn"),

    examModal: document.getElementById("examModal"),
    examForm: document.getElementById("examForm"),
    examModalTitle: document.getElementById("examModalTitle"),
    closeExamModal: document.getElementById("closeExamModal"),
    cancelExamBtn: document.getElementById("cancelExamBtn"),
    deleteExamBtn: document.getElementById("deleteExamBtn"),
    examId: document.getElementById("examId"),
    examSubject: document.getElementById("examSubject"),
    examType: document.getElementById("examType"),
    examTitle: document.getElementById("examTitle"),
    examDate: document.getElementById("examDate"),
    examTime: document.getElementById("examTime"),
    examPriority: document.getElementById("examPriority"),
    newTopicInput: document.getElementById("newTopicInput"),
    addTopicBtn: document.getElementById("addTopicBtn"),
    modalTopicsList: document.getElementById("modalTopicsList"),
    examNotes: document.getElementById("examNotes"),
    examGrade: document.getElementById("examGrade"),
    examCompleted: document.getElementById("examCompleted"),

    subjectsModal: document.getElementById("subjectsModal"),
    closeSubjectsModal: document.getElementById("closeSubjectsModal"),
    doneSubjectsBtn: document.getElementById("doneSubjectsBtn"),
    resetSubjectsBtn: document.getElementById("resetSubjectsBtn"),
    addSubjectForm: document.getElementById("addSubjectForm"),
    newSubjectName: document.getElementById("newSubjectName"),
    newSubjectColor: document.getElementById("newSubjectColor"),
    subjectsList: document.getElementById("subjectsList"),

    toast: document.getElementById("toast"),
  };

  function currentStorageKey() {
    return auth.username ? `${STORAGE_KEY}_${auth.username}` : STORAGE_KEY;
  }

  function saveState() {
    localStorage.setItem(currentStorageKey(), JSON.stringify(state));
    if (auth.isHttp && auth.username) {
      fetch("/api/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state),
      })
        .then((res) => {
          if (res.status === 401) {
            showAuthScreen("Tu sesión ha caducado. Vuelve a iniciar sesión.");
          }
        })
        .catch(() => {
          // Ignore network errors and keep localStorage copy
        });
    }
  }

  function setAuthMode(mode) {
    auth.mode = mode === "register" ? "register" : "login";
    const isReg = auth.mode === "register";
    el.authLoginTab.classList.toggle("active", !isReg);
    el.authLoginTab.setAttribute("aria-selected", String(!isReg));
    el.authRegisterTab.classList.toggle("active", isReg);
    el.authRegisterTab.setAttribute("aria-selected", String(isReg));
    el.authPassword.autocomplete = isReg ? "new-password" : "current-password";
    el.authSubmitBtn.textContent = isReg ? "Crear cuenta" : "Entrar";
    el.authError.classList.add("hidden");
  }

  function showAuthScreen(errorMsg = "", hintMsg = "") {
    auth.username = null;
    el.appShell.classList.add("hidden");
    el.authView.classList.remove("hidden");
    el.userChip.classList.add("hidden");
    el.logoutBtn.classList.add("hidden");
    if (errorMsg) {
      el.authError.textContent = errorMsg;
      el.authError.classList.remove("hidden");
    } else {
      el.authError.classList.add("hidden");
    }
    if (hintMsg) {
      el.authHint.textContent = hintMsg;
      el.authHint.classList.remove("hidden");
    } else {
      el.authHint.classList.add("hidden");
    }
  }

  function showAppForUser(username) {
    auth.username = username;
    el.authView.classList.add("hidden");
    el.appShell.classList.remove("hidden");
    if (username) {
      el.userChip.textContent = `👤 ${username}`;
      el.userChip.classList.remove("hidden");
      el.logoutBtn.classList.remove("hidden");
    }
  }

  async function syncFromServer() {
    if (!auth.isHttp) {
      renderAll();
      return;
    }
    try {
      const meRes = await fetch("/api/me");
      const me = await meRes.json();
      if (!me.authenticated) {
        if (!me.hasUsers) {
          setAuthMode("register");
          showAuthScreen("", "Crea tu primer usuario y contraseña para proteger tu agenda (si ya tenías exámenes apuntados, se guardarán en esta cuenta).");
        } else {
          setAuthMode("login");
          showAuthScreen();
        }
        return;
      }

      showAppForUser(me.username);
      const res = await fetch("/api/state");
      if (res.status === 401) {
        showAuthScreen("Inicia sesión para ver tus exámenes.");
        return;
      }
      if (!res.ok) return;
      const remote = await res.json();
      if (remote && Array.isArray(remote.subjects) && Array.isArray(remote.exams)) {
        state.theme = remote.theme === "dark" ? "dark" : "light";
        state.subjects = remote.subjects.length ? remote.subjects : structuredClone(DEFAULT_SUBJECTS);
        state.exams = remote.exams;
        localStorage.setItem(currentStorageKey(), JSON.stringify(state));
        renderAll();
      }
    } catch {
      showAuthScreen("No se pudo conectar con el servidor Flask.");
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove("show"), 2600);
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    el.themeIcon.textContent = state.theme === "dark" ? "☀️" : "🌙";
  }

  function getSubject(subjectId) {
    return (
      state.subjects.find((s) => s.id === subjectId) || {
        id: "other",
        name: "Otra asignatura",
        color: "#64748b",
      }
    );
  }

  function daysUntil(isoDate) {
    const today = new Date();
    const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const target = parseLocalDate(isoDate);
    return Math.round((target - todayMidnight) / 86400000);
  }

  function formatDateES(isoDate) {
    const d = parseLocalDate(isoDate);
    return d.toLocaleDateString("es-ES", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function getCountdownInfo(exam) {
    if (exam.completed) {
      return { label: "Realizado", cls: "badge-done" };
    }
    const diff = daysUntil(exam.date);
    if (diff < 0) {
      const abs = Math.abs(diff);
      return { label: abs === 1 ? "Fue ayer" : `Hace ${abs} días`, cls: "badge-past" };
    }
    if (diff === 0) return { label: "¡Hoy!", cls: "badge-urgent" };
    if (diff === 1) return { label: "Mañana", cls: "badge-urgent" };
    if (diff <= 3) return { label: `En ${diff} días`, cls: "badge-urgent" };
    if (diff <= 7) return { label: `En ${diff} días`, cls: "badge-soon" };
    return { label: `En ${diff} días`, cls: "badge-ok" };
  }

  function renderSubjectSelects() {
    const prevFilter = el.subjectFilter.value;
    el.subjectFilter.innerHTML = "";
    const allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = "Todas las asignaturas";
    el.subjectFilter.appendChild(allOpt);

    el.examSubject.innerHTML = "";
    state.subjects.forEach((subj) => {
      const fOpt = document.createElement("option");
      fOpt.value = subj.id;
      fOpt.textContent = subj.name;
      el.subjectFilter.appendChild(fOpt);

      const mOpt = document.createElement("option");
      mOpt.value = subj.id;
      mOpt.textContent = subj.name;
      el.examSubject.appendChild(mOpt);
    });

    if ([...el.subjectFilter.options].some((o) => o.value === prevFilter)) {
      el.subjectFilter.value = prevFilter;
    } else {
      ui.subjectFilter = "all";
      el.subjectFilter.value = "all";
    }
  }

  function renderStats() {
    const pending = state.exams
      .filter((e) => !e.completed)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.time || "").localeCompare(b.time || ""));

    const upcomingFuture = pending.filter((e) => daysUntil(e.date) >= 0);
    const thisWeek = upcomingFuture.filter((e) => daysUntil(e.date) <= 7);

    el.statPending.textContent = String(pending.length);
    el.statThisWeek.textContent =
      thisWeek.length === 1 ? "1 en los próximos 7 días" : `${thisWeek.length} en los próximos 7 días`;

    if (upcomingFuture.length > 0) {
      const next = upcomingFuture[0];
      const subj = getSubject(next.subjectId);
      const cd = getCountdownInfo(next);
      el.statNextTitle.textContent = `${subj.name} · ${next.title}`;
      el.statNextCountdown.textContent = `${cd.label} (${formatDateES(next.date)})`;
    } else if (pending.length > 0) {
      const first = pending[0];
      el.statNextTitle.textContent = `${getSubject(first.subjectId).name} · ${first.title}`;
      el.statNextCountdown.textContent = "Pendiente de marcar como realizado";
    } else {
      el.statNextTitle.textContent = "Sin pendientes";
      el.statNextCountdown.textContent = "Añade tu próximo examen";
    }

    // Topic progress across active (or all) exams
    const targetExams = pending.length ? pending : state.exams;
    let totalTopics = 0;
    let doneTopics = 0;
    targetExams.forEach((e) => {
      totalTopics += e.topics.length;
      doneTopics += e.topics.filter((t) => t.done).length;
    });
    const pct = totalTopics ? Math.round((doneTopics / totalTopics) * 100) : 0;
    el.statProgress.textContent = `${pct}%`;
    el.statProgressBar.style.width = `${pct}%`;

    const graded = state.exams.filter((e) => typeof e.grade === "number" && !Number.isNaN(e.grade));
    if (graded.length) {
      const avg = graded.reduce((acc, e) => acc + e.grade, 0) / graded.length;
      el.statAvgGrade.textContent = avg.toFixed(2);
      el.statGradedCount.textContent =
        graded.length === 1 ? "Basado en 1 examen" : `Basado en ${graded.length} exámenes`;
    } else {
      el.statAvgGrade.textContent = "—";
      el.statGradedCount.textContent = "Sin notas registradas";
    }
  }

  function getFilteredExams() {
    const q = ui.search.trim().toLowerCase();
    return state.exams
      .filter((exam) => {
        if (ui.subjectFilter !== "all" && exam.subjectId !== ui.subjectFilter) return false;
        if (ui.statusFilter === "upcoming" && exam.completed) return false;
        if (ui.statusFilter === "completed" && !exam.completed) return false;
        if (q) {
          const subj = getSubject(exam.subjectId).name.toLowerCase();
          const inTitle = exam.title.toLowerCase().includes(q);
          const inNotes = (exam.notes || "").toLowerCase().includes(q);
          const inTopics = exam.topics.some((t) => t.text.toLowerCase().includes(q));
          if (!subj.includes(q) && !inTitle && !inNotes && !inTopics) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.date.localeCompare(b.date) || (a.time || "").localeCompare(b.time || "");
      });
  }

  function renderExamList() {
    const exams = getFilteredExams();
    el.examList.innerHTML = "";

    if (exams.length === 0) {
      el.emptyState.classList.remove("hidden");
      el.loadSamplesBtn.classList.toggle("hidden", state.exams.length > 0);
      return;
    }
    el.emptyState.classList.add("hidden");

    exams.forEach((exam) => {
      const subj = getSubject(exam.subjectId);
      const cd = getCountdownInfo(exam);

      const card = document.createElement("article");
      card.className = `exam-card${exam.completed ? " completed" : ""}`;
      card.style.setProperty("--subject-color", subj.color);

      // Top row
      const top = document.createElement("div");
      top.className = "exam-card-top";

      const pill = document.createElement("span");
      pill.className = "subject-pill";
      pill.textContent = `${subj.name} · ${exam.type}`;

      const badge = document.createElement("span");
      badge.className = `countdown-badge ${cd.cls}`;
      badge.textContent = cd.label;

      top.append(pill, badge);

      // Title
      const title = document.createElement("h3");
      title.className = "exam-title";
      title.textContent = exam.title;

      // Meta
      const meta = document.createElement("div");
      meta.className = "exam-meta";
      const dateSpan = document.createElement("span");
      dateSpan.textContent = `📅 ${formatDateES(exam.date)}${exam.time ? ` · 🕒 ${exam.time}` : ""}`;
      const prioSpan = document.createElement("span");
      const prioMap = { alta: "🔴 Alta", media: "🟡 Media", baja: "🟢 Baja" };
      prioSpan.textContent = `Prioridad: ${prioMap[exam.priority] || "Media"}`;
      meta.append(dateSpan, prioSpan);

      card.append(top, title, meta);

      // Progress bar for topics
      const total = exam.topics.length;
      const done = exam.topics.filter((t) => t.done).length;
      const pct = total ? Math.round((done / total) * 100) : 0;

      const progRow = document.createElement("div");
      progRow.className = "exam-progress-row";
      const progText = document.createElement("span");
      progText.textContent = total
        ? `Contenidos: ${done}/${total} repasados (${pct}%)`
        : "Sin contenidos añadidos aún";
      const track = document.createElement("div");
      track.className = "exam-progress-track";
      const fill = document.createElement("div");
      fill.className = "exam-progress-fill";
      fill.style.width = `${pct}%`;
      track.appendChild(fill);
      progRow.append(progText, track);
      card.appendChild(progRow);

      // Topics checklist
      if (total > 0) {
        const ul = document.createElement("ul");
        ul.className = "topics-list";
        exam.topics.forEach((topic) => {
          const li = document.createElement("li");
          li.className = `topic-item${topic.done ? " done" : ""}`;

          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.checked = topic.done;
          cb.id = `chk_${exam.id}_${topic.id}`;
          cb.addEventListener("change", () => {
            topic.done = cb.checked;
            saveState();
            renderAll();
          });

          const lbl = document.createElement("label");
          lbl.htmlFor = cb.id;
          lbl.textContent = topic.text;

          li.append(cb, lbl);
          ul.appendChild(li);
        });
        card.appendChild(ul);
      }

      // Quick inline topic input
      const quickForm = document.createElement("form");
      quickForm.className = "quick-topic-form";
      const quickInput = document.createElement("input");
      quickInput.type = "text";
      quickInput.placeholder = "+ Añadir contenido que entra...";
      quickInput.setAttribute("aria-label", "Añadir contenido al examen");
      const quickBtn = document.createElement("button");
      quickBtn.type = "submit";
      quickBtn.className = "btn btn-secondary btn-sm";
      quickBtn.textContent = "Añadir";
      quickForm.append(quickInput, quickBtn);

      quickForm.addEventListener("submit", (ev) => {
        ev.preventDefault();
        const text = quickInput.value.trim();
        if (!text) return;
        exam.topics.push({ id: uid("top"), text, done: false });
        saveState();
        renderAll();
        showToast("Contenido añadido");
      });
      card.appendChild(quickForm);

      // Notes
      if (exam.notes && exam.notes.trim()) {
        const notes = document.createElement("p");
        notes.className = "exam-notes";
        notes.textContent = exam.notes;
        card.appendChild(notes);
      }

      // Footer
      const footer = document.createElement("div");
      footer.className = "exam-card-footer";

      if (typeof exam.grade === "number" && !Number.isNaN(exam.grade)) {
        const gradePill = document.createElement("span");
        gradePill.className = "grade-pill";
        gradePill.textContent = `Nota: ${exam.grade}`;
        footer.appendChild(gradePill);
      }

      const actions = document.createElement("div");
      actions.className = "card-actions";

      const toggleDoneBtn = document.createElement("button");
      toggleDoneBtn.type = "button";
      toggleDoneBtn.className = "btn btn-ghost btn-sm";
      toggleDoneBtn.textContent = exam.completed ? "Reabrir" : "✓ Hecho";
      toggleDoneBtn.addEventListener("click", () => {
        exam.completed = !exam.completed;
        saveState();
        renderAll();
        showToast(exam.completed ? "Examen marcado como realizado" : "Examen vuelto a pendientes");
      });

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-ghost btn-sm";
      editBtn.textContent = "Editar";
      editBtn.addEventListener("click", () => openExamModal(exam.id));

      actions.append(toggleDoneBtn, editBtn);
      footer.appendChild(actions);
      card.appendChild(footer);

      el.examList.appendChild(card);
    });
  }

  function renderCalendar() {
    const year = ui.calMonth.getFullYear();
    const month = ui.calMonth.getMonth();

    el.calendarTitle.textContent = ui.calMonth.toLocaleDateString("es-ES", {
      month: "long",
      year: "numeric",
    });

    const firstDay = new Date(year, month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7; // Monday = 0
    const startDate = new Date(year, month, 1 - startWeekday);

    const todayISO = toISODateLocal(new Date());
    el.calendarGrid.innerHTML = "";

    for (let i = 0; i < 42; i++) {
      const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      const iso = toISODateLocal(d);
      const dayExams = state.exams
        .filter((e) => e.date === iso)
        .filter((e) => ui.subjectFilter === "all" || e.subjectId === ui.subjectFilter);

      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cal-day";
      if (d.getMonth() !== month) cell.classList.add("other-month");
      if (iso === todayISO) cell.classList.add("today");
      if (iso === ui.selectedDay) cell.classList.add("selected");

      const num = document.createElement("span");
      num.className = "cal-day-num";
      num.textContent = String(d.getDate());
      cell.appendChild(num);

      if (dayExams.length) {
        const dots = document.createElement("div");
        dots.className = "cal-dots";
        dayExams.slice(0, 3).forEach((ex) => {
          const subj = getSubject(ex.subjectId);
          const chip = document.createElement("span");
          chip.className = "cal-chip";
          chip.style.background = subj.color;
          chip.textContent = subj.name;
          dots.appendChild(chip);
        });
        if (dayExams.length > 3) {
          const more = document.createElement("span");
          more.className = "cal-chip";
          more.style.background = "#64748b";
          more.textContent = `+${dayExams.length - 3} más`;
          dots.appendChild(more);
        }
        cell.appendChild(dots);
      }

      cell.addEventListener("click", () => {
        ui.selectedDay = iso;
        renderCalendar();
      });

      el.calendarGrid.appendChild(cell);
    }

    renderSelectedDayPanel();
  }

  function renderSelectedDayPanel() {
    const d = parseLocalDate(ui.selectedDay);
    el.selectedDayTitle.textContent = d.toLocaleDateString("es-ES", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });

    const dayExams = state.exams
      .filter((e) => e.date === ui.selectedDay)
      .sort((a, b) => (a.time || "").localeCompare(b.time || ""));

    el.selectedDayExams.innerHTML = "";

    if (!dayExams.length) {
      const p = document.createElement("p");
      p.className = "field-hint";
      p.textContent = "No hay exámenes apuntados para este día.";
      el.selectedDayExams.appendChild(p);
      return;
    }

    dayExams.forEach((ex) => {
      const subj = getSubject(ex.subjectId);
      const box = document.createElement("div");
      box.className = "day-exam-mini";
      box.style.setProperty("--subject-color", subj.color);

      const top = document.createElement("div");
      top.className = "day-exam-mini-top";
      const strong = document.createElement("strong");
      strong.textContent = `${subj.name}${ex.time ? ` · ${ex.time}` : ""}`;
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-ghost btn-sm";
      editBtn.textContent = "Editar";
      editBtn.addEventListener("click", () => openExamModal(ex.id));
      top.append(strong, editBtn);

      const title = document.createElement("div");
      title.textContent = ex.title;

      const topicsSummary = document.createElement("div");
      topicsSummary.className = "field-hint";
      if (ex.topics.length) {
        const done = ex.topics.filter((t) => t.done).length;
        topicsSummary.textContent = `Temario (${done}/${ex.topics.length}): ${ex.topics.map((t) => t.text).join(" · ")}`;
      } else {
        topicsSummary.textContent = "Sin contenidos especificados";
      }

      box.append(top, title, topicsSummary);
      el.selectedDayExams.appendChild(box);
    });
  }

  function renderModalTopics() {
    el.modalTopicsList.innerHTML = "";
    ui.modalTopics.forEach((topic, idx) => {
      const li = document.createElement("li");
      li.className = "modal-topic-row";

      const span = document.createElement("span");
      span.textContent = topic.text;

      const rmBtn = document.createElement("button");
      rmBtn.type = "button";
      rmBtn.className = "icon-btn";
      rmBtn.title = "Quitar contenido";
      rmBtn.textContent = "✕";
      rmBtn.addEventListener("click", () => {
        ui.modalTopics.splice(idx, 1);
        renderModalTopics();
      });

      li.append(span, rmBtn);
      el.modalTopicsList.appendChild(li);
    });
  }

  function addTopicsFromInput() {
    const raw = el.newTopicInput.value;
    const lines = raw
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!lines.length) return;
    lines.forEach((text) => {
      ui.modalTopics.push({ id: uid("top"), text, done: false });
    });
    el.newTopicInput.value = "";
    renderModalTopics();
    el.newTopicInput.focus();
  }

  function openExamModal(examId = null, prefillDate = null) {
    renderSubjectSelects();
    el.examForm.reset();

    if (examId) {
      const exam = state.exams.find((e) => e.id === examId);
      if (!exam) return;
      el.examModalTitle.textContent = "Editar examen";
      el.examId.value = exam.id;
      el.examSubject.value = exam.subjectId;
      el.examType.value = exam.type || "Parcial";
      el.examTitle.value = exam.title;
      el.examDate.value = exam.date;
      el.examTime.value = exam.time || "";
      el.examPriority.value = exam.priority || "media";
      el.examNotes.value = exam.notes || "";
      el.examGrade.value = exam.grade !== null && exam.grade !== undefined ? String(exam.grade) : "";
      el.examCompleted.checked = Boolean(exam.completed);
      ui.modalTopics = exam.topics.map((t) => ({ ...t }));
      el.deleteExamBtn.classList.remove("hidden");
    } else {
      el.examModalTitle.textContent = "Nuevo examen";
      el.examId.value = "";
      el.examDate.value = prefillDate || toISODateLocal(new Date());
      el.examPriority.value = "media";
      ui.modalTopics = [];
      el.deleteExamBtn.classList.add("hidden");
    }

    renderModalTopics();
    el.examModal.showModal();
  }

  function renderSubjectsModal() {
    el.subjectsList.innerHTML = "";
    state.subjects.forEach((subj) => {
      const li = document.createElement("li");
      li.className = "subject-row";

      const left = document.createElement("div");
      left.className = "subject-row-left";
      const dot = document.createElement("span");
      dot.className = "color-dot";
      dot.style.background = subj.color;
      const name = document.createElement("span");
      name.textContent = subj.name;
      left.append(dot, name);

      const rmBtn = document.createElement("button");
      rmBtn.type = "button";
      rmBtn.className = "btn btn-ghost btn-sm";
      rmBtn.textContent = "Eliminar";
      rmBtn.disabled = state.subjects.length <= 1;
      rmBtn.addEventListener("click", () => {
        const used = state.exams.some((e) => e.subjectId === subj.id);
        if (used && !confirm(`Hay exámenes en "${subj.name}". Si la eliminas aparecerán como "Otra asignatura". ¿Continuar?`)) {
          return;
        }
        state.subjects = state.subjects.filter((s) => s.id !== subj.id);
        saveState();
        renderSubjectsModal();
        renderAll();
      });

      li.append(left, rmBtn);
      el.subjectsList.appendChild(li);
    });
  }

  function renderAll() {
    applyTheme();
    renderSubjectSelects();
    renderStats();
    renderExamList();
    if (ui.view === "calendar") {
      renderCalendar();
    }
  }

  // Event bindings
  el.themeToggle.addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    saveState();
    applyTheme();
  });

  el.tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.view = btn.dataset.view;
      el.tabBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      el.listView.classList.toggle("hidden", ui.view !== "list");
      el.calendarView.classList.toggle("hidden", ui.view !== "calendar");
      if (ui.view === "calendar") renderCalendar();
    });
  });

  el.searchInput.addEventListener("input", () => {
    ui.search = el.searchInput.value;
    renderExamList();
  });

  el.subjectFilter.addEventListener("change", () => {
    ui.subjectFilter = el.subjectFilter.value;
    renderExamList();
    if (ui.view === "calendar") renderCalendar();
  });

  el.statusFilter.addEventListener("change", () => {
    ui.statusFilter = el.statusFilter.value;
    renderExamList();
  });

  el.newExamBtn.addEventListener("click", () => openExamModal());
  el.emptyAddBtn.addEventListener("click", () => openExamModal());
  el.addOnSelectedDayBtn.addEventListener("click", () => openExamModal(null, ui.selectedDay));

  el.loadSamplesBtn.addEventListener("click", () => {
    const samples = getSampleExams();
    state.exams.push(...samples);
    saveState();
    renderAll();
    showToast("Ejemplos de 4º ESO cargados");
  });

  el.addTopicBtn.addEventListener("click", addTopicsFromInput);
  el.newTopicInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addTopicsFromInput();
    }
  });

  el.closeExamModal.addEventListener("click", () => el.examModal.close());
  el.cancelExamBtn.addEventListener("click", () => el.examModal.close());

  el.deleteExamBtn.addEventListener("click", () => {
    const id = el.examId.value;
    if (!id) return;
    if (!confirm("¿Seguro que quieres eliminar este examen?")) return;
    state.exams = state.exams.filter((e) => e.id !== id);
    saveState();
    el.examModal.close();
    renderAll();
    showToast("Examen eliminado");
  });

  el.examForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (el.newTopicInput.value.trim()) {
      addTopicsFromInput();
    }

    const gradeRaw = el.examGrade.value.trim();
    const gradeNum = gradeRaw === "" ? null : Number(gradeRaw);

    const payload = {
      id: el.examId.value || uid("ex"),
      subjectId: el.examSubject.value,
      type: el.examType.value,
      title: el.examTitle.value.trim(),
      date: el.examDate.value,
      time: el.examTime.value,
      priority: el.examPriority.value,
      notes: el.examNotes.value.trim(),
      completed: el.examCompleted.checked,
      grade: gradeNum !== null && !Number.isNaN(gradeNum) ? gradeNum : null,
      topics: ui.modalTopics.map((t) => ({ ...t })),
    };

    const existingIdx = state.exams.findIndex((ex) => ex.id === payload.id);
    if (existingIdx >= 0) {
      state.exams[existingIdx] = payload;
      showToast("Examen actualizado");
    } else {
      state.exams.push(payload);
      showToast("Examen guardado");
    }

    ui.selectedDay = payload.date;
    saveState();
    el.examModal.close();
    renderAll();
  });

  // Calendar navigation
  el.prevMonthBtn.addEventListener("click", () => {
    ui.calMonth = new Date(ui.calMonth.getFullYear(), ui.calMonth.getMonth() - 1, 1);
    renderCalendar();
  });

  el.nextMonthBtn.addEventListener("click", () => {
    ui.calMonth = new Date(ui.calMonth.getFullYear(), ui.calMonth.getMonth() + 1, 1);
    renderCalendar();
  });

  el.todayBtn.addEventListener("click", () => {
    const now = new Date();
    ui.calMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    ui.selectedDay = toISODateLocal(now);
    renderCalendar();
  });

  // Subjects modal
  el.manageSubjectsBtn.addEventListener("click", () => {
    renderSubjectsModal();
    el.subjectsModal.showModal();
  });

  el.closeSubjectsModal.addEventListener("click", () => el.subjectsModal.close());
  el.doneSubjectsBtn.addEventListener("click", () => el.subjectsModal.close());

  el.addSubjectForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = el.newSubjectName.value.trim();
    if (!name) return;
    state.subjects.push({
      id: uid("sub"),
      name,
      color: el.newSubjectColor.value || "#6366f1",
    });
    el.newSubjectName.value = "";
    saveState();
    renderSubjectsModal();
    renderAll();
    showToast("Asignatura añadida");
  });

  el.resetSubjectsBtn.addEventListener("click", () => {
    if (!confirm("¿Restaurar la lista predeterminada de asignaturas de 4º ESO?")) return;
    state.subjects = structuredClone(DEFAULT_SUBJECTS);
    saveState();
    renderSubjectsModal();
    renderAll();
    showToast("Asignaturas restauradas");
  });

  // Export / Import JSON
  el.exportBtn.addEventListener("click", () => {
    const data = JSON.stringify(state, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `examenes-4eso-${toISODateLocal(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Copia exportada");
  });

  el.importInput.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.exams) || !Array.isArray(parsed.subjects)) {
        throw new Error("Formato inválido");
      }
      state.subjects = parsed.subjects.length ? parsed.subjects : structuredClone(DEFAULT_SUBJECTS);
      state.exams = parsed.exams;
      if (parsed.theme === "dark" || parsed.theme === "light") {
        state.theme = parsed.theme;
      }
      saveState();
      renderAll();
      showToast("Copia importada correctamente");
    } catch {
      alert("No se pudo importar el archivo. Comprueba que sea una copia JSON válida de esta app.");
    } finally {
      el.importInput.value = "";
    }
  });

  // Auth events
  el.authLoginTab.addEventListener("click", () => setAuthMode("login"));
  el.authRegisterTab.addEventListener("click", () => setAuthMode("register"));

  el.authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    el.authError.classList.add("hidden");
    const username = el.authUsername.value.trim();
    const password = el.authPassword.value;
    const endpoint = auth.mode === "register" ? "/api/register" : "/api/login";

    el.authSubmitBtn.disabled = true;
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        el.authError.textContent = data.error || "No se pudo completar el acceso.";
        el.authError.classList.remove("hidden");
        return;
      }
      el.authPassword.value = "";
      await syncFromServer();
      showToast(`Bienvenido, ${data.username}`);
    } catch {
      el.authError.textContent = "Error de conexión con el servidor.";
      el.authError.classList.remove("hidden");
    } finally {
      el.authSubmitBtn.disabled = false;
    }
  });

  el.logoutBtn.addEventListener("click", async () => {
    try {
      await fetch("/api/logout", { method: "POST" });
    } catch {
      // Ignore network error
    }
    state.exams = [];
    state.subjects = structuredClone(DEFAULT_SUBJECTS);
    state.theme = "light";
    applyTheme();
    setAuthMode("login");
    showAuthScreen("", "Has cerrado sesión.");
  });

  // Initial load
  if (auth.isHttp) {
    el.appShell.classList.add("hidden");
    syncFromServer();
  } else {
    renderAll();
  }
})();
