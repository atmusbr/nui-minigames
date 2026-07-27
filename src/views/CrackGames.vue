<script setup>
import { computed, onBeforeUnmount, ref } from "vue";
import { useNuiEvent } from "@composables/useNuiEvent";
import { useKeyboard } from "@composables/useKeyboard";
import fetchNui from "@utils/fetchNui";
import { theme } from "@stores/theme";
import { WORDS } from "../data/wordList.js";
import TimerBadge from "@components/TimerBadge.vue";

const display = ref(false);
const game = ref("");
const mode = ref("code");
const title = ref("");
const description = ref("");
const answer = ref("");
const current = ref("");
const guesses = ref([]);
const maxAttempts = ref(6);
const duration = ref(60);
const timeLeft = ref(60);
const status = ref("playing");
const feedback = ref("");
const mistake = ref(false);
const wrongGuess = ref("");
let timer = null;
let resultTimeout = null;
let mistakeTimeout = null;

const length = computed(() => answer.value.length);
const attempts = computed(() => guesses.value.length);
const visibleHistory = computed(() => guesses.value);

function clamp(value, minimum, maximum, fallback) {
  const number = Number(value);
  return Number.isFinite(number)
    ? Math.min(maximum, Math.max(minimum, number))
    : fallback;
}

function playSound(file) {
  const audio = new Audio(`./sounds/${file}`);
  audio.volume = 0.2;
  audio.play().catch(() => {});
}

function clearTimers() {
  if (timer) clearInterval(timer);
  if (resultTimeout) clearTimeout(resultTimeout);
  if (mistakeTimeout) clearTimeout(mistakeTimeout);
  timer = null;
  resultTimeout = null;
  mistakeTimeout = null;
}

function generateCode(size) {
  return Array.from({ length: size }, () => Math.floor(Math.random() * 10)).join(
    "",
  );
}

function evaluateGuess(value) {
  const result = Array.from(value, (character) => ({
    character,
    state: "absent",
  }));
  const remaining = answer.value.split("");

  for (let index = 0; index < value.length; index++) {
    if (value[index] !== answer.value[index]) continue;
    result[index].state = "correct";
    remaining[index] = null;
  }

  for (let index = 0; index < value.length; index++) {
    if (result[index].state === "correct") continue;
    const match = remaining.indexOf(value[index]);
    if (match === -1) continue;
    result[index].state = "present";
    remaining[match] = null;
  }

  return result;
}

function finish(success, message) {
  if (!display.value || status.value !== "playing") return;
  if (timer) clearInterval(timer);
  timer = null;
  status.value = success ? "success" : "failed";
  feedback.value = message;
  playSound(success ? "win.mp3" : "lose.mp3");
  resultTimeout = setTimeout(() => {
    fetchNui(success ? "Success" : "Failure", {
      Game: game.value,
      Payload: {
        Attempts: attempts.value,
        MaxAttempts: maxAttempts.value,
        TimeLeft: Math.max(0, Math.ceil(timeLeft.value)),
      },
    });
    display.value = false;
  }, success ? 1500 : 2500);
}

function submit() {
  if (!display.value || status.value !== "playing" || mistake.value) return;
  if (current.value.length !== length.value) {
    feedback.value = `Digite ${length.value} caracteres`;
    return;
  }

  const value = current.value;
  guesses.value.push({
    value,
    cells: evaluateGuess(value),
  });
  current.value = "";

  if (value === answer.value) {
    finish(true, mode.value === "code" ? "Código quebrado!" : "Palavra descoberta!");
    return;
  }

  playSound("failed.mp3");
  if (attempts.value >= maxAttempts.value) {
    finish(false, `Resultado esperado: ${answer.value}`);
    return;
  }

  feedback.value = "";
  wrongGuess.value = value;
  mistake.value = true;
  mistakeTimeout = setTimeout(() => {
    mistake.value = false;
    wrongGuess.value = "";
    mistakeTimeout = null;
  }, 500);
}

function typeCharacter(character, event) {
  if (
    !display.value ||
    status.value !== "playing" ||
    mistake.value ||
    event.repeat
  )
    return;
  if (mode.value === "code" && !/^\d$/.test(character)) return;
  if (mode.value === "word" && !/^[A-Z]$/.test(character)) return;
  event.preventDefault();
  if (current.value.length >= length.value) return;
  current.value += character;
  feedback.value = "";
}

function removeCharacter(event) {
  if (
    !display.value ||
    status.value !== "playing" ||
    mistake.value ||
    event.repeat
  )
    return;
  event.preventDefault();
  current.value = current.value.slice(0, -1);
  feedback.value = "";
}

function start(nextMode, payload = {}) {
  clearTimers();
  mode.value = nextMode;
  game.value = nextMode === "code" ? "CodeCrack" : "WordCrack";
  maxAttempts.value = clamp(payload.Attempts, 1, 10, 6);
  duration.value =
    clamp(
      payload.Duration,
      10000,
      300000,
      nextMode === "code" ? 60000 : 120000,
    ) / 1000;
  timeLeft.value = duration.value;

  if (nextMode === "code") {
    const size = clamp(payload.Length, 3, 8, 4);
    const supplied = String(payload.Code ?? "").replace(/\D/g, "");
    answer.value =
      supplied.length === size ? supplied : generateCode(size);
    title.value = payload.Title || "Quebra de Código";
    description.value =
      payload.Description ||
      "Descubra o código numérico antes que o tempo acabe";
  } else {
    const supplied = String(payload.Word ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z]/g, "")
      .toUpperCase();
    answer.value =
      supplied.length >= 3 && supplied.length <= 8
        ? supplied
        : WORDS[Math.floor(Math.random() * WORDS.length)];
    title.value = payload.Title || "Quebra de Palavra";
    description.value =
      payload.Description ||
      "Descubra a palavra antes que o tempo acabe";
  }

  current.value = "";
  guesses.value = [];
  feedback.value = "";
  mistake.value = false;
  wrongGuess.value = "";
  status.value = "playing";
  display.value = true;
  timer = setInterval(() => {
    timeLeft.value = Math.max(0, timeLeft.value - 0.1);
    if (timeLeft.value <= 0)
      finish(false, `Resultado esperado: ${answer.value}`);
  }, 100);
}

for (let number = 0; number <= 9; number++) {
  const character = String(number);
  useKeyboard(character, (event) => typeCharacter(character, event));
}

for (let code = 65; code <= 90; code++) {
  const character = String.fromCharCode(code);
  useKeyboard(character, (event) => typeCharacter(character, event));
}

useKeyboard("Enter", submit);
useKeyboard("Backspace", removeCharacter);
useKeyboard("Delete", removeCharacter);
useKeyboard("Escape", () => {
  if (display.value) finish(false, "Jogo cancelado");
});

useNuiEvent("CodeCrack", (payload) => start("code", payload));
useNuiEvent("WordCrack", (payload) => start("word", payload));
useNuiEvent("Close", () => {
  if (!display.value) return;
  clearTimers();
  display.value = false;
});

onBeforeUnmount(clearTimers);
</script>

<template>
  <div class="size-full flex items-center justify-center">
    <Transition name="zoom">
      <div
        v-if="display"
        class="relative w-[58rem] h-[26rem] flex flex-col overflow-hidden rounded-lg shadow-md bg-default"
        :class="{
          'crack-panel--failed': status === 'failed',
          'crack-panel--mistake': mistake,
        }"
      >
        <div
          class="absolute z-0 top-0 left-0 size-full bg-default pointer-events-none"
        >
          <div class="opacity-50">
            <div
              :class="[
                'absolute -top-[28rem] -left-[24rem] w-[48rem] h-[48rem] opacity-40',
                theme.grayscale
                  ? 'bg-shadow-circle-grayscale'
                  : 'bg-shadow-circle',
              ]"
            ></div>
            <div
              :class="[
                'absolute -top-[14rem] -left-[12rem] w-[48rem] h-[48rem] opacity-20',
                theme.grayscale
                  ? 'bg-shadow-circle-grayscale'
                  : 'bg-shadow-circle',
              ]"
            ></div>
            <div
              :class="[
                'absolute -bottom-[12rem] -right-[7rem] w-[37rem] h-[36rem] opacity-40',
                theme.grayscale
                  ? 'bg-shadow-circle-grayscale'
                  : 'bg-shadow-circle',
              ]"
            ></div>
            <div
              :class="[
                'absolute -bottom-[16rem] -right-[20rem] w-[48rem] h-[48rem] opacity-20',
                theme.grayscale
                  ? 'bg-shadow-circle-grayscale'
                  : 'bg-shadow-circle',
              ]"
            ></div>
          </div>
        </div>

        <div
          class="absolute z-20 inset-0 rounded-lg border pointer-events-none transition-colors"
          :class="
            mistake
              ? 'border-red-500 bg-red-500/15'
              : 'border-transparent bg-transparent'
          "
        ></div>

        <Transition name="fade">
          <div
            v-if="status !== 'playing'"
            class="absolute z-50 inset-0 flex items-center justify-center overflow-hidden bg-default"
          >
            <div
              class="absolute inset-0 border rounded-lg"
              :class="
                status === 'success'
                  ? 'border-green-500 bg-green-500/15'
                  : 'border-red-500 bg-red-500/15'
              "
            ></div>

            <div class="relative z-10 flex flex-col items-center text-center">
              <div
                class="size-16 rounded-full flex items-center justify-center border"
                :class="
                  status === 'success'
                    ? 'text-green-400 bg-green-500/20 border-green-500/50'
                    : 'text-red-400 bg-red-500/20 border-red-500/50'
                "
              >
                <svg
                  v-if="status === 'success'"
                  class="size-8"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.25"
                >
                  <path d="m5 12 4 4L19 6" />
                </svg>
                <svg
                  v-else
                  class="size-8"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.25"
                >
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </div>

              <h2 class="mt-5 text-2xl font-semibold">
                {{
                  status === "success"
                    ? mode === "code"
                      ? "Código quebrado"
                      : "Palavra descoberta"
                    : "Não foi dessa vez"
                }}
              </h2>

              <p class="mt-2 text-sm text-white/60">
                {{
                  status === "success"
                    ? `Concluído em ${attempts} tentativa${attempts === 1 ? "" : "s"}`
                    : "O resultado esperado era"
                }}
              </p>

              <div
                v-if="status === 'failed'"
                class="flex justify-center gap-2 mt-5"
              >
                <div
                  v-for="(character, index) in answer"
                  :key="index"
                  class="size-11 rounded-md flex items-center justify-center text-lg font-semibold text-red-300 bg-red-500/20 border border-red-500/40"
                >
                  {{ character }}
                </div>
              </div>
            </div>
          </div>
        </Transition>

        <section
          class="relative z-10 w-full px-8 pt-7 pb-6 border-b border-white/10"
        >
          <header class="flex items-start justify-between">
            <div>
              <h1 class="text-2xl font-semibold">{{ title }}</h1>
              <p class="mt-1.5 text-sm text-white/60">{{ description }}</p>
            </div>

            <div class="flex items-center gap-2">
              <div
                class="h-12 min-w-24 px-4 rounded-lg flex flex-col items-center justify-center bg-white/[0.07]"
              >
                <span
                  class="text-[0.55rem] font-medium tracking-widest text-white/40"
                >
                  TENTATIVAS
                </span>
                <span class="mt-0.5 text-sm font-semibold">
                  {{ attempts }} / {{ maxAttempts }}
                </span>
              </div>

              <TimerBadge :seconds="timeLeft" :status="status" />
            </div>
          </header>

          <div class="mt-6 flex items-end justify-between">
            <div>
              <p
                class="mb-2 text-[0.6rem] font-medium tracking-[0.16em] text-white/35"
              >
                SEQUÊNCIA ATUAL
              </p>
              <div class="flex gap-2">
                <div
                  v-for="index in length"
                  :key="index"
                  class="size-12 rounded-md flex items-center justify-center bg-white/10 text-xl font-semibold border border-transparent"
                  :class="{
                    'bg-white/20 border-white/10':
                      index === current.length + 1,
                    '!bg-reject-background text-reject-letter':
                      status === 'failed' || mistake,
                  }"
                >
                  {{
                    status === "failed"
                      ? answer[index - 1]
                      : mistake
                        ? wrongGuess[index - 1]
                        : current[index - 1] || ""
                  }}
                </div>
              </div>
            </div>

            <div class="flex items-center gap-3">
              <div
                class="h-10 px-4 rounded-md flex items-center text-xs font-medium text-white/60 bg-white/[0.07]"
              >
                <span class="mr-2 text-white/30">APAGAR</span>
                BACKSPACE
              </div>
              <div
                class="h-10 px-4 rounded-md flex items-center text-xs font-medium text-mainText bg-main"
              >
                <span class="mr-2 opacity-60">CONFIRMAR</span>
                ENTER
              </div>
            </div>
          </div>

          <p
            class="absolute right-8 bottom-1 h-5 text-xs text-reject-letter"
            :class="{ invisible: !feedback || status !== 'playing' }"
          >
            {{ feedback || "Status" }}
          </p>
        </section>

        <aside class="relative z-10 w-full flex-1 px-8 py-5">
          <div class="relative h-full flex flex-col">
            <div class="flex items-center gap-3">
              <p
                class="text-[0.65rem] font-medium tracking-[0.18em] text-white/40"
              >
                HISTÓRICO
              </p>
              <div class="h-px flex-1 bg-white/10"></div>
            </div>

            <div
              class="grid content-center gap-2 flex-1"
              :class="maxAttempts > 6 ? 'grid-cols-5' : 'grid-cols-3'"
            >
              <div
                v-for="attemptIndex in maxAttempts"
                :key="attemptIndex"
                class="min-w-0 h-14 px-3 rounded-lg flex items-center gap-2 bg-white/[0.035] border border-white/5"
                :class="
                  visibleHistory[attemptIndex - 1]
                    ? 'bg-white/[0.07] border-white/10'
                    : ''
                "
              >
                <div
                  class="size-6 shrink-0 rounded flex items-center justify-center text-[0.65rem] font-semibold"
                  :class="
                    visibleHistory[attemptIndex - 1]
                      ? 'text-white/70 bg-white/10'
                      : 'text-white/20 bg-white/5'
                  "
                >
                  {{ String(attemptIndex).padStart(2, "0") }}
                </div>

                <div
                  class="grid gap-1 flex-1"
                  :style="{
                    gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))`,
                  }"
                >
                  <div
                    v-for="cellIndex in length"
                    :key="cellIndex"
                    class="h-6 min-w-0 rounded flex items-center justify-center text-[0.7rem] font-semibold bg-white/5"
                    :class="{
                      'text-accept-letter !bg-accept-background':
                        visibleHistory[attemptIndex - 1]?.cells[cellIndex - 1]
                          ?.state === 'correct',
                      'text-yellow-100 !bg-yellow-600':
                        visibleHistory[attemptIndex - 1]?.cells[cellIndex - 1]
                          ?.state === 'present',
                      'text-reject-letter !bg-reject-background':
                        visibleHistory[attemptIndex - 1]?.cells[cellIndex - 1]
                          ?.state === 'absent',
                    }"
                  >
                    {{
                      visibleHistory[attemptIndex - 1]?.cells[cellIndex - 1]
                        ?.character || ""
                    }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.crack-panel--failed,
.crack-panel--mistake {
  animation: crack-shake 250ms ease-in-out;
}
@keyframes crack-shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-0.5rem);
  }
  75% {
    transform: translateX(0.5rem);
  }
}
</style>
