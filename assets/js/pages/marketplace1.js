import { registerRoute } from "../router.js";
import {
  getCredits,
  getUsers,
  getTransactions,
  createTransaction,
  updateCreditStatus,
  updateUser,
} from "../api.js";
import { getSession } from "../auth.js";
import { DEFAULT_DATA } from "../state.js";
import { formatCurrency, formatNumber, formatShortDate } from "../ui.js";

let session;
let modal;
let state = { credits: [], users: [], transactions: [] };
let activeFilter = "todos";

function clone(data) {
  return JSON.parse(JSON.stringify(data));
}

function ensureModalListeners() {
  modal = document.querySelector("[data-modal]");
  const closeBtn = modal?.querySelector("[data-modal-close]");
  if (!modal || !closeBtn) return;

  closeBtn.addEventListener("click", () => modal.classList.remove("is-open"));
  modal.addEventListener("click", (event) => {
    if (event.target === modal) modal.classList.remove("is-open");
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      modal.classList.remove("is-open");
    }
  });
}

function renderHistory(transactions) {
  if (!transactions.length) {
    return "<p class=\"text-muted\">Nenhum histórico disponível para este lote.</p>";
  }
  return `
    <ul>
      ${transactions
        .map(
          (trx) =>
            `<li>${formatShortDate(trx.date)} • ${formatNumber(trx.quantity)} tCO₂ por ${formatCurrency(
              trx.value
            )} (${trx.status})</li>`
        )
        .join("")}
    </ul>
  `;
}

function openModal(innerHtml) {
  if (!modal) return;
  const body = modal.querySelector("[data-modal-body]");
  body.innerHTML = innerHtml;
  modal.classList.add("is-open");
  modal.querySelector(".modal__close")?.focus();
}

function renderDetails(credit, producer, transactions) {
  const history = renderHistory(transactions);
  openModal(`
    <div class="stack">
      <h2>Detalhes do crédito ${credit.id}</h2>
      <p><strong>Produtor:</strong> ${producer?.name ?? "Produtor não identificado"}</p>
      <p><strong>Status:</strong> ${credit.status.replace(/_/g, " ")}</p>
      <p><strong>Área:</strong> ${credit.area} ha</p>
      <p><strong>Quantidade:</strong> ${credit.quantity} tCO₂</p>
      <p><strong>Preço sugerido:</strong> ${formatCurrency(credit.pricePerTon ?? 0)} / tCO₂</p>
      <p><strong>Cobertura estimada:</strong> ${credit.coveragePercent ?? "--"}% (confiança ${
    credit.confidence ? Math.round(credit.confidence * 100) : "--"
  }%)</p>
      <p><strong>Descrição:</strong> ${credit.description ?? "Sem descrição cadastrada."}</p>
      <p><strong>Observações IA:</strong> ${credit.note ?? "Nenhuma observação adicional."}</p>
      <h3>Histórico de negociação</h3>
      ${history}
    </div>
  `);
}

async function handleNegotiation(credit, quantity, feedbackEl) {
  const totalValue = quantity * (credit.pricePerTon ?? 300);
  try {
    feedbackEl.textContent = "Registrando negociação...";
    feedbackEl.className = "alert";
    feedbackEl.hidden = false;

    const transaction = {
      id: `trx-${Math.random().toString(36).slice(2, 8)}`,
      creditoId: credit.id,
      produtorId: credit.producerId,
      compradorId: session.userId,
      quantity,
      value: totalValue,
      date: new Date().toISOString().slice(0, 10),
      status: "concluida",
    };

    await createTransaction(transaction);

    const remaining = Math.max(0, (credit.quantity ?? 0) - quantity);
    const nextStatus = remaining > 0 ? "em_negociacao" : "vendido";
    await updateCreditStatus(credit.id, nextStatus, {
      quantity: remaining,
      lastNegotiationAt: new Date().toISOString(),
    });

    await updateUser(session.userId, (company) => ({
      saldoCreditos: (company.saldoCreditos ?? 0) + quantity,
      emissoesCompensadas: (company.emissoesCompensadas ?? 0) + quantity,
    }));

    await updateUser(credit.producerId, (producer) => ({
      transacoesSustentaveis: (producer.transacoesSustentaveis ?? 0) + 1,
    }));

    credit.quantity = remaining;
    credit.status = nextStatus;
    feedbackEl.textContent = `Negociação registrada! Total ${formatCurrency(totalValue)}.`;
    feedbackEl.className = "alert alert--success";
    renderMarketplace();
  } catch (error) {
    feedbackEl.textContent = error.message ?? "Não foi possível registrar a negociação.";
    feedbackEl.className = "alert alert--error";
  }
}

function renderNegotiation(credit, producer, transactions) {
  const canNegotiate = session && session.role === "empresa";
  const history = renderHistory(transactions);

  openModal(`
    <div class="stack">
      <h2>${credit.location}</h2>
      <p>${credit.area} ha • ${credit.quantity} tCO₂ disponíveis</p>
      <p>Cobertura: ${credit.coveragePercent ?? "--"}% • Confiança ${
    credit.confidence ? Math.round(credit.confidence * 100) : "--"
  }%</p>
      <p>Produtor responsável: ${producer?.name ?? "Não informado"}</p>
      <p>${credit.note ?? "Validação recente confirma regeneração saudável."}</p>
      <div class="alert" data-modal-feedback hidden></div>
      ${
        canNegotiate && credit.quantity > 0
          ? `<form class="stack" data-modal-form>
              <label for="quantity-market">Quantidade desejada (tCO₂)</label>
              <input id="quantity-market" name="quantity" type="number" min="1" max="${credit.quantity}" value="1" required />
              <p data-modal-total>Total estimado: ${formatCurrency(credit.pricePerTon ?? 0)}</p>
              <button class="btn" type="submit">Confirmar negociação</button>
            </form>`
          : `<p class="text-muted">Apenas empresas autenticadas podem negociar este crédito.</p>`
      }
      <h3>Histórico do lote</h3>
      ${history}
    </div>
  `);

  if (canNegotiate && credit.quantity > 0) {
    const form = modal.querySelector("[data-modal-form]");
    const feedbackEl = modal.querySelector("[data-modal-feedback]");
    const totalDisplay = modal.querySelector("[data-modal-total]");
    const input = form.querySelector("input");

    form.addEventListener("input", () => {
      const value = Math.min(Math.max(Number(input.value || 1), 1), credit.quantity);
      input.value = String(value);
      totalDisplay.textContent = `Total estimado: ${formatCurrency((credit.pricePerTon ?? 0) * value)}`;
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const quantity = Number(input.value);
      if (!Number.isFinite(quantity) || quantity <= 0 || quantity > credit.quantity) {
        feedbackEl.textContent = "Quantidade inválida.";
        feedbackEl.className = "alert alert--error";
        feedbackEl.hidden = false;
        return;
      }
      await handleNegotiation(credit, quantity, feedbackEl);
    });
  }
}

function renderMarketplace() {
  const grid = document.querySelector("[data-market-grid]");
  if (!grid) return;

  const statusMap = {
    aprovado: "Aprovado",
    em_negociacao: "Em negociação",
    pendente_auditoria: "Em auditoria",
    vendido: "Negociação concluída",
    rejeitado: "Reprovado",
  };

  const filteredCredits =
    activeFilter === "todos" ? state.credits : state.credits.filter((credit) => credit.status === activeFilter);

  if (!filteredCredits.length) {
    grid.innerHTML = "<p class=\"text-muted\">Nenhum crédito encontrado para o filtro atual.</p>";
    return;
  }

  const cardsHtml = filteredCredits
    .map((credit) => {
      const producer = state.users.find((user) => user.id === credit.producerId);
      const statusLabel = statusMap[credit.status] ?? credit.status;
      const negotiable = ["aprovado", "em_negociacao"].includes(credit.status) && credit.quantity > 0;
      const isCompany = session?.role === "empresa";
      const actionLabel = !isCompany
        ? "Disponível para empresas"
        : negotiable
        ? "Negociar"
        : credit.quantity <= 0
        ? "Esgotado"
        : "Aguardando auditoria";

      return `
        <article class="card card--accent" data-credit="${credit.id}">
          <h3>${credit.location || "Projeto sem título"}</h3>
          <p>${formatNumber(credit.area ?? 0)} ha</p>
          <span class="badge">${statusLabel}</span>
          <p data-credit-quantity="${credit.id}">${formatNumber(credit.quantity ?? 0)} tCO₂ disponíveis</p>
          <p>Cobertura: ${credit.coveragePercent ?? "--"}% • Confiança ${
        credit.confidence ? Math.round(credit.confidence * 100) : "--"
      }%</p>
          <small>${producer?.name ?? "Produtor não informado"}</small>
          ${
            credit.status === "pendente_auditoria"
              ? '<p class="text-muted">Aguardando auditoria humana antes de liberar para negociação.</p>'
              : ""
          }
          <div class="flex">
            <button class="btn btn--ghost" type="button" data-action="detalhes" data-credit-id="${credit.id}">
              Saber mais
            </button>
            <button class="btn ${negotiable && isCompany ? "" : "btn--ghost"}" type="button" data-action="negociar" data-credit-id="${
        credit.id
      }" ${negotiable && isCompany ? "" : "disabled"}>${actionLabel}</button>
          </div>
        </article>
      `;
    })
    .join("");

  grid.innerHTML = cardsHtml;

  grid.querySelectorAll("[data-action='detalhes']").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.creditId;
      const credit = state.credits.find((item) => item.id === id);
      if (!credit) return;
      const producer = state.users.find((user) => user.id === credit.producerId);
      const related = state.transactions.filter((trx) => trx.creditoId === id);
      renderDetails(credit, producer, related);
    });
  });

  grid.querySelectorAll("[data-action='negociar']").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.creditId;
      const credit = state.credits.find((item) => item.id === id);
      if (!credit) return;
      if (!session || session.role !== "empresa") {
        window.location.replace("login.html?redirect=marketplace1.html");
        return;
      }
      if (!["aprovado", "em_negociacao"].includes(credit.status) || credit.quantity <= 0) {
        return;
      }
      const producer = state.users.find((user) => user.id === credit.producerId);
      const related = state.transactions.filter((trx) => trx.creditoId === id);
      renderNegotiation(credit, producer, related);
    });
  });
}

function bindFilters() {
  document.querySelectorAll("[data-action-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.actionFilter;
      renderMarketplace();
    });
  });
}

async function loadData() {
  try {
    let [credits, users, transactions] = await Promise.all([getCredits(), getUsers(), getTransactions()]);
    if (!credits.length) {
      credits = clone(DEFAULT_DATA.credits);
      users = clone(DEFAULT_DATA.users);
      transactions = clone(DEFAULT_DATA.transactions);
    }
    state = { credits, users, transactions };
  } catch (error) {
    console.error("Falha ao carregar marketplace1", error);
    state = clone(DEFAULT_DATA);
  }
}

registerRoute("marketplace1", async () => {
  session = getSession();
  ensureModalListeners();
  bindFilters();
  await loadData();
  renderMarketplace();
});
