import { validateImage as validateImageApi } from "./api.js";

export async function analyzeImageFile(file, { onStatus } = {}) {
  if (!file) {
    throw new Error("Selecione uma imagem para análise.");
  }

  onStatus?.("Processando imagem com IA simulada...");

  const result = await validateImageApi(file);
  const approved = result.coveragePercent >= 70 && result.confidence >= 0.6;

  const payload = {
    ...result,
    status: approved ? "aprovado" : "em_analise",
    summary: approved
      ? "Crédito elegível para aprovação automática."
      : "Cobertura insuficiente para aprovação automática. Requer revisão humana.",
  };

  onStatus?.(
    `Cobertura estimada: ${payload.coveragePercent}% • Confiança ${Math.round(payload.confidence * 100)}%`
  );

  return payload;
}

