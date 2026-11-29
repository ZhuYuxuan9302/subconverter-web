<script setup lang="ts">
import { ref } from 'vue';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Wand2,
  X,
} from 'lucide-vue-next';
import type { ParseResult } from '../types/subconverter';

defineProps<{
  lastParseResult: ParseResult | null;
  parseError: string;
}>();

const emit = defineEmits<{
  (e: 'parse', rawInput: string): void;
}>();

const rawInput = ref('');

const SAMPLE_URL =
  'https://subconverter.zhuyuxuan.link/sub?target=clash&url=provider%3AHK%2Cinterval%3A21600%2Cproxy_direct%3Afalse%2Chttps%3A%2F%2Fexample.com%2Fsub1%7Ctag%3A%E6%9C%BA%E5%9C%BAB%2Chttps%3A%2F%2Fexample.com%2Fsub2&include=%E9%A6%99%E6%B8%AF%7C%E6%96%B0%E5%8A%A0%E5%9D%A1&exclude=%E8%BF%87%E6%9C%9F&emoji=true&udp=true&expand=false';

function handleParse() {
  emit('parse', rawInput.value);
}

function loadSample() {
  rawInput.value = SAMPLE_URL;
  emit('parse', SAMPLE_URL);
}
</script>

<template>
  <section class="card parser-panel">
    <div class="parser-accent-bar" aria-hidden="true" />

    <div class="parser-header">
      <div class="parser-title-group">
        <div class="parser-icon">
          <Wand2 :size="17" />
        </div>
        <div>
          <h2 class="parser-title">反向解析现有转换 URL</h2>
          <p class="parser-desc">
            粘贴完整 <code>/sub?...</code> 链接、相对路径或查询参数串，自动还原所有 Wiki 参数、多条
            <code>|</code> 订阅源、单条扩展前缀与未知参数。
          </p>
        </div>
      </div>

      <button type="button" class="btn btn-sm btn-soft" @click="loadSample">
        <Sparkles :size="14" />
        加载示例 URL
      </button>
    </div>

    <div class="parser-input-row">
      <div class="parser-textarea-wrap">
        <textarea
          v-model="rawInput"
          class="textarea mono parser-textarea"
          rows="2"
          placeholder="粘贴现有订阅转换 URL，例如：https://subconverter.zhuyuxuan.link/sub?target=clash&url=..."
          @keydown.ctrl.enter.prevent="handleParse"
          @keydown.meta.enter.prevent="handleParse"
        />
        <button
          v-if="rawInput"
          type="button"
          class="parser-clear-btn"
          title="清空输入"
          aria-label="清空输入"
          @click="rawInput = ''"
        >
          <X :size="14" />
        </button>
      </div>

      <div class="parser-btn-col">
        <button type="button" class="btn btn-primary parser-submit-btn" @click="handleParse">
          <span>解析到表单</span>
          <ArrowRight :size="15" />
        </button>
        <span class="parser-shortcut-hint">
          <kbd class="kbd">Ctrl</kbd> + <kbd class="kbd">Enter</kbd>
        </span>
      </div>
    </div>

    <div v-if="parseError" class="parse-feedback is-error" role="alert">
      <AlertCircle :size="16" class="feedback-icon" />
      <span>{{ parseError }}</span>
    </div>

    <div v-else-if="lastParseResult" class="parse-feedback is-success" role="status">
      <CheckCircle2 :size="16" class="feedback-icon" />
      <div class="feedback-content">
        <div>
          已成功还原 <strong>{{ lastParseResult.recognizedKeys.length }}</strong> 个标准参数
          <template v-if="lastParseResult.unknownKeys.length > 0">
            、<strong>{{ lastParseResult.unknownKeys.length }}</strong> 个扩展/未知参数
          </template>
          ，共 <strong>{{ lastParseResult.state.sources.length }}</strong> 条输入源。
        </div>
        <ul v-if="lastParseResult.warnings.length > 0" class="feedback-warnings">
          <li v-for="(w, i) in lastParseResult.warnings" :key="i">{{ w }}</li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
.parser-panel {
  position: relative;
  overflow: hidden;
  padding: 1.05rem 1.25rem 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.parser-accent-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2.5px;
  background: linear-gradient(90deg, var(--primary) 0%, var(--primary-end) 55%, transparent 100%);
  opacity: 0.85;
}

.parser-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  flex-wrap: wrap;
}

.parser-title-group {
  display: flex;
  align-items: flex-start;
  gap: 0.8rem;
  min-width: 0;
  flex: 1;
}

.parser-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--primary-soft);
  border: 1px solid var(--primary-border);
  color: var(--primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.parser-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 0.98rem;
  font-weight: 700;
  color: var(--text);
  letter-spacing: -0.01em;
}

.parser-desc {
  margin: 0.2rem 0 0;
  font-size: 0.79rem;
  color: var(--text-faint);
  line-height: 1.48;
}

.parser-input-row {
  display: flex;
  gap: 0.7rem;
  align-items: stretch;
}

.parser-textarea-wrap {
  position: relative;
  flex: 1;
  min-width: 0;
}

.parser-textarea {
  min-height: 62px;
  padding-right: 2.2rem;
  font-size: 0.81rem;
  line-height: 1.5;
}

.parser-clear-btn {
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: none;
  background: var(--bg-subtle);
  color: var(--text-faint);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    background-color 0.14s var(--ease-std),
    color 0.14s var(--ease-std);
}

.parser-clear-btn:hover {
  background: var(--bg-hover);
  color: var(--text);
}

.parser-btn-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-width: 126px;
}

.parser-submit-btn {
  width: 100%;
  flex: 1;
}

.parser-shortcut-hint {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  font-size: 0.68rem;
  color: var(--text-faint);
}

.parse-feedback {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  padding: 0.68rem 0.88rem;
  border-radius: 10px;
  font-size: 0.81rem;
  line-height: 1.48;
  border: 1px solid transparent;
}

.feedback-icon {
  flex-shrink: 0;
  margin-top: 2px;
}

.parse-feedback.is-error {
  background: var(--danger-soft);
  border-color: var(--danger-border);
  color: var(--danger);
}

.parse-feedback.is-success {
  background: var(--success-soft);
  border-color: var(--success-border);
  color: var(--success);
}

.feedback-content {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.feedback-warnings {
  margin: 0.2rem 0 0;
  padding-left: 1.1rem;
  color: var(--warning);
}

@media (max-width: 680px) {
  .parser-panel {
    padding: 0.95rem 1rem;
  }

  .parser-input-row {
    flex-direction: column;
  }

  .parser-btn-col {
    width: 100%;
  }

  .parser-shortcut-hint {
    display: none;
  }
}
</style>
