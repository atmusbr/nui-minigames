<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { useGame } from "@composables/useGame";
import { theme } from "@stores/theme";
import formatTime from "@utils/formatTime";

const patterns = {
  rectangle: (w, h, n) => {
    const points = [];
    const perimeterStep = (2 * (w + h)) / n;
    for (let s = 0; s < n; s++) {
      const dist = s * perimeterStep;
      let x, y;
      if (dist < w) {
        x = dist;
        y = 0;
      } else if (dist < w + h) {
        x = w;
        y = dist - w;
      } else if (dist < 2 * w + h) {
        x = w - (dist - w - h);
        y = h;
      } else {
        x = 0;
        y = h - (dist - 2 * w - h);
      }
      points.push({ x: 0.8 * x + 0.1 * w, y: 0.8 * y + 0.1 * h });
    }
    return points;
  },
  circle: (w, h, n) => {
    const points = [];
    const cx = w / 2;
    const cy = h / 2;
    const radius = 0.4 * Math.min(w, h);
    for (let i = 0; i < n; i++) {
      const angle = (i / n) * Math.PI * 2;
      points.push({
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius,
      });
    }
    return points;
  },
  star: (w, h, n) => {
    const points = [];
    const cx = w / 2;
    const cy = h / 2;
    const outer = 0.4 * Math.min(w, h);
    const inner = 0.5 * outer;
    for (let i = 0; i < n; i++) {
      const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? outer : inner;
      points.push({ x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r });
    }
    return points;
  },
  zigzag: (w, h, n) => {
    const points = [];
    const step = w / (Math.ceil(n / 2) + 1);
    for (let s = 0; s < n; s++) {
      const col = Math.floor(s / 2);
      const up = s % 2 === 0;
      points.push({ x: step * (col + 1), y: up ? 0.2 * h : 0.8 * h });
    }
    return points;
  },
  heart: (w, h, n) => {
    const points = [];
    const cx = w / 2;
    const scale = 0.25 * Math.min(w, h);
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      const px = 16 * Math.pow(Math.sin(t), 3);
      const py = -(
        13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t)
      );
      points.push({
        x: cx + (px * scale) / 16,
        y: 0.3 * h + (py * scale) / 16,
      });
    }
    return points;
  },
};

const game = useGame();

const config = ref({
  area: {
    width: 43.75,
    height: 31.25,
    theme: "theme-leather",
    backgroundImage: null,
  },
  time: 30,
  thread: { color: "#FF4444", width: 0.25 },
  holes: {
    mode: "manual",
    manual: [
      { x: 9.375, y: 9.375 },
      { x: 21.875, y: 9.375 },
      { x: 34.375, y: 9.375 },
      { x: 34.375, y: 21.875 },
      { x: 21.875, y: 21.875 },
      { x: 9.375, y: 21.875 },
      { x: 9.375, y: 15.625 },
      { x: 34.375, y: 15.625 },
    ],
    pattern: "rectangle",
    patternPoints: 8,
    random: { count: 10, minDistance: 5 },
    orderMode: "sequential",
    customOrder: null,
  },
});

const sewingAreaRef = ref(null);
const playing = ref(false);
const completedCount = ref(0);
const errors = ref(0);
const currentIndex = ref(0);
const totalHoles = ref(0);
const holes = ref([]);
const completedHoles = ref([]);
const stitches = ref([]);
const orderArr = ref([]);
const mouseX = ref(0);
const mouseY = ref(0);
const errorFlash = ref(false);

function generateRandomHoles(w, h, count, minDist) {
  const points = [];
  const margin = 3.125;
  const maxTries = 1000;
  for (let i = 0; i < count; i++) {
    let tries = 0;
    let placed = false;
    while (!placed && tries < maxTries) {
      const x = margin + Math.random() * (w - 2 * margin);
      const y = margin + Math.random() * (h - 2 * margin);
      placed = true;
      for (const p of points) {
        if (Math.sqrt(Math.pow(x - p.x, 2) + Math.pow(y - p.y, 2)) < minDist) {
          placed = false;
          break;
        }
      }
      if (placed) points.push({ x, y });
      tries++;
    }
  }
  return points;
}

function generateHoles() {
  const holesCfg = config.value.holes;
  const area = config.value.area;
  let points = [];
  switch (holesCfg.mode) {
    case "manual":
      points = [...holesCfg.manual];
      break;
    case "pattern":
      const gen = patterns[holesCfg.pattern];
      if (gen) points = gen(area.width, area.height, holesCfg.patternPoints);
      break;
    case "random":
      points = generateRandomHoles(
        area.width,
        area.height,
        holesCfg.random.count,
        holesCfg.random.minDistance,
      );
  }
  return points;
}

function computeOrder(length) {
  const holesCfg = config.value.holes;
  if (holesCfg.customOrder) return [...holesCfg.customOrder];
  if (holesCfg.orderMode === "random") {
    const arr = Array.from({ length }, (_, i) => i);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }
  return Array.from({ length }, (_, i) => i);
}

function recalcScreenPositions(points) {
  if (!sewingAreaRef.value) return;
  const rect = sewingAreaRef.value.getBoundingClientRect();
  const fontSize = parseFloat(
    getComputedStyle(document.documentElement).fontSize,
  );
  if (points) {
    holes.value = points.map((p) => ({
      x: p.x,
      y: p.y,
      screenX: rect.left + p.x * fontSize,
      screenY: rect.top + p.y * fontSize,
      completed: false,
    }));
  } else {
    holes.value.forEach((p) => {
      p.screenX = rect.left + p.x * fontSize;
      p.screenY = rect.top + p.y * fontSize;
    });
  }
}

function setupHoles() {
  holes.value = [];
  completedHoles.value = [];
  stitches.value = [];
  const points = generateHoles();
  const order = computeOrder(points.length);
  orderArr.value = order;
  totalHoles.value = points.length;
  recalcScreenPositions(points);
}

function isNext(index) {
  return (
    !(currentIndex.value >= orderArr.value.length) &&
    orderArr.value[currentIndex.value] === index
  );
}

function onMouseMove(e) {
  mouseX.value = e.clientX;
  mouseY.value = e.clientY;
}

function completeHole(index) {
  const hole = holes.value[index];
  if (!hole) return;
  completedCount.value++;
  hole.completed = true;
  if (completedHoles.value.length > 0) {
    const last = completedHoles.value[completedHoles.value.length - 1];
    if (last) {
      const dx = hole.x - last.x;
      const dy = hole.y - last.y;
      const len = Math.sqrt(dx * dx + dy * dy);
      const angle = (180 * Math.atan2(dy, dx)) / Math.PI;
      stitches.value.push({
        startX: last.x,
        startY: last.y,
        length: len,
        angle,
      });
    }
  }
  completedHoles.value.push(hole);
  currentIndex.value++;
  if (currentIndex.value >= totalHoles.value) {
    setTimeout(() => {
      endRound(true);
    }, 500);
  }
}

function onHoleClick(index) {
  if (!playing.value) return;
  const expected = orderArr.value[currentIndex.value];
  const hole = holes.value[index];
  if (!hole) return;
  if (index !== expected || hole.completed) {
    if (!hole.completed) registerError();
  } else {
    completeHole(index);
  }
}

function onAreaClick() {
  if (playing.value) registerError();
}

function startRound() {
  game.stopGame();
  const time = game.getInitialTime() || config.value.time;
  completedCount.value = 0;
  errors.value = 0;
  currentIndex.value = 0;
  playing.value = true;
  completedHoles.value = [];
  stitches.value = [];
  setupHoles();
  setTimeout(() => {
    recalcScreenPositions();
  }, 0);
  game.startGame("Sewing", time, () => {
    endRound(false);
  });
}

function registerError() {
  errors.value++;
  errorFlash.value = true;
  setTimeout(() => {
    errorFlash.value = false;
  }, 200);
  if (errors.value > 3) {
    setTimeout(() => {
      endRound(false);
    }, 300);
  }
}

function endRound(success) {
  playing.value = false;
  if (success) game.handleSuccess();
  else game.handleFailure();
}

const activeThread = computed(() => {
  if (!playing.value || completedHoles.value.length === 0)
    return { x: 0, y: 0, length: 0, angle: 0 };
  const last = completedHoles.value[completedHoles.value.length - 1];
  if (!last) return { x: 0, y: 0, length: 0, angle: 0 };
  const dx = mouseX.value - last.screenX;
  const dy = mouseY.value - last.screenY;
  const len = Math.sqrt(dx * dx + dy * dy);
  const angle = (180 * Math.atan2(dy, dx)) / Math.PI;
  return { x: last.screenX, y: last.screenY, length: len, angle };
});

onMounted(() => {
  document.addEventListener("mousemove", onMouseMove);
  setupHoles();
  if (game.shouldStartGame() && game.getCurrentGame() === "Sewing") {
    startRound();
    game.markAsStarted();
  }
});

onUnmounted(() => {
  document.removeEventListener("mousemove", onMouseMove);
  // Só para se o jogo atual ainda é o Sewing (ver Hammer.vue).
  if (game.getCurrentGame() === "Sewing") game.stopGame();
});

watch(
  () => game.shouldStartGame(),
  (should) => {
    if (should && game.getCurrentGame() === "Sewing") {
      startRound();
      game.markAsStarted();
    }
  },
  { immediate: true },
);
</script>

<template>
  <div
    class="w-full h-screen flex flex-col items-center justify-center gap-6 relative overflow-hidden"
  >
    <div
      :class="[
        'w-[43.75rem] bg-default rounded-lg py-4 px-6 ring-4 transition',
        game.getStatus() === 'success'
          ? 'ring-accept-background'
          : game.getStatus() === 'failed'
            ? 'ring-reject-background'
            : 'ring-transparent',
      ]"
    >
      <div class="flex justify-around items-center gap-8 text-center">
        <div class="flex-1">
          <p class="text-white/50 text-xs">Tempo restante</p>
          <p
            :class="[
              'text-4xl font-bold',
              theme.grayscale ? 'text-white' : 'text-main',
            ]"
          >
            {{ formatTime(game.getTimeLeft()) }}
          </p>
        </div>
        <div class="flex-1">
          <p class="text-white/50 text-xs">Pregos restantes</p>
          <p
            :class="[
              'text-4xl font-bold',
              theme.grayscale ? 'text-white' : 'text-main',
            ]"
          >
            {{ totalHoles - currentIndex }}
          </p>
        </div>
        <div class="flex-1">
          <p class="text-white/50 text-xs">Erros</p>
          <p
            :class="[
              'text-4xl font-bold',
              theme.grayscale ? 'text-white' : 'text-main',
            ]"
          >
            {{ errors }}
          </p>
        </div>
      </div>
    </div>
    <div
      ref="sewingAreaRef"
      :class="[
        'sewing-area transition-all outline-[0.25rem]',
        [
          config.area.theme,
          errorFlash ? 'outline-reject-background' : 'outline-transparent',
        ],
      ]"
      :style="{
        width: config.area.width + 'rem',
        height: config.area.height + 'rem',
        backgroundImage:
          config.area.theme === 'theme-custom' && config.area.backgroundImage
            ? `url(${config.area.backgroundImage})`
            : undefined,
      }"
      @click="onAreaClick"
    >
      <div
        v-for="(hole, index) in holes"
        :key="index"
        :class="['hole', { completed: hole.completed, next: isNext(index) }]"
        :style="{ left: hole.x + 'rem', top: hole.y + 'rem' }"
        :data-index="index"
        @click.stop="onHoleClick(index)"
      ></div>
      <div
        v-for="(stitch, index) in stitches"
        :key="'thread-' + index"
        class="stitched-thread"
        :style="{
          left: stitch.startX + 'rem',
          top: stitch.startY + 'rem',
          width: stitch.length + 'rem',
          transform: `rotate(${stitch.angle}deg)`,
          background: config.thread.color,
          height: config.thread.width + 'rem',
        }"
      ></div>
    </div>
    <div
      v-if="playing"
      class="needle"
      :style="{ left: mouseX + 'px', top: mouseY + 'px' }"
    >
      <div class="needle-eye"></div>
      <div class="needle-body"></div>
      <div class="needle-tip"></div>
    </div>
  </div>
</template>

<style scoped>
body {
  cursor: none;
  overflow: hidden;
}
.sewing-area {
  position: relative;
  border-radius: 1rem;
  box-shadow: 0 10px 40px #00000080;
  cursor: none;
}
.theme-leather {
  background: linear-gradient(135deg, #8b4513, sienna);
  box-shadow: inset 0 0 50px #0000004d;
}
.theme-leather:before {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  width: calc(100% - 2rem);
  height: calc(100% - 2rem);
  border: 0.3755rem dashed rgba(0, 0, 0, 0.2);
  transform: translate(-50%, -50%);
  pointer-events: none;
  border-radius: 1rem;
}
.theme-fabric {
  background: linear-gradient(135deg, #2c3e50, #34495e);
  box-shadow: inset 0 0 30px #0006;
}
.theme-denim {
  background: linear-gradient(135deg, #1e3a8a, #3b82f6);
  box-shadow: inset 0 0 40px #0000004d;
}
.theme-custom {
  background-size: cover;
  background-position: center;
}
.hole {
  width: 1.5rem;
  height: 1.5rem;
  background: radial-gradient(circle, #1a0f0a, #000);
  border-radius: 50%;
  border: 0.1875rem solid #654321;
  cursor: none;
  transition: all 0.2s;
  position: absolute;
  transform: translate(-50%, -50%);
}
.hole:hover {
  transform: translate(-50%, -50%) scale(1.3);
  box-shadow: 0 0 20px #ffd700cc;
  border-color: gold;
}
.hole.completed {
  background: radial-gradient(circle, gold, orange);
  box-shadow: 0 0 15px gold;
  border-color: gold;
}
.hole.next {
  animation: pulse-hole 1s infinite;
}
@keyframes pulse-hole {
  0%,
  100% {
    box-shadow: 0 0 10px #00ff0080;
    border-color: #0f0;
  }
  50% {
    box-shadow: 0 0 25px #0f0;
    border-color: #0f0;
  }
}
.needle {
  position: fixed;
  width: 5rem;
  height: 0.1875rem;
  pointer-events: none;
  z-index: 1000;
  transform-origin: 0.625rem center;
}
.needle-body {
  position: absolute;
  width: 4.375rem;
  height: 0.1875rem;
  background: linear-gradient(to right, #e8e8e8, silver, #a8a8a8);
  left: 0.625rem;
  border-radius: 0 0.125rem 0.125rem 0;
  box-shadow: 0 0.0625rem 0.1875rem #0006;
}
.needle-eye {
  position: absolute;
  width: 0.5rem;
  height: 0.5rem;
  background: #d3d3d3;
  border-radius: 50%;
  left: 0.375rem;
  top: 50%;
  transform: translateY(-50%);
  border: 0.125rem solid #808080;
}
.needle-eye:after {
  content: "";
  position: absolute;
  width: 0.25rem;
  height: 0.25rem;
  background: #404040;
  border-radius: 50%;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
}
.needle-tip {
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 0;
  height: 0;
  border-left: 0.75rem solid #a8a8a8;
  border-top: 0.25rem solid transparent;
  border-bottom: 0.25rem solid transparent;
}
.active-thread {
  position: fixed;
  height: 0.25rem;
  transform-origin: left center;
  pointer-events: none;
  z-index: 999;
  box-shadow: 0 0.125rem 0.25rem #0000004d;
}
.stitched-thread {
  position: absolute;
  height: 0.25rem;
  transform-origin: left center;
  pointer-events: none;
  box-shadow: 0 0.125rem 0.25rem #0000004d;
}
@keyframes stitch-animation {
  0% {
    transform: scale(0.8) translateY(0);
  }
  50% {
    transform: scale(1.2) translateY(-10px);
  }
  100% {
    transform: scale(1) translateY(0);
  }
}
.stitching {
  animation: stitch-animation 0.4s ease-out;
}
</style>
