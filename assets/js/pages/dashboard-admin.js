import { registerRoute } from "../router.js";
import { requireAuth } from "../auth.js";
import { getUsers, getCredits, getTransactions, updateCreditStatus } from "../api.js";
import { renderLineChart } from "../charts.js";
import { formatNumber, formatCurrency, formatShortDate, renderList, createElement } from "../ui.js";

let chartInstance;
let cachedUsers = [];
let cachedCredits = [];
let cachedTransactions = [];
let detailModal;
let detailBody;
let detailCloseBtn;

function setupDetailModal() {
  detailModal = document.querySelector("[data-admin-modal]");
  detailBody = document.querySelector("[data-admin-modal-body]");
  detailCloseBtn = document.querySelector("[data-admin-modal-close]");

  if (!detailModal || !detailCloseBtn) return;

  detailCloseBtn.addEventListener("click", () => detailModal.classList.remove("is-open"));
  detailModal.addEventListener("click", (event) => {
    if (event.target === detailModal) {
      detailModal.classList.remove("is-open");
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      detailModal.classList.remove("is-open");
    }
  });
}

function openCreditDetails(credit, producer) {
  if (!detailModal || !detailBody) return;

  detailBody.innerHTML = `
    <h2>Detalhes do crédito ${credit.id}</h2>
    <p><strong>Produtor:</strong> ${producer?.name ?? "Produtor desconhecido"}</p>
    <p><strong>Status:</strong> ${credit.status.replace(/_/g, " ")}</p>
    <p><strong>Área monitorada:</strong> ${credit.area} ha</p>
    <p><strong>Quantidade:</strong> ${credit.quantity} tCO₂</p>
    <p><strong>Preço sugerido:</strong> ${formatCurrency(credit.pricePerTon ?? 0)} / tCO₂</p>
    <p><strong>Descrição:</strong> ${credit.description ?? "Sem descrição cadastrada."}</p>
    <p><strong>Validação IA:</strong> ${
      credit.coveragePercent
        ? `${credit.coveragePercent}% de cobertura com confiança ${(Math.round((credit.confidence ?? 0) * 100))}%`
        : "Aguardando análise automática"
    }</p>
    <p><strong>Observação:</strong> ${credit.note ?? "Nenhuma observação adicionada."}</p>
  `;

  detailModal.classList.add("is-open");
  detailCloseBtn?.focus();
}

function updateHero(user) {
  const nameEl = document.querySelector("[data-user-name]");
  if (nameEl) {
    nameEl.textContent = `Olá, ${user.name}`;
  }
}

function renderStats({ users, credits, transactions }) {
  const totalHectares = credits.reduce((acc, credit) => acc + credit.area, 0);
  const pending = credits.filter((credit) => credit.status === "pendente_auditoria").length;
  const stats = [
    { label: "Usuários ativos", value: formatNumber(users.length) },
    { label: "Créditos cadastrados", value: formatNumber(credits.length) },
    { label: "Hectares monitorados", value: formatNumber(totalHectares) },
    {
      label: "Volume transacionado",
      value: formatCurrency(transactions.reduce((acc, trx) => acc + trx.value, 0)),
    },
    { label: "Pendentes validação", value: formatNumber(pending) },
  ];

  const container = document.querySelector("[data-stats]");
  if (!container) return;
  container.innerHTML = stats
    .map(
      (stat) => `
      <article class="card stat-card">
        <strong>${stat.value}</strong>
        <span class="text-muted">${stat.label}</span>
      </article>
    `
    )
    .join("");
}

function bindValidationActions(credits) {
  document.querySelectorAll("[data-action='aprovar']").forEach((button) => {
    button.addEventListener("click", () => {
      const creditId = button.dataset.creditId;
      updateCreditStatus(creditId, "aprovado").then(() => {
        const target = cachedCredits.find((item) => item.id === creditId);
        if (target) {
          target.status = "aprovado";
          target.auditedAt = new Date().toISOString();
        }
        renderStats({ users: cachedUsers, credits: cachedCredits, transactions: cachedTransactions });
        renderPendingTable(cachedCredits, cachedUsers);
        renderCreditsChart(cachedCredits);
      });
    });
  });

  document.querySelectorAll("[data-action='rejeitar']").forEach((button) => {
    button.addEventListener("click", () => {
      const creditId = button.dataset.creditId;
      updateCreditStatus(creditId, "rejeitado").then(() => {
        const target = cachedCredits.find((item) => item.id === creditId);
        if (target) {
          target.status = "rejeitado";
          target.auditedAt = new Date().toISOString();
        }
        renderStats({ users: cachedUsers, credits: cachedCredits, transactions: cachedTransactions });
        renderPendingTable(cachedCredits, cachedUsers);
        renderCreditsChart(cachedCredits);
      });
    });
  });

  document.querySelectorAll("[data-action='detalhes']").forEach((button) => {
    button.addEventListener("click", () => {
      const creditId = button.dataset.creditId;
      const credit = cachedCredits.find((item) => item.id === creditId);
      if (!credit) return;
      const producer = cachedUsers.find((user) => user.id === credit.producerId);
      openCreditDetails(credit, producer);
    });
  });
}

function renderPendingTable(credits, users) {
  const tbody = document.querySelector("[data-table-pending]");
  if (!tbody) return;

  const pendingCredits = credits.filter((credit) => credit.status === "pendente_auditoria");

  if (!pendingCredits.length) {
    tbody.innerHTML = `<tr><td colspan="6">Sem validações pendentes no momento.</td></tr>`;
    return;
  }

  renderList(tbody, pendingCredits, (credit) => {
    const producer = users.find((user) => user.id === credit.producerId);
    const iaSummary = credit.coveragePercent
      ? `${credit.coveragePercent}% cobertura • confiança ${(Math.round((credit.confidence ?? 0) * 100))}%`
      : "Aguardando análise automática";
    const iaNote = credit.note ? `${iaSummary} — ${credit.note}` : iaSummary;
    return createElement("tr", {}, [
      createElement("td", { text: credit.id }),
      createElement("td", { text: producer?.name ?? "Produtor desconhecido" }),
      createElement("td", { text: `${credit.area} ha` }),
      createElement("td", { text: iaNote }),
      createElement("td", { text: formatShortDate(credit.createdAt) }),
      createElement("td", {}, [
        createElement(
          "div",
          { class: "flex" },
          [
            createElement("button", {
              class: "btn btn--ghost",
              dataset: { action: "detalhes", creditId: credit.id },
              text: "Detalhes",
            }),
            createElement("button", {
              class: "btn",
              dataset: { action: "aprovar", creditId: credit.id },
              text: "Aprovar",
            }),
            createElement("button", {
              class: "btn btn--ghost",
              dataset: { action: "rejeitar", creditId: credit.id },
              text: "Rejeitar",
            }),
          ]
        ),
      ]),
    ]);
  });

  bindValidationActions(pendingCredits);
}

function renderCreditsChart(credits) {
  const ctx = document.getElementById("chartAdminCredits");
  if (!ctx) return;

  const weekly = new Map();
  credits.forEach((credit) => {
    const date = new Date(credit.createdAt);
    const yearWeek = `${date.getFullYear()}-W${String(
      Math.ceil(((date - new Date(date.getFullYear(), 0, 1)) / 86400000 + date.getDay() + 1) / 7)
    ).padStart(2, "0")}`;

    weekly.set(yearWeek, (weekly.get(yearWeek) ?? 0) + credit.quantity);
  });

  const labels = Array.from(weekly.keys()).slice(-6);
  const data = labels.map((label) => weekly.get(label));

  if (chartInstance) {
    chartInstance.destroy();
  }

  chartInstance = renderLineChart(ctx, {
    labels,
    datasets: [
      {
        label: "tCO₂ registrados",
        data,
        borderColor: "#1B5E20",
        backgroundColor: "rgba(46, 125, 50, 0.2)",
        fill: true,
        tension: 0.35,
      },
    ],
  });
}

registerRoute("dashboard-admin", async () => {
  const user = await requireAuth({ roles: ["admin"] });
  if (!user) return;

  updateHero(user);

  const [users, credits, transactions] = await Promise.all([
    getUsers(),
    getCredits(),
    getTransactions(),
  ]);

  cachedUsers = users;
  cachedCredits = credits;
  cachedTransactions = transactions;

  renderStats({ users, credits, transactions });
  renderPendingTable(credits, users);
  renderCreditsChart(credits);
  setupDetailModal();

  const lastCreditId = sessionStorage.getItem("maraverde-last-credit");
  if (lastCreditId) {
    const row = Array.from(document.querySelectorAll("[data-table-pending] tr")).find((tr) =>
      tr.textContent.includes(lastCreditId)
    );
    if (row) {
      row.classList.add("row-highlight");
      row.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    sessionStorage.removeItem("maraverde-last-credit");
  }
});
