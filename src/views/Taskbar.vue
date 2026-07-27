<script setup>
import { ref, computed, onBeforeUnmount } from "vue";
import { useNuiEvent } from "@composables/useNuiEvent";
import { useKeyboard } from "@composables/useKeyboard";
import fetchNui from "@utils/fetchNui";
import PanelBackground from "@components/PanelBackground.vue";
import ResultOverlay from "@components/ResultOverlay.vue";
import TimerBadge from "@components/TimerBadge.vue";

const resultPayload = { Game: "Taskbar" };

const display = ref(false);
const progress = ref(0);
const direction = ref(1);
const roundElapsed = ref(0);
const speed = ref(0);
const intervalId = ref(null);
const failed = ref(false);
const timeoutId = ref(null);
const key = ref(0);
const targetStart = ref(0);
const markerTransition = ref("none");
const hits = ref(0);
const amount = ref(3);
const roundLocked = ref(false);
const roundTimeout = ref(null);
const title = ref("Precisão");
const description = ref("Pressione o número na área destacada");
const status = ref("playing");
const resultMessage = ref("");

// Largura da zona alvo derivada da duração de cada rodada.
const zone = computed(() => {
  const minSpeed = 2000;
  const maxSpeed = 7500;
  const maxZone = 15;
  const minZone = 7.5;
  if (speed.value < minSpeed) speed.value = minSpeed;
  if (speed.value > maxSpeed) speed.value = maxSpeed;
  return (
    ((speed.value - minSpeed) / (maxSpeed - minSpeed)) * (minZone - maxZone) +
    maxZone
  );
});

const isInTarget = computed(
  () =>
    progress.value > targetStart.value &&
    progress.value < targetStart.value + zone.value,
);
const timeLeft = computed(() => {
  return Math.max(0, speed.value - roundElapsed.value) / 1000;
});

const clearTimers = () => {
  if (intervalId.value) clearInterval(intervalId.value);
  if (timeoutId.value) clearTimeout(timeoutId.value);
  if (roundTimeout.value) clearTimeout(roundTimeout.value);
  intervalId.value = null;
  timeoutId.value = null;
  roundTimeout.value = null;
};

const finish = (success, message) => {
  if (!display.value || status.value !== "playing") return;
  clearTimers();
  failed.value = !success;
  status.value = success ? "success" : "failed";
  resultMessage.value = message;
  timeoutId.value = setTimeout(() => {
    fetchNui(success ? "Success" : "Failure", {
      ...resultPayload,
      Payload: {
        Progress: progress.value,
        Key: key.value,
        Hits: hits.value,
        Amount: amount.value,
      },
    });
    display.value = false;
    timeoutId.value = null;
  }, success ? 1500 : 2500);
};

const beginRound = () => {
  if (!display.value || status.value !== "playing") return;
  if (intervalId.value) clearInterval(intervalId.value);
  intervalId.value = null;
  progress.value = 0;
  direction.value = 1;
  roundElapsed.value = 0;
  failed.value = false;
  roundLocked.value = false;
  markerTransition.value = "none";
  targetStart.value = 12 + Math.random() * (76 - zone.value);
  key.value = Math.floor(4 * Math.random()) + 1;
  requestAnimationFrame(() => {
    markerTransition.value = `left ${speed.value / 200}ms linear`;
  });
  intervalId.value = setInterval(() => {
    const stepDuration = speed.value / 200;
    roundElapsed.value = Math.min(
      speed.value,
      roundElapsed.value + stepDuration,
    );

    if (direction.value === 1) {
      progress.value = Math.min(100, progress.value + 1);
      if (progress.value >= 100) direction.value = -1;
    } else {
      progress.value = Math.max(0, progress.value - 1);
      if (progress.value <= 0) {
        finish(false, "O marcador completou o percurso");
      }
    }
  }, speed.value / 200);
};

useNuiEvent("Taskbar", (payload = {}) => {
  const legacyPayload = typeof payload === "number";
  const config = legacyPayload ? { Duration: payload, Amount: 1 } : payload;
  speed.value = Math.min(
    7500,
    Math.max(2000, Number(config.Duration) || 4000),
  );
  amount.value = Math.floor(
    Math.min(10, Math.max(1, Number(config.Amount) || 3)),
  );
  hits.value = 0;
  title.value = config.Title || "Precisão";
  description.value =
    config.Description || "Pressione o número na área destacada";
  status.value = "playing";
  resultMessage.value = "";
  display.value = true;
  clearTimers();
  beginRound();
});

const registerKey = (k) => {
  useKeyboard(k, () => {
    if (!display.value || status.value !== "playing" || roundLocked.value)
      return;
    if (
      isInTarget.value &&
      parseInt(k) === key.value
    ) {
      roundLocked.value = true;
      if (intervalId.value) clearInterval(intervalId.value);
      intervalId.value = null;
      hits.value++;
      if (hits.value >= amount.value) {
        finish(true, `${hits.value} acertos concluídos`);
      } else {
        roundTimeout.value = setTimeout(() => {
          beginRound();
          roundTimeout.value = null;
        }, 350);
      }
    } else {
      finish(
        false,
        parseInt(k) === key.value
          ? "Fora da área destacada"
          : "Número incorreto",
      );
    }
  });
};

registerKey("1");
registerKey("2");
registerKey("3");
registerKey("4");

useNuiEvent("Close", () => {
  clearTimers();
  display.value = false;
});
useKeyboard("Escape", () => {
  if (display.value) finish(false, "Desafio cancelado");
});
onBeforeUnmount(clearTimers);

</script>

<template>
  <div class="size-full">
    <Transition name="zoom">
      <section
        v-if="display"
        class="absolute bottom-10 left-1/2 -translate-x-1/2 w-[30rem] px-8 py-7 rounded-lg overflow-hidden shadow-md border border-transparent bg-default"
        :class="{
          'border-accept-background': status === 'success',
          'border-reject-background': status === 'failed',
        }"
      >
        <PanelBackground />
        <ResultOverlay
          :status="status"
          success-title="Precisão confirmada"
          :description="resultMessage"
        />

        <header
          class="relative z-10 flex items-start justify-between gap-6 pb-5 border-b border-white/[0.08]"
        >
          <div class="min-w-0 pt-0.5">
            <h1 class="text-2xl font-semibold">{{ title }}</h1>
            <p class="mt-1.5 text-sm leading-snug text-white/55">
              {{ description }}
            </p>
          </div>
          <div class="shrink-0 flex items-center gap-2">
            <div
              class="h-12 min-w-20 px-3 rounded-lg flex flex-col items-center justify-center border border-white/[0.04] bg-white/[0.07]"
            >
              <span
                class="text-[0.55rem] font-medium tracking-widest text-white/40"
              >
                ACERTOS
              </span>
              <span class="mt-0.5 text-sm font-semibold tabular-nums">
                {{ hits }} / {{ amount }}
              </span>
            </div>
            <TimerBadge :seconds="timeLeft" :status="status" />
          </div>
        </header>

        <div class="relative z-10 mt-6 flex justify-center">
          <div
            class="h-14 min-w-20 px-4 rounded-lg flex flex-col items-center justify-center border border-white/[0.08] bg-white/[0.07]"
          >
            <span
              class="text-[0.55rem] font-medium tracking-widest text-white/40"
            >
              TECLA
            </span>
            <span class="mt-0.5 text-2xl font-semibold">{{ key }}</span>
          </div>
        </div>

        <div
          class="relative z-10 mt-6 h-10 rounded-lg border border-white/[0.08] bg-black/20"
        >
          <div
            class="absolute inset-y-0 left-0 rounded-l-lg bg-white/[0.025]"
            :style="{ width: `${progress}%` }"
          ></div>
          <div
            class="absolute inset-y-1 rounded-md transition-colors"
            :class="{
              'bg-main/80 shadow-[0_0_18px_rgba(139,61,255,0.35)]':
                !isInTarget && !failed,
              'bg-accept-background shadow-[0_0_18px_rgba(48,190,112,0.4)]':
                isInTarget && !failed,
              'bg-reject-background': failed,
            }"
            :style="{
              left: `${targetStart}%`,
              width: `${zone}%`,
            }"
          ></div>
          <div
            class="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_10px_rgba(255,255,255,0.8)]"
            :style="{
              left: `${progress}%`,
              transition: markerTransition,
            }"
          >
            <div
              class="absolute -top-1 left-1/2 size-2 -translate-x-1/2 rotate-45 bg-white"
            ></div>
          </div>
        </div>

        <div class="relative z-10 mt-5 flex items-center justify-center gap-2">
          <div
            v-for="index in amount"
            :key="index"
            class="size-2 rounded-full transition-colors"
            :class="index <= hits ? 'bg-accept-background' : 'bg-white/15'"
          ></div>
        </div>
      </section>
    </Transition>
  </div>
</template>
