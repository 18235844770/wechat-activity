const appState = require("../../services/app-state");
const { buildDashboard } = require("../../utils/stats");

Page({
  data: {
    loading: true,
    todayFocus: "",
    pigeonRanking: [],
    mbtiStats: [],
    zodiacStats: [],
    attendedMembers: [],
    attendedMemberCount: 0,
    hasAnySection: false
  },

  onShow() {
    this.load();
  },

  async onPullDownRefresh() {
    try {
      await this.load(true);
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  async load(force) {
    this.setData({ loading: true });
    try {
      const state = await appState.refreshState({ force });
      const dash = buildDashboard(state, state.uiSettings);
      const hasAnySection =
        Boolean(dash.pigeonRanking.length) ||
        Boolean(dash.mbtiStats.length) ||
        Boolean(dash.zodiacStats.length) ||
        Boolean(dash.attendedMembers.length);
      this.setData({ ...dash, hasAnySection, loading: false });
    } catch (error) {
      wx.showToast({ title: error.message || "同步失败", icon: "none" });
      this.setData({ loading: false });
    }
  },

  goAdmin() {
    wx.navigateTo({ url: "/pages/admin/index" });
  }
});