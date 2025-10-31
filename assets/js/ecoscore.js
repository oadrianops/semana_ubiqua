const WEIGHTS = {
  area: 0.4,
  employment: 0.25,
  transactions: 0.2,
  coverage: 0.15,
};

const MAX_VALUES = {
  area: 1500,
  employment: 80,
  transactions: 60,
  coverage: 100,
};

function normalize(value, max) {
  if (!max) return 0;
  return Math.max(0, Math.min(1, value / max));
}

function recommendationFromScore(score) {
  if (score >= 85) {
    return "Parabéns! Amplie parcerias comunitárias para replicar este impacto positivo.";
  }
  if (score >= 65) {
    return "Ótimo desempenho. Invista em monitoramento contínuo por satélite e programas sociais.";
  }
  return "Priorize ações de restauração e capacitação local para elevar o EcoScore.";
}

export function computeEcoScore({ areaHectares = 0, jobs = 0, sustainableDeals = 0, vegetationCoverage = 0 }) {
  const contributions = {
    area: normalize(areaHectares, MAX_VALUES.area) * WEIGHTS.area,
    employment: normalize(jobs, MAX_VALUES.employment) * WEIGHTS.employment,
    transactions: normalize(sustainableDeals, MAX_VALUES.transactions) * WEIGHTS.transactions,
    coverage: normalize(vegetationCoverage, MAX_VALUES.coverage) * WEIGHTS.coverage,
  };

  const score = Math.round(
    (contributions.area + contributions.employment + contributions.transactions + contributions.coverage) * 100
  );

  const insights = [];
  if (vegetationCoverage >= 80) {
    insights.push("Cobertura vegetal saudável. Mantenha monitoramento trimestral para consolidar métricas.");
  } else if (vegetationCoverage > 0) {
    insights.push("Cobertura abaixo do ideal. Priorize novas imagens e manejo para elevar acima de 80%.");
  }

  if (areaHectares < 400) {
    insights.push("Avalie expansão de áreas elegíveis ou parcerias para ampliar hectares monitorados.");
  } else {
    insights.push("Área reflorestada robusta. Compartilhe aprendizados com projetos vizinhos.");
  }

  if (jobs < 20) {
    insights.push("Oportunidade para aumentar empregos locais com capacitações e compras comunitárias.");
  } else {
    insights.push("Geração de empregos acima da média regional, destaque em relatórios ESG.");
  }

  if (sustainableDeals < 10) {
    insights.push("Poucas transações sustentáveis. Busque contratos recorrentes no marketplace.");
  } else {
    insights.push("Transações consistentes. Mantenha comunicação ativa com compradores certificados.");
  }

  return {
    score,
    breakdown: [
      {
        id: "area",
        label: "Área reflorestada",
        weight: WEIGHTS.area,
        actual: areaHectares,
        max: MAX_VALUES.area,
        contribution: Math.round(contributions.area * 100),
      },
      {
        id: "employment",
        label: "Empregos locais",
        weight: WEIGHTS.employment,
        actual: jobs,
        max: MAX_VALUES.employment,
        contribution: Math.round(contributions.employment * 100),
      },
      {
        id: "transactions",
        label: "Transações sustentáveis",
        weight: WEIGHTS.transactions,
        actual: sustainableDeals,
        max: MAX_VALUES.transactions,
        contribution: Math.round(contributions.transactions * 100),
      },
      {
        id: "coverage",
        label: "Cobertura vegetal validada",
        weight: WEIGHTS.coverage,
        actual: vegetationCoverage,
        max: MAX_VALUES.coverage,
        contribution: Math.round(contributions.coverage * 100),
      },
    ],
    recommendation: recommendationFromScore(score),
    insights,
  };
}
