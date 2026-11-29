<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ChevronDown } from 'lucide-vue-next';

const props = withDefaults(
  defineProps<{
    id?: string;
    step?: string;
    title: string;
    subtitle?: string;
    activeCount?: number;
    defaultOpen?: boolean;
    open?: boolean;
    forceOpen?: boolean;
  }>(),
  {
    id: undefined,
    step: '',
    subtitle: '',
    activeCount: 0,
    defaultOpen: false,
    open: undefined,
    forceOpen: false,
  },
);

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void;
}>();

const internalOpen = ref(props.open ?? props.defaultOpen);

watch(
  () => props.open,
  (val) => {
    if (val !== undefined) {
      internalOpen.value = val;
    }
  },
);

const isOpen = computed(() => (props.forceOpen ? true : internalOpen.value));

function toggle() {
  const next = !internalOpen.value;
  internalOpen.value = next;
  emit('update:open', next);
}
</script>

<template>
  <section
    :id="id"
    class="card section-card"
    :class="{ 'is-open': isOpen, 'has-active': activeCount > 0 }"
  >
    <button
      type="button"
      class="section-header"
      :aria-expanded="isOpen"
      @click="toggle"
    >
      <div class="section-header-left">
        <div class="section-icon-wrap" :class="{ 'is-active': activeCount > 0 || isOpen }">
          <slot name="icon" />
        </div>

        <div class="section-header-main">
          <div class="section-title-content">
            <span v-if="step" class="section-step mono">{{ step }}</span>
            <h2 class="section-title">{{ title }}</h2>
            <span v-if="activeCount > 0" class="badge badge-primary section-count">
              <span class="count-dot" />
              {{ activeCount }} 项已配置
            </span>
          </div>
          <p v-if="subtitle" class="section-subtitle">{{ subtitle }}</p>
        </div>
      </div>

      <span class="section-chevron" :class="{ rotated: isOpen }" aria-hidden="true">
        <ChevronDown :size="17" />
      </span>
    </button>

    <div class="section-collapse" :class="{ open: isOpen }">
      <div class="section-collapse-inner">
        <div class="section-body">
          <slot />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.section-card {
  overflow: hidden;
  scroll-margin-top: 5.5rem;
  position: relative;
}

.section-card::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: transparent;
  transition: background-color 0.2s var(--ease-std);
  pointer-events: none;
}

.section-card.has-active::before {
  background: linear-gradient(180deg, var(--primary), var(--primary-end));
}

.section-card.is-open {
  border-color: var(--border-strong);
}

.section-header {
  width: 100%;
  border: none;
  background: transparent;
  padding: 1rem 1.2rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.9rem;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.16s var(--ease-std);
}

.section-header:hover {
  background: var(--bg-subtle);
}

.section-header:focus-visible {
  outline: none;
  box-shadow: inset 0 0 0 2px var(--primary);
}

.section-header-left {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  min-width: 0;
  flex: 1;
}

.section-icon-wrap {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  color: var(--text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 1px;
  transition:
    background-color 0.2s var(--ease-std),
    border-color 0.2s var(--ease-std),
    color 0.2s var(--ease-std);
}

.section-icon-wrap.is-active {
  background: var(--primary-soft);
  border-color: var(--primary-border);
  color: var(--primary);
}

.section-header-main {
  min-width: 0;
  flex: 1;
}

.section-title-content {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  min-width: 0;
}

.section-step {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--text-faint);
  letter-spacing: 0.04em;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  padding: 0.06rem 0.38rem;
  border-radius: 6px;
}

.section-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 0.98rem;
  font-weight: 700;
  line-height: 1.38;
  color: var(--text);
  letter-spacing: -0.01em;
}

.section-count {
  padding: 0.14rem 0.5rem;
}

.count-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--primary);
}

.section-subtitle {
  margin: 0.24rem 0 0;
  font-size: 0.79rem;
  color: var(--text-faint);
  line-height: 1.45;
}

.section-chevron {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-faint);
  flex-shrink: 0;
  transition:
    transform 0.22s var(--ease-out),
    background-color 0.16s var(--ease-std),
    color 0.16s var(--ease-std);
}

.section-header:hover .section-chevron {
  background: var(--bg-elevated);
  color: var(--text);
}

.section-chevron.rotated {
  transform: rotate(180deg);
  color: var(--primary);
}

.section-collapse {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.24s var(--ease-out);
}

.section-collapse.open {
  grid-template-rows: 1fr;
}

.section-collapse-inner {
  overflow: hidden;
  min-height: 0;
}

.section-body {
  padding: 1.15rem 1.2rem 1.25rem;
  border-top: 1px solid var(--border-subtle);
}

@media (max-width: 640px) {
  .section-header {
    padding: 0.9rem 1rem;
  }

  .section-body {
    padding: 1rem;
  }
}
</style>
