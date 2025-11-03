import { registerRoute } from "../router.js";
import { getState } from "../state.js";
import { getSession, getDashboardPath } from "../auth.js";
import { formatCurrency, formatNumber, formatShortDate, throttle } from "../ui.js";

function initIslandOutline() {
  const outline = document.querySelector("[data-island-outline]");
  if (!outline) return;

  const path = outline.querySelector("path");
  if (!path) return;

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced) {
    path.style.strokeDashoffset = "0";
  } else {
    requestAnimationFrame(() => outline.classList.add("is-active"));
  }

  const adjustShadow = throttle((event) => {
    const rect = outline.getBoundingClientRect();
    const offsetX = event.clientX - rect.left - rect.width / 2;
    const offsetY = event.clientY - rect.top - rect.height / 2;
    path.style.filter = `drop-shadow(${offsetX * 0.05}px ${offsetY * 0.05}px 20px rgba(27,94,32,0.35))`;
  }, 60);

  outline.addEventListener("mousemove", adjustShadow);
  outline.addEventListener("mouseleave", () => {
    path.style.filter = "drop-shadow(0 10px 18px rgba(27, 94, 32, 0.25))";
  });
  outline.addEventListener("focusin", () => outline.classList.add("is-active"));
}

function renderImpactStats(state) {
  const container = document.querySelector("[data-impact-cards]");
  if (!container) return;

  const totalCredits = state.credits.reduce((acc, credit) => acc + (credit.quantity ?? 0), 0);
  const approvedCredits = state.credits
    .filter((credit) => credit.status === "aprovado")
    .reduce((acc, credit) => acc + (credit.quantity ?? 0), 0);
  const hectares = state.credits.reduce((acc, credit) => acc + (credit.area ?? 0), 0);
  const jobs = state.users
    .filter((user) => user.role === "produtor")
    .reduce((acc, producer) => acc + (producer.empregosGerados ?? 0), 0);

  const cards = [
    { title: "Créditos monitorados", value: `${formatNumber(totalCredits)} tCO₂`, helper: "Volume total registrado na base." },
    { title: "Créditos aprovados", value: `${formatNumber(approvedCredits)} tCO₂`, helper: "Disponíveis para compra imediata." },
    { title: "Hectares monitorados", value: `${formatNumber(hectares)} ha`, helper: "Áreas com acompanhamento socioambiental." },
    { title: "Empregos locais apoiados", value: formatNumber(jobs), helper: "Vagas geradas pelos produtores parceiros." },
  ];

  container.innerHTML = cards
    .map(
      (card) => `
        <article class="card">
          <strong style="font-size: clamp(22px,3vw,30px);">${card.value}</strong>
          <p style="margin-bottom: 0.25rem;">${card.title}</p>
          <small>${card.helper}</small>
        </article>
      `
    )
    .join("");
}

function renderPublicHistory(state) {
  const tbody = document.querySelector("[data-public-history] tbody");
  if (!tbody) return;

  const friendlyStatus = (status) => {
    const map = {
      aprovado: "Aprovado",
      pendente_auditoria: "Em auditoria",
      negociacao: "Em negociação",
      em_negociacao: "Em negociação",
      vendido: "Concluído",
      concluida: "Concluído",
      pendente: "Pendente",
    };
    return map[status] ?? status;
  };

  const history = [...state.transactions]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 6)
    .map((transaction) => {
      const credit = state.credits.find((item) => item.id === transaction.creditoId);
      return {
        date: formatShortDate(transaction.date),
        location: credit?.location ?? "Projeto reservado",
        quantity: `${formatNumber(transaction.quantity)} tCO₂`,
        value: formatCurrency(transaction.value),
        status: friendlyStatus(transaction.status),
      };
    });

  if (!history.length) {
    tbody.innerHTML = `<tr><td colspan="5">Ainda não existem transações públicas.</td></tr>`;
    return;
  }

  tbody.innerHTML = history
    .map(
      (item) => `
        <tr>
          <td>${item.date}</td>
          <td>${item.location}</td>
          <td>${item.quantity}</td>
          <td>${item.value}</td>
          <td>${item.status}</td>
        </tr>
      `
    )
    .join("");
}

registerRoute("home", async () => {
  initIslandOutline();

  const session = getSession();
  if (session) {
    const primaryCta = document.querySelector("[data-primary-cta]");
    if (primaryCta) {
      primaryCta.textContent = "Ir para meu dashboard";
      primaryCta.href = getDashboardPath(session.role);
    }
    const secondaryCta = document.querySelector("[data-secondary-cta]");
    if (secondaryCta) {
      secondaryCta.textContent = "Ver créditos públicos";
      secondaryCta.href = "marketplace1.html";
    }
  }

  const state = await getState();
  renderImpactStats(state);
  renderPublicHistory(state);
});
