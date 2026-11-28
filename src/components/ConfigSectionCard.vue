<script setup lang="ts">
import { ref } from 'vue';
import { ChevronDown, ChevronRight } from 'lucide-vue-next';

const props = withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    activeCount?: number;
    defaultOpen?: boolean;
  }>(),
  {
    subtitle: '',
    activeCount: 0,
    defaultOpen: false,
  },
);

const isOpen = ref(props.defaultOpen);
</script>

<template>
  <section class="card section-card">
    <button
      type="button"
      class="section-header"
      :aria-expanded="isOpen"
      @click="isOpen = !isOpen"
    >
      <div class="section-header-left">
        <span class="section-chevron">
          <ChevronDown v-if="isOpen" :size="18" />
          <ChevronRight v-else :size="18" />
        </span>
        <div class="section-header-main">
          <div class="section-title-row">
            <span v-if="$slots.icon" class="section-icon">
              <slot name="icon" />
            </span>
            <div class="section-title-content">
              <h2 class="section-title">{{ title }}</h2>
              <span v-if="activeCount > 0" class="badge badge-primary">
                {{ activeCount }} 项已配置
              </span>
            </div>
          </div>
          <p v-if="subtitle" class="section-subtitle">{{ subtitle }}</p>
        </div>
      </div>
    </button>

    <div v-show="isOpen" class="section-body">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.section-card {
  overflow: hidden;
}

.section-header {
  width: 100%;
  border: none;
  background: transparent;
  padding: 0.95rem 1.15rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}

.section-header:hover {
  background: var(--bg-subtle);
}

.section-header-left {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  min-width: 0;
  flex: 1;
}

.section-header-main {
  min-width: 0;
  flex: 1;
}

.section-chevron {
  margin-top: 2px;
  color: var(--text-faint);
  display: inline-flex;
  flex-shrink: 0;
}

.section-title-row {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
}

.section-icon {
  display: inline-flex;
  flex-shrink: 0;
  margin-top: 3px;
}

.section-title-content {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
  min-width: 0;
  flex: 1;
}

.section-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
  min-width: 0;
  word-break: break-word;
}

.section-subtitle {
  margin: 0.2rem 0 0;
  font-size: 0.8rem;
  color: var(--text-faint);
}

.section-body {
  padding: 0 1.15rem 1.15rem;
  border-top: 1px solid var(--border);
  padding-top: 1rem;
}
</style>
