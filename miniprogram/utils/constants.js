module.exports = {
  STORAGE_STATE: "mp-state-v1",
  STORAGE_STATE_VERSION: "mp-state-etag",
  STORAGE_ADMIN_TOKEN: "wechat-admin-token",
  STORAGE_LAST_MEMBER_ID: "mp-last-member-id",
  DEFAULT_MENU_VISIBILITY: {
    dashboard: true,
    activities: true,
    members: true,
    lottery: false,
    scoring: false,
    foodWheel: false,
    groupCp: false,
    zongBattle: false,
    templates: true,
    fortune: true
  },
  DEFAULT_RANKING_VISIBILITY: {
    ownerRanking: false,
    attendanceRanking: false,
    pigeonRanking: true,
    mbtiRanking: true,
    zodiacRanking: true,
    attendedMembers: true,
    mysticRanking: true
  },
  SCORE_INITIAL_POINTS: 3000,
  SCORE_MIN_PLAYERS: 1,
  SCORE_MAX_PLAYERS: 16,
  FOOD_CATEGORIES: [
    { value: "breakfast", label: "早餐" },
    { value: "meal", label: "正餐" },
    { value: "tea", label: "下午茶" },
    { value: "midnight", label: "夜宵" }
  ]
};