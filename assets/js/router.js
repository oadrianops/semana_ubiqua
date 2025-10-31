const routes = new Map();

export function registerRoute(pageId, initializer) {
  if (!pageId || typeof initializer !== "function") return;
  routes.set(pageId, initializer);
}

export async function initRouter() {
  const pageId = document.body?.dataset?.page;
  if (!pageId) return;

  const init = routes.get(pageId);
  if (typeof init === "function") {
    await init();
  } else {
    console.warn(`Nenhuma rota registrada para ${pageId}.`);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initRouter();
});

