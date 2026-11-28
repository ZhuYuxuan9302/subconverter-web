import { describe, expect, it } from 'vitest';
import { KNOWN_QUERY_KEYS, createDefaultState, createEmptySource } from '../src/data/wikiSpec';
import { buildSubUrl, parseSourceEntry, parseSubUrl, serializeSourceEntry } from '../src/utils/urlCodec';

describe('urlCodec', () => {
  it('parses and serializes per-source SubConverter-Extended prefixes accurately', () => {
    const raw = 'provider:HK,tag:机场A,interval:21600,proxy_direct:false,https://example.com/sub?a=1&b=2';
    const parsed = parseSourceEntry(raw);
    expect(parsed.provider).toBe('HK');
    expect(parsed.tag).toBe('机场A');
    expect(parsed.interval).toBe('21600');
    expect(parsed.proxyDirect).toBe('false');
    expect(parsed.rawUrl).toBe('https://example.com/sub?a=1&b=2');

    const serialized = serializeSourceEntry(parsed);
    expect(serialized).toBe(
      'tag:机场A,provider:HK,interval:21600,proxy_direct:false,https://example.com/sub?a=1&b=2',
    );
  });

  it('supports 1/0 boolean aliases when parsing proxy_direct and query booleans', () => {
    const parsedEntry = parseSourceEntry('proxy_direct:1,https://example.com/sub');
    expect(parsedEntry.proxyDirect).toBe('true');

    const result = parseSubUrl(
      'https://api.asailor.org/sub?target=clash&url=https%3A%2F%2Fexample.com%2Fsub&emoji=1&udp=0&scv=true',
    );
    expect(result.state.emoji).toBe('true');
    expect(result.state.udp).toBe('false');
    expect(result.state.scv).toBe('true');
  });

  it('round-trips every documented wiki parameter cleanly', () => {
    const state = createDefaultState();
    state.backendUrl = 'https://sub.example.com';
    state.target = 'clash';
    state.sources = [
      {
        ...createEmptySource('https://a.example/sub?token=abc'),
        tag: '机场A',
        provider: 'HK',
        interval: '21600',
        proxyDirect: 'false',
      },
      {
        ...createEmptySource('vless://uuid@host:443#node1'),
        tag: '自建',
        provider: '',
        interval: '',
        proxyDirect: 'unset',
      },
    ];
    state.config = 'https://example.com/custom.ini?v=1';
    state.group = 'MyGroup';
    state.filename = 'my-clash.yaml';
    state.ver = '4';
    state.interval = '86400';
    state.strict = 'true';
    state.dev_id = 'dev-123';
    state.upload = 'false';
    state.upload_path = '/gist/path';
    state.append_info = 'true';
    state.include = '香港|新加坡';
    state.exclude = '过期|剩余';
    state.rename = '`HK@香港`';
    state.emoji = 'true';
    state.add_emoji = 'true';
    state.remove_emoji = 'false';
    state.append_type = 'true';
    state.sort = 'true';
    state.sort_script = 'false';
    state.fdn = 'true';
    state.udp = 'true';
    state.tfo = 'false';
    state.scv = 'false';
    state.tls13 = 'true';
    state.new_name = 'true';
    state.list = 'false';
    state.script = 'false';
    state.expand = 'false';
    state.classic = 'true';
    state.insert = 'true';
    state.prepend = 'false';
    state.provider_proxy_direct = 'false';
    state.provider_headers = ['X-Subscription-Token', 'X-Client-Class'];
    state.explain = 'true';

    const url = buildSubUrl(state);
    const reparsed = parseSubUrl(url);

    expect(reparsed.recognizedKeys.length).toBe(KNOWN_QUERY_KEYS.length);
    expect(reparsed.unknownKeys).toEqual([]);
    expect(reparsed.state.backendUrl).toBe('https://sub.example.com');
    expect(reparsed.state.target).toBe('clash');
    expect(reparsed.state.sources).toHaveLength(2);
    expect(reparsed.state.sources[0].rawUrl).toBe('https://a.example/sub?token=abc');
    expect(reparsed.state.sources[0].tag).toBe('机场A');
    expect(reparsed.state.sources[0].provider).toBe('HK');
    expect(reparsed.state.sources[0].interval).toBe('21600');
    expect(reparsed.state.sources[0].proxyDirect).toBe('false');
    expect(reparsed.state.sources[1].rawUrl).toBe('vless://uuid@host:443#node1');
    expect(reparsed.state.sources[1].tag).toBe('自建');
    expect(reparsed.state.provider_headers).toEqual(['X-Subscription-Token', 'X-Client-Class']);
    expect(reparsed.state.rename).toBe('`HK@香港`');
    expect(reparsed.state.explain).toBe('true');
  });

  it('parses relative /sub paths and preserves unrecognized parameters', () => {
    const result = parseSubUrl(
      '/sub?target=singbox&url=https%3A%2F%2Fexample.com%2Fsub&custom_flag=abc',
      'http://localhost:25500',
    );
    expect(result.state.backendUrl).toBe('http://localhost:25500');
    expect(result.state.target).toBe('singbox');
    expect(result.unknownKeys).toEqual(['custom_flag']);
    expect(result.state.customParams).toHaveLength(1);
    expect(result.state.customParams[0]).toMatchObject({ key: 'custom_flag', value: 'abc' });

    const rebuilt = buildSubUrl(result.state);
    expect(rebuilt).toContain('custom_flag=abc');
  });
});
