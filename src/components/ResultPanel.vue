<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import QRCode from 'qrcode';
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Info,
  ListChecks,
  Loader2,
  QrCode,
  Server,
  ShieldAlert,
  Stethoscope,
  Terminal,
  X,
} from 'lucide-vue-next';
import { KNOWN_QUERY_KEYS, getTargetInfo } from '../data/wikiSpec';
import type { SubConfigState, ValidationIssue } from '../types/subconverter';
import { buildSubUrl, normalizeBackendUrl, serializeAllSources } from '../utils/urlCodec';

const props = defineProps<{
  state: SubConfigState;
  issues: ValidationIssue[];
}>();

const emit = defineEmits<{
  (e: 'notify', message: string): void;
}>();

const copiedType = ref<'' | 'sub' | 'explain' | 'probe'>('');
const showQr = ref(false);
const qrDataUrl = ref('');

const loadingProbe = ref(false);
const activeProbeMode = ref<'' | 'explain' | 'version' | 'healthz'>('');
const probeTitle = ref('');
const probeResult = ref('');
const probeError = ref('');

const generatedUrl = computed(() => buildSubUrl(props.state));
const explainUrl = computed(() => buildSubUrl(props.state, { forceExplain: true }));
const inspectUrl = computed(() => {
  const base = normalizeBackendUrl(props.state.backendUrl);
  return `${base}/inspect`;
});

const targetInfo = computed(() => getTargetInfo(props.state.target));

const errorCount = computed(() => props.issues.filter((i) => i.level === 'error').length);
const warningCount = computed(() => props.issues.filter((i) => i.level === 'warning').length);
const infoCount = computed(() => props.issues.filter((i) => i.level === 'info').length);

const urlSegments = computed(() => {
  const raw = generatedUrl.value;
  const qIndex = raw.indexOf('?');
  if (qIndex === -1) {
    return { base: raw, pairs: [] as Array<{ key: string; eq: boolean; value: string }> };
  }
  const base = raw.slice(0, qIndex);
  const query = raw.slice(qIndex + 1);
  const pairs = query
    .split('&')
    .filter((seg) => seg.length > 0)
    .map((seg) => {
      const eqIdx = seg.indexOf('=');
      if (eqIdx === -1) return { key: seg, eq: false, value: '' };
      return {
        key: seg.slice(0, eqIdx),
        eq: true,
        value: seg.slice(eqIdx + 1),
      };
    });
  return { base, pairs };
});

const activeSummary = computed(() => {
  const items: Array<{ key: string; value: string }> = [];
  if (props.state.target) items.push({ key: 'target', value: props.state.target });
  const joinedUrl = serializeAllSources(props.state.sources);
  if (joinedUrl) items.push({ key: 'url', value: joinedUrl });

  const s = props.state;
  const stringMap: Record<string, string> = {
    config: s.config,
    group: s.group,
    filename: s.filename,
    ver: s.ver,
    interval: s.interval,
    dev_id: s.dev_id ? '•••••• (已填写)' : '',
    upload_path: s.upload_path ? '•••••• (已填写)' : '',
    include: s.include,
    exclude: s.exclude,
    rename: s.rename,
  };
  for (const k of KNOWN_QUERY_KEYS) {
    if (k === 'target' || k === 'url') continue;
    if (k in stringMap && stringMap[k].trim()) {
      items.push({ key: k, value: stringMap[k].trim() });
    } else if (k === 'provider_headers' && s.provider_headers.length > 0) {
      items.push({ key: k, value: s.provider_headers.join(',') });
    } else {
      const val = (s as unknown as Record<string, unknown>)[k];
      if (val === 'true' || val === 'false') {
        items.push({ key: k, value: val });
      }
    }
  }
  for (const cp of s.customParams) {
    if (cp.key.trim()) {
      items.push({ key: cp.key.trim(), value: cp.value });
    }
  }
  return items;
});

watch(
  [showQr, generatedUrl],
  async ([visible, url]) => {
    if (!visible) return;
    try {
      qrDataUrl.value = await QRCode.toDataURL(url, {
        width: 224,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
    } catch {
      qrDataUrl.value = '';
    }
  },
  { immediate: true },
);

async function copyText(text: string, type: 'sub' | 'explain' | 'probe') {
  try {
    await navigator.clipboard.writeText(text);
    copiedType.value = type;
    emit(
      'notify',
      type === 'sub'
        ? '已复制订阅链接到剪贴板'
        : type === 'explain'
          ? '已复制 explain 诊断链接'
          : '已复制诊断响应内容',
    );
    setTimeout(() => {
      if (copiedType.value === type) copiedType.value = '';
    }, 1800);
  } catch {
    window.prompt('请手动复制链接：', text);
  }
}

function clearProbe() {
  probeTitle.value = '';
  probeResult.value = '';
  probeError.value = '';
}

async function runBackendProbe(mode: 'explain' | 'version' | 'healthz') {
  loadingProbe.value = true;
  activeProbeMode.value = mode;
  probeError.value = '';
  probeResult.value = '';
  const base = normalizeBackendUrl(props.state.backendUrl);
  const endpoint =
    mode === 'explain'
      ? explainUrl.value
      : mode === 'version'
        ? `${base}/version`
        : `${base}/healthz`;
  probeTitle.value =
    mode === 'explain'
      ? 'GET /sub?explain=true 诊断报告'
      : mode === 'version'
        ? 'GET /version 服务版本信息'
        : 'GET /healthz 存活检查';

  try {
    const resp = await fetch(endpoint);
    const reqId = resp.headers.get('x-request-id');
    const text = await resp.text();
    let formatted = text;
    try {
      formatted = JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      // plain text or HTML
    }
    const headerNote = reqId
      ? `HTTP ${resp.status} | X-Request-ID: ${reqId}\n\n`
      : `HTTP ${resp.status}\n\n`;
    probeResult.value = headerNote + formatted;
  } catch (err) {
    probeError.value =
      `浏览器请求失败（通常是目标后端未开启 CORS 跨域头或网络不可达）：${
        err instanceof Error ? err.message : String(err)
      }。你可以直接点击上方「打开诊断链接」或访问 ${inspectUrl.value}。`;
  } finally {
    loadingProbe.value = false;
    activeProbeMode.value = '';
  }
}
</script>

<template>
  <aside class="result-sidebar">
    <!-- Primary Live Output Studio Card -->
    <div class="card result-card">
      <div class="result-head">
        <div class="result-head-left">
          <span
            class="status-beacon"
            :class="errorCount > 0 ? 'is-error' : warningCount > 0 ? 'is-warning' : 'is-ok'"
            aria-hidden="true"
          />
          <h2 class="result-title">实时订阅链接</h2>
        </div>

        <span
          class="badge"
          :class="errorCount > 0 ? 'badge-danger' : warningCount > 0 ? 'badge-warning' : 'badge-success'"
        >
          <template v-if="errorCount > 0">{{ errorCount }} 项错误</template>
          <template v-else-if="warningCount > 0">{{ warningCount }} 项提示</template>
          <template v-else>校验通过</template>
        </span>
      </div>

      <!-- Target Metadata Summary -->
      <div v-if="targetInfo" class="target-summary">
        <div class="target-summary-row">
          <span class="meta-key">输出格式</span>
          <strong class="meta-val">{{ targetInfo.outputFormat }}</strong>
        </div>
        <div class="target-summary-row">
          <span class="meta-key">远程订阅</span>
          <strong class="meta-val">{{ targetInfo.remoteSubMode }}</strong>
        </div>
        <div class="target-summary-row">
          <span class="meta-key">解析路径</span>
          <strong class="meta-val">{{ targetInfo.parserPath }}</strong>
        </div>
      </div>

      <!-- Syntax-highlighted URL Terminal -->
      <div class="url-terminal">
        <div class="url-terminal-bar">
          <div class="url-terminal-meta">
            <span class="method-pill mono">GET</span>
            <span class="url-len mono">{{ generatedUrl.length }} 字符</span>
          </div>
          <button
            type="button"
            class="terminal-copy-mini"
            title="快速复制完整链接"
            @click="copyText(generatedUrl, 'sub')"
          >
            <Check v-if="copiedType === 'sub'" :size="13" />
            <Copy v-else :size="13" />
            <span>{{ copiedType === 'sub' ? '已复制' : '复制' }}</span>
          </button>
        </div>

        <div class="url-preview-box mono" tabindex="0"><span class="tok-base">{{ urlSegments.base }}</span><template v-if="urlSegments.pairs.length > 0"><span class="tok-punct">?</span><template v-for="(pair, idx) in urlSegments.pairs" :key="`${pair.key}-${idx}`"><span v-if="idx > 0" class="tok-punct">&amp;</span><span class="tok-key">{{ pair.key }}</span><span v-if="pair.eq" class="tok-punct">=</span><span class="tok-val">{{ pair.value }}</span></template></template></div>
      </div>

      <!-- Primary + Secondary Actions -->
      <div class="action-stack">
        <button
          type="button"
          class="btn btn-primary copy-main-btn"
          :class="{ 'is-copied': copiedType === 'sub' }"
          @click="copyText(generatedUrl, 'sub')"
        >
          <Check v-if="copiedType === 'sub'" :size="16" />
          <Copy v-else :size="16" />
          {{ copiedType === 'sub' ? '已复制到剪贴板' : '复制订阅链接' }}
        </button>

        <div class="secondary-action-grid">
          <button
            type="button"
            class="btn btn-sm"
            :class="{ 'btn-soft': copiedType === 'explain' }"
            @click="copyText(explainUrl, 'explain')"
          >
            <Check v-if="copiedType === 'explain'" :size="14" />
            <Stethoscope v-else :size="14" />
            {{ copiedType === 'explain' ? '已复制诊断' : '诊断链接' }}
          </button>

          <button
            type="button"
            class="btn btn-sm"
            :class="{ 'btn-soft': showQr }"
            @click="showQr = !showQr"
          >
            <QrCode :size="14" />
            {{ showQr ? '隐藏码' : '二维码' }}
          </button>

          <a :href="generatedUrl" target="_blank" rel="noopener noreferrer" class="btn btn-sm">
            <ExternalLink :size="14" />
            打开链接
          </a>
        </div>
      </div>

      <!-- QR Code Drawer -->
      <div class="qr-collapse" :class="{ open: showQr }">
        <div class="qr-collapse-inner">
          <div class="qr-box">
            <div class="qr-frame">
              <img v-if="qrDataUrl" :src="qrDataUrl" alt="订阅链接二维码" class="qr-img" />
            </div>
            <p class="field-hint qr-caption">客户端扫码即可导入当前生成的订阅转换链接</p>
            <a
              v-if="qrDataUrl"
              :href="qrDataUrl"
              download="subconverter-subscription-qr.png"
              class="btn btn-sm btn-ghost"
            >
              <Download :size="13" />
              保存二维码 PNG
            </a>
          </div>
        </div>
      </div>

      <!-- Backend Diagnostics Console -->
      <div class="probe-section">
        <div class="probe-header">
          <span class="probe-label">
            <Terminal :size="14" />
            后端调试与诊断
          </span>
          <a :href="inspectUrl" target="_blank" rel="noopener noreferrer" class="probe-link">
            打开 /inspect ↗
          </a>
        </div>

        <div class="probe-btns">
          <button
            type="button"
            class="btn btn-sm"
            :disabled="loadingProbe"
            @click="runBackendProbe('explain')"
          >
            <Loader2 v-if="loadingProbe && activeProbeMode === 'explain'" :size="13" class="spin" />
            <Stethoscope v-else :size="13" />
            explain 诊断
          </button>
          <button
            type="button"
            class="btn btn-sm"
            :disabled="loadingProbe"
            @click="runBackendProbe('version')"
          >
            <Loader2 v-if="loadingProbe && activeProbeMode === 'version'" :size="13" class="spin" />
            <Server v-else :size="13" />
            /version
          </button>
          <button
            type="button"
            class="btn btn-sm"
            :disabled="loadingProbe"
            @click="runBackendProbe('healthz')"
          >
            <Loader2 v-if="loadingProbe && activeProbeMode === 'healthz'" :size="13" class="spin" />
            <Activity v-else :size="13" />
            /healthz
          </button>
        </div>

        <div v-if="probeError" class="probe-error">
          {{ probeError }}
        </div>

        <div v-if="probeResult" class="probe-output-wrap">
          <div class="probe-output-bar">
            <span class="probe-output-title">{{ probeTitle }}</span>
            <div class="probe-output-actions">
              <button
                type="button"
                class="probe-mini-btn"
                title="复制响应"
                @click="copyText(probeResult, 'probe')"
              >
                <Check v-if="copiedType === 'probe'" :size="12" />
                <Copy v-else :size="12" />
              </button>
              <button
                type="button"
                class="probe-mini-btn"
                title="关闭输出"
                @click="clearProbe"
              >
                <X :size="12" />
              </button>
            </div>
          </div>
          <pre class="probe-output mono">{{ probeResult }}</pre>
        </div>
      </div>
    </div>

    <!-- Validation Issues Card -->
    <div v-if="issues.length > 0" class="card issues-card">
      <div class="subpanel-head">
        <h3 class="subpanel-title">校验与兼容性提示</h3>
        <div class="issue-counters">
          <span v-if="errorCount > 0" class="badge badge-danger">{{ errorCount }} 错误</span>
          <span v-if="warningCount > 0" class="badge badge-warning">{{ warningCount }} 警告</span>
          <span v-if="infoCount > 0" class="badge badge-info">{{ infoCount }} 说明</span>
        </div>
      </div>

      <ul class="issues-list">
        <li
          v-for="(issue, idx) in issues"
          :key="idx"
          class="issue-item"
          :class="`is-${issue.level}`"
        >
          <ShieldAlert v-if="issue.level === 'error'" :size="15" class="issue-icon" />
          <AlertTriangle v-else-if="issue.level === 'warning'" :size="15" class="issue-icon" />
          <Info v-else :size="15" class="issue-icon" />
          <span>{{ issue.message }}</span>
        </li>
      </ul>
    </div>

    <!-- Active Parameters Inspector -->
    <div class="card summary-card">
      <div class="subpanel-head">
        <h3 class="subpanel-title">
          <ListChecks :size="15" />
          已启用参数清单
        </h3>
        <span class="badge badge-primary">{{ activeSummary.length }} 项</span>
      </div>

      <div v-if="activeSummary.length === 0" class="summary-empty">暂无显式设置的参数</div>
      <div v-else class="summary-table">
        <div v-for="row in activeSummary" :key="row.key" class="summary-row">
          <code class="field-code">{{ row.key }}</code>
          <span class="summary-val mono">{{ row.value }}</span>
        </div>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.result-sidebar {
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
  position: sticky;
  top: 5.2rem;
}

.result-card,
.issues-card,
.summary-card {
  padding: 1.1rem 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.result-head-left {
  display: flex;
  align-items: center;
  gap: 0.52rem;
}

.status-beacon {
  width: 9px;
  height: 9px;
  border-radius: 999px;
  flex-shrink: 0;
}

.status-beacon.is-ok {
  background: var(--success);
  box-shadow: 0 0 0 3px var(--success-soft);
}

.status-beacon.is-warning {
  background: var(--warning);
  box-shadow: 0 0 0 3px var(--warning-soft);
}

.status-beacon.is-error {
  background: var(--danger);
  box-shadow: 0 0 0 3px var(--danger-soft);
}

.result-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 0.98rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.target-summary {
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 0.62rem 0.78rem;
  display: flex;
  flex-direction: column;
  gap: 0.42rem;
  font-size: 0.77rem;
}

.target-summary-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
}

.target-summary-row + .target-summary-row {
  padding-top: 0.38rem;
  border-top: 1px solid var(--border-subtle);
}

.meta-key {
  color: var(--text-faint);
  flex-shrink: 0;
}

.meta-val {
  color: var(--text);
  font-weight: 600;
  text-align: right;
  line-height: 1.38;
}

/* Syntax-highlighted URL Showcase */
.url-terminal {
  border-radius: 11px;
  overflow: hidden;
  background: var(--code-surface);
  border: 1px solid var(--code-border);
  box-shadow: var(--shadow-xs);
}

.url-terminal-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.45rem 0.72rem;
  background: var(--code-header);
  border-bottom: 1px solid var(--code-border);
}

.url-terminal-meta {
  display: flex;
  align-items: center;
  gap: 0.48rem;
}

.method-pill {
  font-size: 0.66rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  padding: 0.1rem 0.42rem;
  border-radius: 5px;
  background: var(--method-bg);
  color: var(--method-text);
  border: 1px solid var(--method-border);
}

.url-len {
  font-size: 0.7rem;
  color: var(--code-muted);
  font-variant-numeric: tabular-nums;
}

.terminal-copy-mini {
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
  border: 1px solid var(--code-border);
  background: var(--code-btn-bg);
  color: var(--code-btn-text);
  font-size: 0.7rem;
  font-weight: 500;
  padding: 0.18rem 0.5rem;
  border-radius: 6px;
  cursor: pointer;
  transition:
    background-color 0.14s var(--ease-std),
    color 0.14s var(--ease-std),
    border-color 0.14s var(--ease-std);
}

.terminal-copy-mini:hover {
  background: var(--code-btn-hover);
  border-color: var(--border-strong);
  color: var(--text);
}

.url-preview-box {
  padding: 0.72rem 0.8rem;
  font-size: 0.75rem;
  line-height: 1.58;
  max-height: 168px;
  overflow-y: auto;
  word-break: break-all;
  user-select: all;
  color: var(--code-text);
}

.url-preview-box:focus {
  outline: none;
}

.tok-base {
  color: var(--tok-base);
}

.tok-punct {
  color: var(--tok-punct);
}

.tok-key {
  color: var(--tok-key);
  font-weight: 600;
}

.tok-val {
  color: var(--tok-val);
}

/* Action Controls */
.action-stack {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.copy-main-btn {
  width: 100%;
  padding: 0.62rem 1rem;
  font-size: 0.87rem;
}

.copy-main-btn.is-copied {
  background: linear-gradient(135deg, #059669 0%, #10b981 100%);
  box-shadow: 0 4px 14px -2px rgba(16, 185, 129, 0.4);
}

.secondary-action-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.42rem;
}

/* QR Drawer */
.qr-collapse {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.24s var(--ease-out);
}

.qr-collapse.open {
  grid-template-rows: 1fr;
}

.qr-collapse-inner {
  overflow: hidden;
  min-height: 0;
}

.qr-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.55rem;
  padding: 0.95rem 0.8rem;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  border-radius: 11px;
}

.qr-frame {
  padding: 0.5rem;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.1);
  display: inline-flex;
}

.qr-img {
  display: block;
  width: 196px;
  height: 196px;
  border-radius: 6px;
}

.qr-caption {
  margin: 0;
  text-align: center;
}

/* Backend Probe Section */
.probe-section {
  border-top: 1px solid var(--border-subtle);
  padding-top: 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.probe-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.8rem;
}

.probe-label {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  font-weight: 600;
  color: var(--text);
}

.probe-link {
  font-size: 0.75rem;
  font-weight: 500;
}

.probe-btns {
  display: grid;
  grid-template-columns: 1.35fr 1fr 1fr;
  gap: 0.4rem;
}

.spin {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.probe-error {
  font-size: 0.77rem;
  line-height: 1.48;
  color: var(--warning);
  background: var(--warning-soft);
  border: 1px solid var(--warning-border);
  padding: 0.6rem 0.75rem;
  border-radius: 9px;
}

.probe-output-wrap {
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--code-border);
  background: var(--code-surface);
}

.probe-output-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.42rem 0.68rem;
  background: var(--code-header);
  border-bottom: 1px solid var(--code-border);
}

.probe-output-title {
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--code-btn-text);
}

.probe-output-actions {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

.probe-mini-btn {
  width: 22px;
  height: 22px;
  border-radius: 5px;
  border: none;
  background: transparent;
  color: var(--code-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    background-color 0.14s var(--ease-std),
    color 0.14s var(--ease-std);
}

.probe-mini-btn:hover {
  background: var(--code-btn-hover);
  color: var(--text);
}

.probe-output {
  margin: 0;
  padding: 0.68rem 0.75rem;
  font-size: 0.72rem;
  line-height: 1.5;
  max-height: 240px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--code-text);
}

/* Subpanels */
.subpanel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.subpanel-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 0.9rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.issue-counters {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}

.issues-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.48rem;
}

.issue-item {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0.55rem 0.72rem;
  border-radius: 9px;
  font-size: 0.78rem;
  line-height: 1.46;
  border: 1px solid transparent;
  border-left-width: 3px;
}

.issue-icon {
  flex-shrink: 0;
  margin-top: 2px;
}

.issue-item.is-error {
  background: var(--danger-soft);
  border-color: var(--danger-border);
  border-left-color: var(--danger);
  color: var(--danger);
}

.issue-item.is-warning {
  background: var(--warning-soft);
  border-color: var(--warning-border);
  border-left-color: var(--warning);
  color: var(--warning);
}

.issue-item.is-info {
  background: var(--info-soft);
  border-color: var(--info-border);
  border-left-color: var(--info);
  color: var(--info);
}

.summary-empty {
  font-size: 0.78rem;
  color: var(--text-faint);
  padding: 0.4rem 0;
}

.summary-table {
  display: flex;
  flex-direction: column;
  max-height: 260px;
  overflow-y: auto;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: var(--bg-code);
}

.summary-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.65rem;
  font-size: 0.76rem;
  padding: 0.45rem 0.68rem;
  border-bottom: 1px solid var(--border-subtle);
  transition: background-color 0.12s var(--ease-std);
}

.summary-row:last-child {
  border-bottom: none;
}

.summary-row:hover {
  background: var(--bg-subtle);
}

.summary-val {
  color: var(--text-secondary);
  word-break: break-all;
  text-align: right;
  font-size: 0.74rem;
}

@media (max-width: 1080px) {
  .result-sidebar {
    position: static;
  }
}

@media (max-width: 520px) {
  .secondary-action-grid,
  .probe-btns {
    grid-template-columns: 1fr;
  }
}
</style>
