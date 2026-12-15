const appState = require("../../services/app-state");
const api = require("../../services/api");
const { getAttendedIds, normalizeStatus } = require("../../utils/state");
const { formatFullDate, statusText } = require("../../utils/format");
const { STORAGE_LAST_MEMBER_ID } = require("../../utils/constants");

Page({
  data: {
    activityId: "",
    activity: null,
    qrUrl: "",
    joinLabel: "报名参加活动",
    saving: false
  },

  onLoad(options) {
    this.setData({ activityId: options.id || "" });
  },

  onShow() {
    this.render();
  },

  render() {
    const state = appState.getAppState();
    const activity = state?.activities.find((a) => a.id === this.data.activityId);
    if (!activity) {
      wx.showToast({ title: "活动不存在", icon: "none" });
      return;
    }
    const ownerName = state.members.find((m) => m.id === activity.ownerId)?.name || "—";
    const joined = activity.participantIds.length;
    const lastId = wx.getStorageSync(STORAGE_LAST_MEMBER_ID);
    const isJoined = lastId && activity.participantIds.includes(lastId);
    const view = {
      title: activity.title,
      status: activity.status,
      statusLabel: statusText(activity.status),
      dateText: activity.isFixed ? "固定活动" : formatFullDate(activity.date),
      location: activity.location || "—",
      joined,
      capacity: activity.capacity,
      attended: getAttendedIds(activity).length,
      pigeons: activity.isFixed ? 0 : activity.absentIds.length,
      ownerName,
      description: activity.description
    };
    const qrUrl =
      activity.hasQrImage || activity.qrImage
        ? activity.qrImage
          ? activity.qrImage
          : api.activityQrUrl(activity.id)
        : "";
    this.setData({
      activity: view,
      qrUrl,
      joinLabel: isJoined ? "取消报名" : "报名参加活动"
    });
    this._activity = activity;
    if ((activity.hasQrImage || activity.qrImage) && !activity.qrImage) {
      this.loadQr(activity.id);
    }
  },

  loadQr(id) {
    wx.request({
      url: api.activityQrUrl(id),
      success: (res) => {
        if (res.data && res.data.qrImage) {
          this.setData({ qrUrl: res.data.qrImage });
        }
      }
    });
  },

  async toggleJoin() {
    const state = appState.getAppState();
    const raw = state.activities.find((a) => a.id === this.data.activityId);
    const memberId = wx.getStorageSync(STORAGE_LAST_MEMBER_ID);
    if (!memberId) {
      wx.showModal({
        title: "请先选择身份",
        content: "在「群友」页添加或编辑资料后，将自动记住你的身份。也可在运势页选择昵称后报名。",
        confirmText: "去群友",
        success: (r) => {
          if (r.confirm) wx.switchTab({ url: "/pages/members/index" });
        }
      });
      return;
    }
    if (!state.members.some((m) => m.id === memberId)) {
      wx.showToast({ title: "群友不存在", icon: "none" });
      return;
    }

    const ids = new Set(raw.participantIds);
    if (ids.has(memberId)) ids.delete(memberId);
    else {
      if (raw.capacity > 0 && ids.size >= raw.capacity) {
        wx.showToast({ title: "已满员", icon: "none" });
        return;
      }
      ids.add(memberId);
    }
    const participantIds = [...ids];
    const next = {
      ...raw,
      participantIds,
      absentIds: raw.isFixed ? [] : raw.absentIds.filter((id) => participantIds.includes(id)),
      status: normalizeStatus(raw.status, participantIds.length, raw.capacity, raw.date, raw.isFixed)
    };

    this.setData({ saving: true });
    try {
      const saved = await api.saveActivity(next, ["participantIds", "absentIds", "status"]);
      appState.upsertActivity(saved);
      this.render();
      wx.showToast({ title: "已更新报名", icon: "success" });
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    } finally {
      this.setData({ saving: false });
    }
  },

  goTemplate() {
    wx.navigateTo({ url: `/pages/template/index?id=${encodeURIComponent(this.data.activityId)}` });
  }
});