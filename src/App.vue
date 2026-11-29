<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import {
  BookOpen,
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

const state = ref<SubConfigState>(createDefaultState());
const theme = ref<'light' | 'dark'>('light');
const paramSearch = ref('');
const lastParseResult = ref<ParseResult | null>(null);
const parseError = ref('');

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

function resetAll() {
  state.value = createDefaultState();
  lastParseResult.value = null;
  parseError.value = '';
}

function handleParseUrl(rawInput: string) {
  parseError.value = '';
  try {
    const result = parseSubUrl(rawInput, state.value.backendUrl);
    state.value = result.state;
    lastParseResult.value = result;
  } catch (err) {
    lastParseResult.value = null;
    parseError.value = err instanceof Error ? err.message : String(err);
  }
}

const selectedTargetInfo = computed(() => getTargetInfo(state.value.target));
const validationIssues = computed(() => validateState(state.value));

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
    <header class="topbar">
      <div class="topbar-inner">
        <div class="brand">
          <div class="brand-badge">SCE</div>
          <div>
            <h1 class="brand-title">SubConverter-Extended 可视化配置台</h1>
            <p class="brand-sub">
              完整覆盖官方 Wiki 全部 <code>/sub</code> 参数、单条 Provider 前缀与现有链接双向解析
            </p>
          </div>
        </div>

        <div class="topbar-actions">
          <div class="search-wrap">
            <Search :size="15" class="search-icon" />
            <input
              v-model="paramSearch"
              type="search"
              class="input search-input"
              placeholder="搜索参数名或中文说明，如 proxy_direct / scv..."
            />
          </div>

          <a
            href="https://github.com/Aethersailor/SubConverter-Extended/wiki"
            target="_blank"
            rel="noopener noreferrer"
            class="btn btn-sm"
          >
            <BookOpen :size="15" />
            官方 Wiki
          </a>
          <button type="button" class="btn btn-sm" @click="toggleTheme">
            <Sun v-if="theme === 'dark'" :size="15" />
            <Moon v-else :size="15" />
            {{ theme === 'dark' ? '浅色' : '深色' }}
          </button>
          <button type="button" class="btn btn-sm btn-danger-ghost" @click="resetAll">
            <RotateCcw :size="15" />
            重置全部
          </button>
        </div>
      </div>
    </header>

    <main class="main-container">
      <UrlParserPanel
        :last-parse-result="lastParseResult"
        :parse-error="parseError"
        @parse="handleParseUrl"
      />

      <div class="workspace-grid">
        <div class="config-column">
          <!-- 1. Backend & Target -->
          <ConfigSectionCard
            v-if="matches('backend', '后端', 'target', '目标格式', 'clash', 'surge', 'singbox')"
            title="1. 后端实例与目标格式"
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
                <span v-if="selectedTargetInfo?.notes" class="field-hint">
                  {{ selectedTargetInfo.notes }}
                </span>
              </div>
            </div>
          </ConfigSectionCard>

          <!-- 2. Sources -->
          <ConfigSectionCard
            v-if="matches('url', '订阅', '节点', 'provider:', 'tag:', 'interval:', 'proxy_direct:')"
            title="2. 订阅链接与节点"
            subtitle="支持多条订阅或节点分享链接（url 及扩展前缀），以及单条 tag: / provider: / interval: / proxy_direct: 语法"
            :active-count="sourceActiveCount"
          >
            <template #icon><Link :size="17" /></template>
            <SourceListEditor v-model="state.sources" :target="state.target" />
          </ConfigSectionCard>

          <!-- 3. Input, Config & Output -->
          <ConfigSectionCard
            v-if="
              matches(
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
              )
            "
            title="3. 输入、外部配置与输出参数"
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
                    class="preset-chip"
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
            v-if="
              matches(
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
              )
            "
            title="4. 节点筛选与名称处理"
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
            v-if="matches('udp', 'tfo', 'scv', 'tls13', 'new_name', '节点选项')"
            title="5. 节点协议与连接选项"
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
            v-if="matches('list', 'script', 'expand', 'classic', 'insert', 'prepend', '生成方式')"
            title="6. 生成方式与规则集模式"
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
            v-if="matches('provider_proxy_direct', 'provider_headers', 'provider')"
            title="7. Provider 专属扩展参数"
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
            v-if="matches('explain', '诊断', '自定义', '未知')"
            title="8. 请求诊断与未知/自定义参数"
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
                  <button type="button" class="btn btn-sm" @click="addCustomParam">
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
                      class="btn btn-sm btn-danger-ghost"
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

        <ResultPanel :state="state" :issues="validationIssues" />
      </div>
    </main>
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.topbar {
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border);
  padding: 0.85rem 1.25rem;
}

.topbar-inner {
  max-width: 1440px;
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
  gap: 0.75rem;
}

.brand-badge {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: linear-gradient(135deg, #2563eb, #0ea5e9);
  color: #ffffff;
  font-weight: 800;
  font-size: 0.9rem;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.brand-title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 800;
}

.brand-sub {
  margin: 0.1rem 0 0;
  font-size: 0.78rem;
  color: var(--text-faint);
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.search-wrap {
  position: relative;
  width: 280px;
}

.search-icon {
  position: absolute;
  left: 0.65rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-faint);
  pointer-events: none;
}

.search-input {
  padding-left: 2rem;
  padding-top: 0.38rem;
  padding-bottom: 0.38rem;
  font-size: 0.83rem;
}

.main-container {
  max-width: 1440px;
  width: 100%;
  margin: 0 auto;
  padding: 1.15rem 1.25rem 2.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.workspace-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.75fr) minmax(320px, 1fr);
  gap: 1rem;
  align-items: start;
}

.config-column {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.preset-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.15rem;
}

.preset-chip {
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-muted);
  border-radius: 999px;
  padding: 0.18rem 0.6rem;
  font-size: 0.74rem;
  cursor: pointer;
  transition: all 0.12s ease;
}

.preset-chip:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.preset-chip.active {
  background: var(--primary-soft);
  border-color: var(--primary);
  color: var(--primary);
  font-weight: 600;
}

.custom-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.custom-list {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  margin-top: 0.35rem;
}

.custom-row {
  display: grid;
  grid-template-columns: 1fr 1.4fr auto;
  gap: 0.45rem;
  align-items: center;
}

@media (max-width: 1080px) {
  .workspace-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .search-wrap {
    width: 100%;
  }

  .custom-row {
    grid-template-columns: 1fr;
  }
}
</style>
