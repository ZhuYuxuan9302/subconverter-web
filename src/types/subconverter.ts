export type TriState = 'unset' | 'true' | 'false';

export type TargetFormat =
  | 'clash'
  | 'clashr'
  | 'surge'
  | 'quan'
  | 'quanx'
  | 'loon'
  | 'surfboard'
  | 'stash'
  | 'mellow'
  | 'singbox'
  | 'ss'
  | 'ssd'
  | 'ssr'
  | 'sssub'
  | 'v2ray'
  | 'v2rayn'
  | 'v2rayng'
  | 'shadowrocket'
  | 'trojan'
  | 'vless'
  | 'hysteria2'
  | 'mixed'
  | 'auto';

export interface SourceItem {
  id: string;
  rawUrl: string;
  tag: string;
  provider: string;
  interval: string;
  proxyDirect: TriState;
}

export interface CustomParam {
  id: string;
  key: string;
  value: string;
}

export interface SubConfigState {
  backendUrl: string;
  target: TargetFormat | string;
  sources: SourceItem[];

  // Input, config & output
  config: string;
  group: string;
  filename: string;
  ver: string;
  interval: string;
  strict: TriState;
  dev_id: string;
  upload: TriState;
  upload_path: string;
  append_info: TriState;

  // Node filtering & naming
  include: string;
  exclude: string;
  rename: string;
  emoji: TriState;
  add_emoji: TriState;
  remove_emoji: TriState;
  append_type: TriState;
  sort: TriState;
  sort_script: TriState;
  fdn: TriState;

  // Node options
  udp: TriState;
  tfo: TriState;
  scv: TriState;
  tls13: TriState;
  new_name: TriState;

  // Generation mode
  list: TriState;
  script: TriState;
  expand: TriState;
  classic: TriState;
  insert: TriState;
  prepend: TriState;

  // Provider extensions
  provider_proxy_direct: TriState;
  provider_headers: string[];

  // Diagnostics
  explain: TriState;

  // Extra unrecognized / custom query params
  customParams: CustomParam[];
}

export interface TargetInfo {
  value: TargetFormat;
  label: string;
  category: 'provider' | 'server' | 'auto';
  outputFormat: string;
  remoteSubMode: string;
  parserPath: string;
  supportsProviderPrefix: boolean;
  supportsTagPrefix: boolean;
  intervalSupport: 'any' | 'positive' | 'none';
  supportsProxyDirect: boolean;
  supportsProviderHeaders: boolean;
  notes?: string;
}

export interface ValidationIssue {
  level: 'error' | 'warning' | 'info';
  field: string;
  message: string;
}

export interface ParseResult {
  state: SubConfigState;
  recognizedKeys: string[];
  unknownKeys: string[];
  warnings: string[];
  endpointPath: string;
}
