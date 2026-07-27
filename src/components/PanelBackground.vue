<script setup>
import { theme } from "@stores/theme";
</script>

<template>
  <div class="absolute inset-0 z-0 overflow-hidden bg-default pointer-events-none">
    <div class="opacity-50">
      <div
        class="absolute -top-[28rem] -left-[24rem] size-[48rem] opacity-40"
        :class="theme.grayscale ? 'bg-shadow-circle-grayscale' : 'bg-shadow-circle'"
      ></div>
      <div
        class="absolute -top-[14rem] -left-[12rem] size-[48rem] opacity-20"
        :class="theme.grayscale ? 'bg-shadow-circle-grayscale' : 'bg-shadow-circle'"
      ></div>
      <div
        class="absolute -bottom-[12rem] -right-[7rem] w-[37rem] h-[36rem] opacity-40"
        :class="theme.grayscale ? 'bg-shadow-circle-grayscale' : 'bg-shadow-circle'"
      ></div>
      <div
        class="absolute -bottom-[16rem] -right-[20rem] size-[48rem] opacity-20"
        :class="theme.grayscale ? 'bg-shadow-circle-grayscale' : 'bg-shadow-circle'"
      ></div>
    </div>
  </div>
</template>
