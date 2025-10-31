import { registerRoute } from "../router.js";
import { enforceGuestOnly } from "../auth.js";
import { createUser } from "../api.js";

function generateId(prefix) {
  if (window.crypto?.randomUUID) {
    return `${prefix}-${window.crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function toggleSections(role) {
  const producerSection = document.querySelector("[data-section-produtor]");
  const companySection = document.querySelector("[data-section-empresa]");

  if (producerSection) producerSection.hidden = role !== "produtor";
  if (companySection) companySection.hidden = role !== "empresa";
}

function showFeedback(message, type = "success") {
  const alert = document.querySelector("[data-feedback]");
  if (!alert) return;

  alert.textContent = message;
  alert.className = `alert alert--${type}`;
  alert.hidden = false;
}

registerRoute("cadastro", () => {
  enforceGuestOnly();

  const form = document.querySelector("[data-form-cadastro]");
  const roleSelect = form?.querySelector("#perfil");
  const alert = document.querySelector("[data-feedback]");
  if (alert) alert.hidden = true;

  roleSelect?.addEventListener("change", (event) => {
    toggleSections(event.target.value);
  });

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form) return;

    const formData = new FormData(form);
    const role = formData.get("perfil");
    const userPayload = {
      id: generateId(`usr-${role}`),
      name: formData.get("nome").trim(),
      email: formData.get("email").trim(),
      password: formData.get("senha").trim(),
      role,
      meta: {},
    };

    if (!userPayload.name || !userPayload.email || !userPayload.password || !role) {
      showFeedback("Preencha todos os campos obrigatórios.", "error");
      return;
    }

    if (role === "produtor") {
      userPayload.meta = {
        areaHectares: Number(formData.get("area") || 0),
        empregosGerados: Number(formData.get("empregos") || 0),
        transacoesSustentaveis: 0,
        vegetationCoverage: 0,
      };
    }

    if (role === "empresa") {
      userPayload.meta = {
        saldoCreditos: Number(formData.get("saldoInicial") || 0),
        emissoesCompensadas: Number(formData.get("emissoes") || 0),
        areaProjetos: 0,
        parceirosAtivos: 0,
      };
    }

    try {
      await createUser(userPayload);
      showFeedback("Cadastro realizado! Redirecionando para o login...", "success");
      form.reset();
      toggleSections("");
      setTimeout(() => window.location.replace("login.html"), 1200);
    } catch (error) {
      showFeedback(error.message ?? "Não foi possível concluir o cadastro.", "error");
    }
  });
});

