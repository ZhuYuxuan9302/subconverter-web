<script setup lang="ts">
import { ref } from 'vue';
import { AlertCircle, CheckCircle2, Sparkles, Upload } from 'lucide-vue-next';
import type { ParseResult } from '../types/subconverter';

const props = defineProps<{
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
    <div class="parser-header">
      <div>
        <h2 class="parser-title">
          <Upload :size="18" />
          解析现有转换 URL 到可视化配置
        </h2>
        <p class="parser-desc">
          粘贴完整 <code>/sub?...</code> 链接、相对路径或查询参数字符串，自动解码并还原所有 Wiki 参数、多条
          <code>|</code> 订阅源、单条扩展前缀（<code>tag:</code> / <code>provider:</code> /
          <code>interval:</code> / <code>proxy_direct:</code>）及未知参数。
        </p>
      </div>
      <button type="button" class="btn btn-sm" @click="loadSample">
        <Sparkles :size="14" />
        填入并解析示例 URL
      </button>
    </div>

    <div class="parser-input-row">
      <textarea
        v-model="rawInput"
        class="textarea mono parser-textarea"
        placeholder="在此粘贴现有订阅转换 URL，例如：https://subconverter.zhuyuxuan.link/sub?target=clash&url=..."
      />
      <div class="parser-btn-col">
        <button type="button" class="btn btn-primary" @click="handleParse">
          解析到表单
        </button>
        <button
          v-if="rawInput"
          type="button"
          class="btn btn-sm"
          @click="rawInput = ''"
        >
          清空输入
        </button>
      </div>
    </div>

    <div v-if="parseError" class="parse-feedback is-error">
      <AlertCircle :size="16" />
      <span>{{ parseError }}</span>
    </div>

    <div v-else-if="lastParseResult" class="parse-feedback is-success">
      <CheckCircle2 :size="16" />
      <div class="feedback-content">
        <div>
          已成功解析 <strong>{{ lastParseResult.recognizedKeys.length }}</strong> 个标准参数
          <template v-if="lastParseResult.unknownKeys.length > 0">
            、<strong>{{ lastParseResult.unknownKeys.length }}</strong> 个扩展/未知参数
          </template>
          （包含 <strong>{{ lastParseResult.state.sources.length }}</strong> 条输入源）。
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
  padding: 1rem 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.parser-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.parser-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.parser-desc {
  margin: 0.25rem 0 0;
  font-size: 0.8rem;
  color: var(--text-faint);
}

.parser-input-row {
  display: flex;
  gap: 0.65rem;
  align-items: stretch;
}

.parser-textarea {
  min-height: 68px;
  font-size: 0.82rem;
}

.parser-btn-col {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  min-width: 112px;
}

.parse-feedback {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0.65rem 0.8rem;
  border-radius: var(--radius-sm);
  font-size: 0.82rem;
}

.parse-feedback.is-error {
  background: var(--danger-soft);
  color: var(--danger);
}

.parse-feedback.is-success {
  background: var(--success-soft);
  color: var(--success);
}

.feedback-content {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.feedback-warnings {
  margin: 0.15rem 0 0;
  padding-left: 1.1rem;
  color: var(--warning);
}

@media (max-width: 680px) {
  .parser-input-row {
    flex-direction: column;
  }

  .parser-btn-col {
    flex-direction: row;
  }
}
</style>
