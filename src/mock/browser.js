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
    Duration: 60000,
    Speed: 1.5,
  };
  const lettergameDefaults = {
    Title: "Terminal",
    Description: "Pressione a tecla no momento certo",
    Duration: 30000,
    Speed: 10,
  };
  const taskbarDefaults = {
    Title: "Precisão",
    Description: "Pressione o número na área destacada",
    Duration: 4000,
    Amount: 3,
  };
  const deviceDefaults = {
    Title: "Invasão de Dispositivo",
    Description: "Encontre o código na matriz em movimento",
    Duration: 30000,
    Amount: 3,
  };

  const auditionDefaults = {
    Title: "Arrombamento de Fechadura",
    Description:
      "Pressione as setas na ordem exibida antes que o tempo acabe",
    Level: 10,
    Rounds: 3,
    Duration: 8000,
  };
  const codeCrackDefaults = {
    Title: "Quebra de Código",
    Description: "Descubra o código numérico antes que o tempo acabe",
    Length: 4,
    Attempts: 6,
    Duration: 60000,
  };
  const wordCrackDefaults = {
    Title: "Quebra de Palavra",
    Description: "Descubra a palavra antes que o tempo acabe",
    Attempts: 6,
    Duration: 120000,
  };
  const lockForceDefaults = {
    Title: "Forçando a Fechadura",
    Description: "Pressione ESPAÇO mais rápido do que a barra recua.",
    Presses: 24,
    Duration: 10000,
    Decay: 7,
  };
  const games = {
    stickgame: (payload = {}) =>
      send("StickGame", { ...stickgameDefaults, ...payload }),
    taskbar: (payload = {}) =>
      send("Taskbar", { ...taskbarDefaults, ...payload }),
    lettergame: (payload = {}) =>
      send("LetterGame", { ...lettergameDefaults, ...payload }),
    device: (payload = {}) =>
      send("Device", { ...deviceDefaults, ...payload }),
    audition: (payload = {}) =>
      send("Audition", { ...auditionDefaults, ...payload }),
    codecrack: (payload = {}) =>
      send("CodeCrack", { ...codeCrackDefaults, ...payload }),
    wordcrack: (payload = {}) =>
      send("WordCrack", { ...wordCrackDefaults, ...payload }),
    lockforce: (payload = {}) =>
      send("LockForce", { ...lockForceDefaults, ...payload }),
    spamgame: (payload = {}) =>
      send("SpamGame", { ...lockForceDefaults, ...payload }),
  };

  const help = () =>
    console.log(
      [
        "%c[mock] Helpers de teste (window.nui):",
        "  nui.stickgame({ Points: 6, Duration: 60000 })  // opções",
        "  nui.taskbar({ Duration: 4000, Amount: 3 })     // precisão",
        "  nui.lettergame({ Duration: 30000, Speed: 10 }) // opções",
        "  nui.device({ Duration: 30000, Amount: 3 })     // opções",
        "  nui.audition({ Level: 10, Rounds: 3 })         // sequência de setas",
        "  nui.codecrack({ Duration: 45000, Attempts: 8 }) // código aleatório",
        "  nui.wordcrack({ Duration: 90000, Attempts: 6 }) // palavra aleatória",
        "  nui.lockforce({ Presses: 24, Duration: 10000 }) // pressione ESPAÇO",
        "  nui.close()                                    // fecha jogo sem resultado",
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
