<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const props = defineProps<{
  class?: HTMLAttributes['class'];
}>();
</script>

<template>
  <div
    :class="
      cn(
        'rounded-lg border border-border-operational bg-surface-operational text-ink-operational shadow-sm',
        props.class,
      )
    "
  >
    <slot />
  </div>
</template>
