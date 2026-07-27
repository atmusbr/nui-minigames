<script setup>
import { computed, onBeforeUnmount, ref } from "vue";
import { useNuiEvent } from "@composables/useNuiEvent";
import { useKeyboard } from "@composables/useKeyboard";
import fetchNui from "@utils/fetchNui";
import { theme } from "@stores/theme";
import TimerBadge from "@components/TimerBadge.vue";

const DIRECTIONS = ["ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"];
const ROTATION = { ArrowUp: 0, ArrowRight: 90, ArrowDown: 180, ArrowLeft: -90 };
const display = ref(false);
const sequence = ref([]);
const entered = ref(0);
const level = ref(10);
const round = ref(1);
const rounds = ref(3);
const roundDuration = ref(8000);
const progress = ref(0);
const status = ref("playing");
const feedback = ref("");
const title = ref("Arrombamento de Fechadura");
const description = ref(
  "Pressione as setas na ordem exibida antes que o tempo acabe",
);
let animationFrame = null;
let resultTimeout = null;
let nextRoundTimeout = null;
let startedAt = 0;

const sequenceComplete = computed(
  () => entered.value === sequence.value.length,
);
const timeLeft = computed(() => {
  const remaining = roundDuration.value * (1 - progress.value / 100);
  return remaining / 1000;
});
const panelClass = computed(() => ({
  "audition-success": status.value === "success" || status.value === "round-success",
  "audition-failed": status.value === "failed",
}));

function clamp(value, minimum, maximum, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(maximum, Math.max(minimum, number)) : fallback;
}

function playSound(file) {
  const audio = new Audio(`./sounds/${file}`);
  audio.volume = 0.2;
  audio.play().catch(() => {});
}

function clearTimers() {
  if (animationFrame) cancelAnimationFrame(animationFrame);
  if (resultTimeout) clearTimeout(resultTimeout);
  if (nextRoundTimeout) clearTimeout(nextRoundTimeout);
  animationFrame = null;
  resultTimeout = null;
  nextRoundTimeout = null;
}

function generateSequence(length) {
  sequence.value = Array.from(
    { length },
    () => DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)],
  );
}

function animate(now) {
  progress.value = Math.min(100, ((now - startedAt) / roundDuration.value) * 100);
  if (progress.value >= 100) return fail("Tempo esgotado");
  animationFrame = requestAnimationFrame(animate);
}

function beginRound() {
  status.value = "playing";
  feedback.value = "";
  entered.value = 0;
  progress.value = 0;
  generateSequence(level.value);
  startedAt = performance.now();
  animationFrame = requestAnimationFrame(animate);
}

function finish(success, message) {
  if (!display.value || status.value !== "playing") return;
  if (animationFrame) cancelAnimationFrame(animationFrame);
  animationFrame = null;
  status.value = success ? "success" : "failed";
  feedback.value = message;
  playSound(success ? "win.mp3" : "lose.mp3");
  resultTimeout = setTimeout(() => {
    fetchNui(success ? "Success" : "Failure", {
      Game: "Audition",
      Payload: { Level: level.value, Round: round.value, Rounds: rounds.value },
    });
    display.value = false;
  }, success ? 1500 : 2500);
}

function fail(message) {
  finish(false, message);
}

function completeRound() {
  if (round.value >= rounds.value) return finish(true, "Sequência concluída!");
  if (animationFrame) cancelAnimationFrame(animationFrame);
  animationFrame = null;
  status.value = "round-success";
  feedback.value = "PERFECT!";
  playSound("success.mp3");
  nextRoundTimeout = setTimeout(() => {
    round.value++;
    level.value = Math.min(12, level.value + 1);
    beginRound();
  }, 650);
}

function handleDirection(key, event) {
  if (!display.value || status.value !== "playing" || event.repeat) return;
  event.preventDefault();
  if (sequenceComplete.value) return;
  if (sequence.value[entered.value] !== key) return fail("Direção incorreta");
  entered.value++;
  playSound("success.mp3");
  if (sequenceComplete.value) completeRound();
}

for (const direction of DIRECTIONS) {
  useKeyboard(direction, (event) => handleDirection(direction, event));
}

useNuiEvent("Audition", (payload = {}) => {
  clearTimers();
  level.value = clamp(payload.Level, 1, 12, 10);
  rounds.value = clamp(payload.Rounds, 1, 10, 3);
  roundDuration.value = clamp(payload.Duration, 1500, 15000, 8000);
  title.value = payload.Title || "Arrombamento de Fechadura";
  description.value =
    payload.Description ||
    "Pressione as setas na ordem exibida antes que o tempo acabe";
  round.value = 1;
  display.value = true;
  beginRound();
});

useNuiEvent("Close", () => {
  if (!display.value) return;
  clearTimers();
  display.value = false;
});
useKeyboard("Escape", () => display.value && fail("Jogo cancelado"));
onBeforeUnmount(clearTimers);
</script>

<template>
  <div class="size-full">
    <Transition name="fade-down">
      <div
        v-if="display"
        class="absolute bottom-12 left-1/2 -translate-x-1/2"
      >
        <section
          class="audition-panel relative w-[58rem] px-8 pt-7 pb-6 rounded-lg bg-default overflow-hidden border border-transparent shadow-md"
          :class="panelClass"
        >
          <div
            class="absolute top-0 left-0 size-full z-0 pointer-events-none opacity-50"
          >
            <div
              class="absolute -top-28 -left-24 w-48 h-48 opacity-40"
              :class="
                theme.grayscale
                  ? 'bg-shadow-circle-grayscale'
                  : 'bg-shadow-circle'
              "
            ></div>
            <div
              class="absolute -top-14 -left-12 w-48 h-48 opacity-20"
              :class="
                theme.grayscale
                  ? 'bg-shadow-circle-grayscale'
                  : 'bg-shadow-circle'
              "
            ></div>
            <div
              class="absolute -bottom-12 -right-7 w-44 h-44 opacity-25"
              :class="
                theme.grayscale
                  ? 'bg-shadow-circle-grayscale'
                  : 'bg-shadow-circle'
              "
            ></div>
            <div
              class="absolute -bottom-16 -right-14 w-48 h-48 opacity-15"
              :class="
                theme.grayscale
                  ? 'bg-shadow-circle-grayscale'
                  : 'bg-shadow-circle'
              "
            ></div>
          </div>

          <Transition name="fade">
            <div
              v-if="status === 'success' || status === 'failed'"
              class="absolute z-50 inset-0 flex items-center justify-center overflow-hidden bg-default"
            >
              <div
                class="absolute inset-0"
                :class="
                  status === 'success'
                    ? 'bg-green-500/15'
                    : 'bg-red-500/15'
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
                      ? "Sequência concluída"
                      : "Não foi dessa vez"
                  }}
                </h2>
                <p class="mt-2 text-sm text-white/60">
                  {{
                    status === "success"
                      ? `Todas as ${rounds} rodadas foram concluídas`
                      : feedback
                  }}
                </p>
              </div>
            </div>
          </Transition>

          <header class="relative z-10 flex items-start justify-between">
            <div>
              <h1 class="text-2xl font-semibold">{{ title }}</h1>
              <p class="mt-1.5 text-sm text-white/60">
                {{ description }}
              </p>
            </div>

            <div class="flex items-center gap-2">
              <div
                class="h-12 min-w-20 px-3 rounded-lg flex flex-col items-center justify-center bg-white/[0.07]"
              >
                <span
                  class="text-[0.55rem] font-medium tracking-widest text-white/40"
                >
                  NÍVEL
                </span>
                <span class="mt-0.5 text-sm font-semibold">{{ level }}</span>
              </div>
              <div
                class="h-12 min-w-20 px-3 rounded-lg flex flex-col items-center justify-center bg-white/[0.07]"
              >
                <span
                  class="text-[0.55rem] font-medium tracking-widest text-white/40"
                >
                  RODADA
                </span>
                <span class="mt-0.5 text-sm font-semibold">
                  {{ round }} / {{ rounds }}
                </span>
              </div>
              <TimerBadge :seconds="timeLeft" :status="status" />
            </div>
          </header>

          <div
            class="relative z-10 h-1 mt-5 rounded-full overflow-hidden bg-white/10"
          >
            <div
              class="audition-progress h-full rounded-full bg-main"
              :style="{ width: `${Math.max(0, 100 - progress)}%` }"
            ></div>
          </div>

          <div
            class="relative z-10 mt-5 px-5 pt-4 pb-5 rounded-lg bg-black/10 border border-white/5"
          >
            <div class="flex items-center justify-between">
              <p
                class="text-[0.6rem] font-medium tracking-[0.16em] text-white/40"
              >
                SEQUÊNCIA
              </p>
              <p class="text-xs font-medium text-white/40">
                {{ entered }} / {{ sequence.length }}
              </p>
            </div>

            <div class="flex items-center justify-center gap-2 mt-3">
              <div
                v-for="(direction, index) in sequence"
                :key="`${round}-${index}`"
                class="audition-arrow size-14 rounded-md flex items-center justify-center transition-all"
                :data-direction="direction"
                :class="{
                  'audition-arrow--done': index < entered,
                  'audition-arrow--current': index === entered,
                  'audition-arrow--error':
                    status === 'failed' && index === entered,
                }"
              >
                <svg
                  class="size-6"
                  viewBox="0 0 48 48"
                  aria-hidden="true"
                  :style="{
                    transform: `rotate(${ROTATION[direction]}deg)`,
                  }"
                >
                  <path
                    d="M24 39V9M12 21 24 9l12 12"
                    fill="none"
                    stroke="currentColor"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="3.5"
                  />
                </svg>
              </div>
            </div>
          </div>

        </section>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.audition-progress {
  transition: width 50ms linear;
}
.audition-arrow {
  color: rgb(255 255 255 / 0.35);
  background: rgb(255 255 255 / 0.1);
}
.audition-arrow--current {
  color: white;
  background: rgb(255 255 255 / 0.2);
}
.audition-arrow--done {
  color: rgb(var(--accept-letter));
  background: rgb(var(--accept-background));
}
.audition-arrow--error {
  color: rgb(var(--reject-letter));
  background: rgb(var(--reject-background));
}
.audition-panel::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  transition: background-color 150ms ease;
}
.audition-success {
  border-color: rgb(var(--accept-background));
}
.audition-success::after {
  background: rgb(var(--accept-background) / 0.12);
}
.audition-success .audition-progress {
  background: rgb(var(--accept-background));
}
.audition-failed {
  border-color: rgb(var(--reject-background));
  animation: audition-shake 250ms ease-in-out;
}
.audition-failed::after {
  background: rgb(var(--reject-background) / 0.12);
}
.audition-failed .audition-progress {
  background: rgb(var(--reject-background));
}
@keyframes audition-shake {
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
.fade-down-enter-active,
.fade-down-leave-active {
  transition: all 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}
.fade-down-enter-from,
.fade-down-leave-to {
  transform: translate(-50%, 100%);
  opacity: 0;
}
</style>
