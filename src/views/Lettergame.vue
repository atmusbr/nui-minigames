<script setup>
import { ref, computed } from "vue";
import { useNuiEvent } from "@composables/useNuiEvent";
import { useKeyboard } from "@composables/useKeyboard";
import fetchNui from "@utils/fetchNui";
import { theme } from "@stores/theme";
import CharacterCarousel from "@components/CharacterCarousel.vue";
import Game from "@icons/Game.vue";
import Key from "@icons/Key.vue";
import Lock from "@icons/Lock.vue";

const audioCache = {};
const resultPayload = { Game: "Lettergame" };
const state = ref("idle");
let interval = null;
const types = [
  "letters",
  "numbers",
  "alphanumeric",
  "alphanumeric",
  "numbers",
  "letters",
];
const display = ref(false);
const title = ref("");
const description = ref("");
const speed = ref(0);
const time = ref(0);
const totalTime = ref(0);
const progress = computed(() =>
  totalTime.value === 0 ? 0 : Math.round((time.value / totalTime.value) * 100),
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
};
const handleFailure = (delay) => {
  playAudio("lose.mp3");
  activeRow.value = -1;
  state.value = "failed";
  clearTimer();
  delay
    ? setTimeout(() => {
      fetchNui("Failure", resultPayload);
        display.value = false;
      }, delay)
    : (fetchNui("Failure", resultPayload), (display.value = false));
};

const circumference = 2 * Math.PI * 38;
const results = ref([]);
const pressed = ref([]);
const activeRow = ref(1);

const handleSuccess = (letter) => {
  playAudio("success.mp3");
  activeRow.value++;
  results.value.push("success");
  pressed.value.push(letter);
  if (results.value.filter((e) => e === "success").length >= 5) {
    clearTimer();
    playAudio("win.mp3");
    activeRow.value = -1;
    state.value = "success";
    clearTimer();
    setTimeout(() => {
      fetchNui("Success", resultPayload);
      display.value = false;
    }, 1500);
  }
};
const handleFailed = () => {
  playAudio("failed.mp3");
  results.value.push("failed");
  if (results.value.filter((e) => e === "failed").length >= 2)
    handleFailure(1500);
};
const formatTime = (e) => {
  if (typeof e !== "number" || e < 0) return "00:00";
  const sec = e % 60;
  return `${Math.floor(e / 60)
    .toString()
    .padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
};

useNuiEvent("Lettergame", (payload) => {
  title.value = payload.Title;
  description.value = payload.Description;
  speed.value = payload.Speed;
  totalTime.value = payload.Duration;
  time.value = payload.Duration;
  activeRow.value = 1;
  state.value = "idle";
  results.value = [];
  pressed.value = [];
  clearTimer();
  interval = setInterval(() => {
    time.value > 0 ? time.value-- : (clearTimer(), handleFailure(1500));
  }, 1000);
  display.value = true;
});
useNuiEvent("Close", () => {
  clearTimer();
  display.value = false;
});
useKeyboard("Escape", () => {
  display.value && handleFailure();
});

</script>

<template>
  <div class="size-full flex items-center justify-center">
    <Transition name="fade">
      <div
        v-if="display"
        class="absolute -z-[1] top-0 left-0 size-full bg-default"
      ></div>
    </Transition>
    <Transition name="zoom">
      <div v-if="display" class="w-[55rem] space-y-2">
        <div
          :class="[
            'relative w-full bg-from/90 flex items-center gap-4 p-4 rounded-lg transition-colors border overflow-hidden after:absolute after:top-0 after:left-0 after:size-full after:transition-colors',
            state === 'success'
              ? 'after:bg-green-500/20 border-green-500'
              : state === 'failed'
                ? 'after:bg-red-500/20 border-red-500'
                : 'border-transparent',
          ]"
        >
          <div class="relative z-10 space-y-4 flex-1">
            <div class="flex items-center gap-4 pl-2">
              <Game
                :class="[
                  'size-7 min-w-7',
                  theme.grayscale ? 'text-white/30' : 'text-main',
                ]"
              />
              <div class="">
                <p class="font-bold text-lg">{{ title }}</p>
                <p class="text-sm text-white/50">{{ description }}</p>
              </div>
            </div>
            <div class="grid grid-cols-6 gap-2">
              <div
                v-for="e in 6"
                :key="e"
                :class="[
                  'rounded w-full aspect-square flex items-center justify-center',
                  results[e - 1] === 'success'
                    ? 'bg-green-500/20 text-green-500'
                    : results[e - 1] === 'failed'
                      ? 'bg-red-500/20 text-red-500'
                      : 'bg-white/10',
                ]"
              >
                <Key v-if="results[e - 1]" class="size-10" />
              </div>
            </div>
          </div>
          <div class="relative z-10">
            <svg class="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
              <circle
                class="stroke-white/20"
                :r="38"
                :cx="40"
                :cy="40"
                fill="transparent"
                :stroke-width="4"
              />
              <circle
                :class="[
                  'transition-all',
                  theme.grayscale ? 'stroke-white' : 'stroke-main',
                ]"
                :r="38"
                :cx="40"
                :cy="40"
                fill="transparent"
                :stroke-width="4"
                :stroke-dasharray="`${circumference}px`"
                :stroke-dashoffset="
                  circumference * ((100 - progress) / 100) + 'px'
                "
                :style="{ transition: '150ms' }"
              />
            </svg>
            <span
              class="absolute top-1/2 left-1/2 -translate-y-1/2 -translate-x-1/2 font-bold text-hud-progress-letter"
              >{{ formatTime(time) }}</span
            >
          </div>
          <div class="relative z-10 grid grid-cols-3 gap-2 min-w-max">
            <div
              v-for="e in 6"
              :key="e"
              :class="[
                'w-20 h-14 rounded bg-white/10 flex items-center justify-center border transition-colors',
                pressed[e - 1] ? 'border-white/50' : 'border-transparent',
              ]"
            >
              <p v-if="pressed[e - 1]" class="text-2xl">{{ pressed[e - 1] }}</p>
              <Lock v-else class="size-6 text-white/30" />
            </div>
          </div>
        </div>
        <div
          :class="[
            'relative w-full space-y-2 p-4 rounded-lg bg-from/90 transition-colors border overflow-hidden after:absolute after:top-0 after:left-0 after:size-full after:transition-colors',
            state === 'success'
              ? 'after:bg-green-500/20 border-green-500'
              : state === 'failed'
                ? 'after:bg-red-500/20 border-red-500'
                : 'border-transparent',
          ]"
        >
          <div
            v-for="e in 6"
            :key="e"
            :class="[
              'relative z-10 w-full h-14 rounded transition-colors',
              activeRow === e ? 'bg-white/15' : 'bg-white/5',
            ]"
          >
            <CharacterCarousel
              :type="types[e - 1]"
              :move="activeRow === e"
              :speed="speed"
              @success="handleSuccess"
              @failed="handleFailed"
            />
          </div>
        </div>
        <div class="relative w-full"></div>
      </div>
    </Transition>
  </div>
</template>
