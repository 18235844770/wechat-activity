const appState = require("../../services/app-state");
const api = require("../../services/api");
const { getGuardian, guardianImageUrl } = require("../../utils/guardian");
const { getShanghaiDateKey } = require("../../utils/format");
const { STORAGE_LAST_MEMBER_ID } = require("../../utils/constants");

Page({
  data: {
    memberNames: [],
    memberIndex: 0,
    entry: null,
    guardianImage: "",
    guardianName: "",
    guardianPersonality: "",
    mysticList: [],
    drawing: false,
    praying: false
  },

  onShow() {
    this.bootstrap();
  },

  onPullDownRefresh() {
    appState.refreshState({ force: true }).then(() => {
      this.bootstrap();
      wx.stopPullDownRefresh();
    });
  },

  bootstrap() {
    const state = appState.getAppState();
    if (!state) return;
    const members = [...state.members].sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
    const memberNames = members.map((m) => m.name);
    let memberIndex = 0;
    const lastId = wx.getStorageSync(STORAGE_LAST_MEMBER_ID);
    const lastIdx = members.findIndex((m) => m.id === lastId);
    if (lastIdx >= 0) memberIndex = lastIdx;

    const mysticList = this.buildMystic(state);
    this.setData({ memberNames, memberIndex, mysticList });
    this.syncEntryForCurrentMember(state, members[memberIndex]);
  },

  buildMystic(state) {
    const today = getShanghaiDateKey();
    return state.dailyFortunes
      .filter((e) => e.dateKey === today)
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
      .map((e) => {
        const g = getGuardian(e.guardianId);
        return {
          id: e.id,
          nickname: e.nickname,
          guardianName: g.name,
          luckyZh: e.luckyZh
        };
      });
  },

  syncEntryForCurrentMember(state, member) {
    if (!member) {
      this.setData({ entry: null, guardianImage: "", guardianName: "", guardianPersonality: "" });
      return;
    }
    const today = getShanghaiDateKey();
    const entry = state.dailyFortunes.find((e) => e.dateKey === today && e.memberId === member.id);
    if (entry) this.applyEntry(entry);
    else this.setData({ entry: null, guardianImage: "", guardianName: "", guardianPersonality: "" });
  },

  applyEntry(entry) {
    const g = getGuardian(entry.guardianId);
    this.setData({
      entry,
      guardianImage: guardianImageUrl(g),
      guardianName: g.name,
      guardianPersonality: g.personality
    });
  },

  onMemberPick(e) {
    const memberIndex = Number(e.detail.value);
    this.setData({ memberIndex });
    const state = appState.getAppState();
    const members = state.members.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
    const member = members[memberIndex];
    if (member) wx.setStorageSync(STORAGE_LAST_MEMBER_ID, member.id);
    this.syncEntryForCurrentMember(state, member);
  },

  currentNickname() {
    return this.data.memberNames[this.data.memberIndex] || "";
  },

  async onDraw() {
    const nickname = this.currentNickname();
    if (!nickname) {
      wx.showToast({ title: "请先选择群友", icon: "none" });
      return;
    }
    this.setData({ drawing: true });
    try {
      const entry = await api.drawFortune(nickname);
      appState.upsertFortune(entry);
      this.applyEntry(entry);
      const state = appState.getAppState();
      this.setData({ mysticList: this.buildMystic(state) });
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    } finally {
      this.setData({ drawing: false });
    }
  },

  async onPray() {
    const nickname = this.currentNickname();
    if (!nickname) return;
    this.setData({ praying: true });
    try {
      const entry = await api.prayFortune(nickname);
      appState.upsertFortune(entry);
      this.applyEntry(entry);
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    } finally {
      this.setData({ praying: false });
    }
  }
});