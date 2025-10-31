import { registerRoute } from "../router.js";
import { getState } from "../state.js";
import { formatCurrency, formatNumber } from "../ui.js";
import { exportPdf as exportPdfLocal } from "../pdf-export.js";

let summaryCache = null;

function buildSummary(state) {
  const totalCredits = state.credits.reduce((acc, credit) => acc + credit.quantity, 0);
  const totalValue = state.transactions.reduce((acc, trx) => acc + trx.value, 0);
  const totalHectares = state.credits.reduce((acc, credit) => acc + credit.area, 0);

  const pending = state.credits.filter((credit) => credit.status === "pendente_auditoria").length;

  const preview = {
    generatedAt: new Date().toISOString(),
    totals: {
      creditsTonCO2: totalCredits,
      hectaresMonitored: totalHectares,
      transactionsValueBRL: totalValue,
      pendingValidations: pending,
    },
    highlights: state.credits.slice(0, 5).map((credit) => ({
      id: credit.id,
      location: credit.location,
      quantity: credit.quantity,
      status: credit.status,
      coveragePercent: credit.coveragePercent,
    })),
    topProducers: state.users
      .filter((user) => user.role === "produtor")
      .map((user) => ({
        name: user.name,
        area: user.areaHectares,
        jobs: user.empregosGerados,
      })),
  };

  return preview;
}

function updatePreview(summary) {
  const pre = document.querySelector("[data-preview]");
  if (pre) {
    pre.textContent = JSON.stringify(summary, null, 2);
  }
}

function exportJson(summary) {
  const blob = new Blob([JSON.stringify(summary, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `maraverde-report-${Date.now()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

registerRoute("relatorios", async () => {
  const state = await getState();
  summaryCache = buildSummary(state);
  updatePreview(summaryCache);

  const jsonBtn = document.querySelector("[data-export-json]");
  const pdfBtn = document.querySelector("[data-export-pdf]");

  jsonBtn?.addEventListener("click", () => exportJson(summaryCache));
  pdfBtn?.addEventListener("click", () => exportPdfLocal(summaryCache));
});
