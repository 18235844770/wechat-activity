const appState = require("../../services/app-state");
const { formatFullDate, statusText } = require("../../utils/format");

Page({
  data: {
    activityId: "",
    includeMembers: true,
    includeContact: true,
    text: ""
  },

  onLoad(options) {
    this.setData({ activityId: options.id || "" });
    this.render();
  },

  onOptions(e) {
    const values = e.detail.value || [];
    this.setData(
      {
        includeMembers: values.includes("members"),
        includeContact: values.includes("contact")
      },
      () => this.render()
    );
  },

  render() {
    const state = appState.getAppState();
    const activity = state?.activities.find((a) => a.id === this.data.activityId);
    if (!activity) return;
    const name = (id) => state.members.find((m) => m.id === id)?.name || "";
    const participantNames = activity.participantIds.map(name).filter(Boolean);
    const absentNames = activity.absentIds.map(name).filter(Boolean);
    const remaining = Math.max(activity.capacity - activity.participantIds.length, 0);
    const lines = [
      `【活动报名】${activity.title}`,
      `时间：${activity.isFixed ? "固定活动" : formatFullDate(activity.date)}`,
      activity.type ? `类型：${activity.type}` : "",
      `地点：${activity.location}`,
      `名额：${activity.participantIds.length}/${activity.capacity}，剩余 ${remaining} 个`,
      `状态：${statusText(activity.status)}`,
      activity.description ? `说明：${activity.description}` : "",
      this.data.includeMembers ? `已报名：${participantNames.length ? participantNames.join("、") : "暂无"}` : "",
      absentNames.length ? `未到场记录：${absentNames.join("、")}` : "",
      this.data.includeContact ? `发起人：${name(activity.ownerId)}` : "",
      "报名请在群活动网址添加信息，网址在群公告。"
    ].filter(Boolean);
    this.setData({ text: lines.join("\n") });
  },

  copy() {
    wx.setClipboardData({
      data: this.data.text,
      success: () => wx.showToast({ title: "已复制", icon: "success" })
    });
  }
});