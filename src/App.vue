<script setup>
import { onMounted } from "vue";
import registerTheme from "@utils/registerTheme";
import Stickgame from "@views/Stickgame.vue";
import Taskbar from "@views/Taskbar.vue";
import Lettergame from "@views/Lettergame.vue";
import Device from "@views/Device.vue";
import Audition from "@views/Audition.vue";
import CrackGames from "@views/CrackGames.vue";
import LockForce from "@views/LockForce.vue";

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
    <Stickgame class="absolute inset-0 pointer-events-none" />
    <Taskbar class="absolute inset-0 pointer-events-none" />
    <Lettergame class="absolute inset-0 pointer-events-none" />
    <Device class="absolute inset-0 pointer-events-none" />
    <Audition class="absolute inset-0 pointer-events-none" />
    <CrackGames class="absolute inset-0 pointer-events-none" />
    <LockForce class="absolute inset-0 pointer-events-none" />
  </div>
</template>
