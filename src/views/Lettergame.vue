<script setup>
import { computed, onBeforeUnmount, ref } from "vue";
import { useNuiEvent } from "@composables/useNuiEvent";
import { useKeyboard } from "@composables/useKeyboard";
import fetchNui from "@utils/fetchNui";
import CharacterCarousel from "@components/CharacterCarousel.vue";
import PanelBackground from "@components/PanelBackground.vue";
import ResultOverlay from "@components/ResultOverlay.vue";
import TimerBadge from "@components/TimerBadge.vue";

const audioCache = {};
const resultPayload = { Game: "LetterGame" };
const state = ref("idle");
let interval = null;
let resultTimeout = null;
let feedbackTimeout = null;
const types = [
  "letters",
  "numbers",
  "alphanumeric",
  "alphanumeric",
  "numbers",
];
const display = ref(false);
const title = ref("");
const description = ref("");
const speed = ref(0);
const time = ref(0);
const totalTime = ref(0);
const resultMessage = ref("");
const mistake = ref(false);
const results = ref([]);
const activeRow = ref(1);
const successCount = computed(
  () => results.value.filter((result) => result === "success").length,
);
const failureCount = computed(
  () => results.value.filter((result) => result === "failed").length,
);

const playAudio = (file) => {
  let audio = audioCache[file];
  if (!audio) {
    audio = new Audio();
    audio.src = `./sounds/${file}`;
    audio.load();
    audioCache[file] = audio;
  }
  audio.volume = 0.2;
  audio.currentTime = 0;
  audio.play();
};
const clearTimer = () => {
  interval && (clearInterval(interval), (interval = null));
  resultTimeout && (clearTimeout(resultTimeout), (resultTimeout = null));
  feedbackTimeout &&
    (clearTimeout(feedbackTimeout), (feedbackTimeout = null));
};
const resultData = () => ({
  ...resultPayload,
  Payload: {
    TimeLeft: Math.max(0, time.value),
    Successes: successCount.value,
    Failures: failureCount.value,
  },
});
const handleFailure = (delay = 2500, message = "O desafio não foi concluído") => {
  if (!display.value || state.value === "failed" || state.value === "success")
    return;
  playAudio("lose.mp3");
  activeRow.value = -1;
  state.value = "failed";
  resultMessage.value = message;
  clearTimer();
  resultTimeout = setTimeout(() => {
    fetchNui("Failure", resultData());
    display.value = false;
    resultTimeout = null;
  }, delay);
};

const handleSuccess = () => {
  playAudio("success.mp3");
  mistake.value = false;
  activeRow.value++;
  results.value.push("success");
  if (successCount.value >= 5) {
    clearTimer();
    playAudio("win.mp3");
    activeRow.value = -1;
    state.value = "success";
    resultMessage.value = "Todas as linhas foram concluídas";
    clearTimer();
    resultTimeout = setTimeout(() => {
      fetchNui("Success", resultData());
      display.value = false;
      resultTimeout = null;
    }, 1500);
  }
};
const handleFailed = () => {
  playAudio("failed.mp3");
  mistake.value = true;
  if (feedbackTimeout) clearTimeout(feedbackTimeout);
  feedbackTimeout = setTimeout(() => {
    mistake.value = false;
    feedbackTimeout = null;
  }, 450);
  results.value.push("failed");
  if (failureCount.value >= 2)
    handleFailure(2500, "Limite de erros atingido");
};
function start(payload = {}) {
  title.value = payload.Title || "Terminal";
  description.value =
    payload.Description || "Pressione a tecla no momento certo";
  speed.value = Math.min(30, Math.max(1, Number(payload.Speed) || 10));
  totalTime.value =
    Math.min(300000, Math.max(5000, Number(payload.Duration) || 30000)) /
    1000;
  time.value = totalTime.value;
  activeRow.value = 1;
  state.value = "playing";
  resultMessage.value = "";
  mistake.value = false;
  results.value = [];
  clearTimer();
  interval = setInterval(() => {
    time.value > 0
      ? time.value--
      : (clearTimer(), handleFailure(2500, "O tempo acabou"));
  }, 1000);
  display.value = true;
}

useNuiEvent("Lettergame", start);
useNuiEvent("LetterGame", start);
useNuiEvent("Close", () => {
  clearTimer();
  display.value = false;
});
useKeyboard("Escape", () => {
  display.value && handleFailure(2500, "Desafio cancelado");
});
onBeforeUnmount(clearTimer);

</script>

<template>
  <div class="size-full flex items-center justify-center">
    <Transition name="zoom">
      <section
        v-if="display"
        class="relative w-[58rem] px-8 pt-7 pb-8 rounded-lg overflow-hidden shadow-md border border-transparent bg-default"
        :class="{
          'border-accept-background': state === 'success',
          'border-reject-background': state === 'failed',
        }"
      >
        <PanelBackground />
        <ResultOverlay
          :status="state"
          success-title="Terminal desbloqueado"
          :description="resultMessage"
        />

        <header class="relative z-10 flex items-start justify-between">
          <div>
            <h1 class="text-2xl font-semibold">{{ title }}</h1>
            <p class="mt-1.5 text-sm text-white/55">{{ description }}</p>
          </div>
          <div class="flex items-center gap-2">
            <div
              class="h-12 min-w-20 px-3 rounded-lg flex flex-col items-center justify-center border"
              :class="
                successCount > 0
                  ? 'bg-accept-background/15 border-accept-background/30'
                  : 'bg-white/[0.07] border-white/[0.04]'
              "
            >
              <span
                class="text-[0.55rem] font-medium tracking-widest text-white/40"
              >
                ACERTOS
              </span>
              <span class="mt-0.5 text-sm font-semibold tabular-nums">
                {{ successCount }} / 5
              </span>
            </div>
            <div
              class="h-12 min-w-20 px-3 rounded-lg flex flex-col items-center justify-center border"
              :class="
                failureCount > 0
                  ? 'bg-reject-background/15 border-reject-background/30'
                  : 'bg-white/[0.07] border-white/[0.04]'
              "
            >
              <span
                class="text-[0.55rem] font-medium tracking-widest text-white/40"
              >
                ERROS
              </span>
              <span class="mt-0.5 text-sm font-semibold tabular-nums">
                {{ failureCount }} / 2
              </span>
            </div>
            <TimerBadge :seconds="time" :status="state" />
          </div>
        </header>

        <div
          class="relative z-10 mt-6 grid grid-cols-[minmax(0,1fr)_7rem] gap-4"
        >
          <div class="space-y-2">
            <div
              v-for="row in 5"
              :key="row"
              class="relative h-14 rounded-md overflow-hidden border transition-colors"
              :class="
                row < activeRow
                  ? 'bg-accept-background/10 border-accept-background/25'
                  : activeRow === row
                    ? mistake
                      ? 'bg-reject-background/15 border-reject-background/50'
                      : 'bg-white/15 border-white/10'
                    : 'bg-white/5 border-transparent'
              "
            >
              <CharacterCarousel
                :type="types[row - 1]"
                :move="activeRow === row"
                :speed="speed"
                @success="handleSuccess"
                @failed="handleFailed"
              />
            </div>
          </div>

          <aside class="space-y-2">
            <div
              v-for="row in 5"
              :key="row"
              class="h-14 px-3 rounded-md flex items-center justify-between border transition-colors"
              :class="
                row < activeRow
                  ? 'bg-accept-background/15 border-accept-background/30'
                  : activeRow === row
                    ? mistake
                      ? 'bg-reject-background/15 border-reject-background/40'
                      : 'bg-white/10 border-white/15'
                    : 'bg-white/[0.04] border-white/[0.04]'
              "
            >
              <div>
                <p
                  class="text-[0.5rem] font-medium tracking-widest text-white/30"
                >
                  ETAPA
                </p>
                <p
                  class="mt-0.5 text-sm font-semibold tabular-nums"
                  :class="row > activeRow ? 'text-white/25' : 'text-white'"
                >
                  {{ row.toString().padStart(2, "0") }}
                </p>
              </div>
              <div
                class="size-6 rounded-full flex items-center justify-center"
                :class="
                  row < activeRow
                    ? 'text-accept-letter bg-accept-background'
                    : activeRow === row
                      ? mistake
                        ? 'text-reject-letter bg-reject-background'
                        : 'bg-white/15'
                      : 'bg-white/[0.05]'
                "
              >
                <svg
                  v-if="row < activeRow"
                  class="size-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.5"
                >
                  <path d="m5 12 4 4L19 6" />
                </svg>
                <span
                  v-else-if="activeRow === row"
                  class="size-1.5 rounded-full bg-current"
                ></span>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </Transition>
  </div>
</template>
