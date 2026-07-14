/**
 * Mock do ambiente NUI para executar todos os minigames no navegador.
 * O módulo só é carregado em DEV e fora do CEF do FiveM.
 */
import isBrowser from "@utils/isBrowser";

if (import.meta.env.DEV && isBrowser()) {
  const RESOURCE = "minigames";
  const THEME_URL = "https://cdn.atmus.dev.br/theme.json";
  const BACKGROUND_URL = "https://cdn.atmus.dev.br/background-blur.jpg";
  const FAVICON_URL = "https://cdn.atmus.dev.br/favicon.png";

  if (typeof window.GetParentResourceName !== "function") {
    window.GetParentResourceName = () => RESOURCE;
  }

  const realFetch = window.fetch.bind(window);
  let themeCache = null;

  const getTheme = async () => {
    if (themeCache) return themeCache;

    try {
      const response = await realFetch(THEME_URL);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      themeCache = await response.json();
    } catch (error) {
      console.warn("[mock] falha ao buscar theme.json, usando defaults", error);
      themeCache = {};
    }

    return themeCache;
  };

  const logResult = (result) => (body) => {
    console.log(`[mock] ${result}`, body);
    return {};
  };

  const callbacks = {
    Theme: getTheme,
    Success: logResult("Success"),
    Failure: logResult("Failure"),
  };

  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : (input?.url ?? "");
    const match = /^https?:\/\/(?:minigames|vrp|nui-fallback)\/(.+)$/.exec(url);
    if (!match) return realFetch(input, init);

    const method = decodeURIComponent(match[1]);
    let body = {};

    try {
      if (init?.body) body = JSON.parse(init.body);
    } catch {
      console.warn(`[mock] corpo inválido no callback ${method}`);
    }

    const handler = callbacks[method];
    if (!handler) console.warn(`[mock] callback não simulado: ${method}`, body);
    const data = handler ? await handler(body) : {};

    return new Response(JSON.stringify(data ?? {}), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  const applyAssets = () => {
    let icon = document.querySelector("link[rel~='icon']");
    if (!icon) {
      icon = document.createElement("link");
      icon.rel = "icon";
      document.head.appendChild(icon);
    }
    icon.href = FAVICON_URL;

    Object.assign(document.body.style, {
      backgroundImage: `url("${BACKGROUND_URL}")`,
      backgroundSize: "cover",
      backgroundPosition: "center",
      backgroundRepeat: "no-repeat",
    });
  };

  if (document.body) applyAssets();
  else document.addEventListener("DOMContentLoaded", applyAssets, { once: true });

  const send = (Action, Payload) =>
    window.postMessage({ Action, Payload }, "*");

  const stickgameDefaults = {
    Title: "Jogo das Hastes",
    Description: "Conclua o jogo e vença a missão",
    Points: 6,
    Duration: 60,
    Speed: 1.5,
  };
  const lettergameDefaults = {
    Title: "Terminal",
    Description: "Pressione a tecla no momento certo",
    Duration: 30,
    Speed: 10,
  };

  const games = {
    hammer: (duration = 30000) => send("Hammer", duration),
    sewing: (duration = 30000) => send("Sewing", duration),
    stickgame: (payload = {}) =>
      send("Stickgame", { ...stickgameDefaults, ...payload }),
    taskbar: (speed = 4000) => send("Taskbar", speed),
    lettergame: (payload = {}) =>
      send("Lettergame", { ...lettergameDefaults, ...payload }),
    device: (duration = 30) => send("Device", duration),
  };

  const help = () =>
    console.log(
      [
        "%c[mock] Helpers de teste (window.nui):",
        "  nui.open('hammer', 30000)                      // helper genérico",
        "  nui.hammer(30000)                              // duração em ms",
        "  nui.sewing(30000)                              // duração em ms",
        "  nui.stickgame({ Points: 6, Duration: 60 })     // opções",
        "  nui.taskbar(4000)                              // ciclo em ms",
        "  nui.lettergame({ Duration: 30, Speed: 10 })   // opções",
        "  nui.device(30)                                 // duração em segundos",
        "  nui.close()                                    // Lettergame/Device",
        "  nui.send('Hammer', 45000)                      // evento NUI cru",
        "  ?game=stickgame                                // abre pela URL",
        "  Esc                                            // falha o jogo atual",
      ].join("\n"),
      "font-weight:bold",
    );

  const open = (game, ...args) => {
    const name = String(game ?? "").toLowerCase();
    const start = games[name];

    if (!start) {
      console.warn(`[mock] minigame desconhecido: ${name || "(vazio)"}`);
      help();
      return;
    }

    return start(...args);
  };

  window.nui = {
    send,
    open,
    close: () => send("Close"),
    help,
    ...games,
  };

  const seed = () => {
    const game = new URLSearchParams(window.location.search).get("game");
    if (game) open(game);
    help();
  };

  setTimeout(seed, 50);
}
