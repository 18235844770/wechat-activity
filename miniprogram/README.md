# 微信小程序迁移

与仓库根目录 Node 服务共用同一套 `/api`，当前仅包含**线上已开放**的模块：统计、活动、群友、通知模板、当日运势、后台管理。

## 开发

1. 安装 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
2. 导入本项目目录：`miniprogram/`
3. **本地联调**：复制 `config.local.example.js` 为 `config.local.js`，填入本机 WLAN IP 与端口；在项目根目录执行 `set PORT=8080&& node server.js`（与 config 端口一致）
4. 默认请求 **`https://www.bzsd.online/api`**（见 `config.js`）。本地联调时用 `config.local.js` 覆盖；**上传/提审代码包不会包含** `config.local.js`（已在 `packOptions.ignore` 排除）。
5. 真机预览 / 体验版 / 提审：在 [微信公众平台](https://mp.weixin.qq.com) → 开发管理 → 开发设置 → **服务器域名** 配置：
   - **request 合法域名**：`https://www.bzsd.online`
   - **downloadFile 合法域名**：`https://www.bzsd.online`（群友头像、活动二维码等）
6. 仅本机连局域网后端时：开发者工具 → 详情 → 本地设置 → 勾选「不校验合法域名…」；`project.config.json` 中 `urlCheck: false` 便于本地调试。

## AppID

当前小程序 AppID：`wx7d4f95ba910e0ad6`（见 `project.config.json`）。

## 目录

| 路径 | 说明 |
|------|------|
| `services/api.js` | HTTP 封装，对齐 H5 `app.js` 的 API |
| `services/app-state.js` | 全局 state 同步（lite + ETag） |
| `utils/state.js` | `normalizeState`（从 H5 移植） |
| `utils/stats.js` | 统计页排行逻辑 |
| `data/guardian-list.js` | 守护兽元数据（由 `guardian-list.json` 生成，小程序不能 `require('.json')`） |

更新守护兽数据后请执行：`node scripts/build-guardian-list.js`（勿在 `.js` 末尾写错字面量 `\n`）。

## 待办（后续迭代）

- 活动 / 群友完整表单（发起人编辑、鸽子、QR 上传）
- 活动报名弹窗与 H5 一致的 24h 自动鸽子规则（已在服务端）
- Tab 根据 `uiSettings.menuVisibility` 动态裁剪
- 管理员：菜单与榜单可见性、运势指定