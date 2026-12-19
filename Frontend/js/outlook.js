// API base URL comes from js/api-config.js (loaded before this file)
const API_BASE_URL = window.API_URL;

const token = localStorage.getItem("token");

if (!token) {
  window.location.href = "./login.html";
}

// ----------------------------------------
// Helpers
// ----------------------------------------

const esc = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

async function api(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

  if (response.status === 401) {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "./login.html";
    throw new Error("Session expired");
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  return { ok: response.ok, status: response.status, data };
}

// ----------------------------------------
// ISO week maths
// ----------------------------------------
// Weeks are handled entirely in UTC so the user's timezone can't
// slide a date into the neighbouring week. A week is identified by
// its Thursday, which uniquely determines the ISO week number.

function thursdayOfIsoWeek(year, week) {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const dow = jan4.getUTCDay() || 7; // Mon=1 .. Sun=7
  const week1Monday = new Date(jan4);
  week1Monday.setUTCDate(jan4.getUTCDate() - dow + 1);

  const monday = new Date(week1Monday);
  monday.setUTCDate(week1Monday.getUTCDate() + (week - 1) * 7);

  const thursday = new Date(monday);
  thursday.setUTCDate(monday.getUTCDate() + 3);
  return thursday;
}

function weekKeyFromUTCDate(t) {
  const d = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day); // Thursday of this week

  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);

  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function currentWeekKey() {
  const now = new Date();
  return weekKeyFromUTCDate(
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
  );
}

function shiftWeek(key, delta) {
  const [year, week] = key.split("-W").map(Number);
  const thursday = thursdayOfIsoWeek(year, week);
  thursday.setUTCDate(thursday.getUTCDate() + delta * 7);
  return weekKeyFromUTCDate(thursday);
}

function weekBounds(key) {
  const [year, week] = key.split("-W").map(Number);
  const thursday = thursdayOfIsoWeek(year, week);

  const monday = new Date(thursday);
  monday.setUTCDate(thursday.getUTCDate() - 3);

  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  return { monday, sunday };
}

const shortDate = (d) =>
  d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function weekRangeLabel(key) {
  const { monday, sunday } = weekBounds(key);
  const sameMonth =
    monday.getUTCMonth() === sunday.getUTCMonth() &&
    monday.getUTCFullYear() === sunday.getUTCFullYear();

  if (sameMonth) {
    const month = monday.toLocaleDateString("en-GB", {
      month: "short",
      timeZone: "UTC",
    });
    return `${monday.getUTCDate()} – ${sunday.getUTCDate()} ${month} ${sunday.getUTCFullYear()}`;
  }

  return `${shortDate(monday)} ${monday.getUTCFullYear()} – ${shortDate(sunday)} ${sunday.getUTCFullYear()}`;
}

// ----------------------------------------
// State
// ----------------------------------------

const BIAS_META = {
  buy: {
    label: "BUY",
    icon: "🟢",
    cls: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
  },
  sell: {
    label: "SELL",
    icon: "🔴",
    cls: "bg-red-500/10 text-red-400 border-red-500/30",
  },
  watch: {
    label: "WATCH",
    icon: "👀",
    cls: "bg-orange-500/10 text-orange-400 border-orange-500/30",
  },
};

let selectedWeek = currentWeekKey();
let entries = [];
let editingId = null;

const loadingState = document.getElementById("loadingState");
const errorState = document.getElementById("errorState");
const errorStateMessage = document.getElementById("errorStateMessage");
const retryButton = document.getElementById("retryButton");
const addForm = document.getElementById("addOutlookForm");
const addOutlookButton = document.getElementById("addOutlookButton");
const cancelEditButton = document.getElementById("cancelEdit");
const pairInput = document.getElementById("pairInput");
const biasInput = document.getElementById("biasInput");
const noteInput = document.getElementById("noteInput");
const outlookList = document.getElementById("outlookList");
const emptyState = document.getElementById("emptyState");
const weekLabel = document.getElementById("weekLabel");
const weekRange = document.getElementById("weekRange");
const thisWeekBar = document.getElementById("thisWeekBar");
const tally = document.getElementById("tally");

// ----------------------------------------
// Week chrome
// ----------------------------------------

function renderWeekChrome() {
  const isCurrent = selectedWeek === currentWeekKey();
  const [year, week] = selectedWeek.split("-W");

  weekLabel.textContent = isCurrent ? "This week" : `Week ${week} ${year}`;
  weekRange.textContent = weekRangeLabel(selectedWeek);
  thisWeekBar.classList.toggle("hidden", isCurrent);
}

// ----------------------------------------
// List
// ----------------------------------------

function renderTally() {
  const counts = { buy: 0, sell: 0, watch: 0 };
  entries.forEach((e) => {
    if (counts[e.bias] !== undefined) counts[e.bias] += 1;
  });

  tally.classList.toggle("hidden", entries.length === 0);
  tally.innerHTML = "";

  if (!entries.length) return;

  const chips = [
    { text: `${entries.length} pair${entries.length === 1 ? "" : "s"}`, cls: "bg-white/5 text-gray-300 border-white/10" },
    { text: `${counts.buy} buy`, cls: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" },
    { text: `${counts.sell} sell`, cls: "bg-red-500/10 text-red-400 border-red-500/30" },
    { text: `${counts.watch} watch`, cls: "bg-orange-500/10 text-orange-400 border-orange-500/30" },
  ];

  chips.forEach((chip) => {
    const span = document.createElement("span");
    span.className = `px-3 py-1.5 rounded-full border font-semibold ${chip.cls}`;
    span.textContent = chip.text;
    tally.appendChild(span);
  });
}

function renderList() {
  const hasEntries = entries.length > 0;
  outlookList.classList.toggle("hidden", !hasEntries);
  emptyState.classList.toggle("hidden", hasEntries);
  outlookList.innerHTML = "";

  renderTally();

  entries.forEach((item) => {
    const meta = BIAS_META[item.bias] || BIAS_META.watch;
    const isEditing = editingId === item._id;

    const li = document.createElement("li");
    li.className =
      "rounded-xl border px-5 py-4 transition " +
      (isEditing
        ? "border-orange-500/50 bg-orange-500/5"
        : "border-white/10 bg-[#101010]");

    li.innerHTML = `
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-mono font-bold text-white">${esc(item.pair)}</span>
            <span class="px-2 py-0.5 rounded-full border text-[11px] font-bold tracking-wide ${meta.cls}">
              ${meta.icon} ${meta.label}
            </span>
          </div>
          ${
            item.note
              ? `<p class="mt-1.5 text-sm text-gray-400 break-words">${esc(item.note)}</p>`
              : ""
          }
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <button type="button" data-edit
            class="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-gray-300 hover:text-white hover:border-white/25 transition">
            ${isEditing ? "Editing…" : "Edit"}
          </button>
          <button type="button" data-delete
            class="px-3 py-1.5 rounded-lg border border-red-500/30 text-xs text-red-400 hover:bg-red-500/10 transition">
            Delete
          </button>
        </div>
      </div>`;

    li.querySelector("[data-delete]").addEventListener("click", async () => {
      if (!confirm(`Remove ${item.pair} from this week's outlook?`)) return;

      const { ok, data } = await api(`/outlook/${item._id}`, {
        method: "DELETE",
      });

      if (ok) {
        if (editingId === item._id) resetForm();
        await loadOutlook();
      } else {
        alert(data?.message || "Could not remove that pair.");
      }
    });

    li.querySelector("[data-edit]").addEventListener("click", () => {
      if (editingId === item._id) {
        resetForm();
        renderList();
        return;
      }

      editingId = item._id;
      pairInput.value = item.pair;
      biasInput.value = item.bias;
      noteInput.value = item.note || "";
      addOutlookButton.textContent = "Save Changes";
      cancelEditButton.classList.remove("hidden");
      renderList();

      pairInput.focus();
      addForm.scrollIntoView({ behavior: "smooth", block: "center" });
    });

    outlookList.appendChild(li);
  });
}

function resetForm() {
  editingId = null;
  addForm.reset();
  biasInput.value = "watch";
  addOutlookButton.textContent = "Add Pair";
  cancelEditButton.classList.add("hidden");
}

// ----------------------------------------
// Loading
// ----------------------------------------

async function loadOutlook() {
  loadingState.classList.remove("hidden");
  errorState.classList.add("hidden");

  const { ok, data } = await api(`/outlook?week=${encodeURIComponent(selectedWeek)}`);

  loadingState.classList.add("hidden");

  if (ok && data) {
    entries = data.data || [];
    addForm.classList.remove("hidden");
    renderList();
    return;
  }

  addForm.classList.add("hidden");
  outlookList.classList.add("hidden");
  emptyState.classList.add("hidden");
  tally.classList.add("hidden");
  errorStateMessage.textContent =
    data?.message || "Could not load your outlook.";
  errorState.classList.remove("hidden");
}

// ----------------------------------------
// Events
// ----------------------------------------

document.getElementById("prevWeek").addEventListener("click", async () => {
  selectedWeek = shiftWeek(selectedWeek, -1);
  resetForm();
  renderWeekChrome();
  await loadOutlook();
});

document.getElementById("nextWeek").addEventListener("click", async () => {
  selectedWeek = shiftWeek(selectedWeek, 1);
  resetForm();
  renderWeekChrome();
  await loadOutlook();
});

document.getElementById("jumpThisWeek").addEventListener("click", async () => {
  selectedWeek = currentWeekKey();
  resetForm();
  renderWeekChrome();
  await loadOutlook();
});

retryButton.addEventListener("click", loadOutlook);

cancelEditButton.addEventListener("click", () => {
  resetForm();
  renderList();
});

addForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const pair = pairInput.value.trim();
  const bias = biasInput.value;
  const note = noteInput.value.trim();

  if (!pair) return;

  addOutlookButton.disabled = true;
  addOutlookButton.textContent = editingId ? "Saving…" : "Adding…";

  try {
    const isEdit = Boolean(editingId);

    const { ok, data } = await api(
      isEdit ? `/outlook/${editingId}` : "/outlook",
      {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isEdit ? { pair, bias, note } : { pair, bias, note, week: selectedWeek }
        ),
      }
    );

    if (ok) {
      resetForm();
      await loadOutlook();
    } else {
      alert(data?.message || "Could not save that pair.");
    }
  } finally {
    addOutlookButton.disabled = false;
    if (!editingId) addOutlookButton.textContent = "Add Pair";
  }
});

// ----------------------------------------
// Boot
// ----------------------------------------

renderWeekChrome();
loadOutlook();
