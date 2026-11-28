import {
  KNOWN_QUERY_KEY_SET,
  createDefaultState,
  createEmptySource,
} from '../data/wikiSpec';
import type {
  CustomParam,
  ParseResult,
  SourceItem,
  SubConfigState,
  TriState,
} from '../types/subconverter';

const PREFIX_KEY_REGEX = /^(tag|provider|interval|proxy_direct):([^,]*),(.*)$/s;

export function parseTriState(raw: string | null | undefined): TriState {
  if (raw === null || raw === undefined) return 'unset';
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') return 'true';
  if (normalized === 'false' || normalized === '0') return 'false';
  return 'unset';
}

export function isRemoteHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed);
}

/**
 * Parse one input item from `url` (after splitting by `|`), extracting
 * SubConverter-Extended prefixes: `tag:`, `provider:`, `interval:`, `proxy_direct:`.
 */
export function parseSourceEntry(entry: string): SourceItem {
  const item = createEmptySource('');
  let rest = entry.trim();

  // Safety bound in case of malformed repeated prefixes
  let guard = 0;
  while (guard < 10) {
    guard++;
    const match = rest.match(PREFIX_KEY_REGEX);
    if (!match) break;

    const [, prefixKey, prefixVal, remaining] = match;
    if (prefixKey === 'tag') {
      item.tag = prefixVal;
    } else if (prefixKey === 'provider') {
      item.provider = prefixVal;
    } else if (prefixKey === 'interval') {
      item.interval = prefixVal;
    } else if (prefixKey === 'proxy_direct') {
      item.proxyDirect = parseTriState(prefixVal);
    }
    rest = remaining.trim();
  }

  item.rawUrl = rest;
  return item;
}

/**
 * Serialize a single SourceItem back into `prefix:val,...,rawUrl` format.
 */
export function serializeSourceEntry(item: SourceItem): string {
  const raw = item.rawUrl.trim();
  if (!raw) return '';

  const prefixes: string[] = [];
  if (item.tag.trim()) {
    prefixes.push(`tag:${item.tag.trim()}`);
  }
  if (item.provider.trim()) {
    prefixes.push(`provider:${item.provider.trim()}`);
  }
  if (item.interval.trim()) {
    prefixes.push(`interval:${item.interval.trim()}`);
  }
  if (item.proxyDirect !== 'unset') {
    prefixes.push(`proxy_direct:${item.proxyDirect}`);
  }

  return prefixes.length > 0 ? `${prefixes.join(',')},${raw}` : raw;
}

export function serializeAllSources(sources: SourceItem[]): string {
  return sources
    .map(serializeSourceEntry)
    .filter((s) => s.length > 0)
    .join('|');
}

export function normalizeBackendUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return 'https://api.asailor.org';
  return trimmed.replace(/\/+$/, '').replace(/\/(sub|inspect|version|healthz)$/i, '');
}

/**
 * Build a complete `/sub?...` URL from the visual configuration state.
 */
export function buildSubUrl(
  state: SubConfigState,
  options?: { forceExplain?: boolean },
): string {
  const base = normalizeBackendUrl(state.backendUrl);
  const params = new URLSearchParams();

  if (state.target.trim()) {
    params.set('target', state.target.trim());
  }

  const combinedUrl = serializeAllSources(state.sources);
  if (combinedUrl) {
    params.set('url', combinedUrl);
  }

  const stringFields: Array<[keyof SubConfigState, string]> = [
    ['config', state.config],
    ['group', state.group],
    ['filename', state.filename],
    ['ver', state.ver],
    ['interval', state.interval],
    ['dev_id', state.dev_id],
    ['upload_path', state.upload_path],
    ['include', state.include],
    ['exclude', state.exclude],
    ['rename', state.rename],
  ];

  for (const [key, value] of stringFields) {
    const trimmed = value.trim();
    if (trimmed !== '') {
      params.set(key, trimmed);
    }
  }

  const triStateFields: Array<[keyof SubConfigState, TriState]> = [
    ['strict', state.strict],
    ['upload', state.upload],
    ['append_info', state.append_info],
    ['emoji', state.emoji],
    ['add_emoji', state.add_emoji],
    ['remove_emoji', state.remove_emoji],
    ['append_type', state.append_type],
    ['sort', state.sort],
    ['sort_script', state.sort_script],
    ['fdn', state.fdn],
    ['udp', state.udp],
    ['tfo', state.tfo],
    ['scv', state.scv],
    ['tls13', state.tls13],
    ['new_name', state.new_name],
    ['list', state.list],
    ['script', state.script],
    ['expand', state.expand],
    ['classic', state.classic],
    ['insert', state.insert],
    ['prepend', state.prepend],
    ['provider_proxy_direct', state.provider_proxy_direct],
  ];

  for (const [key, val] of triStateFields) {
    if (val !== 'unset') {
      params.set(key, val);
    }
  }

  const cleanedHeaders = state.provider_headers
    .map((h) => h.trim())
    .filter((h) => h.length > 0);
  if (cleanedHeaders.length > 0) {
    params.set('provider_headers', cleanedHeaders.join(','));
  }

  if (options?.forceExplain) {
    params.set('explain', 'true');
  } else if (state.explain !== 'unset') {
    params.set('explain', state.explain);
  }

  for (const cp of state.customParams) {
    const k = cp.key.trim();
    if (k) {
      params.set(k, cp.value);
    }
  }

  const queryString = params.toString();
  return queryString ? `${base}/sub?${queryString}` : `${base}/sub`;
}

/**
 * Parse a full URL, relative `/sub?...` path, or raw query string into SubConfigState.
 */
export function parseSubUrl(input: string, fallbackBackend = 'https://api.asailor.org'): ParseResult {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('请输入要解析的订阅转换 URL 或查询参数字符串');
  }

  const state = createDefaultState();
  state.backendUrl = normalizeBackendUrl(fallbackBackend);
  const warnings: string[] = [];
  const recognizedKeys: string[] = [];
  const unknownKeys: string[] = [];

  let queryStr = '';
  let endpointPath = '/sub';

  if (/^https?:\/\//i.test(trimmed)) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new Error('URL 格式无效，请检查协议头和字符格式');
    }
    state.backendUrl = `${parsed.protocol}//${parsed.host}`;
    endpointPath = parsed.pathname || '/sub';
    queryStr = parsed.search.startsWith('?') ? parsed.search.slice(1) : parsed.search;
    if (endpointPath !== '/sub' && !endpointPath.endsWith('/sub')) {
      warnings.push(`输入路径为 "${endpointPath}"，已提取其查询参数并按 /sub 参数解析。`);
    }
  } else {
    const qIndex = trimmed.indexOf('?');
    if (qIndex >= 0) {
      endpointPath = trimmed.slice(0, qIndex) || '/sub';
      queryStr = trimmed.slice(qIndex + 1);
    } else if (trimmed.includes('=')) {
      queryStr = trimmed.replace(/^\?/, '');
    } else {
      throw new Error('未检测到有效的查询参数（缺少 ? 或 key=value 参数对）');
    }
  }

  const searchParams = new URLSearchParams(queryStr);
  const customParams: CustomParam[] = [];
  const seenKeys = new Set<string>();

  for (const [key, value] of searchParams.entries()) {
    if (seenKeys.has(key)) {
      warnings.push(`参数 "${key}" 在 URL 中重复出现，已采用最后一个值。`);
    }
    seenKeys.add(key);

    if (KNOWN_QUERY_KEY_SET.has(key)) {
      recognizedKeys.push(key);
    } else {
      unknownKeys.push(key);
    }

    switch (key) {
      case 'target':
        state.target = value.trim() || 'clash';
        break;
      case 'url': {
        const parts = value.split('|').filter((p) => p.trim().length > 0);
        if (parts.length > 0) {
          state.sources = parts.map(parseSourceEntry);
        } else {
          state.sources = [createEmptySource('')];
        }
        break;
      }
      case 'config':
        state.config = value;
        break;
      case 'group':
        state.group = value;
        break;
      case 'filename':
        state.filename = value;
        break;
      case 'ver':
        state.ver = value;
        break;
      case 'interval':
        state.interval = value;
        break;
      case 'dev_id':
        state.dev_id = value;
        break;
      case 'upload_path':
        state.upload_path = value;
        break;
      case 'include':
        state.include = value;
        break;
      case 'exclude':
        state.exclude = value;
        break;
      case 'rename':
        state.rename = value;
        break;
      case 'provider_headers':
        state.provider_headers = value
          .split(',')
          .map((h) => h.trim())
          .filter((h) => h.length > 0);
        break;

      // TriState boolean fields
      case 'strict':
      case 'upload':
      case 'append_info':
      case 'emoji':
      case 'add_emoji':
      case 'remove_emoji':
      case 'append_type':
      case 'sort':
      case 'sort_script':
      case 'fdn':
      case 'udp':
      case 'tfo':
      case 'scv':
      case 'tls13':
      case 'new_name':
      case 'list':
      case 'script':
      case 'expand':
      case 'classic':
      case 'insert':
      case 'prepend':
      case 'provider_proxy_direct':
      case 'explain': {
        const parsedBool = parseTriState(value);
        if (parsedBool === 'unset' && value.trim() !== '') {
          warnings.push(`参数 "${key}" 的值 "${value}" 不是标准的 true/false，已重置为默认未设置。`);
        }
        state[key] = parsedBool;
        break;
      }

      default:
        customParams.push({
          id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
          key,
          value,
        });
        break;
    }
  }

  state.customParams = customParams;

  if (!searchParams.has('target')) {
    warnings.push('原链接未显式包含 target 参数，已默认选中 clash。');
  }

  if (unknownKeys.length > 0) {
    warnings.push(
      `检测到 ${unknownKeys.length} 个未在 Wiki 文档中列出的参数（${unknownKeys.join(', ')}），已保留在「扩展/未知参数」中。`,
    );
  }

  return {
    state,
    recognizedKeys: Array.from(new Set(recognizedKeys)),
    unknownKeys: Array.from(new Set(unknownKeys)),
    warnings,
    endpointPath,
  };
}
