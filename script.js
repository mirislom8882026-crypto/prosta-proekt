const STORAGE_KEY = "kaspi_cash_tracker_by_date_v3";
const LEGACY_KEYS = ["kaspi_cash_tracker_by_date_v2", "kaspi_cash_tracker_v1"];

const GOOGLE_SHEET_URL = "https://script.google.com/macros/s/AKfycbyfkvy9lNt5QdNmZnh7LMl8UK6CrLWRTQMR7mTj96K6I70E34xU3Z3_r0sk6Tgq1kIT9g/exec";

const syncStatusEl = document.getElementById("syncStatus");
const syncStatusTextEl = document.getElementById("syncStatusText");
const savedDatesBar = document.getElementById("savedDatesBar");

function setSyncStatus(state, message) {
  if (!syncStatusEl || !syncStatusTextEl) return;
  syncStatusEl.className = "sync-status " + state;
  syncStatusTextEl.textContent = message;
}

function sendToGoogleSheet(action, type, amount, dateStr) {
  if (!GOOGLE_SHEET_URL || !GOOGLE_SHEET_URL.startsWith("https://script.google.com/")) {
    setSyncStatus("error", "Apps Script URL нотўғри");
    return;
  }

  const typeLabel = type === "kaspi" ? "kaspi" : "наличными";
  const payload = {
    action: action,
    type: typeLabel,
    amount: amount,
    date: dateStr
  };

  setSyncStatus("sending", "Google Sheets га юборилмоқда...");

  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  })
    .then(() => {
      setSyncStatus("ok", action === "delete" ? "Ўчирилгани (қизил) юборилди" : "Қўшилгани Excel га юборилди");
    })
    .catch((err) => {
      console.error("Google Sheet POST хатоси:", err);
      const params = new URLSearchParams({
        action: action,
        type: typeLabel,
        amount: String(amount),
        date: String(dateStr || "")
      });
      fetch(`${GOOGLE_SHEET_URL}?${params.toString()}`, { mode: "no-cors" })
        .then(() => setSyncStatus("ok", "Захира усулда юборилди"))
        .catch(() => setSyncStatus("error", "Интернет ёки Apps Script рухсатини текширинг"));
    });
}

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(iso) {
  if (iso === getTodayISO()) return "Сегодня";
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

const todayISO = getTodayISO();
let selectedDate = todayISO;
let allData = loadData();
let selectedType = "kaspi";
let pendingDelete = null;

const dateToggleBtn = document.getElementById("dateToggleBtn");
const selectedDateLabel = document.getElementById("selectedDateLabel");
const datePicker = document.getElementById("datePicker");
const amountInput = document.getElementById("amountInput");
const toggleBtns = document.querySelectorAll(".toggle-btn");
const addBtn = document.getElementById("addBtn");
const kaspiList = document.getElementById("kaspiList");
const cashList = document.getElementById("cashList");
const kaspiSubtotal = document.getElementById("kaspiSubtotal");
const cashSubtotal = document.getElementById("cashSubtotal");
const totalLabel = document.getElementById("totalLabel");
const grandTotal = document.getElementById("grandTotal");

const deleteModal = document.getElementById("deleteModal");
const modalAmount = document.getElementById("modalAmount");
const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");
const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");

function normalizeBucket(bucket) {
  return {
    kaspi: Array.isArray(bucket?.kaspi) ? bucket.kaspi : [],
    cash: Array.isArray(bucket?.cash) ? bucket.cash : []
  };
}

function ensureDateBucket(iso) {
  if (!allData[iso]) {
    allData[iso] = { kaspi: [], cash: [] };
  } else {
    allData[iso] = normalizeBucket(allData[iso]);
  }
  return allData[iso];
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        const clean = {};
        Object.keys(parsed).forEach((k) => {
          clean[k] = normalizeBucket(parsed[k]);
        });
        return clean;
      }
    }

    // Эски версиялардаги маълумотларни йўқотмасдан кўчириб ўтиш
    const v2Raw = localStorage.getItem(LEGACY_KEYS[0]);
    if (v2Raw) {
      const parsed = JSON.parse(v2Raw);
      if (parsed && typeof parsed === "object") {
        const clean = {};
        Object.keys(parsed).forEach((k) => {
          clean[k] = normalizeBucket(parsed[k]);
        });
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
        return clean;
      }
    }

    const v1Raw = localStorage.getItem(LEGACY_KEYS[1]);
    if (v1Raw) {
      const legacy = JSON.parse(v1Raw);
      const migrated = {
        [todayISO]: normalizeBucket(legacy)
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }

    const initial = {
      [todayISO]: { kaspi: [54000, 120000, 40000], cash: [] }
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  } catch {
    return { [todayISO]: { kaspi: [], cash: [] } };
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(allData));
  } catch (e) {
    console.error("localStorage сақлаш хатоси:", e);
  }
}

function formatNumber(num) {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function renderSavedDates() {
  if (!savedDatesBar) return;
  savedDatesBar.innerHTML = "";

  const dates = Object.keys(allData)
    .filter((d) => {
      const b = normalizeBucket(allData[d]);
      return b.kaspi.length > 0 || b.cash.length > 0 || d === todayISO || d === selectedDate;
    })
    .sort((a, b) => b.localeCompare(a));

  dates.forEach((iso) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "date-chip" + (iso === selectedDate ? " active" : "");
    btn.textContent = formatDisplayDate(iso);
    btn.addEventListener("click", () => {
      selectedDate = iso;
      render();
    });
    savedDatesBar.appendChild(btn);
  });
}

function renderList(container, items, type) {
  container.innerHTML = "";
  if (items.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "Пусто";
    container.appendChild(empty);
    return;
  }

  items.forEach((amount, index) => {
    const row = document.createElement("div");
    row.className = "item";

    const span = document.createElement("span");
    span.className = "item-amount";
    span.textContent = formatNumber(amount);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "delete-btn";
    delBtn.textContent = "×";
    delBtn.title = "Ўчириш";
    delBtn.addEventListener("click", () => openDeleteModal(type, index, amount));

    row.appendChild(span);
    row.appendChild(delBtn);
    container.appendChild(row);
  });
}

function render() {
  const dayData = ensureDateBucket(selectedDate);
  const label = formatDisplayDate(selectedDate);

  selectedDateLabel.textContent = label;
  datePicker.value = selectedDate;
  totalLabel.textContent = `Общая сумма (${label})`;

  renderSavedDates();
  renderList(kaspiList, dayData.kaspi, "kaspi");
  renderList(cashList, dayData.cash, "cash");

  const kaspiSum = dayData.kaspi.reduce((sum, n) => sum + n, 0);
  const cashSum = dayData.cash.reduce((sum, n) => sum + n, 0);
  const total = kaspiSum + cashSum;

  kaspiSubtotal.textContent = `${formatNumber(kaspiSum)} ₸`;
  cashSubtotal.textContent = `${formatNumber(cashSum)} ₸`;
  grandTotal.textContent = `${formatNumber(total)} ₸`;
}

function addAmount() {
  const digits = amountInput.value.replace(/\D/g, "");
  const value = parseInt(digits, 10);
  if (!value || value <= 0) {
    amountInput.focus();
    return;
  }
  const dayData = ensureDateBucket(selectedDate);
  dayData[selectedType].push(value);
  saveData();
  sendToGoogleSheet("add", selectedType, value, selectedDate);
  render();
  amountInput.value = "";
  amountInput.focus();
}

function openDeleteModal(type, index, amount) {
  pendingDelete = { type, index };
  const label = type === "kaspi" ? "kaspi" : "наличными";
  modalAmount.textContent = `${formatNumber(amount)} (${label})`;
  deleteModal.classList.add("open");
  deleteModal.setAttribute("aria-hidden", "false");
}

function closeDeleteModal() {
  pendingDelete = null;
  deleteModal.classList.remove("open");
  deleteModal.setAttribute("aria-hidden", "true");
}

dateToggleBtn.addEventListener("click", () => {
  if (typeof datePicker.showPicker === "function") {
    datePicker.showPicker();
  } else {
    datePicker.click();
  }
});

datePicker.addEventListener("change", (e) => {
  if (e.target.value) {
    selectedDate = e.target.value;
    ensureDateBucket(selectedDate);
    saveData();
    render();
  }
});

toggleBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    toggleBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedType = btn.dataset.type;
  });
});

amountInput.addEventListener("input", () => {
  const digits = amountInput.value.replace(/\D/g, "");
  amountInput.value = digits ? formatNumber(digits) : "";
});

amountInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    addAmount();
  }
});

addBtn.addEventListener("click", addAmount);

cancelDeleteBtn.addEventListener("click", closeDeleteModal);
confirmDeleteBtn.addEventListener("click", () => {
  if (!pendingDelete) return;
  const dayData = ensureDateBucket(selectedDate);
  const deletedAmount = dayData[pendingDelete.type][pendingDelete.index];
  sendToGoogleSheet("delete", pendingDelete.type, deletedAmount, selectedDate);

  dayData[pendingDelete.type].splice(pendingDelete.index, 1);
  saveData();
  render();
  closeDeleteModal();
});

deleteModal.addEventListener("click", (e) => {
  if (e.target === deleteModal) closeDeleteModal();
});

render();
