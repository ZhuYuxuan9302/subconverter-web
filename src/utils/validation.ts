import { RESERVED_PROVIDER_HEADERS, getTargetInfo } from '../data/wikiSpec';
import type { SubConfigState, ValidationIssue } from '../types/subconverter';
import { isRemoteHttpUrl } from './urlCodec';

const HEADER_NAME_REGEX = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

export function validateState(state: SubConfigState): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const target = state.target.trim().toLowerCase();
  const targetInfo = getTargetInfo(target);

  if (!target) {
    issues.push({
      level: 'error',
      field: 'target',
      message: 'target 为必填参数，请选择或输入目标格式。',
    });
  } else if (target === 'auto') {
    issues.push({
      level: 'warning',
      field: 'target',
      message:
        'Wiki 建议显式指定 target：auto 依赖请求 User-Agent，可能受反代改写或客户端差异影响。',
    });
  } else if (!targetInfo) {
    issues.push({
      level: 'warning',
      field: 'target',
      message: `target="${state.target}" 不在当前正式 Release 显式目标列表中。`,
    });
  }

  // Sources validation
  const nonEmptySources = state.sources.filter((s) => s.rawUrl.trim().length > 0);
  if (nonEmptySources.length === 0 && state.insert !== 'true') {
    issues.push({
      level: 'info',
      field: 'url',
      message: '尚未填写订阅或节点链接。除非后端已启用插入节点（insert），否则 /sub 请求需要 url。',
    });
  }

  nonEmptySources.forEach((src, index) => {
    const idxLabel = `第 ${index + 1} 条输入`;
    const isRemote = isRemoteHttpUrl(src.rawUrl);

    if (src.tag.includes(',')) {
      issues.push({
        level: 'error',
        field: `source-${index}-tag`,
        message: `${idxLabel} 的 tag: 不能包含英文逗号 ","。`,
      });
    }
    if (src.provider.includes(',')) {
      issues.push({
        level: 'error',
        field: `source-${index}-provider`,
        message: `${idxLabel} 的 provider: 不能包含英文逗号 ","。`,
      });
    }

    if (src.provider.trim() && targetInfo && !targetInfo.supportsProviderPrefix) {
      issues.push({
        level: 'info',
        field: `source-${index}-provider`,
        message: `${idxLabel} 设置了 provider:，但目标 ${target} 不作为客户端原生远程资源名称使用。`,
      });
    }

    if (src.interval.trim()) {
      const parsedInt = Number(src.interval.trim());
      if (!Number.isInteger(parsedInt)) {
        issues.push({
          level: 'error',
          field: `source-${index}-interval`,
          message: `${idxLabel} 的 interval: 必须为整数（单位：秒）。`,
        });
      } else if (!isRemote) {
        issues.push({
          level: 'error',
          field: `source-${index}-interval`,
          message: `${idxLabel} 不是 HTTP(S) 远程订阅，节点链接使用 interval: 会返回 HTTP 400。`,
        });
      } else if (targetInfo) {
        if (targetInfo.intervalSupport === 'none') {
          issues.push({
            level: 'error',
            field: `source-${index}-interval`,
            message: `目标 ${target} 不支持单条订阅 interval: 前缀，服务端将返回 HTTP 400。`,
          });
        } else if (targetInfo.intervalSupport === 'positive' && parsedInt <= 0) {
          issues.push({
            level: 'error',
            field: `source-${index}-interval`,
            message: `目标 ${target} 的 interval: 仅接受正整数（> 0）。`,
          });
        }
      }
    }

    if (src.proxyDirect !== 'unset') {
      if (!isRemote) {
        issues.push({
          level: 'error',
          field: `source-${index}-proxyDirect`,
          message: `${idxLabel} 不是远程订阅，节点链接使用 proxy_direct: 会返回 HTTP 400。`,
        });
      } else if (targetInfo && !targetInfo.supportsProxyDirect) {
        issues.push({
          level: 'error',
          field: `source-${index}-proxyDirect`,
          message: `proxy_direct: 仅适用于会生成 Clash/ClashR Provider 的远程订阅，目标 ${target} 将返回 HTTP 400。`,
        });
      } else if (state.list === 'true') {
        issues.push({
          level: 'warning',
          field: `source-${index}-proxyDirect`,
          message: `${idxLabel} 设置了 proxy_direct:，但当前启用了 list=true（将改为后端解析，不生成 Provider）。`,
        });
      }
    }
  });

  // Integer query params
  if (state.ver.trim() && !/^\d+$/.test(state.ver.trim())) {
    issues.push({
      level: 'error',
      field: 'ver',
      message: 'ver（Surge 主版本）应为非负整数，例如 4 或 5。',
    });
  }
  if (state.interval.trim() && !/^\d+$/.test(state.interval.trim())) {
    issues.push({
      level: 'error',
      field: 'interval',
      message: 'interval（托管配置更新间隔）应为整数（秒）。',
    });
  }

  // Regex checks for include / exclude
  for (const [key, val] of [
    ['include', state.include],
    ['exclude', state.exclude],
  ] as const) {
    if (val.trim()) {
      try {
        new RegExp(val);
      } catch {
        issues.push({
          level: 'warning',
          field: key,
          message: `${key} 正则表达式在标准 JS 引擎下解析异常，请确认符合后端 PCRE2/正则语法。`,
        });
      }
    }
  }

  // Security & semantic notes
  if (state.scv === 'true') {
    issues.push({
      level: 'warning',
      field: 'scv',
      message: '已开启 scv=true（跳过 TLS 证书校验），会降低连接安全性。',
    });
  }

  if (state.emoji === 'true' || state.add_emoji === 'true' || state.remove_emoji === 'true') {
    issues.push({
      level: 'info',
      field: 'emoji',
      message:
        '自 v1.11.1 起，内置 Emoji 添加/清理受服务端主配置 emojis.enabled 总开关约束（默认关闭）；若未生效请用 explain=true 检查。',
    });
  }

  if (state.dev_id.trim() || state.upload_path.trim()) {
    issues.push({
      level: 'info',
      field: 'sensitive',
      message: 'dev_id 与 upload_path 属于敏感信息，请勿公开分享生成后的链接。',
    });
  }

  if (state.upload === 'true' && state.explain === 'true') {
    issues.push({
      level: 'info',
      field: 'upload',
      message: '同时开启 explain=true 时，诊断模式会抑制 upload 上传行为。',
    });
  }

  if (state.provider_proxy_direct !== 'unset' && target !== 'clash' && target !== 'clashr' && target !== 'auto') {
    issues.push({
      level: 'warning',
      field: 'provider_proxy_direct',
      message: `provider_proxy_direct 仅适用于 Clash/ClashR Provider，对目标 ${target} 无效。`,
    });
  }

  if (state.provider_headers.length > 0) {
    if (target !== 'clash' && target !== 'stash' && target !== 'auto') {
      issues.push({
        level: 'error',
        field: 'provider_headers',
        message: `provider_headers 仅支持 target=clash 或 target=stash，目标 ${target} 会被拒绝或无效。`,
      });
    }
    if (state.provider_headers.length > 16) {
      issues.push({
        level: 'error',
        field: 'provider_headers',
        message: 'provider_headers 最多只能选择 16 个请求头。',
      });
    }
    const joinedLen = state.provider_headers.join(',').length;
    if (joinedLen > 1024) {
      issues.push({
        level: 'error',
        field: 'provider_headers',
        message: 'provider_headers 名称列表总长度不能超过 1024 字符。',
      });
    }
    const seen = new Set<string>();
    for (const h of state.provider_headers) {
      const lower = h.trim().toLowerCase();
      if (!HEADER_NAME_REGEX.test(h.trim())) {
        issues.push({
          level: 'error',
          field: 'provider_headers',
          message: `请求头名称 "${h}" 格式无效。`,
        });
      }
      if (seen.has(lower)) {
        issues.push({
          level: 'error',
          field: 'provider_headers',
          message: `请求头 "${h}" 重复，服务端将返回 HTTP 400。`,
        });
      }
      seen.add(lower);
      if (
        RESERVED_PROVIDER_HEADERS.has(lower) ||
        lower.startsWith('cf-') ||
        lower.startsWith('proxy-')
      ) {
        issues.push({
          level: 'error',
          field: 'provider_headers',
          message: `请求头 "${h}" 属于保留头名称，不允许通过 provider_headers 选择。`,
        });
      }
    }
  }

  return issues;
}
