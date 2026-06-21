<script setup>
import { ref, watch, onMounted, onUnmounted } from "vue";
import { useGame } from "@composables/useGame";
import { theme } from "@stores/theme";
import formatTime from "@utils/formatTime";
import WoodGrain from "@icons/WoodGrain.vue";
import Nail from "@icons/Nail.vue";
import WoodPlank from "@icons/WoodPlank.vue";
import Hammer from "@icons/Hammer.vue";

const game = useGame();

const totalNails = ref(8);
const hitNails = ref(0);
const errors = ref(0);
const playing = ref(false);
const finished = ref(false);
const won = ref(false);
const boards = ref([]);
const hitSet = ref(new Set());
const hammers = ref([]);
let hammerId = 0;

const generateBoards = () => {
  const result = [];
  for (let b = 0; b < 2; b++) {
    const nails = [];
    for (let i = 0; i < 4; i++) {
      nails.push({ top: 70 * Math.random() + 5 });
    }
    result.push(nails);
  }
  return result;
};

const spawnHammer = (x, y) => {
  const id = hammerId++;
  const px = (x / window.innerWidth) * 100;
  const py = (y / window.innerHeight) * 100;
  hammers.value.push({ id, x: px, y: py });
  setTimeout(() => {
    const idx = hammers.value.findIndex((h) => h.id === id);
    if (idx !== -1) hammers.value.splice(idx, 1);
  }, 400);
};

const startRound = () => {
  game.stopGame();
  const time = game.getInitialTime() || 30;
  hitNails.value = 0;
  errors.value = 0;
  playing.value = true;
  finished.value = false;
  won.value = false;
  hitSet.value = new Set();
  hammers.value = [];
  boards.value = generateBoards();
  game.startGame("Hammer", time, () => {
    endRound(false);
  });
};

const endRound = (success) => {
  playing.value = false;
  finished.value = true;
  won.value = success;
  if (success) game.handleSuccess();
  else game.handleFailure();
};

const onBoardClick = (e) => {
  if (!playing.value) return;
  if (e.target.closest(".nail") || e.target.closest("button")) return;
  spawnHammer(e.clientX + 45, e.clientY - 60);
  errors.value++;
};

const isHit = (board, nail) => hitSet.value.has(`${board}-${nail}`);

const hitNail = (e, board, nail) => {
  e.stopPropagation();
  if (!playing.value) return;
  const key = `${board}-${nail}`;
  if (hitSet.value.has(key)) return;
  const rect = e.target.getBoundingClientRect();
  spawnHammer(rect.left + 45, rect.top - 60);
  hitSet.value.add(key);
  hitNails.value++;
};

watch(hitNails, (val) => {
  if (playing.value && val === totalNails.value) endRound(true);
});

watch(
  () => game.shouldStartGame(),
  (should) => {
    if (should && game.getCurrentGame() === "Hammer") {
      startRound();
      game.markAsStarted();
    }
  },
  { immediate: true },
);

watch(errors, (val) => {
  if (playing.value && val > 3) endRound(false);
});

onMounted(() => {
  boards.value = generateBoards();
  if (game.shouldStartGame() && game.getCurrentGame() === "Hammer") {
    startRound();
    game.markAsStarted();
  }
});

onUnmounted(() => {
  // Só para se o jogo atual ainda é o Hammer. Se outro jogo já foi disparado
  // (troca direta de minigame), não derruba o que está começando — o startRound
  // do novo jogo limpa o timer anterior.
  if (game.getCurrentGame() === "Hammer") game.stopGame();
});
</script>

<template>
  <div
    class="w-[50rem] rounded-lg flex flex-col items-center justify-center gap-12"
  >
    <div
      :class="[
        'bg-default rounded-lg w-full py-4 px-6 ring-4 transition',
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
            {{ totalNails - hitNails }}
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
    <div class="grid grid-cols-2 gap-28 max-w-4xl mx-auto mb-6 w-full px-10">
      <div
        v-for="(board, bIndex) in boards"
        :key="bIndex"
        class="wood-board w-full aspect-[2.5/2] rounded-xl p-8 relative mx-auto"
        @click="onBoardClick"
      >
        <WoodGrain class="absolute top-0 left-0 size-full scale-125" />
        <div
          v-for="(nail, nIndex) in board"
          :key="nIndex"
          class="absolute flex flex-col items-center justify-center"
          :style="{
            top: nail.top + '%',
            left: 20 + 20 * nIndex + '%',
            transform: 'translate(-50%, -50%)',
          }"
        >
          <div class="relative">
            <div class="relative z-10 overflow-hidden w-10 h-20">
              <Nail
                :class="['transition-all', { 'pt-14': isHit(bIndex, nIndex) }]"
                @click="(e) => hitNail(e, bIndex, nIndex)"
              />
            </div>
            <WoodPlank
              class="w-10 absolute z-0 bottom-0 left-1/2 transform -translate-x-1/2 ml-0.5 -mb-2"
            />
          </div>
        </div>
      </div>
    </div>
    <Transition name="fade">
      <div v-if="hammers.length > 0" class="fixed !duration-150">
        <div
          v-for="hammer in hammers"
          :key="hammer.id"
          class="fixed size-28 pointer-events-none z-[1000] origin-bottom animate-hammer"
          :style="{ left: hammer.x + '%', top: hammer.y + '%' }"
        >
          <Hammer />
        </div>
      </div>
    </Transition>
  </div>
</template>
