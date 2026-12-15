const { STORAGE_STATE, STORAGE_STATE_VERSION, STORAGE_ADMIN_TOKEN } = require("../utils/constants");
const { normalizeState, mergeStateMedia } = require("../utils/state");
const api = require("./api");

let refreshPromise = null;
/** onLaunch 里传入的 App 实例，避免过早 getApp() 为 undefined */
let appRef = null;

function bindApp(app) {
  appRef = app;
}

function resolveApp() {
  if (appRef) return appRef;
  try {
    return getApp();
  } catch (_) {
    return null;
  }
}

function requireApp() {
  const app = resolveApp();
  if (!app || !app.globalData) {
    throw new Error("App 未初始化");
  }
  return app;
}

function getAppState() {
  const app = resolveApp();
  return app ? app.globalData.state : null;
}

function getUiSettings() {
  const state = getAppState();
  return state?.uiSettings || { menuVisibility: {}, rankingVisibility: {} };
}

function setGlobalState(state, etag) {
  const app = requireApp();
  app.globalData.state = state;
  if (etag) {
    app.globalData.stateVersion = etag;
    wx.setStorageSync(STORAGE_STATE_VERSION, etag);
  }
  wx.setStorageSync(STORAGE_STATE, state);
  return state;
}

function loadCachedState() {
  try {
    const cached = wx.getStorageSync(STORAGE_STATE);
    if (cached && cached.members) return normalizeState(cached);
  } catch (_) {}
  return null;
}

async function refreshState(options = {}) {
  if (refreshPromise && !options.force) return refreshPromise;

  refreshPromise = (async () => {
    const app = requireApp();
    const etag = options.force ? "" : wx.getStorageSync(STORAGE_STATE_VERSION) || app.globalData.stateVersion || "";
    const previous = app.globalData.state || loadCachedState() || normalizeState({ members: [], activities: [] });

    try {
      const res = await api.loadLiteState(etag);
      if (res.notModified) return previous;

      const etagHeader = res.headers["X-State-Version"] || res.headers["ETag"] || res.headers["x-state-version"] || "";
      const merged = mergeStateMedia(previous, normalizeState(res.data));
      setGlobalState(merged, etagHeader);
      return merged;
    } catch (error) {
      if (previous.members.length) return previous;
      throw error;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

function upsertActivity(activity) {
  const app = resolveApp();
  if (!app) return;
  const state = app.globalData.state;
  if (!state) return;
  const index = state.activities.findIndex((item) => item.id === activity.id);
  const normalized = normalizeState({ ...state, activities: [activity] }).activities[0];
  if (index >= 0) state.activities[index] = { ...state.activities[index], ...normalized };
  else state.activities.push(normalized);
  setGlobalState(state, app.globalData.stateVersion);
}

function upsertMember(member) {
  const app = resolveApp();
  if (!app) return;
  const state = app.globalData.state;
  if (!state) return;
  const index = state.members.findIndex((item) => item.id === member.id);
  const normalized = normalizeState({ ...state, members: [member] }).members[0];
  if (index >= 0) state.members[index] = { ...state.members[index], ...normalized };
  else state.members.push(normalized);
  setGlobalState(state, app.globalData.stateVersion);
}

function upsertFortune(entry) {
  const app = resolveApp();
  if (!app) return;
  const state = app.globalData.state;
  if (!state) return;
  const index = state.dailyFortunes.findIndex((item) => item.id === entry.id);
  if (index >= 0) state.dailyFortunes[index] = entry;
  else state.dailyFortunes.push(entry);
  setGlobalState(state, app.globalData.stateVersion);
}

function setAdminToken(token) {
  const app = requireApp();
  app.globalData.adminToken = token || "";
  app.globalData.isAdmin = Boolean(token);
  if (token) wx.setStorageSync(STORAGE_ADMIN_TOKEN, token);
  else wx.removeStorageSync(STORAGE_ADMIN_TOKEN);
}

function initAdminFromStorage(app) {
  const target = app || resolveApp();
  if (!target || !target.globalData) return Promise.resolve(false);

  const token = wx.getStorageSync(STORAGE_ADMIN_TOKEN) || "";
  target.globalData.adminToken = token;
  target.globalData.isAdmin = false;
  if (!token) return Promise.resolve(false);

  return api
    .adminStatus()
    .then(() => {
      target.globalData.isAdmin = true;
      return true;
    })
    .catch(() => {
      if (target.globalData) {
        target.globalData.adminToken = "";
        target.globalData.isAdmin = false;
      }
      wx.removeStorageSync(STORAGE_ADMIN_TOKEN);
      return false;
    });
}

module.exports = {
  bindApp,
  getAppState,
  getUiSettings,
  refreshState,
  loadCachedState,
  setGlobalState,
  upsertActivity,
  upsertMember,
  upsertFortune,
  setAdminToken,
  initAdminFromStorage
};