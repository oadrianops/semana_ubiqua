import { getSession, logout } from "./auth.js";

export function formatCurrency(value, locale = "pt-BR", currency = "BRL") {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(value ?? 0);
}

export function formatNumber(value, locale = "pt-BR") {
  return new Intl.NumberFormat(locale).format(value ?? 0);
}

export function formatShortDate(value, locale = "pt-BR") {
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function throttle(fn, wait = 60) {
  let lastTime = 0;
  return (...args) => {
    const now = Date.now();
    if (now - lastTime >= wait) {
      lastTime = now;
      fn(...args);
    }
  };
}

export function toggleNavbar() {
  const toggle = document.querySelector("[data-navbar-toggle]");
  const mobileMenu = document.querySelector("[data-navbar-menu]");

  if (!toggle || !mobileMenu) return;

  toggle.addEventListener("click", () => {
    const expanded = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!expanded));
    mobileMenu.hidden = expanded;
  });

  mobileMenu.hidden = true;
}

export function setCurrentNav() {
  const links = document.querySelectorAll("[data-nav-link]");
  const { pathname } = window.location;
  links.forEach((link) => {
    const target = link.getAttribute("href");
    const isCurrent = target === pathname || (pathname.endsWith("/") && target === "index.html");
    if (isCurrent) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });
}

export function renderList(container, items, renderItem) {
  if (!container) return;
  container.innerHTML = "";
  const fragment = document.createDocumentFragment();
  items.forEach((item) => {
    const element = renderItem(item);
    if (element) fragment.appendChild(element);
  });
  container.appendChild(fragment);
}

export function createElement(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  Object.entries(attrs).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    if (key.startsWith("on") && typeof value === "function") {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === "dataset") {
      Object.entries(value).forEach(([dataKey, dataValue]) => {
        el.dataset[dataKey] = dataValue;
      });
    } else if (key === "text") {
      el.textContent = value;
    } else {
      el.setAttribute(key, value);
    }
  });
  children.forEach((child) => {
    if (child instanceof Node) {
      el.appendChild(child);
    } else if (typeof child === "string") {
      el.appendChild(document.createTextNode(child));
    }
  });
  return el;
}

export function applyAuthState() {
  const session = getSession();
  const loginButtons = document.querySelectorAll("[data-action-login]");
  const logoutButtons = document.querySelectorAll("[data-action-logout]");
  const roleTargets = document.querySelectorAll("[data-role-target]");

  loginButtons.forEach((el) => {
    if (session) {
      el.hidden = true;
      el.setAttribute("aria-hidden", "true");
    } else {
      el.hidden = false;
      el.removeAttribute("hidden");
      el.removeAttribute("aria-hidden");
    }
  });

  logoutButtons.forEach((el) => {
    if (session) {
      el.hidden = false;
      if (!el.dataset.boundLogout) {
        el.addEventListener("click", () => {
          logout();
          applyAuthState();
          window.location.replace("login.html");
        });
        el.dataset.boundLogout = "true";
      }
    } else {
      el.hidden = true;
      if (el.dataset.boundLogout) {
        delete el.dataset.boundLogout;
      }
    }
  });

  roleTargets.forEach((el) => {
    const targets = el.dataset.roleTarget.split(",").map((role) => role.trim());
    const shouldShow = session
      ? targets.includes("auth") || targets.includes(session.role)
      : targets.includes("guest");
    if (shouldShow) {
      el.hidden = false;
      el.removeAttribute("hidden");
    } else {
      el.hidden = true;
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  toggleNavbar();
  setCurrentNav();
  applyAuthState();
});
