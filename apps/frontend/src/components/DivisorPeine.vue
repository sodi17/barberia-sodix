<template>
  <div class="w-full flex items-center justify-center my-8 opacity-80" aria-hidden="true">
    <div class="h-[1px] bg-border-marketing flex-1 max-w-xs md:max-w-md"></div>
    <div class="flex items-center space-x-1 px-4 text-accent">
      <span v-for="n in 7" :key="n" class="inline-block w-[2px] h-3 bg-border-marketing rounded-full transition-colors duration-200 hover:bg-accent" :class="{ 'h-4 bg-accent': n === 4 }"></span>
    </div>
    <div class="h-[1px] bg-border-marketing flex-1 max-w-xs md:max-w-md"></div>
  </div>
</template>

<script setup lang="ts">
// DivisorPeine: Elemento distintivo de marca para separar secciones en la superficie de marketing (ui.md §1.5)
</script>
