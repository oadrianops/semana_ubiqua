import { registerRoute } from "../router.js";
import { requireAuth } from "../auth.js";
import { createCredit } from "../api.js";
import { analyzeImageFile } from "../validate-img.js";

const feedbackEl = () => document.querySelector("[data-feedback]");
let lastValidation = null;
let currentUser = null;

function showFeedback(message, type = "success") {
  const el = feedbackEl();
  if (!el) return;
  el.textContent = message;
  el.className = `alert alert--${type}`;
  el.hidden = false;
  el.setAttribute("role", "status");
  el.setAttribute("tabindex", "-1");
  requestAnimationFrame(() => {
    el.focus({ preventScroll: true });
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

function generateId(prefix = "cred") {
  if (window.crypto?.randomUUID) {
    return `${prefix}-${window.crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function attachAreaMask(input) {
  input.addEventListener("input", () => {
    const sanitized = input.value.replace(/[^\d.,]/g, "").replace(",", ".");
    input.value = sanitized;
  });
}

async function handleValidationClick(fileInput) {
  if (!fileInput.files?.length) {
    showFeedback("Selecione uma imagem de satélite antes de validar.", "error");
    return;
  }

  try {
    showFeedback("Enviando para análise da IA...", "success");
    const result = await analyzeImageFile(fileInput.files[0], {
      onStatus: (status) => showFeedback(status, "success"),
    });
    lastValidation = result;

    const statusEl = document.querySelector("[data-validation-result]");
    if (statusEl) {
      statusEl.innerHTML = `
        <strong>Resultado</strong>
        <p> Cobertura estimada: <strong>${result.coveragePercent}%</strong></p>
        <p> Confiança do modelo: <strong>${Math.round(result.confidence * 100)}%</strong></p>
        <p>${result.note}</p>
      `;
    }
  } catch (error) {
    console.error(error);
    showFeedback(error.message ?? "Falha ao validar imagem.", "error");
  }
}

async function handleSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);

  const area = parseFloat(data.get("area").replace(",", "."));
  const quantity = Number(data.get("quantity"));
  const price = Number(data.get("pricePerTon"));
  const location = data.get("location");
  const description = data.get("description");

  if (!Number.isFinite(area) || !Number.isFinite(quantity)) {
    showFeedback("Preencha área e quantidade com valores válidos.", "error");
    return;
  }

  const validation = lastValidation;
  const credit = {
    id: generateId("cred"),
    producerId: currentUser.id,
    area,
    quantity,
    pricePerTon: price,
    createdAt: new Date().toISOString().slice(0, 10),
    location,
    description,
    status: "pendente_auditoria",
    coveragePercent: validation?.coveragePercent ?? null,
    confidence: validation?.confidence ?? null,
    note: validation?.note ?? null,
    auditTrail: {
      automatedStatus: validation?.status ?? "aguardando_validacao",
      fingerprint: validation?.fingerprint ?? null,
      generatedAt: validation ? new Date().toISOString() : null,
      summary: validation?.summary ?? validation?.note ?? null,
    },
  };

  await createCredit(credit);
  showFeedback(
    "Crédito registrado! Nossa auditoria vai revisar os dados antes de liberar o lote no marketplace.",
    "success"
  );
  sessionStorage.setItem("maraverde-last-credit", credit.id);
  form.reset();
  lastValidation = null;

  const statusEl = document.querySelector("[data-validation-result]");
  if (statusEl) {
    statusEl.innerHTML = "<p>Realize uma validação por imagem para habilitar aprovação automática.</p>";
  }
}

registerRoute("registro", async () => {
  currentUser = await requireAuth({ roles: ["produtor"] });
  if (!currentUser) return;

  const form = document.querySelector("[data-form-registro]");
  const fileInput = document.querySelector("[data-input-file]");
  const validateButton = document.querySelector("[data-validate-button]");
  const areaInput = document.querySelector("[data-input-area]");

  feedbackEl()?.setAttribute("hidden", "true");

  if (areaInput) attachAreaMask(areaInput);
  validateButton?.addEventListener("click", () => handleValidationClick(fileInput));
  form?.addEventListener("submit", handleSubmit);
});
