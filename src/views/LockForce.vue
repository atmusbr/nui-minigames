<script setup>
import { computed, onBeforeUnmount, ref } from "vue";
import { useNuiEvent } from "@composables/useNuiEvent";
import { useKeyboard } from "@composables/useKeyboard";
import fetchNui from "@utils/fetchNui";
import { theme } from "@stores/theme";
import TimerBadge from "@components/TimerBadge.vue";

const display = ref(false);
const title = ref("Forçando a Fechadura");
const description = ref(
  "Pressione ESPAÇO mais rápido do que a barra recua.",
);
const duration = ref(10000);
const presses = ref(24);
const decay = ref(7);
const elapsed = ref(0);
const force = ref(0);
const hits = ref(0);
const status = ref("playing");
const pulse = ref(false);
let animationFrame = null;
let resultTimeout = null;
let pulseTimeout = null;
let startedAt = 0;
let previousFrame = 0;

const timeProgress = computed(() =>
  Math.max(0, 100 - (elapsed.value / duration.value) * 100),
);
const timeLeft = computed(() =>
  Math.max(0, (duration.value - elapsed.value) / 1000),
);

function clamp(value, minimum, maximum, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed)
    ? Math.min(maximum, Math.max(minimum, parsed))
    : fallback;
}

function playSound(file) {
  const audio = new Audio(`./sounds/${file}`);
  audio.volume = 0.2;
  audio.play().catch(() => {});
}

function clearTimers() {
  if (animationFrame) cancelAnimationFrame(animationFrame);
  if (resultTimeout) clearTimeout(resultTimeout);
  if (pulseTimeout) clearTimeout(pulseTimeout);
  animationFrame = null;
  resultTimeout = null;
  pulseTimeout = null;
}

function finish(success) {
  if (!display.value || status.value !== "playing") return;
  if (animationFrame) cancelAnimationFrame(animationFrame);
  animationFrame = null;
  status.value = success ? "success" : "failed";
  force.value = success ? 100 : force.value;
  playSound(success ? "win.mp3" : "lose.mp3");
  resultTimeout = setTimeout(() => {
    fetchNui(success ? "Success" : "Failure", {
      Game: "LockForce",
      Payload: {
        Hits: hits.value,
        Presses: presses.value,
      },
    });
    display.value = false;
  }, success ? 1500 : 2500);
}

function animate(now) {
  if (!display.value || status.value !== "playing") return;
  const delta = previousFrame ? now - previousFrame : 0;
  previousFrame = now;
  elapsed.value = now - startedAt;
  force.value = Math.max(0, force.value - (decay.value * delta) / 1000);

  if (elapsed.value >= duration.value) return finish(false);
  animationFrame = requestAnimationFrame(animate);
}

function handleSpace(event) {
  if (!display.value || status.value !== "playing" || event.repeat) return;
  event.preventDefault();
  hits.value++;
  force.value = Math.min(100, force.value + 100 / presses.value);
  pulse.value = false;
  requestAnimationFrame(() => {
    pulse.value = true;
    if (pulseTimeout) clearTimeout(pulseTimeout);
    pulseTimeout = setTimeout(() => {
      pulse.value = false;
      pulseTimeout = null;
    }, 100);
  });
  playSound("success.mp3");
  if (force.value >= 100) finish(true);
}

function start(payload = {}) {
  clearTimers();
  title.value = payload.Title || "Forçando a Fechadura";
  description.value =
    payload.Description ||
    "Pressione ESPAÇO mais rápido do que a barra recua.";
  duration.value = clamp(payload.Duration, 3000, 60000, 10000);
  presses.value = clamp(payload.Presses, 5, 100, 24);
  decay.value = clamp(payload.Decay, 0, 30, 7);
  elapsed.value = 0;
  force.value = 0;
  hits.value = 0;
  status.value = "playing";
  pulse.value = false;
  display.value = true;
  startedAt = performance.now();
  previousFrame = startedAt;
  animationFrame = requestAnimationFrame(animate);
}

useKeyboard(" ", handleSpace);
useKeyboard("Spacebar", handleSpace);
useKeyboard("Escape", () => {
  if (display.value) finish(false);
});
useNuiEvent("LockForce", start);
useNuiEvent("SpamGame", start);
useNuiEvent("Close", () => {
  if (!display.value) return;
  clearTimers();
  display.value = false;
});
onBeforeUnmount(clearTimers);
</script>

<template>
  <div class="size-full">
    <Transition name="fade-down">
      <section
        v-if="display"
        class="lock-force-panel absolute bottom-12 left-1/2 -translate-x-1/2 w-[38rem] px-7 pt-6 pb-5 rounded-lg overflow-hidden bg-default border border-transparent shadow-md"
        :class="{
          'lock-force-panel--success': status === 'success',
          'lock-force-panel--failed': status === 'failed',
        }"
      >
        <div class="absolute inset-0 z-0 pointer-events-none opacity-50">
          <div
            class="absolute -top-28 -left-24 size-48 opacity-40"
            :class="
              theme.grayscale
                ? 'bg-shadow-circle-grayscale'
                : 'bg-shadow-circle'
            "
          ></div>
          <div
            class="absolute -bottom-16 -right-14 size-48 opacity-20"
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
                class="size-14 rounded-full flex items-center justify-center border"
                :class="
                  status === 'success'
                    ? 'text-green-400 bg-green-500/20 border-green-500/50'
                    : 'text-red-400 bg-red-500/20 border-red-500/50'
                "
              >
                <svg
                  v-if="status === 'success'"
                  class="size-7"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.25"
                >
                  <path d="m5 12 4 4L19 6" />
                </svg>
                <svg
                  v-else
                  class="size-7"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.25"
                >
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </div>

              <h2 class="mt-4 text-xl font-semibold">
                {{
                  status === "success"
                    ? "Fechadura forçada"
                    : "Não foi dessa vez"
                }}
              </h2>
              <p class="mt-1.5 text-sm text-white/60">
                {{
                  status === "success"
                    ? `Concluído com ${hits} pressionamentos`
                    : "A barra não foi preenchida a tempo"
                }}
              </p>
            </div>
          </div>
        </Transition>

        <header class="relative z-10 flex items-start justify-between">
          <div>
            <h1 class="text-xl font-semibold">{{ title }}</h1>
            <p class="mt-1 text-sm text-white/55">{{ description }}</p>
          </div>
          <div class="flex items-center gap-2">
            <div
              class="h-12 min-w-20 px-3 rounded-lg flex flex-col items-center justify-center border border-white/[0.04] bg-white/[0.07]"
            >
              <span
                class="text-[0.55rem] font-medium tracking-widest text-white/40"
              >
                ACERTOS
              </span>
              <span class="mt-0.5 text-sm font-semibold tabular-nums">
                {{ hits }}
              </span>
            </div>
            <TimerBadge :seconds="timeLeft" :status="status" />
          </div>
        </header>

        <div
          class="relative z-10 h-1 mt-5 rounded-full overflow-hidden bg-white/10"
        >
          <div
            class="lock-force-time h-full rounded-full bg-main"
            :style="{ width: `${timeProgress}%` }"
          ></div>
        </div>

        <div
          class="relative z-10 h-7 mt-5 rounded-md overflow-hidden bg-white/[0.06] border border-white/10 transition-transform"
          :class="{ 'lock-force-meter--pulse': pulse }"
        >
          <div
            class="lock-force-meter h-full bg-main/80"
            :class="{
              '!bg-accept-background': status === 'success',
              '!bg-reject-background': status === 'failed',
            }"
            :style="{ width: `${force}%` }"
          ></div>
          <div
            class="absolute inset-0 flex items-center justify-center text-xs font-semibold tracking-widest"
          >
            {{ Math.round(force) }}%
          </div>
        </div>

      </section>
    </Transition>
  </div>
</template>

<style scoped>
.lock-force-time,
.lock-force-meter {
  transition: width 50ms linear;
}
.lock-force-meter--pulse {
  transform: scaleY(1.08);
  border-color: rgb(var(--main));
}
.lock-force-panel--success {
  border-color: rgb(var(--accept-background));
}
.lock-force-panel--failed {
  border-color: rgb(var(--reject-background));
  animation: lock-force-shake 250ms ease-in-out;
}
.lock-force-panel--success::after,
.lock-force-panel--failed::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
}
.lock-force-panel--success::after {
  background: rgb(var(--accept-background) / 0.12);
}
.lock-force-panel--failed::after {
  background: rgb(var(--reject-background) / 0.12);
}
@keyframes lock-force-shake {
  0%,
  100% {
    transform: translateX(-50%);
  }
  25% {
    transform: translateX(calc(-50% - 0.5rem));
  }
  75% {
    transform: translateX(calc(-50% + 0.5rem));
  }
}
</style>
