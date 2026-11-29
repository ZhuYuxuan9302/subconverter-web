<script setup lang="ts">
import { computed, ref } from 'vue';
import { Plus, X } from 'lucide-vue-next';

const props = defineProps<{
  modelValue: string[];
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: string[]): void;
}>();

const draft = ref('');

const totalLength = computed(() => props.modelValue.join(',').length);

function addHeader() {
  const parts = draft.value
    .split(/[\s,]+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  if (parts.length === 0) return;

  const next = [...props.modelValue];
  for (const p of parts) {
    if (!next.includes(p)) {
      next.push(p);
    }
  }
  emit('update:modelValue', next);
  draft.value = '';
}

function removeHeader(index: number) {
  emit(
    'update:modelValue',
    props.modelValue.filter((_, i) => i !== index),
  );
}
</script>

<template>
  <div class="headers-editor">
    <div class="headers-input-row">
      <input
        v-model="draft"
        type="text"
        class="input mono"
        placeholder="输入请求头名称后按回车或点击添加，例如：X-Subscription-Token（支持逗号分隔批量添加）"
        @keydown.enter.prevent="addHeader"
      />
      <button type="button" class="btn btn-soft" @click="addHeader">
        <Plus :size="15" />
        添加
      </button>
    </div>

    <div v-if="modelValue.length > 0" class="headers-chips-wrap">
      <div class="headers-chips">
        <span v-for="(header, idx) in modelValue" :key="header" class="header-chip mono">
          <span class="chip-text">{{ header }}</span>
          <button
            type="button"
            class="chip-remove"
            :aria-label="`移除 ${header}`"
            @click="removeHeader(idx)"
          >
            <X :size="12" />
          </button>
        </span>
      </div>

      <div class="headers-meta mono">
        <span :class="{ 'is-over': modelValue.length > 16 }">
          {{ modelValue.length }} / 16 项
        </span>
        <span class="meta-sep">·</span>
        <span :class="{ 'is-over': totalLength > 1024 }">
          {{ totalLength }} / 1024 字符
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.headers-editor {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.headers-input-row {
  display: flex;
  gap: 0.5rem;
}

.headers-chips-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.65rem 0.75rem;
  border-radius: var(--radius-sm);
  background: var(--bg-subtle);
  border: 1px solid var(--border);
}

.headers-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.42rem;
}

.header-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.36rem;
  padding: 0.24rem 0.45rem 0.24rem 0.62rem;
  border-radius: 999px;
  font-size: 0.76rem;
  font-weight: 500;
  background: var(--bg-elevated);
  color: var(--primary);
  border: 1px solid var(--primary-border);
  box-shadow: var(--shadow-xs);
  transition:
    border-color 0.15s var(--ease-std),
    background-color 0.15s var(--ease-std);
}

.header-chip:hover {
  border-color: var(--primary);
}

.chip-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  border: none;
  background: var(--primary-soft);
  color: var(--primary);
  cursor: pointer;
  padding: 0;
  transition:
    background-color 0.14s var(--ease-std),
    color 0.14s var(--ease-std);
}

.chip-remove:hover {
  background: var(--danger);
  color: #ffffff;
}

.headers-meta {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.72rem;
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
}

.meta-sep {
  opacity: 0.5;
}

.is-over {
  color: var(--danger);
  font-weight: 600;
}
</style>
