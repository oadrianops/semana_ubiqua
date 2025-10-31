import { registerRoute } from "../router.js";
import { requireAuth } from "../auth.js";
import { getUsers, getCredits, getTransactions, recommendCredits } from "../api.js";
import { getState } from "../state.js";
import { formatCurrency, formatNumber, formatShortDate, renderList, createElement } from "../ui.js";

function setGreeting(user) {
  const nameEl = document.querySelector("[data-user-name]");
  if (nameEl) {
    nameEl.textContent = `Bem-vinda(o), ${user.name}`;
  }
}

function buildInsights(user, transactions, recommendations, ecoscore) {
  const insights = [];
  const totalVolume = transactions.reduce((acc, trx) => acc + trx.value, 0);
  const totalQuantity = transactions.reduce((acc, trx) => acc + trx.quantity, 0);
  const pendingNegotiations = recommendations.length;

  if (totalQuantity === 0) {
    insights.push("Nenhuma compra registrada. Utilize o marketplace para iniciar a compensação de emissões.");
  } else {
    insights.push(
      `Você compensou ${formatNumber(totalQuantity)} tCO₂ em ${transactions.length} transações, somando ${formatCurrency(
        totalVolume
      )}.`
    );
  }

  if ((user.saldoCreditos ?? 0) < 200) {
    insights.push("Saldo de créditos baixo. Considere reservar novos lotes nas próximas semanas.");
  } else {
    insights.push("Saldo confortável de créditos para cumprir compromissos de curto prazo.");
  }

  if (pendingNegotiations) {
    insights.push(`Há ${pendingNegotiations} oportunidades recomendadas pela IA aguardando sua análise.`);
  } else {
    insights.push("Nenhuma oferta prioritária no momento. Ative alertas para novos projetos em validação.");
  }

  if (ecoscore && ecoscore.score < 70) {
    insights.push("Eleve o EcoScore apoiando projetos com alta cobertura vegetal e impacto social comprovado.");
  } else if (ecoscore) {
    insights.push("EcoScore em boa faixa. Mantenha auditorias e divulgue resultados aos stakeholders.");
  }

  return insights;
}

const TRANSACTION_STATUS_LABELS = {
  concluida: "Concluído",
  concluido: "Concluído",
  pendente: "Pendente",
  aprovado: "Aprovado",
  vendido: "Concluído",
  em_negociacao: "Em negociação",
};

function formatTransactionStatus(status) {
  return TRANSACTION_STATUS_LABELS[status] ?? status;
}

function renderInsights(insights) {
  const container = document.querySelector("[data-empresa-insights]");
  if (!container) return;

  container.innerHTML = insights.map((item) => `<li>${item}</li>`).join("");
}

function renderStats(user, transactions, ecoscore) {
  const stats = [
    { label: "Saldo disponível", value: `${formatNumber(user.saldoCreditos ?? 0)} tCO₂` },
    { label: "Últimas transações", value: formatNumber(transactions.slice(-3).length) },
    { label: "Emissões compensadas", value: `${formatNumber(user.emissoesCompensadas ?? 0)} tCO₂` },
    { label: "EcoScore", value: ecoscore ? ecoscore.score : "—" },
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

  const ecoscoreDetails = document.querySelector("[data-ecoscore-details]");
  if (ecoscoreDetails) {
    ecoscoreDetails.innerHTML = ecoscore
      ? ecoscore.breakdown
          .map(
            (item) =>
              `<li>${item.label ?? item.id}: <strong>${item.contribution}</strong> pontos (peso ${(item.weight ?? 0) * 100}%)</li>`
          )
          .join("")
      : "<li>Gere recomendações para visualizar a composição do EcoScore.</li>";
  }

  const ecoscoreRec = document.querySelector("[data-ecoscore-recommendation]");
  if (ecoscoreRec) {
    ecoscoreRec.textContent = ecoscore?.recommendation ?? "Atualize seus dados ambientais para receber recomendações.";
  }
}

function renderTransactions(transactions, credits) {
  const tbody = document.querySelector("[data-transactions]");
  if (!tbody) return;

  if (!transactions.length) {
    tbody.innerHTML = `<tr><td colspan="5">Nenhuma transação registrada.</td></tr>`;
    return;
  }

  renderList(tbody, transactions.slice(-6).reverse(), (trx) => {
    const credit = credits.find((item) => item.id === trx.creditoId);
    return createElement("tr", {}, [
      createElement("td", { text: formatShortDate(trx.date) }),
      createElement("td", { text: credit?.location ?? trx.creditoId }),
      createElement("td", { text: `${formatNumber(trx.quantity)} tCO₂` }),
      createElement("td", { text: formatCurrency(trx.value) }),
      createElement("td", { text: formatTransactionStatus(trx.status) }),
    ]);
  });
}

function renderRanking(users) {
  const list = document.querySelector("[data-ranking]");
  if (!list) return;

  const topProducers = users
    .filter((user) => user.role === "produtor")
    .sort((a, b) => (b.areaHectares ?? 0) - (a.areaHectares ?? 0))
    .slice(0, 3);

  list.innerHTML = topProducers
    .map(
      (producer, index) => `
        <li>${index + 1}. ${producer.name} — ${formatNumber(producer.areaHectares ?? 0)} ha restaurados</li>
      `
    )
    .join("");
}

function renderSupplyOverview(credits) {
  const list = document.querySelector("[data-supply-overview]");
  if (!list) return;

  const sumQuantity = (items) => items.reduce((acc, credit) => acc + (credit.quantity ?? 0), 0);

  const approved = credits.filter((credit) => credit.status === "aprovado");
  const auditing = credits.filter((credit) => credit.status === "pendente_auditoria");
  const negotiating = credits.filter((credit) => credit.status === "em_negociacao");

  list.innerHTML = `
    <li>${formatNumber(approved.length)} lotes aprovados — ${formatNumber(sumQuantity(approved))} tCO₂ liberados.</li>
    <li>${formatNumber(negotiating.length)} lotes em negociação — acompanhe ofertas no marketplace.</li>
    <li>${formatNumber(auditing.length)} aguardam auditoria — coordene com equipes de campo para acelerar.</li>
  `;
}

registerRoute("dashboard-empresa", async () => {
  const user = await requireAuth({ roles: ["empresa"] });
  if (!user) return;

  setGreeting(user);

  const [users, credits, transactions, recommendationsResponse, state] = await Promise.all([
    getUsers(),
    getCredits(),
    getTransactions(),
    recommendCredits(user.id),
    getState(),
  ]);

  const userTransactions = transactions.filter((trx) => trx.compradorId === user.id);
  const ecoscore = state.ecoscores.find((entry) => entry.userId === user.id) ?? null;

  renderStats(user, userTransactions, ecoscore);
  renderTransactions(userTransactions, credits);
  renderRanking(users);
  renderInsights(buildInsights(user, userTransactions, recommendationsResponse, ecoscore));
  renderSupplyOverview(credits);

  const recommendationsContainer = document.querySelector("[data-recommendations]");
  if (recommendationsContainer) {
    recommendationsContainer.innerHTML = "";
    if (!recommendationsResponse.length) {
      recommendationsContainer.innerHTML = "<p>Nenhum crédito disponível no momento. Volte em breve.</p>";
      return;
    }

    recommendationsResponse.forEach((credit) => {
      const card = createElement("article", { class: "card card--accent" }, [
        createElement("h3", { text: credit.location }),
        createElement("p", { text: `${credit.area} ha • ${credit.quantity} tCO₂` }),
        createElement("p", {
          text: `Cobertura: ${credit.coveragePercent ?? "--"}% • Confiança ${
            credit.confidence ? Math.round(credit.confidence * 100) : "--"
          }%`,
        }),
        createElement("strong", { text: formatCurrency(credit.pricePerTon) + "/tCO₂" }),
        createElement("small", { text: credit.note ?? "Validação contínua via IA." }),
      ]);
      recommendationsContainer.appendChild(card);
    });
  }
});
