/** 默认线上；本地开发请配置 config.local.js（见 config.local.example.js） */
const defaults = {
  apiOrigin: "https://www.bzsd.online",
  assetOrigin: "https://www.bzsd.online",
  apiBase: "/api"
};

let local = {};
try {
  local = require("./config.local.js");
} catch (_) {
  // 无 config.local.js 时使用 defaults
}

module.exports = {
  ...defaults,
  ...local,
  apiBase: local.apiBase || defaults.apiBase
};