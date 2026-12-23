const STORAGE_KEY = "kaspi_cash_tracker_by_date_v2";
const LEGACY_STORAGE_KEY = "kaspi_cash_tracker_v1";

// Ўзингизнинг Apps Script URL манзилингизни шу ерга қўйинг:
const GOOGLE_SHEET_URL = "https://script.google.com/macros/s/AKfycbxaz4ILbiqsJSGxEe4sy-l3S-Ww9Ip8AwrYPZOs2Tg1D1Ka7_4QCTjRUwVJLFZbBj-lLA/exec";

function sendToGoogleSheet(action, type, amount, dateStr) {
  if (!GOOGLE_SHEET_URL || GOOGLE_SHEET_URL.includes("СИЗНИНГ_")) return;

  const typeLabel = type === "kaspi" ? "kaspi" : "наличными";

  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      action: action, // "add" ёки "delete"
      type: typeLabel,
      amount: amount,
      date: dateStr
    })
  }).catch((err) => console.error("Google Sheet хатоси:", err));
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
let pendingDelete = null; // { type: 'kaspi' | 'cash', index: number }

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

function ensureDateBucket(iso) {
  if (!allData[iso]) {
    allData[iso] = { kaspi: [], cash: [] };
  }
  return allData[iso];
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    }

    // Эски маълумотлар бўлса, бугунги санага кўчириб ўтиш
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      const migrated = {
        [todayISO]: {
          kaspi: Array.isArray(legacy.kaspi) ? legacy.kaspi : [],
          cash: Array.isArray(legacy.cash) ? legacy.cash : []
        }
      };
      return migrated;
    }

    return {
      [todayISO]: {
        kaspi: [54000, 120000, 40000],
        cash: []
      }
    };
  } catch {
    return {
      [todayISO]: { kaspi: [], cash: [] }
    };
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(allData));
}

function formatNumber(num) {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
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
