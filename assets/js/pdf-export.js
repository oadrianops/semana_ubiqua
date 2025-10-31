export function exportPdf(summary) {
  const title = "Relatório Sustentável - Maraverde";
  const lines = [
    `Gerado em: ${new Date(summary.generatedAt).toLocaleString("pt-BR")}`,
    `Créditos monitorados: ${summary.totals.creditsTonCO2} tCO₂`,
    `Hectares monitorados: ${summary.totals.hectaresMonitored} ha`,
    `Volume negociado: R$ ${summary.totals.transactionsValueBRL.toFixed(2)}`,
    `Validações pendentes: ${summary.totals.pendingValidations}`,
    "",
    "Destaques:",
    ...summary.highlights.map(
      (credit) =>
        `${credit.id} • ${credit.location} • ${credit.quantity} tCO₂ • ${credit.status} • cobertura ${credit.coveragePercent}%`
    ),
  ];

  const encodeLine = (text) => {
    const hex = Array.from(text)
      .map((char) => {
        const code = char.charCodeAt(0);
        const normalized = code <= 255 ? code : char.normalize("NFD").replace(/[\u0300-\u036f]/g, "").charCodeAt(0);
        const finalCode = Number.isFinite(normalized) ? normalized : 32;
        return finalCode.toString(16).padStart(2, "0");
      })
      .join("");
    return `<${hex}>`;
  };

  const streamLines = [title, "", ...lines];
  let streamContent = "BT\n/F1 12 Tf\n50 780 Td\n";
  streamLines.forEach((line, index) => {
    streamContent += `${encodeLine(line)} Tj\n`;
    if (index !== streamLines.length - 1) {
      streamContent += "0 -16 Td\n";
    }
  });
  streamContent += "ET";

  const encoder = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;
  const streamBytes = encoder ? encoder.encode(streamContent) : streamContent;
  const streamLength = encoder ? streamBytes.length : streamContent.length;

  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    `3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj`,
    `4 0 obj << /Length ${streamLength} >> stream\n${streamContent}\nendstream endobj`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >> endobj",
  ];

  const xrefOffsets = [];
  let pdf = "%PDF-1.4\n";
  objects.forEach((obj) => {
    xrefOffsets.push(pdf.length);
    pdf += `${obj}\n`;
  });

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  xrefOffsets.forEach((offset) => {
    pdf += `${offset.toString().padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const blob = new Blob([pdf], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `maraverde-relatorio-${Date.now()}.pdf`;
  link.click();
  URL.revokeObjectURL(url);
}
