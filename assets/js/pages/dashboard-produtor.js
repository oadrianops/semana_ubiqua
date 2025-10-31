import { registerRoute } from "../router.js";
import { requireAuth } from "../auth.js";
import { getCredits, getTransactions } from "../api.js";
import { getState } from "../state.js";
import { computeEcoScore } from "../ecoscore.js";
import { formatCurrency, formatNumber, formatShortDate, createElement } from "../ui.js";

function renderStats({ availableCredits, soldQuantity, revenue, pendingValidations }) {
  const container = document.querySelector("[data-stats]");
  if (!container) return;

  const stats = [
    { label: "Créditos disponíveis", value: `${formatNumber(availableCredits)} tCO₂` },
    { label: "Créditos vendidos", value: `${formatNumber(soldQuantity)} tCO₂` },
    { label: "Ganho total", value: formatCurrency(revenue) },
    { label: "Pendentes de validação", value: formatNumber(pendingValidations) },
  ];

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

function renderEcoScore(ecoScore) {
  const scoreEl = document.querySelector("[data-ecoscore-value]");
  const list = document.querySelector("[data-ecoscore-breakdown]");
  const recommendationEl = document.querySelector("[data-ecoscore-recommendation]");
  const insightsEl = document.querySelector("[data-ecoscore-insights]");

  if (scoreEl) scoreEl.textContent = ecoScore.score;
  if (recommendationEl) recommendationEl.textContent = ecoScore.recommendation;

  if (list) {
    list.innerHTML = ecoScore.breakdown
      .map(
        (item) =>
          `<li>${item.label}: ${item.actual}/${item.max} → ${item.contribution} pontos (peso ${(item.weight * 100).toFixed(
            0
          )}%)</li>`
      )
      .join("");
  }

  if (insightsEl) {
    insightsEl.innerHTML = ecoScore.insights
      .map((insight) => `<li>${insight}</li>`)
      .join("");
  }
}

function renderCreditsTable(credits) {
  const tbody = document.querySelector("[data-credits]");
  if (!tbody) return;

  if (!credits.length) {
    tbody.innerHTML = `<tr><td colspan="5">Nenhum crédito registrado. Cadastre um novo lote.</td></tr>`;
    return;
  }

  tbody.innerHTML = "";
  credits.forEach((credit) => {
    const statusBadge = createElement("span", {
      class: "badge",
      text: credit.status.replace(/_/g, " "),
    });
    const row = createElement("tr", {}, [
      createElement("td", { text: credit.id }),
      createElement("td", { text: `${credit.area} ha` }),
      createElement("td", { text: `${credit.quantity} tCO₂` }),
      createElement("td", {
        text: `${credit.coveragePercent ?? "-"}% / ${Math.round((credit.confidence ?? 0) * 100)}%`,
      }),
      createElement("td", {}, [statusBadge]),
      createElement("td", { text: formatShortDate(credit.createdAt) }),
    ]);
    tbody.appendChild(row);
  });
}

registerRoute("dashboard-produtor", async () => {
  const user = await requireAuth({ roles: ["produtor"] });
  if (!user) return;

  const nameEl = document.querySelector("[data-user-name]");
  if (nameEl) {
    nameEl.textContent = `Olá, ${user.name}`;
  }

  const [credits, transactions, state] = await Promise.all([getCredits(), getTransactions(), getState()]);

  const producerCredits = credits.filter((credit) => credit.producerId === user.id);
  const producerTransactions = transactions.filter((trx) => trx.produtorId === user.id);

  const availableCredits = producerCredits
    .filter((credit) => ["aprovado", "em_negociacao"].includes(credit.status))
    .reduce((acc, credit) => acc + credit.quantity, 0);
  const soldQuantity = producerTransactions
    .filter((trx) => trx.status === "concluida")
    .reduce((acc, trx) => acc + trx.quantity, 0);
  const revenue = producerTransactions
    .filter((trx) => trx.status === "concluida")
    .reduce((acc, trx) => acc + trx.value, 0);
  const pendingValidations = producerCredits.filter((credit) => credit.status === "pendente_auditoria").length;

  renderStats({ availableCredits, soldQuantity, revenue, pendingValidations });
  renderCreditsTable(producerCredits);

  const coverageAverage =
    producerCredits.reduce((acc, credit) => acc + (credit.coveragePercent ?? 0), 0) /
    Math.max(producerCredits.length, 1);

  const ecoScoreComputed = computeEcoScore({
    areaHectares: user.areaHectares ?? 0,
    jobs: user.empregosGerados ?? 0,
    sustainableDeals: user.transacoesSustentaveis ?? producerTransactions.length,
    vegetationCoverage: Math.round(coverageAverage),
  });

  const ecoScoreStored = state.ecoscores.find((item) => item.userId === user.id);
  const ecoScore = ecoScoreStored
    ? { ...ecoScoreComputed, score: ecoScoreStored.score, recommendation: ecoScoreStored.recommendation }
    : ecoScoreComputed;

  renderEcoScore(ecoScore);
});
