const config = require("../config");

function apiUrl(path) {
  const base = `${config.apiOrigin.replace(/\/$/, "")}${config.apiBase}`;
  const sep = path.includes("?") ? "&" : "?";
  return `${base}${path}${sep}_=${Date.now()}`;
}

function memberAvatarUrl(memberId, version = "") {
  const v = version ? `&v=${encodeURIComponent(version)}` : "";
  return `${config.apiOrigin.replace(/\/$/, "")}${config.apiBase}/members/${encodeURIComponent(memberId)}/avatar-file?_${Date.now()}${v}`;
}

function activityQrUrl(activityId) {
  return `${config.apiOrigin.replace(/\/$/, "")}${config.apiBase}/activities/${encodeURIComponent(activityId)}/qr?_${Date.now()}`;
}

function guardianAssetUrl(relativePath) {
  const path = String(relativePath || "").replace(/^\//, "");
  return `${config.assetOrigin.replace(/\/$/, "")}/${path}`;
}

function request(path, options = {}) {
  const adminToken = wx.getStorageSync("wechat-admin-token") || "";
  const method = options.method || "GET";
  const header = {
    "Content-Type": "application/json",
    "Cache-Control": "no-cache",
    ...(adminToken ? { "X-Admin-Token": adminToken } : {}),
    ...(options.header || {})
  };
  if (options.etag) header["If-None-Match"] = options.etag;

  return new Promise((resolve, reject) => {
    wx.request({
      url: typeof path === "string" && path.startsWith("http") ? path : apiUrl(path),
      method,
      data: options.data,
      header,
      success(res) {
        if (res.statusCode === 304) {
          resolve({ notModified: true, headers: res.header || {} });
          return;
        }
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve({ data: res.data, headers: res.header || {}, statusCode: res.statusCode });
          return;
        }
        const msg = (res.data && res.data.error) || `请求失败 (${res.statusCode})`;
        reject(new Error(msg));
      },
      fail(err) {
        reject(new Error(err.errMsg || "网络错误"));
      }
    });
  });
}

async function loadLiteState(etag) {
  return request("/state?lite=1", { etag });
}

async function saveMember(member, changedFields) {
  const res = await request("/members", { method: "POST", data: { member, changedFields } });
  return res.data.member;
}

async function saveActivity(activity, changedFields) {
  const res = await request("/activities", { method: "POST", data: { activity, changedFields } });
  return res.data.activity;
}

async function drawFortune(nickname) {
  const res = await request("/fortune/draw", { method: "POST", data: { nickname } });
  return res.data.entry;
}

async function prayFortune(nickname) {
  const res = await request("/fortune/pray", { method: "POST", data: { nickname } });
  return res.data.entry;
}

async function adminLogin(password) {
  const res = await request("/admin/login", { method: "POST", data: { password } });
  return res.data;
}

async function adminStatus() {
  const res = await request("/admin/status");
  return res.data;
}

module.exports = {
  apiUrl,
  memberAvatarUrl,
  activityQrUrl,
  guardianAssetUrl,
  request,
  loadLiteState,
  saveMember,
  saveActivity,
  drawFortune,
  prayFortune,
  adminLogin,
  adminStatus
};