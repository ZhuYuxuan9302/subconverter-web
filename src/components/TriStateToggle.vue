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
      'is-true': modelValue === 'true',
      'is-false': modelValue === 'false',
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
            'is-opt-true': modelValue === opt.value && opt.value === 'true',
            'is-opt-false': modelValue === opt.value && opt.value === 'false',
          }"
          :aria-pressed="modelValue === opt.value"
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
  border-radius: 11px;
  padding: 0.78rem 0.9rem;
  background: var(--bg-code);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.48rem;
  transition:
    border-color 0.18s var(--ease-std),
    background-color 0.18s var(--ease-std),
    box-shadow 0.18s var(--ease-std);
}

.tri-item:hover:not(.is-disabled) {
  border-color: var(--border-strong);
}

.tri-item.is-true {
  border-color: var(--success-border);
  background: linear-gradient(135deg, var(--success-soft) 0%, var(--bg-elevated) 100%);
  box-shadow: 0 2px 10px -4px var(--success-soft);
}

.tri-item.is-false {
  border-color: var(--danger-border);
  background: linear-gradient(135deg, var(--danger-soft) 0%, var(--bg-elevated) 100%);
  box-shadow: 0 2px 10px -4px var(--danger-soft);
}

.tri-item.is-disabled {
  opacity: 0.55;
}

.tri-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.65rem;
  flex-wrap: wrap;
}

.tri-title-row {
  display: flex;
  align-items: center;
  gap: 0.42rem;
  flex-wrap: wrap;
  flex: 1;
  min-width: 150px;
}

.tri-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text);
  line-height: 1.35;
}

.tri-segmented {
  display: inline-flex;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 2.5px;
  gap: 2px;
  flex-shrink: 0;
}

.tri-btn {
  border: none;
  background: transparent;
  color: var(--text-faint);
  font-size: 0.74rem;
  font-weight: 600;
  font-family: var(--font-mono);
  padding: 0.24rem 0.54rem;
  border-radius: 6px;
  cursor: pointer;
  transition:
    background-color 0.15s var(--ease-std),
    color 0.15s var(--ease-std),
    box-shadow 0.15s var(--ease-std);
}

.tri-btn:first-child {
  font-family: var(--font-sans);
}

.tri-btn:hover:not(:disabled):not(.selected) {
  color: var(--text);
  background: var(--bg-hover);
}

.tri-btn.selected {
  background: var(--bg-elevated);
  color: var(--text);
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.12);
}

.tri-btn.is-opt-true {
  background: var(--success);
  color: #ffffff;
  box-shadow: 0 1px 4px rgba(5, 150, 105, 0.35);
}

.tri-btn.is-opt-false {
  background: var(--danger);
  color: #ffffff;
  box-shadow: 0 1px 4px rgba(225, 29, 72, 0.35);
}

.tri-desc {
  margin: 0;
  font-size: 0.76rem;
  color: var(--text-faint);
  line-height: 1.48;
}
</style>
