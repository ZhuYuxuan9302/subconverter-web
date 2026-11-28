# SubConverter-Extended 可视化配置台 (Vue 3)

基于 Vue 3 + TypeScript + Vite 构建的 [SubConverter-Extended](https://github.com/Aethersailor/SubConverter-Extended/wiki) 前端可视化配置工具，完整覆盖官方 Wiki 中的 `/sub` 查询参数、单条输入扩展前缀以及现有转换链接的反向解析。

## 功能特性

- **完整 Wiki `/sub` 参数可视化**：
  - 全部 22 种显式 `target` 与 `auto`（含远程订阅拉取方式与解析路径提示）
  - 多条输入源（`|` 分隔）与单条扩展前缀编辑器：`tag:`、`provider:`、`interval:`、`proxy_direct:`
  - 输入、外部配置与输出：`config`、`group`、`filename`、`ver`、`interval`、`strict`、`dev_id`、`upload`、`upload_path`、`append_info`
  - 节点筛选与名称：`include`、`exclude`、`rename`、`emoji`、`add_emoji`、`remove_emoji`、`append_type`、`sort`、`sort_script`、`fdn`
  - 节点选项：`udp`、`tfo`、`scv`、`tls13`、`new_name`
  - 生成方式：`list`、`script`、`expand`、`classic`、`insert`、`prepend`
  - Provider 扩展：`provider_proxy_direct`、`provider_headers`
  - 请求诊断与自定义参数：`explain`，以及未知/自定义查询参数键值编辑
- **双向 URL 解析**：粘贴完整 `/sub?...` URL、相对路径或查询参数串，自动解码并还原所有参数与单条前缀，保留未知参数。
- **Wiki 兼容性实时校验**：校验 `interval:`、`proxy_direct:`、`provider_headers` 保留头与目标兼容限制，并提示 `emojis.enabled`（v1.11.1+）、`scv=true` 与敏感字段注意事项。
- **实时预览、二维码与诊断联调**：实时生成编码后的订阅 URL、`explain=true` 诊断链接、二维码，并支持直接探测后端 `/sub?explain=true`、`/version` 与 `/healthz`。

## 本地开发

```bash
npm install
npm run dev
```

## 测试与构建

```bash
npm test
npm run build
```
