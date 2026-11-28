<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import QRCode from 'qrcode';
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Info,
  QrCode,
  Server,
  ShieldAlert,
  Stethoscope,
} from 'lucide-vue-next';
import { KNOWN_QUERY_KEYS, getTargetInfo } from '../data/wikiSpec';
import type { SubConfigState, ValidationIssue } from '../types/subconverter';
import { buildSubUrl, normalizeBackendUrl, serializeAllSources } from '../utils/urlCodec';

const props = defineProps<{
  state: SubConfigState;
  issues: ValidationIssue[];
}>();

const copiedType = ref<'' | 'sub' | 'explain'>('');
const showQr = ref(false);
const qrDataUrl = ref('');

const loadingProbe = ref(false);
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
      qrDataUrl.value = await QRCode.toDataURL(url, { width: 220, margin: 2 });
    } catch {
      qrDataUrl.value = '';
    }
  },
  { immediate: true },
);

async function copyText(text: string, type: 'sub' | 'explain') {
  try {
    await navigator.clipboard.writeText(text);
    copiedType.value = type;
    setTimeout(() => {
      if (copiedType.value === type) copiedType.value = '';
    }, 1800);
  } catch {
    // Fallback prompt
    window.prompt('请手动复制链接：', text);
  }
}

async function runBackendProbe(mode: 'explain' | 'version' | 'healthz') {
  loadingProbe.value = true;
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
    const headerNote = reqId ? `HTTP ${resp.status} | X-Request-ID: ${reqId}\n\n` : `HTTP ${resp.status}\n\n`;
    probeResult.value = headerNote + formatted;
  } catch (err) {
    probeError.value =
      `浏览器请求失败（通常是目标后端未开启 CORS 跨域头或网络不可达）：${
        err instanceof Error ? err.message : String(err)
      }。你可以直接点击上方「打开诊断链接」或访问 ${inspectUrl.value}。`;
  } finally {
    loadingProbe.value = false;
  }
}
</script>

<template>
  <aside class="result-sidebar">
    <div class="card result-card">
      <div class="result-head">
        <h2 class="result-title">实时生成订阅链接</h2>
        <span
          class="badge"
          :class="errorCount > 0 ? 'badge-danger' : warningCount > 0 ? 'badge-warning' : 'badge-success'"
        >
          <template v-if="errorCount > 0">{{ errorCount }} 项错误</template>
          <template v-else-if="warningCount > 0">{{ warningCount }} 项提示</template>
          <template v-else>校验通过</template>
        </span>
      </div>

      <div v-if="targetInfo" class="target-summary">
        <div class="target-summary-row">
          <span>输出格式</span>
          <strong>{{ targetInfo.outputFormat }}</strong>
        </div>
        <div class="target-summary-row">
          <span>远程订阅</span>
          <strong>{{ targetInfo.remoteSubMode }}</strong>
        </div>
        <div class="target-summary-row">
          <span>解析路径</span>
          <strong>{{ targetInfo.parserPath }}</strong>
        </div>
      </div>

      <div class="url-preview-box mono" tabindex="0">{{ generatedUrl }}</div>

      <div class="action-grid">
        <button type="button" class="btn btn-primary" @click="copyText(generatedUrl, 'sub')">
          <Check v-if="copiedType === 'sub'" :size="15" />
          <Copy v-else :size="15" />
          {{ copiedType === 'sub' ? '已复制订阅链接' : '复制订阅链接' }}
        </button>
        <button type="button" class="btn" @click="copyText(explainUrl, 'explain')">
          <Check v-if="copiedType === 'explain'" :size="15" />
          <Stethoscope v-else :size="15" />
          {{ copiedType === 'explain' ? '已复制诊断链接' : '复制 explain 链接' }}
        </button>
        <button type="button" class="btn" @click="showQr = !showQr">
          <QrCode :size="15" />
          {{ showQr ? '隐藏二维码' : '扫码导入二维码' }}
        </button>
        <a :href="generatedUrl" target="_blank" rel="noopener noreferrer" class="btn">
          <ExternalLink :size="15" />
          新窗口打开 /sub
        </a>
      </div>

      <div v-if="showQr" class="qr-box">
        <img v-if="qrDataUrl" :src="qrDataUrl" alt="订阅链接二维码" class="qr-img" />
        <p class="field-hint">使用客户端扫码即可导入当前生成的订阅转换链接</p>
      </div>

      <div class="probe-section">
        <div class="probe-header">
          <span class="probe-label">后端联调与诊断（/sub?explain=true）</span>
          <a :href="inspectUrl" target="_blank" rel="noopener noreferrer" class="probe-link">
            打开官方 /inspect ↗
          </a>
        </div>
        <div class="probe-btns">
          <button
            type="button"
            class="btn btn-sm"
            :disabled="loadingProbe"
            @click="runBackendProbe('explain')"
          >
            <Stethoscope :size="14" />
            运行 explain 诊断
          </button>
          <button
            type="button"
            class="btn btn-sm"
            :disabled="loadingProbe"
            @click="runBackendProbe('version')"
          >
            <Server :size="14" />
            /version
          </button>
          <button
            type="button"
            class="btn btn-sm"
            :disabled="loadingProbe"
            @click="runBackendProbe('healthz')"
          >
            <Activity :size="14" />
            /healthz
          </button>
        </div>

        <div v-if="probeError" class="probe-error">
          {{ probeError }}
        </div>
        <div v-if="probeResult" class="probe-output-wrap">
          <div class="probe-output-title">{{ probeTitle }}</div>
          <pre class="probe-output mono">{{ probeResult }}</pre>
        </div>
      </div>
    </div>

    <div v-if="issues.length > 0" class="card issues-card">
      <h3 class="subpanel-title">参数校验与 Wiki 兼容性提示</h3>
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

    <div class="card summary-card">
      <h3 class="subpanel-title">已启用参数清单（{{ activeSummary.length }}）</h3>
      <div v-if="activeSummary.length === 0" class="field-hint">暂无显式设置的参数</div>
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
  gap: 0.9rem;
  position: sticky;
  top: 1rem;
}

.result-card,
.issues-card,
.summary-card {
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.result-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
}

.target-summary {
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 0.55rem 0.7rem;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: 0.78rem;
}

.target-summary-row {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
}

.target-summary-row span {
  color: var(--text-faint);
}

.url-preview-box {
  background: var(--bg-code);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 0.65rem 0.75rem;
  font-size: 0.78rem;
  line-height: 1.45;
  max-height: 165px;
  overflow-y: auto;
  word-break: break-all;
  user-select: all;
}

.action-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.45rem;
}

.qr-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  padding: 0.75rem;
  background: var(--bg-subtle);
  border-radius: var(--radius-sm);
}

.qr-img {
  border-radius: 8px;
  background: #fff;
}

.probe-section {
  border-top: 1px solid var(--border);
  padding-top: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.probe-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.8rem;
}

.probe-label {
  font-weight: 600;
}

.probe-link {
  font-size: 0.76rem;
}

.probe-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.probe-error {
  font-size: 0.78rem;
  color: var(--warning);
  background: var(--warning-soft);
  padding: 0.55rem 0.7rem;
  border-radius: var(--radius-sm);
}

.probe-output-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.probe-output-title {
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--text-muted);
}

.probe-output {
  margin: 0;
  background: var(--bg-code);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 0.6rem;
  font-size: 0.73rem;
  max-height: 240px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
}

.subpanel-title {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 700;
}

.issues-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.issue-item {
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
  padding: 0.5rem 0.65rem;
  border-radius: var(--radius-sm);
  font-size: 0.79rem;
  line-height: 1.4;
}

.issue-icon {
  flex-shrink: 0;
  margin-top: 2px;
}

.issue-item.is-error {
  background: var(--danger-soft);
  color: var(--danger);
}

.issue-item.is-warning {
  background: var(--warning-soft);
  color: var(--warning);
}

.issue-item.is-info {
  background: var(--info-soft);
  color: var(--info);
}

.summary-table {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  max-height: 240px;
  overflow-y: auto;
}

.summary-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.78rem;
  padding-bottom: 0.3rem;
  border-bottom: 1px dashed var(--border);
}

.summary-val {
  color: var(--text-muted);
  word-break: break-all;
  text-align: right;
}

@media (max-width: 1080px) {
  .result-sidebar {
    position: static;
  }
}

@media (max-width: 520px) {
  .action-grid {
    grid-template-columns: 1fr;
  }
}
</style>
