<script setup lang="ts">
import { ref } from 'vue';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Link2,
  Plus,
  Trash2,
} from 'lucide-vue-next';
import { createEmptySource, getTargetInfo } from '../data/wikiSpec';
import type { SourceItem, TriState } from '../types/subconverter';
import { isRemoteHttpUrl, parseSourceEntry, serializeSourceEntry } from '../utils/urlCodec';

const props = defineProps<{
  modelValue: SourceItem[];
  target: string;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: SourceItem[]): void;
}>();

const showBatchPaste = ref(false);
const batchText = ref('');
const expandedPrefixes = ref<Record<string, boolean>>({});

function isPrefixExpanded(item: SourceItem): boolean {
  if (expandedPrefixes.value[item.id] !== undefined) {
    return expandedPrefixes.value[item.id];
  }
  return Boolean(
    item.tag.trim() ||
      item.provider.trim() ||
      item.interval.trim() ||
      item.proxyDirect !== 'unset',
  );
}

function togglePrefixes(id: string, currentlyOpen: boolean) {
  expandedPrefixes.value[id] = !currentlyOpen;
}

function updateItem(index: number, patch: Partial<SourceItem>) {
  const next = props.modelValue.map((item, i) => (i === index ? { ...item, ...patch } : item));
  emit('update:modelValue', next);
}

function addSource() {
  const created = createEmptySource('');
  emit('update:modelValue', [...props.modelValue, created]);
}

function removeSource(index: number) {
  if (props.modelValue.length <= 1) {
    emit('update:modelValue', [createEmptySource('')]);
    return;
  }
  emit(
    'update:modelValue',
    props.modelValue.filter((_, i) => i !== index),
  );
}

function moveSource(index: number, dir: -1 | 1) {
  const targetIndex = index + dir;
  if (targetIndex < 0 || targetIndex >= props.modelValue.length) return;
  const copy = [...props.modelValue];
  const [item] = copy.splice(index, 1);
  copy.splice(targetIndex, 0, item);
  emit('update:modelValue', copy);
}

function importBatch(mode: 'append' | 'replace') {
  const rawLines = batchText.value
    .split(/\r?\n|\|/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (rawLines.length === 0) return;

  const parsed = rawLines.map(parseSourceEntry);
  if (mode === 'replace') {
    emit('update:modelValue', parsed);
  } else {
    const existing = props.modelValue.filter((s) => s.rawUrl.trim().length > 0);
    emit('update:modelValue', [...existing, ...parsed]);
  }
  batchText.value = '';
  showBatchPaste.value = false;
}

function sourceTypeBadge(rawUrl: string): { label: string; tone: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { label: '空条目', tone: 'badge' };
  if (isRemoteHttpUrl(trimmed)) return { label: '远程 HTTP 订阅', tone: 'badge badge-info' };
  if (/^[a-zA-Z0-9+.-]+:\/\//.test(trimmed)) return { label: '节点分享链接', tone: 'badge badge-success' };
  return { label: '本地路径 / 其他输入', tone: 'badge badge-warning' };
}

function setProxyDirect(index: number, val: TriState) {
  updateItem(index, { proxyDirect: val });
}
</script>

<template>
  <div class="sources-wrapper">
    <div class="sources-toolbar">
      <div class="sources-hint">
        支持多个订阅链接或节点链接（生成时自动以 <code>|</code> 连接并完整 URL 编码），可为每条输入单独配置
        <code>tag:</code> / <code>provider:</code> / <code>interval:</code> / <code>proxy_direct:</code> 前缀。
      </div>
      <div class="sources-actions">
        <button type="button" class="btn btn-sm" @click="showBatchPaste = !showBatchPaste">
          <ClipboardPaste :size="14" />
          批量粘贴
        </button>
        <button type="button" class="btn btn-sm btn-primary" @click="addSource">
          <Plus :size="14" />
          添加输入项
        </button>
      </div>
    </div>

    <div v-if="showBatchPaste" class="batch-box">
      <label class="field-label">
        批量粘贴多条订阅或节点（支持换行或 <code>|</code> 分隔，也可带 <code>provider:</code> 等前缀）
      </label>
      <textarea
        v-model="batchText"
        class="textarea mono"
        placeholder="provider:HK,interval:21600,https://a.example/sub&#10;tag:机场B,https://b.example/sub&#10;vless://..."
      />
      <div class="batch-actions">
        <button type="button" class="btn btn-sm btn-primary" @click="importBatch('append')">
          追加到列表
        </button>
        <button type="button" class="btn btn-sm" @click="importBatch('replace')">
          替换当前列表
        </button>
        <button type="button" class="btn btn-sm" @click="showBatchPaste = false">取消</button>
      </div>
    </div>

    <div class="source-list">
      <div v-for="(item, idx) in modelValue" :key="item.id" class="source-card">
        <div class="source-card-top">
          <div class="source-meta">
            <span class="source-index">#{{ idx + 1 }}</span>
            <span :class="sourceTypeBadge(item.rawUrl).tone">
              <Link2 :size="11" />
              {{ sourceTypeBadge(item.rawUrl).label }}
            </span>
          </div>
          <div class="source-controls">
            <button
              type="button"
              class="btn btn-sm"
              title="展开/收起单条扩展前缀"
              @click="togglePrefixes(item.id, isPrefixExpanded(item))"
            >
              <ChevronUp v-if="isPrefixExpanded(item)" :size="14" />
              <ChevronDown v-else :size="14" />
              单条前缀
            </button>
            <button
              type="button"
              class="btn btn-sm"
              :disabled="idx === 0"
              title="上移"
              @click="moveSource(idx, -1)"
            >
              <ArrowUp :size="14" />
            </button>
            <button
              type="button"
              class="btn btn-sm"
              :disabled="idx === modelValue.length - 1"
              title="下移"
              @click="moveSource(idx, 1)"
            >
              <ArrowDown :size="14" />
            </button>
            <button
              type="button"
              class="btn btn-sm btn-danger-ghost"
              title="删除此输入"
              @click="removeSource(idx)"
            >
              <Trash2 :size="14" />
            </button>
          </div>
        </div>

        <input
          :value="item.rawUrl"
          type="text"
          class="input mono"
          placeholder="https://example.com/sub 或 vless://... / ss://... / vmess://..."
          @input="updateItem(idx, { rawUrl: ($event.target as HTMLInputElement).value })"
        />

        <div v-if="isPrefixExpanded(item)" class="prefix-grid">
          <div class="field-block">
            <label class="field-label">
              来源标签 <code class="field-code">tag:</code>
            </label>
            <input
              :value="item.tag"
              type="text"
              class="input"
              placeholder="例如：机场A"
              @input="updateItem(idx, { tag: ($event.target as HTMLInputElement).value })"
            />
            <span class="field-hint">用于标识输入来源并与策略组关联（非 Provider 文件名）。</span>
          </div>

          <div class="field-block">
            <label class="field-label">
              Provider 名称 <code class="field-code">provider:</code>
            </label>
            <input
              :value="item.provider"
              type="text"
              class="input"
              placeholder="例如：HK"
              @input="updateItem(idx, { provider: ($event.target as HTMLInputElement).value })"
            />
            <span class="field-hint">
              适用于 Clash / ClashR / QuanX / Surge / Surfboard / Loon / Stash。
            </span>
          </div>

          <div class="field-block">
            <label class="field-label">
              更新间隔（秒）<code class="field-code">interval:</code>
            </label>
            <input
              :value="item.interval"
              type="text"
              inputmode="numeric"
              class="input mono"
              placeholder="例如：21600"
              @input="updateItem(idx, { interval: ($event.target as HTMLInputElement).value })"
            />
            <span class="field-hint">
              Clash/QuanX 可用，Surge/Stash 仅正数；Surfboard/Loon/节点链接不支持。
            </span>
          </div>

          <div class="field-block">
            <label class="field-label">
              Mihomo 直连拉取 <code class="field-code">proxy_direct:</code>
            </label>
            <div class="inline-tri">
              <button
                v-for="opt in (['unset', 'true', 'false'] as const)"
                :key="opt"
                type="button"
                class="tri-chip"
                :class="{ active: item.proxyDirect === opt }"
                :disabled="getTargetInfo(target)?.supportsProxyDirect === false"
                @click="setProxyDirect(idx, opt)"
              >
                {{ opt === 'unset' ? '默认' : opt }}
              </button>
            </div>
            <span class="field-hint">仅对 Clash/ClashR 远程订阅有效（控制是否写入 proxy: DIRECT）。</span>
          </div>
        </div>

        <div
          v-if="serializeSourceEntry(item) && serializeSourceEntry(item) !== item.rawUrl.trim()"
          class="serialized-preview mono"
        >
          完整条目：{{ serializeSourceEntry(item) }}
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sources-wrapper {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.sources-toolbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.sources-hint {
  font-size: 0.8rem;
  color: var(--text-faint);
  max-width: 650px;
}

.sources-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.batch-box {
  padding: 0.85rem;
  background: var(--bg-subtle);
  border: 1px dashed var(--border-strong);
  border-radius: var(--radius-sm);
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.batch-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.source-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.source-card {
  padding: 0.85rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.source-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.source-meta {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.source-index {
  font-weight: 700;
  font-size: 0.85rem;
  color: var(--text-muted);
}

.source-controls {
  display: flex;
  align-items: center;
  gap: 0.3rem;
}

.prefix-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
  padding-top: 0.5rem;
  border-top: 1px solid var(--border);
}

.inline-tri {
  display: flex;
  gap: 0.35rem;
}

.tri-chip {
  flex: 1;
  padding: 0.42rem 0.5rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.tri-chip.active {
  border-color: var(--primary);
  background: var(--primary-soft);
  color: var(--primary);
}

.tri-chip:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.serialized-preview {
  font-size: 0.76rem;
  color: var(--text-muted);
  background: var(--bg-code);
  padding: 0.4rem 0.6rem;
  border-radius: 6px;
  word-break: break-all;
}

@media (max-width: 720px) {
  .prefix-grid {
    grid-template-columns: 1fr;
  }
}
</style>
