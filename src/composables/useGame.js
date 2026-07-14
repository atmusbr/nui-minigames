import { ref } from "vue";
import fetchNui from "@utils/fetchNui";

const onStartHandlers = new Set();
const onStopHandlers = new Set();
const onSuccessHandlers = new Set();
const onFailureHandlers = new Set();

/**
 * Estado global compartilhado dos minigames (singleton de módulo).
 */
const state = ref({
  currentGame: null,
  isPlaying: false,
  timeLeft: 0,
  timerInterval: null,
  timerTimeout: null,
  shouldStart: false,
  initialTime: 0,
  status: null,
});

/**
 * Orquestra ciclo de vida dos minigames: start/stop, timer regressivo,
 * sucesso/falha (com callback NUI) e barramento de eventos para as views.
 */
export function useGame() {
  const stopGame = (delayed) => {
    const game = state.value.currentGame;
    if (state.value.timerInterval) {
      clearInterval(state.value.timerInterval);
      state.value.timerInterval = null;
    }
    onStopHandlers.forEach((fn) => {
      fn(game);
    });
    if (delayed) {
      state.value.timerTimeout = setTimeout(() => {
        state.value.isPlaying = false;
        state.value.shouldStart = false;
      }, 1000);
    } else {
      state.value.isPlaying = false;
      state.value.shouldStart = false;
    }
  };

  const handleFailure = (payload) => {
    const game = state.value.currentGame;
    state.value.status = "failed";
    onFailureHandlers.forEach((fn) => {
      fn(game, payload);
    });
    stopGame(true);
    fetchNui("Failure", { Game: game, Payload: payload });
  };

  return {
    state,
    startGame: (game, time, onTimeout) => {
      if (state.value.timerTimeout) clearTimeout(state.value.timerTimeout);
      stopGame();
      state.value.currentGame = game;
      state.value.isPlaying = true;
      state.value.timeLeft = time;
      state.value.shouldStart = true;
      state.value.status = null;
      state.value.initialTime = time;
      onStartHandlers.forEach((fn) => {
        fn(game, time);
      });
      state.value.timerInterval = setInterval(() => {
        if (state.value.timeLeft > 0) state.value.timeLeft--;
        else {
          handleFailure();
          onTimeout && onTimeout();
        }
      }, 1000);
    },
    stopGame,
    triggerStart: (game, time) => {
      if (state.value.timerTimeout) clearTimeout(state.value.timerTimeout);
      state.value.currentGame = game;
      state.value.shouldStart = true;
      state.value.status = null;
      if (time !== undefined) state.value.initialTime = time;
    },
    resetStart: () => {
      state.value.shouldStart = false;
    },
    markAsStarted: () => {
      state.value.shouldStart = false;
    },
    handleSuccess: (payload) => {
      const game = state.value.currentGame;
      state.value.status = "success";
      onSuccessHandlers.forEach((fn) => {
        fn(game, payload);
      });
      stopGame(true);
      fetchNui("Success", { Game: game, Payload: payload });
    },
    handleFailure,
    onStartGame: (fn) => (
      onStartHandlers.add(fn),
      () => {
        onStartHandlers.delete(fn);
      }
    ),
    onStopGame: (fn) => (
      onStopHandlers.add(fn),
      () => {
        onStopHandlers.delete(fn);
      }
    ),
    onSuccess: (fn) => (
      onSuccessHandlers.add(fn),
      () => {
        onSuccessHandlers.delete(fn);
      }
    ),
    onFailure: (fn) => (
      onFailureHandlers.add(fn),
      () => {
        onFailureHandlers.delete(fn);
      }
    ),
    isGameActive: (game) =>
      state.value.currentGame === game && state.value.isPlaying,
    getTimeLeft: () => state.value.timeLeft,
    setTimeLeft: (v) => {
      state.value.timeLeft = v;
    },
    shouldStartGame: () => state.value.shouldStart,
    getCurrentGame: () => state.value.currentGame,
    isAnyGamePlaying: () => state.value.isPlaying,
    getInitialTime: () => state.value.initialTime,
    getStatus: () => state.value.status,
  };
}
