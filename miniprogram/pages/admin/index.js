const appState = require("../../services/app-state");
const api = require("../../services/api");

Page({
  data: {
    password: "",
    loading: false,
    isAdmin: false
  },

  onShow() {
    this.setData({ isAdmin: Boolean(getApp().globalData.isAdmin) });
  },

  onPassword(e) {
    this.setData({ password: e.detail.value });
  },

  async login() {
    this.setData({ loading: true });
    try {
      const data = await api.adminLogin(this.data.password);
      appState.setAdminToken(data.token);
      getApp().globalData.isAdmin = true;
      this.setData({ isAdmin: true, password: "" });
      wx.showToast({ title: "登录成功", icon: "success" });
    } catch (error) {
      wx.showToast({ title: error.message || "密码错误", icon: "none" });
    } finally {
      this.setData({ loading: false });
    }
  },

  logout() {
    appState.setAdminToken("");
    getApp().globalData.isAdmin = false;
    this.setData({ isAdmin: false });
    wx.showToast({ title: "已退出", icon: "none" });
  }
});