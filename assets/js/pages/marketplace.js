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
import { formatCurrency, createElement, formatNumber, formatShortDate } from "../ui.js";

let modal;
let session;

const clone = (data) => JSON.parse(JSON.stringify(data));

function closeModal() {
  modal?.classList.remove("is-open");
}

function updateCardAfterDeal(credit, remaining) {
  const quantityEl = document.querySelector(`[data-credit-quantity="${credit.id}"]`);
  if (quantityEl) {
    quantityEl.textContent = `${remaining} tCO₂ disponíveis`;
  }

  const button = document.querySelector(`[data-trigger-negociar="${credit.id}"]`);
  if (button) {
    if (remaining <= 0) {
      button.textContent = "Esgotado";
      button.disabled = true;
    }
  }
}

async function processNegotiation({ credit, quantity, totalValue, feedbackEl }) {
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
    updateCardAfterDeal(credit, remaining);
    setTimeout(() => closeModal(), 900);
  } catch (error) {
    feedbackEl.textContent = error.message ?? "Não foi possível registrar a negociação.";
    feedbackEl.className = "alert alert--error";
  }
}

function buildHistoryList(transactions) {
  if (!transactions.length) {
    return "<p class=\"text-muted\">Nenhum histórico para este lote.</p>";
  }

  const items = transactions
    .map(
      (trx) =>
        `<li>${formatShortDate(trx.date)} • ${formatNumber(trx.quantity)} tCO₂ por ${formatCurrency(trx.value)} (${trx.status})</li>`
    )
    .join("");

  return `<ul>${items}</ul>`;
}

function renderNegotiationModal(credit, producer, transactions) {
  if (!modal) return;
  const canNegotiate = session && session.role === "empresa";

  const history = buildHistoryList(transactions);

  const body = `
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
              <label for="quantity-modal">Quantidade desejada (tCO₂)</label>
              <input id="quantity-modal" name="quantity" type="number" min="1" max="${credit.quantity}" value="${Math.min(
              credit.quantity,
              50
            )}" required />
              <p data-modal-total>Total estimado: ${formatCurrency(
                (credit.pricePerTon ?? 300) * Math.min(credit.quantity, 50)
              )}</p>
              <button class="btn" type="submit">Confirmar negociação</button>
            </form>`
          : `<p class="text-muted">Entre como empresa para negociar este crédito e registrar compromissos.</p>`
      }
      <h3>Histórico do lote</h3>
      ${history}
    </div>
  `;

  const modalBody = modal.querySelector("[data-modal-body]");
  modalBody.innerHTML = body;

  if (canNegotiate && credit.quantity > 0) {
    const form = modalBody.querySelector("[data-modal-form]");
    const totalDisplay = modalBody.querySelector("[data-modal-total]");
    const feedbackEl = modalBody.querySelector("[data-modal-feedback]");
    const input = form.querySelector("input");

    form.addEventListener("input", () => {
      const value = Math.min(Number(input.value || 0), credit.quantity);
      input.value = String(value);
      totalDisplay.textContent = `Total estimado: ${formatCurrency((credit.pricePerTon ?? 300) * value)}`;
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const quantity = Number(input.value);
      if (!Number.isFinite(quantity) || quantity <= 0 || quantity > credit.quantity) {
        feedbackEl.textContent = "Quantidade inválida para negociação.";
        feedbackEl.className = "alert alert--error";
        feedbackEl.hidden = false;
        return;
      }

      feedbackEl.hidden = false;
      await processNegotiation({
        credit,
        quantity,
        totalValue: quantity * (credit.pricePerTon ?? 300),
        feedbackEl,
      });
    });
  }

  modal.classList.add("is-open");
  modal.querySelector(".modal__close")?.focus();
}

function renderDetailsModal(credit, producer, transactions) {
  if (!modal) return;

  const history = buildHistoryList(transactions);
  const modalBody = modal.querySelector("[data-modal-body]");
  modalBody.innerHTML = `
    <div class="stack">
      <h2>Resumo do crédito ${credit.id}</h2>
      <p><strong>Produtor:</strong> ${producer?.name ?? "Produtor desconhecido"}</p>
      <p><strong>Status:</strong> ${credit.status.replace(/_/g, " ")}</p>
      <p><strong>Área monitorada:</strong> ${credit.area} ha</p>
      <p><strong>Quantidade total:</strong> ${credit.quantity} tCO₂</p>
      <p><strong>Preço sugerido:</strong> ${formatCurrency(credit.pricePerTon ?? 0)} por tCO₂</p>
      <p><strong>Descrição:</strong> ${credit.description ?? "Sem descrição cadastrada."}</p>
      <p><strong>Observação:</strong> ${credit.note ?? "Nenhuma observação adicionada."}</p>
      <h3>Histórico de negociação</h3>
      ${history}
    </div>
  `;

  modal.classList.add("is-open");
  modal.querySelector(".modal__close")?.focus();
}

registerRoute("marketplace", async () => {
  session = getSession();

  const grid = document.querySelector("[data-marketplace-grid]");

  if (!grid) {
    console.warn("Marketplace: container não encontrado.");
    return;
  }

  try {
    let [credits, users, transactions] = await Promise.all([getCredits(), getUsers(), getTransactions()]);

    if (!credits.length) {
      try {
        const response = await fetch("data/credits.json");
        if (response.ok) {
          credits = await response.json();
        }
      } catch (seedError) {
        console.warn("Marketplace fallback não conseguiu carregar credits.json", seedError);
      }
    }

    if (!credits.length) {
      credits = clone(DEFAULT_DATA.credits);
      users = clone(DEFAULT_DATA.users);
      transactions = clone(DEFAULT_DATA.transactions);
    }

    modal = document.querySelector("[data-modal]");
    modal?.querySelector("[data-modal-close]")?.addEventListener("click", closeModal);
    modal?.addEventListener("click", (event) => {
      if (event.target === modal) closeModal();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeModal();
      }
    });

    grid.innerHTML = "";

    if (!credits.length) {
      grid.innerHTML = "<p>Nenhum crédito cadastrado ainda. Produtores podem registrar novos lotes em sua área.</p>";
      return;
    }

    const statusMap = {
        aprovado: "Aprovado",
        em_negociacao: "Em negociação",
        pendente_auditoria: "Em auditoria",
        vendido: "Negociação concluída",
        rejeitado: "Reprovado",
      };
    const isCompany = session?.role === "empresa";

    grid.innerHTML = credits
      .map((credit) => {
        const producer = users.find((user) => user.id === credit.producerId);
        const statusLabel = statusMap[credit.status] ?? credit.status;
        const negotiable = ["aprovado", "em_negociacao"].includes(credit.status) && credit.quantity > 0;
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
              <button class="btn btn--ghost" type="button" data-trigger-detalhes="${credit.id}">Saber mais</button>
              <button class="btn ${negotiable && isCompany ? "" : "btn--ghost"}" type="button" data-trigger-negociar="${
          credit.id
        }" ${negotiable && isCompany ? "" : "disabled"}>${actionLabel}</button>
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-trigger-detalhes]").forEach((button) => {
      const id = button.dataset.triggerDetalhes;
      const credit = credits.find((item) => item.id === id);
      const producer = users.find((user) => user.id === credit?.producerId);
      if (!credit) return;
      button.addEventListener("click", () => {
        const related = transactions.filter((trx) => trx.creditoId === credit.id);
        renderDetailsModal(credit, producer, related);
      });
    });

    grid.querySelectorAll("[data-trigger-negociar]").forEach((button) => {
      const id = button.dataset.triggerNegociar;
      const credit = credits.find((item) => item.id === id);
      const producer = users.find((user) => user.id === credit?.producerId);
      if (!credit) return;

      button.addEventListener("click", () => {
        if (!session || session.role !== "empresa") {
          window.location.replace("login.html?redirect=marketplace.html");
          return;
        }
        if (!["aprovado", "em_negociacao"].includes(credit.status) || credit.quantity <= 0) {
          return;
        }
        const related = transactions.filter((trx) => trx.creditoId === credit.id);
        renderNegotiationModal(credit, producer, related);
      });
    });

    if (!grid.children.length) {
      grid.innerHTML =
        "<p>Todos os créditos aprovados foram negociados. Peça ao time de auditoria a liberação de novos lotes.</p>";
    }
  } catch (error) {
    console.error("Falha ao carregar marketplace", error);
    grid.innerHTML =
      "<p>Não foi possível carregar os créditos neste momento. Atualize a página ou tente novamente em instantes.</p>";
  }
});
