export const DEFAULT_DATA = {
  users: [
    {
      id: "usr-admin-01",
      name: "Equipe Maraverde",
      email: "admin@maraverde.eco",
      password: "admin123",
      role: "admin",
    },
    {
      id: "usr-empresa-01",
      name: "Verde Amazônia S.A.",
      email: "empresa@verdeamazonia.com",
      password: "empresa123",
      role: "empresa",
      saldoCreditos: 420,
      emissoesCompensadas: 1280,
      areaProjetos: 540,
      parceirosAtivos: 8,
    },
    {
      id: "usr-empresa-02",
      name: "BioEnergia Pará",
      email: "relacoes@bioenergiapara.com",
      password: "empresa123",
      role: "empresa",
      saldoCreditos: 190,
      emissoesCompensadas: 640,
      areaProjetos: 280,
      parceirosAtivos: 4,
    },
    {
      id: "usr-produtor-01",
      name: "Associação Refloresta Marajó",
      email: "contato@reflorestamarajo.org",
      password: "produtor123",
      role: "produtor",
      areaHectares: 1280,
      empregosGerados: 42,
      transacoesSustentaveis: 18,
      vegetationCoverage: 84,
    },
    {
      id: "usr-produtor-02",
      name: "Projeto Manguezal Vivo",
      email: "manguezal@marajo.eco",
      password: "produtor123",
      role: "produtor",
      areaHectares: 640,
      empregosGerados: 26,
      transacoesSustentaveis: 12,
      vegetationCoverage: 76,
    },
  ],
  credits: [
    {
      id: "cred-001",
      producerId: "usr-produtor-01",
      area: 45,
      quantity: 150,
      pricePerTon: 320,
      createdAt: "2024-02-12",
      location: "Soure - Ilha do Marajó",
      status: "aprovado",
      coveragePercent: 88,
      confidence: 0.78,
      note: "Área apresenta cobertura vegetal densa com regeneração ativa.",
    },
    {
      id: "cred-002",
      producerId: "usr-produtor-01",
      area: 30,
      quantity: 90,
      pricePerTon: 305,
      createdAt: "2024-03-04",
      location: "Salvaterra - Ilha do Marajó",
      status: "pendente_auditoria",
      coveragePercent: 67,
      confidence: 0.58,
      note: "Cobertura em expansão, recomenda-se nova imagem em 45 dias.",
    },
    {
      id: "cred-003",
      producerId: "usr-produtor-02",
      area: 28,
      quantity: 70,
      pricePerTon: 295,
      createdAt: "2024-01-20",
      location: "Chaves - Ilha do Marajó",
      status: "aprovado",
      coveragePercent: 81,
      confidence: 0.7,
      note: "Manguezal com alta vitalidade e carbono estável.",
    },
    {
      id: "cred-004",
      producerId: "usr-produtor-02",
      area: 34,
      quantity: 95,
      pricePerTon: 315,
      createdAt: "2024-03-18",
      location: "Ponta de Pedras - Ilha do Marajó",
      status: "em_negociacao",
      coveragePercent: 73,
      confidence: 0.62,
      note: "Cobertura saudável e conectividade de corredores ecológicos.",
    },
  ],
  transactions: [
    {
      id: "trx-001",
      creditoId: "cred-001",
      produtorId: "usr-produtor-01",
      compradorId: "usr-empresa-01",
      quantity: 80,
      value: 25600,
      date: "2024-03-10",
      status: "concluida",
    },
    {
      id: "trx-002",
      creditoId: "cred-004",
      produtorId: "usr-produtor-02",
      compradorId: "usr-empresa-02",
      quantity: 45,
      value: 14175,
      date: "2024-03-28",
      status: "pendente",
    },
    {
      id: "trx-003",
      creditoId: "cred-001",
      produtorId: "usr-produtor-01",
      compradorId: "usr-empresa-01",
      quantity: 40,
      value: 12800,
      date: "2024-04-12",
      status: "concluida",
    },
  ],
  ecoscores: [
    {
      userId: "usr-produtor-01",
      score: 86,
      updatedAt: "2024-03-22T14:00:00.000Z",
      breakdown: [
        { id: "area", contribution: 40 },
        { id: "employment", contribution: 22 },
        { id: "transactions", contribution: 14 },
        { id: "coverage", contribution: 10 },
      ],
      recommendation: "Ótimo desempenho. Invista em monitoramento contínuo por satélite e programas sociais.",
    },
    {
      userId: "usr-produtor-02",
      score: 74,
      updatedAt: "2024-03-22T14:00:00.000Z",
      breakdown: [
        { id: "area", contribution: 32 },
        { id: "employment", contribution: 18 },
        { id: "transactions", contribution: 12 },
        { id: "coverage", contribution: 12 },
      ],
      recommendation: "Ótimo desempenho. Invista em monitoramento contínuo por satélite e programas sociais.",
    },
    {
      userId: "usr-empresa-01",
      score: 68,
      updatedAt: "2024-03-22T14:00:00.000Z",
      breakdown: [
        { id: "area", contribution: 30 },
        { id: "employment", contribution: 14 },
        { id: "transactions", contribution: 14 },
        { id: "coverage", contribution: 10 },
      ],
      recommendation: "Priorize ações de restauração e capacitação local para elevar o EcoScore.",
    },
  ],
};

const STORAGE_VERSION = "v3";
const STORAGE_KEY = `maraverde-db-${STORAGE_VERSION}`;
const DATA_SOURCES = ["users", "credits", "transactions", "ecoscores"];

let cache;

function normalizeState(state) {
  const statusMap = {
    pendente_validacao: "pendente_auditoria",
    negociacao: "em_negociacao",
    disponivel: "aprovado",
  };

  state.credits = state.credits.map((credit) => ({
    ...credit,
    status: statusMap[credit.status] ?? credit.status,
  }));

  state.transactions = state.transactions.map((transaction) => ({
    ...transaction,
    status: transaction.status === "negociacao" ? "pendente" : transaction.status,
  }));

  return state;
}

async function fetchJson(resource) {
  const response = await fetch(`data/${resource}.json`, {
    headers: { "Content-Type": "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Não foi possível carregar ${resource}.json`);
  }
  return response.json();
}

async function loadInitialState() {
  const entries = await Promise.all(
    DATA_SOURCES.map(async (key) => {
      try {
        const data = await fetchJson(key);
        return [key, data];
      } catch (error) {
        console.warn(`Falha ao carregar ${key}.json`, error);
        return [key, []];
      }
    })
  );

  const state = entries.reduce(
    (acc, [key, data]) => ({
      ...acc,
      [key]: data,
    }),
    { users: [], credits: [], transactions: [], ecoscores: [] }
  );

  let normalized = normalizeState(state);
  if (!normalized.users.length && !normalized.credits.length) {
    normalized = cloneState(DEFAULT_DATA);
  }
  persistState(normalized);
  localStorage.setItem("maraverde-db-version", STORAGE_VERSION);
  return normalized;
}

function persistState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn("Não foi possível persistir o estado local.", error);
  }
}

function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

export async function getState() {
  if (cache) {
    return cloneState(cache);
  }

  try {
    const storedVersion = localStorage.getItem("maraverde-db-version");
    if (storedVersion !== STORAGE_VERSION) {
      cache = await loadInitialState();
      return cloneState(cache);
    }

    const fromStorage = localStorage.getItem(STORAGE_KEY);
    if (fromStorage) {
      cache = normalizeState(JSON.parse(fromStorage));
      persistState(cache);
      localStorage.setItem("maraverde-db-version", STORAGE_VERSION);
      if (!cache.credits.length && !cache.transactions.length) {
        cache = await loadInitialState();
      }
      return cloneState(cache);
    }
  } catch (error) {
    console.warn("Estado local inválido, recarregando dados iniciais.", error);
  }

  cache = await loadInitialState();
  return cloneState(cache);
}

export async function setState(nextState) {
  cache = cloneState(nextState);
  persistState(cache);
  return cloneState(cache);
}

export async function updateState(updater) {
  const current = await getState();
  const updated = updater(cloneState(current));
  return setState(updated);
}

export async function addCredit(credit) {
  return updateState((draft) => {
    draft.credits.push(credit);
    return draft;
  });
}

export async function updateCreditStatus(creditId, status, extra = {}) {
  return updateState((draft) => {
    const target = draft.credits.find((item) => item.id === creditId);
    if (target) {
      Object.assign(target, extra, { status });
    }
    return draft;
  });
}

export async function addTransaction(transaction) {
  return updateState((draft) => {
    draft.transactions.push(transaction);
    return draft;
  });
}

export async function upsertEcoScore(ecoScore) {
  return updateState((draft) => {
    const existingIndex = draft.ecoscores.findIndex((item) => item.userId === ecoScore.userId);
    if (existingIndex > -1) {
      draft.ecoscores[existingIndex] = { ...draft.ecoscores[existingIndex], ...ecoScore };
    } else {
      draft.ecoscores.push(ecoScore);
    }
    return draft;
  });
}

export async function addUser(user) {
  return updateState((draft) => {
    draft.users.push(user);
    return draft;
  });
}

export async function updateUser(userId, changes) {
  return updateState((draft) => {
    const target = draft.users.find((user) => user.id === userId);
    if (target) {
      if (typeof changes === "function") {
        Object.assign(target, changes(target));
      } else {
        Object.assign(target, changes);
      }
    }
    return draft;
  });
}
