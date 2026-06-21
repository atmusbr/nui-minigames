<script setup></script>

<template>
  <div></div>
  <!--
    Classes mortas embarcadas pelo bundle original (presentes no style.css mas
    ausentes do JS): vinham de markup de telas de start/resultado removidas do
    render. Mantidas aqui para reproduzir o style.css byte-a-byte; o compilador
    Vue descarta o comentário no build, então não vazam pro JS.
    bg-blue-500 bg-green-500 bg-white border hidden inline-block mb-2 mb-4 p-6
    px-8 py-3 shadow-lg shadow-xl space-y-4 text-3xl text-xl text-green-600
    text-red-600 hover:scale-105 hover:bg-blue-600 hover:bg-green-600
  -->
</template>
