const appState = require("../../services/app-state");
const api = require("../../services/api");
const { createId } = require("../../utils/createId");
const { STORAGE_LAST_MEMBER_ID } = require("../../utils/constants");

Page({
  data: {
    memberId: "",
    name: "",
    tags: "",
    mbti: "",
    zodiac: "",
    note: "",
    avatarPreview: "",
    avatarBase64: "",
    saving: false
  },

  onLoad(options) {
    const memberId = options.id || "";
    this.setData({ memberId });
    if (memberId) this.loadMember(memberId);
  },

  loadMember(id) {
    const member = appState.getAppState()?.members.find((m) => m.id === id);
    if (!member) return;
    this.setData({
      name: member.name,
      tags: (member.tags || []).join(","),
      mbti: member.mbti || "",
      zodiac: member.zodiac || "",
      note: member.note || "",
      avatarPreview: member.avatar || (member.hasAvatar ? api.memberAvatarUrl(id, member.updatedAt) : "")
    });
    this._keepsAvatar = member.hasAvatar;
  },

  onName(e) {
    this.setData({ name: e.detail.value });
  },
  onTags(e) {
    this.setData({ tags: e.detail.value });
  },
  onMbti(e) {
    this.setData({ mbti: e.detail.value });
  },
  onZodiac(e) {
    this.setData({ zodiac: e.detail.value });
  },
  onNote(e) {
    this.setData({ note: e.detail.value });
  },

  chooseAvatar() {
    wx.chooseMedia({
      count: 1,
      mediaType: ["image"],
      sizeType: ["compressed"],
      success: (res) => {
        const path = res.tempFiles[0]?.tempFilePath;
        if (!path) return;
        const fs = wx.getFileSystemManager();
        fs.readFile({
          filePath: path,
          encoding: "base64",
          success: (r) => {
            const mime = path.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
            const dataUrl = `data:${mime};base64,${r.data}`;
            this.setData({ avatarPreview: dataUrl, avatarBase64: dataUrl });
            this._keepsAvatar = false;
          }
        });
      }
    });
  },

  async save() {
    const name = this.data.name.trim();
    if (!name) {
      wx.showToast({ title: "请填写昵称", icon: "none" });
      return;
    }
    const avatar = this.data.avatarBase64;
    if (!avatar && !this._keepsAvatar) {
      wx.showToast({ title: "请上传头像", icon: "none" });
      return;
    }

    const state = appState.getAppState();
    if (state.members.some((m) => m.name === name && m.id !== this.data.memberId)) {
      wx.showToast({ title: "群友已存在", icon: "none" });
      return;
    }

    const isEdit = Boolean(this.data.memberId);
    const existing = isEdit ? state.members.find((m) => m.id === this.data.memberId) : null;
    const member = {
      id: isEdit ? this.data.memberId : createId("member"),
      name,
      tags: this.data.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      mbti: this.data.mbti.trim(),
      zodiac: this.data.zodiac.trim(),
      note: this.data.note.trim(),
      avatar: avatar || existing?.avatar || "",
      hasParticipated: existing?.hasParticipated || false,
      createdAt: existing?.createdAt || new Date().toISOString()
    };

    this.setData({ saving: true });
    try {
      const changedFields = isEdit ? (avatar ? ["name", "tags", "mbti", "zodiac", "note", "avatar"] : ["name", "tags", "mbti", "zodiac", "note"]) : null;
      const saved = await api.saveMember(member, changedFields);
      appState.upsertMember(saved);
      wx.setStorageSync(STORAGE_LAST_MEMBER_ID, saved.id);
      wx.showToast({ title: "已保存", icon: "success" });
      setTimeout(() => wx.navigateBack(), 500);
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    } finally {
      this.setData({ saving: false });
    }
  }
});