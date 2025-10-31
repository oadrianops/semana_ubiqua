import {
  getState,
  addCredit,
  updateCreditStatus as updateCreditStatusState,
  addTransaction,
  upsertEcoScore,
  addUser,
  updateUser as updateUserState,
} from "./state.js";

const NETWORK_DELAY = 260;

function withLatency(payload) {
  return new Promise((resolve) => setTimeout(() => resolve(payload), NETWORK_DELAY));
}

export async function getUsers() {
  const { users } = await getState();
  return withLatency(users);
}

export async function getCredits() {
  const { credits } = await getState();
  return withLatency(credits);
}

export async function getTransactions() {
  const { transactions } = await getState();
  return withLatency(transactions);
}

export async function createCredit(credit) {
  await addCredit(credit);
  return withLatency(credit);
}

export async function updateCreditStatus(id, status, extra = {}) {
  await updateCreditStatusState(id, status, extra);
  return withLatency({ id, status, ...extra });
}

export async function createTransaction(transaction) {
  await addTransaction(transaction);
  return withLatency(transaction);
}

export async function upsertEcoScoreRecord(record) {
  await upsertEcoScore(record);
  return withLatency(record);
}

export async function createUser(userData) {
  const state = await getState();
  const emailExists = state.users.some((user) => user.email.toLowerCase() === userData.email.toLowerCase());
  if (emailExists) {
    throw new Error("E-mail já cadastrado.");
  }

  const user = {
    id: userData.id,
    name: userData.name,
    email: userData.email,
    password: userData.password,
    role: userData.role,
    ...userData.meta,
  };

  await addUser(user);
  return withLatency(user);
}

export async function updateUser(userId, changes) {
  await updateUserState(userId, changes);
  return withLatency({ userId, changes });
}

async function hashArrayBuffer(buffer) {
  if (window.crypto?.subtle) {
    const digest = await window.crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(digest))
      .slice(0, 12)
      .map((value) => value.toString(16).padStart(2, "0"))
      .join("");
  }

  const view = new Uint8Array(buffer);
  let hash = 0;
  view.forEach((byte) => {
    hash = (hash << 5) - hash + byte;
    hash |= 0;
  });
  return Math.abs(hash).toString(16);
}

function deriveMetricsFromHash(hash) {
  const seed = parseInt(hash.slice(0, 8), 16);
  const secondary = parseInt(hash.slice(8, 16), 16);

  const coverage = Math.round(55 + (seed % 45)); // 55% a 99%
  const confidence = Number((0.45 + (secondary % 55) / 100).toFixed(2)); // 0.45 a 1.0
  let note = "Vegetação em recuperação, monitoramento recomendado a cada 60 dias.";

  if (coverage >= 85 && confidence >= 0.7) {
    note = "Alta cobertura verde detectada com indícios de biodiversidade saudável.";
  } else if (coverage < 65) {
    note = "Cobertura irregular observada. Recomenda-se inspeção local.";
  }

  return { coveragePercent: coverage, confidence, note };
}

export async function validateImage(file) {
  if (!file) {
    throw new Error("Arquivo de imagem obrigatório.");
  }

  const buffer = await file.arrayBuffer();
  const fingerprint = await hashArrayBuffer(buffer);
  const metrics = deriveMetricsFromHash(fingerprint);

  return withLatency({ fingerprint, ...metrics });
}

export async function recommendCredits(empresaId) {
  const [credits, transactions] = await Promise.all([getCredits(), getTransactions()]);
  const purchasedIds = new Set(
    transactions.filter((t) => t.compradorId === empresaId).map((t) => t.creditoId)
  );

  const ranked = credits
    .filter((credit) => ["aprovado", "em_negociacao"].includes(credit.status))
    .map((credit) => ({
      ...credit,
      priority:
        (Number.isFinite(credit.coveragePercent) ? credit.coveragePercent : 0) * 0.6 +
        (Number.isFinite(credit.confidence) ? credit.confidence : 0.5) * 25 +
        (purchasedIds.has(credit.id) ? -15 : 0),
    }))
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 3);

  return withLatency(ranked);
}
