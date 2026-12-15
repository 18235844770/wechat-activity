const config = require("./config");
const { bindApp, refreshState, loadCachedState, initAdminFromStorage } = require("./services/app-state");
const { normalizeState } = require("./utils/state");

App({
  globalData: {
    state: null,
    stateVersion: "",
    adminToken: "",
    isAdmin: false,
    apiOrigin: config.apiOrigin
  },

  onLaunch() {
    bindApp(this);

    const cached = loadCachedState();
    if (cached) this.globalData.state = cached;
    else this.globalData.state = normalizeState({ members: [], activities: [] });

    console.info("[config] API", config.apiOrigin);
    initAdminFromStorage(this);
    refreshState({ force: true }).catch((err) => {
      console.warn("首次同步失败", err);
    });
  },

  async syncState(force) {
    return refreshState({ force: Boolean(force) });
  }
});