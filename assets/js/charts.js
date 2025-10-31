function ensureChart() {
  if (!window.Chart) {
    console.warn("Chart.js não encontrado. Verifique a importação do bundle.");
    return false;
  }
  return true;
}

function baseOptions() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: "#0C120C",
          font: { size: 13, family: "Poppins" },
        },
      },
      tooltip: {
        backgroundColor: "rgba(27, 94, 32, 0.9)",
        titleFont: { family: "Poppins", weight: "600" },
        bodyFont: { family: "Poppins" },
      },
    },
    scales: {
      x: {
        ticks: { color: "#0C120C" },
        grid: { color: "rgba(46, 125, 50, 0.12)" },
      },
      y: {
        ticks: { color: "#0C120C" },
        grid: { color: "rgba(46, 125, 50, 0.12)" },
      },
    },
  };
}

export function renderLineChart(ctx, { labels, datasets, options = {} }) {
  if (!ensureChart()) return null;
  return new window.Chart(ctx, {
    type: "line",
    data: { labels, datasets },
    options: { ...baseOptions(), ...options },
  });
}

export function renderBarChart(ctx, { labels, datasets, options = {} }) {
  if (!ensureChart()) return null;
  return new window.Chart(ctx, {
    type: "bar",
    data: { labels, datasets },
    options: {
      ...baseOptions(),
      ...options,
      scales: {
        ...baseOptions().scales,
        x: { ...baseOptions().scales.x, grid: { display: false } },
      },
    },
  });
}

