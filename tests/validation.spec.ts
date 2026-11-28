import { describe, expect, it } from 'vitest';
import { createDefaultState, createEmptySource } from '../src/data/wikiSpec';
import { validateState } from '../src/utils/validation';

describe('validateState', () => {
  it('flags interval: on surfboard/loon and node links as errors', () => {
    const state = createDefaultState();
    state.target = 'surfboard';
    state.sources = [
      {
        ...createEmptySource('https://example.com/sub'),
        interval: '3600',
      },
    ];
    const issues = validateState(state);
    expect(issues.some((i) => i.level === 'error' && i.message.includes('surfboard'))).toBe(true);

    state.target = 'clash';
    state.sources = [
      {
        ...createEmptySource('vless://uuid@example.com:443#test'),
        interval: '3600',
        proxyDirect: 'true',
      },
    ];
    const nodeIssues = validateState(state);
    expect(nodeIssues.filter((i) => i.level === 'error').length).toBe(2);
  });

  it('validates provider_headers reserved names and target constraints', () => {
    const state = createDefaultState();
    state.target = 'quanx';
    state.sources = [createEmptySource('https://example.com/sub')];
    state.provider_headers = ['Cookie', 'X-Custom-Token', 'X-Custom-Token'];

    const issues = validateState(state);
    expect(issues.some((i) => i.level === 'error' && i.message.includes('仅支持 target=clash 或 target=stash'))).toBe(true);
    expect(issues.some((i) => i.level === 'error' && i.message.includes('保留头名称'))).toBe(true);
    expect(issues.some((i) => i.level === 'error' && i.message.includes('重复'))).toBe(true);
  });

  it('requires positive interval for surge and stash', () => {
    const state = createDefaultState();
    state.target = 'surge';
    state.sources = [
      {
        ...createEmptySource('https://example.com/sub'),
        interval: '0',
      },
    ];
    const issues = validateState(state);
    expect(issues.some((i) => i.level === 'error' && i.message.includes('正整数'))).toBe(true);
  });
});
