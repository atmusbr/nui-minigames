<script setup>
defineProps({
  status: { type: String, default: "playing" },
  successTitle: { type: String, default: "Desafio concluído" },
  failureTitle: { type: String, default: "Não foi dessa vez" },
  description: { type: String, default: "" },
});
</script>

<template>
  <Transition name="fade">
    <div
      v-if="status === 'success' || status === 'failed'"
      class="absolute z-50 inset-0 flex items-center justify-center overflow-hidden bg-default"
    >
      <div
        class="absolute inset-0"
        :class="status === 'success' ? 'bg-green-500/15' : 'bg-red-500/15'"
      ></div>
      <div class="relative z-10 px-8 flex flex-col items-center text-center">
        <div
          class="size-16 rounded-full flex items-center justify-center border"
          :class="
            status === 'success'
              ? 'text-green-400 bg-green-500/20 border-green-500/50'
              : 'text-red-400 bg-red-500/20 border-red-500/50'
          "
        >
          <svg
            class="size-8"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.25"
          >
            <path v-if="status === 'success'" d="m5 12 4 4L19 6" />
            <path v-else d="M6 6l12 12M18 6 6 18" />
          </svg>
        </div>
        <h2 class="mt-5 text-2xl font-semibold">
          {{ status === "success" ? successTitle : failureTitle }}
        </h2>
        <p v-if="description" class="mt-2 text-sm text-white/60">
          {{ description }}
        </p>
      </div>
    </div>
  </Transition>
</template>
