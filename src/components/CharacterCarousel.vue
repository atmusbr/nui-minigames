<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from "vue";
import { theme } from "@stores/theme";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const NUMBERS = "0123456789";

const props = defineProps({
  type: { default: "alphanumeric" },
  move: { type: Boolean, default: false },
  speed: { default: 10 },
});
const emit = defineEmits(["success", "failed"]);

const selector = ref(null);
const container = ref(null);
const letters = ref([]);
const targetIndex = ref(0);
const targetLetter = ref("");
const cell1 = ref(null);
const cell2 = ref(null);
const movingRef = ref(null);
const bounds1 = ref({ left: 0, right: 0, center: 0 });
const bounds2 = ref({ left: 0, right: 0, center: 0 });
const selectorBounds = ref({ left: 0, right: 0, center: 0 });
const stopped = ref(false);
const stopOffset = ref(0);
const tracking = ref(false);
let rafId = null;

const cellColor = (i) => {
  if (stopped.value && targetIndex.value === i) {
    return theme.value.grayscale
      ? "text-white font-semibold"
      : "text-accept-background font-semibold";
  }
  if (inZone.value && targetIndex.value === i) return "text-white";
  return "text-white/30";
};

const computeStopOffset = () => {
  const current = (() => {
    if (!movingRef.value) return 0;
    const t = window.getComputedStyle(movingRef.value).transform;
    if (t === "none") return 0;
    const parts = t.split("(")[1].split(")")[0].split(",");
    return parseFloat(parts[4]) || 0;
  })();
  const c1 = bounds1.value.center,
    c2 = bounds2.value.center,
    sel = selectorBounds.value.center;
  let chosen = c1;
  if (Math.abs(c2 - sel) < Math.abs(c1 - sel)) chosen = c2;
  return current + (sel - chosen);
};

const inZone = computed(() => {
  if (!props.move || stopped.value || !tracking.value) return false;
  if (!cell1.value && !cell2.value) return false;
  const sel = selectorBounds.value.center,
    c1 = bounds1.value.center,
    c2 = bounds2.value.center;
  if (sel === 0 || (c1 === 0 && c2 === 0)) return false;
  return Math.abs(c1 - sel) <= 44 || Math.abs(c2 - sel) <= 44;
});

const updateBounds = () => {
  if (props.move && !stopped.value) {
    if (selector.value) {
      const r = selector.value.getBoundingClientRect();
      selectorBounds.value = {
        left: r.left,
        right: r.right,
        center: r.left + r.width / 2,
      };
    }
    if (cell1.value) {
      const r = cell1.value.getBoundingClientRect();
      bounds1.value = {
        left: r.left,
        right: r.right,
        center: r.left + r.width / 2,
      };
    }
    if (cell2.value) {
      const r = cell2.value.getBoundingClientRect();
      bounds2.value = {
        left: r.left,
        right: r.right,
        center: r.left + r.width / 2,
      };
    }
  }
};
const trackLoop = () => {
  props.move &&
    !stopped.value &&
    (updateBounds(),
    props.move && !stopped.value && (rafId = requestAnimationFrame(trackLoop)));
};

let pool = "";
if (props.type === "letters") pool = LETTERS;
else if (props.type === "numbers") pool = NUMBERS;
else if (props.type === "alphanumeric") pool = LETTERS + NUMBERS;
else
  throw new Error("Tipo invÃ¡lido. Use 'letters', 'numbers' ou 'alphanumeric'.");

function generate() {
  const idx = Math.floor(14 * Math.random()),
    letter = pool[Math.floor(Math.random() * pool.length)],
    arr = [];
  while (arr.length < 14) {
    if (arr.length === idx) {
      arr.push(letter);
      continue;
    }
    const r = pool[Math.floor(Math.random() * pool.length)];
    r !== letter && arr.push(r);
  }
  letters.value = arr;
  targetIndex.value = idx;
  targetLetter.value = letter;
}

const waitAndMeasure = async () => {
  selector.value &&
    (await nextTick(),
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    ),
    updateBounds());
};
const start = async () => {
  props.move &&
    ((tracking.value = false),
    generate(),
    (stopped.value = false),
    (stopOffset.value = 0),
    (bounds1.value = { left: 0, right: 0, center: 0 }),
    (bounds2.value = { left: 0, right: 0, center: 0 }),
    (selectorBounds.value = { left: 0, right: 0, center: 0 }),
    await waitAndMeasure(),
    await new Promise((r) => setTimeout(r, 150)),
    updateBounds(),
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    ),
    (tracking.value = true),
    rafId && cancelAnimationFrame(rafId),
    (rafId = requestAnimationFrame(trackLoop)));
};
const stop = () => {
  rafId && (cancelAnimationFrame(rafId), (rafId = null));
  tracking.value = false;
};

const setMovingRef = (el, copy) => {
  if (copy === 1) movingRef.value = el;
};
const setCellRef = (el, copy, i) => {
  if (i === targetIndex.value && (copy === 1 || copy === 2)) {
    if (copy === 1) cell1.value = el;
    else cell2.value = el;
  }
};

const onKeydown = (e) => {
  if (!props.move || stopped.value) return;
  [
    "Shift",
    "Control",
    "Alt",
    "Meta",
    "CapsLock",
    "Tab",
    "Escape",
    "Enter",
    "Backspace",
    "Delete",
    "Insert",
    "Home",
    "End",
    "PageUp",
    "PageDown",
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "F1",
    "F2",
    "F3",
    "F4",
    "F5",
    "F6",
    "F7",
    "F8",
    "F9",
    "F10",
    "F11",
    "F12",
  ].includes(e.key) ||
    (e.key.length === 1 &&
      (pool.includes(e.key.toUpperCase()) || pool.includes(e.key)) &&
      (e.key.toLowerCase() === targetLetter.value.toLowerCase() && inZone.value
        ? ((stopOffset.value = computeStopOffset()),
          (stopped.value = true),
          stop(),
          emit("success", targetLetter.value))
        : inZone.value && emit("failed")));
};

watch(
  () => props.move,
  (v) => {
    v ? start() : stop();
  },
);
onMounted(async () => {
  generate();
  window.addEventListener("keydown", onKeydown);
  bounds1.value = { left: 0, right: 0, center: 0 };
  bounds2.value = { left: 0, right: 0, center: 0 };
  selectorBounds.value = { left: 0, right: 0, center: 0 };
  tracking.value = false;
  await waitAndMeasure();
  props.move && (await new Promise((r) => setTimeout(r, 200)), await start());
});
onUnmounted(() => {
  stop();
  window.removeEventListener("keydown", onKeydown);
});
</script>

<template>
  <div class="relative h-14 w-full">
    <template v-if="move">
      <div
        ref="selector"
        :class="[
          'absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[5.5rem] z-10 rounded border-b pointer-events-none after:absolute after: after:bottom-0 after:left-1/2 after:-translate-x-1/2 after:size-0 after: border-solid after:border-t-0 after:border-x-[0.75rem] after:border-b-[0.375rem] after:border-t-transparent after:border-x-transparent after:transition-colors transition-colors',
          inZone
            ? theme.grayscale
              ? 'bg-white/30 border-white after:border-b-white'
              : 'bg-main/30 border-main after:border-b-main'
            : 'bg-white/10 border-white after:border-b-white',
        ]"
      ></div>
      <div
        class="absolute top-1/2 -left-2 -translate-y-1/2 w-0.5 h-4 bg-white rounded"
      ></div>
      <div
        class="absolute top-1/2 -right-2 -translate-y-1/2 w-0.5 h-4 bg-white rounded"
      ></div>
    </template>
    <div class="relative h-full overflow-hidden" ref="container">
      <div
        v-for="copy in 3"
        :key="copy"
        :class="[
          'absolute top-0 left-0 h-full',
          { 'animate-move': move && !stopped },
        ]"
        :style="{
          animationDuration: `${speed}s`,
          transform: stopped ? `translateX(${stopOffset}px)` : undefined,
        }"
        :ref="(el) => setMovingRef(el, copy)"
      >
        <div
          :class="[
            'h-full flex items-center',
            copy === 2
              ? 'translate-x-full'
              : copy === 3
                ? '-translate-x-full'
                : '',
          ]"
        >
          <div
          v-for="(letter, i) in letters"
          :key="i"
          class="border-x border-white/10 w-[5.5rem] min-w-[5.5rem] h-full flex items-center justify-center text-3xl"
          :ref="(el) => setCellRef(el, copy, i)"
        >
          <span
            class="w-[calc(100%-0.25rem)] h-[calc(100%-0.25rem)] rounded-sm flex items-center justify-center transition-colors"
            :class="cellColor(i)"
          >
            {{ letter }}
          </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.animate-move {
  animation: move 10s linear infinite;
}
@keyframes move {
  0% {
    transform: translateX(0);
  }
  100% {
    transform: translateX(-100%);
  }
}
</style>
