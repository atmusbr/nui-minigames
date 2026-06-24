/**
 * Mock de ambiente NUI (FiveM) para rodar os minigames no navegador durante o
 * dev. Fora do jogo não existe `GetParentResourceName`, o `fetch` para
 * `https://<resource>/<callback>` não resolve, e o client nunca dispara os
 * `SendNUIMessage` ("Hammer"/"Sewing"). Este módulo simula tudo isso. Todo o
 * corpo fica atrás de `import.meta.env.DEV && isBrowser()`, então em produção
 * (`vite build`) vira código morto e some do bundle, e dentro do CEF do FiveM
 * não ativa.
 */
import isBrowser from "@utils/isBrowser";

if (import.meta.env.DEV && isBrowser()) {
  const THEME_URL = "https://atmusbr.github.io/theme.json";
  const BACKGROUND_URL = "https://atmusbr.github.io/background-blur.jpg";
  const FAVICON_URL = "https://atmusbr.github.io/favicon.png";

  // 1) Stub do resource name (usado por fetchNui/registerTheme).
  if (typeof window.GetParentResourceName !== "function") {
    window.GetParentResourceName = () => "minigames";
  }

  // 2) Intercepta as chamadas NUI (https://<resource>/<callback>).
  const realFetch = window.fetch.bind(window);
  let themeCache = null;

  const getTheme = async () => {
    if (themeCache) return themeCache;
    try {
      const res = await realFetch(THEME_URL);
      themeCache = await res.json();
    } catch (err) {
      console.warn("[mock] falha ao buscar theme.json, usando defaults", err);
      themeCache = {};
    }
    return themeCache;
  };

  const callbacks = {
    // Tema buscado via resource "vrp" (fetchNui("Theme", {}, "vrp")).
    Theme: () => getTheme(),
    // Callbacks de resultado disparados pelo composable useGame.
    Success: (body) => {
      console.log("[mock] Success", body);
      return {};
    },
    Failure: (body) => {
      console.log("[mock] Failure", body);
      return {};
    },
  };

  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : (input?.url ?? "");
    const match = /^https?:\/\/(?:minigames|vrp|nui-fallback)\/(.+)$/.exec(url);
    if (!match) return realFetch(input, init);

    const method = match[1];
    let body = {};
    try {
      if (init?.body) body = JSON.parse(init.body);
    } catch {
      /* corpo não-JSON, ignora */
    }
    const handler = callbacks[method];
    const data = handler ? await handler(body) : {};
    return new Response(JSON.stringify(data ?? {}), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  // 3) Favicon + fundo (simula a cena do jogo atrás da NUI transparente).
  const applyAssets = () => {
    let icon = document.querySelector("link[rel~='icon']");
    if (!icon) {
      icon = document.createElement("link");
      icon.rel = "icon";
      document.head.appendChild(icon);
    }
    icon.href = FAVICON_URL;

    const s = document.body.style;
    s.backgroundImage = `url("${BACKGROUND_URL}")`;
    s.backgroundSize = "cover";
    s.backgroundPosition = "center";
    s.backgroundRepeat = "no-repeat";
  };
  if (document.body) applyAssets();
  else document.addEventListener("DOMContentLoaded", applyAssets);

  // 4) Helpers para iniciar QUALQUER minigame pelo console (window.nui).
  // O client manda a duração do jogo em milissegundos como Payload.
  const send = (Action, Payload) =>
    window.postMessage({ Action, Payload }, "*");

  window.nui = {
    send,
    hammer: (ms = 30000) => send("Hammer", ms),
    sewing: (ms = 30000) => send("Sewing", ms),
  };

  // NÃO auto-inicia nenhum jogo: o client manda um por vez a partir de um estado
  // limpo. Pré-semear um jogo e trocar pro outro dispararia o stopGame do
  // onUnmounted do jogo saindo (reseta shouldStart/isPlaying) — só no dev. Aqui
  // o user escolhe via console; cada jogo inicia limpo, como no jogo real.
  const seed = () => {
    console.log(
      [
        "%c[mock] Helpers de teste (window.nui):",
        "  nui.hammer(30000)                 // inicia o martelo (30s)",
        "  nui.sewing(30000)                 // inicia a costura (30s)",
        "  nui.send('Hammer', 45000)         // evento cru com duração custom",
        "  Esc                               // falha/encerra o jogo atual",
      ].join("\n"),
      "font-weight:bold",
    );
  };

  // Espera o mount/listeners (useNuiEvent registra no onMounted).
  setTimeout(seed, 50);
}
