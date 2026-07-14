<script setup>
import { ref, computed } from "vue";
import { useNuiEvent } from "@composables/useNuiEvent";
import { useKeyboard } from "@composables/useKeyboard";
import fetchNui from "@utils/fetchNui";
import { theme } from "@stores/theme";

const resultPayload = { Game: "Taskbar" };

const display = ref(false);
const progress = ref(0);
const speed = ref(0);
const intervalId = ref(null);
const failed = ref(false);
const timeoutId = ref(null);
const key = ref(0);
const targetStart = ref(0);
const needleTransition = ref("none");

const circumference = 2 * Math.PI * 43;

// Largura da zona alvo (em %), derivada da velocidade: rÃ¡pido (2000ms) = 15%,
// lento (7500ms) = 7.5%. MantÃ©m o clamp da velocidade como no original.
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

// Ã‚ngulo da agulha conforme o progresso (0â€“100 â†’ -90Â°â€¦270Â°).
const needle = computed(() => {
  const start = -90;
  const angle = start + (progress.value / 100) * 360;
  return angle < start ? start : angle > 270 ? 270 : angle;
});

const failure = () => {
  if (timeoutId.value) clearTimeout(timeoutId.value);
  timeoutId.value = null;
  fetchNui("Failure", resultPayload);
  timeoutId.value = setTimeout(() => {
    display.value = false;
    if (timeoutId.value) clearTimeout(timeoutId.value);
    timeoutId.value = null;
  }, 500);
};

useNuiEvent("Taskbar", (payload) => {
  progress.value = 0;
  speed.value = payload;
  display.value = true;
  if (intervalId.value) clearInterval(intervalId.value);
  if (timeoutId.value) clearTimeout(timeoutId.value);
  intervalId.value = null;
  failed.value = false;
  timeoutId.value = null;

  needleTransition.value = "none";
  targetStart.value = Math.random() * 180;
  key.value = Math.floor(4 * Math.random()) + 1;
  needleTransition.value = `transform ${speed.value / 100}ms linear`;
  intervalId.value = setInterval(() => {
    if (progress.value > 100) {
      display.value = false;
      failed.value = true;
      failure();
      if (intervalId.value) clearInterval(intervalId.value);
      intervalId.value = null;
      return;
    }
    progress.value++;
  }, speed.value / 100);
});

const registerKey = (k) => {
  useKeyboard(k, () => {
    if (!display.value) return;
    if (intervalId.value) clearInterval(intervalId.value);
    intervalId.value = null;
    if (
      needle.value > targetStart.value &&
      needle.value < targetStart.value + (zone.value / 100) * 360 &&
      parseInt(k) === key.value
    ) {
      failed.value = false;
      fetchNui("Success", resultPayload);
      display.value = false;
    } else {
      failed.value = true;
      failure();
    }
  });
};

registerKey("1");
registerKey("2");
registerKey("3");
registerKey("4");

</script>

<template>
  <div class="size-full flex items-center justify-center">
    <Transition name="fade">
      <div
        v-if="display"
        class="flex items-end justify-center h-full pb-[21rem]"
      >
        <div class="relative">
          <svg
            class="w-24 h-24"
            viewBox="0 0 96 96"
            :style="{ transform: `rotate(${targetStart}deg)` }"
          >
            <circle
              class="stroke-from/35"
              :r="43"
              :cx="48"
              :cy="48"
              fill="none"
              :stroke-width="6.5"
            />
            <circle
              :class="[
                failed
                  ? 'stroke-reject-background'
                  : needle > targetStart &&
                      needle < targetStart + (zone / 100) * 360
                    ? 'stroke-accept-background'
                    : theme.grayscale
                      ? 'stroke-white'
                      : 'stroke-main',
              ]"
              :r="43"
              :cx="48"
              :cy="48"
              fill="none"
              :stroke-width="10"
              :stroke-dasharray="circumference"
              :stroke-dashoffset="circumference * ((100 - zone) / 100)"
            />
          </svg>
          <svg
            class="w-24 h-24 absolute top-0 left-0 overflow-visible drop-shadow-medium"
            viewBox="0 0 96 96"
            :style="{
              transform: `rotate(${needle}deg)`,
              transition: needleTransition,
            }"
          >
            <circle
              class="stroke-white"
              :r="43"
              :cx="48"
              :cy="48"
              fill="none"
              :stroke-width="25"
              :stroke-dasharray="circumference"
              :stroke-dashoffset="0.99 * circumference"
            />
          </svg>
          <p
            class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-semibold drop-shadow-light text-4xl"
          >
            {{ key }}
          </p>
        </div>
      </div>
    </Transition>
  </div>
</template>
