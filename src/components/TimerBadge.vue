<script setup>
import { computed } from "vue";

const props = defineProps({
  seconds: { type: Number, default: 0 },
  status: { type: String, default: "playing" },
});

const formattedTime = computed(() => {
  const seconds = Math.max(0, Math.ceil(Number(props.seconds) || 0));
  const minutes = Math.floor(seconds / 60);
  return `${minutes.toString().padStart(2, "0")}:${(seconds % 60)
    .toString()
    .padStart(2, "0")}`;
});
</script>

<template>
  <div
    class="h-12 min-w-20 px-3 rounded-lg flex flex-col items-center justify-center border"
    :class="{
      'bg-white/[0.07] border-white/[0.04]':
        !['success', 'round-success', 'failed', 'error'].includes(status),
      'bg-accept-background/15 border-accept-background/30':
        status === 'success' || status === 'round-success',
      'bg-reject-background/15 border-reject-background/30':
        status === 'failed' || status === 'error',
    }"
  >
    <span class="text-[0.55rem] font-medium tracking-widest text-white/40">
      TEMPO
    </span>
    <span class="mt-0.5 text-sm font-semibold tabular-nums tracking-wider">
      {{ formattedTime }}
    </span>
  </div>
</template>
