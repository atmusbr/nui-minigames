<script setup>
import { ref, onBeforeUnmount } from "vue";
import { useNuiEvent } from "@composables/useNuiEvent";
import { useKeyboard } from "@composables/useKeyboard";
import fetchNui from "@utils/fetchNui";
import { theme } from "@stores/theme";

const COLS = 10;
const resultPayload = { Game: "Device" };

const isOpen = ref(false);
const isRevealed = ref(false);
const time = ref(0);
const code = ref([]);
const grid = ref([]);
const targets = ref([]);
const selection = ref([]);

let countdownTimer = null;
let scrollTimer = null;
let revealTimer = null;

function genUnique(amount) {
  const set = new Set();
  while (set.size < amount) {
    set.add(Math.floor(Math.random() * 99) + 1);
  }
  return [...set];
}

function clearIntervals() {
  if (countdownTimer !== null) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
  if (scrollTimer !== null) {
    clearInterval(scrollTimer);
    scrollTimer = null;
  }
}

function clearReveal() {
  if (revealTimer !== null) {
    clearTimeout(revealTimer);
    revealTimer = null;
  }
}

function scrollGrid() {
  const rows = grid.value;
  if (rows.length === 0 || rows[0]?.length === 0) return;

  const first = rows[0].shift();
  if (first === undefined) return;

  for (let i = 0; i < rows.length - 1; i++) {
    const moved = rows[i + 1].shift();
    if (moved !== undefined) rows[i].push(moved);
  }
  rows[rows.length - 1].push(first);

  targets.value = targets.value.map((t) =>
    t.col === 0
      ? { row: (t.row - 1 + 9) % 9, col: 9 }
      : { row: t.row, col: (t.col - 1 + COLS) % COLS },
  );
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function formatTime(value) {
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60);
  const whole = Math.floor(value);
  const centis = Math.floor(100 * (value - whole));
  return minutes > 0
    ? `${pad2(minutes)}:${pad2(seconds)}`
    : `${pad2(whole)}:${pad2(centis)}`;
}

function isAt(row, col, useTargets = false) {
  return (useTargets ? targets.value : selection.value).some(
    (p) => p.row === row && p.col === col,
  );
}

function isLeftmost(row, col, useTargets = false) {
  const cols = (useTargets ? targets.value : selection.value)
    .filter((p) => p.row === row)
    .map((p) => p.col);
  return cols.length !== 0 && col === Math.min(...cols);
}

function isRightmost(row, col, useTargets = false) {
  const cols = (useTargets ? targets.value : selection.value)
    .filter((p) => p.row === row)
    .map((p) => p.col);
  return cols.length !== 0 && col === Math.max(...cols);
}

function cellClasses(row, col) {
  const selected = isAt(row, col);
  const onTarget = isAt(row, col, true) && isRevealed.value;
  const leftSel = isLeftmost(row, col);
  const rightSel = isRightmost(row, col);
  const leftTarget = isLeftmost(row, col, true) && isRevealed.value;
  const rightTarget = isRightmost(row, col, true) && isRevealed.value;
  return [
    selected
      ? isRevealed.value
        ? theme.value.grayscale
          ? "text-from/70 font-semibold bg-white/50"
          : "text-white font-semibold bg-main/50"
        : theme.value.grayscale
          ? "text-from/70 font-semibold bg-white"
          : "text-mainText font-semibold bg-main"
      : "text-white/50",
    onTarget
      ? theme.value.grayscale
        ? "!text-from/70 !font-semibold !bg-white"
        : "!text-mainText !font-semibold !bg-main"
      : "",
    leftSel || leftTarget ? "rounded-l-md" : "rounded-none",
    rightSel || rightTarget ? "rounded-r-md" : "rounded-none",
  ];
}

function moveVertical(delta) {
  selection.value = selection.value.map((p) => ({
    row: (p.row + delta + 9) % 9,
    col: p.col,
  }));
}

function finish(action) {
  isOpen.value = false;
  clearReveal();
  fetchNui(action, resultPayload);
}

function reveal(action) {
  clearIntervals();
  clearReveal();
  isRevealed.value = true;
  revealTimer = setTimeout(() => {
    finish(action);
  }, 3000);
}

function fail(immediate = false) {
  clearIntervals();
  if (immediate) {
    isRevealed.value = false;
    return void finish("Failure");
  }
  reveal("Failure");
}

function submit() {
  const correct = selection.value.every((p, i) => {
    const t = targets.value[i];
    return p.row === t.row && p.col === t.col;
  });
  correct ? reveal("Success") : fail();
}

function start(duration) {
  clearIntervals();
  clearReveal();
  isRevealed.value = false;
  time.value = duration;
  code.value = genUnique(4);
  grid.value = Array.from({ length: 9 }, () => genUnique(COLS));
  targets.value = ((rows, seq) => {
    const result = [];
    while (result.length === 0) {
      const row = Math.floor(Math.random() * rows.length);
      const offset = Math.floor(
        Math.random() * (rows[0].length - seq.length + 1),
      );
      for (let i = 0; i < seq.length; i++) {
        rows[row][offset + i] = seq[i];
        result.push({ row, col: offset + i });
      }
    }
    return result;
  })(grid.value, code.value);
  selection.value = (() => {
    const row = Math.floor(4.5);
    const col = Math.floor(5) - 2;
    return Array.from({ length: 4 }, (_, i) => ({ row, col: col + i }));
  })();
  scrollGrid();
  scrollTimer = setInterval(() => {
    scrollGrid();
  }, 2000);
  countdownTimer = setInterval(() => {
    if (time.value <= 0) {
      time.value = 0;
      return void fail();
    }
    time.value = Math.max(0, time.value - 0.06);
  }, 60);
}

function canInteract() {
  return isOpen.value && !isRevealed.value;
}

useNuiEvent("Device", (payload) => {
  isOpen.value = true;
  start(payload);
});

useNuiEvent("Close", () => {
  clearIntervals();
  clearReveal();
  isOpen.value = false;
  isRevealed.value = false;
});

useKeyboard("Escape", () => {
  if (canInteract()) fail(true);
});

useKeyboard("ArrowLeft", () => {
  if (canInteract())
    selection.value = selection.value.map((p) =>
      p.col === 0
        ? { row: (p.row - 1 + 9) % 9, col: 9 }
        : { row: p.row, col: (p.col - 1 + COLS) % COLS },
    );
});

useKeyboard("ArrowRight", () => {
  if (canInteract())
    selection.value = selection.value.map((p) =>
      p.col >= 9
        ? { row: (p.row + 1) % 9, col: 0 }
        : { row: p.row, col: (p.col + 1) % COLS },
    );
});

useKeyboard("ArrowUp", () => {
  canInteract() && moveVertical(-1);
});

useKeyboard("ArrowDown", () => {
  canInteract() && moveVertical(1);
});

useKeyboard("Enter", () => {
  canInteract() && submit();
});

onBeforeUnmount(() => {
  clearIntervals();
  clearReveal();
});
</script>

<template>
  <div class="size-full flex items-center justify-center">
    <Transition name="zoom">
      <div
        v-if="isOpen"
        class="relative w-[33rem] rounded-lg overflow-hidden shadow-md px-8 pb-8 pt-10 flex flex-col bg-default"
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
        <div class="relative space-y-4 flex flex-col items-center">
          <div
            class="text-center flex items-center justify-center gap-5 text-4xl font-semibold"
          >
            <span v-for="(n, i) in code" :key="i">{{ pad2(n) }}</span>
          </div>
          <div
            :class="[
              'mx-auto text-center font-semibold tracking-widest rounded-md py-1 w-20',
              theme.grayscale
                ? 'bg-white text-from/70'
                : 'bg-main text-mainText',
            ]"
          >
            {{ formatTime(time) }}
          </div>
          <div class="w-full text-xl relative">
            <div
              v-for="(row, rIdx) in grid"
              :key="rIdx"
              class="relative grid grid-cols-10 group"
            >
              <div
                v-for="(cell, cIdx) in row"
                :key="cIdx"
                :class="[
                  'flex items-center justify-center aspect-square',
                  cellClasses(rIdx, cIdx),
                ]"
              >
                {{ pad2(cell) }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
