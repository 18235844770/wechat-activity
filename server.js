const http = require("http");
const fs = require("fs");
const path = require("path");
const childProcess = require("child_process");
const zlib = require("zlib");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 80);
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const STATE_FILE = path.join(DATA_DIR, "state.json");
const STATE_BACKUP_FILE = path.join(DATA_DIR, "state.backup.json");
const DB_FILE = path.join(DATA_DIR, "app.sqlite");
const MAX_BODY_SIZE = 100 * 1024 * 1024;
const SQLITE_MAX_BUFFER = 120 * 1024 * 1024;
const WRITE_FLUSH_DELAY_MS = Number(process.env.WRITE_FLUSH_DELAY_MS || 120);
const APP_VERSION = "20260823-shared-139";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "1234qwer!";
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || `admin-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
const DEFAULT_MENU_VISIBILITY = {
  dashboard: true,
  activities: true,
  members: true,
  lottery: true,
  scoring: true,
  foodWheel: true,
  groupCp: true,
  zongBattle: true,
  templates: true,
  fortune: true
};
const DEFAULT_RANKING_VISIBILITY = {
  ownerRanking: true,
  attendanceRanking: true,
  pigeonRanking: true,
  mbtiRanking: true,
  zodiacRanking: true,
  attendedMembers: true,
  mysticRanking: true
};

const FOOD_CATEGORIES = new Set(["breakfast", "meal", "tea", "midnight"]);
const GUARDIAN_DATA = require("./guardian-data.json");
const GUARDIAN_IDS = GUARDIAN_DATA.map((guardian) => guardian.id);
const RESTRICTED_GUARDIAN_RULES = {
  metapod: new Set(["秋天", "zᴗo"].map(normalizeNicknameKey)),
  kakuna: new Set(["秋天", "zᴗo"].map(normalizeNicknameKey))
};
const SPECIAL_GUARDIAN_DRAWS = [
  { dateKey: "2026-07-04", nickname: "媛媛", guardianId: "angewomon" },
  { dateKey: "2026-07-06", nickname: "zᴗo", guardianId: "wooper" },
  { dateKey: "2026-07-06", nickname: "伦伦", guardianId: "charizard" },
  { dateKey: "2026-07-07", nickname: "zᴗo", guardianId: "quagsire" }
];
const LUCKY_OPENERS = [
  ["答案正在靠近，", "The answer is drawing near;"],
  ["风会替你转达，", "The wind will carry the message;"],
  ["当光落在肩上，", "When the light reaches your shoulder;"],
  ["沉默并不是空白，", "Silence is not empty;"],
  ["门后仍有一条路，", "There is still a path behind the door;"],
  ["星星没有催促你，", "The stars are not rushing you;"],
  ["水面正在变得清晰，", "The water is becoming clear;"],
  ["那个念头值得被听见，", "That thought deserves to be heard;"],
  ["远处的回声正在回应，", "A distant echo is answering;"],
  ["此刻不需要解释，", "This moment needs no explanation;"],
  ["好运换了一件外套，", "Good luck has changed its coat;"],
  ["时间会留下线索，", "Time will leave a clue;"],
  ["云层正在慢慢让开，", "The clouds are slowly parting;"],
  ["你已走到转弯之前，", "You have reached the turn;"],
  ["某个巧合正在形成，", "A coincidence is taking shape;"],
  ["月亮记得你的问题，", "The moon remembers your question;"],
  ["今天的风向很诚实，", "Today's wind is honest;"],
  ["旧地图仍有新出口，", "The old map still has a new exit;"],
  ["不确定也可以前进，", "Uncertainty can still move forward;"],
  ["答案藏在轻微的变化里，", "The answer hides in a subtle change;"],
  ["你等待的信号并未缺席，", "The signal you await is not absent;"],
  ["故事正在翻到下一页，", "The story is turning to the next page;"]
];
const LUCKY_CORES = [
  ["先相信那个微小的念头", "trust the small thought first"],
  ["把最简单的事情做好", "do the simplest thing well"],
  ["允许答案晚一点出现", "allow the answer to arrive later"],
  ["给直觉留一把椅子", "save a seat for intuition"],
  ["向前一步再观察", "take one step and observe again"],
  ["把沉重的部分暂时放下", "set the heavy part down for now"],
  ["听听没有说出口的话", "listen to what was left unsaid"],
  ["选择让心变安静的方向", "choose the direction that quiets the heart"],
  ["别忽略第二次相遇", "do not ignore the second encounter"],
  ["让好奇心先替你开门", "let curiosity open the door first"],
  ["把注意力交还给自己", "return your attention to yourself"],
  ["接受计划之外的小插曲", "welcome the small detour outside the plan"],
  ["先完成再追求完美", "finish first and perfect it later"],
  ["为新的可能腾出位置", "make room for a new possibility"],
  ["等待情绪退潮后再决定", "decide after the emotion recedes"],
  ["跟随那个让你放松的选择", "follow the choice that lets you breathe"],
  ["把问题换一种问法", "ask the question in another way"],
  ["珍惜突然出现的善意", "treasure the kindness that appears suddenly"],
  ["给自己一次反悔的余地", "leave yourself room to change your mind"],
  ["从最靠近手边的地方开始", "begin with what is closest at hand"],
  ["保留一点没有安排的时间", "keep a little time unplanned"],
  ["相信缓慢也在发生作用", "trust that slowness is working too"]
];
const LUCKY_ENDINGS = [
  ["，但不要急着证明它。", ", but do not rush to prove it."],
  ["，答案会在途中变得完整。", ", and the answer will become whole along the way."],
  ["，真正重要的不会因此错过。", ", what truly matters will not be missed."],
  ["，你会比想象中更早明白。", ", you will understand sooner than expected."],
  ["，留白本身也是一种回应。", ", the blank space is also a response."],
  ["，今天不必把所有门都打开。", ", not every door must be opened today."],
  ["，温柔不会削弱你的判断。", ", gentleness will not weaken your judgment."],
  ["，下一步自然会显现。", ", the next step will reveal itself."],
  ["，有些迟到恰好避开了错误。", ", some delays quietly avoid a mistake."],
  ["，别让噪音替你做决定。", ", do not let noise decide for you."],
  ["，变化已经在看不见的地方开始。", ", change has begun where you cannot yet see it."],
  ["，你不需要得到所有人的许可。", ", you do not need everyone's permission."],
  ["，一次深呼吸会改变答案。", ", one deep breath may change the answer."],
  ["，此刻的犹豫也有意义。", ", even this hesitation has meaning."],
  ["，留意重复出现的细节。", ", notice the detail that keeps returning."],
  ["，不要向雾索要完整地图。", ", do not ask the fog for a complete map."],
  ["，适合你的节奏不会催促你。", ", the rhythm meant for you will not hurry you."],
  ["，有一点偏离反而更接近。", ", a slight detour may bring you closer."],
  ["，今天的答案更像一种感觉。", ", today's answer may feel more than it speaks."],
  ["，先让事情保持一点神秘。", ", let the matter remain a little mysterious."],
  ["，你会在回头时看见意义。", ", meaning will appear when you look back."],
  ["，不必现在就为它命名。", ", you do not have to name it yet."]
];
const LUCKY_POOL_SIZE = LUCKY_OPENERS.length * LUCKY_CORES.length * LUCKY_ENDINGS.length;
const DEFAULT_STATE = {
  members: [
    { id: "m-anning", name: "阿宁", tags: ["运动", "组织者"], mbti: "ENTJ", zodiac: "白羊座", avatar: "", note: "常负责场地预订" },
    { id: "m-xiaoman", name: "小满", tags: ["周末"], mbti: "ISFJ", zodiac: "巨蟹座", avatar: "", note: "偏好上午活动" },
    { id: "m-linxi", name: "林夕", tags: ["读书", "咖啡"], mbti: "INFP", zodiac: "双鱼座", avatar: "", note: "可协助文案" },
    { id: "m-laozhou", name: "老周", tags: ["户外", "自驾"], mbti: "ISTP", zodiac: "摩羯座", avatar: "", note: "有露营装备清单" },
    { id: "m-keke", name: "可可", tags: ["摄影"], mbti: "ENFP", zodiac: "射手座", avatar: "", note: "愿意拍活动合照" }
  ],
  activities: [
    {
      id: "a-badminton",
      title: "周六羽毛球双打",
      date: nextDate(1, 15, 0),
      location: "星河体育中心 3 号馆",
      ownerId: "m-anning",
      capacity: 24,
      participantIds: ["m-anning", "m-linxi", "m-keke"],
      absentIds: ["m-keke"],
      qrImage: "",
      status: "open",
      description: "AA 制，提前 10 分钟到场热身。"
    },
    {
      id: "a-family",
      title: "自然观察",
      date: todayAt(9, 30),
      location: "城市绿道东入口",
      ownerId: "m-xiaoman",
      capacity: 16,
      participantIds: ["m-xiaoman", "m-keke"],
      absentIds: [],
      qrImage: "",
      status: "open",
      description: "建议带水杯和防晒。"
    },
    {
      id: "a-reading",
      title: "咖啡馆读书会",
      date: nextDate(5, 19, 30),
      location: "拾光咖啡二楼",
      ownerId: "m-linxi",
      capacity: 12,
      participantIds: ["m-linxi", "m-laozhou"],
      absentIds: [],
      qrImage: "",
      status: "open",
      description: "本期主题：城市生活与自我管理。"
    }
  ],
  zongBattle: {
    votes: [],
    messages: []
  },
  groupCps: [],
  scoreGames: [],
  foodWheel: {
    foods: [],
    lastResultId: "",
    lastSpinAt: ""
  },
  dailyFortunes: [],
  specialGuardianDraws: [],
  uiSettings: {
    menuVisibility: { ...DEFAULT_MENU_VISIBILITY },
    rankingVisibility: { ...DEFAULT_RANKING_VISIBILITY }
  }
};

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml"
};

fs.mkdirSync(DATA_DIR, { recursive: true });
const SQLITE_AVAILABLE = initDatabase();
let stateCache = null;
let stateJsonCache = "";
let stateGzipCache = null;
let stateLiteJsonCache = "";
let stateLiteGzipCache = null;
let stateUpdatedAt = "";
let stateDirty = false;
let flushTimer = null;
let flushInProgress = false;
let pendingWriteCount = 0;
let lastFlushAt = "";
let lastFlushError = "";

const server = http.createServer(async (req, res) => {
  try {
    const requestUrl = parseRequestUrl(req);
    const pathname = requestUrl.pathname;

    if (pathname === "/api/health" && req.method === "GET") {
      const currentState = readState();
      return sendJson(res, {
        ok: true,
        version: APP_VERSION,
        storage: SQLITE_AVAILABLE ? "sqlite" : "json",
        databaseFile: SQLITE_AVAILABLE ? DB_FILE : null,
        hasStateFile: fs.existsSync(STATE_FILE),
        stateFile: STATE_FILE,
        stateBytes: Buffer.byteLength(getStateJson()),
        members: currentState.members.length,
        activities: currentState.activities.length,
        avatars: currentState.members.filter((member) => Boolean(member.avatar)).length,
        qrImages: currentState.activities.filter((activity) => Boolean(activity.qrImage)).length,
        todayFortunes: currentState.dailyFortunes.filter((entry) => entry.dateKey === getShanghaiDateKey()).length,
        guardianPoolSize: GUARDIAN_IDS.length,
        luckyPoolSize: LUCKY_POOL_SIZE,
        pendingWrites: pendingWriteCount,
        flushInProgress,
        lastFlushAt,
        lastFlushError,
        updatedAt: stateUpdatedAt
      });
    }

    if (pathname === "/api/state" && req.method === "GET") {
      readState();
      const stateVersion = getStateVersion();
      if (req.headers["if-none-match"] === stateVersion) {
        res.writeHead(304, {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
          "ETag": stateVersion,
          "X-State-Version": stateVersion
        });
        return res.end();
      }
      const lite = requestUrl.searchParams.get("lite") === "1";
      const stateJson = lite ? getLiteStateJson() : getStateJson();
      if (req.headers["accept-encoding"]?.includes("gzip")) {
        const compressed = lite ? getLiteStateGzip() : getStateGzip();
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Encoding": "gzip",
          "Content-Length": compressed.length,
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
          "Pragma": "no-cache",
          "Expires": "0",
          "Vary": "Accept-Encoding",
          "ETag": stateVersion,
          "X-State-Version": stateVersion
        });
        return res.end(compressed);
      }
      return sendJsonText(res, 200, stateJson, req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname.startsWith("/api/activities/") && pathname.endsWith("/qr") && req.method === "GET") {
      const activityId = safeDecodeURIComponent(pathname.slice("/api/activities/".length, -"/qr".length));
      if (!activityId) return sendText(res, 400, "Bad request");
      const activity = readState().activities.find((item) => item.id === activityId);
      if (!activity) return sendJson(res, 404, { error: "Activity not found" });
      const stateVersion = getStateVersion();
      return sendJsonText(res, 200, JSON.stringify({
        ok: true,
        id: activity.id,
        qrImage: activity.qrImage || "",
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname === "/api/state" && req.method === "PUT") {
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      if (isDeletingRecords(readState(), data) && !isAdminRequest(req)) {
        return sendJson(res, 403, { error: "Admin permission required" });
      }
      writeState(mergeFullStateMedia(data, readState()));
      const stateVersion = getStateVersion();
      return sendJsonText(res, 200, JSON.stringify({
        ok: true,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname === "/api/members" && req.method === "POST") {
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      const result = upsertMember(data.member || data, req, Array.isArray(data.changedFields) ? data.changedFields : null);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: result.status ? false : true,
        member: result.member,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname.startsWith("/api/members/") && pathname.endsWith("/avatar-file") && req.method === "GET") {
      const memberId = safeDecodeURIComponent(pathname.slice("/api/members/".length, -"/avatar-file".length));
      if (!memberId) return sendText(res, 400, "Bad request");
      const member = readState().members.find((item) => item.id === memberId);
      if (!member) {
        return sendText(res, 404, "Avatar not found", {
          "Cache-Control": "no-store, no-cache, must-revalidate"
        });
      }
      const avatar = parseAvatarData(member.avatar);
      if (avatar) {
        const cacheVersion = String(member.updatedAt || member.createdAt || avatar.buffer.length);
        return sendCachedImage(res, avatar, cacheVersion, req);
      }
      if (/^https?:\/\//i.test(String(member.avatar || ""))) {
        res.writeHead(302, {
          "Location": member.avatar,
          "Cache-Control": "public, max-age=86400"
        });
        return res.end();
      }
      return sendText(res, 404, "Avatar not found", {
        "Cache-Control": "no-store, no-cache, must-revalidate"
      });
    }

    if (pathname.startsWith("/api/members/") && pathname.endsWith("/avatar") && req.method === "GET") {
      const memberId = safeDecodeURIComponent(pathname.slice("/api/members/".length, -"/avatar".length));
      if (!memberId) return sendText(res, 400, "Bad request");
      const member = readState().members.find((item) => item.id === memberId);
      if (!member) return sendJson(res, 404, { error: "Member not found" });
      const stateVersion = getStateVersion();
      return sendJsonText(res, 200, JSON.stringify({
        ok: true,
        id: member.id,
        avatar: member.avatar || "",
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname.startsWith("/api/members/") && req.method === "DELETE") {
      if (!isAdminRequest(req)) {
        return sendJson(res, 403, { error: "Admin permission required" });
      }
      const memberId = safeDecodeURIComponent(pathname.slice("/api/members/".length));
      if (!memberId) return sendText(res, 400, "Bad request");
      const result = deleteMemberById(memberId);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: result.status ? false : true,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname === "/api/activities" && req.method === "POST") {
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      const result = upsertActivity(data.activity || data, Array.isArray(data.changedFields) ? data.changedFields : null);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: result.status ? false : true,
        activity: result.activity,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname === "/api/group-cps" && req.method === "POST") {
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      const result = addGroupCp(data.cp || data);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: result.status ? false : true,
        cp: result.cp,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname === "/api/group-cps/vote" && req.method === "POST") {
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      const result = addGroupCpVote(data.cpId, data.memberId);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: result.status ? false : true,
        cp: result.cp,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname.startsWith("/api/group-cps/") && req.method === "DELETE") {
      if (!isAdminRequest(req)) {
        return sendJson(res, 403, { error: "Admin permission required" });
      }
      const cpId = safeDecodeURIComponent(pathname.slice("/api/group-cps/".length));
      if (!cpId) return sendText(res, 400, "Bad request");
      const result = deleteGroupCpById(cpId);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: result.status ? false : true,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname.startsWith("/api/fortune/") && req.method === "DELETE") {
      if (!isAdminRequest(req)) {
        return sendJson(res, 403, { error: "Admin permission required" });
      }
      const fortuneId = safeDecodeURIComponent(pathname.slice("/api/fortune/".length));
      if (!fortuneId) return sendText(res, 400, "Bad request");
      const result = deleteDailyFortuneById(fortuneId);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: result.status ? false : true,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname.startsWith("/api/activities/") && req.method === "DELETE") {
      if (!isAdminRequest(req)) {
        return sendJson(res, 403, { error: "Admin permission required" });
      }
      const activityId = safeDecodeURIComponent(pathname.slice("/api/activities/".length));
      if (!activityId) return sendText(res, 400, "Bad request");
      const result = deleteActivityById(activityId);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: result.status ? false : true,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname === "/api/score-games" && req.method === "POST") {
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      const result = createScoreGame(data);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: !result.status,
        scoreGame: result.scoreGame,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname.startsWith("/api/score-games/") && pathname.endsWith("/adjust") && req.method === "POST") {
      const gameId = safeDecodeURIComponent(pathname.slice("/api/score-games/".length, -"/adjust".length));
      if (!gameId) return sendText(res, 400, "Bad request");
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      const result = adjustScoreGame(gameId, data.memberId, data.delta);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: !result.status,
        scoreGame: result.scoreGame,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname.startsWith("/api/score-games/") && pathname.endsWith("/reset") && req.method === "POST") {
      const gameId = safeDecodeURIComponent(pathname.slice("/api/score-games/".length, -"/reset".length));
      if (!gameId) return sendText(res, 400, "Bad request");
      const result = resetScoreGame(gameId);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: !result.status,
        scoreGame: result.scoreGame,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname.startsWith("/api/score-games/") && pathname.endsWith("/next-blind") && req.method === "POST") {
      const gameId = safeDecodeURIComponent(pathname.slice("/api/score-games/".length, -"/next-blind".length));
      if (!gameId) return sendText(res, 400, "Bad request");
      const result = nextScoreGameBlind(gameId);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: !result.status,
        scoreGame: result.scoreGame,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname === "/api/food-wheel/foods" && req.method === "POST") {
      if (!isAdminRequest(req)) return sendJson(res, 403, { error: "Admin permission required" });
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      const result = addFoodWheelFood(data);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: !result.status,
        foodWheel: result.foodWheel,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname.startsWith("/api/food-wheel/foods/") && req.method === "PUT") {
      if (!isAdminRequest(req)) return sendJson(res, 403, { error: "Admin permission required" });
      const foodId = safeDecodeURIComponent(pathname.slice("/api/food-wheel/foods/".length));
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      const result = updateFoodWheelFood(foodId, data);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: !result.status,
        foodWheel: result.foodWheel,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname.startsWith("/api/food-wheel/foods/") && req.method === "DELETE") {
      if (!isAdminRequest(req)) return sendJson(res, 403, { error: "Admin permission required" });
      const foodId = safeDecodeURIComponent(pathname.slice("/api/food-wheel/foods/".length));
      const result = deleteFoodWheelFood(foodId);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: !result.status,
        foodWheel: result.foodWheel,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname === "/api/food-wheel/spin" && req.method === "POST") {
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      const result = spinFoodWheel("foodWheel", data);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: !result.status,
        foodWheel: result.foodWheel,
        result: result.result,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname === "/api/zong-battle/vote" && req.method === "POST") {
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      const result = addZongVote(data.memberId, data.choice);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: result.status ? false : true,
        zongBattle: result.zongBattle,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname === "/api/zong-battle/message" && req.method === "POST") {
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      const result = addZongMessage(data.memberId, data.text);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: result.status ? false : true,
        zongBattle: result.zongBattle,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname === "/api/fortune/draw" && req.method === "POST") {
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      const result = drawDailyGuardian(data.nickname, req);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: !result.status,
        entry: result.entry,
        reused: Boolean(result.reused),
        error: result.error,
        poolSize: LUCKY_POOL_SIZE,
        updatedAt: stateUpdatedAt,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname === "/api/fortune/pray" && req.method === "POST") {
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      const result = prayForDailyWord(data.nickname, req);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: !result.status,
        entry: result.entry,
        reused: Boolean(result.reused),
        error: result.error,
        poolSize: LUCKY_POOL_SIZE,
        updatedAt: stateUpdatedAt,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname === "/api/admin/login" && req.method === "POST") {
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      if (data.password !== ADMIN_PASSWORD) {
        return sendJson(res, 401, { error: "Invalid password" });
      }
      return sendJson(res, { ok: true, token: ADMIN_TOKEN });
    }

    if (pathname === "/api/admin/menu-visibility" && req.method === "PUT") {
      if (!isAdminRequest(req)) {
        return sendJson(res, 403, { error: "Admin permission required" });
      }
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      const currentState = readState();
      const uiSettings = normalizeUiSettings({
        ...currentState.uiSettings,
        menuVisibility: data.menuVisibility
      });
      writeState({ ...currentState, uiSettings });
      const stateVersion = getStateVersion();
      return sendJsonText(res, 200, JSON.stringify({
        ok: true,
        uiSettings,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname === "/api/admin/ranking-visibility" && req.method === "PUT") {
      if (!isAdminRequest(req)) {
        return sendJson(res, 403, { error: "Admin permission required" });
      }
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      const currentState = readState();
      const uiSettings = normalizeUiSettings({
        ...currentState.uiSettings,
        rankingVisibility: data.rankingVisibility
      });
      writeState({ ...currentState, uiSettings });
      const stateVersion = getStateVersion();
      return sendJsonText(res, 200, JSON.stringify({
        ok: true,
        uiSettings,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname === "/api/admin/fortune-assignments" && req.method === "POST") {
      if (!isAdminRequest(req)) {
        return sendJson(res, 403, { error: "Admin permission required" });
      }
      const body = await readBody(req);
      const data = JSON.parse(body || "{}");
      const result = upsertFortuneAssignment(data);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: result.status ? false : true,
        assignment: result.assignment,
        specialGuardianDraws: result.specialGuardianDraws,
        dailyFortunes: result.dailyFortunes,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname.startsWith("/api/admin/fortune-assignments/") && req.method === "DELETE") {
      if (!isAdminRequest(req)) {
        return sendJson(res, 403, { error: "Admin permission required" });
      }
      const assignmentId = safeDecodeURIComponent(pathname.slice("/api/admin/fortune-assignments/".length));
      if (!assignmentId) return sendText(res, 400, "Bad request");
      const result = deleteFortuneAssignment(assignmentId);
      const stateVersion = getStateVersion();
      return sendJsonText(res, result.status || 200, JSON.stringify({
        ok: result.status ? false : true,
        specialGuardianDraws: result.specialGuardianDraws,
        error: result.error,
        updatedAt: stateUpdatedAt,
        pendingWrites: pendingWriteCount,
        stateVersion
      }), req, {
        "ETag": stateVersion,
        "X-State-Version": stateVersion
      });
    }

    if (pathname === "/api/admin/status" && req.method === "GET") {
      return isAdminRequest(req) ? sendJson(res, { ok: true }) : sendJson(res, 401, { error: "Unauthorized" });
    }

    if (pathname.startsWith("/api/")) {
      return sendText(res, 404, "Not found");
    }

    serveStatic(pathname, res);
  } catch (error) {
    if (error.statusCode === 400) {
      return sendText(res, 400, "Bad request");
    }
    console.error(error);
    sendJson(res, error.statusCode || 500, {
      error: error.statusCode === 413 ? "Request body too large" : "Server error"
    });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  const initialState = readState();
  writeState(initialState);
  console.log(`Wechat activity manager is running on http://0.0.0.0:${PORT}`);
});

function readState() {
  if (stateCache) return stateCache;

  if (SQLITE_AVAILABLE) {
    const dbState = readStateFromDatabase();
    if (dbState) return setStateCache(dbState);
    const jsonState = readStateFromJsonFile();
    if (jsonState) {
      writeStateToDatabase(jsonState);
      return setStateCache(jsonState);
    }
    writeStateToDatabase(DEFAULT_STATE);
    return setStateCache(DEFAULT_STATE);
  }

  const jsonState = readStateFromJsonFile();
  if (jsonState) return setStateCache(jsonState);
  writeState(DEFAULT_STATE);
  return stateCache;
}

function writeState(data) {
  const uiSettings = normalizeUiSettings(data.uiSettings || stateCache?.uiSettings);
  const members = Array.isArray(data.members) ? data.members : [];
  const normalized = {
    members,
    activities: Array.isArray(data.activities)
      ? data.activities.map((activity) => normalizeActivityInput(activity, members))
      : [],
    zongBattle: normalizeZongBattle(data.zongBattle),
    groupCps: normalizeGroupCps(data.groupCps, members),
    scoreGames: normalizeScoreGames(data.scoreGames ?? stateCache?.scoreGames, members),
    foodWheel: normalizeFoodWheel(data.foodWheel ?? stateCache?.foodWheel),
    dailyFortunes: normalizeDailyFortunes(data.dailyFortunes ?? stateCache?.dailyFortunes, members),
    specialGuardianDraws: normalizeSpecialGuardianDraws(data.specialGuardianDraws ?? stateCache?.specialGuardianDraws, members),
    uiSettings
  };
  setStateCache(normalized);
  scheduleStateFlush();
}

function mergeFullStateMedia(incoming, current) {
  const data = incoming && typeof incoming === "object" ? incoming : {};
  const currentMembers = new Map((current?.members || []).map((member) => [member.id, member]));
  const currentActivities = new Map((current?.activities || []).map((activity) => [activity.id, activity]));
  return {
    ...data,
    members: Array.isArray(data.members)
      ? data.members.map((member) => ({
        ...member,
        avatar: member.avatar || currentMembers.get(member.id)?.avatar || ""
      }))
      : [],
    activities: Array.isArray(data.activities)
      ? data.activities.map((activity) => ({
        ...activity,
        qrImage: activity.qrImage || activity.qrCode || currentActivities.get(activity.id)?.qrImage || "",
        autoAbsentIds: activity.autoAbsentIds || currentActivities.get(activity.id)?.autoAbsentIds || [],
        participantJoinedAt: activity.participantJoinedAt || currentActivities.get(activity.id)?.participantJoinedAt || {}
      }))
      : [],
    dailyFortunes: current?.dailyFortunes || [],
    scoreGames: data.scoreGames || current?.scoreGames || [],
    foodWheel: data.foodWheel || current?.foodWheel || {},
    specialGuardianDraws: current?.specialGuardianDraws || []
  };
}

function setStateCache(data) {
  const members = Array.isArray(data.members) ? data.members : [];
  stateCache = {
    members,
    activities: Array.isArray(data.activities)
      ? data.activities.map((activity) => normalizeActivityInput(activity, members))
      : [],
    zongBattle: normalizeZongBattle(data.zongBattle),
    groupCps: normalizeGroupCps(data.groupCps, members),
    scoreGames: normalizeScoreGames(data.scoreGames, members),
    foodWheel: normalizeFoodWheel(data.foodWheel),
    dailyFortunes: normalizeDailyFortunes(data.dailyFortunes, members),
    specialGuardianDraws: normalizeSpecialGuardianDraws(data.specialGuardianDraws, members),
    uiSettings: normalizeUiSettings(data.uiSettings)
  };
  stateJsonCache = JSON.stringify(stateCache);
  stateGzipCache = null;
  stateLiteJsonCache = "";
  stateLiteGzipCache = null;
  stateUpdatedAt = new Date().toISOString();
  return stateCache;
}

function getStateJson() {
  if (!stateJsonCache) readState();
  return stateJsonCache;
}

function getLiteStateJson() {
  if (stateLiteJsonCache) return stateLiteJsonCache;
  const currentState = readState();
  stateLiteJsonCache = JSON.stringify({
    ...currentState,
    members: currentState.members.map((member) => ({
      ...member,
      hasAvatar: Boolean(member.avatar),
      avatar: ""
    })),
    activities: currentState.activities.map((activity) => ({
      ...activity,
      hasQrImage: Boolean(activity.qrImage),
      qrImage: ""
    })),
    dailyFortunes: currentState.dailyFortunes.map(sanitizeFortuneEntry),
    scoreGames: currentState.scoreGames,
    specialGuardianDraws: currentState.specialGuardianDraws
  });
  return stateLiteJsonCache;
}

function getStateVersion() {
  return `"${stateUpdatedAt}-${Buffer.byteLength(getStateJson())}"`;
}

function getStateGzip() {
  if (!stateGzipCache) {
    stateGzipCache = zlib.gzipSync(getStateJson());
  }
  return stateGzipCache;
}

function getLiteStateGzip() {
  if (!stateLiteGzipCache) {
    stateLiteGzipCache = zlib.gzipSync(getLiteStateJson());
  }
  return stateLiteGzipCache;
}

function upsertMember(input, req, changedFields = null) {
  const currentState = readState();
  const members = Array.isArray(currentState.members) ? [...currentState.members] : [];
  const activities = Array.isArray(currentState.activities) ? currentState.activities : [];
  const zongBattle = normalizeZongBattle(currentState.zongBattle);
  const groupCps = normalizeGroupCps(currentState.groupCps, members);
  const now = new Date().toISOString();
  const member = normalizeMemberInput(input, now);
  const existingIndex = members.findIndex((item) => item.id === member.id);
  const avatarOnlyPatch = existingIndex >= 0
    && Array.isArray(changedFields)
    && changedFields.length === 1
    && changedFields[0] === "avatar";
  if (!member.name && existingIndex < 0) {
    return { status: 400, error: "Member name is required" };
  }
  const shouldCheckDuplicateName = existingIndex < 0 || !changedFields || changedFields.includes("name");
  const duplicate = shouldCheckDuplicateName ? members.find((item) => item.name === member.name && item.id !== member.id) : null;
  if (duplicate) {
    return { status: 409, error: "Member name already exists" };
  }

  if (existingIndex >= 0) {
    const existing = members[existingIndex];
    const allowedFields = ["name", "tags", "mbti", "zodiac", "avatar", "hasParticipated", "note"];
    const patchFields = Array.isArray(changedFields)
      ? changedFields.filter((field) => allowedFields.includes(field))
      : allowedFields;
    const patch = {};
    patchFields.forEach((field) => {
      if (field === "hasParticipated" && !isAdminRequest(req)) return;
      patch[field] = member[field];
    });
    const nextMember = {
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt || member.createdAt || now,
      updatedAt: now
    };
    const requiredError = avatarOnlyPatch
      ? validateAvatarField(nextMember)
      : validateRequiredMemberFields(nextMember);
    if (requiredError) return { status: 400, error: requiredError };
    members[existingIndex] = nextMember;
    writeState({ members, activities, zongBattle, groupCps });
    return { member: members[existingIndex] };
  }

  const nextMember = {
    ...member,
    id: member.id || createId("member"),
    createdAt: member.createdAt || now,
    hasParticipated: isAdminRequest(req) ? member.hasParticipated : false,
    updatedAt: now
  };
  const requiredError = validateRequiredMemberFields(nextMember);
  if (requiredError) return { status: 400, error: requiredError };
  members.push(nextMember);
  writeState({ members, activities, zongBattle, groupCps });
  return { member: nextMember };
}

function normalizeMemberInput(input, now) {
  const raw = input && typeof input === "object" ? input : {};
  return {
    id: typeof raw.id === "string" ? raw.id : "",
    name: String(raw.name || "").trim(),
    tags: Array.isArray(raw.tags) ? raw.tags.map((tag) => String(tag).trim()).filter(Boolean) : [],
    mbti: String(raw.mbti || ""),
    zodiac: String(raw.zodiac || ""),
    avatar: String(raw.avatar || ""),
    hasParticipated: Boolean(raw.hasParticipated),
    createdAt: String(raw.createdAt || now),
    note: String(raw.note || "")
  };
}

function validateRequiredMemberFields(member) {
  return validateAvatarField(member);
}

function validateAvatarField(member) {
  if (!String(member.avatar || "").trim()) return "头像为必填项";
  return "";
}

function upsertActivity(input, changedFields = null) {
  const currentState = readState();
  const members = Array.isArray(currentState.members) ? currentState.members : [];
  const activities = Array.isArray(currentState.activities) ? [...currentState.activities] : [];
  const zongBattle = normalizeZongBattle(currentState.zongBattle);
  const groupCps = normalizeGroupCps(currentState.groupCps, members);
  const rawInput = input && typeof input === "object" ? input : {};
  const activity = normalizeActivityInput(input, members);

  if (!activity.title) {
    return { status: 400, error: "Activity title is required" };
  }
  if (!activity.ownerId || !members.some((member) => member.id === activity.ownerId)) {
    return { status: 400, error: "Activity owner is required" };
  }

  const existingIndex = activities.findIndex((item) => item.id === activity.id);
  const allowedFields = [
    "title",
    "type",
    "isFixed",
    "date",
    "location",
    "ownerId",
    "capacity",
    "participantIds",
    "absentIds",
    "qrImage",
    "status",
    "description"
  ];

  if (existingIndex >= 0) {
    const existing = normalizeActivityInput(activities[existingIndex], members);
    const patchFields = Array.isArray(changedFields)
      ? changedFields.filter((field) => allowedFields.includes(field))
      : allowedFields;
    const patch = {};
    patchFields.forEach((field) => {
      patch[field] = activity[field];
    });
    let merged = normalizeActivityInput({ ...existing, ...patch, id: existing.id }, members);
    const now = new Date();
    const nextParticipantIds = new Set(merged.participantIds);
    const participantJoinedAt = { ...existing.participantJoinedAt };
    const autoAbsentIds = new Set(existing.autoAbsentIds);
    const explicitAbsentUpdate = patchFields.includes("absentIds");
    const requestedAbsentIds = explicitAbsentUpdate
      ? new Set(normalizeIdList(rawInput.absentIds).filter((id) => members.some((member) => member.id === id)))
      : null;

    merged.participantIds.forEach((memberId) => {
      if (!participantJoinedAt[memberId]) participantJoinedAt[memberId] = now.toISOString();
    });
    existing.participantIds.forEach((memberId) => {
      if (nextParticipantIds.has(memberId)) return;
      const joinedAt = Date.parse(participantJoinedAt[memberId] || "");
      if (!merged.isFixed && Number.isFinite(joinedAt) && now.getTime() - joinedAt >= 24 * 60 * 60 * 1000) {
        autoAbsentIds.add(memberId);
      }
      delete participantJoinedAt[memberId];
    });
    if (explicitAbsentUpdate) {
      [...autoAbsentIds].forEach((memberId) => {
        if (!requestedAbsentIds.has(memberId)) autoAbsentIds.delete(memberId);
      });
      merged.absentIds = [...requestedAbsentIds];
    }

    merged = normalizeActivityInput({
      ...merged,
      participantJoinedAt,
      autoAbsentIds: [...autoAbsentIds],
      absentIds: [...new Set([...merged.absentIds, ...autoAbsentIds])]
    }, members);
    activities[existingIndex] = merged;
    writeState({ members, activities, zongBattle, groupCps });
    return { activity: merged };
  }

  const joinedAt = new Date().toISOString();
  const nextActivity = normalizeActivityInput({
    ...activity,
    id: activity.id || createId("activity"),
    participantJoinedAt: Object.fromEntries(activity.participantIds.map((memberId) => [memberId, joinedAt]))
  }, members);
  activities.push(nextActivity);
  writeState({ members, activities, zongBattle, groupCps });
  return { activity: nextActivity };
}

function addGroupCp(input) {
  const currentState = readState();
  const members = Array.isArray(currentState.members) ? currentState.members : [];
  const activities = Array.isArray(currentState.activities) ? currentState.activities : [];
  const zongBattle = normalizeZongBattle(currentState.zongBattle);
  const groupCps = normalizeGroupCps(currentState.groupCps, members);
  const [cp] = normalizeGroupCps([{
    ...(input && typeof input === "object" ? input : {}),
    id: input?.id || createId("cp"),
    voterIds: [],
    createdAt: input?.createdAt || new Date().toISOString()
  }], members);
  if (!cp) {
    return { status: 400, error: "请选择两位不同的有效群友" };
  }
  groupCps.push(cp);
  writeState({ members, activities, zongBattle, groupCps });
  return { cp };
}

function addGroupCpVote(cpId, memberId) {
  const currentState = readState();
  const members = Array.isArray(currentState.members) ? currentState.members : [];
  const activities = Array.isArray(currentState.activities) ? currentState.activities : [];
  const zongBattle = normalizeZongBattle(currentState.zongBattle);
  const groupCps = normalizeGroupCps(currentState.groupCps, members);
  const voterId = String(memberId || "").trim();
  const targetId = String(cpId || "").trim();
  if (!members.some((member) => member.id === voterId)) {
    return { status: 400, error: "请选择有效群友" };
  }
  const target = groupCps.find((cp) => cp.id === targetId);
  if (!target) {
    return { status: 404, error: "CP组合不存在" };
  }
  if (groupCps.some((cp) => cp.voterIds.includes(voterId))) {
    return { status: 409, error: "该群友已经投过票" };
  }
  target.voterIds.push(voterId);
  writeState({ members, activities, zongBattle, groupCps });
  return { cp: target };
}

function deleteGroupCpById(cpId) {
  const currentState = readState();
  const members = Array.isArray(currentState.members) ? currentState.members : [];
  const activities = Array.isArray(currentState.activities) ? currentState.activities : [];
  const zongBattle = normalizeZongBattle(currentState.zongBattle);
  const groupCps = normalizeGroupCps(currentState.groupCps, members);
  const nextGroupCps = groupCps.filter((cp) => cp.id !== cpId);
  if (nextGroupCps.length === groupCps.length) {
    return { status: 404, error: "CP not found" };
  }
  writeState({ members, activities, zongBattle, groupCps: nextGroupCps });
  return {};
}

function createScoreGame(input) {
  const currentState = readState();
  const members = Array.isArray(currentState.members) ? currentState.members : [];
  const requestedCount = Math.trunc(Number(input?.playerCount || input?.count || 0));
  if (!Number.isFinite(requestedCount) || requestedCount < 1 || requestedCount > 16) {
    return { status: 400, error: "玩家数量需要在 1 到 16 位之间" };
  }
  const playerCount = requestedCount;
  const playerIds = Array.from({ length: playerCount }, (_, index) => `p${index + 1}`);
  const playerNames = Object.fromEntries(playerIds.map((id, index) => [id, `${index + 1}号玩家`]));
  const now = new Date().toISOString();
  const scoreGame = {
    id: createId("score"),
    title: String(input?.title || "德州圆桌计分").trim().slice(0, 32) || "德州圆桌计分",
    playerIds,
    playerNames,
    memberIds: playerIds,
    scores: Object.fromEntries(playerIds.map((id) => [id, 3000])),
    blindIndex: 0,
    logs: [],
    createdAt: now,
    updatedAt: now
  };
  const scoreGames = normalizeScoreGames(currentState.scoreGames, members);
  scoreGames.push(scoreGame);
  writeState({ ...currentState, scoreGames });
  return { scoreGame };
}

function adjustScoreGame(gameId, memberId, deltaValue) {
  const currentState = readState();
  const members = Array.isArray(currentState.members) ? currentState.members : [];
  const scoreGames = normalizeScoreGames(currentState.scoreGames, members);
  const game = scoreGames.find((item) => item.id === gameId);
  if (!game) return { status: 404, error: "计分局不存在" };
  const targetId = String(memberId || "").trim();
  if (!game.memberIds.includes(targetId)) return { status: 400, error: "该玩家不在计分局中" };
  const delta = Math.trunc(Number(deltaValue || 0));
  if (!delta || delta % 10 !== 0) return { status: 400, error: "计分单位必须是 10 的倍数" };
  const nextScore = Math.max(-999999, Math.min(999999, Number(game.scores[targetId] || 0) + delta));
  const actualDelta = nextScore - Number(game.scores[targetId] || 0);
  game.scores[targetId] = nextScore;
  game.updatedAt = new Date().toISOString();
  if (actualDelta) {
    game.logs.unshift({
      id: createId("score-log"),
      memberId: targetId,
      delta: actualDelta,
      score: nextScore,
      createdAt: game.updatedAt
    });
    game.logs = game.logs.slice(0, 80);
  }
  writeState({ ...currentState, scoreGames });
  return { scoreGame: game };
}

function resetScoreGame(gameId) {
  const currentState = readState();
  const members = Array.isArray(currentState.members) ? currentState.members : [];
  const scoreGames = normalizeScoreGames(currentState.scoreGames, members);
  const game = scoreGames.find((item) => item.id === gameId);
  if (!game) return { status: 404, error: "计分局不存在" };
  game.scores = Object.fromEntries(game.memberIds.map((id) => [id, 3000]));
  game.blindIndex = 0;
  game.logs.unshift({
    id: createId("score-log"),
    memberId: "",
    delta: 0,
    score: 3000,
    message: "本桌已重置",
    createdAt: new Date().toISOString()
  });
  game.logs = game.logs.slice(0, 80);
  game.updatedAt = new Date().toISOString();
  writeState({ ...currentState, scoreGames });
  return { scoreGame: game };
}

function nextScoreGameBlind(gameId) {
  const currentState = readState();
  const members = Array.isArray(currentState.members) ? currentState.members : [];
  const scoreGames = normalizeScoreGames(currentState.scoreGames, members);
  const game = scoreGames.find((item) => item.id === gameId);
  if (!game) return { status: 404, error: "计分局不存在" };
  const count = game.memberIds.length;
  if (count < 2) return { status: 400, error: "至少 2 位玩家才需要盲位" };
  game.blindIndex = (Number(game.blindIndex || 0) + 1) % count;
  game.updatedAt = new Date().toISOString();
  game.logs.unshift({
    id: createId("score-log"),
    memberId: "",
    delta: 0,
    score: 0,
    message: `${getScorePlayerName(game, game.memberIds[game.blindIndex])}成为大盲位`,
    createdAt: game.updatedAt
  });
  game.logs = game.logs.slice(0, 80);
  writeState({ ...currentState, scoreGames });
  return { scoreGame: game };
}

function getFoodWheelKey(key = "foodWheel") {
  return "foodWheel";
}

function addFoodWheelFood(input, key = "foodWheel") {
  const wheelKey = getFoodWheelKey(key);
  const currentState = readState();
  const foodWheel = normalizeFoodWheel(currentState[wheelKey]);
  const name = String(input?.name || "").trim().slice(0, 24);
  const note = String(input?.note || "").trim().slice(0, 40);
  const category = normalizeFoodCategory(input?.category);
  if (!name) return { status: 400, error: "请输入美食名称" };
  if (foodWheel.foods.some((food) => food.name === name && normalizeFoodCategory(food.category) === category)) {
    return { status: 400, error: "这个美食已经在当前分类的转盘里了" };
  }
  foodWheel.foods.push({
    id: createId("food"),
    name,
    category,
    note,
    createdAt: new Date().toISOString()
  });
  foodWheel.foods = foodWheel.foods.slice(-80);
  writeState({ ...currentState, [wheelKey]: foodWheel });
  return { foodWheel };
}

function updateFoodWheelFood(foodId, input, key = "foodWheel") {
  const wheelKey = getFoodWheelKey(key);
  const currentState = readState();
  const foodWheel = normalizeFoodWheel(currentState[wheelKey]);
  const targetId = String(foodId || "").trim();
  const food = foodWheel.foods.find((item) => item.id === targetId);
  if (!food) return { status: 404, error: "美食不存在" };
  const name = String(input?.name || "").trim().slice(0, 24);
  const note = String(input?.note || "").trim().slice(0, 40);
  const category = normalizeFoodCategory(input?.category || food.category);
  if (!name) return { status: 400, error: "请输入美食名称" };
  if (foodWheel.foods.some((item) => item.id !== targetId && item.name === name && normalizeFoodCategory(item.category) === category)) {
    return { status: 400, error: "这个美食已经在当前分类的转盘里了" };
  }
  food.name = name;
  food.category = category;
  food.note = note;
  food.updatedAt = new Date().toISOString();
  writeState({ ...currentState, [wheelKey]: foodWheel });
  return { foodWheel };
}

function deleteFoodWheelFood(foodId, key = "foodWheel") {
  const wheelKey = getFoodWheelKey(key);
  const currentState = readState();
  const foodWheel = normalizeFoodWheel(currentState[wheelKey]);
  const targetId = String(foodId || "").trim();
  const foods = foodWheel.foods.filter((item) => item.id !== targetId);
  if (foods.length === foodWheel.foods.length) {
    return { status: 404, error: "美食不存在" };
  }
  foodWheel.foods = foods;
  if (foodWheel.lastResultId === targetId) {
    foodWheel.lastResultId = "";
    foodWheel.lastSpinAt = "";
  }
  writeState({ ...currentState, [wheelKey]: foodWheel });
  return { foodWheel };
}

function spinFoodWheel(key = "foodWheel", input = {}) {
  const wheelKey = getFoodWheelKey(key);
  const currentState = readState();
  const foodWheel = normalizeFoodWheel(currentState[wheelKey]);
  const category = normalizeFoodCategory(input?.category);
  const foods = foodWheel.foods.filter((food) => normalizeFoodCategory(food.category) === category);
  if (!foods.length) return { status: 400, error: "请先给当前分类新增一种美食" };
  const result = foods[Math.floor(Math.random() * foods.length)];
  foodWheel.lastResultId = result.id;
  foodWheel.lastSpinAt = new Date().toISOString();
  writeState({ ...currentState, [wheelKey]: foodWheel });
  return { foodWheel, result };
}

function deleteDailyFortuneById(fortuneId) {
  const currentState = readState();
  const entries = normalizeDailyFortunes(currentState.dailyFortunes, currentState.members);
  const nextEntries = entries.filter((entry) => entry.id !== fortuneId);
  if (nextEntries.length === entries.length) {
    return { status: 404, error: "玄学榜记录不存在" };
  }
  writeState({ ...currentState, dailyFortunes: nextEntries });
  return {};
}

function upsertFortuneAssignment(input) {
  const currentState = readState();
  const members = Array.isArray(currentState.members) ? currentState.members : [];
  const dateKey = normalizeDateKey(input?.dateKey);
  const memberId = String(input?.memberId || "").trim();
  const guardianId = String(input?.guardianId || "").trim();
  const member = members.find((item) => item.id === memberId);
  if (!dateKey) return { status: 400, error: "请选择有效日期" };
  if (!member) return { status: 400, error: "请选择有效群友" };
  if (!GUARDIAN_IDS.includes(guardianId)) return { status: 400, error: "请选择有效守护兽" };
  if (!isGuardianAllowedForNickname(guardianId, normalizeNicknameKey(member.name))) {
    return { status: 400, error: "铁壳蛹只允许秋天和 zᴗo 抽中" };
  }

  const assignments = normalizeSpecialGuardianDraws(currentState.specialGuardianDraws, members);
  const duplicateGuardian = assignments.find((item) =>
    item.dateKey === dateKey && item.guardianId === guardianId && item.memberId !== memberId
  );
  if (duplicateGuardian) {
    return { status: 409, error: "这个守护兽当天已经指定给其他群友" };
  }

  const now = new Date().toISOString();
  const existing = assignments.find((item) => item.dateKey === dateKey && item.memberId === memberId);
  const assignment = {
    id: existing?.id || createId("fortune-rule"),
    dateKey,
    memberId,
    nickname: member.name,
    nicknameKey: normalizeNicknameKey(member.name),
    guardianId,
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
  const nextAssignments = existing
    ? assignments.map((item) => item.id === existing.id ? assignment : item)
    : [...assignments, assignment];

  const entries = normalizeDailyFortunes(currentState.dailyFortunes, members);
  rebalanceDailyGuardiansForAssignment(entries, assignment, nextAssignments);
  writeState({
    ...currentState,
    dailyFortunes: entries,
    specialGuardianDraws: nextAssignments
  });
  return {
    assignment: sanitizeFortuneAssignment(assignment),
    specialGuardianDraws: nextAssignments.map(sanitizeFortuneAssignment),
    dailyFortunes: entries.map(sanitizeFortuneEntry)
  };
}

function deleteFortuneAssignment(assignmentId) {
  const currentState = readState();
  const members = Array.isArray(currentState.members) ? currentState.members : [];
  const assignments = normalizeSpecialGuardianDraws(currentState.specialGuardianDraws, members);
  const nextAssignments = assignments.filter((item) => item.id !== assignmentId);
  if (nextAssignments.length === assignments.length) {
    return { status: 404, error: "指定记录不存在" };
  }
  writeState({ ...currentState, specialGuardianDraws: nextAssignments });
  return { specialGuardianDraws: nextAssignments.map(sanitizeFortuneAssignment) };
}

function rebalanceDailyGuardiansForAssignment(entries, assignment, assignments) {
  const target = entries.find((entry) =>
    entry.dateKey === assignment.dateKey
    && (entry.memberId === assignment.memberId || entry.nicknameKey === assignment.nicknameKey)
  );
  const conflicting = entries.find((entry) =>
    entry.dateKey === assignment.dateKey
    && entry.guardianId === assignment.guardianId
    && entry.memberId !== assignment.memberId
    && entry.nicknameKey !== assignment.nicknameKey
  );
  if (conflicting) {
    const usedIds = new Set(entries
      .filter((entry) => entry.dateKey === assignment.dateKey && entry.id !== conflicting.id)
      .map((entry) => entry.guardianId));
    const reservedIds = getReservedGuardianIds(assignment.dateKey, assignments);
    reservedIds.delete(conflicting.guardianId);
    const replacement = GUARDIAN_IDS.find((id) =>
      !usedIds.has(id)
      && !reservedIds.has(id)
      && isGuardianAllowedForNickname(id, conflicting.nicknameKey)
    );
    if (replacement) conflicting.guardianId = replacement;
  }
  if (target) {
    target.guardianId = assignment.guardianId;
  }
}

function deleteActivityById(activityId) {
  const currentState = readState();
  const members = Array.isArray(currentState.members) ? currentState.members : [];
  const activities = Array.isArray(currentState.activities) ? currentState.activities : [];
  const zongBattle = normalizeZongBattle(currentState.zongBattle);
  const groupCps = normalizeGroupCps(currentState.groupCps, members);
  const nextActivities = activities.filter((activity) => activity.id !== activityId);
  if (nextActivities.length === activities.length) {
    return { status: 404, error: "Activity not found" };
  }
  writeState({ members, activities: nextActivities, zongBattle, groupCps });
  return {};
}

function deleteMemberById(memberId) {
  const currentState = readState();
  const members = Array.isArray(currentState.members) ? currentState.members : [];
  const activities = Array.isArray(currentState.activities) ? currentState.activities : [];
  const zongBattle = normalizeZongBattle(currentState.zongBattle);
  const groupCps = normalizeGroupCps(currentState.groupCps, members);
  const nextMembers = members.filter((member) => member.id !== memberId);
  if (nextMembers.length === members.length) {
    return { status: 404, error: "Member not found" };
  }
  const fallbackOwnerId = nextMembers[0]?.id || "";
  const nextActivities = activities.map((activity) => ({
    ...activity,
    ownerId: activity.ownerId === memberId ? fallbackOwnerId : activity.ownerId,
    participantIds: Array.isArray(activity.participantIds) ? activity.participantIds.filter((id) => id !== memberId) : [],
    absentIds: Array.isArray(activity.absentIds) ? activity.absentIds.filter((id) => id !== memberId) : [],
    autoAbsentIds: Array.isArray(activity.autoAbsentIds) ? activity.autoAbsentIds.filter((id) => id !== memberId) : [],
    participantJoinedAt: Object.fromEntries(
      Object.entries(activity.participantJoinedAt || {}).filter(([id]) => id !== memberId)
    )
  }));
  const nextZongBattle = {
    votes: zongBattle.votes.filter((vote) => vote.memberId !== memberId),
    messages: zongBattle.messages.filter((message) => message.memberId !== memberId)
  };
  const nextGroupCps = groupCps.filter((cp) => !cp.memberIds.includes(memberId));
  const nextDailyFortunes = normalizeDailyFortunes(currentState.dailyFortunes, members)
    .filter((entry) => entry.memberId !== memberId);
  const nextScoreGames = normalizeScoreGames(currentState.scoreGames, nextMembers);
  writeState({
    members: nextMembers,
    activities: nextActivities,
    zongBattle: nextZongBattle,
    groupCps: nextGroupCps,
    scoreGames: nextScoreGames,
    dailyFortunes: nextDailyFortunes
  });
  return {};
}

function addZongVote(memberId, choice) {
  const currentState = readState();
  const members = Array.isArray(currentState.members) ? currentState.members : [];
  const activities = Array.isArray(currentState.activities) ? currentState.activities : [];
  const zongBattle = normalizeZongBattle(currentState.zongBattle);
  const groupCps = normalizeGroupCps(currentState.groupCps, members);
  const voterId = String(memberId || "").trim();
  const nextChoice = String(choice || "").trim();

  if (!members.some((member) => member.id === voterId)) {
    return { status: 400, error: "请选择有效群友" };
  }
  if (!["sweet", "salty"].includes(nextChoice)) {
    return { status: 400, error: "请选择甜粽或咸粽" };
  }
  if (zongBattle.votes.some((vote) => vote.memberId === voterId)) {
    return { status: 409, error: "该群友已经投过票" };
  }

  zongBattle.votes.push({
    memberId: voterId,
    choice: nextChoice,
    createdAt: new Date().toISOString()
  });
  writeState({ members, activities, zongBattle, groupCps });
  return { zongBattle };
}

function addZongMessage(memberId, text) {
  const currentState = readState();
  const members = Array.isArray(currentState.members) ? currentState.members : [];
  const activities = Array.isArray(currentState.activities) ? currentState.activities : [];
  const zongBattle = normalizeZongBattle(currentState.zongBattle);
  const groupCps = normalizeGroupCps(currentState.groupCps, members);
  const authorId = String(memberId || "").trim();
  const messageText = String(text || "").trim().slice(0, 80);

  if (!members.some((member) => member.id === authorId)) {
    return { status: 400, error: "请选择有效群友" };
  }
  if (!messageText) {
    return { status: 400, error: "留言不能为空" };
  }
  if (zongBattle.messages.filter((message) => message.memberId === authorId).length >= 2) {
    return { status: 409, error: "每个群友最多发送两条弹幕" };
  }

  zongBattle.messages.push({
    id: createId("zong-msg"),
    memberId: authorId,
    text: messageText,
    createdAt: new Date().toISOString()
  });
  zongBattle.messages = zongBattle.messages.slice(-60);
  writeState({ members, activities, zongBattle, groupCps });
  return { zongBattle };
}

function drawDailyGuardian(nickname, req) {
  const currentState = readState();
  const members = currentState.members;
  const normalizedName = String(nickname || "").trim();
  const nicknameKey = normalizeNicknameKey(normalizedName);
  const member = members.find((item) => normalizeNicknameKey(item.name) === nicknameKey);
  if (!member) return { status: 400, error: "请选择有效群友" };

  const dateKey = getShanghaiDateKey();
  const ipHash = getClientIpHash(req);
  const entries = normalizeDailyFortunes(currentState.dailyFortunes, members);
  const todayEntries = entries.filter((entry) => entry.dateKey === dateKey);
  const assignments = normalizeSpecialGuardianDraws(currentState.specialGuardianDraws, members);
  const specialGuardianId = getSpecialGuardianId(dateKey, nicknameKey, assignments);
  const specialExisting = specialGuardianId
    ? todayEntries.find((entry) => entry.memberId === member.id || entry.nicknameKey === nicknameKey)
    : null;
  if (specialExisting) {
    let changed = false;
    if (specialExisting.guardianId !== specialGuardianId) {
      specialExisting.guardianId = specialGuardianId;
      changed = true;
    }
    if (!isGuardianAllowedForNickname(specialExisting.guardianId, nicknameKey)) {
      const replacement = findAvailableGuardianId(dateKey, nicknameKey, todayEntries, assignments, specialExisting.id);
      if (replacement && replacement !== specialExisting.guardianId) {
        specialExisting.guardianId = replacement;
        changed = true;
      }
    }
    if (changed) writeState({ ...currentState, dailyFortunes: entries });
    return { entry: sanitizeFortuneEntry(specialExisting), reused: true };
  }
  const exact = todayEntries.find((entry) => entry.memberId === member.id && entry.ipHash === ipHash);
  if (exact) {
    let changed = false;
    if (specialGuardianId && exact.guardianId !== specialGuardianId) {
      exact.guardianId = specialGuardianId;
      changed = true;
    }
    if (!isGuardianAllowedForNickname(exact.guardianId, nicknameKey)) {
      const replacement = findAvailableGuardianId(dateKey, nicknameKey, todayEntries, assignments, exact.id);
      if (replacement && replacement !== exact.guardianId) {
        exact.guardianId = replacement;
        changed = true;
      }
    }
    if (changed) writeState({ ...currentState, dailyFortunes: entries });
    return { entry: sanitizeFortuneEntry(exact), reused: true };
  }
  if (todayEntries.some((entry) => entry.ipHash === ipHash)) {
    return { status: 409, error: "该 IP 地址今天已经使用过抽取机会" };
  }
  if (todayEntries.some((entry) => entry.memberId === member.id || entry.nicknameKey === nicknameKey)) {
    return { status: 409, error: "该昵称今天已经使用过抽取机会" };
  }

  const usedGuardianIds = new Set(todayEntries.map((entry) => entry.guardianId));
  let guardianId = "";
  if (specialGuardianId && isGuardianAllowedForNickname(specialGuardianId, nicknameKey)) {
    guardianId = specialGuardianId;
  } else {
    const reservedGuardianIds = getReservedGuardianIds(dateKey, assignments);
    const availableGuardianIds = GUARDIAN_IDS.filter((id) =>
      !usedGuardianIds.has(id)
      && !reservedGuardianIds.has(id)
      && isGuardianAllowedForNickname(id, nicknameKey)
    );
    if (!availableGuardianIds.length) {
      return { status: 409, error: "今天的守护兽已经全部被抽取，请明天再来" };
    }
    guardianId = availableGuardianIds[crypto.randomInt(availableGuardianIds.length)];
  }

  const entry = {
    id: createId("fortune"),
    dateKey,
    memberId: member.id,
    nickname: member.name,
    nicknameKey,
    ipHash,
    guardianId,
    luckyIndex: null,
    luckyZh: "",
    luckyEn: "",
    createdAt: new Date().toISOString(),
    prayedAt: ""
  };
  entries.push(entry);
  writeState({ ...currentState, dailyFortunes: entries });
  return { entry: sanitizeFortuneEntry(entry) };
}

function prayForDailyWord(nickname, req) {
  const currentState = readState();
  const members = currentState.members;
  const nicknameKey = normalizeNicknameKey(nickname);
  const member = members.find((item) => normalizeNicknameKey(item.name) === nicknameKey);
  if (!member) return { status: 400, error: "请选择有效群友" };

  const dateKey = getShanghaiDateKey();
  const ipHash = getClientIpHash(req);
  const entries = normalizeDailyFortunes(currentState.dailyFortunes, members);
  const index = entries.findIndex((entry) =>
    entry.dateKey === dateKey && entry.memberId === member.id && entry.ipHash === ipHash
  );
  if (index < 0) return { status: 404, error: "请先抽取今日守护兽" };
  if (entries[index].luckyZh && entries[index].luckyEn) {
    return { entry: sanitizeFortuneEntry(entries[index]), reused: true };
  }

  const used = new Set(entries
    .map((entry) => Number(entry.luckyIndex))
    .filter((value) => Number.isInteger(value) && value >= 0 && value < LUCKY_POOL_SIZE));
  const start = crypto.randomInt(LUCKY_POOL_SIZE);
  let luckyIndex = start;
  if (used.size < LUCKY_POOL_SIZE) {
    while (used.has(luckyIndex)) luckyIndex = (luckyIndex + 1) % LUCKY_POOL_SIZE;
  }
  const lucky = buildLuckyWord(luckyIndex);
  entries[index] = {
    ...entries[index],
    luckyIndex,
    luckyZh: lucky.zh,
    luckyEn: lucky.en,
    prayedAt: new Date().toISOString()
  };
  writeState({ ...currentState, dailyFortunes: entries });
  return { entry: sanitizeFortuneEntry(entries[index]) };
}

function buildLuckyWord(index) {
  const openerIndex = index % LUCKY_OPENERS.length;
  const coreIndex = Math.floor(index / LUCKY_OPENERS.length) % LUCKY_CORES.length;
  const endingIndex = Math.floor(index / (LUCKY_OPENERS.length * LUCKY_CORES.length)) % LUCKY_ENDINGS.length;
  return {
    zh: `${LUCKY_OPENERS[openerIndex][0]}${LUCKY_CORES[coreIndex][0]}${LUCKY_ENDINGS[endingIndex][0]}`,
    en: `${LUCKY_OPENERS[openerIndex][1]} ${LUCKY_CORES[coreIndex][1]}${LUCKY_ENDINGS[endingIndex][1]}`
  };
}

function normalizeDailyFortunes(input, members = []) {
  const memberIds = new Set(members.map((member) => member.id));
  return Array.isArray(input)
    ? input
      .map((item) => {
        const raw = item && typeof item === "object" ? item : {};
        return {
          id: String(raw.id || createId("fortune")),
          dateKey: String(raw.dateKey || ""),
          memberId: String(raw.memberId || ""),
          nickname: String(raw.nickname || "").trim().slice(0, 40),
          nicknameKey: String(raw.nicknameKey || normalizeNicknameKey(raw.nickname)),
          ipHash: String(raw.ipHash || ""),
          guardianId: GUARDIAN_IDS.includes(raw.guardianId) ? raw.guardianId : GUARDIAN_IDS[0],
          luckyIndex: Number.isInteger(raw.luckyIndex) ? raw.luckyIndex : null,
          luckyZh: String(raw.luckyZh || "").slice(0, 180),
          luckyEn: String(raw.luckyEn || "").slice(0, 260),
          createdAt: String(raw.createdAt || ""),
          prayedAt: String(raw.prayedAt || "")
        };
      })
      .filter((entry) => entry.dateKey && entry.nickname && entry.ipHash && memberIds.has(entry.memberId))
      .slice(-20000)
    : [];
}

function normalizeSpecialGuardianDraws(input, members = []) {
  const memberMap = new Map((members || []).map((member) => [member.id, member]));
  const claimed = new Set();
  return Array.isArray(input)
    ? input
      .map((item) => {
        const raw = item && typeof item === "object" ? item : {};
        const dateKey = normalizeDateKey(raw.dateKey);
        const memberId = String(raw.memberId || "").trim();
        const guardianId = String(raw.guardianId || "").trim();
        const member = memberMap.get(memberId);
        const uniqueKey = `${dateKey}|${memberId}`;
        if (!dateKey || !member || !GUARDIAN_IDS.includes(guardianId) || claimed.has(uniqueKey)) return null;
        claimed.add(uniqueKey);
        return {
          id: String(raw.id || createId("fortune-rule")),
          dateKey,
          memberId,
          nickname: member.name,
          nicknameKey: normalizeNicknameKey(member.name),
          guardianId,
          createdAt: String(raw.createdAt || new Date().toISOString()),
          updatedAt: String(raw.updatedAt || raw.createdAt || new Date().toISOString())
        };
      })
      .filter(Boolean)
      .slice(-5000)
    : [];
}

function normalizeDateKey(value) {
  const raw = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  if (!Number.isFinite(parsed.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(parsed);
}

function sanitizeFortuneEntry(entry) {
  const { ipHash, nicknameKey, ...publicEntry } = entry;
  return publicEntry;
}

function sanitizeFortuneAssignment(assignment) {
  const { nicknameKey, ...publicAssignment } = assignment;
  return publicAssignment;
}

function normalizeNicknameKey(value) {
  return String(value || "").trim().toLocaleLowerCase("zh-CN");
}

function getSpecialGuardianId(dateKey, nicknameKey, assignments = []) {
  const configured = assignments.find((draw) =>
    draw.dateKey === dateKey && draw.nicknameKey === nicknameKey
  );
  if (configured) return configured.guardianId;
  return SPECIAL_GUARDIAN_DRAWS.find((draw) =>
    draw.dateKey === dateKey && normalizeNicknameKey(draw.nickname) === nicknameKey
  )?.guardianId || "";
}

function isGuardianAllowedForNickname(guardianId, nicknameKey) {
  const allowedNicknames = RESTRICTED_GUARDIAN_RULES[String(guardianId || "")];
  return !allowedNicknames || allowedNicknames.has(normalizeNicknameKey(nicknameKey));
}

function findAvailableGuardianId(dateKey, nicknameKey, todayEntries = [], assignments = [], excludeEntryId = "") {
  const usedGuardianIds = new Set(todayEntries
    .filter((entry) => entry.id !== excludeEntryId)
    .map((entry) => entry.guardianId));
  const reservedGuardianIds = getReservedGuardianIds(dateKey, assignments);
  return GUARDIAN_IDS.find((id) =>
    !usedGuardianIds.has(id)
    && !reservedGuardianIds.has(id)
    && isGuardianAllowedForNickname(id, nicknameKey)
  ) || "";
}

function getReservedGuardianIds(dateKey, assignments = []) {
  return new Set(
    [
      ...assignments.filter((draw) => draw.dateKey === dateKey),
      ...SPECIAL_GUARDIAN_DRAWS.filter((draw) => draw.dateKey === dateKey)
    ]
      .filter((draw) => draw.dateKey === dateKey)
      .map((draw) => draw.guardianId)
  );
}

function getClientIpHash(req) {
  const socketIp = String(req.socket?.remoteAddress || "").replace(/^::ffff:/, "");
  const forwarded = socketIp === "127.0.0.1" || socketIp === "::1"
    ? String(req.headers["x-forwarded-for"] || req.headers["x-real-ip"] || "").split(",")[0].trim()
    : "";
  const ip = forwarded || socketIp || "unknown";
  return crypto.createHash("sha256").update(`${ADMIN_PASSWORD}|${ip}`).digest("hex");
}

function getShanghaiDateKey(date = new Date()) {
  if (process.env.NODE_ENV === "test" && process.env.FORTUNE_DATE_OVERRIDE) {
    return process.env.FORTUNE_DATE_OVERRIDE;
  }
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

function normalizeZongBattle(input) {
  const raw = input && typeof input === "object" ? input : {};
  return {
    votes: Array.isArray(raw.votes)
      ? raw.votes
        .map((vote) => ({
          memberId: String(vote.memberId || "").trim(),
          choice: String(vote.choice || "").trim(),
          createdAt: String(vote.createdAt || "")
        }))
        .filter((vote) => vote.memberId && ["sweet", "salty"].includes(vote.choice))
      : [],
    messages: Array.isArray(raw.messages)
      ? raw.messages
        .map((message) => ({
          id: String(message.id || createId("zong-msg")),
          memberId: String(message.memberId || "").trim(),
          text: String(message.text || "").trim().slice(0, 80),
          createdAt: String(message.createdAt || "")
        }))
        .filter((message) => message.memberId && message.text)
        .slice(-60)
      : []
  };
}

function normalizeGroupCps(input, members = []) {
  const validIds = new Set((members || []).map((member) => member.id));
  const claimedVoterIds = new Set();
  return Array.isArray(input)
    ? input
      .map((cp) => {
        const raw = cp && typeof cp === "object" ? cp : {};
        const memberIds = normalizeIdList(raw.memberIds).filter((id) => validIds.has(id)).slice(0, 2);
        const voterIds = normalizeIdList(raw.voterIds).filter((id) => validIds.has(id) && !claimedVoterIds.has(id));
        voterIds.forEach((id) => claimedVoterIds.add(id));
        return {
          id: String(raw.id || createId("cp")),
          name: String(raw.name || "未命名 CP").trim().slice(0, 24) || "未命名 CP",
          memberIds,
          voterIds,
          createdAt: String(raw.createdAt || new Date().toISOString())
        };
      })
      .filter((cp) => cp.memberIds.length === 2 && cp.memberIds[0] !== cp.memberIds[1])
    : [];
}

function normalizeScoreGames(input, members = []) {
  const memberNameById = new Map((members || []).map((member) => [member.id, member.name]));
  return Array.isArray(input)
    ? input
      .map((game) => {
        const raw = game && typeof game === "object" ? game : {};
        const rawIds = normalizeIdList(raw.playerIds || raw.memberIds).slice(0, 16);
        const memberIds = rawIds.length
          ? rawIds
          : Array.from({ length: Math.max(1, Math.min(16, Math.trunc(Number(raw.playerCount || 0)))) }, (_, index) => `p${index + 1}`);
        const rawScores = raw.scores && typeof raw.scores === "object" ? raw.scores : {};
        const rawNames = raw.playerNames && typeof raw.playerNames === "object" ? raw.playerNames : {};
        const playerNames = Object.fromEntries(memberIds.map((id, index) => [
          id,
          String(rawNames[id] || memberNameById.get(id) || `${index + 1}号玩家`).trim().slice(0, 20) || `${index + 1}号玩家`
        ]));
        const scores = Object.fromEntries(memberIds.map((id) => {
          const score = Math.round(Number(rawScores[id] ?? 3000) / 10) * 10;
          return [id, Math.max(-999999, Math.min(999999, Number.isFinite(score) ? score : 3000))];
        }));
        const logs = Array.isArray(raw.logs)
          ? raw.logs
            .map((log) => {
              const item = log && typeof log === "object" ? log : {};
              const memberId = String(item.memberId || "").trim();
              return {
                id: String(item.id || createId("score-log")),
                memberId: memberId && memberIds.includes(memberId) ? memberId : "",
                delta: Math.round(Number(item.delta || 0) / 10) * 10,
                score: Math.max(-999999, Math.min(999999, Math.round(Number(item.score || 0) / 10) * 10)),
                message: String(item.message || "").slice(0, 80),
                createdAt: String(item.createdAt || "")
              };
            })
            .slice(0, 80)
          : [];
        return {
          id: String(raw.id || createId("score")),
          title: String(raw.title || "德州圆桌计分").trim().slice(0, 32) || "德州圆桌计分",
          playerIds: memberIds,
          playerNames,
          memberIds,
          scores,
          blindIndex: Math.max(0, Math.min(memberIds.length - 1, Math.trunc(Number(raw.blindIndex || 0)))),
          logs,
          createdAt: String(raw.createdAt || new Date().toISOString()),
          updatedAt: String(raw.updatedAt || raw.createdAt || new Date().toISOString())
        };
      })
      .filter((game) => game.memberIds.length > 0)
      .slice(-100)
    : [];
}

function getScorePlayerName(game, playerId) {
  return String(game?.playerNames?.[playerId] || playerId || "玩家");
}

function normalizeFoodWheel(input) {
  const raw = input && typeof input === "object" ? input : {};
  const sourceFoods = Array.isArray(raw.foods) ? raw.foods : [
    { id: "food-hotpot", name: "火锅", note: "热气腾腾" },
    { id: "food-bbq", name: "烤肉", note: "滋滋冒油" },
    { id: "food-noodle", name: "面馆", note: "一碗稳住" },
    { id: "food-sushi", name: "寿司", note: "清爽开吃" },
    { id: "food-burger", name: "汉堡", note: "快乐加倍" },
    { id: "food-rice", name: "盖饭", note: "干饭本饭" }
  ];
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

function normalizeFoodCategory(value) {
  const category = String(value || "").trim();
  return FOOD_CATEGORIES.has(category) ? category : "meal";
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

function normalizeActivityInput(input, members) {
  const raw = input && typeof input === "object" ? input : {};
  const validMemberIds = new Set(members.map((member) => member.id));
  const isFixed = Boolean(raw.isFixed);
  const capacity = Math.max(1, Number(raw.capacity || 20));
  const participantIds = normalizeIdList(raw.participantIds).filter((id) => validMemberIds.has(id));
  const autoAbsentIds = isFixed ? [] : normalizeIdList(raw.autoAbsentIds).filter((id) => validMemberIds.has(id));
  const absentIds = isFixed ? [] : normalizeIdList([
    ...normalizeIdList(raw.absentIds),
    ...autoAbsentIds
  ]).filter((id) => validMemberIds.has(id));
  const rawJoinedAt = raw.participantJoinedAt && typeof raw.participantJoinedAt === "object"
    ? raw.participantJoinedAt
    : {};
  const joinedAtFallback = new Date().toISOString();
  const participantJoinedAt = Object.fromEntries(
    participantIds
      .map((memberId) => {
        const joinedAt = String(rawJoinedAt[memberId] || "");
        return [memberId, Number.isFinite(Date.parse(joinedAt)) ? joinedAt : joinedAtFallback];
      })
  );
  const date = isFixed ? "" : String(raw.date || new Date().toISOString());
  return {
    id: typeof raw.id === "string" ? raw.id : "",
    title: String(raw.title || "").trim(),
    type: String(raw.type || ""),
    isFixed,
    date,
    location: String(raw.location || "").trim(),
    ownerId: String(raw.ownerId || ""),
    capacity,
    participantIds,
    absentIds,
    autoAbsentIds,
    participantJoinedAt,
    qrImage: String(raw.qrImage || raw.qrCode || ""),
    status: normalizeActivityStatus(String(raw.status || "open"), participantIds.length, capacity, date, isFixed),
    description: String(raw.description || "").trim()
  };
}

function normalizeIdList(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((id) => String(id || "").trim()).filter(Boolean))];
}

function normalizeActivityStatus(status, joined, capacity, dateValue, isFixed) {
  if (status === "draft") return "draft";
  if (!isFixed && dateValue && new Date(dateValue) < new Date()) return "expired";
  if (joined >= capacity) return "full";
  return status === "expired" ? "expired" : "open";
}

function createId(prefix = "id") {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function readStateFromJsonFile() {
  if (!fs.existsSync(STATE_FILE)) return null;
  const data = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  if (!Array.isArray(data.members) || !Array.isArray(data.activities) || (!data.members.length && !data.activities.length)) {
    return null;
  }
  return data;
}

function initDatabase() {
  try {
    childProcess.execFileSync("sqlite3", [
      DB_FILE,
      "pragma journal_mode = wal; pragma synchronous = normal; create table if not exists app_state (id text primary key, data text not null, updated_at text not null);"
    ]);
    return true;
  } catch (error) {
    console.warn("sqlite3 is not available, falling back to JSON file storage.");
    return false;
  }
}

function readStateFromDatabase() {
  const output = childProcess.execFileSync("sqlite3", [
    DB_FILE,
    "select data from app_state where id = 'main' limit 1;"
  ], { encoding: "utf8", maxBuffer: SQLITE_MAX_BUFFER }).trim();
  if (!output) return null;
  return JSON.parse(output);
}

function writeStateToDatabase(data) {
  const json = JSON.stringify(data).replaceAll("'", "''");
  const now = new Date().toISOString().replaceAll("'", "''");
  const sql = `
    insert into app_state (id, data, updated_at)
    values ('main', '${json}', '${now}')
    on conflict(id) do update set data = excluded.data, updated_at = excluded.updated_at;
  `;
  childProcess.execFileSync("sqlite3", [DB_FILE], { input: sql, maxBuffer: SQLITE_MAX_BUFFER });
}

function scheduleStateFlush() {
  stateDirty = true;
  pendingWriteCount += 1;
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(flushStateToDisk, WRITE_FLUSH_DELAY_MS);
  if (typeof flushTimer.unref === "function") flushTimer.unref();
}

async function flushStateToDisk() {
  flushTimer = null;
  if (flushInProgress) {
    scheduleStateFlush();
    return;
  }
  if (!stateDirty || !stateJsonCache) return;

  flushInProgress = true;
  stateDirty = false;
  const json = stateJsonCache;
  try {
    if (SQLITE_AVAILABLE) {
      await writeStateJsonToDatabase(json);
    }
    if (fs.existsSync(STATE_FILE)) {
      await fs.promises.copyFile(STATE_FILE, STATE_BACKUP_FILE);
    }
    await fs.promises.writeFile(STATE_FILE, json, "utf8");
    pendingWriteCount = 0;
    lastFlushAt = new Date().toISOString();
    lastFlushError = "";
  } catch (error) {
    console.error("State flush failed.", error);
    stateDirty = true;
    lastFlushError = error.message || String(error);
    if (flushTimer) clearTimeout(flushTimer);
    flushTimer = setTimeout(flushStateToDisk, 1000);
    if (typeof flushTimer.unref === "function") flushTimer.unref();
  } finally {
    flushInProgress = false;
    if (stateDirty && !flushTimer) scheduleStateFlush();
  }
}

function writeStateJsonToDatabase(json) {
  const safeJson = json.replaceAll("'", "''");
  const now = new Date().toISOString().replaceAll("'", "''");
  const sql = `
    insert into app_state (id, data, updated_at)
    values ('main', '${safeJson}', '${now}')
    on conflict(id) do update set data = excluded.data, updated_at = excluded.updated_at;
  `;
  return runSqlite(sql);
}

function runSqlite(sql) {
  return new Promise((resolve, reject) => {
    const child = childProcess.spawn("sqlite3", [DB_FILE], {
      stdio: ["pipe", "ignore", "pipe"]
    });
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr.trim() || `sqlite3 exited with code ${code}`));
    });
    child.stdin.end(sql);
  });
}

function flushStateToDiskSync() {
  if (!stateJsonCache) return;
  try {
    if (SQLITE_AVAILABLE) {
      const parsed = JSON.parse(stateJsonCache);
      writeStateToDatabase(parsed);
    }
    fs.writeFileSync(STATE_FILE, stateJsonCache, "utf8");
    pendingWriteCount = 0;
    lastFlushAt = new Date().toISOString();
    lastFlushError = "";
  } catch (error) {
    console.error("Final state flush failed.", error);
  }
}

["SIGINT", "SIGTERM"].forEach((signal) => {
  process.on(signal, () => {
    flushStateToDiskSync();
    process.exit(0);
  });
});

function isAdminRequest(req) {
  return req.headers["x-admin-token"] === ADMIN_TOKEN;
}

function isDeletingRecords(currentState, nextState) {
  const currentMembers = Array.isArray(currentState.members) ? currentState.members.length : 0;
  const nextMembers = Array.isArray(nextState.members) ? nextState.members.length : 0;
  const currentActivities = Array.isArray(currentState.activities) ? currentState.activities.length : 0;
  const nextActivities = Array.isArray(nextState.activities) ? nextState.activities.length : 0;
  return nextMembers < currentMembers || nextActivities < currentActivities;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (Buffer.byteLength(body) > MAX_BODY_SIZE) {
        const error = new Error("Request body too large");
        error.statusCode = 413;
        reject(error);
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function serveStatic(rawPathname, res) {
  const standalonePath = rawPathname === "/" || rawPathname === "/wt" || rawPathname === "/wt/";
  const pathname = safeDecodeURIComponent(standalonePath ? "/index.html" : rawPathname);
  if (!pathname) return sendText(res, 400, "Bad request");
  const target = path.normalize(path.join(ROOT, pathname.replace(/^\/+/, "")));

  if (!target.startsWith(ROOT)) {
    return sendText(res, 403, "Forbidden");
  }

  fs.readFile(target, (error, data) => {
    if (error) {
      return sendText(res, 404, "Not found");
    }
    const type = MIME_TYPES[path.extname(target).toLowerCase()] || "application/octet-stream";
    const isGuardianCard = pathname.startsWith("/assets/fortune/guardian-cards/");
    res.writeHead(200, {
      "Content-Type": type,
      "Content-Length": data.length,
      "Cache-Control": target.endsWith("config.json")
        ? "no-store"
        : isGuardianCard
          ? "public, max-age=31536000, immutable"
          : "public, max-age=60",
      "X-Content-Type-Options": "nosniff"
    });
    res.end(data);
  });
}

function parseRequestUrl(req) {
  try {
    return new URL(req.url || "/", "http://localhost");
  } catch {
    const error = new Error("Bad request URL");
    error.statusCode = 400;
    throw error;
  }
}

function safeDecodeURIComponent(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return "";
  }
}

function parseAvatarData(value) {
  const match = String(value || "").match(/^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i);
  if (!match) return null;
  try {
    const buffer = Buffer.from(match[2].replace(/\s/g, ""), "base64");
    return buffer.length ? { contentType: match[1].toLowerCase(), buffer } : null;
  } catch {
    return null;
  }
}

function sendCachedImage(res, avatar, version, req) {
  const etag = `"avatar-${crypto.createHash("sha1").update(`${version}-${avatar.buffer.length}`).digest("hex")}"`;
  const headers = {
    "Content-Type": avatar.contentType,
    "Content-Length": avatar.buffer.length,
    "Cache-Control": "public, max-age=31536000, immutable",
    "ETag": etag,
    "X-Content-Type-Options": "nosniff"
  };
  if (req.headers["if-none-match"] === etag) {
    res.writeHead(304, headers);
    return res.end();
  }
  res.writeHead(200, headers);
  res.end(avatar.buffer);
}

function sendJson(res, statusOrData, maybeData) {
  const status = typeof statusOrData === "number" ? statusOrData : 200;
  const data = typeof statusOrData === "number" ? maybeData : statusOrData;
  sendJsonText(res, status, JSON.stringify(data));
}

function sendJsonText(res, status, text, req = null, extraHeaders = {}) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
    "Pragma": "no-cache",
    "Expires": "0",
    ...extraHeaders
  };
  const acceptsGzip = req?.headers?.["accept-encoding"]?.includes("gzip");
  if (acceptsGzip && Buffer.byteLength(text) > 1024) {
    const compressed = zlib.gzipSync(text);
    res.writeHead(status, {
      ...headers,
      "Content-Encoding": "gzip",
      "Content-Length": compressed.length,
      "Vary": "Accept-Encoding"
    });
    return res.end(compressed);
  }
  res.writeHead(status, headers);
  res.end(text);
}

function sendText(res, status, text, extraHeaders = {}) {
  res.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    ...extraHeaders
  });
  res.end(text);
}

function nextDate(dayOffset, hour, minute) {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

function todayAt(hour, minute) {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}


