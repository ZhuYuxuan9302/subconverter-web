<script setup lang="ts">
import { ref } from 'vue';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ClipboardPaste,
  Globe,
  HardDrive,
  Link2,
  Plus,
  SlidersHorizontal,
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

function hasPrefixes(item: SourceItem): boolean {
  return Boolean(
    item.tag.trim() ||
      item.provider.trim() ||
      item.interval.trim() ||
      item.proxyDirect !== 'unset',
  );
}

function prefixSummary(item: SourceItem): Array<{ key: string; val: string }> {
  const list: Array<{ key: string; val: string }> = [];
  if (item.tag.trim()) list.push({ key: 'tag', val: item.tag.trim() });
  if (item.provider.trim()) list.push({ key: 'provider', val: item.provider.trim() });
  if (item.interval.trim()) list.push({ key: 'interval', val: item.interval.trim() });
  if (item.proxyDirect !== 'unset') list.push({ key: 'proxy_direct', val: item.proxyDirect });
  return list;
}

function isPrefixExpanded(item: SourceItem): boolean {
  if (expandedPrefixes.value[item.id] !== undefined) {
    return expandedPrefixes.value[item.id];
  }
  return hasPrefixes(item);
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

function sourceTypeMeta(rawUrl: string): { label: string; tone: string; kind: 'empty' | 'http' | 'node' | 'local' } {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { label: '待填写', tone: 'badge', kind: 'empty' };
  if (isRemoteHttpUrl(trimmed)) return { label: '远程 HTTP 订阅', tone: 'badge badge-info', kind: 'http' };
  if (/^[a-zA-Z0-9+.-]+:\/\//.test(trimmed)) return { label: '节点分享链接', tone: 'badge badge-success', kind: 'node' };
  return { label: '本地路径 / 其他', tone: 'badge badge-warning', kind: 'local' };
}

function setProxyDirect(index: number, val: TriState) {
  updateItem(index, { proxyDirect: val });
}
</script>

<template>
  <div class="sources-wrapper">
    <div class="sources-toolbar">
      <div class="sources-hint">
        支持多条订阅或节点分享链接（生成时自动以 <code>|</code> 连接并完整 URL 编码），可为每条输入单独配置
        <code>tag:</code> / <code>provider:</code> / <code>interval:</code> / <code>proxy_direct:</code> 前缀。
      </div>
      <div class="sources-actions">
        <button
          type="button"
          class="btn btn-sm"
          :class="{ 'btn-soft': showBatchPaste }"
          @click="showBatchPaste = !showBatchPaste"
        >
          <ClipboardPaste :size="14" />
          批量粘贴
        </button>
        <button type="button" class="btn btn-sm btn-primary" @click="addSource">
          <Plus :size="14" />
          添加输入项
        </button>
      </div>
    </div>

    <div class="batch-collapse" :class="{ open: showBatchPaste }">
      <div class="batch-collapse-inner">
        <div class="batch-box">
          <label class="field-label">
            批量导入多条订阅或节点（支持换行或 <code>|</code> 分隔，自动识别 <code>provider:</code> 等前缀）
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
            <button type="button" class="btn btn-sm btn-ghost" @click="showBatchPaste = false">
              取消
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="source-list">
      <div
        v-for="(item, idx) in modelValue"
        :key="item.id"
        class="source-card"
        :class="{ 'is-filled': item.rawUrl.trim().length > 0 }"
      >
        <div class="source-card-top">
          <div class="source-meta">
            <span class="source-index mono">{{ String(idx + 1).padStart(2, '0') }}</span>
            <span :class="sourceTypeMeta(item.rawUrl).tone">
              <Globe v-if="sourceTypeMeta(item.rawUrl).kind === 'http'" :size="11" />
              <Link2 v-else-if="sourceTypeMeta(item.rawUrl).kind === 'node'" :size="11" />
              <HardDrive v-else-if="sourceTypeMeta(item.rawUrl).kind === 'local'" :size="11" />
              {{ sourceTypeMeta(item.rawUrl).label }}
            </span>

            <div
              v-if="!isPrefixExpanded(item) && prefixSummary(item).length > 0"
              class="collapsed-prefixes"
            >
              <span
                v-for="p in prefixSummary(item)"
                :key="p.key"
                class="prefix-pill mono"
              >
                <span class="prefix-pill-key">{{ p.key }}:</span>{{ p.val }}
              </span>
            </div>
          </div>

          <div class="source-controls">
            <button
              type="button"
              class="btn btn-sm"
              :class="isPrefixExpanded(item) || hasPrefixes(item) ? 'btn-soft' : 'btn-ghost'"
              title="展开/收起单条扩展前缀"
              @click="togglePrefixes(item.id, isPrefixExpanded(item))"
            >
              <SlidersHorizontal :size="13" />
              <span>单条前缀</span>
              <ChevronDown
                :size="13"
                class="prefix-chevron"
                :class="{ rotated: isPrefixExpanded(item) }"
              />
            </button>

            <div class="source-order-group">
              <button
                type="button"
                class="btn btn-sm btn-icon btn-ghost"
                :disabled="idx === 0"
                title="上移"
                @click="moveSource(idx, -1)"
              >
                <ArrowUp :size="14" />
              </button>
              <button
                type="button"
                class="btn btn-sm btn-icon btn-ghost"
                :disabled="idx === modelValue.length - 1"
                title="下移"
                @click="moveSource(idx, 1)"
              >
                <ArrowDown :size="14" />
              </button>
            </div>

            <button
              type="button"
              class="btn btn-sm btn-icon btn-danger-ghost"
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
          class="input mono source-url-input"
          placeholder="https://example.com/sub 或 vless://... / ss://... / vmess://..."
          @input="updateItem(idx, { rawUrl: ($event.target as HTMLInputElement).value })"
        />

        <div class="prefix-collapse" :class="{ open: isPrefixExpanded(item) }">
          <div class="prefix-collapse-inner">
            <div class="prefix-grid">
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
                    :class="{
                      active: item.proxyDirect === opt,
                      'is-true': item.proxyDirect === opt && opt === 'true',
                      'is-false': item.proxyDirect === opt && opt === 'false',
                    }"
                    :disabled="getTargetInfo(target)?.supportsProxyDirect === false"
                    @click="setProxyDirect(idx, opt)"
                  >
                    {{ opt === 'unset' ? '默认' : opt }}
                  </button>
                </div>
                <span class="field-hint">仅对 Clash/ClashR 远程订阅有效（控制是否写入 proxy: DIRECT）。</span>
              </div>
            </div>
          </div>
        </div>

        <div
          v-if="serializeSourceEntry(item) && serializeSourceEntry(item) !== item.rawUrl.trim()"
          class="serialized-preview mono"
        >
          <span class="serialized-label">序列化条目</span>
          <span class="serialized-val">{{ serializeSourceEntry(item) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sources-wrapper {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.sources-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.sources-hint {
  font-size: 0.79rem;
  color: var(--text-faint);
  max-width: 620px;
  line-height: 1.5;
}

.sources-actions {
  display: flex;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.batch-collapse {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.22s var(--ease-out);
}

.batch-collapse.open {
  grid-template-rows: 1fr;
}

.batch-collapse-inner {
  overflow: hidden;
  min-height: 0;
}

.batch-box {
  padding: 0.95rem 1rem;
  background: var(--bg-subtle);
  border: 1px dashed var(--primary-border);
  border-radius: 11px;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.batch-actions {
  display: flex;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.source-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.source-card {
  padding: 0.9rem 1rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  transition:
    border-color 0.18s var(--ease-std),
    background-color 0.18s var(--ease-std),
    box-shadow 0.18s var(--ease-std);
}

.source-card:hover {
  border-color: var(--border-strong);
}

.source-card.is-filled {
  background: var(--bg-elevated);
  border-color: var(--border-strong);
  box-shadow: var(--shadow-xs);
}

.source-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.55rem;
  flex-wrap: wrap;
}

.source-meta {
  display: flex;
  align-items: center;
  gap: 0.48rem;
  flex-wrap: wrap;
}

.source-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: 22px;
  padding: 0 0.35rem;
  border-radius: 6px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  font-weight: 700;
  font-size: 0.73rem;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.source-card.is-filled .source-index {
  background: var(--primary-soft);
  border-color: var(--primary-border);
  color: var(--primary);
}

.collapsed-prefixes {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.3rem;
}

.prefix-pill {
  font-size: 0.71rem;
  padding: 0.1rem 0.42rem;
  border-radius: 5px;
  background: var(--bg-code);
  border: 1px solid var(--border);
  color: var(--text-secondary);
}

.prefix-pill-key {
  color: var(--primary);
  font-weight: 600;
}

.source-controls {
  display: flex;
  align-items: center;
  gap: 0.3rem;
}

.source-order-group {
  display: inline-flex;
  align-items: center;
  background: var(--bg-code);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 1px;
}

.source-order-group .btn-icon {
  min-width: 26px;
  min-height: 26px;
  border-radius: 6px;
}

.prefix-chevron {
  transition: transform 0.2s var(--ease-out);
}

.prefix-chevron.rotated {
  transform: rotate(180deg);
}

.source-url-input {
  font-size: 0.83rem;
}

.prefix-collapse {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.22s var(--ease-out);
}

.prefix-collapse.open {
  grid-template-rows: 1fr;
}

.prefix-collapse-inner {
  overflow: hidden;
  min-height: 0;
}

.prefix-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem;
  padding-top: 0.78rem;
  margin-top: 0.15rem;
  border-top: 1px dashed var(--border);
}

.inline-tri {
  display: inline-flex;
  width: 100%;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  border-radius: 9px;
  padding: 3px;
  gap: 3px;
}

.tri-chip {
  flex: 1;
  padding: 0.4rem 0.5rem;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--text-faint);
  font-size: 0.78rem;
  font-weight: 600;
  font-family: var(--font-mono);
  cursor: pointer;
  transition:
    background-color 0.15s var(--ease-std),
    color 0.15s var(--ease-std),
    box-shadow 0.15s var(--ease-std);
}

.tri-chip:first-child {
  font-family: var(--font-sans);
}

.tri-chip:hover:not(:disabled):not(.active) {
  color: var(--text);
  background: var(--bg-hover);
}

.tri-chip.active {
  background: var(--bg-elevated);
  color: var(--text);
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.12);
}

.tri-chip.is-true {
  background: var(--success);
  color: #ffffff;
}

.tri-chip.is-false {
  background: var(--danger);
  color: #ffffff;
}

.tri-chip:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.serialized-preview {
  display: flex;
  align-items: baseline;
  gap: 0.55rem;
  font-size: 0.74rem;
  color: var(--text-muted);
  background: var(--bg-code);
  border: 1px solid var(--border);
  padding: 0.45rem 0.68rem;
  border-radius: 8px;
  word-break: break-all;
}

.serialized-label {
  font-family: var(--font-sans);
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--primary);
  background: var(--primary-soft);
  padding: 0.08rem 0.42rem;
  border-radius: 5px;
  flex-shrink: 0;
}

.serialized-val {
  color: var(--text-secondary);
}

@media (max-width: 720px) {
  .prefix-grid {
    grid-template-columns: 1fr;
  }
}
</style>
