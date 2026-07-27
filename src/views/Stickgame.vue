<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import fetchNui from "@utils/fetchNui";
import { theme } from "@stores/theme";
import { useNuiEvent } from "@composables/useNuiEvent";
import { useKeyboard } from "@composables/useKeyboard";
import Trophy from "@icons/Trophy.vue";
import Close from "@icons/Close.vue";
import PanelBackground from "@components/PanelBackground.vue";
import ResultOverlay from "@components/ResultOverlay.vue";
import TimerBadge from "@components/TimerBadge.vue";

const audioCache = {};
const resultPayload = { Game: "StickGame" };

const show = ref(false);
const hitAngles = ref([]);
const rotation = ref(-90);
const direction = ref(1);
const duration = ref(60000);
const frozenTime = ref(null);
const points = ref(0);
const spinning = ref(true);
const speed = ref(1.5);
const playable = ref(true);
const timerInterval = ref(null);
const resultTimeout = ref(null);
const rafId = ref(null);
const lines = ref([]);
const dots = ref([]);
const status = ref("default");
const totalPoints = ref(points.value);
const title = ref("Jogo das Hastes");
const resultMessage = ref("");
const description = ref("Conclua o jogo e venÃ§a a missÃ£o");

const playSound = (name) => {
  let audio = audioCache[name];
  if (!audio) {
    audio = new Audio();
    audio.src = `./sounds/${name}`;
    audio.load();
    audioCache[name] = audio;
  }
  audio.volume = 0.2;
  audio.currentTime = 0;
  audio.play();
};

const counterTail = computed(() => {
  const arr = [];
  if (totalPoints.value > 0) arr.push(totalPoints.value);
  if (totalPoints.value - 1 > 0) arr.push(totalPoints.value - 1);
  return arr;
});

const timeLeft = computed(() => {
  const ms = frozenTime.value !== null ? frozenTime.value : duration.value;
  return ms / 1000;
});

const circleClass = computed(() =>
  status.value === "error"
    ? "bg-reject-background shadow-reject-background"
    : status.value === "success"
      ? "bg-accept-background shadow-accept-background"
      : theme.value.grayscale
        ? "bg-white shadow-white"
        : "bg-main shadow-main",
);

const counterClass = computed(() =>
  status.value === "error"
    ? "bg-reject-background text-reject-letter"
    : status.value === "success"
      ? "bg-accept-background text-accept-letter"
      : theme.value.grayscale
        ? "bg-white text-from"
        : "bg-main text-mainText",
);

const ringInner = computed(() =>
  status.value === "error"
    ? "ring-reject-background"
    : status.value === "success"
      ? "ring-accept-background"
      : theme.value.grayscale
        ? "ring-white"
        : "ring-main",
);

function start(payload = {}) {
  title.value = payload.Title || "Jogo das Hastes";
  description.value =
    payload.Description || "Conclua o jogo antes que o tempo acabe";
  points.value = Math.min(20, Math.max(2, Number(payload.Points) || 6));
  totalPoints.value = points.value;
  duration.value = Math.min(
    300000,
    Math.max(5000, Number(payload.Duration) || 60000),
  );
  speed.value = Math.min(5, Math.max(0.2, Number(payload.Speed) || 1.5));
  resultMessage.value = "";
  reset();
  if (timerInterval.value) clearInterval(timerInterval.value);
  timerInterval.value = setInterval(() => {
    if (duration.value > 0) {
      duration.value -= 10;
    } else {
      frozenTime.value = 0;
      endGame(false, "O tempo acabou");
    }
  }, 10);
}

function endGame(success, message) {
  if (!show.value || !playable.value) return;
  spinning.value = false;
  playable.value = false;
  status.value = success ? "success" : "error";
  resultMessage.value = message;
  frozenTime.value = Math.max(0, duration.value);
  if (timerInterval.value) clearInterval(timerInterval.value);
  timerInterval.value = null;
  lines.value.forEach((line) => {
    line.class = success
      ? "!bg-accept-background"
      : "!bg-reject-background";
  });
  dots.value.forEach((dot) => {
    dot.class = success
      ? "!bg-accept-background"
      : "!bg-reject-background";
  });
  playSound(success ? "win.mp3" : "lose.mp3");
  resultTimeout.value = setTimeout(() => {
    fetchNui(success ? "Success" : "Failure", {
      ...resultPayload,
      Payload: {
        Hits: hitAngles.value.length,
        TimeLeft: Math.max(0, Math.ceil(duration.value / 1000)),
      },
    });
    show.value = false;
    reset();
  }, success ? 1500 : 2500);
}

function animate() {
  if (spinning.value) {
    rotation.value += direction.value * speed.value;
    rafId.value = requestAnimationFrame(animate);
  }
}

function stop() {
  if (timerInterval.value) clearInterval(timerInterval.value);
  if (resultTimeout.value) clearTimeout(resultTimeout.value);
  if (rafId.value) cancelAnimationFrame(rafId.value);
  timerInterval.value = null;
  resultTimeout.value = null;
  rafId.value = null;
  spinning.value = false;
  playable.value = false;
}

function reset() {
  lines.value = [];
  dots.value = [];
  hitAngles.value = [];
  status.value = "default";
  spinning.value = true;
  playable.value = true;
  frozenTime.value = null;
  if (resultTimeout.value) {
    clearTimeout(resultTimeout.value);
    resultTimeout.value = null;
  }
  if (rafId.value) cancelAnimationFrame(rafId.value);
  if (show.value) animate();
}

function handleClick() {
  if (!show.value || !playable.value || totalPoints.value === 0) return;

  const angle = rotation.value % 360;
  const slot = Math.round(angle / 10) % 36;

  if (hitAngles.value.includes(slot)) {
    endGame(false, "Uma haste atingiu outra");
    return;
  }

  if (totalPoints.value - 1 >= 0) totalPoints.value--;
  hitAngles.value.push(slot);

  const deg = 10 * slot;
  const lineRot = deg < 0 ? `${Math.abs(deg)}deg` : `-${deg}deg`;
  lines.value.push({
    class: "",
    style: { width: "11.25rem", transform: `rotate(${lineRot})` },
  });

  const dx = 180 * Math.cos((deg * Math.PI) / 180);
  const dy = 180 * Math.sin((deg * Math.PI) / 180);
  dots.value.push({
    class: "absolute",
    style: {
      left: `calc(50% + ${dx / 16}rem)`,
      top: `calc(50% - ${dy / 16}rem)`,
    },
  });

  direction.value = -direction.value;
  points.value--;

  if (points.value === 0) {
    endGame(true, "Todas as hastes foram posicionadas");
  } else {
    playSound("success.mp3");
  }
}

function open(payload) {
  show.value = true;
  start(payload);
}

useNuiEvent("Stickgame", open);
useNuiEvent("StickGame", open);

useKeyboard("Escape", () => {
  if (show.value) endGame(false, "Desafio cancelado");
});

useNuiEvent("Close", () => {
  if (!show.value) return;
  stop();
  show.value = false;
  reset();
});

onMounted(() => {
  document.addEventListener("click", handleClick);
});

onUnmounted(() => {
  document.removeEventListener("click", handleClick);
  stop();
});
</script>

<template>
  <div class="size-full flex items-center justify-center">
    <Transition name="zoom">
      <div
        v-if="show"
        :class="[
          'relative w-[36rem] h-[40rem] bg-default border rounded-xl overflow-hidden shadow-md flex justify-center items-center',
          status === 'error'
            ? 'border-reject-background'
            : status === 'success'
              ? 'border-accept-background'
              : 'border-white/10',
        ]"
      >
        <PanelBackground />
        <ResultOverlay
          :status="
            status === 'error'
              ? 'failed'
              : status === 'default'
                ? 'playing'
                : status
          "
          success-title="Hastes posicionadas"
          :description="resultMessage"
        />

        <div
          :class="[
            'absolute top-1/2 left-1/2 -translate-y-1/2 -translate-x-1/2 size-40 rounded-full flex justify-center items-center text-center z-20 transition-all duration-300 overflow-hidden shadow-circle',
            circleClass,
          ]"
        >
          <div
            class="absolute top-1/2 left-1/2 -translate-y-1/2 -translate-x-1/2 size-full rounded-full bg-gradient-radial from-black/50"
          ></div>
          <div class="relative z-10 text-5xl font-bold">
            <Trophy
              v-if="status === 'success'"
              class="size-12 text-accept-letter"
            />
            <Close
              v-else-if="status === 'error'"
              class="size-12 text-reject-letter"
            />
            <p v-else :class="theme.grayscale ? 'text-from' : 'text-mainText'">
              {{ hitAngles.length }}
            </p>
          </div>
        </div>

        <div
          class="absolute z-10 w-full top-0 left-0 flex items-start justify-between px-8 pt-7"
        >
          <div>
            <h1 class="text-2xl font-semibold">{{ title }}</h1>
            <p class="mt-1.5 text-sm text-white/55">{{ description }}</p>
          </div>
          <TimerBadge :seconds="timeLeft" :status="status" />
        </div>

        <div class="relative rotate-90">
          <div
            class="relative rounded-full flex justify-center items-center z-10"
            :style="{ transform: `rotate(${rotation}deg)` }"
          >
            <div
              class="absolute w-full h-full flex items-center justify-center z-10"
              ref="circleLinksRef"
            >
              <div
                v-for="(line, i) in lines"
                :key="`line-${i}`"
                :class="[
                  'absolute h-2 origin-left left-1/2 -translate-x-1/2 z-[1] transition-all',
                  [theme.grayscale ? 'bg-white' : 'bg-main', line.class],
                ]"
                :style="line.style"
              ></div>
              <div
                v-for="(dot, i) in dots"
                :key="`dot-${i}`"
                :class="[
                  'size-5 rounded-full absolute z-50 -translate-x-1/2 -translate-y-1/2 transition-all',
                  [theme.grayscale ? 'bg-white' : 'bg-main', dot.class],
                ]"
                :style="dot.style"
              >
                <div
                  :class="[
                    'absolute top-0 left-0 size-full bg-black/30 rounded-full ring-2 transition-all',
                    ringInner,
                  ]"
                ></div>
              </div>
            </div>
          </div>
        </div>

        <div
          class="flex flex-col gap-2 absolute bottom-4 left-1/2 -translate-x-1/2 h-[3.625rem]"
        >
          <TransitionGroup name="fade">
            <div
              v-for="point in counterTail"
              :key="point"
              :class="[
                'relative overflow-hidden size-6 min-w-6 min-h-6 rounded-full font-bold flex items-center justify-center transition-all',
                counterClass,
              ]"
            >
              <div
                :class="[
                  'absolute top-0 left-0 size-full bg-black/30 rounded-full ring-2 transition-all',
                  ringInner,
                ]"
              ></div>
              <p class="relative z-10">{{ point }}</p>
            </div>
          </TransitionGroup>
        </div>
      </div>
    </Transition>
  </div>
</template>
