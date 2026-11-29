<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import {
  BookOpen,
  Check,
  ChevronsDownUp,
  ChevronsUpDown,
  Cpu,
  Filter,
  FolderCog,
  Layers,
  Link,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  Sliders,
  Stethoscope,
  Sun,
  Trash2,
  X,
} from 'lucide-vue-next';
import ConfigSectionCard from './components/ConfigSectionCard.vue';
import ProviderHeadersInput from './components/ProviderHeadersInput.vue';
import ResultPanel from './components/ResultPanel.vue';
import SourceListEditor from './components/SourceListEditor.vue';
import TriStateToggle from './components/TriStateToggle.vue';
import UrlParserPanel from './components/UrlParserPanel.vue';
import {
  CONFIG_PRESETS,
  DEFAULT_BACKEND_PRESETS,
  TARGET_MATRIX,
  createDefaultState,
  getTargetInfo,
} from './data/wikiSpec';
import type { ParseResult, SubConfigState, TriState } from './types/subconverter';
import { parseSubUrl } from './utils/urlCodec';
import { validateState } from './utils/validation';

const STORAGE_KEY = 'subconverter-extended-web:state:v1';
const THEME_KEY = 'subconverter-extended-web:theme';

const QUICK_TARGETS = ['clash', 'surge', 'singbox', 'stash', 'loon', 'quanx', 'shadowrocket'] as const;

type SectionKey =
  | 'backend'
  | 'sources'
  | 'io'
  | 'filter'
  | 'nodeOpts'
  | 'genMode'
  | 'providerExt'
  | 'diag';

const state = ref<SubConfigState>(createDefaultState());
const theme = ref<'light' | 'dark'>('light');
const paramSearch = ref('');
const searchInputRef = ref<HTMLInputElement | null>(null);
const lastParseResult = ref<ParseResult | null>(null);
const parseError = ref('');

const confirmReset = ref(false);
let resetTimer: ReturnType<typeof setTimeout> | null = null;

const toastMessage = ref('');
let toastTimer: ReturnType<typeof setTimeout> | null = null;

const sectionOpen = reactive<Record<SectionKey, boolean>>({
  backend: true,
  sources: true,
  io: false,
  filter: false,
  nodeOpts: false,
  genMode: false,
  providerExt: false,
  diag: false,
});

function showToast(msg: string) {
  toastMessage.value = msg;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastMessage.value = '';
  }, 2400);
}

function handleGlobalKeydown(e: KeyboardEvent) {
  const active = document.activeElement;
  const isTyping =
    active instanceof HTMLInputElement ||
    active instanceof HTMLTextAreaElement ||
    active instanceof HTMLSelectElement ||
    (active as HTMLElement | null)?.isContentEditable;

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    searchInputRef.value?.focus();
    searchInputRef.value?.select();
    return;
  }

  if (e.key === '/' && !isTyping && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    searchInputRef.value?.focus();
    return;
  }

  if (e.key === 'Escape' && active === searchInputRef.value) {
    if (paramSearch.value) {
      paramSearch.value = '';
    } else {
      searchInputRef.value?.blur();
    }
  }
}

onMounted(() => {
  const savedTheme = localStorage.getItem(THEME_KEY);
  if (savedTheme === 'dark' || savedTheme === 'light') {
    theme.value = savedTheme;
  } else if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    theme.value = 'dark';
  }
  applyTheme(theme.value);

  const savedState = localStorage.getItem(STORAGE_KEY);
  if (savedState) {
    try {
      const parsed = JSON.parse(savedState) as Partial<SubConfigState>;
      state.value = { ...createDefaultState(), ...parsed };
    } catch {
      // ignore corrupted storage
    }
  }

  window.addEventListener('keydown', handleGlobalKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleGlobalKeydown);
  if (resetTimer) clearTimeout(resetTimer);
  if (toastTimer) clearTimeout(toastTimer);
});

watch(
  state,
  (val) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(val));
    } catch {
      // ignore storage quota errors
    }
  },
  { deep: true },
);

function applyTheme(t: 'light' | 'dark') {
  document.documentElement.setAttribute('data-theme', t);
}

function toggleTheme() {
  theme.value = theme.value === 'light' ? 'dark' : 'light';
  applyTheme(theme.value);
  localStorage.setItem(THEME_KEY, theme.value);
}

function handleResetClick() {
  if (!confirmReset.value) {
    confirmReset.value = true;
    if (resetTimer) clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      confirmReset.value = false;
    }, 3200);
    return;
  }
  confirmReset.value = false;
  if (resetTimer) clearTimeout(resetTimer);
  state.value = createDefaultState();
  lastParseResult.value = null;
  parseError.value = '';
  showToast('已重置全部配置参数');
}

function handleParseUrl(rawInput: string) {
  parseError.value = '';
  try {
    const result = parseSubUrl(rawInput, state.value.backendUrl);
    state.value = result.state;
    lastParseResult.value = result;

    nextTick(() => {
      sectionOpen.backend = true;
      sectionOpen.sources = true;
      if (ioActiveCount.value > 0) sectionOpen.io = true;
      if (filterActiveCount.value > 0) sectionOpen.filter = true;
      if (nodeOptsActiveCount.value > 0) sectionOpen.nodeOpts = true;
      if (genModeActiveCount.value > 0) sectionOpen.genMode = true;
      if (providerExtActiveCount.value > 0) sectionOpen.providerExt = true;
      if (diagActiveCount.value > 0) sectionOpen.diag = true;
    });

    showToast(`已成功解析 ${result.recognizedKeys.length} 个标准参数`);
  } catch (err) {
    lastParseResult.value = null;
    parseError.value = err instanceof Error ? err.message : String(err);
  }
}

const selectedTargetInfo = computed(() => getTargetInfo(state.value.target));
const validationIssues = computed(() => validateState(state.value));
const isSearching = computed(() => paramSearch.value.trim().length > 0);

function countTriActive(values: TriState[]): number {
  return values.filter((v) => v !== 'unset').length;
}

const sourceActiveCount = computed(
  () => state.value.sources.filter((s) => s.rawUrl.trim().length > 0).length,
);

const ioActiveCount = computed(() => {
  const s = state.value;
  const strings = [s.config, s.group, s.filename, s.ver, s.interval, s.dev_id, s.upload_path].filter(
    (v) => v.trim().length > 0,
  ).length;
  return strings + countTriActive([s.strict, s.upload, s.append_info]);
});

const filterActiveCount = computed(() => {
  const s = state.value;
  const strings = [s.include, s.exclude, s.rename].filter((v) => v.trim().length > 0).length;
  return (
    strings +
    countTriActive([
      s.emoji,
      s.add_emoji,
      s.remove_emoji,
      s.append_type,
      s.sort,
      s.sort_script,
      s.fdn,
    ])
  );
});

const nodeOptsActiveCount = computed(() => {
  const s = state.value;
  return countTriActive([s.udp, s.tfo, s.scv, s.tls13, s.new_name]);
});

const genModeActiveCount = computed(() => {
  const s = state.value;
  return countTriActive([s.list, s.script, s.expand, s.classic, s.insert, s.prepend]);
});

const providerExtActiveCount = computed(() => {
  const s = state.value;
  return (
    countTriActive([s.provider_proxy_direct]) + (s.provider_headers.length > 0 ? 1 : 0)
  );
});

const diagActiveCount = computed(() => {
  return (
    countTriActive([state.value.explain]) +
    state.value.customParams.filter((p) => p.key.trim().length > 0).length
  );
});

function matches(...terms: string[]): boolean {
  const q = paramSearch.value.trim().toLowerCase();
  if (!q) return true;
  return terms.some((t) => t.toLowerCase().includes(q));
}

const sectionVisible = computed(() => ({
  backend: matches('backend', '后端', 'target', '目标格式', 'clash', 'surge', 'singbox'),
  sources: matches('url', '订阅', '节点', 'provider:', 'tag:', 'interval:', 'proxy_direct:'),
  io: matches(
    'config',
    '外部配置',
    'group',
    '订阅组',
    'filename',
    '文件名',
    'ver',
    'surge',
    'interval',
    'strict',
    'dev_id',
    'upload',
    'upload_path',
    'append_info',
    '流量',
  ),
  filter: matches(
    'include',
    'exclude',
    'rename',
    'emoji',
    'add_emoji',
    'remove_emoji',
    'append_type',
    'sort',
    'sort_script',
    'fdn',
    '筛选',
    '重命名',
    '排序',
  ),
  nodeOpts: matches('udp', 'tfo', 'scv', 'tls13', 'new_name', '节点选项'),
  genMode: matches('list', 'script', 'expand', 'classic', 'insert', 'prepend', '生成方式'),
  providerExt: matches('provider_proxy_direct', 'provider_headers', 'provider'),
  diag: matches('explain', '诊断', '自定义', '未知'),
}));

const visibleSectionCount = computed(
  () => Object.values(sectionVisible.value).filter(Boolean).length,
);

const navSections = computed<Array<{ key: SectionKey; step: string; label: string; count: number }>>(
  () => [
    { key: 'backend', step: '01', label: '后端与目标', count: state.value.target ? 1 : 0 },
    { key: 'sources', step: '02', label: '订阅与节点', count: sourceActiveCount.value },
    { key: 'io', step: '03', label: '配置与输出', count: ioActiveCount.value },
    { key: 'filter', step: '04', label: '筛选与命名', count: filterActiveCount.value },
    { key: 'nodeOpts', step: '05', label: '协议选项', count: nodeOptsActiveCount.value },
    { key: 'genMode', step: '06', label: '生成模式', count: genModeActiveCount.value },
    { key: 'providerExt', step: '07', label: 'Provider 扩展', count: providerExtActiveCount.value },
    { key: 'diag', step: '08', label: '诊断与自定义', count: diagActiveCount.value },
  ],
);

const allSectionsOpen = computed(() => Object.values(sectionOpen).every(Boolean));

function toggleAllSections() {
  const next = !allSectionsOpen.value;
  (Object.keys(sectionOpen) as SectionKey[]).forEach((k) => {
    sectionOpen[k] = next;
  });
}

function jumpToSection(key: SectionKey) {
  if (isSearching.value) {
    paramSearch.value = '';
  }
  sectionOpen[key] = true;
  nextTick(() => {
    const el = document.getElementById(`sec-${key}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

function addCustomParam() {
  state.value.customParams.push({
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    key: '',
    value: '',
  });
}

function removeCustomParam(idx: number) {
  state.value.customParams.splice(idx, 1);
}
</script>

<template>
  <div class="app-shell">
    <!-- Glassmorphic Sticky Header -->
    <header class="topbar">
      <div class="topbar-inner">
        <div class="brand">
          <div class="brand-badge" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M7 7h10M7 12h6M7 17h10"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
              />
              <circle cx="17.5" cy="12" r="2.2" fill="currentColor" />
            </svg>
          </div>
          <div class="brand-copy">
            <div class="brand-title-row">
              <h1 class="brand-title">SubConverter-Extended</h1>
              <span class="brand-pill">可视化配置台</span>
            </div>
            <p class="brand-sub">
              完整覆盖官方 Wiki 全部 <code class="inline-plain">/sub</code> 参数、单条 Provider 前缀与双向 URL 解析
            </p>
          </div>
        </div>

        <div class="topbar-actions">
          <div class="search-wrap">
            <Search :size="15" class="search-icon" />
            <input
              ref="searchInputRef"
              v-model="paramSearch"
              type="text"
              class="input search-input"
              placeholder="搜索参数名或中文说明..."
              aria-label="搜索参数"
            />
            <button
              v-if="paramSearch"
              type="button"
              class="search-clear"
              title="清空搜索"
              @click="paramSearch = ''"
            >
              <X :size="13" />
            </button>
            <kbd v-else class="kbd search-kbd">/</kbd>
          </div>

          <div class="topbar-btn-group">
            <a
              href="https://github.com/Aethersailor/SubConverter-Extended/wiki"
              target="_blank"
              rel="noopener noreferrer"
              class="btn btn-sm"
            >
              <BookOpen :size="14" />
              <span>官方 Wiki</span>
            </a>

            <button
              type="button"
              class="btn btn-sm btn-icon"
              :title="theme === 'dark' ? '切换浅色主题' : '切换深色主题'"
              :aria-label="theme === 'dark' ? '切换浅色主题' : '切换深色主题'"
              @click="toggleTheme"
            >
              <Sun v-if="theme === 'dark'" :size="15" />
              <Moon v-else :size="15" />
            </button>

            <button
              type="button"
              class="btn btn-sm"
              :class="confirmReset ? 'btn-danger-solid' : 'btn-danger-ghost'"
              @click="handleResetClick"
            >
              <RotateCcw :size="14" />
              <span>{{ confirmReset ? '确认重置？' : '重置全部' }}</span>
            </button>
          </div>
        </div>
      </div>
    </header>

    <main class="main-container">
      <!-- Reverse URL Parser Hero -->
      <UrlParserPanel
        :last-parse-result="lastParseResult"
        :parse-error="parseError"
        @parse="handleParseUrl"
      />

      <!-- Quick Section Navigator Strip -->
      <nav class="section-nav-bar" aria-label="配置分区导航">
        <div class="section-nav-pills">
          <button
            v-for="sec in navSections"
            :key="sec.key"
            type="button"
            class="nav-pill"
            :class="{
              'is-open': sectionOpen[sec.key] || isSearching,
              'has-active': sec.count > 0,
            }"
            @click="jumpToSection(sec.key)"
          >
            <span class="nav-pill-step mono">{{ sec.step }}</span>
            <span>{{ sec.label }}</span>
            <span v-if="sec.count > 0" class="nav-pill-badge mono">{{ sec.count }}</span>
          </button>
        </div>

        <button
          type="button"
          class="btn btn-sm btn-ghost expand-all-btn"
          @click="toggleAllSections"
        >
          <ChevronsDownUp v-if="allSectionsOpen" :size="14" />
          <ChevronsUpDown v-else :size="14" />
          <span>{{ allSectionsOpen ? '全部收起' : '全部展开' }}</span>
        </button>
      </nav>

      <!-- Main Two-Column Workspace -->
      <div class="workspace-grid">
        <div class="config-column">
          <!-- Empty Search State -->
          <div v-if="isSearching && visibleSectionCount === 0" class="card empty-search">
            <Search :size="24" class="empty-search-icon" />
            <div class="empty-search-title">未找到匹配「{{ paramSearch }}」的参数</div>
            <p class="empty-search-desc">
              请尝试输入参数英文名（如 <code>emoji</code>、<code>provider_headers</code>）或中文关键词。
            </p>
            <button type="button" class="btn btn-sm btn-soft" @click="paramSearch = ''">
              清空搜索词
            </button>
          </div>

          <!-- 1. Backend & Target -->
          <ConfigSectionCard
            v-if="sectionVisible.backend"
            id="sec-backend"
            v-model:open="sectionOpen.backend"
            :force-open="isSearching"
            step="01"
            title="后端实例与目标格式"
            subtitle="设置 SubConverter-Extended 服务地址及必填参数 target"
            :active-count="state.target ? 1 : 0"
          >
            <template #icon><Settings2 :size="17" /></template>
            <div class="field-grid">
              <div v-if="matches('backend', '后端', 'url', '地址')" class="field-block">
                <label class="field-label">后端服务地址</label>
                <input
                  v-model="state.backendUrl"
                  type="text"
                  class="input mono"
                  placeholder="https://subconverter.zhuyuxuan.link"
                />
                <div class="preset-row">
                  <button
                    v-for="preset in DEFAULT_BACKEND_PRESETS"
                    :key="preset.value"
                    type="button"
                    class="preset-chip"
                    :class="{ active: state.backendUrl === preset.value }"
                    @click="state.backendUrl = preset.value"
                  >
                    {{ preset.label }}
                  </button>
                </div>
              </div>

              <div v-if="matches('target', '目标', '客户端', '格式')" class="field-block">
                <label class="field-label">
                  目标客户端格式 <code class="field-code">target</code>
                  <span class="badge badge-danger">必填</span>
                </label>

                <select v-model="state.target" class="select">
                  <optgroup label="客户端原生远程资源 / Provider 目标">
                    <option
                      v-for="item in TARGET_MATRIX.filter((t) => t.category === 'provider')"
                      :key="item.value"
                      :value="item.value"
                    >
                      {{ item.value }} — {{ item.label }}
                    </option>
                  </optgroup>
                  <optgroup label="后端下载解析目标">
                    <option
                      v-for="item in TARGET_MATRIX.filter((t) => t.category === 'server')"
                      :key="item.value"
                      :value="item.value"
                    >
                      {{ item.value }} — {{ item.label }}
                    </option>
                  </optgroup>
                  <optgroup label="自动识别（不推荐）">
                    <option
                      v-for="item in TARGET_MATRIX.filter((t) => t.category === 'auto')"
                      :key="item.value"
                      :value="item.value"
                    >
                      {{ item.value }} — {{ item.label }}
                    </option>
                  </optgroup>
                </select>

                <div class="preset-row">
                  <button
                    v-for="qt in QUICK_TARGETS"
                    :key="qt"
                    type="button"
                    class="preset-chip mono"
                    :class="{ active: state.target === qt }"
                    @click="state.target = qt"
                  >
                    {{ qt }}
                  </button>
                </div>
              </div>

              <!-- Selected Target Capabilities Strip -->
              <div v-if="selectedTargetInfo" class="field-full target-cap-box">
                <div class="target-cap-pills">
                  <span
                    class="cap-pill"
                    :class="selectedTargetInfo.supportsProviderPrefix ? 'is-yes' : 'is-no'"
                  >
                    <Check v-if="selectedTargetInfo.supportsProviderPrefix" :size="12" />
                    <X v-else :size="12" />
                    provider:
                  </span>
                  <span
                    class="cap-pill"
                    :class="selectedTargetInfo.intervalSupport !== 'none' ? 'is-yes' : 'is-no'"
                  >
                    <Check v-if="selectedTargetInfo.intervalSupport !== 'none'" :size="12" />
                    <X v-else :size="12" />
                    interval:{{ selectedTargetInfo.intervalSupport === 'positive' ? ' (仅正数)' : '' }}
                  </span>
                  <span
                    class="cap-pill"
                    :class="selectedTargetInfo.supportsProxyDirect ? 'is-yes' : 'is-no'"
                  >
                    <Check v-if="selectedTargetInfo.supportsProxyDirect" :size="12" />
                    <X v-else :size="12" />
                    proxy_direct:
                  </span>
                  <span
                    class="cap-pill"
                    :class="selectedTargetInfo.supportsProviderHeaders ? 'is-yes' : 'is-no'"
                  >
                    <Check v-if="selectedTargetInfo.supportsProviderHeaders" :size="12" />
                    <X v-else :size="12" />
                    provider_headers
                  </span>
                </div>
                <p v-if="selectedTargetInfo.notes" class="target-cap-note">
                  {{ selectedTargetInfo.notes }}
                </p>
              </div>
            </div>
          </ConfigSectionCard>

          <!-- 2. Sources -->
          <ConfigSectionCard
            v-if="sectionVisible.sources"
            id="sec-sources"
            v-model:open="sectionOpen.sources"
            :force-open="isSearching"
            step="02"
            title="订阅链接与节点"
            subtitle="支持多条订阅或节点分享链接（url 及扩展前缀），以及单条 tag: / provider: / interval: / proxy_direct: 语法"
            :active-count="sourceActiveCount"
          >
            <template #icon><Link :size="17" /></template>
            <SourceListEditor v-model="state.sources" :target="state.target" />
          </ConfigSectionCard>

          <!-- 3. Input, Config & Output -->
          <ConfigSectionCard
            v-if="sectionVisible.io"
            id="sec-io"
            v-model:open="sectionOpen.io"
            :force-open="isSearching"
            step="03"
            title="输入、外部配置与输出参数"
            subtitle="外部配置模板、托管更新间隔、文件名、设备 ID 与上传选项"
            :active-count="ioActiveCount"
          >
            <template #icon><FolderCog :size="17" /></template>
            <div class="field-grid">
              <div v-if="matches('config', '外部配置', '模板', 'ini', 'toml', 'yaml')" class="field-block field-full">
                <label class="field-label">
                  外部配置地址 / 路径 <code class="field-code">config</code>
                </label>
                <input
                  v-model="state.config"
                  type="text"
                  class="input mono"
                  placeholder="https://example.com/custom.ini（留空则使用后端默认外部配置）"
                />
                <div class="preset-row">
                  <button
                    v-for="preset in CONFIG_PRESETS"
                    :key="preset.value"
                    type="button"
                    class="preset-chip"
                    :class="{ active: state.config === preset.value }"
                    @click="state.config = preset.value"
                  >
                    {{ preset.label }}
                  </button>
                  <button
                    v-if="state.config"
                    type="button"
                    class="preset-chip preset-chip-clear"
                    @click="state.config = ''"
                  >
                    清空 config
                  </button>
                </div>
                <span class="field-hint">支持 INI、YAML、TOML；生成完整链接时自动完成 URL 编码。</span>
              </div>

              <div v-if="matches('group', '订阅组')" class="field-block">
                <label class="field-label">
                  订阅组名 <code class="field-code">group</code>
                </label>
                <input v-model="state.group" type="text" class="input" placeholder="例如：MyGroup" />
              </div>

              <div v-if="matches('filename', '文件名', '下载')" class="field-block">
                <label class="field-label">
                  响应下载文件名 <code class="field-code">filename</code>
                </label>
                <input
                  v-model="state.filename"
                  type="text"
                  class="input"
                  placeholder="例如：config.yaml"
                />
              </div>

              <div v-if="matches('ver', 'surge', '版本')" class="field-block">
                <label class="field-label">
                  Surge 主版本号 <code class="field-code">ver</code>
                </label>
                <input
                  v-model="state.ver"
                  type="text"
                  inputmode="numeric"
                  class="input mono"
                  placeholder="例如：4 或 5（留空使用兼容默认）"
                />
              </div>

              <div v-if="matches('interval', '托管', '更新间隔')" class="field-block">
                <label class="field-label">
                  托管配置更新间隔（秒）<code class="field-code">interval</code>
                </label>
                <input
                  v-model="state.interval"
                  type="text"
                  inputmode="numeric"
                  class="input mono"
                  placeholder="例如：86400（不等同于单条 provider interval:）"
                />
              </div>

              <div v-if="matches('dev_id', '设备', 'quanx', '敏感')" class="field-block">
                <label class="field-label">
                  Quantumult X 设备 ID <code class="field-code">dev_id</code>
                  <span class="badge badge-warning">敏感信息</span>
                </label>
                <input
                  v-model="state.dev_id"
                  type="text"
                  class="input mono"
                  placeholder="Quantumult X 兼容设备参数"
                />
              </div>

              <div v-if="matches('upload_path', '上传路径', '敏感')" class="field-block">
                <label class="field-label">
                  上传目标路径 <code class="field-code">upload_path</code>
                  <span class="badge badge-warning">敏感信息</span>
                </label>
                <input
                  v-model="state.upload_path"
                  type="text"
                  class="input mono"
                  placeholder="上传路径"
                />
              </div>

              <TriStateToggle
                v-if="matches('strict', '严格更新', '托管')"
                v-model="state.strict"
                param-key="strict"
                label="托管配置严格更新"
                description="控制托管配置的严格更新标志。"
              />

              <TriStateToggle
                v-if="matches('append_info', '流量', '订阅信息')"
                v-model="state.append_info"
                param-key="append_info"
                label="附加订阅流量信息"
                description="在结果中附加 Subscription-UserInfo 流量与到期信息。"
              />

              <TriStateToggle
                v-if="matches('upload', '上传', '安全档位')"
                v-model="state.upload"
                param-key="upload"
                label="转换后尝试自动上传"
                badge="受安全档位限制"
                badge-tone="warning"
                description="public 档位需 allow_public_upload=true；strict 档位始终禁止。"
              />
            </div>
          </ConfigSectionCard>

          <!-- 4. Node Filtering & Naming -->
          <ConfigSectionCard
            v-if="sectionVisible.filter"
            id="sec-filter"
            v-model:open="sectionOpen.filter"
            :force-open="isSearching"
            step="04"
            title="节点筛选与名称处理"
            subtitle="正则过滤、重命名规则、Emoji 处理、排序与弃用节点过滤"
            :active-count="filterActiveCount"
          >
            <template #icon><Filter :size="17" /></template>
            <div class="field-grid">
              <div v-if="matches('include', '保留', '筛选', '正则')" class="field-block">
                <label class="field-label">
                  仅保留节点（正则）<code class="field-code">include</code>
                </label>
                <input
                  v-model="state.include"
                  type="text"
                  class="input mono"
                  placeholder="例如：香港|新加坡|日本"
                />
                <span class="field-hint">仅保留名称匹配该正则的节点，或转为客户端远程过滤条件。</span>
              </div>

              <div v-if="matches('exclude', '排除', '筛选', '正则')" class="field-block">
                <label class="field-label">
                  排除节点（正则）<code class="field-code">exclude</code>
                </label>
                <input
                  v-model="state.exclude"
                  type="text"
                  class="input mono"
                  placeholder="例如：过期|剩余|官网|套餐"
                />
                <span class="field-hint">排除名称匹配该正则的节点，或转为客户端远程过滤条件。</span>
              </div>

              <div v-if="matches('rename', '重命名', '名称')" class="field-block field-full">
                <label class="field-label">
                  重命名规则 <code class="field-code">rename</code>
                </label>
                <textarea
                  v-model="state.rename"
                  class="textarea mono"
                  placeholder="按 subconverter 重命名语法填写（如 `匹配正则@替换文本`），提交时自动 URL 编码"
                />
                <span class="field-hint">
                  rename 独立于内置 Emoji 开关执行；多条规则可用反引号 <code>`</code> 或换行分隔（按后端配置语法）。
                </span>
              </div>

              <TriStateToggle
                v-if="matches('emoji', '表情')"
                v-model="state.emoji"
                param-key="emoji"
                label="请求级 Emoji 总开关"
                badge="受服务端 emojis.enabled 约束"
                badge-tone="info"
                description="v1.11.1+ 需后端主配置开启 emojis.enabled=true；开启后 Provider 仅在 emoji=true 时生成清理与添加规则。"
              />

              <TriStateToggle
                v-if="matches('add_emoji', '添加 emoji')"
                v-model="state.add_emoji"
                param-key="add_emoji"
                label="添加节点 Emoji"
                description="控制服务端解析节点的 Emoji 添加；不能单独启用 Provider Emoji。"
              />

              <TriStateToggle
                v-if="matches('remove_emoji', '清理 emoji')"
                v-model="state.remove_emoji"
                param-key="remove_emoji"
                label="清理旧 Emoji"
                description="控制服务端解析节点的旧 Emoji 清理；不能单独启用 Provider Emoji。"
              />

              <TriStateToggle
                v-if="matches('append_type', '追加类型')"
                v-model="state.append_type"
                param-key="append_type"
                label="节点名后追加协议类型"
                description="例如在节点名称末尾追加 [VMess] / [VLESS] 等类型标签。"
              />

              <TriStateToggle
                v-if="matches('sort', '排序')"
                v-model="state.sort"
                param-key="sort"
                label="启用节点排序"
                description="按默认规则或配置顺序对输出节点排序。"
              />

              <TriStateToggle
                v-if="matches('sort_script', '排序脚本')"
                v-model="state.sort_script"
                param-key="sort_script"
                label="使用排序脚本"
                description="启用部署者配置的自定义排序脚本。"
              />

              <TriStateToggle
                v-if="matches('fdn', '弃用', '过滤')"
                v-model="state.fdn"
                param-key="fdn"
                label="过滤已弃用节点"
                description="Filter Deprecated Nodes：过滤目标客户端不再支持的旧协议节点。"
              />
            </div>
          </ConfigSectionCard>

          <!-- 5. Node Options -->
          <ConfigSectionCard
            v-if="sectionVisible.nodeOpts"
            id="sec-nodeOpts"
            v-model:open="sectionOpen.nodeOpts"
            :force-open="isSearching"
            step="05"
            title="节点协议与连接选项"
            subtitle="覆盖目标客户端能够表示的底层网络及兼容性参数"
            :active-count="nodeOptsActiveCount"
          >
            <template #icon><Cpu :size="17" /></template>
            <div class="field-grid">
              <TriStateToggle
                v-if="matches('udp')"
                v-model="state.udp"
                param-key="udp"
                label="覆盖 UDP 转发"
                description="覆盖目标客户端支持表示的 UDP 选项。"
              />
              <TriStateToggle
                v-if="matches('tfo', 'tcp fast open')"
                v-model="state.tfo"
                param-key="tfo"
                label="覆盖 TCP Fast Open"
                description="覆盖节点的 TFO (TCP Fast Open) 选项。"
              />
              <TriStateToggle
                v-if="matches('scv', 'skip-cert-verify', '证书')"
                v-model="state.scv"
                param-key="scv"
                label="跳过证书校验 (skip-cert-verify)"
                badge="开启会降低安全性"
                badge-tone="warning"
                description="覆盖 skip-cert-verify；非调试/特殊场景建议保持默认或 false。"
              />
              <TriStateToggle
                v-if="matches('tls13', 'tls')"
                v-model="state.tls13"
                param-key="tls13"
                label="覆盖 TLS 1.3"
                description="覆盖目标客户端能够表示的 TLS 1.3 选项。"
              />
              <TriStateToggle
                v-if="matches('new_name', 'clash', 'mihomo')"
                v-model="state.new_name"
                param-key="new_name"
                label="Clash 新字段名"
                description="Clash 新字段名兼容参数；Mihomo 路径会强制使用新字段。"
              />
            </div>
          </ConfigSectionCard>

          <!-- 6. Generation Mode -->
          <ConfigSectionCard
            v-if="sectionVisible.genMode"
            id="sec-genMode"
            v-model:open="sectionOpen.genMode"
            :force-open="isSearching"
            step="06"
            title="生成方式与规则集模式"
            subtitle="控制节点列表模式、Clash Script、规则展开及插入节点位置"
            :active-count="genModeActiveCount"
          >
            <template #icon><Layers :size="17" /></template>
            <div class="field-grid">
              <TriStateToggle
                v-if="matches('list', '节点列表', 'provider')"
                v-model="state.list"
                param-key="list"
                label="仅生成节点列表 (list)"
                description="Clash 远程订阅设为 list=true 时，会从 Provider 模式转为由后端下载并解析输出。"
              />
              <TriStateToggle
                v-if="matches('script', 'clash script')"
                v-model="state.script"
                param-key="script"
                label="Clash Script 模式"
                description="生成 Clash Script 模式；与 ruleprepend/ruleappend/no-resolve 等扩展不兼容。"
              />
              <TriStateToggle
                v-if="matches('expand', '展开规则')"
                v-model="state.expand"
                param-key="expand"
                label="展开规则集 (expand)"
                description="本项目 Clash 默认不展开规则集（生成 Rule Provider）；设为 true 则内联展开。"
              />
              <TriStateToggle
                v-if="matches('classic', 'classical', 'rule provider')"
                v-model="state.classic"
                param-key="classic"
                label="Classical Rule Provider"
                description="生成 classical 类型的 Rule Provider。"
              />
              <TriStateToggle
                v-if="matches('insert', '插入节点')"
                v-model="state.insert"
                param-key="insert"
                label="加入部署者插入节点"
                description="控制是否将部署者在服务端配置的插入节点加入输出。"
              />
              <TriStateToggle
                v-if="matches('prepend', '插入节点前置')"
                v-model="state.prepend"
                param-key="prepend"
                label="插入节点置于原始节点之前"
                description="开启时将部署者插入节点排列在原始订阅节点之前。"
              />
            </div>
          </ConfigSectionCard>

          <!-- 7. Provider Extensions -->
          <ConfigSectionCard
            v-if="sectionVisible.providerExt"
            id="sec-providerExt"
            v-model:open="sectionOpen.providerExt"
            :force-open="isSearching"
            step="07"
            title="Provider 专属扩展参数"
            subtitle="SubConverter-Extended 针对 Mihomo / ClashR / Stash Provider 的增强参数"
            :active-count="providerExtActiveCount"
          >
            <template #icon><Sliders :size="17" /></template>
            <div class="field-grid">
              <div class="field-full">
                <TriStateToggle
                  v-if="matches('provider_proxy_direct', 'proxy: direct', 'mihomo')"
                  v-model="state.provider_proxy_direct"
                  param-key="provider_proxy_direct"
                  label="当前请求 Provider 默认写入 proxy: DIRECT"
                  badge="Clash / ClashR Provider"
                  badge-tone="primary"
                  description="优先级：单条订阅 proxy_direct: > 本参数 provider_proxy_direct > 服务端 [proxy_provider] > 内置默认 DIRECT。不适用于 Stash。"
                />
              </div>

              <div v-if="matches('provider_headers', '请求头', 'stash', 'clash')" class="field-block field-full">
                <label class="field-label">
                  透传到 Provider 的 HTTP 请求头名称 <code class="field-code">provider_headers</code>
                  <span class="badge badge-primary">仅 Clash / Stash</span>
                </label>
                <ProviderHeadersInput v-model="state.provider_headers" />
                <span class="field-hint">
                  填写要从当前 /sub HTTP 请求选择并写入 Provider 的请求头名称（1–16 个，总长度 ≤ 1024）。禁止使用
                  Host、Cookie、User-Agent、Authorization、Proxy-*、Forwarded、CF-* 等保留头。
                </span>
              </div>
            </div>
          </ConfigSectionCard>

          <!-- 8. Diagnostics & Extra Params -->
          <ConfigSectionCard
            v-if="sectionVisible.diag"
            id="sec-diag"
            v-model:open="sectionOpen.diag"
            :force-open="isSearching"
            step="08"
            title="请求诊断与未知/自定义参数"
            subtitle="启用 explain=true 脱敏诊断，或保留/追加 URL 中的其他自定义参数"
            :active-count="diagActiveCount"
          >
            <template #icon><Stethoscope :size="17" /></template>
            <div class="field-grid">
              <div class="field-full">
                <TriStateToggle
                  v-if="matches('explain', '诊断')"
                  v-model="state.explain"
                  param-key="explain"
                  label="返回脱敏 JSON 诊断报告"
                  badge="抑制上传"
                  badge-tone="info"
                  description="开启后 /sub 返回参数匹配、解析路径与错误摘要 JSON，不返回目标配置（注意：用于客户端订阅导入时请保持默认或 false）。"
                />
              </div>

              <div class="field-block field-full">
                <div class="custom-header">
                  <label class="field-label">额外 / 未知查询参数</label>
                  <button type="button" class="btn btn-sm btn-soft" @click="addCustomParam">
                    <Plus :size="14" />
                    添加参数
                  </button>
                </div>
                <span class="field-hint">
                  解析现有 URL 时如遇到 Wiki 未列出的参数，会自动保存在此处以确保无损回写；也可手动添加扩展参数。
                </span>

                <div v-if="state.customParams.length > 0" class="custom-list">
                  <div v-for="(cp, idx) in state.customParams" :key="cp.id" class="custom-row">
                    <input
                      v-model="cp.key"
                      type="text"
                      class="input mono"
                      placeholder="参数名 (key)"
                    />
                    <input
                      v-model="cp.value"
                      type="text"
                      class="input mono"
                      placeholder="参数值 (value)"
                    />
                    <button
                      type="button"
                      class="btn btn-sm btn-icon btn-danger-ghost"
                      title="删除"
                      @click="removeCustomParam(idx)"
                    >
                      <Trash2 :size="14" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </ConfigSectionCard>
        </div>

        <ResultPanel
          :state="state"
          :issues="validationIssues"
          @notify="showToast"
        />
      </div>
    </main>

    <footer class="app-footer">
      <div class="footer-inner">
        <span>SubConverter-Extended 可视化配置台 · 所有配置仅保存在本地浏览器</span>
        <a
          href="https://github.com/Aethersailor/SubConverter-Extended/wiki"
          target="_blank"
          rel="noopener noreferrer"
        >
          查阅官方参数文档 ↗
        </a>
      </div>
    </footer>

    <!-- Floating Toast Notification -->
    <Transition name="toast">
      <div v-if="toastMessage" class="toast-banner" role="status" aria-live="polite">
        <span class="toast-dot" />
        <span>{{ toastMessage }}</span>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

/* Sticky Glassmorphic Header */
.topbar {
  position: sticky;
  top: 0;
  z-index: 40;
  background: var(--bg-glass);
  backdrop-filter: blur(18px) saturate(180%);
  -webkit-backdrop-filter: blur(18px) saturate(180%);
  border-bottom: 1px solid var(--border);
  padding: 0.72rem 1.35rem;
}

.topbar-inner {
  max-width: 1460px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.brand {
  display: flex;
  align-items: center;
  gap: 0.82rem;
  min-width: 0;
}

.brand-badge {
  width: 40px;
  height: 40px;
  border-radius: 11px;
  background: linear-gradient(135deg, var(--primary) 0%, var(--primary-end) 100%);
  color: #ffffff;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  box-shadow:
    0 6px 16px -4px var(--primary-glow),
    inset 0 1px 0 rgba(255, 255, 255, 0.35);
}

.brand-copy {
  min-width: 0;
}

.brand-title-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.brand-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.08rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--text);
}

.brand-pill {
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--primary);
  background: var(--primary-soft);
  border: 1px solid var(--primary-border);
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
}

.brand-sub {
  margin: 0.12rem 0 0;
  font-size: 0.75rem;
  color: var(--text-faint);
  line-height: 1.35;
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.topbar-btn-group {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.search-wrap {
  position: relative;
  width: 268px;
}

.search-icon {
  position: absolute;
  left: 0.7rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-faint);
  pointer-events: none;
}

.search-input {
  padding: 0.4rem 2.15rem 0.4rem 2.1rem;
  font-size: 0.81rem;
  border-radius: 9px;
  background: var(--bg-subtle);
}

.search-input:focus {
  background: var(--bg-elevated);
}

.search-kbd {
  position: absolute;
  right: 0.5rem;
  top: 50%;
  transform: translateY(-50%);
  pointer-events: none;
}

.search-clear {
  position: absolute;
  right: 0.42rem;
  top: 50%;
  transform: translateY(-50%);
  width: 22px;
  height: 22px;
  border-radius: 6px;
  border: none;
  background: var(--bg-hover);
  color: var(--text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.search-clear:hover {
  color: var(--text);
}

/* Main Workspace */
.main-container {
  max-width: 1460px;
  width: 100%;
  margin: 0 auto;
  padding: 1.25rem 1.35rem 3rem;
  display: flex;
  flex-direction: column;
  gap: 1.05rem;
  flex: 1;
}

/* Section Navigator Strip */
.section-nav-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.48rem 0.6rem;
  border-radius: 12px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-xs);
}

.section-nav-pills {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  overflow-x: auto;
  scrollbar-width: none;
  flex: 1;
}

.section-nav-pills::-webkit-scrollbar {
  display: none;
}

.nav-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  padding: 0.34rem 0.66rem;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-muted);
  font-size: 0.78rem;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.14s var(--ease-std),
    color 0.14s var(--ease-std),
    border-color 0.14s var(--ease-std);
}

.nav-pill:hover {
  background: var(--bg-subtle);
  color: var(--text);
}

.nav-pill.is-open {
  background: var(--bg-subtle);
  border-color: var(--border);
  color: var(--text);
  font-weight: 600;
}

.nav-pill.has-active .nav-pill-step {
  color: var(--primary);
}

.nav-pill-step {
  font-size: 0.69rem;
  color: var(--text-faint);
  font-weight: 700;
}

.nav-pill-badge {
  font-size: 0.67rem;
  font-weight: 700;
  min-width: 18px;
  height: 17px;
  padding: 0 0.32rem;
  border-radius: 999px;
  background: var(--primary-soft);
  color: var(--primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-variant-numeric: tabular-nums;
}

.expand-all-btn {
  flex-shrink: 0;
}

/* Grid */
.workspace-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.72fr) minmax(348px, 1fr);
  gap: 1.15rem;
  align-items: start;
}

.config-column {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

/* Empty Search State */
.empty-search {
  padding: 2.6rem 1.5rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.55rem;
}

.empty-search-icon {
  color: var(--text-faint);
  opacity: 0.7;
}

.empty-search-title {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 0.98rem;
}

.empty-search-desc {
  margin: 0 0 0.4rem;
  font-size: 0.81rem;
  color: var(--text-faint);
}

/* Preset Chips */
.preset-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.38rem;
  margin-top: 0.15rem;
}

.preset-chip {
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-muted);
  border-radius: 999px;
  padding: 0.22rem 0.66rem;
  font-size: 0.74rem;
  font-weight: 500;
  cursor: pointer;
  transition:
    border-color 0.14s var(--ease-std),
    background-color 0.14s var(--ease-std),
    color 0.14s var(--ease-std);
}

.preset-chip:hover {
  border-color: var(--primary-border);
  background: var(--primary-soft);
  color: var(--primary);
}

.preset-chip.active {
  background: var(--primary-soft);
  border-color: var(--primary);
  color: var(--primary);
  font-weight: 600;
}

.preset-chip-clear {
  color: var(--danger);
}

.preset-chip-clear:hover {
  border-color: var(--danger-border);
  background: var(--danger-soft);
  color: var(--danger);
}

/* Target Capability Matrix Box */
.target-cap-box {
  padding: 0.72rem 0.9rem;
  border-radius: 10px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.target-cap-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.42rem;
}

.cap-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
  padding: 0.18rem 0.56rem;
  border-radius: 6px;
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 600;
  border: 1px solid transparent;
}

.cap-pill.is-yes {
  background: var(--success-soft);
  border-color: var(--success-border);
  color: var(--success);
}

.cap-pill.is-no {
  background: var(--bg-elevated);
  border-color: var(--border);
  color: var(--text-faint);
  opacity: 0.8;
}

.target-cap-note {
  margin: 0;
  font-size: 0.77rem;
  color: var(--text-muted);
  line-height: 1.48;
}

/* Custom Params */
.custom-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.custom-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 0.35rem;
}

.custom-row {
  display: grid;
  grid-template-columns: 1fr 1.45fr auto;
  gap: 0.5rem;
  align-items: center;
}

/* Footer */
.app-footer {
  border-top: 1px solid var(--border-subtle);
  padding: 1rem 1.35rem;
  margin-top: auto;
}

.footer-inner {
  max-width: 1460px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  font-size: 0.76rem;
  color: var(--text-faint);
}

/* Floating Toast */
.toast-banner {
  position: fixed;
  right: 1.35rem;
  bottom: 1.35rem;
  z-index: 60;
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.65rem 1rem;
  border-radius: 11px;
  background: var(--bg-terminal);
  color: #f8fafc;
  border: 1px solid rgba(148, 163, 184, 0.22);
  box-shadow: 0 14px 34px -8px rgba(15, 23, 42, 0.45);
  font-size: 0.81rem;
  font-weight: 500;
}

.toast-dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: #34d399;
  box-shadow: 0 0 0 3px rgba(52, 211, 153, 0.22);
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.2s var(--ease-out),
    transform 0.22s var(--ease-out);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.97);
}

@media (max-width: 1120px) {
  .workspace-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .topbar {
    padding: 0.72rem 1rem;
  }

  .main-container {
    padding: 1rem 1rem 2.5rem;
  }

  .search-wrap {
    width: 100%;
  }

  .topbar-actions {
    width: 100%;
  }

  .custom-row {
    grid-template-columns: 1fr;
  }

  .brand-sub {
    display: none;
  }
}
</style>
