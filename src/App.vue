<script setup>
import { ref, onMounted, watch } from "vue";
import { useRouter } from "vue-router";
import registerTheme from "@utils/registerTheme";
import { useNuiEvent } from "@composables/useNuiEvent";
import { useKeyboard } from "@composables/useKeyboard";
import { useGame } from "@composables/useGame";
import Stickgame from "@views/Stickgame.vue";
import Taskbar from "@views/Taskbar.vue";
import Lettergame from "@views/Lettergame.vue";
import Device from "@views/Device.vue";

const router = useRouter();
const gameActive = ref(false);
const { triggerStart, handleFailure, isAnyGamePlaying } = useGame();

watch(
  () => isAnyGamePlaying(),
  (playing) => {
    if (!playing && gameActive.value) gameActive.value = false;
  },
);

useNuiEvent("Hammer", (duration) => {
  router.push({ name: "Hammer" });
  gameActive.value = true;
  const seconds = Math.floor(duration / 1000);
  triggerStart("Hammer", seconds);
});

useNuiEvent("Sewing", (duration) => {
  router.push({ name: "Sewing" });
  gameActive.value = true;
  const seconds = Math.floor(duration / 1000);
  triggerStart("Sewing", seconds);
});

useKeyboard("Escape", () => {
  if (gameActive.value) handleFailure();
});

onMounted(() => {
  registerTheme({
    main: {
      rgb: true,
      fromTo: true,
      hover: true,
      grayscaleCheck: true,
      default: "#5865f2",
    },
    mainText: { rgb: true, default: "#ffffff" },
    "accept-letter": { rgb: true, default: "#ffffff" },
    "accept-background": { rgb: true, default: "#3fa466" },
    "reject-letter": { rgb: true, default: "#ffffff" },
    "reject-background": { rgb: true, default: "#ad4443" },
  });
});
</script>

<template>
  <div class="relative size-full flex items-center justify-center">
    <router-view v-slot="{ Component }">
      <!-- Sem mode="out-in": no runtime de DEV o out-in trava na troca do
           placeholder de comentário (v-if) para o componente assíncrono da rota,
           deixando a tela em branco no preview do navegador. Sem o mode funciona
           em dev e prod; o zoom continua, e no fluxo real (vazio→jogo→vazio) não
           há nada saindo, então o visual é idêntico. -->
      <Transition name="zoom">
        <component :is="Component" v-if="gameActive" />
      </Transition>
    </router-view>
    <Stickgame class="absolute inset-0 pointer-events-none" />
    <Taskbar class="absolute inset-0 pointer-events-none" />
    <Lettergame class="absolute inset-0 pointer-events-none" />
    <Device class="absolute inset-0 pointer-events-none" />
  </div>
</template>
