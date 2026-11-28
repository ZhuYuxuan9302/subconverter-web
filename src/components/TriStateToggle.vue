<script setup lang="ts">
import type { TriState } from '../types/subconverter';

const props = withDefaults(
  defineProps<{
    modelValue: TriState;
    paramKey: string;
    label: string;
    description?: string;
    badge?: string;
    badgeTone?: 'primary' | 'warning' | 'danger' | 'info' | 'success';
    disabled?: boolean;
  }>(),
  {
    description: '',
    badge: '',
    badgeTone: 'info',
    disabled: false,
  },
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: TriState): void;
}>();

const options: Array<{ value: TriState; label: string }> = [
  { value: 'unset', label: '默认' },
  { value: 'true', label: 'true' },
  { value: 'false', label: 'false' },
];

function select(val: TriState) {
  if (!props.disabled) {
    emit('update:modelValue', val);
  }
}
</script>

<template>
  <div
    class="tri-item"
    :class="{
      'is-active': modelValue !== 'unset',
      'is-disabled': disabled,
    }"
  >
    <div class="tri-header">
      <div class="tri-title-row">
        <span class="tri-label">{{ label }}</span>
        <code class="field-code">{{ paramKey }}</code>
        <span v-if="badge" class="badge" :class="`badge-${badgeTone}`">{{ badge }}</span>
      </div>
      <div class="tri-segmented" role="group" :aria-label="paramKey">
        <button
          v-for="opt in options"
          :key="opt.value"
          type="button"
          class="tri-btn"
          :class="{
            selected: modelValue === opt.value,
            'is-true': modelValue === opt.value && opt.value === 'true',
            'is-false': modelValue === opt.value && opt.value === 'false',
          }"
          :disabled="disabled"
          @click="select(opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>
    <p v-if="description" class="tri-desc">{{ description }}</p>
  </div>
</template>

<style scoped>
.tri-item {
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 0.65rem 0.75rem;
  background: var(--bg-code);
  transition: border-color 0.15s ease, background 0.15s ease;
}

.tri-item.is-active {
  border-color: var(--primary);
  background: var(--primary-soft);
}

.tri-item.is-disabled {
  opacity: 0.6;
}

.tri-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.tri-title-row {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-wrap: wrap;
}

.tri-label {
  font-size: 0.86rem;
  font-weight: 600;
}

.tri-segmented {
  display: inline-flex;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: 7px;
  padding: 2px;
  gap: 2px;
}

.tri-btn {
  border: none;
  background: transparent;
  color: var(--text-faint);
  font-size: 0.76rem;
  font-weight: 600;
  padding: 0.22rem 0.52rem;
  border-radius: 5px;
  cursor: pointer;
  transition: all 0.12s ease;
}

.tri-btn:hover:not(:disabled) {
  color: var(--text);
}

.tri-btn.selected {
  background: var(--bg-subtle);
  color: var(--text);
}

.tri-btn.is-true {
  background: var(--success);
  color: #ffffff;
}

.tri-btn.is-false {
  background: var(--danger);
  color: #ffffff;
}

.tri-desc {
  margin: 0.4rem 0 0;
  font-size: 0.76rem;
  color: var(--text-faint);
  line-height: 1.4;
}
</style>
