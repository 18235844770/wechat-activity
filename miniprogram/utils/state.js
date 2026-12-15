const {
  DEFAULT_MENU_VISIBILITY,
  DEFAULT_RANKING_VISIBILITY,
  SCORE_INITIAL_POINTS,
  SCORE_MIN_PLAYERS,
  SCORE_MAX_PLAYERS,
  FOOD_CATEGORIES
} = require("./constants");
const { createId } = require("./createId");
const { hasGuardianId } = require("./guardian");

function uniqueIds(ids) {
  return [...new Set((ids || []).filter(Boolean))];
}

function normalizeStatus(status, joined, capacity, dateValue = "", isFixed = false) {
  if (status === "draft") return "draft";
  if (!isFixed && dateValue && new Date(dateValue) < new Date()) return "expired";
  if (joined >= capacity) return "full";
  return status === "expired" ? "expired" : "open";
}

function normalizeMemberCreatedAt(value, index) {
  const parsed = Date.parse(value || "");
  if (Number.isFinite(parsed)) return new Date(parsed).toISOString();
  const base = Date.UTC(2024, 0, 1);
  return new Date(base + index * 60000).toISOString();
}

function normalizeZongBattle(input) {
  const raw = input && typeof input === "object" ? input : {};
  return {
    votes: Array.isArray(raw.votes)
      ? raw.votes
          .map((vote) => ({
            memberId: String(vote.memberId || ""),
            choice: String(vote.choice || ""),
            createdAt: String(vote.createdAt || "")
          }))
          .filter((vote) => vote.memberId && ["sweet", "salty"].includes(vote.choice))
      : [],
    messages: Array.isArray(raw.messages)
      ? raw.messages
          .map((message) => ({
            id: String(message.id || createId("zong-msg")),
            memberId: String(message.memberId || ""),
            text: String(message.text || "").trim().slice(0, 80),
            createdAt: String(message.createdAt || "")
          }))
          .filter((message) => message.memberId && message.text)
          .slice(-60)
      : []
  };
}

function normalizeGroupCps(input, members = []) {
  const validIds = new Set(members.map((member) => member.id));
  const claimedVoterIds = new Set();
  return Array.isArray(input)
    ? input
        .map((cp) => {
          const memberIds = Array.isArray(cp.memberIds)
            ? uniqueIds(cp.memberIds).filter((id) => validIds.has(id)).slice(0, 2)
            : [];
          const voterIds = Array.isArray(cp.voterIds)
            ? uniqueIds(cp.voterIds).filter((id) => validIds.has(id) && !claimedVoterIds.has(id))
            : [];
          voterIds.forEach((id) => claimedVoterIds.add(id));
          return {
            id: String(cp.id || createId("cp")),
            name: String(cp.name || "未命名 CP").trim() || "未命名 CP",
            memberIds,
            voterIds,
            createdAt: String(cp.createdAt || new Date().toISOString())
          };
        })
        .filter((cp) => cp.memberIds.length === 2 && cp.memberIds[0] !== cp.memberIds[1])
    : [];
}

function normalizeScoreGames(input, members = []) {
  const memberNameById = new Map(members.map((member) => [member.id, member.name]));
  return Array.isArray(input)
    ? input
        .map((game) => {
          const raw = game && typeof game === "object" ? game : {};
          const rawIds = Array.isArray(raw.playerIds) && raw.playerIds.length ? raw.playerIds : raw.memberIds;
          const memberIds = Array.isArray(rawIds)
            ? uniqueIds(rawIds).slice(0, SCORE_MAX_PLAYERS)
            : Array.from(
                {
                  length: Math.max(
                    SCORE_MIN_PLAYERS,
                    Math.min(SCORE_MAX_PLAYERS, Math.trunc(Number(raw.playerCount || 0)))
                  )
                },
                (_, index) => `p${index + 1}`
              );
          const rawScores = raw.scores && typeof raw.scores === "object" ? raw.scores : {};
          const rawNames = raw.playerNames && typeof raw.playerNames === "object" ? raw.playerNames : {};
          const playerNames = Object.fromEntries(
            memberIds.map((id, index) => [
              id,
              String(rawNames[id] || memberNameById.get(id) || `${index + 1}号玩家`)
                .trim()
                .slice(0, 20) || `${index + 1}号玩家`
            ])
          );
          const scores = Object.fromEntries(
            memberIds.map((id) => {
              const score = Math.round(Number(rawScores[id] ?? SCORE_INITIAL_POINTS) / 10) * 10;
              return [id, Math.max(-999999, Math.min(999999, Number.isFinite(score) ? score : SCORE_INITIAL_POINTS))];
            })
          );
          return {
            id: String(raw.id || createId("score")),
            title: String(raw.title || "德州圆桌计分").trim().slice(0, 32) || "德州圆桌计分",
            playerIds: memberIds,
            playerNames,
            memberIds,
            scores,
            blindIndex: Math.max(0, Math.min(memberIds.length - 1, Math.trunc(Number(raw.blindIndex || 0)))),
            logs: [],
            createdAt: String(raw.createdAt || new Date().toISOString()),
            updatedAt: String(raw.updatedAt || raw.createdAt || new Date().toISOString())
          };
        })
        .filter((game) => game.memberIds.length > 0)
        .slice(-100)
    : [];
}

function normalizeFoodCategory(value) {
  const category = String(value || "").trim();
  return FOOD_CATEGORIES.some((item) => item.value === category) ? category : "meal";
}

function normalizeFoodWheel(input) {
  const raw = input && typeof input === "object" ? input : {};
  const sourceFoods = Array.isArray(raw.foods) ? raw.foods : [];
  const seen = new Set();
  const foods = sourceFoods
    .map((food) => {
      const item = food && typeof food === "object" ? food : {};
      const name = String(item.name || "").trim().slice(0, 24);
      const category = normalizeFoodCategory(item.category);
      const seenKey = `${category}:${name}`;
      if (!name || seen.has(seenKey)) return null;
      seen.add(seenKey);
      return {
        id: String(item.id || createId("food")),
        name,
        category,
        note: String(item.note || "").trim().slice(0, 40),
        createdAt: String(item.createdAt || ""),
        updatedAt: String(item.updatedAt || "")
      };
    })
    .filter(Boolean)
    .slice(-80);
  const resultExists = foods.some((food) => food.id === raw.lastResultId);
  return {
    foods,
    lastResultId: resultExists ? String(raw.lastResultId) : "",
    lastSpinAt: String(raw.lastSpinAt || "")
  };
}

function normalizeDailyFortunes(input, members = []) {
  const memberIds = new Set(members.map((member) => member.id));
  return Array.isArray(input)
    ? input
        .map((entry) => ({
          id: String(entry.id || createId("fortune")),
          dateKey: String(entry.dateKey || ""),
          memberId: String(entry.memberId || ""),
          nickname: String(entry.nickname || ""),
          guardianId: hasGuardianId(entry.guardianId) ? entry.guardianId : "pikachu",
          luckyIndex: Number.isInteger(entry.luckyIndex) ? entry.luckyIndex : null,
          luckyZh: String(entry.luckyZh || ""),
          luckyEn: String(entry.luckyEn || ""),
          createdAt: String(entry.createdAt || ""),
          prayedAt: String(entry.prayedAt || "")
        }))
        .filter((entry) => entry.dateKey && entry.nickname && memberIds.has(entry.memberId))
    : [];
}

function normalizeSpecialGuardianDraws(input, members = []) {
  const memberMap = new Map(members.map((member) => [member.id, member]));
  const claimed = new Set();
  return Array.isArray(input)
    ? input
        .map((entry) => {
          const dateKey = String(entry.dateKey || "").trim();
          const memberId = String(entry.memberId || "").trim();
          const guardianId = String(entry.guardianId || "").trim();
          const member = memberMap.get(memberId);
          const uniqueKey = `${dateKey}|${memberId}`;
          if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !member || !hasGuardianId(guardianId) || claimed.has(uniqueKey)) {
            return null;
          }
          claimed.add(uniqueKey);
          return {
            id: String(entry.id || createId("fortune-rule")),
            dateKey,
            memberId,
            nickname: member.name,
            guardianId,
            createdAt: String(entry.createdAt || ""),
            updatedAt: String(entry.updatedAt || "")
          };
        })
        .filter(Boolean)
    : [];
}

function normalizeUiSettings(input) {
  const raw = input && typeof input === "object" ? input : {};
  const menuVisibility = raw.menuVisibility && typeof raw.menuVisibility === "object" ? raw.menuVisibility : {};
  const rankingVisibility = raw.rankingVisibility && typeof raw.rankingVisibility === "object" ? raw.rankingVisibility : {};
  return {
    menuVisibility: Object.fromEntries(
      Object.keys(DEFAULT_MENU_VISIBILITY).map((view) => [view, menuVisibility[view] !== false])
    ),
    rankingVisibility: Object.fromEntries(
      Object.keys(DEFAULT_RANKING_VISIBILITY).map((key) => [key, rankingVisibility[key] !== false])
    )
  };
}

function normalizeState(data) {
  const members = (data.members || []).map((member, index) => ({
    id: member.id || createId("member"),
    name: member.name || "未命名群友",
    tags: Array.isArray(member.tags) ? member.tags : [],
    mbti: member.mbti || "",
    zodiac: member.zodiac || "",
    avatar: member.avatar || "",
    hasAvatar: Boolean(member.hasAvatar || member.avatar),
    hasParticipated: Boolean(member.hasParticipated),
    createdAt: normalizeMemberCreatedAt(member.createdAt, index),
    updatedAt: String(member.updatedAt || ""),
    note: member.note || ""
  }));
  const fallbackOwner = members[0]?.id || "";
  const activities = (data.activities || []).map((activity) => {
    const isFixed = Boolean(activity.isFixed);
    const participantIds = Array.isArray(activity.participantIds)
      ? uniqueIds(activity.participantIds).filter((id) => members.some((member) => member.id === id))
      : [];
    const absentIds = isFixed
      ? []
      : Array.isArray(activity.absentIds)
        ? uniqueIds(activity.absentIds).filter((id) => members.some((member) => member.id === id))
        : [];
    const autoAbsentIds = isFixed
      ? []
      : Array.isArray(activity.autoAbsentIds)
        ? uniqueIds(activity.autoAbsentIds).filter((id) => members.some((member) => member.id === id))
        : [];
    const participantJoinedAt =
      activity.participantJoinedAt && typeof activity.participantJoinedAt === "object"
        ? Object.fromEntries(
            participantIds
              .map((id) => [id, String(activity.participantJoinedAt[id] || "")])
              .filter(([, joinedAt]) => Number.isFinite(Date.parse(joinedAt)))
          )
        : {};
    const dateValue = activity.date || (isFixed ? "" : new Date().toISOString());
    return {
      id: activity.id || createId("activity"),
      title: activity.title || "未命名活动",
      type: activity.type || "",
      isFixed,
      date: dateValue,
      location: activity.location || "",
      ownerId: activity.ownerId || fallbackOwner,
      capacity: Number(activity.capacity || 20),
      participantIds,
      absentIds,
      autoAbsentIds,
      participantJoinedAt,
      qrImage: activity.qrImage || activity.qrCode || "",
      hasQrImage: Boolean(activity.hasQrImage || activity.qrImage || activity.qrCode),
      status: normalizeStatus(
        activity.status || "open",
        participantIds.length,
        Number(activity.capacity || 20),
        dateValue,
        isFixed
      ),
      description: activity.description || ""
    };
  });
  return {
    members,
    activities,
    zongBattle: normalizeZongBattle(data.zongBattle),
    groupCps: normalizeGroupCps(data.groupCps, members),
    scoreGames: normalizeScoreGames(data.scoreGames, members),
    foodWheel: normalizeFoodWheel(data.foodWheel),
    dailyFortunes: normalizeDailyFortunes(data.dailyFortunes, members),
    specialGuardianDraws: normalizeSpecialGuardianDraws(data.specialGuardianDraws, members),
    uiSettings: normalizeUiSettings(data.uiSettings)
  };
}

function mergeStateMedia(previous, next) {
  const qrById = new Map(
    (previous.activities || []).filter((a) => a.qrImage).map((a) => [a.id, a.qrImage])
  );
  const avatarById = new Map(
    (previous.members || []).filter((m) => m.avatar).map((m) => [m.id, m.avatar])
  );
  return {
    ...next,
    members: next.members.map((member) => {
      const avatar = member.avatar || avatarById.get(member.id) || "";
      return { ...member, avatar, hasAvatar: Boolean(member.hasAvatar || avatar) };
    }),
    activities: next.activities.map((activity) => {
      const qrImage = activity.qrImage || qrById.get(activity.id) || "";
      return { ...activity, qrImage, hasQrImage: Boolean(activity.hasQrImage || qrImage) };
    })
  };
}

function getAttendedIds(activity) {
  if (activity.isFixed) return activity.participantIds;
  return activity.participantIds.filter((id) => !activity.absentIds.includes(id));
}

module.exports = {
  normalizeState,
  normalizeStatus,
  mergeStateMedia,
  getAttendedIds,
  uniqueIds
};