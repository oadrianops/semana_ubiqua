import { getState } from "./state.js";

const SESSION_KEY = "maraverde-session";

function persistSession(session) {
  session
    ? localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    : localStorage.removeItem(SESSION_KEY);
}

export function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.warn("Sessão inválida, limpando.", error);
    persistSession(null);
    return null;
  }
}

export function logout() {
  persistSession(null);
}

export function getDashboardPath(role) {
  const map = {
    admin: "dashboard-admin.html",
    empresa: "dashboard-empresa.html",
    produtor: "dashboard-produtor.html",
  };
  return map[role] ?? "dashboard-empresa.html";
}

export async function login({ email, password, role }) {
  const normalizedEmail = email.trim().toLowerCase();
  const { users } = await getState();

  const user = users.find(
    (candidate) => candidate.email.toLowerCase() === normalizedEmail && candidate.role === role
  );

  if (!user) {
    throw new Error("Credenciais inválidas para este perfil.");
  }

  if (user.password && password !== user.password) {
    throw new Error("Senha incorreta.");
  }

  const session = {
    userId: user.id,
    role: user.role,
    email: user.email,
    name: user.name,
    createdAt: new Date().toISOString(),
  };

  persistSession(session);
  return session;
}

export async function requireAuth({ roles = [], redirectIfMismatch = true } = {}) {
  const session = getSession();
  if (!session) {
    const returnTo = encodeURIComponent(window.location.pathname);
    window.location.replace(`login.html?redirect=${returnTo}`);
    return null;
  }

  if (roles.length && !roles.includes(session.role)) {
    if (redirectIfMismatch) {
      window.location.replace(getDashboardPath(session.role));
    }
    return null;
  }

  const { users } = await getState();
  const user = users.find((candidate) => candidate.id === session.userId);

  if (!user) {
    logout();
    window.location.replace("login.html");
    return null;
  }

  return user;
}

export function enforceGuestOnly() {
  const session = getSession();
  if (session) {
    window.location.replace(getDashboardPath(session.role));
  }
}

