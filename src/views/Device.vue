<script setup>
import { ref, onBeforeUnmount } from "vue";
import { useNuiEvent } from "@composables/useNuiEvent";
import { useKeyboard } from "@composables/useKeyboard";
import fetchNui from "@utils/fetchNui";
import { theme } from "@stores/theme";
import PanelBackground from "@components/PanelBackground.vue";
import ResultOverlay from "@components/ResultOverlay.vue";
import TimerBadge from "@components/TimerBadge.vue";

const COLS = 10;
const resultPayload = { Game: "Device" };

const isOpen = ref(false);
const isRevealed = ref(false);
const time = ref(0);
const roundDuration = ref(30);
const hits = ref(0);
const amount = ref(3);
const code = ref([]);
const grid = ref([]);
const targets = ref([]);
const selection = ref([]);
const title = ref("Invasão de Dispositivo");
const description = ref("Encontre o código na matriz em movimento");
const status = ref("playing");
const resultMessage = ref("");

let countdownTimer = null;
let scrollTimer = null;
let revealTimer = null;
let resultTimer = null;

function pad2(value) {
  return String(value).padStart(2, "0");
}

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
  if (resultTimer !== null) {
    clearTimeout(resultTimer);
    resultTimer = null;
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

function isAt(row, col, useTargets = false) {
  return (useTargets ? targets.value : selection.value).some(
    (p) => p.row === row && p.col === col,
  );
}

function cellClasses(row, col) {
  const selected = isAt(row, col);
  const onTarget = isAt(row, col, true) && isRevealed.value;
  return [
    selected
      ? isRevealed.value
        ? theme.value.grayscale
          ? "text-from/70 font-semibold bg-white/50 rounded-md"
          : "text-white font-semibold bg-main/50 rounded-md"
        : theme.value.grayscale
          ? "text-from/70 font-semibold bg-white rounded-md"
          : "text-mainText font-semibold bg-main rounded-md"
      : "text-white/50",
    onTarget
      ? theme.value.grayscale
        ? "!text-from/70 !font-semibold !bg-white rounded-md"
        : "!text-mainText !font-semibold !bg-main rounded-md"
      : "",
  ];
}

function moveVertical(delta) {
  selection.value = selection.value.map((p) => ({
    row: (p.row + delta + 9) % 9,
    col: p.col,
  }));
}

function finish(action, message) {
  status.value = action === "Success" ? "success" : "failed";
  resultMessage.value = message;
  resultTimer = setTimeout(() => {
    fetchNui(action, {
      ...resultPayload,
      Payload: {
        TimeLeft: Math.max(0, Math.ceil(time.value)),
        Hits: hits.value,
        Amount: amount.value,
      },
    });
    isOpen.value = false;
    resultTimer = null;
  }, action === "Success" ? 1500 : 2500);
}

function reveal(action) {
  clearIntervals();
  clearReveal();
  isRevealed.value = true;
  revealTimer = setTimeout(() => {
    if (action === "Success") {
      hits.value++;
      if (hits.value < amount.value) {
        beginRound();
      } else {
        finish("Success", `${hits.value} códigos localizados`);
      }
    } else {
      finish(
        "Failure",
        `Código esperado: ${code.value.map(pad2).join(" ")}`,
      );
    }
    revealTimer = null;
  }, 900);
}

function fail(immediate = false) {
  clearIntervals();
  if (immediate) {
    isRevealed.value = false;
    return void finish("Failure", "Desafio cancelado");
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

function beginRound() {
  clearIntervals();
  clearReveal();
  status.value = "playing";
  resultMessage.value = "";
  isRevealed.value = false;
  time.value = roundDuration.value;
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

function start(payload = {}) {
  const config =
    typeof payload === "number" ? { Duration: payload, Amount: 1 } : payload;
  title.value = config.Title || "Invasão de Dispositivo";
  description.value =
    config.Description || "Encontre o código na matriz em movimento";
  roundDuration.value =
    Math.min(300000, Math.max(5000, Number(config.Duration) || 30000)) /
    1000;
  amount.value = Math.floor(
    Math.min(10, Math.max(1, Number(config.Amount) || 3)),
  );
  hits.value = 0;
  beginRound();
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
      <section
        v-if="isOpen"
        class="device-panel relative w-[42rem] px-8 pt-7 pb-8 rounded-lg overflow-hidden shadow-md border border-transparent bg-default"
        :class="{
          'border-accept-background': status === 'success',
          'border-reject-background': status === 'failed',
        }"
      >
        <PanelBackground />
        <ResultOverlay
          :status="status"
          success-title="Dispositivo invadido"
          :description="resultMessage"
        />

        <header class="relative z-10 flex items-start justify-between">
          <div>
            <h1 class="text-2xl font-semibold">{{ title }}</h1>
            <p class="mt-1.5 text-sm text-white/55">{{ description }}</p>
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
                {{ hits }} / {{ amount }}
              </span>
            </div>
            <TimerBadge :seconds="time" :status="status" />
          </div>
        </header>

        <div class="relative z-10 mt-6">
          <div
            class="flex items-center justify-center gap-3"
          >
            <div
              v-for="(number, index) in code"
              :key="index"
              class="h-11 min-w-14 px-3 rounded-md flex items-center justify-center text-lg font-semibold bg-white/[0.08] border border-white/5"
            >
              {{ pad2(number) }}
            </div>
          </div>

          <div
            class="mt-5 p-3 rounded-lg bg-black/10 border border-white/5"
          >
            <div
              v-for="(row, rIdx) in grid"
              :key="rIdx"
              class="grid grid-cols-10 gap-1"
            >
              <div
                v-for="(cell, cIdx) in row"
                :key="cIdx"
                :class="[
                  'flex items-center justify-center aspect-square text-sm',
                  cellClasses(rIdx, cIdx),
                ]"
              >
                {{ pad2(cell) }}
              </div>
            </div>
          </div>

          <p class="mt-4 text-center text-xs text-white/35">
            Use as setas para mover · ENTER para confirmar
          </p>
        </div>
      </section>
    </Transition>
  </div>
</template>
