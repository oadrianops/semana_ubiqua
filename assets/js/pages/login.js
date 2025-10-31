import { registerRoute } from "../router.js";
import { login, getDashboardPath, enforceGuestOnly } from "../auth.js";

function showFeedback(message, type = "error") {
  const alert = document.querySelector("[data-feedback]");
  if (!alert) return;

  alert.textContent = message;
  alert.className = `alert alert--${type}`;
  alert.hidden = false;
}

function handleSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;

  const email = form.email.value.trim();
  const password = form.password.value.trim();
  const role = form.role.value;

  form.email.setAttribute("aria-invalid", "false");
  form.password.setAttribute("aria-invalid", "false");

  login({ email, password, role })
    .then((session) => {
      showFeedback("Login realizado! Redirecionando...", "success");
      const params = new URLSearchParams(window.location.search);
      const redirect = params.get("redirect");
      const destination = redirect ? decodeURIComponent(redirect) : getDashboardPath(session.role);
      window.location.replace(destination);
    })
    .catch((error) => {
      showFeedback(error.message, "error");
      form.email.setAttribute("aria-invalid", "true");
      form.password.setAttribute("aria-invalid", "true");
    });
}

registerRoute("login", () => {
  enforceGuestOnly();

  const form = document.querySelector("[data-form-login]");
  const alert = document.querySelector("[data-feedback]");
  if (alert) alert.hidden = true;
  form?.addEventListener("submit", handleSubmit);
});

