<script setup lang="ts">
import { ref } from 'vue';
import { Plus, X } from 'lucide-vue-next';

const props = defineProps<{
  modelValue: string[];
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: string[]): void;
}>();

const draft = ref('');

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
        placeholder="输入请求头名称后回车或点击添加，例如：X-Subscription-Token"
        @keydown.enter.prevent="addHeader"
      />
      <button type="button" class="btn" @click="addHeader">
        <Plus :size="15" />
        添加
      </button>
    </div>

    <div v-if="modelValue.length > 0" class="headers-chips">
      <span v-for="(header, idx) in modelValue" :key="header" class="header-chip mono">
        {{ header }}
        <button
          type="button"
          class="chip-remove"
          :aria-label="`移除 ${header}`"
          @click="removeHeader(idx)"
        >
          <X :size="13" />
        </button>
      </span>
    </div>
  </div>
</template>

<style scoped>
.headers-editor {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.headers-input-row {
  display: flex;
  gap: 0.5rem;
}

.headers-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.header-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.25rem 0.55rem;
  border-radius: 999px;
  font-size: 0.78rem;
  background: var(--primary-soft);
  color: var(--primary);
  border: 1px solid transparent;
}

.chip-remove {
  display: inline-flex;
  align-items: center;
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
  padding: 0;
}
</style>
