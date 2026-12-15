const appState = require("../../services/app-state");
const { getAttendedIds } = require("../../utils/state");
const { formatFullDate, statusText } = require("../../utils/format");

const FILTER_OPTIONS = [
  { key: "open", label: "报名中" },
  { key: "full", label: "已满员" },
  { key: "expired", label: "已结束" },
  { key: "all", label: "全部" }
];

Page({
  data: {
    loading: true,
    filter: "open",
    filterOptions: FILTER_OPTIONS,
    activities: []
  },

  onShow() {
    this.load();
  },

  onPullDownRefresh() {
    this.load(true).finally(() => wx.stopPullDownRefresh());
  },

  onFilter(e) {
    this.setData({ filter: e.currentTarget.dataset.key });
    this.renderList(appState.getAppState());
  },

  async load(force) {
    this.setData({ loading: true });
    try {
      const state = await appState.refreshState({ force });
      this.renderList(state);
    } catch (error) {
      wx.showToast({ title: error.message || "加载失败", icon: "none" });
    } finally {
      this.setData({ loading: false });
    }
  },

  renderList(state) {
    if (!state) return;
    const filter = this.data.filter;
    const memberName = (id) => state.members.find((m) => m.id === id)?.name || "—";

    const activities = state.activities
      .filter((activity) => {
        if (activity.isFixed && filter !== "all") return false;
        if (filter === "all") return true;
        return activity.status === filter;
      })
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .map((activity) => {
        const attended = getAttendedIds(activity).length;
        return {
          id: activity.id,
          title: activity.title,
          status: activity.status,
          statusLabel: statusText(activity.status),
          dateText: activity.isFixed ? "固定活动" : formatFullDate(activity.date),
          location: activity.location || "—",
          joined: activity.participantIds.length,
          capacity: activity.capacity,
          attended,
          pigeons: activity.isFixed ? 0 : activity.absentIds.length,
          ownerName: memberName(activity.ownerId)
        };
      });

    this.setData({ activities });
  },

  openDetail(e) {
    wx.navigateTo({ url: `/pages/activity-detail/index?id=${encodeURIComponent(e.currentTarget.dataset.id)}` });
  }
});