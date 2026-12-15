const { getAttendedIds } = require("./state");

function isQualifiedRankingActivity(activity) {
  return Array.isArray(activity.participantIds) && activity.participantIds.length >= 2;
}

function isOwnerRankingActivity(activity) {
  return activity.status !== "draft" && isQualifiedRankingActivity(activity);
}

function getMemberStats(memberId, state, options = {}) {
  const member = state.members.find((item) => item.id === memberId);
  const attended = state.activities
    .filter((activity) => !options.qualifiedOnly || isQualifiedRankingActivity(activity))
    .filter((activity) => getAttendedIds(activity).includes(memberId))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const attendedCount =
    options.includeManualParticipation && member?.hasParticipated ? Math.max(attended.length, 1) : attended.length;
  const pigeons = state.activities.filter(
    (activity) => !activity.isFixed && activity.absentIds.includes(memberId)
  );
  return { attended: attendedCount, pigeons: pigeons.length, lastDate: attended[0]?.date || "" };
}

function countByField(members, field) {
  const counts = new Map();
  members.forEach((member) => {
    const value = member[field];
    if (!value) return;
    counts.set(value, (counts.get(value) || 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), "zh-CN"));
}

function buildDashboard(state, uiSettings) {
  const rv = uiSettings.rankingVisibility;
  const allStats = state.members.map((member) => ({ member, ...getMemberStats(member.id, state) }));
  const qualifiedStats = state.members.map((member) => ({
    member,
    ...getMemberStats(member.id, state, { qualifiedOnly: true })
  }));
  const attendedMemberStats = state.members.map((member) => ({
    member,
    ...getMemberStats(member.id, state, { qualifiedOnly: true, includeManualParticipation: true })
  }));

  const pigeonRanking = rv.pigeonRanking
    ? allStats
        .filter((item) => item.pigeons > 0)
        .sort((a, b) => b.pigeons - a.pigeons || a.member.name.localeCompare(b.member.name, "zh-CN"))
        .map((item, index) => ({
          rank: index + 1,
          name: item.member.name,
          memberId: item.member.id,
          value: `${item.pigeons} 次`
        }))
    : [];

  const mbtiStats = rv.mbtiRanking
    ? countByField(state.members, "mbti").map(([label, count], index) => ({ rank: index + 1, label, count }))
    : [];

  const zodiacStats = rv.zodiacRanking
    ? countByField(state.members, "zodiac").map(([label, count], index) => ({ rank: index + 1, label, count }))
    : [];

  const attendedMembers = rv.attendedMembers
    ? attendedMemberStats
        .filter((item) => item.attended > 0)
        .sort((a, b) => b.attended - a.attended || a.member.name.localeCompare(b.member.name, "zh-CN"))
        .map((item) => ({ memberId: item.member.id, name: item.member.name }))
    : [];

  const upcoming = state.activities
    .filter((activity) => !activity.isFixed && activity.status !== "expired")
    .filter((activity) => !activity.date || new Date(activity.date) >= startOfToday())
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  return {
    todayFocus: upcoming[0] ? `${upcoming[0].title}` : "暂无近期活动",
    pigeonRanking,
    mbtiStats,
    zodiacStats,
    attendedMembers,
    attendedMemberCount: attendedMembers.length
  };
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

module.exports = { buildDashboard, getMemberStats, isQualifiedRankingActivity };