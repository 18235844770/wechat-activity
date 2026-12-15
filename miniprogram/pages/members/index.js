const appState = require("../../services/app-state");
const api = require("../../services/api");

Page({
  data: {
    loading: true,
    members: []
  },

  onShow() {
    this.load();
  },

  onPullDownRefresh() {
    this.load(true).finally(() => wx.stopPullDownRefresh());
  },

  async load(force) {
    this.setData({ loading: true });
    try {
      const state = await appState.refreshState({ force });
      const members = [...state.members]
        .sort(
          (a, b) =>
            Number(b.hasParticipated) - Number(a.hasParticipated) ||
            new Date(a.createdAt) - new Date(b.createdAt) ||
            a.name.localeCompare(b.name, "zh-CN")
        )
        .map((m) => ({
          id: m.id,
          name: m.name,
          tagsText: (m.tags || []).join(" · "),
          mbti: m.mbti || "",
          zodiac: m.zodiac || "",
          initial: (m.name || "?").slice(0, 1),
          avatarUrl: m.hasAvatar ? api.memberAvatarUrl(m.id, m.updatedAt || m.createdAt) : ""
        }));
      this.setData({ members, loading: false });
    } catch (error) {
      wx.showToast({ title: error.message || "加载失败", icon: "none" });
      this.setData({ loading: false });
    }
  },

  addMember() {
    wx.navigateTo({ url: "/pages/member-edit/index" });
  },

  editMember(e) {
    wx.navigateTo({ url: `/pages/member-edit/index?id=${encodeURIComponent(e.currentTarget.dataset.id)}` });
  }
});