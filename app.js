const STORAGE_KEY = "wechat-activity-manager-v3";
const LEGACY_KEYS = ["wechat-activity-manager-v2", "wechat-activity-manager-v1"];
const PAGE_PATH = window.location.pathname.replace(/\/+$/, "") || "/";
const IS_WT_PAGE = PAGE_PATH === "/wt";
const FOOD_CATEGORIES = [
  { value: "breakfast", label: "早餐" },
  { value: "meal", label: "正餐" },
  { value: "tea", label: "下午茶" },
  { value: "midnight", label: "夜宵" }
];
let CLOUD_CONFIG = {};
let CLOUD_ENABLED = false;
let API_ENABLED = false;
let persistQueue = Promise.resolve();
let apiStateVersion = "";
let activeView = IS_WT_PAGE ? "brainTeaser" : "dashboard";
let lastApiRefreshAt = 0;
let refreshInFlight = null;
let avatarPrefetchRunning = false;
let avatarPrefetchScheduled = false;
const prefetchedAvatarVersions = new Set();
const GUARDIAN_ASSET_VERSION = "20260707-shared-115";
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
const SCORE_INITIAL_POINTS = 3000;
const SCORE_MIN_PLAYERS = 1;
const SCORE_MAX_PLAYERS = 16;
const DEFAULT_RANKING_VISIBILITY = {
  ownerRanking: true,
  attendanceRanking: true,
  pigeonRanking: true,
  mbtiRanking: true,
  zodiacRanking: true,
  attendedMembers: true,
  mysticRanking: true
};
const FEATURED_GUARDIAN_META = {
  pikachu: { name: "皮卡丘", asset: "assets/fortune/guardian-25.webp", personality: "明亮、机敏又很讲义气。它会提醒你大胆表达开心，也别忘了把温暖分给身边的人。" },
  eevee: { name: "伊布", asset: "assets/fortune/guardian-133.webp", personality: "柔软却充满可能性。它不急着定义未来，相信你能在变化里长成最适合自己的样子。" },
  bulbasaur: { name: "妙蛙种子", asset: "assets/fortune/guardian-1.webp", personality: "稳重、耐心，擅长积蓄力量。它守护那些慢慢生长的愿望，让努力在合适的时候开花。" },
  charmander: { name: "小火龙", asset: "assets/fortune/guardian-4.webp", personality: "热情、勇敢，心里一直亮着一团小火。它会在你犹豫时给出迈出第一步的勇气。" },
  squirtle: { name: "杰尼龟", asset: "assets/fortune/guardian-7.webp", personality: "看似顽皮，遇事却格外可靠。它教你用轻松的姿态面对压力，也懂得在关键时刻保护自己。" },
  jigglypuff: { name: "胖丁", asset: "assets/fortune/guardian-39.webp", personality: "浪漫、细腻，拥有让气氛变柔软的能力。它希望你认真听见自己的情绪，也温柔地说出需要。" },
  psyduck: { name: "可达鸭", asset: "assets/fortune/guardian-54.webp", personality: "天然、迟钝却常有意外灵感。它提醒你别把所有问题都想得太复杂，答案有时就在发呆之后。" },
  snorlax: { name: "卡比兽", asset: "assets/fortune/guardian-143.webp", personality: "松弛、包容，拥有稳定周围人的力量。它允许你休息、吃饱，再用舒服的节奏继续前进。" },
  togepi: { name: "波克比", asset: "assets/fortune/guardian-175.webp", personality: "纯真、幸运，擅长发现细小的善意。它会把普通日子里的惊喜轻轻推到你面前。" },
  piplup: { name: "波加曼", asset: "assets/fortune/guardian-393.webp", personality: "骄傲、可爱，内心比外表更努力。它守护你的自尊，也提醒你偶尔接受帮助并不可耻。" },
  rowlet: { name: "木木枭", asset: "assets/fortune/guardian-722.webp", personality: "安静、敏锐，喜欢先观察再行动。它会帮你看清细节，并在最合适的时机轻巧出手。" },
  sprigatito: { name: "新叶喵", asset: "assets/fortune/guardian-906.webp", personality: "好奇、灵动，对喜欢的事格外专注。它鼓励你跟随兴趣，让今天多一点新鲜气息。" },
  vulpix: { name: "六尾", asset: "assets/fortune/guardian-37.webp", personality: "优雅、聪慧，有着温暖又克制的魅力。它守护你的分寸感，也让真心被恰当地看见。" },
  mew: { name: "梦幻", asset: "assets/fortune/guardian-151.webp", personality: "自由、神秘，保留着无限想象。它提醒你不要太早否定不可能，奇迹常从玩心开始。" },
  dragonite: { name: "快龙", asset: "assets/fortune/guardian-149.webp", personality: "强大、温厚，愿意为重要的人跨越风浪。它让力量与善良同时存在，守护你坚定前行。" },
  gengar: { name: "耿鬼", asset: "assets/fortune/guardian-94.webp", personality: "调皮、聪明，擅长把沉闷变成玩笑。它会替你吓走多余的焦虑，留下机灵和好心情。" },
  lucario: { name: "路卡利欧", asset: "assets/fortune/guardian-448.webp", personality: "冷静、忠诚，对真实的情绪十分敏锐。它帮助你守住原则，也看见言语背后的真心。" },
  ditto: { name: "百变怪", asset: "assets/fortune/guardian-132.webp", personality: "随和、适应力强，不害怕改变模样。它告诉你灵活不是失去自我，而是拥有更多解法。" }
};
const GUARDIAN_META = {
  ...(window.GUARDIAN_META_DATA || {}),
  ...FEATURED_GUARDIAN_META
};

function guardianAssetSrc(guardian) {
  const asset = String(guardian?.asset || GUARDIAN_META.pikachu.asset || "");
  if (!asset || asset.startsWith("data:") || asset.includes("?")) return asset;
  return `${asset}?v=${encodeURIComponent(GUARDIAN_ASSET_VERSION)}`;
}

function createId(prefix = "id") {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const seedMembers = [
  { id: createId("member"), name: "阿宁", tags: ["运动", "组织者"], mbti: "ENTJ", zodiac: "白羊座", note: "常负责场地预订" },
  { id: createId("member"), name: "小满", tags: ["亲子", "周末"], mbti: "ISFJ", zodiac: "巨蟹座", note: "偏好上午活动" },
  { id: createId("member"), name: "林夕", tags: ["读书", "咖啡"], mbti: "INFP", zodiac: "双鱼座", note: "可协助文案" },
  { id: createId("member"), name: "老周", tags: ["户外", "自驾"], mbti: "ISTP", zodiac: "摩羯座", note: "有露营装备清单" },
  { id: createId("member"), name: "可可", tags: ["摄影"], mbti: "ENFP", zodiac: "射手座", note: "愿意拍活动合照" }
];

const seedData = {
  members: seedMembers,
  activities: [
    {
      id: createId("activity"),
      title: "周六羽毛球双打",
      date: nextDate(1, 15, 0),
      location: "星河体育中心 3 号馆",
      ownerId: seedMembers[0].id,
      capacity: 24,
      participantIds: [seedMembers[0].id, seedMembers[2].id, seedMembers[4].id],
      absentIds: [seedMembers[4].id],
      qrImage: "",
      status: "open",
      description: "AA 制，提前 10 分钟到场热身。"
    },
    {
      id: createId("activity"),
      title: "亲子自然观察",
      date: todayAt(9, 30),
      location: "城市绿道东入口",
      ownerId: seedMembers[1].id,
      capacity: 16,
      participantIds: [seedMembers[1].id, seedMembers[4].id],
      absentIds: [],
      qrImage: "",
      status: "open",
      description: "适合 5-10 岁孩子，建议带水杯和防晒。"
    },
    {
      id: createId("activity"),
      title: "咖啡馆读书会",
      date: nextDate(5, 19, 30),
      location: "拾光咖啡二楼",
      ownerId: seedMembers[2].id,
      capacity: 12,
      participantIds: [seedMembers[2].id, seedMembers[3].id],
      absentIds: [],
      qrImage: "",
      status: "open",
      description: "本期主题：城市生活与自我管理。"
    }
  ]
  ,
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

let state = normalizeState(seedData);
let activityFilter = "open";
let searchTerm = "";
let quickSelectedMemberIds = new Set();
let editParticipantIds = new Set();
let editPigeonIds = new Set();
let editManualParticipantIds = new Set();
let autoOwnerParticipantIds = new Set();
let memberFormInitialData = null;
let activityFormInitialData = null;
let isAdmin = false;
let adminToken = localStorage.getItem("wechat-admin-token") || "";
let fortuneCurrentEntry = null;
let fortuneDrawing = false;
let fortunePraying = false;
let lotterySelectedIds = new Set();
let lotteryRolling = false;
let lotterySpinTimer = null;
let activeScoreGameId = "";
let foodWheelSpinning = false;
let foodWheelRotation = 0;
let foodWheelCategory = "meal";
let brainTeaserAnswers = {};
let busyCount = 0;
const WECHAT_PROFILE = getWechatProfileFromUrl();


if (IS_WT_PAGE) {
  document.body.classList.add("wt-standalone");
  document.title = "脑筋急转弯";
  document.querySelector("#brainTeaserView")?.classList.add("active");
}

const BRAIN_TEASERS = [
  { question: "一个人从十楼跳下来，为什么一点事都没有？", answer: "他是从十楼往室内跳，跳到了十楼的地板上。", explanation: "题目没有说他跳出窗外，只说从十楼跳下来，关键在于“往哪里跳”。" },
  { question: "小王明明只睡了 1 分钟，醒来却说自己睡了 1 年，为什么？", answer: "他睡在“年”这个字上。", explanation: "这里的“睡了 1 年”不是时间长度，而是睡在写着“年”的东西上。" },
  { question: "什么东西越有钱越没人要？", answer: "存钱罐。", explanation: "存钱罐越有钱，越舍不得砸开；真要用钱时，反而希望它别太满。" },
  { question: "有一间屋子没有门也没有窗，怎么进去？", answer: "这是蘑菇。", explanation: "“屋子”不是房屋，而是蘑菇伞盖下面像小屋，脑筋急转弯在偷换对象。" },
  { question: "什么东西你给别人之后，自己反而还会保留一份？", answer: "承诺。", explanation: "你把承诺给了别人，但责任仍留在自己身上。" },
  { question: "什么路越走越短，却永远走不到尽头？", answer: "倒计时的路。", explanation: "倒计时数字越来越小，看似路变短，但时间本身不会有一个能走到的实体尽头。" },
  { question: "桌上有 3 根蜡烛，吹灭 1 根，最后还剩几根？", answer: "1 根。", explanation: "没吹灭的 2 根会继续烧完，只有被吹灭的那根最后还剩下。" },
  { question: "什么东西越看越看不见？", answer: "太阳。", explanation: "直视太阳会被强光刺得睁不开眼，所以越硬看越看不清。" },
  { question: "什么人每天都在别人前面，却永远不是第一名？", answer: "排队时站在别人前面的人。", explanation: "他可以在某个人前面，但队伍最前面还有别人，所以不一定是第一名。" },
  { question: "什么东西明明没有生命，却最怕别人说它破？", answer: "镜子。", explanation: "镜子本身没有生命，但“破镜”意味着碎裂，也常带有不好的寓意。" }
];

const MBTI_META = {
  INTJ: ["👩‍💻", "部署人"],
  INTP: ["🤖", "温柔机器人"],
  ENTJ: ["😈", "小暴君"],
  ENTP: ["📣", "叭叭人"],
  INFJ: ["🪄", "棒棒人"],
  INFP: ["🦋", "恁蝶"],
  ENFJ: ["🗡️", "大宝剑"],
  ENFP: ["🐶", "快乐修勾"],
  ISTJ: ["🎮", "人机"],
  ISFJ: ["👩‍⚕️", "小护士"],
  ESTJ: ["📏", "尺子姐"],
  ESFJ: ["🍼", "男麻麻"],
  ISTP: ["🧰", "工具人"],
  ISFP: ["🎨", "颜料人"],
  ESTP: ["🕶️", "盲人"],
  ESFP: ["🔨", "锤人"]
};

const ZODIAC_META = {
  白羊座: "🐏",
  金牛座: "🐂",
  双子座: "👯",
  巨蟹座: "🦀",
  狮子座: "🦁",
  处女座: "🌾",
  天秤座: "⚖️",
  天蝎座: "🦂",
  射手座: "🏹",
  摩羯座: "🐐",
  水瓶座: "🏺",
  双鱼座: "🐟"
};

const ZODIAC_ELEMENT_META = {
  白羊座: ["火象", "🔥"],
  狮子座: ["火象", "🔥"],
  射手座: ["火象", "🔥"],
  金牛座: ["土象", "⛰️"],
  处女座: ["土象", "⛰️"],
  摩羯座: ["土象", "⛰️"],
  双子座: ["风象", "🌬️"],
  天秤座: ["风象", "🌬️"],
  水瓶座: ["风象", "🌬️"],
  巨蟹座: ["水象", "💧"],
  天蝎座: ["水象", "💧"],
  双鱼座: ["水象", "💧"]
};

const MBTI_GROUPS = {
  green: ["ENFJ", "ENFP", "INFP", "INFJ"],
  purple: ["ENTP", "ENTJ", "INTP", "INTJ"],
  yellow: ["ESTP", "ESFP", "ISTP", "ISFP"],
  blue: ["ESTJ", "ESFJ", "ISFJ", "ISTJ"]
};

window.addEventListener("error", (event) => {
  showFatalError(event.message || "页面脚本发生错误");
});

window.addEventListener("unhandledrejection", (event) => {
  showFatalError(event.reason?.message || "页面请求发生错误");
});

const els = {
  weatherIcon: document.querySelector("#weatherIcon"),
  weatherText: document.querySelector("#weatherText"),
  dateTimeText: document.querySelector("#dateTimeText"),
  pageTitle: document.querySelector("#pageTitle"),
  activityTopActions: document.querySelector("#activityTopActions"),
  todayFocus: document.querySelector("#todayFocus"),
  fortuneMemberSelect: document.querySelector("#fortuneMemberSelect"),
  fortuneGachaStage: document.querySelector("#fortuneGachaStage"),
  fortuneCapsule: document.querySelector("#fortuneCapsule"),
  fortuneDrawBtn: document.querySelector("#fortuneDrawBtn"),
  fortuneAwaiting: document.querySelector("#fortuneAwaiting"),
  guardianReveal: document.querySelector("#guardianReveal"),
  fortuneGuardianImage: document.querySelector("#fortuneGuardianImage"),
  fortuneGuardianName: document.querySelector("#fortuneGuardianName"),
  fortuneGuardianPersonality: document.querySelector("#fortuneGuardianPersonality"),
  fortunePrayBtn: document.querySelector("#fortunePrayBtn"),
  fortuneTicketWrap: document.querySelector("#fortuneTicketWrap"),
  fortuneLuckyZh: document.querySelector("#fortuneLuckyZh"),
  fortuneLuckyEn: document.querySelector("#fortuneLuckyEn"),
  ownerRanking: document.querySelector("#ownerRanking"),
  mbtiStats: document.querySelector("#mbtiStats"),
  zodiacStats: document.querySelector("#zodiacStats"),
  attendedMemberCount: document.querySelector("#attendedMemberCount"),
  attendedMembers: document.querySelector("#attendedMembers"),
  attendanceRanking: document.querySelector("#attendanceRanking"),
  pigeonRanking: document.querySelector("#pigeonRanking"),
  mysticRanking: document.querySelector("#mysticRanking"),
  activityBoard: document.querySelector("#activityBoard"),
  memberRows: document.querySelector("#memberRows"),
  memberCount: document.querySelector("#memberCount"),
  templateActivity: document.querySelector("#templateActivity"),
  templateText: document.querySelector("#templateText"),
  includeMembers: document.querySelector("#includeMembers"),
  includeContact: document.querySelector("#includeContact"),
  searchInput: document.querySelector("#searchInput"),
  toast: document.querySelector("#toast"),
  loadingOverlay: document.querySelector("#loadingOverlay"),
  activityDialog: document.querySelector("#activityDialog"),
  participantDialog: document.querySelector("#participantDialog"),
  memberDetailDialog: document.querySelector("#memberDetailDialog"),
  memberDialog: document.querySelector("#memberDialog"),
  qrLightboxDialog: document.querySelector("#qrLightboxDialog"),
  activityForm: document.querySelector("#activityForm"),
  fixedActivityInput: document.querySelector("#fixedActivityInput"),
  activityDateField: document.querySelector("#activityDateField"),
  editParticipantField: document.querySelector("#editParticipantField"),
  editPigeonField: document.querySelector("#editPigeonField"),
  participantForm: document.querySelector("#participantForm"),
  memberForm: document.querySelector("#memberForm"),
  activityDialogTitle: document.querySelector("#activityDialogTitle"),
  participantDialogTitle: document.querySelector("#participantDialogTitle"),
  memberDialogTitle: document.querySelector("#memberDialogTitle"),
  memberDetailContent: document.querySelector("#memberDetailContent"),
  qrLightboxTitle: document.querySelector("#qrLightboxTitle"),
  qrLightboxImage: document.querySelector("#qrLightboxImage"),
  ownerSelect: document.querySelector("#ownerSelect"),
  ownerPicker: document.querySelector("#ownerPicker"),
  ownerSearch: document.querySelector("#ownerSearch"),
  editParticipantSearch: document.querySelector("#editParticipantSearch"),
  quickParticipantSearch: document.querySelector("#quickParticipantSearch"),
  editParticipantList: document.querySelector("#editParticipantList"),
  editPigeonList: document.querySelector("#editPigeonList"),
  quickParticipantList: document.querySelector("#quickParticipantList"),
  qrFileInput: document.querySelector("#qrFileInput"),
  qrPreview: document.querySelector("#qrPreview"),
  clearQrBtn: document.querySelector("#clearQrBtn"),
  avatarFileInput: document.querySelector("#avatarFileInput"),
  avatarPreview: document.querySelector("#avatarPreview"),
  clearAvatarBtn: document.querySelector("#clearAvatarBtn"),
  adminPassword: document.querySelector("#adminPassword"),
  adminLoginBtn: document.querySelector("#adminLoginBtn"),
  adminLogoutBtn: document.querySelector("#adminLogoutBtn"),
  adminLoggedOut: document.querySelector("#adminLoggedOut"),
  adminLoggedIn: document.querySelector("#adminLoggedIn"),
  zongVoterSelect: document.querySelector("#zongVoterSelect"),
  zongMessageMember: document.querySelector("#zongMessageMember"),
  zongMessageInput: document.querySelector("#zongMessageInput"),
  zongMessageBtn: document.querySelector("#zongMessageBtn"),
  zongTotalVotes: document.querySelector("#zongTotalVotes"),
  sweetPercent: document.querySelector("#sweetPercent"),
  saltyPercent: document.querySelector("#saltyPercent"),
  zongMeterFill: document.querySelector("#zongMeterFill"),
  sweetVoters: document.querySelector("#sweetVoters"),
  saltyVoters: document.querySelector("#saltyVoters"),
  zongBarrage: document.querySelector("#zongBarrage"),
  lotteryHint: document.querySelector("#lotteryHint"),
  lotteryDisplay: document.querySelector("#lotteryDisplay"),
  lotteryAvatar: document.querySelector("#lotteryAvatar"),
  lotteryName: document.querySelector("#lotteryName"),
  lotteryTags: document.querySelector("#lotteryTags"),
  lotteryReel: document.querySelector("#lotteryReel"),
  lotteryCount: document.querySelector("#lotteryCount"),
  lotterySelectAllBtn: document.querySelector("#lotterySelectAllBtn"),
  lotteryClearBtn: document.querySelector("#lotteryClearBtn"),
  lotteryStartBtn: document.querySelector("#lotteryStartBtn"),
  lotteryMemberList: document.querySelector("#lotteryMemberList"),
  scoreGameTitle: document.querySelector("#scoreGameTitle"),
  scoreGameMeta: document.querySelector("#scoreGameMeta"),
  scoreSeatRing: document.querySelector("#scoreSeatRing"),
  scoreSelectedCount: document.querySelector("#scoreSelectedCount"),
  scoreGameName: document.querySelector("#scoreGameName"),
  scorePlayerCount: document.querySelector("#scorePlayerCount"),
  scoreSelectAllBtn: document.querySelector("#scoreSelectAllBtn"),
  scoreClearBtn: document.querySelector("#scoreClearBtn"),
  scoreNextBlindBtn: document.querySelector("#scoreNextBlindBtn"),
  scoreCreateBtn: document.querySelector("#scoreCreateBtn"),
  scoreResetBtn: document.querySelector("#scoreResetBtn"),
  scoreMemberList: document.querySelector("#scoreMemberList"),
  scoreBlindMeta: document.querySelector("#scoreBlindMeta"),
  scorePlayerGrid: document.querySelector("#scorePlayerGrid"),
  scoreLogCount: document.querySelector("#scoreLogCount"),
  scoreLogList: document.querySelector("#scoreLogList"),
  foodWheelHint: document.querySelector("#foodWheelHint"),
  foodWheelDisc: document.querySelector("#foodWheelDisc"),
  foodWheelResult: document.querySelector("#foodWheelResult"),
  foodWheelResultNote: document.querySelector("#foodWheelResultNote"),
  foodWheelCount: document.querySelector("#foodWheelCount"),
  foodCategorySelect: document.querySelector("#foodCategorySelect"),
  foodNameInput: document.querySelector("#foodNameInput"),
  foodNoteInput: document.querySelector("#foodNoteInput"),
  addFoodBtn: document.querySelector("#addFoodBtn"),
  spinFoodBtn: document.querySelector("#spinFoodBtn"),
  foodChipList: document.querySelector("#foodChipList"),
  brainTeaserList: document.querySelector("#brainTeaserList"),
  cpForm: document.querySelector("#cpForm"),
  cpStarfield: document.querySelector("#cpStarfield"),
  cpCount: document.querySelector("#cpCount"),
  cpCardList: document.querySelector("#cpCardList"),
  cpVoterSelect: document.querySelector("#cpVoterSelect"),
  cpVoteHint: document.querySelector("#cpVoteHint"),
  cpRankingCount: document.querySelector("#cpRankingCount"),
  cpRankingList: document.querySelector("#cpRankingList"),
  menuVisibilityGrid: document.querySelector("#menuVisibilityGrid"),
  saveMenuVisibilityBtn: document.querySelector("#saveMenuVisibilityBtn"),
  rankingVisibilityGrid: document.querySelector("#rankingVisibilityGrid"),
  saveRankingVisibilityBtn: document.querySelector("#saveRankingVisibilityBtn"),
  fortuneAssignmentDate: document.querySelector("#fortuneAssignmentDate"),
  fortuneAssignmentMember: document.querySelector("#fortuneAssignmentMember"),
  fortuneAssignmentGuardian: document.querySelector("#fortuneAssignmentGuardian"),
  saveFortuneAssignmentBtn: document.querySelector("#saveFortuneAssignmentBtn"),
  fortuneAssignmentList: document.querySelector("#fortuneAssignmentList")
};

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => switchView(button.dataset.view));
});

document.querySelectorAll("[data-jump]").forEach((button) => {
  button.addEventListener("click", () => switchView(button.dataset.jump));
});

document.querySelectorAll(".segment").forEach((button) => {
  button.addEventListener("click", () => {
    activityFilter = button.dataset.filter;
    document.querySelectorAll(".segment").forEach((item) => item.classList.toggle("active", item === button));
    renderActivities();
  });
});

document.querySelector("#newActivityBtn").addEventListener("click", () => openActivityDialog());
document.querySelector("#addMemberBtn").addEventListener("click", () => openMemberDialog());

document.querySelectorAll("[data-close-dialog]").forEach((button) => {
  button.addEventListener("click", () => button.closest("dialog").close());
});

els.qrLightboxDialog.addEventListener("close", () => {
  els.qrLightboxImage.removeAttribute("src");
});

els.searchInput.addEventListener("input", (event) => {
  searchTerm = event.target.value.trim().toLowerCase();
  renderDashboard();
  renderActivities();
});

els.fortuneDrawBtn.addEventListener("click", drawDailyGuardian);
els.fortunePrayBtn.addEventListener("click", prayForLuckyWord);
els.fortuneMemberSelect.addEventListener("change", () => {
  fortuneCurrentEntry = null;
  renderFortuneResult();
});

document.addEventListener("error", (event) => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement) || image.dataset.guardianImage !== "true") return;
  if (image.dataset.guardianRetried === "true") return;
  image.dataset.guardianRetried = "true";
  const separator = image.src.includes("?") ? "&" : "?";
  image.src = `${image.src}${separator}retry=${Date.now()}`;
}, true);

document.querySelectorAll("[data-zong-choice]").forEach((button) => {
  button.addEventListener("click", () => voteZong(button.dataset.zongChoice));
});

els.zongMessageBtn.addEventListener("click", sendZongMessage);
els.zongMessageInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    sendZongMessage();
  }
});

els.lotteryMemberList.addEventListener("click", (event) => {
  if (lotteryRolling) return;
  const button = event.target.closest("[data-lottery-member]");
  if (!button) return;
  const memberId = button.dataset.lotteryMember;
  if (lotterySelectedIds.has(memberId)) {
    lotterySelectedIds.delete(memberId);
  } else {
    lotterySelectedIds.add(memberId);
  }
  renderLottery();
});

els.lotterySelectAllBtn.addEventListener("click", () => {
  if (lotteryRolling) return;
  lotterySelectedIds = new Set(state.members.map((member) => member.id));
  renderLottery();
});

els.lotteryClearBtn.addEventListener("click", () => {
  if (lotteryRolling) return;
  lotterySelectedIds.clear();
  clearLotteryWinner();
  renderLottery();
});

els.lotteryStartBtn.addEventListener("click", startLottery);

els.scoreCreateBtn.addEventListener("click", createScoreGame);
els.scoreNextBlindBtn.addEventListener("click", nextActiveScoreBlind);
els.scoreResetBtn.addEventListener("click", resetActiveScoreGame);
els.addFoodBtn.addEventListener("click", addFoodToWheel);
els.spinFoodBtn.addEventListener("click", spinFoodWheel);
els.foodCategorySelect.addEventListener("change", () => {
  foodWheelCategory = normalizeFoodCategory(els.foodCategorySelect.value);
  renderFoodWheel();
});
els.foodNameInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    addFoodToWheel();
  }
});
els.foodNoteInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    addFoodToWheel();
  }
});

els.cpForm.addEventListener("submit", createGroupCp);
els.cpVoterSelect.addEventListener("change", renderGroupCp);

els.fixedActivityInput.addEventListener("change", syncFixedActivityForm);
for (const [input, renderPicker] of [
  [els.ownerSearch, renderOwnerPicker],
  [els.editParticipantSearch, renderEditMemberPickers],
  [els.quickParticipantSearch, renderQuickParticipantList]
]) {
  input.addEventListener("input", renderPicker);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") event.preventDefault();
  });
}
els.activityForm.elements.status.addEventListener("change", syncFixedActivityForm);
els.activityForm.elements.capacity.addEventListener("input", () => {
  renderEditMemberPickers();
});

els.quickParticipantList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-quick-member-id]");
  if (!button) return;
  const memberId = button.dataset.quickMemberId;
  if (quickSelectedMemberIds.has(memberId)) {
    quickSelectedMemberIds.delete(memberId);
  } else {
    const activity = state.activities.find((item) => item.id === els.participantForm.elements.activityId.value);
    const capacity = Number(activity?.capacity || 0);
    if (capacity > 0 && quickSelectedMemberIds.size >= capacity) {
      showToast("活动已满员，只能减少群友");
      return;
    }
    quickSelectedMemberIds.add(memberId);
  }
  renderQuickParticipantList();
});

els.editParticipantList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-edit-participant-id]");
  if (!button) return;
  const memberId = button.dataset.editParticipantId;
  if (editParticipantIds.has(memberId)) {
    editParticipantIds.delete(memberId);
    editPigeonIds.delete(memberId);
    editManualParticipantIds.delete(memberId);
  } else {
    const capacity = getActivityFormCapacity();
    if (editParticipantIds.size >= capacity) {
      showToast("活动已满员，请先减少群友或扩大名额");
      return;
    }
    editParticipantIds.add(memberId);
    editManualParticipantIds.add(memberId);
  }
  renderEditMemberPickers();
});

els.editPigeonList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-edit-pigeon-id]");
  if (!button || button.disabled) return;
  const memberId = button.dataset.editPigeonId;
  if (editPigeonIds.has(memberId)) {
    editPigeonIds.delete(memberId);
  } else {
    editPigeonIds.add(memberId);
  }
  renderEditMemberPickers();
});

els.ownerPicker.addEventListener("click", (event) => {
  const button = event.target.closest("[data-owner-id]");
  if (!button) return;
  selectActivityOwner(button.dataset.ownerId);
});

els.qrFileInput.addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    showToast("请选择图片文件");
    return;
  }
  const dataUrl = await imageFileToDataUrl(file, { maxSize: 900, quality: 0.82 });
  els.activityForm.elements.qrImage.value = dataUrl;
  renderQrPreview(dataUrl);
});

els.clearQrBtn.addEventListener("click", () => {
  els.activityForm.elements.qrImage.value = "";
  els.qrFileInput.value = "";
  renderQrPreview("");
});

els.avatarFileInput.addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    showToast("请选择图片文件");
    return;
  }
  const dataUrl = await imageFileToDataUrl(file, { maxSize: 180, quality: 0.78 });
  els.memberForm.elements.avatar.value = dataUrl;
  els.memberForm.dataset.avatarCleared = "false";
  renderAvatarPreview(dataUrl);
});

els.clearAvatarBtn.addEventListener("click", () => {
  els.memberForm.elements.avatar.value = "";
  els.avatarFileInput.value = "";
  els.memberForm.dataset.avatarCleared = "true";
  renderAvatarPreview("");
});

els.adminLoginBtn.addEventListener("click", async () => {
  if (isBusy()) return;
  try {
    await withBusy(async () => {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: els.adminPassword.value })
      });
      if (!response.ok) throw new Error("管理员密码错误");
      const data = await response.json();
      adminToken = data.token;
      isAdmin = true;
      localStorage.setItem("wechat-admin-token", adminToken);
      els.adminPassword.value = "";
      render();
      showToast("已进入后台管理");
    }, "登录失败");
  } catch {
    // Toast is handled by withBusy.
  }
});

els.adminLogoutBtn.addEventListener("click", () => {
  adminToken = "";
  isAdmin = false;
  localStorage.removeItem("wechat-admin-token");
  render();
  showToast("已退出管理员");
});

els.saveMenuVisibilityBtn.addEventListener("click", saveMenuVisibility);
els.saveRankingVisibilityBtn.addEventListener("click", saveRankingVisibility);
els.saveFortuneAssignmentBtn.addEventListener("click", saveFortuneAssignment);

els.activityForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isBusy()) return;
  const previousState = JSON.stringify(state);
  const form = new FormData(els.activityForm);
  const isFixed = form.get("isFixed") === "on";
  const id = form.get("id");
  const isCreateMode = !id;
  const capacity = Number(form.get("capacity"));
  const dateValue = isFixed ? "" : new Date(form.get("date")).toISOString();
  const ownerId = form.get("ownerId");
  if (!ownerId) {
    els.ownerPicker.classList.add("invalid");
    showToast("请先选择发起人");
    return;
  }
  els.ownerPicker.classList.remove("invalid");
  syncOwnerParticipant();
  const participantIds = [...editParticipantIds];
  const nextStatus = normalizeStatus(form.get("status"), participantIds.length, capacity, dateValue, isFixed);
  const canEditPigeons = !isFixed && !isCreateMode && (isAdmin || nextStatus === "expired");
  const absentIds = canEditPigeons ? [...editPigeonIds].filter((id) => editParticipantIds.has(id)) : [];
  const baseActivity = {
    title: form.get("title").trim(),
    type: form.get("type") || "",
    isFixed,
    date: dateValue,
    location: form.get("location").trim(),
    ownerId,
    capacity,
    participantIds,
    absentIds,
    qrImage: form.get("qrImage") || "",
    status: nextStatus,
    description: form.get("description").trim()
  };
  const changedFields = id ? getChangedActivityFields(activityFormInitialData, { id, ...baseActivity }) : null;
  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        const savedActivity = await saveApiActivity(
          id ? { id, ...baseActivity } : baseActivity,
          changedFields
        );
        upsertLocalActivity(savedActivity);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
        queueBackgroundRefresh("save");
      } else {
        if (id) {
          const index = state.activities.findIndex((activity) => activity.id === id);
          if (index < 0) return;
          state.activities[index] = { ...state.activities[index], ...baseActivity };
        } else {
          state.activities.push({ id: createId("activity"), ...baseActivity });
        }
        await persist({ throwOnError: true });
      }
      els.activityDialog.close();
      switchView("activities");
      render();
      showToast(id ? "活动已更新" : "活动已创建");
    });
  } catch {
    state = normalizeState(JSON.parse(previousState));
    render();
    showToast("服务器保存失败，活动未更新成功");
  }
});

els.participantForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isBusy()) return;
  const activity = state.activities.find((item) => item.id === els.participantForm.elements.activityId.value);
  if (!activity) return;
  const previousState = JSON.stringify(state);

  const participantIds = [...quickSelectedMemberIds];
  activity.participantIds = participantIds;
  activity.absentIds = activity.isFixed ? [] : activity.absentIds.filter((id) => participantIds.includes(id));
  activity.status = normalizeStatus(activity.status, participantIds.length, activity.capacity, activity.date, activity.isFixed);

  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        const savedActivity = await saveApiActivity(activity, ["participantIds", "absentIds", "status"]);
        upsertLocalActivity(savedActivity);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
        queueBackgroundRefresh("save");
      } else {
        await persist({ throwOnError: true });
      }
      els.participantDialog.close();
      render();
      showToast("报名群友已更新");
    });
  } catch {
    state = normalizeState(JSON.parse(previousState));
    render();
    showToast("服务器保存失败，报名群友未更新成功");
  }
});

els.memberForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isBusy()) return;
  const previousState = JSON.stringify(state);
  const form = new FormData(els.memberForm);
  const id = form.get("id");
  const name = form.get("name").trim();
  const zodiac = form.get("zodiac") || "";
  const avatar = form.get("avatar") || "";
  const existingMember = id ? state.members.find((member) => member.id === id) : null;
  const keepsExistingAvatar = Boolean(existingMember?.hasAvatar && els.memberForm.dataset.avatarCleared !== "true");
  if (!avatar && !keepsExistingAvatar) {
    els.avatarFileInput.focus();
    showToast("请上传群友头像");
    return;
  }
  if (state.members.some((member) => member.name === name && member.id !== id)) {
    showToast("群友已存在，本次没有重复添加");
    return;
  }
  const memberData = {
    name,
    tags: form.get("tags").split(",").map((tag) => tag.trim()).filter(Boolean),
    mbti: form.get("mbti") || "",
    zodiac,
    avatar,
    note: form.get("note").trim()
  };

  let nextMember;
  let changedFields = null;
  if (id) {
    const index = state.members.findIndex((member) => member.id === id);
    if (index < 0) return;
    memberData.hasParticipated = isAdmin ? form.get("hasParticipated") === "true" : state.members[index].hasParticipated;
    nextMember = { ...state.members[index], ...memberData };
    changedFields = getChangedMemberFields(memberFormInitialData || state.members[index], nextMember);
    state.members[index] = nextMember;
  } else {
    memberData.hasParticipated = isAdmin ? form.get("hasParticipated") === "true" : false;
    nextMember = { id: createId("member"), createdAt: new Date().toISOString(), ...memberData };
    state.members.push(nextMember);
  }
  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        const savedMember = await saveApiMember(nextMember, changedFields);
        upsertLocalMember(savedMember);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
        queueBackgroundRefresh("save");
      } else {
        await persist({ throwOnError: true });
      }
      els.memberDialog.close();
      switchView("members");
      render();
      showToast(id ? "群友已更新" : "群友已增量添加");
    });
  } catch {
    state = normalizeState(JSON.parse(previousState));
    render();
    showToast("服务器保存失败，群友信息未更新成功");
  }
});

els.templateActivity.addEventListener("change", renderTemplate);
els.includeMembers.addEventListener("change", renderTemplate);
els.includeContact.addEventListener("change", renderTemplate);

document.querySelector("#copyTemplateBtn").addEventListener("click", async () => {
  if (isBusy()) return;
  try {
    await withBusy(async () => {
      const copied = await copyText(els.templateText.value, els.templateText);
      showToast(copied ? "群通知已复制" : "已选中文案，请长按复制");
    });
  } catch {
    showToast("复制失败，请长按文案复制");
  }
});

document.addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-edit]");
  const manageButton = event.target.closest("[data-manage-members]");
  const detailMemberButton = event.target.closest("[data-detail-member]");
  const editMemberButton = event.target.closest("[data-edit-member]");
  const deleteActivityButton = event.target.closest("[data-delete-activity]");
  const deleteMemberButton = event.target.closest("[data-delete-member]");
  const deleteCpButton = event.target.closest("[data-delete-cp]");
  const deleteFortuneButton = event.target.closest("[data-delete-fortune]");
  const deleteFortuneAssignmentButton = event.target.closest("[data-delete-fortune-assignment]");
  const voteCpButton = event.target.closest("[data-vote-cp]");
  const qrPreviewButton = event.target.closest("[data-qr-activity]");
  const scoreAdjustButton = event.target.closest("[data-score-adjust]");
  const editFoodButton = event.target.closest("[data-edit-food]");
  const deleteFoodButton = event.target.closest("[data-delete-food]");
  const brainOptionButton = event.target.closest("[data-brain-question]");
  const brainResetButton = event.target.closest("[data-brain-reset]");

  if (editButton) openActivityDialog(editButton.dataset.edit);
  if (manageButton) openParticipantDialog(manageButton.dataset.manageMembers);
  if (detailMemberButton) openMemberDetailDialog(detailMemberButton.dataset.detailMember);
  if (editMemberButton) openMemberDialog(editMemberButton.dataset.editMember);
  if (deleteActivityButton) deleteActivity(deleteActivityButton.dataset.deleteActivity);
  if (deleteMemberButton) deleteMember(deleteMemberButton.dataset.deleteMember);
  if (deleteCpButton) deleteGroupCp(deleteCpButton.dataset.deleteCp);
  if (deleteFortuneButton) deleteDailyFortune(deleteFortuneButton.dataset.deleteFortune);
  if (deleteFortuneAssignmentButton) deleteFortuneAssignment(deleteFortuneAssignmentButton.dataset.deleteFortuneAssignment);
  if (voteCpButton) voteGroupCp(voteCpButton.dataset.voteCp);
  if (qrPreviewButton) openQrLightbox(qrPreviewButton.dataset.qrActivity);
  if (scoreAdjustButton) adjustActiveScore(scoreAdjustButton.dataset.scoreAdjust, Number(scoreAdjustButton.dataset.delta || 0));
  if (editFoodButton) editFoodWheelFood(editFoodButton.dataset.editFood);
  if (deleteFoodButton) deleteFoodWheelFood(deleteFoodButton.dataset.deleteFood);
  if (brainOptionButton) answerBrainTeaser(Number(brainOptionButton.dataset.brainQuestion || 0));
  if (brainResetButton) resetBrainTeasers();
});

init();

async function switchView(view) {
  activeView = view;
  const titles = { dashboard: "统计", activities: "活动", members: "群友", lottery: "抽奖", scoring: "计分", foodWheel: "干饭大转盘", groupCp: "群CP", zongBattle: "端午大比拼", templates: "通知模板", fortune: "当日运势", admin: "后台管理" };
  els.pageTitle.textContent = titles[view];
  els.activityTopActions.classList.toggle("show", view === "activities");
  document.querySelectorAll(".nav-item").forEach((button) => {
    const active = button.dataset.view === view;
    button.classList.toggle("active", active);
    button.toggleAttribute("aria-current", active);
  });
  document.querySelectorAll(".view").forEach((section) => section.classList.toggle("active", section.id === `${view}View`));
  renderActiveView({ view });
  scheduleVisibleMediaHydration();
  await refreshApiState({ silent: true, reason: "switch", minInterval: 1200 });
}

async function init() {
  if (IS_WT_PAGE) {
    renderBrainTeasers();
    return;
  }
  CLOUD_CONFIG = await loadConfig();
  API_ENABLED = Boolean(CLOUD_CONFIG.apiBase);
  CLOUD_ENABLED = Boolean(CLOUD_CONFIG.supabaseUrl && CLOUD_CONFIG.supabaseAnonKey);
  isAdmin = await verifyAdminToken();
  startClock();
  loadShanghaiWeather();
  state = await loadState();
  render();
  if (API_ENABLED) {
    setInterval(() => refreshApiState({ silent: true }), 30000);
  }
  showToast(API_ENABLED || CLOUD_ENABLED ? "已连接共享数据" : "当前使用本地预览数据");
}

async function loadConfig() {
  try {
    const response = await fetch(`config.json?_=${Date.now()}`, {
      cache: "no-store",
      headers: { "Cache-Control": "no-cache" }
    });
    if (!response.ok) throw new Error("config.json not found");
    return await response.json();
  } catch (error) {
    console.warn("Config not found, using local mode.", error);
    return {};
  }
}

async function verifyAdminToken() {
  if (!adminToken || !API_ENABLED) return false;
  try {
    const response = await fetch(apiUrl("/admin/status"), {
      cache: "no-store",
      headers: { "X-Admin-Token": adminToken }
    });
    return response.ok;
  } catch {
    return false;
  }
}

window.addEventListener("focus", () => refreshApiState({ silent: true }));
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshApiState({ silent: true });
});

function apiUrl(path) {
  const base = CLOUD_CONFIG.apiBase.replace(/\/$/, "");
  const separator = path.includes("?") ? "&" : "?";
  return `${base}${path}${separator}_=${Date.now()}`;
}

function apiAssetUrl(path, version = "") {
  const base = CLOUD_CONFIG.apiBase.replace(/\/$/, "");
  return `${base}${path}${version ? `?v=${encodeURIComponent(version)}` : ""}`;
}

function foodWheelApiBase() {
  return "/food-wheel";
}

function render() {
  if (IS_WT_PAGE) {
    activeView = "brainTeaser";
    renderBrainTeasers();
    return;
  }
  refreshExpiredActivities();
  applyMenuVisibility();
  applyRankingVisibility();
  renderMemberSelects();
  renderActiveView();
  renderAdminState();
  scheduleVisibleMediaHydration();
}

function renderActiveView(options = {}) {
  if (IS_WT_PAGE) {
    renderBrainTeasers();
    return;
  }
  const view = options.view || activeView;
  if (view === "dashboard") {
    renderDashboard();
    return;
  }
  if (view === "activities") {
    renderActivities();
    return;
  }
  if (view === "members") {
    renderMembers();
    return;
  }
  if (view === "lottery") {
    renderLottery();
    return;
  }
  if (view === "scoring") {
    renderScoring();
    return;
  }
  if (view === "foodWheel") {
    renderFoodWheel();
    return;
  }
  if (view === "groupCp") {
    renderGroupCp();
    return;
  }
  if (view === "zongBattle") {
    renderZongBattle();
    return;
  }
  if (view === "templates") {
    renderTemplateOptions();
    renderTemplate();
    return;
  }
  if (view === "fortune") {
    renderFortune();
    return;
  }
  if (view === "admin") {
    renderAdminState();
  }
}

function renderDataDependents() {
  refreshExpiredActivities();
  applyMenuVisibility();
  applyRankingVisibility();
  renderMemberSelects();
  renderActiveView();
  renderTemplateOptions();
  renderTemplate();
  renderAdminState();
  scheduleVisibleMediaHydration();
}

function renderAllViews() {
  refreshExpiredActivities();
  applyMenuVisibility();
  applyRankingVisibility();
  renderMemberSelects();
  renderDashboard();
  renderActivities();
  renderMembers();
  renderLottery();
  renderScoring();
  renderFoodWheel();
  renderGroupCp();
  renderZongBattle();
  renderTemplateOptions();
  renderTemplate();
  renderAdminState();
  renderFortune();
  scheduleVisibleMediaHydration();
}

function renderDashboard() {
  const upcoming = getFilteredActivities()
    .filter((activity) => !activity.isFixed && new Date(activity.date) >= startOfToday())
    .sort((a, b) => getActivityTime(a) - getActivityTime(b));

  els.todayFocus.textContent = upcoming[0] ? `${upcoming[0].title}，${formatShortDate(upcoming[0].date)}` : "暂无近期活动";

  renderMemberStats();
  renderDemographicStats();
}

function renderActivities() {
  const activities = getFilteredActivities().filter((activity) => {
    if (activityFilter === "invalid") return isInvalidActivity(activity);
    if (isInvalidActivity(activity)) return false;
    if (activityFilter === "fixed") return activity.isFixed;
    if (activity.isFixed) return false;
    return activityFilter === "all" || activity.status === activityFilter;
  });
  els.activityBoard.classList.toggle("activity-board-single", activityFilter === "all");
  els.activityBoard.innerHTML = activities
    .sort((a, b) => activityFilter === "expired" ? getActivityTime(b) - getActivityTime(a) : getActivityTime(a) - getActivityTime(b))
    .map((activity) => renderActivityCard(activity, activityFilter === "all"))
    .join("") || emptyState("没有符合条件的活动");
  scheduleActivityQrHydration();
}

function renderMembers() {
  els.memberCount.textContent = `当前群友：${state.members.length} 人`;
  els.memberRows.innerHTML = [...state.members]
    .sort((a, b) => Number(b.hasParticipated) - Number(a.hasParticipated) || getMemberCreatedTime(a) - getMemberCreatedTime(b) || a.name.localeCompare(b.name, "zh-CN"))
    .map((member) => `
      <tr>
        <td><div class="member-name-cell">${renderAvatar(member)}<strong>${escapeHtml(member.name)}</strong></div></td>
        <td><div class="tag-list">${member.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("") || "-"}</div></td>
        <td class="desktop-only">${renderMbti(member.mbti)}</td>
        <td class="desktop-only">${renderZodiac(member.zodiac)}</td>
        <td class="desktop-only">${member.hasParticipated ? renderCheckIcon() : ""}</td>
        <td class="desktop-only member-note-cell">${escapeHtml(member.note || "-")}</td>
        <td class="desktop-only">${formatDateOnly(displayMemberCreatedAt(member.createdAt))}</td>
        <td class="row-actions">
          <button class="ghost-btn" data-detail-member="${member.id}">详情</button>
          <button class="ghost-btn" data-edit-member="${member.id}">编辑</button>
          ${isAdmin ? `<button class="danger-btn" data-delete-member="${member.id}">删除</button>` : ""}
        </td>
      </tr>
    `)
    .join("");
}

function renderZongBattle() {
  const battle = state.zongBattle || { votes: [], messages: [] };
  const votes = Array.isArray(battle.votes) ? battle.votes : [];
  const sweetVotes = votes.filter((vote) => vote.choice === "sweet");
  const saltyVotes = votes.filter((vote) => vote.choice === "salty");
  const total = votes.length;
  const sweetPercent = total ? Math.round((sweetVotes.length / total) * 100) : 50;
  const saltyPercent = total ? 100 - sweetPercent : 50;
  const votedIds = new Set(votes.map((vote) => vote.memberId));

  els.zongTotalVotes.textContent = `${total} 票`;
  els.sweetPercent.textContent = `${sweetPercent}%`;
  els.saltyPercent.textContent = `${saltyPercent}%`;
  els.zongMeterFill.style.width = `${sweetPercent}%`;

  const memberOptions = getMembersByCreatedTime()
    .map((member) => `<option value="${member.id}" ${votedIds.has(member.id) ? "disabled" : ""}>${escapeHtml(member.name)}${votedIds.has(member.id) ? "（已投票）" : ""}</option>`)
    .join("");
  const messageCounts = new Map((battle.messages || []).map((message) => [message.memberId, 0]));
  (battle.messages || []).forEach((message) => {
    messageCounts.set(message.memberId, (messageCounts.get(message.memberId) || 0) + 1);
  });
  const allMemberOptions = getMembersByCreatedTime()
    .map((member) => {
      const count = messageCounts.get(member.id) || 0;
      return `<option value="${member.id}" ${count >= 2 ? "disabled" : ""}>${escapeHtml(member.name)}（弹幕 ${count}/2）</option>`;
    })
    .join("");
  els.zongVoterSelect.innerHTML = memberOptions || `<option value="">请先添加群友</option>`;
  els.zongMessageMember.innerHTML = allMemberOptions || `<option value="">请先添加群友</option>`;

  const firstOpenOption = [...els.zongVoterSelect.options].find((option) => !option.disabled && option.value);
  if (firstOpenOption && (!els.zongVoterSelect.value || els.zongVoterSelect.selectedOptions[0]?.disabled)) {
    els.zongVoterSelect.value = firstOpenOption.value;
  }
  const firstMessageOption = [...els.zongMessageMember.options].find((option) => !option.disabled && option.value);
  if (firstMessageOption && (!els.zongMessageMember.value || els.zongMessageMember.selectedOptions[0]?.disabled)) {
    els.zongMessageMember.value = firstMessageOption.value;
  }
  els.zongMessageBtn.disabled = !firstMessageOption;
  document.querySelectorAll("[data-zong-choice]").forEach((button) => {
    button.disabled = !firstOpenOption;
  });

  els.sweetVoters.innerHTML = renderZongVoters(sweetVotes) || emptyState("甜粽团正在招募");
  els.saltyVoters.innerHTML = renderZongVoters(saltyVotes) || emptyState("咸粽团正在集结");
  els.zongBarrage.innerHTML = renderZongBarrage(battle.messages || []);
}

function renderLottery() {
  const validIds = new Set(state.members.map((member) => member.id));
  lotterySelectedIds = new Set([...lotterySelectedIds].filter((id) => validIds.has(id)));
  const selectedCount = lotterySelectedIds.size;
  els.lotteryCount.textContent = `已选 ${selectedCount} 人`;
  els.lotteryHint.textContent = selectedCount
    ? `本轮 ${selectedCount} 位群友入池，人数越多转得越久。`
    : "选择一个或多个群友后开始抽奖。";
  els.lotteryStartBtn.disabled = lotteryRolling || selectedCount < 1;
  els.lotterySelectAllBtn.disabled = lotteryRolling || !state.members.length;
  els.lotteryClearBtn.disabled = lotteryRolling || !selectedCount;

  els.lotteryMemberList.innerHTML = getMembersByCreatedTime()
    .map((member) => {
      const selected = lotterySelectedIds.has(member.id);
      return `
        <button class="lottery-member ${selected ? "selected" : ""}" type="button" data-lottery-member="${member.id}" aria-pressed="${selected}">
          ${renderAvatar(member)}
          <span>${escapeHtml(member.name)}</span>
          <strong aria-hidden="true">✓</strong>
        </button>
      `;
    })
    .join("") || emptyState("请先添加群友");

  const reelMembers = getLotteryCandidates().slice(0, 16);
  els.lotteryReel.innerHTML = reelMembers.length
    ? reelMembers.map((member) => `<span>${renderAvatar(member)}${escapeHtml(member.name)}</span>`).join("")
    : `<span class="lottery-empty-chip">暂无候选群友</span>`;
}

function renderScoring() {
  if (!els.scorePlayerGrid) return;
  const game = getActiveScoreGame();
  const players = getScorePlayers(game);
  const totalScore = players.reduce((sum, player) => sum + Number(game.scores[player.id] || 0), 0);
  const blind = getScoreBlind(game);

  els.scoreSelectedCount.textContent = `玩家数量 1-16，默认 ${els.scorePlayerCount?.value || 6} 人`;
  els.scoreCreateBtn.disabled = false;
  els.scoreNextBlindBtn.disabled = !game || players.length < 2;
  els.scoreResetBtn.disabled = !game;
  els.scoreGameTitle.textContent = game?.title || "等待开桌";
  els.scoreGameMeta.textContent = game
    ? `${players.length} 位玩家 · 总分 ${formatScore(totalScore)} · 大盲 ${blind.big?.name || "-"} / 小盲 ${blind.small?.name || "-"}`
    : "输入玩家数量即可开桌";
  els.scoreBlindMeta.textContent = game && players.length >= 2
    ? `当前：${blind.big.name} 是大盲位，${blind.small.name} 是小盲位。点击“下一局盲位”后依次轮转。`
    : "1号玩家为大盲位，2号玩家为小盲位。";

  els.scoreSeatRing.innerHTML = players.length
    ? players.map((player, index) => {
      const angle = (360 / Math.max(players.length, 1)) * index - 90;
      const radian = angle * Math.PI / 180;
      const seatX = Math.cos(radian) * 43;
      const seatY = Math.sin(radian) * 33;
      const blindClass = player.id === blind.big?.id ? " big-blind" : player.id === blind.small?.id ? " small-blind" : "";
      return `
        <div class="score-seat${blindClass}" style="--seat-x:${seatX.toFixed(3)}%; --seat-y:${seatY.toFixed(3)}%">
          <i>${player.index}</i>
          <span>${escapeHtml(player.name)}</span>
          <em>${player.id === blind.big?.id ? "大盲" : player.id === blind.small?.id ? "小盲" : "玩家"}</em>
          <strong>${formatScore(game.scores[player.id] || 0)}</strong>
        </div>
      `;
    }).join("")
    : `<div class="score-empty-table">等待玩家入座</div>`;

  els.scorePlayerGrid.innerHTML = players.length
    ? players.map((player) => renderScorePlayer(player, game.scores[player.id] || 0, blind)).join("")
    : `<div class="empty-card">暂无计分局，输入玩家数量后开一桌。</div>`;

  const logs = Array.isArray(game?.logs) ? game.logs : [];
  els.scoreLogCount.textContent = `${logs.length} 条`;
  els.scoreLogList.innerHTML = logs.length
    ? logs.slice(0, 30).map((log) => {
      const player = players.find((item) => item.id === log.memberId);
      if (!player) {
        return `<div class="score-log-item muted-log"><span>${escapeHtml(log.message || "已重置本桌")}</span><em>${formatLogTime(log.createdAt)}</em></div>`;
      }
      const positive = Number(log.delta) > 0;
      return `
        <div class="score-log-item ${positive ? "positive" : "negative"}">
          <i>${player.index}</i>
          <span>${escapeHtml(player.name)}</span>
          <strong>${positive ? "+" : ""}${formatScore(log.delta)}</strong>
          <em>${formatLogTime(log.createdAt)} · ${formatScore(log.score)}</em>
        </div>
      `;
    }).join("")
    : `<div class="empty-card">暂无计分流水。</div>`;
}

function renderScorePlayer(player, score, blind) {
  const quickValues = [10, 50, 100, 500];
  const blindLabel = player.id === blind.big?.id ? "大盲位" : player.id === blind.small?.id ? "小盲位" : "普通位";
  return `
    <article class="score-player-card ${player.id === blind.big?.id ? "big-blind" : player.id === blind.small?.id ? "small-blind" : ""}">
      <div class="score-player-head">
        <i>${player.index}</i>
        <div>
          <strong>${escapeHtml(player.name)}</strong>
          <span>${blindLabel}</span>
        </div>
        <b>${formatScore(score)}</b>
      </div>
      <div class="score-chip-row minus">
        ${quickValues.map((value) => `<button type="button" data-score-adjust="${player.id}" data-delta="-${value}">-${value}</button>`).join("")}
      </div>
      <div class="score-chip-row plus">
        ${quickValues.map((value) => `<button type="button" data-score-adjust="${player.id}" data-delta="${value}">+${value}</button>`).join("")}
      </div>
    </article>
  `;
}

function renderFoodWheel() {
  if (!els.foodWheelDisc) return;
  const wheel = getActiveFoodWheel();
  setActiveFoodWheel(wheel);
  foodWheelCategory = normalizeFoodCategory(foodWheelCategory);
  if (els.foodCategorySelect) els.foodCategorySelect.value = foodWheelCategory;
  const foods = wheel.foods.filter((food) => normalizeFoodCategory(food.category) === foodWheelCategory);
  const result = foods.find((food) => food.id === wheel.lastResultId);
  const canManageFoodWheel = isAdmin;
  els.foodWheelCount.textContent = `${getFoodCategoryLabel(foodWheelCategory)} · ${foods.length} 种`;
  els.spinFoodBtn.disabled = foodWheelSpinning || foods.length < 1;
  els.addFoodBtn.disabled = foodWheelSpinning || !canManageFoodWheel;
  els.foodCategorySelect.disabled = foodWheelSpinning || !canManageFoodWheel;
  els.foodNameInput.disabled = foodWheelSpinning || !canManageFoodWheel;
  els.foodNoteInput.disabled = foodWheelSpinning || !canManageFoodWheel;
  els.foodNameInput.placeholder = canManageFoodWheel ? "新增美食或店家，例如：牛肉火锅" : "管理员登录后可添加菜单";
  els.foodNoteInput.placeholder = canManageFoodWheel ? "地方、口味" : "普通群友可以转动，不能改菜单";
  els.foodWheelHint.textContent = foods.length
    ? (`转盘里有 ${foods.length} 种选择，${canManageFoodWheel ? "可以自由维护菜单。" : "今天让胃来听命运的。"}`)
    : (canManageFoodWheel ? "先加入一种美食，再点击干饭按钮开转。" : "管理员还没有加入菜单。");
  const resultTitle = foodWheelSpinning ? "翻锅中" : (result?.name || "开饭");
  const resultNote = (foodWheelSpinning ? "命运正在加热" : (result?.note || (result ? "" : "等待命运翻锅")));
  els.foodWheelResult.textContent = resultTitle;
  els.foodWheelResultNote.textContent = resultNote;

  const colors = ["#ffd761", "#ff8fbd", "#7bdcb5", "#78b7ff", "#ffac6b", "#c8f7e4", "#fff3a9", "#f7d6ff"];
  if (foods.length) {
    const step = 360 / foods.length;
    const gradient = foods.map((food, index) => {
      const start = (index * step).toFixed(3);
      const end = ((index + 1) * step).toFixed(3);
      return `${colors[index % colors.length]} ${start}deg ${end}deg`;
    }).join(", ");
    els.foodWheelDisc.style.background = `conic-gradient(from -90deg, ${gradient})`;
  } else {
    els.foodWheelDisc.style.background = "conic-gradient(from -90deg, #ffd761 0 90deg, #ff8fbd 90deg 180deg, #7bdcb5 180deg 270deg, #78b7ff 270deg 360deg)";
  }
  els.foodWheelDisc.style.setProperty("--wheel-rotation", `${foodWheelRotation}deg`);
  els.foodWheelDisc.style.setProperty("--food-count", String(Math.max(1, foods.length)));
  const labelWidth = Math.max(66, Math.min(132, 190 - Math.max(1, foods.length) * 4));
  const labelFontSize = Math.max(9, Math.min(13, 15 - Math.max(1, foods.length) * 0.18));
  els.foodWheelDisc.style.setProperty("--food-label-width", `${labelWidth}px`);
  els.foodWheelDisc.style.setProperty("--food-label-font", `${labelFontSize}px`);
  els.foodWheelDisc.classList.toggle("spinning", foodWheelSpinning);
  els.foodWheelDisc.innerHTML = `
    <div class="food-wheel-labels">
      ${foods.length ? foods.map((food, index) => {
        const angle = (360 / foods.length) * index + (180 / foods.length) - 90;
        const radians = angle * Math.PI / 180;
        const x = (Math.cos(radians) * 31).toFixed(3);
        const y = (Math.sin(radians) * 31).toFixed(3);
        const textAngle = angle > 90 && angle < 270 ? angle + 180 : angle;
        return `<span style="--food-angle:${angle}deg;--food-x:${x}%;--food-y:${y}%;--food-text-angle:${textAngle}deg"><b title="${escapeHtml(food.name)}">${escapeHtml(food.name)}</b></span>`;
      }).join("") : `<span style="--food-angle:0deg"><b>先加美食</b></span>`}
    </div>
    <div class="food-wheel-center">
      <strong id="foodWheelResult">${escapeHtml(resultTitle)}</strong>
      <span id="foodWheelResultNote">${escapeHtml(resultNote)}</span>
    </div>
  `;
  els.foodWheelResult = document.querySelector("#foodWheelResult");
  els.foodWheelResultNote = document.querySelector("#foodWheelResultNote");
  els.foodChipList.innerHTML = foods.length
    ? foods.map((food, index) => `
      <span class="food-chip ${food.id === wheel.lastResultId ? "winner" : ""}">
        <i>${index + 1}</i>
        <strong>${escapeHtml(food.name)}</strong>
        ${food.note ? `<em>${escapeHtml(food.note)}</em>` : ""}
        ${canManageFoodWheel ? `
          <span class="food-chip-actions">
            <button class="ghost-btn mini-btn" type="button" data-edit-food="${escapeHtml(food.id)}">编辑</button>
            <button class="danger-btn mini-btn" type="button" data-delete-food="${escapeHtml(food.id)}">删除</button>
          </span>
        ` : ""}
      </span>
    `).join("")
    : emptyState("转盘还空着，先加一道想吃的。");
}

function renderBrainTeasers() {
  if (!els.brainTeaserList) return;
  const answeredCount = Object.keys(brainTeaserAnswers).length;
  els.brainTeaserList.innerHTML = `
    <div class="brain-progress">
      <strong>答题进度</strong>
      <span>${answeredCount}/${BRAIN_TEASERS.length}</span>
      <button class="ghost-btn" type="button" data-brain-reset>重新开始</button>
    </div>
    ${BRAIN_TEASERS.map((item, questionIndex) => {
      const answered = brainTeaserAnswers[questionIndex] === true;
      return `
        <article class="brain-card ${answered ? "answered" : ""}">
          <div class="brain-question-head">
            <i>${questionIndex + 1}</i>
            <h4>${escapeHtml(item.question)}</h4>
          </div>
          ${!answered ? `<button class="primary-btn brain-reveal-btn" type="button" data-brain-question="${questionIndex}">查看答案</button>` : ""}
          ${answered ? `
            <div class="brain-answer right">
              <strong>答案揭晓</strong>
              <p>${escapeHtml(item.answer)}</p>
              <em>${escapeHtml(item.explanation)}</em>
            </div>
          ` : ""}
        </article>
      `;
    }).join("")}
  `;
}

function answerBrainTeaser(questionIndex) {
  const item = BRAIN_TEASERS[questionIndex];
  if (!item || brainTeaserAnswers[questionIndex] !== undefined) return;
  brainTeaserAnswers = { ...brainTeaserAnswers, [questionIndex]: true };
  renderBrainTeasers();
}

function resetBrainTeasers() {
  brainTeaserAnswers = {};
  renderBrainTeasers();
}

function getActiveFoodWheel() {
  return normalizeFoodWheel(state.foodWheel);
}

function setActiveFoodWheel(foodWheel) {
  state.foodWheel = normalizeFoodWheel(foodWheel);
}

async function addFoodToWheel() {
  if (isBusy() || foodWheelSpinning) return;
  if (!isAdmin) {
    showToast("只有管理员可以添加转盘菜单");
    return;
  }
  const name = els.foodNameInput.value.trim();
  const note = els.foodNoteInput.value.trim();
  const category = normalizeFoodCategory(els.foodCategorySelect.value);
  if (!name) {
    showToast("请输入美食或店家名称");
    return;
  }
  const previousState = JSON.stringify(normalizeState(state));
  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        const foodWheel = await addApiFoodWheelFood({ name, note, category });
        setActiveFoodWheel(foodWheel);
        await refreshApiState({ silent: true, force: true, reason: "food-add" });
      } else {
        const wheel = getActiveFoodWheel();
        if (wheel.foods.some((food) => food.name === name && normalizeFoodCategory(food.category) === category)) throw new Error("这个美食已经在当前分类的转盘里了");
        wheel.foods.push({ id: createId("food"), name, category, note, createdAt: new Date().toISOString() });
        setActiveFoodWheel(wheel);
        await persist();
      }
      els.foodNameInput.value = "";
      els.foodNoteInput.value = "";
      renderFoodWheel();
      showToast("已加入干饭转盘");
    });
  } catch (error) {
    console.warn("Add food failed.", error);
    state = normalizeState(JSON.parse(previousState));
    renderFoodWheel();
    showToast(error.message || "美食新增失败");
  }
}

async function spinFoodWheel() {
  if (isBusy() || foodWheelSpinning) return;
  const foods = getActiveFoodWheel().foods;
  const activeFoods = foods.filter((food) => normalizeFoodCategory(food.category) === normalizeFoodCategory(foodWheelCategory));
  if (!activeFoods.length) {
    showToast(`请先给${getFoodCategoryLabel(foodWheelCategory)}新增一种美食`);
    return;
  }
  const previousState = JSON.stringify(normalizeState(state));
  foodWheelSpinning = true;
  renderFoodWheel();
  try {
    let result = null;
    const spinTask = async () => {
      if (API_ENABLED) {
        const data = await spinApiFoodWheel(normalizeFoodCategory(foodWheelCategory));
        result = data.result;
        setActiveFoodWheel(data.foodWheel);
      } else {
        const wheel = getActiveFoodWheel();
        const currentFoods = wheel.foods.filter((food) => normalizeFoodCategory(food.category) === normalizeFoodCategory(foodWheelCategory));
        result = currentFoods[Math.floor(Math.random() * currentFoods.length)];
        wheel.lastResultId = result.id;
        wheel.lastSpinAt = new Date().toISOString();
        setActiveFoodWheel(wheel);
        await persist();
      }
      const currentWheel = getActiveFoodWheel();
      const currentFoods = currentWheel.foods.filter((food) => normalizeFoodCategory(food.category) === normalizeFoodCategory(foodWheelCategory));
      const resultIndex = Math.max(0, currentFoods.findIndex((food) => food.id === result?.id));
      const step = 360 / Math.max(1, currentFoods.length);
      const targetRotation = (360 - (resultIndex * step + step / 2)) % 360;
      const currentRotation = ((foodWheelRotation % 360) + 360) % 360;
      const deltaRotation = (targetRotation - currentRotation + 360) % 360;
      foodWheelRotation += 2160 + deltaRotation;
      els.foodWheelDisc.style.setProperty("--wheel-rotation", `${foodWheelRotation}deg`);
      await new Promise((resolve) => window.setTimeout(resolve, 2350));
      if (API_ENABLED) await refreshApiState({ silent: true, force: true, reason: "food-spin" });
    };
    await withBusy(spinTask);
    showToast(result ? `今天吃：${result.name}` : "转盘已停下");
  } catch (error) {
    console.warn("Spin food wheel failed.", error);
    state = normalizeState(JSON.parse(previousState));
    showToast(error.message || "转盘转动失败");
  } finally {
    foodWheelSpinning = false;
    renderFoodWheel();
  }
}

async function editFoodWheelFood(foodId) {
  if ((!isAdmin) || isBusy() || foodWheelSpinning) return;
  const wheel = getActiveFoodWheel();
  const food = wheel.foods.find((item) => item.id === foodId);
  if (!food) return;
  const nameInput = window.prompt("修改美食或店家名称", food.name);
  if (nameInput === null) return;
  const name = nameInput.trim();
  if (!name) {
    showToast("美食名称不能为空");
    return;
  }
  const noteInput = window.prompt("修改备注（可留空）", food.note || "");
  if (noteInput === null) return;
  const note = noteInput.trim();
  const previousState = JSON.stringify(normalizeState(state));
  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        const foodWheel = await updateApiFoodWheelFood(foodId, { name, note });
        setActiveFoodWheel(foodWheel);
        await refreshApiState({ silent: true, force: true, reason: "food-edit" });
      } else {
        if (wheel.foods.some((item) => item.id !== foodId && item.name === name)) {
          throw new Error("这个美食已经在转盘里了");
        }
        food.name = name.slice(0, 24);
        food.note = note.slice(0, 40);
        food.updatedAt = new Date().toISOString();
        setActiveFoodWheel(wheel);
        await persist();
      }
      renderFoodWheel();
      showToast("美食已更新");
    });
  } catch (error) {
    console.warn("Edit food failed.", error);
    state = normalizeState(JSON.parse(previousState));
    renderFoodWheel();
    showToast(error.message || "美食更新失败");
  }
}

async function deleteFoodWheelFood(foodId) {
  if ((!isAdmin) || isBusy() || foodWheelSpinning) return;
  const wheel = getActiveFoodWheel();
  const food = wheel.foods.find((item) => item.id === foodId);
  if (!food) return;
  if (!window.confirm(`确定删除「${food.name}」吗？`)) return;
  const previousState = JSON.stringify(normalizeState(state));
  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        const foodWheel = await deleteApiFoodWheelFood(foodId);
        setActiveFoodWheel(foodWheel);
        await refreshApiState({ silent: true, force: true, reason: "food-delete" });
      } else {
        wheel.foods = wheel.foods.filter((item) => item.id !== foodId);
        if (wheel.lastResultId === foodId) {
          wheel.lastResultId = "";
          wheel.lastSpinAt = "";
        }
        setActiveFoodWheel(wheel);
        await persist();
      }
      renderFoodWheel();
      showToast("美食已删除");
    });
  } catch (error) {
    console.warn("Delete food failed.", error);
    state = normalizeState(JSON.parse(previousState));
    renderFoodWheel();
    showToast(error.message || "美食删除失败");
  }
}

function renderGroupCp() {
  const members = getMembersByCreatedTime();
  const options = members.map((member) => `<option value="${member.id}">${escapeHtml(member.name)}</option>`).join("");
  els.cpForm.elements.memberA.innerHTML = options || `<option value="">请先添加群友</option>`;
  els.cpForm.elements.memberB.innerHTML = options || `<option value="">请先添加群友</option>`;
  if (members[0] && !els.cpForm.elements.memberA.value) els.cpForm.elements.memberA.value = members[0].id;
  if (members[1] && (!els.cpForm.elements.memberB.value || els.cpForm.elements.memberB.value === els.cpForm.elements.memberA.value)) {
    els.cpForm.elements.memberB.value = members[1].id;
  }
  const cps = state.groupCps || [];
  const previousVoterId = els.cpVoterSelect.value;
  els.cpVoterSelect.innerHTML = members.map((member) => {
    const votedCp = cps.find((cp) => cp.voterIds.includes(member.id));
    return `<option value="${member.id}">${escapeHtml(member.name)}${votedCp ? `（已投：${escapeHtml(votedCp.name)}）` : ""}</option>`;
  }).join("") || `<option value="">请先添加群友</option>`;
  if (members.some((member) => member.id === previousVoterId)) {
    els.cpVoterSelect.value = previousVoterId;
  }
  const voterId = els.cpVoterSelect.value;
  const votedCp = cps.find((cp) => cp.voterIds.includes(voterId));
  els.cpVoteHint.textContent = votedCp ? `已投给「${votedCp.name}」` : "每位群友只有一票";
  els.cpCount.textContent = `${cps.length} 组`;
  els.cpStarfield.innerHTML = renderCpStars(cps);
  els.cpCardList.innerHTML = cps.length
    ? cps.map((cp) => renderCpCard(cp, voterId, votedCp?.id || "")).join("")
    : emptyState("还没有 CP，先组成第一对灵魂搭子");
  renderCpRanking(cps);
  scheduleVisibleMediaHydration();
}

function renderCpRanking(cps) {
  const ranking = [...cps].sort((a, b) =>
    b.voterIds.length - a.voterIds.length
    || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    || a.name.localeCompare(b.name, "zh-CN")
  );
  els.cpRankingCount.textContent = `${ranking.length} 组`;
  els.cpRankingList.innerHTML = ranking.length
    ? ranking.map((cp, index) => renderCpRankingRow(cp, index)).join("")
    : emptyState("暂无CP投票数据");
}

function renderCpRankingRow(cp, index) {
  const pairMembers = cp.memberIds.map(getMember).filter(Boolean);
  const voters = cp.voterIds.map(getMember).filter(Boolean);
  return `
    <article class="cp-ranking-row">
      <strong class="cp-rank-number">${index + 1}</strong>
      <div class="cp-ranking-pair">
        <div class="cp-ranking-avatars">${pairMembers.map(renderAvatar).join("")}</div>
        <b>${escapeHtml(cp.name)}</b>
      </div>
      <strong class="cp-ranking-votes">${cp.voterIds.length} 票</strong>
      <div class="cp-ranking-voters">
        ${voters.length
          ? voters.map((member) => `<span>${renderAvatar(member)}<em>${escapeHtml(member.name)}</em></span>`).join("")
          : `<span class="cp-no-voters">暂无投票</span>`}
      </div>
    </article>
  `;
}

function renderCpStars(cps) {
  return cps.map((cp, index) => {
    const seed = `${cp.id || cp.name}-${index}`;
    const left = 8 + seededNumber(`${seed}-left`, 0, 84);
    const top = 8 + seededNumber(`${seed}-top`, 0, 80);
    const driftX = seededNumber(`${seed}-x`, -180, 180);
    const driftY = seededNumber(`${seed}-y`, -110, 110);
    const midX = seededNumber(`${seed}-mx`, -150, 150);
    const midY = seededNumber(`${seed}-my`, -95, 95);
    const mobileDriftX = seededNumber(`${seed}-mobile-x`, -42, 42);
    const mobileDriftY = seededNumber(`${seed}-mobile-y`, -30, 30);
    const mobileMidX = seededNumber(`${seed}-mobile-mx`, -34, 34);
    const mobileMidY = seededNumber(`${seed}-mobile-my`, -24, 24);
    const duration = seededNumber(`${seed}-duration`, 8, 15);
    const delay = -seededNumber(`${seed}-delay`, 0, 10);
    return `
      <span class="cp-star cp-star-match" style="--cp-left:${left}%; --cp-top:${top}%; --drift-x:${driftX}px; --drift-y:${driftY}px; --mid-x:${midX}px; --mid-y:${midY}px; --mobile-drift-x:${mobileDriftX}px; --mobile-drift-y:${mobileDriftY}px; --mobile-mid-x:${mobileMidX}px; --mobile-mid-y:${mobileMidY}px; --float-duration:${duration}s; --float-delay:${delay}s">
        <i></i>
        <b>${escapeHtml(cp.name)}</b>
      </span>
    `;
  }).join("");
}

function seededNumber(seed, min, max) {
  let hash = 0;
  String(seed).split("").forEach((char) => {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  });
  return Math.round(min + (hash / 4294967295) * (max - min));
}

function renderCpCard(cp, voterId = "", votedCpId = "") {
  const [leftId, rightId] = cp.memberIds || [];
  const left = getMember(leftId);
  const right = getMember(rightId);
  const hasVoted = Boolean(votedCpId);
  const selectedCp = votedCpId === cp.id;
  return `
    <article class="cp-card">
      <div class="cp-card-members">
        <div>${left ? renderAvatar(left) : ""}<strong>${escapeHtml(left?.name || "神秘群友")}</strong></div>
        <span class="cp-leaf" aria-hidden="true">🍂</span>
        <div>${right ? renderAvatar(right) : ""}<strong>${escapeHtml(right?.name || "神秘群友")}</strong></div>
      </div>
      <h4>${escapeHtml(cp.name)}</h4>
      <p>${escapeHtml(getCpSlogan(cp))}</p>
      <div class="cp-vote-row">
        <strong>${cp.voterIds.length} 票</strong>
        <button class="${selectedCp ? "secondary-btn" : "primary-btn"}" type="button" data-vote-cp="${cp.id}" ${!voterId || hasVoted ? "disabled" : ""}>${selectedCp ? "已投这组" : "投给这组"}</button>
      </div>
      ${isAdmin ? `<button class="danger-btn" type="button" data-delete-cp="${cp.id}">删除CP</button>` : ""}
    </article>
  `;
}

function getCpSlogan(cp) {
  const lines = ["灵魂频率已对齐", "有一点缘分", "宇宙把两颗星悄悄拉近", "一个眼神就能组队成功"];
  const seed = String(cp.id || cp.name || "").split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return lines[seed % lines.length];
}

function getActiveScoreGame() {
  const games = Array.isArray(state.scoreGames) ? state.scoreGames : [];
  if (!games.length) return null;
  const active = games.find((game) => game.id === activeScoreGameId);
  if (active) return active;
  const latest = [...games].sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0))[0];
  activeScoreGameId = latest?.id || "";
  return latest || null;
}

function getScorePlayers(game) {
  if (!game) return [];
  const ids = Array.isArray(game.playerIds) && game.playerIds.length ? game.playerIds : game.memberIds || [];
  return ids.map((id, index) => ({
    id,
    index: index + 1,
    name: String(game.playerNames?.[id] || `${index + 1}号玩家`)
  }));
}

function getScoreBlind(game) {
  const players = getScorePlayers(game);
  if (players.length < 2) return { big: players[0] || null, small: null };
  const bigIndex = Math.max(0, Math.min(players.length - 1, Math.trunc(Number(game.blindIndex || 0))));
  return {
    big: players[bigIndex],
    small: players[(bigIndex + 1) % players.length]
  };
}

function createLocalScoreGame(title, playerCount) {
  const count = Math.max(SCORE_MIN_PLAYERS, Math.min(SCORE_MAX_PLAYERS, Math.trunc(Number(playerCount || 0))));
  const playerIds = Array.from({ length: count }, (_, index) => `p${index + 1}`);
  const now = new Date().toISOString();
  return {
    id: createId("score"),
    title,
    playerIds,
    memberIds: playerIds,
    playerNames: Object.fromEntries(playerIds.map((id, index) => [id, `${index + 1}号玩家`])),
    scores: Object.fromEntries(playerIds.map((id) => [id, SCORE_INITIAL_POINTS])),
    blindIndex: 0,
    logs: [],
    createdAt: now,
    updatedAt: now
  };
}

async function createScoreGame() {
  if (isBusy()) return;
  const playerCount = Math.trunc(Number(els.scorePlayerCount.value || 0));
  if (!Number.isFinite(playerCount) || playerCount < SCORE_MIN_PLAYERS || playerCount > SCORE_MAX_PLAYERS) {
    showToast("玩家数量需要在 1 到 16 位之间");
    return;
  }
  const title = els.scoreGameName.value.trim() || "德州圆桌计分";
  const previousState = JSON.stringify(normalizeState(state));
  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        const scoreGame = await saveApiScoreGame({ title, playerCount });
        upsertLocalScoreGame(scoreGame);
        await refreshApiState({ silent: true, force: true, reason: "score-create" });
      } else {
        const scoreGame = createLocalScoreGame(title, playerCount);
        upsertLocalScoreGame(scoreGame);
        await persist();
      }
      els.scoreGameName.value = "";
      renderScoring();
      showToast("计分局已开桌");
    });
  } catch (error) {
    console.warn("Create score game failed.", error);
    state = normalizeState(JSON.parse(previousState));
    renderScoring();
    showToast(error.message || "计分局创建失败");
  }
}

async function adjustActiveScore(playerId, delta) {
  if (isBusy()) return;
  const game = getActiveScoreGame();
  if (!game) return;
  if (!Number.isFinite(delta) || delta % 10 !== 0 || delta === 0) {
    showToast("计分单位必须是 10 的倍数");
    return;
  }
  const previousState = JSON.stringify(normalizeState(state));
  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        const scoreGame = await adjustApiScoreGame(game.id, playerId, delta);
        upsertLocalScoreGame(scoreGame);
        await refreshApiState({ silent: true, force: true, reason: "score-adjust" });
      } else {
        const localGame = state.scoreGames.find((item) => item.id === game.id);
        const previousScore = Number(localGame.scores[playerId] || 0);
        const nextScore = Math.max(-999999, Math.min(999999, previousScore + delta));
        const actualDelta = nextScore - previousScore;
        localGame.scores[playerId] = nextScore;
        localGame.updatedAt = new Date().toISOString();
        if (actualDelta) {
          localGame.logs.unshift({ id: createId("score-log"), memberId: playerId, delta: actualDelta, score: nextScore, createdAt: localGame.updatedAt });
          localGame.logs = localGame.logs.slice(0, 80);
        }
        await persist();
      }
      renderScoring();
    });
  } catch (error) {
    console.warn("Adjust score failed.", error);
    state = normalizeState(JSON.parse(previousState));
    renderScoring();
    showToast(error.message || "计分保存失败");
  }
}

async function nextActiveScoreBlind() {
  if (isBusy()) return;
  const game = getActiveScoreGame();
  if (!game) return;
  const players = getScorePlayers(game);
  if (players.length < 2) {
    showToast("至少 2 位玩家才需要盲位");
    return;
  }
  const previousState = JSON.stringify(normalizeState(state));
  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        const scoreGame = await nextApiScoreBlind(game.id);
        upsertLocalScoreGame(scoreGame);
        await refreshApiState({ silent: true, force: true, reason: "score-blind" });
      } else {
        const localGame = state.scoreGames.find((item) => item.id === game.id);
        localGame.blindIndex = (Number(localGame.blindIndex || 0) + 1) % players.length;
        localGame.updatedAt = new Date().toISOString();
        const blind = getScoreBlind(localGame);
        localGame.logs.unshift({ id: createId("score-log"), memberId: "", delta: 0, score: 0, message: `${blind.big.name}成为大盲位`, createdAt: localGame.updatedAt });
        localGame.logs = localGame.logs.slice(0, 80);
        await persist();
      }
      renderScoring();
      showToast("盲位已轮转");
    });
  } catch (error) {
    console.warn("Next blind failed.", error);
    state = normalizeState(JSON.parse(previousState));
    renderScoring();
    showToast(error.message || "盲位轮转失败");
  }
}

async function resetActiveScoreGame() {
  if (isBusy()) return;
  const game = getActiveScoreGame();
  if (!game) return;
  if (!confirm("确定把本桌所有玩家重置为 3000 分吗？")) return;
  const previousState = JSON.stringify(normalizeState(state));
  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        const scoreGame = await resetApiScoreGame(game.id);
        upsertLocalScoreGame(scoreGame);
        await refreshApiState({ silent: true, force: true, reason: "score-reset" });
      } else {
        const localGame = state.scoreGames.find((item) => item.id === game.id);
        localGame.scores = Object.fromEntries(localGame.memberIds.map((id) => [id, SCORE_INITIAL_POINTS]));
        localGame.blindIndex = 0;
        localGame.logs.unshift({ id: createId("score-log"), memberId: "", delta: 0, score: SCORE_INITIAL_POINTS, message: "本桌已重置", createdAt: new Date().toISOString() });
        localGame.logs = localGame.logs.slice(0, 80);
        localGame.updatedAt = new Date().toISOString();
        await persist();
      }
      renderScoring();
      showToast("本桌已重置");
    });
  } catch (error) {
    console.warn("Reset score game failed.", error);
    state = normalizeState(JSON.parse(previousState));
    renderScoring();
    showToast(error.message || "计分重置失败");
  }
}

function formatScore(value) {
  return `${Math.round(Number(value || 0))}`;
}

function formatLogTime(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "刚刚";
  return date.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
}

async function createGroupCp(event) {
  event.preventDefault();
  if (isBusy()) return;
  const form = new FormData(els.cpForm);
  const name = String(form.get("name") || "").trim();
  const memberIds = [form.get("memberA"), form.get("memberB")].map((value) => String(value || ""));
  if (!name) {
    showToast("请填写 CP 名称");
    return;
  }
  if (!memberIds[0] || !memberIds[1] || memberIds[0] === memberIds[1]) {
    showToast("请选择两位不同的群友");
    return;
  }
  try {
    await withBusy(async () => {
      const cp = {
        id: createId("cp"),
        name,
        memberIds,
        voterIds: [],
        createdAt: new Date().toISOString()
      };
      if (API_ENABLED) {
        const savedCp = await saveApiGroupCp(cp);
        upsertLocalGroupCp(savedCp);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
        queueBackgroundRefresh("save");
      } else {
        state.groupCps.push(cp);
        await persist({ throwOnError: true });
      }
      els.cpForm.elements.name.value = "";
      renderGroupCp();
      showToast("CP 组成成功");
    }, "CP 保存失败");
  } catch {
    // Toast is handled by withBusy.
  }
}

async function voteGroupCp(cpId) {
  if (isBusy()) return;
  const memberId = els.cpVoterSelect.value;
  const cp = state.groupCps.find((item) => item.id === cpId);
  if (!memberId || !cp) {
    showToast("请选择投票群友和CP组合");
    return;
  }
  if (state.groupCps.some((item) => item.voterIds.includes(memberId))) {
    showToast("该群友已经投过票");
    renderGroupCp();
    return;
  }
  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        const savedCp = await saveApiGroupCpVote(cpId, memberId);
        upsertLocalGroupCp(savedCp);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
        queueBackgroundRefresh("cp-vote");
      } else {
        cp.voterIds.push(memberId);
        await persist({ throwOnError: true });
      }
      renderGroupCp();
      showToast(`已投给「${cp.name}」`);
    }, "CP 投票失败");
  } catch {
    // Toast is handled by withBusy.
  }
}

async function deleteGroupCp(cpId) {
  if (isBusy()) return;
  const cp = state.groupCps.find((item) => item.id === cpId);
  if (!cp) return;
  if (!confirm(`确定删除 CP「${cp.name}」吗？`)) return;
  const previousState = JSON.stringify(state);
  state.groupCps = state.groupCps.filter((item) => item.id !== cpId);
  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        await deleteApiGroupCp(cpId);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
        queueBackgroundRefresh("delete");
      } else {
        await persist({ throwOnError: true });
      }
      renderGroupCp();
      showToast("CP 已删除");
    });
  } catch {
    state = normalizeState(JSON.parse(previousState));
    renderGroupCp();
    showToast("服务器保存失败，CP 未删除成功");
  }
}

function getLotteryCandidates() {
  return [...lotterySelectedIds]
    .map(getMember)
    .filter(Boolean);
}

function startLottery() {
  if (lotteryRolling) return;
  const candidates = getLotteryCandidates();
  if (!candidates.length) {
    showToast("请先选择参与抽奖的群友");
    return;
  }

  lotteryRolling = true;
  els.lotteryDisplay.classList.remove("winner");
  els.lotteryDisplay.classList.add("rolling");
  els.lotteryStartBtn.disabled = true;
  els.lotteryHint.textContent = "头像高速转动中，随机之神正在掷硬币。";

  const duration = getLotteryDuration(candidates.length);
  const startedAt = Date.now();
  let currentMember = candidates[randomInt(0, candidates.length - 1)];
  showLotteryCandidate(currentMember, false);

  if (lotterySpinTimer) clearTimeout(lotterySpinTimer);
  const spin = () => {
    const progress = Math.min(1, (Date.now() - startedAt) / duration);
    currentMember = candidates[randomInt(0, candidates.length - 1)];
    showLotteryCandidate(currentMember, false);
    lotterySpinTimer = setTimeout(spin, 70 + progress * 170);
  };
  spin();

  setTimeout(() => {
    if (lotterySpinTimer) clearTimeout(lotterySpinTimer);
    const winner = candidates[randomInt(0, candidates.length - 1)];
    lotteryRolling = false;
    showLotteryCandidate(winner, true);
    renderLottery();
    showToast(`恭喜 ${winner.name} 中奖`);
  }, duration);
}

function getLotteryDuration(count) {
  return Math.min(9000, Math.max(2400, 1700 + count * 520));
}

function showLotteryCandidate(member, isWinner) {
  els.lotteryAvatar.innerHTML = renderAvatar(member);
  els.lotteryName.textContent = member.name;
  els.lotteryTags.innerHTML = member.tags.length
    ? member.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")
    : `<span class="tag">暂无标签</span>`;
  els.lotteryDisplay.classList.toggle("winner", isWinner);
  els.lotteryDisplay.classList.toggle("rolling", !isWinner);
  if (isWinner) {
    els.lotteryHint.textContent = "中奖群友已出炉，头像和标签已放大展示。";
  }
}

function clearLotteryWinner() {
  els.lotteryDisplay.classList.remove("winner", "rolling");
  els.lotteryAvatar.textContent = "奖";
  els.lotteryName.textContent = "等待开抽";
  els.lotteryTags.innerHTML = "";
}

function renderZongVoters(votes) {
  return votes
    .map((vote) => getMember(vote.memberId))
    .filter(Boolean)
    .map((member) => `<span class="zong-voter">${renderAvatar(member)}${escapeHtml(member.name)}</span>`)
    .join("");
}

function renderZongBarrage(messages) {
  if (!messages.length) {
    return `<span class="barrage-item empty">还没有弹幕，快来发第一句粽叶宣言</span>`;
  }
  return messages
    .slice(-18)
    .map((message, index) => {
      const member = getMember(message.memberId);
      const name = member?.name || "神秘群友";
      const lane = index % 6;
      const delay = (index % 9) * -3.2;
      const duration = 20 + (index % 5) * 1.5;
      const color = barrageColor(message.id || `${message.memberId}-${index}`);
      return `
        <span class="barrage-item lane-${lane}" style="--delay:${delay}s; --duration:${duration}s; --barrage-bg:${color};">
          ${member ? renderAvatar(member) : '<span class="barrage-avatar-fallback">群</span>'}
          <em>${escapeHtml(name)}</em>
          <b>${escapeHtml(message.text)}</b>
        </span>
      `;
    })
    .join("");
}

function barrageColor(seed) {
  const colors = ["#fff3a9", "#ffe1ee", "#dbfff0", "#e3f2ff", "#fff0cf", "#f0e7ff", "#ffd9c7", "#e8f7d4"];
  const value = [...String(seed)].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return colors[value % colors.length];
}

async function voteZong(choice) {
  if (isBusy()) return;
  const memberId = els.zongVoterSelect.value;
  if (!memberId) {
    showToast("请先选择投票群友");
    return;
  }
  const alreadyVoted = state.zongBattle?.votes?.some((vote) => vote.memberId === memberId);
  if (alreadyVoted) {
    showToast("该群友已经投过票");
    return;
  }

  try {
    await withBusy(async () => {
      const zongBattle = API_ENABLED
        ? await saveApiZongVote(memberId, choice)
        : addLocalZongVote(memberId, choice);
      state.zongBattle = zongBattle;
      if (!API_ENABLED) await persist({ throwOnError: true });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
      renderZongBattle();
      showToast(choice === "sweet" ? "甜粽团获得一票" : "咸粽团获得一票");
    });
  } catch (error) {
    showToast(error.message || "投票失败，请稍后重试");
  }
}

async function sendZongMessage() {
  if (isBusy()) return;
  const memberId = els.zongMessageMember.value;
  const text = els.zongMessageInput.value.trim();
  const sentCount = (state.zongBattle?.messages || []).filter((message) => message.memberId === memberId).length;
  if (!memberId) {
    showToast("请先选择留言群友");
    return;
  }
  if (sentCount >= 2) {
    showToast("每个群友最多发送两条弹幕");
    return;
  }
  if (!text) {
    showToast("先写一句留言");
    return;
  }

  try {
    await withBusy(async () => {
      const zongBattle = API_ENABLED
        ? await saveApiZongMessage(memberId, text)
        : addLocalZongMessage(memberId, text);
      state.zongBattle = zongBattle;
      if (!API_ENABLED) await persist({ throwOnError: true });
      els.zongMessageInput.value = "";
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
      renderZongBattle();
      showToast("弹幕已发送");
    });
  } catch (error) {
    showToast(error.message || "留言失败，请稍后重试");
  }
}

function addLocalZongVote(memberId, choice) {
  const battle = normalizeZongBattle(state.zongBattle);
  if (battle.votes.some((vote) => vote.memberId === memberId)) {
    throw new Error("该群友已经投过票");
  }
  battle.votes.push({ memberId, choice, createdAt: new Date().toISOString() });
  return battle;
}

function addLocalZongMessage(memberId, text) {
  const battle = normalizeZongBattle(state.zongBattle);
  if (battle.messages.filter((message) => message.memberId === memberId).length >= 2) {
    throw new Error("每个群友最多发送两条弹幕");
  }
  battle.messages.push({ id: createId("zong-msg"), memberId, text: text.slice(0, 80), createdAt: new Date().toISOString() });
  battle.messages = battle.messages.slice(-60);
  return battle;
}

function renderMemberSelects() {
  if (!els.ownerSelect.value && state.members[0]) {
    els.ownerSelect.value = getMembersByCreatedTime()[0]?.id || "";
  }
  renderOwnerPicker();
}

function renderCheckIcon() {
  return `
    <svg class="check-mark" viewBox="0 0 24 24" aria-label="已参加过活动" role="img">
      <path d="M5 12.5l4.2 4.2L19 7" />
    </svg>
  `;
}

function renderOwnerPicker() {
  const members = getMembersByCreatedTime();
  const selectedId = els.ownerSelect.value || members[0]?.id || "";
  if (!els.ownerSelect.value && selectedId) els.ownerSelect.value = selectedId;
  els.ownerPicker.innerHTML = members
    .filter((member) => matchesPickerSearch(member, els.ownerSearch.value))
    .map((member) => {
      const selected = member.id === selectedId;
      return `
        <button class="owner-option ${selected ? "selected" : ""}" type="button" data-owner-id="${member.id}" aria-pressed="${selected}">
          ${renderAvatar(member)}
          <span>${escapeHtml(member.name)}</span>
          <strong aria-hidden="true">✓</strong>
        </button>
      `;
    })
    .join("") || emptyState(els.ownerSearch.value.trim() ? "没有匹配的群友" : "请先添加群友");
  bindOwnerPickerButtons();
}

function bindOwnerPickerButtons() {
  els.ownerPicker.querySelectorAll("[data-owner-id]").forEach((button) => {
    const pick = (event) => {
      event.preventDefault();
      selectActivityOwner(button.dataset.ownerId);
    };
    button.addEventListener("pointerup", pick);
    button.addEventListener("touchend", pick, { passive: false });
  });
}

function selectActivityOwner(ownerId) {
  if (isBusy() || !ownerId) return;
  if (!state.members.some((member) => member.id === ownerId)) return;
  els.ownerSelect.value = ownerId;
  els.ownerSelect.dispatchEvent(new Event("change", { bubbles: true }));
  els.ownerPicker.classList.remove("invalid");
  syncOwnerParticipant();
  renderOwnerPicker();
  renderEditMemberPickers();
}

function renderAdminState() {
  els.adminLoggedOut.style.display = isAdmin ? "none" : "grid";
  els.adminLoggedIn.style.display = isAdmin ? "grid" : "none";
  const menuVisibility = state.uiSettings?.menuVisibility || DEFAULT_MENU_VISIBILITY;
  els.menuVisibilityGrid.querySelectorAll("[data-menu-view]").forEach((input) => {
    input.checked = menuVisibility[input.dataset.menuView] !== false;
    input.disabled = !isAdmin;
  });
  const rankingVisibility = state.uiSettings?.rankingVisibility || DEFAULT_RANKING_VISIBILITY;
  els.rankingVisibilityGrid.querySelectorAll("[data-ranking-key]").forEach((input) => {
    input.checked = rankingVisibility[input.dataset.rankingKey] !== false;
    input.disabled = !isAdmin;
  });
  els.saveMenuVisibilityBtn.disabled = !isAdmin;
  els.saveRankingVisibilityBtn.disabled = !isAdmin;
  renderFortuneAssignmentAdmin();
}

function renderFortuneAssignmentAdmin() {
  if (!els.fortuneAssignmentDate) return;
  const today = getShanghaiDateKey();
  if (!els.fortuneAssignmentDate.value) els.fortuneAssignmentDate.value = today;
  els.fortuneAssignmentDate.disabled = !isAdmin;
  els.fortuneAssignmentMember.disabled = !isAdmin;
  els.fortuneAssignmentGuardian.disabled = !isAdmin;
  els.saveFortuneAssignmentBtn.disabled = !isAdmin;

  const selectedMember = els.fortuneAssignmentMember.value;
  els.fortuneAssignmentMember.innerHTML = state.members
    .map((member) => `<option value="${escapeHtml(member.id)}">${escapeHtml(member.name)}</option>`)
    .join("");
  if (state.members.some((member) => member.id === selectedMember)) {
    els.fortuneAssignmentMember.value = selectedMember;
  }

  const selectedGuardian = els.fortuneAssignmentGuardian.value;
  els.fortuneAssignmentGuardian.innerHTML = Object.entries(GUARDIAN_META)
    .sort((a, b) => a[1].name.localeCompare(b[1].name, "zh-CN"))
    .map(([id, guardian]) => `<option value="${escapeHtml(id)}">${escapeHtml(guardian.name)}</option>`)
    .join("");
  if (GUARDIAN_META[selectedGuardian]) {
    els.fortuneAssignmentGuardian.value = selectedGuardian;
  }

  const memberMap = new Map(state.members.map((member) => [member.id, member]));
  const assignments = [...(state.specialGuardianDraws || [])]
    .sort((a, b) => `${b.dateKey}${b.updatedAt || ""}`.localeCompare(`${a.dateKey}${a.updatedAt || ""}`));
  els.fortuneAssignmentList.innerHTML = assignments.map((assignment) => {
    const member = memberMap.get(assignment.memberId);
    const guardian = GUARDIAN_META[assignment.guardianId] || GUARDIAN_META.pikachu;
    return `
      <article class="fortune-assignment-item">
        <img src="${escapeHtml(guardianAssetSrc(guardian))}" alt="${escapeHtml(guardian.name)}" loading="lazy" decoding="async" data-guardian-image="true" />
        <div>
          <b>${escapeHtml(assignment.dateKey)} · ${escapeHtml(member?.name || assignment.nickname || "群友")}</b>
          <span>指定抽中 ${escapeHtml(guardian.name)}</span>
        </div>
        <button class="danger-btn compact-btn" type="button" data-delete-fortune-assignment="${escapeHtml(assignment.id)}">删除</button>
      </article>
    `;
  }).join("") || `<div class="empty">还没有指定记录</div>`;
}

function applyMenuVisibility() {
  const menuVisibility = state.uiSettings?.menuVisibility || DEFAULT_MENU_VISIBILITY;
  document.querySelectorAll(".nav-item[data-view]").forEach((button) => {
    const view = button.dataset.view;
    const visible = view === "admin" || menuVisibility[view] !== false;
    button.hidden = !visible;
    button.setAttribute("aria-hidden", String(!visible));
  });
}

function applyRankingVisibility() {
  const rankingVisibility = state.uiSettings?.rankingVisibility || DEFAULT_RANKING_VISIBILITY;
  document.querySelectorAll("[data-ranking-section]").forEach((section) => {
    section.hidden = rankingVisibility[section.dataset.rankingSection] === false;
  });
  document.querySelectorAll("#dashboardView > .dashboard-grid").forEach((group) => {
    const visibleSections = [...group.querySelectorAll(":scope > [data-ranking-section]")].filter((section) => !section.hidden);
    group.hidden = visibleSections.length === 0;
    group.classList.toggle("single-ranking", visibleSections.length === 1);
  });
}

async function saveMenuVisibility() {
  if (!isAdmin || isBusy()) return;
  const menuVisibility = { ...DEFAULT_MENU_VISIBILITY };
  els.menuVisibilityGrid.querySelectorAll("[data-menu-view]").forEach((input) => {
    menuVisibility[input.dataset.menuView] = input.checked;
  });
  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        state.uiSettings = await saveApiMenuVisibility(menuVisibility);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
        queueBackgroundRefresh("settings");
      } else {
        state.uiSettings = normalizeUiSettings({ menuVisibility });
        await persist({ throwOnError: true });
      }
      applyMenuVisibility();
      renderAdminState();
      showToast("菜单设置已保存");
    }, "菜单设置保存失败");
  } catch {
    // Toast is handled by withBusy.
  }
}

async function saveRankingVisibility() {
  if (!isAdmin || isBusy()) return;
  const rankingVisibility = { ...DEFAULT_RANKING_VISIBILITY };
  els.rankingVisibilityGrid.querySelectorAll("[data-ranking-key]").forEach((input) => {
    rankingVisibility[input.dataset.rankingKey] = input.checked;
  });
  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        state.uiSettings = await saveApiRankingVisibility(rankingVisibility);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
        queueBackgroundRefresh("settings");
      } else {
        state.uiSettings = normalizeUiSettings({ ...state.uiSettings, rankingVisibility });
        await persist({ throwOnError: true });
      }
      applyRankingVisibility();
      renderAdminState();
      showToast("排行榜设置已保存");
    }, "排行榜设置保存失败");
  } catch {
    // Toast is handled by withBusy.
  }
}

async function saveFortuneAssignment() {
  if (!isAdmin || isBusy()) return;
  const dateKey = els.fortuneAssignmentDate.value;
  const memberId = els.fortuneAssignmentMember.value;
  const guardianId = els.fortuneAssignmentGuardian.value;
  if (!dateKey || !memberId || !guardianId) {
    showToast("请完整选择日期、群友和守护兽");
    return;
  }
  try {
    await withBusy(async () => {
      if (!API_ENABLED) throw new Error("后台指定需要服务器接口支持");
      const result = await saveApiFortuneAssignment({ dateKey, memberId, guardianId });
      state.specialGuardianDraws = normalizeSpecialGuardianDraws(result.specialGuardianDraws, state.members);
      if (Array.isArray(result.dailyFortunes)) {
        state.dailyFortunes = normalizeDailyFortunes(result.dailyFortunes, state.members);
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
      renderFortuneAssignmentAdmin();
      renderMysticRanking();
      queueBackgroundRefresh("fortune-assignment");
      showToast("当日运势指定已保存");
    }, "运势指定保存失败");
  } catch {
    // Toast is handled by withBusy.
  }
}

async function deleteFortuneAssignment(assignmentId) {
  if (!isAdmin || isBusy() || !assignmentId) return;
  try {
    await withBusy(async () => {
      if (!API_ENABLED) throw new Error("删除指定需要服务器接口支持");
      const result = await deleteApiFortuneAssignment(assignmentId);
      state.specialGuardianDraws = normalizeSpecialGuardianDraws(result.specialGuardianDraws, state.members);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
      renderFortuneAssignmentAdmin();
      queueBackgroundRefresh("fortune-assignment-delete");
      showToast("指定记录已删除");
    }, "指定记录删除失败");
  } catch {
    // Toast is handled by withBusy.
  }
}

function startClock() {
  updateDateTime();
  setInterval(updateDateTime, 1000);
}

function updateDateTime() {
  const now = new Date();
  const date = new Intl.DateTimeFormat("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "long"
  }).format(now);
  const time = new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(now);
  els.dateTimeText.textContent = `${date} ${time}`;
}

async function loadShanghaiWeather() {
  try {
    const url = "https://api.open-meteo.com/v1/forecast?latitude=31.2304&longitude=121.4737&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%2FShanghai&forecast_days=1";
    const response = await fetch(url);
    if (!response.ok) throw new Error("weather request failed");
    const data = await response.json();
    const weather = getWeatherMeta(data.current?.weather_code);
    const current = Math.round(data.current?.temperature_2m);
    const max = Math.round(data.daily?.temperature_2m_max?.[0]);
    const min = Math.round(data.daily?.temperature_2m_min?.[0]);
    els.weatherIcon.textContent = weather.icon;
    els.weatherText.textContent = `上海 ${weather.label} ${current}°C  ${min}-${max}°C`;
  } catch (error) {
    els.weatherIcon.textContent = "🌤️";
    els.weatherText.textContent = "上海天气暂不可用";
  }
}

function getWeatherMeta(code) {
  if ([0].includes(code)) return { icon: "☀️", label: "晴" };
  if ([1, 2].includes(code)) return { icon: "🌤️", label: "多云" };
  if ([3].includes(code)) return { icon: "☁️", label: "阴" };
  if ([45, 48].includes(code)) return { icon: "🌫️", label: "有雾" };
  if ([51, 53, 55, 56, 57].includes(code)) return { icon: "🌦️", label: "小雨" };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { icon: "🌧️", label: "降雨" };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { icon: "❄️", label: "降雪" };
  if ([95, 96, 99].includes(code)) return { icon: "⛈️", label: "雷雨" };
  return { icon: "🌈", label: "天气" };
}

function getWechatProfileFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const nickname = params.get("nickname") || params.get("name") || params.get("wx_name") || "";
  const avatar = params.get("avatar") || params.get("headimgurl") || params.get("wx_avatar") || "";
  return {
    nickname: nickname.trim(),
    avatar: avatar.trim()
  };
}

function renderFortune() {
  const selected = els.fortuneMemberSelect.value;
  els.fortuneMemberSelect.innerHTML = `
    <option value="">请选择群友昵称</option>
    ${getMembersByCreatedTime().map((member) => `<option value="${escapeHtml(member.name)}">${escapeHtml(member.name)}</option>`).join("")}
  `;
  if (selected && state.members.some((member) => member.name === selected)) {
    els.fortuneMemberSelect.value = selected;
  } else if (WECHAT_PROFILE.nickname && state.members.some((member) => member.name === WECHAT_PROFILE.nickname)) {
    els.fortuneMemberSelect.value = WECHAT_PROFILE.nickname;
  }
  renderFortuneResult();
  renderMysticRanking();
}

async function drawDailyGuardian() {
  if (fortuneDrawing || fortunePraying) return;
  const nickname = els.fortuneMemberSelect.value;
  if (!nickname) {
    els.fortuneMemberSelect.focus();
    showToast("请先选择群友昵称");
    return;
  }
  fortuneDrawing = true;
  els.fortuneDrawBtn.disabled = true;
  els.fortuneGachaStage.classList.add("drawing");
  els.fortuneCapsule.classList.remove("released");
  try {
    const [entry] = await Promise.all([
      drawApiDailyGuardian(nickname),
      wait(1800)
    ]);
    fortuneCurrentEntry = entry;
    upsertLocalDailyFortune(entry);
    els.fortuneCapsule.classList.add("released");
    await wait(520);
    renderFortuneResult({ reveal: true });
    queueBackgroundRefresh("fortune-draw");
  } catch (error) {
    showToast(error.message || "今日守护兽抽取失败");
  } finally {
    els.fortuneGachaStage.classList.remove("drawing");
    fortuneDrawing = false;
    els.fortuneDrawBtn.disabled = false;
  }
}

async function prayForLuckyWord() {
  if (fortunePraying || fortuneDrawing || !fortuneCurrentEntry) return;
  fortunePraying = true;
  els.fortunePrayBtn.disabled = true;
  els.guardianReveal.classList.add("praying");
  try {
    const [entry] = await Promise.all([
      prayApiDailyWord(els.fortuneMemberSelect.value),
      wait(900)
    ]);
    fortuneCurrentEntry = entry;
    upsertLocalDailyFortune(entry);
    renderFortuneResult({ ticket: true });
    queueBackgroundRefresh("fortune-pray");
  } catch (error) {
    showToast(error.message || "祈祷失败，请稍后重试");
  } finally {
    els.guardianReveal.classList.remove("praying");
    fortunePraying = false;
    els.fortunePrayBtn.disabled = false;
  }
}

function renderFortuneResult(options = {}) {
  const entry = fortuneCurrentEntry;
  els.fortuneAwaiting.hidden = Boolean(entry);
  els.guardianReveal.hidden = !entry;
  els.fortuneTicketWrap.hidden = !entry?.luckyZh;
  if (!entry) return;
  const guardian = GUARDIAN_META[entry.guardianId] || GUARDIAN_META.pikachu;
  els.fortuneGuardianImage.src = guardianAssetSrc(guardian);
  els.fortuneGuardianImage.dataset.guardianImage = "true";
  els.fortuneGuardianImage.dataset.guardianRetried = "false";
  els.fortuneGuardianImage.alt = `${guardian.name} 今日守护兽`;
  els.fortuneGuardianName.textContent = guardian.name;
  els.fortuneGuardianPersonality.textContent = guardian.personality;
  els.fortunePrayBtn.hidden = Boolean(entry.luckyZh);
  if (entry.luckyZh) {
    els.fortuneLuckyZh.textContent = entry.luckyZh;
    els.fortuneLuckyEn.textContent = entry.luckyEn;
  }
  els.guardianReveal.classList.toggle("revealed", Boolean(options.reveal));
  els.fortuneTicketWrap.classList.toggle("unfolding", Boolean(options.ticket));
}

function upsertLocalDailyFortune(entry) {
  const index = state.dailyFortunes.findIndex((item) => item.id === entry.id);
  if (index >= 0) state.dailyFortunes[index] = entry;
  else state.dailyFortunes.push(entry);
}

function getLocalDateKey() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function randomInt(min, max) {
  const range = max - min + 1;
  if (window.crypto?.getRandomValues) {
    const values = new Uint32Array(1);
    window.crypto.getRandomValues(values);
    return min + (values[0] % range);
  }
  return min + Math.floor(Math.random() * range);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function renderTemplateOptions() {
  const selected = els.templateActivity.value;
  els.templateActivity.innerHTML = state.activities
    .filter((activity) => activity.status === "open")
    .sort((a, b) => getActivityTime(a) - getActivityTime(b))
    .map((activity) => `<option value="${activity.id}">${escapeHtml(activity.title)}</option>`)
    .join("");
  if (selected && state.activities.some((activity) => activity.id === selected && activity.status === "open")) {
    els.templateActivity.value = selected;
  }
}

function renderTemplate() {
  const openActivities = state.activities.filter((item) => item.status === "open");
  const activity = openActivities.find((item) => item.id === els.templateActivity.value) || openActivities[0];
  if (!activity) {
    els.templateText.value = "";
    return;
  }

  const remaining = Math.max(activity.capacity - activity.participantIds.length, 0);
  const participantNames = getNames(activity.participantIds);
  const absentNames = getNames(activity.absentIds);
  const lines = [
    `【活动报名】${activity.title}`,
    `时间：${activity.isFixed ? "固定活动" : formatFullDate(activity.date)}`,
    activity.type ? `类型：${activity.type}` : "",
    `地点：${activity.location}`,
    `名额：${activity.participantIds.length}/${activity.capacity}，剩余 ${remaining} 个`,
    `状态：${statusText(activity.status)}`,
    activity.description ? `说明：${activity.description}` : "",
    els.includeMembers.checked ? `已报名：${participantNames.length ? participantNames.join("、") : "暂无"}` : "",
    absentNames.length ? `未到场记录：${absentNames.join("、")}` : "",
    els.includeContact.checked ? `发起人：${getMemberName(activity.ownerId)}` : "",
    "报名请在群活动网址添加信息，网址在群公告。"
  ];
  els.templateText.value = lines.filter(Boolean).join("\n");
}

function renderMemberStats() {
  const allStats = state.members.map((member) => ({ member, ...getMemberStats(member.id) }));
  const qualifiedStats = state.members.map((member) => ({ member, ...getMemberStats(member.id, { qualifiedOnly: true }) }));
  const attendedMemberStats = state.members.map((member) => ({
    member,
    ...getMemberStats(member.id, { qualifiedOnly: true, includeManualParticipation: true })
  }));
  const ownerRanking = state.members
    .map((member) => ({
      member,
      launches: state.activities.filter((activity) => isOwnerRankingActivity(activity) && activity.ownerId === member.id).length
    }))
    .filter((item) => item.launches > 0)
    .sort((a, b) => b.launches - a.launches || a.member.name.localeCompare(b.member.name, "zh-CN"));
  const attendedRanking = qualifiedStats
    .filter((item) => item.attended > 0)
    .sort((a, b) => b.attended - a.attended || a.member.name.localeCompare(b.member.name, "zh-CN"));
  const attendedMembers = attendedMemberStats
    .filter((item) => item.attended > 0)
    .sort((a, b) => b.attended - a.attended || a.member.name.localeCompare(b.member.name, "zh-CN"));
  const pigeonRanking = allStats
    .filter((item) => item.pigeons > 0)
    .sort((a, b) => b.pigeons - a.pigeons || a.member.name.localeCompare(b.member.name, "zh-CN"));

  els.attendedMemberCount.textContent = `${attendedMembers.length} 人`;
  els.attendedMembers.innerHTML = attendedMembers
    .map((item) => `<span class="member-chip with-avatar">${renderAvatar(item.member)}${escapeHtml(item.member.name)}</span>`)
    .join("") || emptyState("暂无到场记录");

  els.ownerRanking.innerHTML = ownerRanking
    .map((item, index) => renderMemberRankRow(index, item.member, `${item.launches} 次`, "发起"))
    .join("") || emptyState("暂无发起统计");

  els.attendanceRanking.innerHTML = attendedRanking
    .map((item, index) => renderMemberRankRow(index, item.member, `${item.attended} 次`, "到场"))
    .join("") || emptyState("暂无参与统计");

  els.pigeonRanking.innerHTML = pigeonRanking
    .map((item, index) => renderMemberRankRow(index, item.member, `${item.pigeons} 次`, "鸽子"))
    .join("") || emptyState("目前无人上榜");
}

function renderDemographicStats() {
  els.mbtiStats.innerHTML = renderMbtiCategoryStats(countByField("mbti"));
  els.zodiacStats.innerHTML = renderZodiacCategoryStats(countByField("zodiac"));
}

function renderMysticRanking() {
  const entries = state.dailyFortunes
    .filter((entry) => entry.dateKey === getLocalDateKey())
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  els.mysticRanking.innerHTML = entries
    .map((entry) => {
      const member = getMember(entry.memberId);
      const guardian = GUARDIAN_META[entry.guardianId] || GUARDIAN_META.pikachu;
      return `
        <article class="mystic-rank-card">
          <div class="mystic-person">
            ${member ? renderAvatar(member) : ""}
            <strong>${escapeHtml(entry.nickname)}</strong>
          </div>
          <img class="mystic-guardian" src="${escapeHtml(guardianAssetSrc(guardian))}" alt="${escapeHtml(guardian.name)}" width="88" height="88" loading="eager" decoding="async" data-guardian-image="true" />
          <div class="mystic-result-copy">
            <b>${escapeHtml(guardian.name)}</b>
            <p>${escapeHtml(entry.luckyZh || "守护兽已出现，等待祈祷。")}</p>
            ${entry.luckyEn ? `<small>${escapeHtml(entry.luckyEn)}</small>` : ""}
          </div>
          ${isAdmin ? `<button class="mystic-delete-btn" type="button" data-delete-fortune="${escapeHtml(entry.id)}" title="删除后可重新抽取">删除</button>` : ""}
        </article>
      `;
    })
    .join("") || emptyState("今天还没有人抽取守护兽");
}

function countByField(field) {
  const counts = new Map();
  state.members.forEach((member) => {
    const value = member[field];
    if (!value) return;
    counts.set(value, (counts.get(value) || 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"));
}

function renderCategoryStats(rows, emptyText, formatLabel = (label) => escapeHtml(label), className = () => "") {
  if (!rows.length) return emptyState(emptyText);
  return rows
    .map(([label, count], index) => `
      <div class="mini-stat-row ${className(label)}">
        <span>${index + 1}</span>
        <strong>${formatLabel(label)}</strong>
        <span>${count} 人</span>
      </div>
    `)
    .join("");
}

function renderMbtiCategoryStats(rows) {
  if (!rows.length) return emptyState("暂无 MBTI 数据");
  return rows
    .map(([label, count], index) => {
      const members = state.members.filter((member) => member.mbti === label);
      return `
        <div class="mini-stat-row mbti-stat-row ${getMbtiClass(label)}">
          <span>${index + 1}</span>
          <div class="mini-stat-content">
            <strong>${formatMbtiLabel(label)}</strong>
            <div class="mini-stat-avatars">
              ${members.map(renderMiniStatAvatar).join("")}
            </div>
          </div>
          <span>${count} 人</span>
        </div>
      `;
    })
    .join("");
}

function renderZodiacCategoryStats(rows) {
  if (!rows.length) return emptyState("暂无星座数据");
  return rows
    .map(([label, count], index) => {
      const members = state.members.filter((member) => member.zodiac === label);
      return `
        <div class="mini-stat-row zodiac-stat-row ${getZodiacClass(label)}">
          <span>${index + 1}</span>
          <div class="mini-stat-content">
            <strong>${formatZodiacLabel(label)}</strong>
            <div class="mini-stat-avatars">
              ${members.map(renderMiniStatAvatar).join("")}
            </div>
          </div>
          <span>${count} 人</span>
        </div>
      `;
    })
    .join("");
}

function renderMiniStatAvatar(member) {
  const label = `${member.name} 头像`;
  if (member.avatar) {
    return `<img class="mini-stat-avatar" src="${member.avatar}" alt="${escapeHtml(label)}" title="${escapeHtml(member.name)}" loading="lazy" decoding="async" />`;
  }
  if (member.hasAvatar && API_ENABLED) {
    return `<img class="mini-stat-avatar" src="${getMemberAvatarAssetUrl(member)}" alt="${escapeHtml(label)}" title="${escapeHtml(member.name)}" loading="lazy" decoding="async" />`;
  }
  return `<span class="mini-stat-avatar fallback" title="${escapeHtml(member.name)}">${escapeHtml(member.name.slice(0, 1) || "?")}</span>`;
}

function formatMbtiLabel(mbti) {
  if (!mbti || mbti === "未填写") return escapeHtml(mbti || "未填写");
  const [icon, nickname] = MBTI_META[mbti] || ["✨", "神秘人格"];
  return `<span class="mbti-mini">${icon}</span>${escapeHtml(mbti)} <em>${escapeHtml(nickname)}</em>`;
}

function formatZodiacLabel(zodiac) {
  if (!zodiac || zodiac === "未填写") return escapeHtml(zodiac || "未填写");
  const icon = ZODIAC_META[zodiac] || "✨";
  const [element, elementIcon] = ZODIAC_ELEMENT_META[zodiac] || ["星象", "✨"];
  return `<span class="zodiac-mini">${icon}</span>${escapeHtml(zodiac)} <em>${elementIcon} ${escapeHtml(element)}</em>`;
}

function getMbtiClass(mbti) {
  const key = Object.keys(MBTI_GROUPS).find((group) => MBTI_GROUPS[group].includes(mbti));
  return key ? `mbti-row-${key}` : "";
}

function getZodiacClass(zodiac) {
  const [element] = ZODIAC_ELEMENT_META[zodiac] || [];
  return element ? `zodiac-row-${element}` : "";
}

function renderAvatar(member) {
  if (member.avatar) {
    return `<img class="member-avatar" src="${member.avatar}" alt="${escapeHtml(member.name)} 头像" loading="lazy" decoding="async" />`;
  }
  if (member.hasAvatar && API_ENABLED) {
    const src = getMemberAvatarAssetUrl(member);
    return `<img class="member-avatar" src="${src}" alt="${escapeHtml(member.name)} 头像" loading="lazy" decoding="async" />`;
  }
  return `<span class="member-avatar fallback ${member.hasAvatar ? "avatar-pending" : ""}" ${member.hasAvatar ? `data-member-avatar-id="${member.id}"` : ""}>${escapeHtml(member.name.slice(0, 1) || "?")}</span>`;
}

function renderMbti(mbti) {
  if (!mbti) return "-";
  const [icon, nickname] = MBTI_META[mbti] || ["✨", "神秘人格"];
  return `<span class="personality-pill"><b class="mbti-cartoon">${icon}</b><span>${escapeHtml(mbti)} ${escapeHtml(nickname)}</span></span>`;
}

function renderZodiac(zodiac) {
  if (!zodiac) return "-";
  return `<span class="zodiac-pill"><b>${ZODIAC_META[zodiac] || "✨"}</b><span>${escapeHtml(zodiac)}</span></span>`;
}

function renderMemberRankRow(index, member, value, label) {
  return `
    <div class="rank-row">
      <span>${index + 1}</span>
      <div class="rank-member">${renderAvatar(member)}<strong>${escapeHtml(member.name)}</strong></div>
      <em>${escapeHtml(label)} ${escapeHtml(value)}</em>
    </div>
  `;
}

function scheduleVisibleMediaHydration() {
  const run = () => {
    hydrateVisibleMemberAvatars();
    scheduleAvatarPrefetch();
    if (activeView === "activities") scheduleActivityQrHydration();
  };
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(run, { timeout: 700 });
  } else {
    requestAnimationFrame(run);
  }
}

function getMemberAvatarAssetUrl(member) {
  const version = member.updatedAt || member.createdAt || "avatar";
  return apiAssetUrl(`/members/${encodeURIComponent(member.id)}/avatar-file`, version);
}

function scheduleAvatarPrefetch() {
  if (!API_ENABLED || avatarPrefetchRunning || avatarPrefetchScheduled) return;
  const pending = state.members
    .filter((member) => member.hasAvatar && !member.avatar)
    .map((member) => ({
      key: `${member.id}:${member.updatedAt || member.createdAt || "avatar"}`,
      url: getMemberAvatarAssetUrl(member)
    }))
    .filter((item) => !prefetchedAvatarVersions.has(item.key));
  if (!pending.length) return;
  avatarPrefetchScheduled = true;
  const run = () => {
    avatarPrefetchScheduled = false;
    prefetchAvatarAssets(pending);
  };
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(run, { timeout: 1500 });
  } else {
    window.setTimeout(run, 400);
  }
}

async function prefetchAvatarAssets(items) {
  if (avatarPrefetchRunning) return;
  avatarPrefetchRunning = true;
  items.forEach((item) => prefetchedAvatarVersions.add(item.key));
  let nextIndex = 0;
  const worker = async () => {
    while (nextIndex < items.length) {
      const item = items[nextIndex++];
      try {
        const response = await fetch(item.url, { cache: "force-cache" });
        if (response.ok) await response.arrayBuffer();
      } catch (error) {
        prefetchedAvatarVersions.delete(item.key);
        console.warn("Avatar prefetch failed.", error);
      }
    }
  };
  try {
    await Promise.all(Array.from({ length: Math.min(3, items.length) }, worker));
  } finally {
    avatarPrefetchRunning = false;
  }
}

function hydrateVisibleMemberAvatars() {
  const nodes = [...document.querySelectorAll("[data-member-avatar-id]")].slice(0, 24);
  const uniqueIds = [...new Set(nodes.map((node) => node.dataset.memberAvatarId).filter(Boolean))].slice(0, 8);
  uniqueIds.forEach((memberId) => {
    ensureMemberAvatar(memberId)
      .then((avatar) => {
        if (!avatar) return;
        document.querySelectorAll(`[data-member-avatar-id="${cssEscape(memberId)}"]`).forEach((node) => {
          const member = state.members.find((item) => item.id === memberId);
          if (!node.isConnected || !member) return;
          const image = document.createElement("img");
          image.className = "member-avatar";
          image.src = avatar;
          image.alt = `${member.name} 头像`;
          image.loading = "lazy";
          image.decoding = "async";
          node.replaceWith(image);
        });
      })
      .catch((error) => console.warn("Avatar load failed.", error));
  });
}

function cssEscape(value) {
  if (window.CSS?.escape) return window.CSS.escape(value);
  return String(value).replace(/"/g, '\\"');
}

async function ensureMemberAvatar(memberId) {
  const member = state.members.find((item) => item.id === memberId);
  if (!member) return "";
  if (member.avatar) return member.avatar;
  if (!member.hasAvatar || !API_ENABLED) return "";
  const avatar = await loadApiMemberAvatar(memberId);
  if (!avatar) return "";
  member.avatar = avatar;
  member.hasAvatar = true;
  return avatar;
}

function scheduleActivityQrHydration() {
  const run = async () => {
    els.activityBoard.querySelectorAll("img[data-qr-image-id]").forEach((image) => {
      if (image.src) return;
      hydrateActivityQrImage(image);
    });
  };
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(run, { timeout: 600 });
  } else {
    requestAnimationFrame(run);
  }
}

async function hydrateActivityQrImage(image) {
  const activity = state.activities.find((item) => item.id === image.dataset.qrImageId);
  if (!activity?.hasQrImage && !activity?.qrImage) return;
  const qrImage = await ensureActivityQrImage(activity.id).catch((error) => {
    console.warn("QR image load failed.", error);
    return "";
  });
  if (qrImage && image.isConnected) image.src = qrImage;
}

async function ensureActivityQrImage(activityId) {
  const activity = state.activities.find((item) => item.id === activityId);
  if (!activity) return "";
  if (activity.qrImage) return activity.qrImage;
  if (!API_ENABLED) return "";
  const qrImage = await loadApiActivityQr(activityId);
  if (!qrImage) return "";
  activity.qrImage = qrImage;
  activity.hasQrImage = true;
  return qrImage;
}

function renderActivityCard(activity, collapsed = false) {
  const isFixed = Boolean(activity.isFixed);
  const joined = activity.participantIds.length;
  const attendedIds = getAttendedIds(activity);
  const percent = Math.min(100, Math.round((joined / activity.capacity) * 100));
  const participantMembers = activity.participantIds
    .map(getMember)
    .filter(Boolean)
    .sort((a, b) => Number(b.id === activity.ownerId) - Number(a.id === activity.ownerId));
  const absentMembers = isFixed ? [] : activity.absentIds.map(getMember).filter(Boolean);
  const hasQrImage = Boolean(activity.qrImage || activity.hasQrImage);
  const cardHead = `
      <div class="card-head ${collapsed ? "activity-summary-head" : ""}">
        <h4 class="activity-title">${escapeHtml(activity.title)}</h4>
        <span class="badge ${activity.status}">${statusText(activity.status)}</span>
      </div>`;
  const cardBody = `
      <div class="meta">
        <span>${isFixed ? "固定活动" : formatFullDate(activity.date)}</span>
        <span>${activity.type ? `${escapeHtml(activity.type)} · ` : ""}${escapeHtml(activity.location)} · 发起人：${escapeHtml(getMemberName(activity.ownerId))}</span>
        <span>${joined}/${activity.capacity} 人报名${isFixed ? "" : `，${attendedIds.length} 人到场，${activity.absentIds.length} 人鸽子`}</span>
      </div>
      <div class="progress" aria-label="报名进度"><span style="width:${percent}%"></span></div>
      <p class="meta">${escapeHtml(activity.description || "暂无说明")}</p>
      <div class="activity-people-zone ${hasQrImage ? "has-qr" : ""}">
        ${hasQrImage ? `
          <figure class="activity-qr-card">
            <button class="qr-thumb-button" type="button" data-qr-activity="${activity.id}" aria-label="放大查看 ${escapeHtml(activity.title)} 活动群二维码">
              <img class="qr-image" data-qr-image-id="${activity.id}" alt="${escapeHtml(activity.title)} 活动群二维码" loading="lazy" decoding="async" fetchpriority="low" />
            </button>
            <figcaption>活动群二维码</figcaption>
          </figure>
        ` : ""}
        <div class="participant-preview">${participantMembers.length ? participantMembers.map((member) => renderMemberChip(member, member.id === activity.ownerId)).join("") : "<span>暂无报名群友</span>"}</div>
      </div>
      ${absentMembers.length ? `<div class="pigeon-list"><strong>🕊️ 鸽子：</strong>${absentMembers.map((member) => `<span>${escapeHtml(member.name)}</span>`).join("")}</div>` : ""}
      <div class="card-actions">
        <button class="secondary-btn" data-manage-members="${activity.id}">!参加活动点这里!</button>
        <button class="ghost-btn" data-edit="${activity.id}">发起人编辑活动</button>
        ${isAdmin ? `<button class="danger-btn" data-delete-activity="${activity.id}">删除</button>` : ""}
      </div>
  `;
  if (collapsed) {
    return `
      <details class="activity-card activity-card-collapsible">
        <summary>${cardHead}</summary>
        <div class="activity-card-body">${cardBody}</div>
      </details>
    `;
  }
  return `
    <article class="activity-card">
      ${cardHead}
      ${cardBody}
    </article>
  `;
}

function renderMemberChip(member, isOwner = false) {
  return `<span class="member-chip with-avatar ${isOwner ? "owner-chip" : ""}">${renderAvatar(member)}<span class="member-chip-name">${escapeHtml(member.name)}</span></span>`;
}

function openActivityDialog(activityId = "") {
  renderMemberSelects();
  els.activityForm.reset();
  els.qrFileInput.value = "";
  editParticipantIds = new Set();
  editPigeonIds = new Set();
  editManualParticipantIds = new Set();
  autoOwnerParticipantIds = new Set();

  const activity = state.activities.find((item) => item.id === activityId);
  activityFormInitialData = activity ? JSON.parse(JSON.stringify(activity)) : null;
  els.activityForm.dataset.mode = activity ? "edit" : "create";
  els.activityDialogTitle.textContent = activity ? "编辑活动" : "新建活动";

  if (activity) {
    els.activityForm.elements.id.value = activity.id;
    els.activityForm.elements.title.value = activity.title;
    els.activityForm.elements.type.value = activity.type || "";
    els.activityForm.elements.isFixed.checked = Boolean(activity.isFixed);
    els.activityForm.elements.date.value = activity.isFixed ? "" : toDateTimeInput(activity.date);
    els.activityForm.elements.location.value = activity.location;
    els.activityForm.elements.ownerId.value = activity.ownerId;
    els.activityForm.elements.capacity.value = activity.capacity;
    els.activityForm.elements.status.value = activity.status;
    els.activityForm.elements.qrImage.value = activity.qrImage || "";
    els.activityForm.elements.description.value = activity.description || "";
    editParticipantIds = new Set(activity.participantIds);
    editManualParticipantIds = new Set(activity.participantIds);
    syncOwnerParticipant();
    editPigeonIds = new Set(activity.absentIds.filter((id) => editParticipantIds.has(id)));
    renderQrPreview(activity.qrImage || "");
    if (!activity.qrImage && activity.hasQrImage) {
      ensureActivityQrImage(activity.id)
        .then((qrImage) => {
          if (els.activityForm.elements.id.value !== activity.id || !qrImage) return;
          els.activityForm.elements.qrImage.value = qrImage;
          renderQrPreview(qrImage);
        })
        .catch((error) => console.warn("QR preview load failed.", error));
    }
  } else {
    els.activityForm.elements.id.value = "";
    els.activityForm.elements.type.value = "";
    els.activityForm.elements.isFixed.checked = false;
    els.activityForm.elements.date.value = toDateTimeInput(todayAt(19, 30));
    els.activityForm.elements.capacity.value = 8;
    const firstMember = getMembersByCreatedTime()[0];
    if (firstMember) els.activityForm.elements.ownerId.value = firstMember.id;
    syncOwnerParticipant();
    renderQrPreview("");
  }

  renderOwnerPicker();
  syncFixedActivityForm();
  renderEditMemberPickers();
  els.activityDialog.showModal();
}

function openParticipantDialog(activityId) {
  renderMemberSelects();
  const activity = state.activities.find((item) => item.id === activityId);
  if (!activity) return;

  els.participantForm.reset();
  els.participantForm.elements.activityId.value = activity.id;
  els.participantDialogTitle.textContent = activity.title;
  quickSelectedMemberIds = new Set(activity.participantIds);
  renderQuickParticipantList();
  els.participantDialog.showModal();
}

function openMemberDialog(memberId = "") {
  els.memberForm.reset();
  els.memberForm.dataset.avatarCleared = "false";
  const member = state.members.find((item) => item.id === memberId);
  memberFormInitialData = member ? JSON.parse(JSON.stringify(member)) : null;
  els.memberDialogTitle.textContent = member ? "编辑群友" : "添加群友";
  els.memberForm.elements.id.value = member?.id || "";
  els.memberForm.elements.name.value = member?.name || (!member ? WECHAT_PROFILE.nickname : "");
  els.memberForm.elements.tags.value = member?.tags?.join(",") || "";
  els.memberForm.elements.mbti.value = member?.mbti || "";
  els.memberForm.elements.zodiac.value = member?.zodiac || "";
  els.memberForm.elements.hasParticipated.value = member?.hasParticipated ? "true" : "false";
  els.memberForm.elements.hasParticipated.disabled = !isAdmin;
  els.memberForm.elements.avatar.value = member?.avatar || (!member ? WECHAT_PROFILE.avatar : "");
  els.avatarFileInput.value = "";
  const previewAvatar = member?.avatar
    || (member?.hasAvatar && API_ENABLED ? getMemberAvatarAssetUrl(member) : "")
    || (!member ? WECHAT_PROFILE.avatar : "");
  renderAvatarPreview(previewAvatar);
  els.memberForm.elements.note.value = member?.note || "";
  els.memberDialog.showModal();
}

function openMemberDetailDialog(memberId) {
  const member = state.members.find((item) => item.id === memberId);
  if (!member) return;
  const stats = getMemberStats(member.id);
  els.memberDetailContent.innerHTML = `
    <div class="member-detail-head">
      ${renderAvatar(member)}
      <div>
        <strong>${escapeHtml(member.name)}</strong>
        <div class="tag-list">${member.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("") || "-"}</div>
      </div>
    </div>
    <dl class="member-detail-grid">
      <div><dt>到场次数</dt><dd>${stats.attended}</dd></div>
      <div><dt>鸽子次数</dt><dd>${stats.pigeons}</dd></div>
      <div><dt>参加过活动</dt><dd>${member.hasParticipated ? "是" : "否"}</dd></div>
      <div><dt>最近到场</dt><dd>${stats.lastDate ? formatDateOnly(stats.lastDate) : "-"}</dd></div>
      <div><dt>MBTI</dt><dd>${renderMbti(member.mbti)}</dd></div>
      <div><dt>星座</dt><dd>${renderZodiac(member.zodiac)}</dd></div>
      <div class="wide"><dt>备注</dt><dd>${escapeHtml(member.note || "-")}</dd></div>
    </dl>
  `;
  els.memberDetailDialog.showModal();
}

async function openQrLightbox(activityId) {
  const activity = state.activities.find((item) => item.id === activityId);
  if (!activity?.hasQrImage && !activity?.qrImage) return;
  const qrImage = await ensureActivityQrImage(activityId);
  if (!qrImage) return;
  els.qrLightboxTitle.textContent = `${activity.title} · 活动群二维码`;
  els.qrLightboxImage.src = qrImage;
  els.qrLightboxDialog.showModal();
}

function renderQuickParticipantList() {
  const members = getMembersByCreatedTime();
  const activity = state.activities.find((item) => item.id === els.participantForm.elements.activityId.value);
  const capacity = Number(activity?.capacity || 0);
  const isFull = capacity > 0 && quickSelectedMemberIds.size >= capacity;
  els.quickParticipantList.innerHTML = members
    .filter((member) => matchesPickerSearch(member, els.quickParticipantSearch.value))
    .map((member) => {
      const selected = quickSelectedMemberIds.has(member.id);
      return `
        <button class="quick-member ${selected ? "selected" : ""}" type="button" data-quick-member-id="${member.id}" aria-pressed="${selected}" ${isFull && !selected ? "disabled" : ""}>
          <span class="quick-member-main">${renderAvatar(member)}<em>${escapeHtml(member.name)}</em></span>
          <strong aria-hidden="true">✓</strong>
        </button>
      `;
    })
    .join("") || emptyState(els.quickParticipantSearch.value.trim() ? "没有匹配的群友" : "请先添加群友");
}

function matchesPickerSearch(member, query) {
  return member.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
}

function renderEditMemberPickers() {
  syncOwnerParticipant();
  const isFixed = els.activityForm.elements.isFixed.checked;
  editPigeonIds = new Set([...editPigeonIds].filter((id) => editParticipantIds.has(id)));
  if (isFixed) editPigeonIds.clear();
  const members = getMembersByCreatedTime();

  els.editParticipantList.innerHTML = members
    .filter((member) => matchesPickerSearch(member, els.editParticipantSearch.value))
    .map((member) => renderMemberToggle(member, editParticipantIds.has(member.id), "edit-participant-id"))
    .join("") || emptyState(els.editParticipantSearch.value.trim() ? "没有匹配的群友" : "请先添加群友");

  const participantMembers = members.filter((member) => editParticipantIds.has(member.id));
  els.editPigeonList.innerHTML = participantMembers
    .map((member) => renderMemberToggle(member, editPigeonIds.has(member.id), "edit-pigeon-id"))
    .join("") || emptyState("请先选择报名群友");
}

function syncOwnerParticipant(options = {}) {
  const ownerId = els.activityForm.elements.ownerId.value;
  if (!ownerId) return;

  autoOwnerParticipantIds.forEach((id) => {
    if (id !== ownerId && !editManualParticipantIds.has(id)) {
      editParticipantIds.delete(id);
      editPigeonIds.delete(id);
    }
  });
  autoOwnerParticipantIds.clear();

  editParticipantIds.add(ownerId);
  if (!editManualParticipantIds.has(ownerId)) {
    autoOwnerParticipantIds.add(ownerId);
  }
}

function renderMemberToggle(member, selected, dataName, disabled = false) {
  const isParticipantPicker = dataName === "edit-participant-id";
  const pickerFull = isParticipantPicker && !selected && editParticipantIds.size >= getActivityFormCapacity();
  return `
    <button class="quick-member ${selected ? "selected" : ""}" type="button" data-${dataName}="${member.id}" aria-pressed="${selected}" ${disabled || pickerFull ? "disabled" : ""}>
      <span class="quick-member-main">${renderAvatar(member)}<em>${escapeHtml(member.name)}</em></span>
      <strong aria-hidden="true">✓</strong>
    </button>
  `;
}

function getActivityFormCapacity() {
  const capacity = Number(els.activityForm.elements.capacity.value || 0);
  return Number.isFinite(capacity) && capacity > 0 ? capacity : 1;
}

function syncFixedActivityForm() {
  const isFixed = els.activityForm.elements.isFixed.checked;
  const isCreateMode = els.activityForm.dataset.mode !== "edit";
  const isExpired = els.activityForm.elements.status.value === "expired";
  const canEditPigeons = !isFixed && !isCreateMode && (isAdmin || isExpired);
  els.activityForm.elements.date.required = !isFixed;
  els.activityDateField.classList.toggle("is-hidden", isFixed);
  els.editParticipantField.classList.toggle("is-hidden", isCreateMode);
  els.editPigeonField.classList.toggle("is-hidden", !canEditPigeons);
  if (!canEditPigeons) editPigeonIds.clear();
  renderEditMemberPickers();
}

async function deleteActivity(activityId) {
  if (isBusy()) return;
  const activity = state.activities.find((item) => item.id === activityId);
  if (!activity) return;
  if (!confirm(`确定删除活动「${activity.title}」吗？`)) return;
  const previousState = JSON.stringify(state);
  state.activities = state.activities.filter((item) => item.id !== activityId);
  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        await deleteApiActivity(activityId);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
        queueBackgroundRefresh("delete");
      } else {
        await persist({ throwOnError: true });
      }
      render();
      showToast("活动已删除");
    });
  } catch {
    state = normalizeState(JSON.parse(previousState));
    render();
    showToast("服务器保存失败，活动未删除成功");
  }
}

async function deleteDailyFortune(fortuneId) {
  if (!isAdmin || isBusy()) return;
  const entry = state.dailyFortunes.find((item) => item.id === fortuneId);
  if (!entry) return;
  if (!confirm(`确定删除「${entry.nickname}」今天的玄学榜记录吗？删除后可以重新抽取。`)) return;
  const previousState = JSON.stringify(state);
  state.dailyFortunes = state.dailyFortunes.filter((item) => item.id !== fortuneId);
  if (fortuneCurrentEntry?.id === fortuneId) fortuneCurrentEntry = null;
  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        await deleteApiDailyFortune(fortuneId);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
        queueBackgroundRefresh("delete-fortune");
      } else {
        await persist({ throwOnError: true });
      }
      renderFortune();
      showToast("玄学榜记录已删除，可以重新抽取");
    });
  } catch {
    state = normalizeState(JSON.parse(previousState));
    renderFortune();
    showToast("服务器保存失败，玄学榜记录未删除");
  }
}

async function deleteMember(memberId) {
  if (isBusy()) return;
  const member = state.members.find((item) => item.id === memberId);
  if (!member) return;
  if (!confirm(`确定删除群友「${member.name}」吗？相关报名和鸽子记录也会移除。`)) return;
  const previousState = JSON.stringify(state);

  state.members = state.members.filter((item) => item.id !== memberId);
  const fallbackOwnerId = state.members[0]?.id || "";
  state.activities = state.activities.map((activity) => ({
    ...activity,
    ownerId: activity.ownerId === memberId ? fallbackOwnerId : activity.ownerId,
    participantIds: activity.participantIds.filter((id) => id !== memberId),
    absentIds: activity.absentIds.filter((id) => id !== memberId),
    autoAbsentIds: activity.autoAbsentIds.filter((id) => id !== memberId),
    participantJoinedAt: Object.fromEntries(
      Object.entries(activity.participantJoinedAt || {}).filter(([id]) => id !== memberId)
    )
  }));
  state.groupCps = state.groupCps.filter((cp) => !cp.memberIds.includes(memberId));
  state.scoreGames = normalizeScoreGames(state.scoreGames, state.members);
  try {
    await withBusy(async () => {
      if (API_ENABLED) {
        await deleteApiMember(memberId);
        queueBackgroundRefresh("delete");
      } else {
        await persist({ throwOnError: true });
      }
      render();
      showToast("群友已删除");
    });
  } catch {
    state = normalizeState(JSON.parse(previousState));
    render();
    showToast("服务器保存失败，群友未删除成功");
  }
}

function refreshExpiredActivities() {
  const changedActivities = [];
  state.activities.forEach((activity) => {
    const nextStatus = normalizeStatus(activity.status, activity.participantIds.length, activity.capacity, activity.date, activity.isFixed);
    if (activity.status !== nextStatus) {
      activity.status = nextStatus;
      changedActivities.push(activity);
    }
  });
  if (!changedActivities.length) return;
  if (!API_ENABLED) {
    persist();
    return;
  }
  Promise.all(changedActivities.map((activity) => saveApiActivity(activity, ["status"])))
    .then((savedActivities) => {
      savedActivities.forEach(upsertLocalActivity);
      queueBackgroundRefresh("expire-status");
    })
    .catch((error) => {
      console.warn("Activity expiration update failed.", error);
      queueBackgroundRefresh("expire-status-failed");
    });
}

function countAttendedInRange(start, end) {
  return state.activities
    .filter((activity) => {
      if (activity.isFixed) return false;
      const date = new Date(activity.date);
      return date >= start && date <= end;
    })
    .reduce((sum, activity) => sum + getAttendedIds(activity).length, 0);
}

function getMemberStats(memberId, options = {}) {
  const member = getMember(memberId);
  const attended = state.activities
    .filter((activity) => !options.qualifiedOnly || isQualifiedRankingActivity(activity))
    .filter((activity) => getAttendedIds(activity).includes(memberId))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const attendedCount = options.includeManualParticipation && member?.hasParticipated
    ? Math.max(attended.length, 1)
    : attended.length;
  const pigeons = state.activities.filter((activity) => !activity.isFixed && activity.absentIds.includes(memberId));
  return {
    attended: attendedCount,
    pigeons: pigeons.length,
    lastDate: attended[0]?.date || ""
  };
}

function isQualifiedRankingActivity(activity) {
  return Array.isArray(activity.participantIds) && activity.participantIds.length >= 2;
}

function isOwnerRankingActivity(activity) {
  return activity.status !== "draft" && Array.isArray(activity.participantIds) && activity.participantIds.length >= 2;
}

function isInvalidActivity(activity) {
  return !activity.isFixed && activity.status === "expired" && activity.participantIds.length <= 2;
}

function getAttendedIds(activity) {
  if (activity.isFixed) return activity.participantIds;
  return activity.participantIds.filter((id) => !activity.absentIds.includes(id));
}

function getNames(ids) {
  return ids.map(getMemberName).filter(Boolean);
}

function getMemberName(memberId) {
  return getMember(memberId)?.name || "未指定";
}

function getMember(memberId) {
  return state.members.find((member) => member.id === memberId);
}

function getMemberCreatedTime(member) {
  const time = new Date(member.createdAt || "").getTime();
  return Number.isFinite(time) ? time : Number.MAX_SAFE_INTEGER;
}

function getMembersByCreatedTime() {
  return [...state.members].sort((a, b) => getMemberCreatedTime(a) - getMemberCreatedTime(b) || a.name.localeCompare(b.name, "zh-CN"));
}

function getFilteredActivities() {
  if (!searchTerm) return [...state.activities];
  return state.activities.filter((activity) =>
    [
      activity.title,
      activity.type,
      activity.location,
      getMemberName(activity.ownerId),
      activity.description,
      getNames(activity.participantIds).join(" "),
      getNames(activity.absentIds).join(" ")
    ]
      .join(" ")
      .toLowerCase()
      .includes(searchTerm)
  );
}

function getActivityTime(activity) {
  if (activity.isFixed || !activity.date) return Number.MAX_SAFE_INTEGER;
  const time = new Date(activity.date).getTime();
  return Number.isFinite(time) ? time : Number.MAX_SAFE_INTEGER;
}

function normalizeStatus(status, joined, capacity, dateValue = "", isFixed = false) {
  if (status === "draft") return "draft";
  if (!isFixed && dateValue && new Date(dateValue) < new Date()) return "expired";
  if (joined >= capacity) return "full";
  return status === "expired" ? "expired" : "open";
}

async function loadState() {
  if (API_ENABLED) {
    try {
      const localState = loadLocalState();
      const apiState = await loadApiState();
      const normalizedApiState = normalizeState(apiState);
      const mergedState = mergeStatePreservingLoadedQr(localState, normalizedApiState);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(mergedState));
      window.setTimeout(() => recoverMissingServerAvatars(normalizedApiState, mergedState), 500);
      return mergedState;
    } catch (error) {
      console.warn("API data unavailable.", error);
      showToast("服务器数据读取失败，请刷新后重试");
      return normalizeState({ members: [], activities: [] });
    }
  }

  if (CLOUD_ENABLED) {
    try {
      const cloudState = await loadCloudState();
      if (cloudState) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cloudState));
        return normalizeState(cloudState);
      }

      const localState = loadLocalState();
      await saveCloudState(localState);
      return localState;
    } catch (error) {
      console.warn("Cloud data unavailable, using local data.", error);
      showToast("共享数据暂不可用，已切换本地数据");
    }
  }

  return loadLocalState();
}

async function recoverMissingServerAvatars(serverState, clientState) {
  if (!API_ENABLED || sessionStorage.getItem("avatar-recovery-attempted") === "1") return;
  sessionStorage.setItem("avatar-recovery-attempted", "1");
  const serverMembers = new Map(serverState.members.map((member) => [member.id, member]));
  const candidates = clientState.members.filter((member) => !serverMembers.get(member.id)?.hasAvatar);
  if (!candidates.length) return;

  let recovered = 0;
  let nextIndex = 0;
  const worker = async () => {
    while (nextIndex < candidates.length) {
      const member = candidates[nextIndex++];
      const serverMember = serverMembers.get(member.id);
      if (!serverMember) continue;
      let avatar = member.avatar || "";
      if (!avatar) {
        avatar = await recoverAvatarFromHttpCache(serverMember);
      }
      if (!avatar) continue;
      try {
        await saveApiMember({ id: member.id, avatar }, ["avatar"]);
        recovered += 1;
      } catch (error) {
        console.warn(`Cached avatar recovery failed for ${member.id}.`, error);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, candidates.length) }, worker));
  if (recovered) {
    showToast(`已从本机缓存恢复 ${recovered} 张头像`);
    await refreshApiState({ silent: true, force: true });
  }
}

async function recoverAvatarFromHttpCache(member) {
  try {
    const response = await fetch(getMemberAvatarAssetUrl(member), { cache: "force-cache" });
    if (!response.ok || !String(response.headers.get("Content-Type") || "").startsWith("image/")) return "";
    return await blobToDataUrl(await response.blob());
  } catch {
    return "";
  }
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function loadLocalState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) return normalizeState(JSON.parse(saved));

  for (const key of LEGACY_KEYS) {
    const legacy = localStorage.getItem(key);
    if (legacy) {
      const migrated = normalizeState(JSON.parse(legacy));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
  }

  return normalizeState(seedData);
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
    const absentIds = isFixed ? [] : Array.isArray(activity.absentIds)
      ? uniqueIds(activity.absentIds).filter((id) => members.some((member) => member.id === id))
      : [];
    const autoAbsentIds = isFixed ? [] : Array.isArray(activity.autoAbsentIds)
      ? uniqueIds(activity.autoAbsentIds).filter((id) => members.some((member) => member.id === id))
      : [];
    const participantJoinedAt = activity.participantJoinedAt && typeof activity.participantJoinedAt === "object"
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
      ownerId: activity.ownerId || members.find((member) => member.name === activity.owner)?.id || fallbackOwner,
      capacity: Number(activity.capacity || 20),
      participantIds,
      absentIds,
      autoAbsentIds,
      participantJoinedAt,
      qrImage: activity.qrImage || activity.qrCode || "",
      hasQrImage: Boolean(activity.hasQrImage || activity.qrImage || activity.qrCode),
      status: normalizeStatus(activity.status || "open", participantIds.length, Number(activity.capacity || 20), dateValue, isFixed),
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

function normalizeDailyFortunes(input, members = []) {
  const memberIds = new Set(members.map((member) => member.id));
  return Array.isArray(input)
    ? input
      .map((entry) => ({
        id: String(entry.id || createId("fortune")),
        dateKey: String(entry.dateKey || ""),
        memberId: String(entry.memberId || ""),
        nickname: String(entry.nickname || ""),
        guardianId: GUARDIAN_META[entry.guardianId] ? entry.guardianId : "pikachu",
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
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !member || !GUARDIAN_META[guardianId] || claimed.has(uniqueKey)) return null;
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

function normalizeGroupCps(input, members = []) {
  const validIds = new Set(members.map((member) => member.id));
  const claimedVoterIds = new Set();
  return Array.isArray(input)
    ? input
      .map((cp) => {
        const memberIds = Array.isArray(cp.memberIds) ? uniqueIds(cp.memberIds).filter((id) => validIds.has(id)).slice(0, 2) : [];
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
          : Array.from({ length: Math.max(SCORE_MIN_PLAYERS, Math.min(SCORE_MAX_PLAYERS, Math.trunc(Number(raw.playerCount || 0)))) }, (_, index) => `p${index + 1}`);
        const rawScores = raw.scores && typeof raw.scores === "object" ? raw.scores : {};
        const rawNames = raw.playerNames && typeof raw.playerNames === "object" ? raw.playerNames : {};
        const playerNames = Object.fromEntries(memberIds.map((id, index) => [
          id,
          String(rawNames[id] || memberNameById.get(id) || `${index + 1}号玩家`).trim().slice(0, 20) || `${index + 1}号玩家`
        ]));
        const scores = Object.fromEntries(memberIds.map((id) => {
          const score = Math.round(Number(rawScores[id] ?? SCORE_INITIAL_POINTS) / 10) * 10;
          return [id, Math.max(-999999, Math.min(999999, Number.isFinite(score) ? score : SCORE_INITIAL_POINTS))];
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

function normalizeFoodWheel(input) {
  const raw = input && typeof input === "object" ? input : {};
  const defaults = [
    { id: "food-hotpot", name: "火锅", note: "热气腾腾" },
    { id: "food-bbq", name: "烤肉", note: "滋滋冒油" },
    { id: "food-noodle", name: "面馆", note: "一碗稳住" },
    { id: "food-sushi", name: "寿司", note: "清爽开吃" },
    { id: "food-burger", name: "汉堡", note: "快乐加倍" },
    { id: "food-rice", name: "盖饭", note: "干饭本饭" }
  ];
  const sourceFoods = Array.isArray(raw.foods) ? raw.foods : defaults;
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
  return FOOD_CATEGORIES.some((item) => item.value === category) ? category : "meal";
}

function getFoodCategoryLabel(category) {
  return FOOD_CATEGORIES.find((item) => item.value === normalizeFoodCategory(category))?.label || "正餐";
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

function mergeStatePreservingLoadedQr(previous, next) {
  const qrById = new Map((previous.activities || [])
    .filter((activity) => activity.qrImage)
    .map((activity) => [activity.id, activity.qrImage]));
  const avatarById = new Map((previous.members || [])
    .filter((member) => member.avatar)
    .map((member) => [member.id, member.avatar]));
  return {
    ...next,
    members: next.members.map((member) => {
      const avatar = member.avatar || avatarById.get(member.id) || "";
      return {
        ...member,
        avatar,
        hasAvatar: Boolean(member.hasAvatar || avatar)
      };
    }),
    activities: next.activities.map((activity) => {
      const qrImage = activity.qrImage || qrById.get(activity.id) || "";
      return {
        ...activity,
        qrImage,
        hasQrImage: Boolean(activity.hasQrImage || qrImage)
      };
    })
  };
}

function legacyCreatedAt(index) {
  return new Date(Date.UTC(2026, 5, 13, 0, 0, index)).toISOString();
}

function normalizeMemberCreatedAt(value, index) {
  const raw = String(value || "");
  if (!raw || raw.startsWith("2020-01-01")) return legacyCreatedAt(index);
  return raw;
}

function displayMemberCreatedAt(value) {
  const raw = String(value || "");
  if (raw.startsWith("2020-01-01")) return "2026-06-13T00:00:00.000Z";
  return raw;
}

async function persist(options = {}) {
  const snapshot = normalizeState(JSON.parse(JSON.stringify(state)));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  if (API_ENABLED) {
    const saveJob = persistQueue.catch(() => {}).then(async () => {
      await saveApiState(snapshot);
    });
    persistQueue = saveJob;
    try {
      await saveJob;
    } catch (error) {
      console.warn("API save failed.", error);
      showToast("服务器保存失败，请检查网络后重试");
      if (options.throwOnError) throw error;
    }
    return;
  }

  if (CLOUD_ENABLED) {
    try {
      await saveCloudState(snapshot);
    } catch (error) {
      console.warn("Cloud save failed.", error);
      showToast("共享数据保存失败，已先保存在本地");
      if (options.throwOnError) throw error;
    }
  }
}

async function loadApiState(options = {}) {
  const headers = { "Cache-Control": "no-cache" };
  if (apiStateVersion && !options.force) headers["If-None-Match"] = apiStateVersion;
  const response = await fetch(apiUrl("/state?lite=1"), {
    cache: "no-store",
    headers
  });
  if (response.status === 304) return null;
  if (!response.ok) throw new Error(`API load failed: ${response.status}`);
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  return await response.json();
}

async function refreshApiState(options = {}) {
  if (!API_ENABLED) return;
  if (document.querySelector("dialog[open]") && !options.force) return;
  const minInterval = Number(options.minInterval || 0);
  if (minInterval && Date.now() - lastApiRefreshAt < minInterval) return;
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
  try {
    const loadedState = await loadApiState({ force: options.force });
    if (!loadedState) {
      lastApiRefreshAt = Date.now();
      return;
    }
    const apiState = normalizeState(loadedState);
    state = mergeStatePreservingLoadedQr(state, apiState);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    lastApiRefreshAt = Date.now();
    renderDataDependents();
  } catch (error) {
    console.warn("API refresh failed.", error);
    if (!options.silent) showToast("服务器数据刷新失败，请稍后重试");
  } finally {
    refreshInFlight = null;
  }
  })();
  return refreshInFlight;
}

function queueBackgroundRefresh(reason = "background") {
  if (!API_ENABLED) return;
  window.setTimeout(() => {
    refreshApiState({ silent: true, force: true, reason }).catch((error) => {
      console.warn("Background refresh failed.", error);
    });
  }, 80);
}

async function saveApiState(data) {
  const response = await fetch(apiUrl("/state"), {
    method: "PUT",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    },
    body: JSON.stringify(normalizeState(data))
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`API save failed: ${response.status} ${detail}`);
  }
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
}

async function saveApiMember(member, changedFields = null) {
  const response = await fetch(apiUrl("/members"), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    },
    body: JSON.stringify({ member, changedFields })
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.error === "Member name already exists" ? "群友已存在，本次没有重复添加" : `群友保存失败：${response.status}`);
  }
  const data = await response.json();
  return data.member;
}

async function saveApiActivity(activity, changedFields = null) {
  const response = await fetch(apiUrl("/activities"), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    },
    body: JSON.stringify({ activity, changedFields })
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.error || `活动保存失败：${response.status}`);
  }
  const data = await response.json();
  return data.activity;
}

async function saveApiGroupCp(cp) {
  const response = await fetch(apiUrl("/group-cps"), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    },
    body: JSON.stringify({ cp })
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.error || `CP 保存失败：${response.status}`);
  }
  const data = await response.json();
  return data.cp;
}

async function drawApiDailyGuardian(nickname) {
  const response = await fetch(apiUrl("/fortune/draw"), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache"
    },
    body: JSON.stringify({ nickname })
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || `守护兽抽取失败：${response.status}`);
  return data.entry;
}

async function prayApiDailyWord(nickname) {
  const response = await fetch(apiUrl("/fortune/pray"), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache"
    },
    body: JSON.stringify({ nickname })
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || `幸运词生成失败：${response.status}`);
  return data.entry;
}

async function saveApiGroupCpVote(cpId, memberId) {
  const response = await fetch(apiUrl("/group-cps/vote"), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache"
    },
    body: JSON.stringify({ cpId, memberId })
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.error || `CP 投票失败：${response.status}`);
  }
  const data = await response.json();
  return data.cp;
}

async function saveApiScoreGame(payload) {
  const response = await fetch(apiUrl("/score-games"), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    },
    body: JSON.stringify(payload)
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `计分局创建失败：${response.status}`);
  }
  return data.scoreGame;
}

async function adjustApiScoreGame(gameId, memberId, delta) {
  const response = await fetch(apiUrl(`/score-games/${encodeURIComponent(gameId)}/adjust`), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    },
    body: JSON.stringify({ memberId, delta })
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `计分保存失败：${response.status}`);
  }
  return data.scoreGame;
}

async function resetApiScoreGame(gameId) {
  const response = await fetch(apiUrl(`/score-games/${encodeURIComponent(gameId)}/reset`), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    }
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `计分重置失败：${response.status}`);
  }
  return data.scoreGame;
}

async function nextApiScoreBlind(gameId) {
  const response = await fetch(apiUrl(`/score-games/${encodeURIComponent(gameId)}/next-blind`), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    }
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `盲位轮转失败：${response.status}`);
  }
  return data.scoreGame;
}

async function addApiFoodWheelFood(payload) {
  const response = await fetch(apiUrl(`${foodWheelApiBase()}/foods`), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    },
    body: JSON.stringify(payload)
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `美食新增失败：${response.status}`);
  }
  return data.foodWheel;
}

async function spinApiFoodWheel(category) {
  const response = await fetch(apiUrl(`${foodWheelApiBase()}/spin`), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    },
    body: JSON.stringify({ category: normalizeFoodCategory(category) })
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `转盘转动失败：${response.status}`);
  }
  return data;
}

async function updateApiFoodWheelFood(foodId, payload) {
  const response = await fetch(apiUrl(`${foodWheelApiBase()}/foods/${encodeURIComponent(foodId)}`), {
    method: "PUT",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    },
    body: JSON.stringify(payload)
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `美食更新失败：${response.status}`);
  }
  return data.foodWheel;
}

async function deleteApiFoodWheelFood(foodId) {
  const response = await fetch(apiUrl(`${foodWheelApiBase()}/foods/${encodeURIComponent(foodId)}`), {
    method: "DELETE",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    }
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `美食删除失败：${response.status}`);
  }
  return data.foodWheel;
}

async function saveApiMenuVisibility(menuVisibility) {
  const response = await fetch(apiUrl("/admin/menu-visibility"), {
    method: "PUT",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    },
    body: JSON.stringify({ menuVisibility })
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.error || `菜单设置保存失败：${response.status}`);
  }
  const data = await response.json();
  return normalizeUiSettings(data.uiSettings);
}

async function saveApiRankingVisibility(rankingVisibility) {
  const response = await fetch(apiUrl("/admin/ranking-visibility"), {
    method: "PUT",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    },
    body: JSON.stringify({ rankingVisibility })
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.error || `排行榜设置保存失败：${response.status}`);
  }
  const data = await response.json();
  return normalizeUiSettings(data.uiSettings);
}

async function saveApiFortuneAssignment(assignment) {
  const response = await fetch(apiUrl("/admin/fortune-assignments"), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    },
    body: JSON.stringify(assignment)
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `运势指定保存失败：${response.status}`);
  }
  return data;
}

async function deleteApiFortuneAssignment(assignmentId) {
  const response = await fetch(apiUrl(`/admin/fortune-assignments/${encodeURIComponent(assignmentId)}`), {
    method: "DELETE",
    cache: "no-store",
    headers: {
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    }
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `指定记录删除失败：${response.status}`);
  }
  return data;
}

async function deleteApiActivity(activityId) {
  const response = await fetch(apiUrl(`/activities/${encodeURIComponent(activityId)}`), {
    method: "DELETE",
    cache: "no-store",
    headers: {
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    }
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.error || `活动删除失败：${response.status}`);
  }
}

async function deleteApiGroupCp(cpId) {
  const response = await fetch(apiUrl(`/group-cps/${encodeURIComponent(cpId)}`), {
    method: "DELETE",
    cache: "no-store",
    headers: {
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    }
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.error || `CP 删除失败：${response.status}`);
  }
}

async function deleteApiDailyFortune(fortuneId) {
  const response = await fetch(apiUrl(`/fortune/${encodeURIComponent(fortuneId)}`), {
    method: "DELETE",
    cache: "no-store",
    headers: {
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    }
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.error || `玄学榜记录删除失败：${response.status}`);
  }
}

async function deleteApiMember(memberId) {
  const response = await fetch(apiUrl(`/members/${encodeURIComponent(memberId)}`), {
    method: "DELETE",
    cache: "no-store",
    headers: {
      "Cache-Control": "no-cache",
      ...(adminToken ? { "X-Admin-Token": adminToken } : {})
    }
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.error || `群友删除失败：${response.status}`);
  }
}

async function loadApiMemberAvatar(memberId) {
  const response = await fetch(apiUrl(`/members/${encodeURIComponent(memberId)}/avatar`), {
    cache: "no-store",
    headers: {
      "Cache-Control": "no-cache"
    }
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.error || `头像读取失败：${response.status}`);
  }
  const data = await response.json();
  return data.avatar || "";
}

async function loadApiActivityQr(activityId) {
  const response = await fetch(apiUrl(`/activities/${encodeURIComponent(activityId)}/qr`), {
    cache: "no-store",
    headers: {
      "Cache-Control": "no-cache"
    }
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.error || `二维码读取失败：${response.status}`);
  }
  const data = await response.json();
  return data.qrImage || "";
}

async function saveApiZongVote(memberId, choice) {
  const response = await fetch(apiUrl("/zong-battle/vote"), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache"
    },
    body: JSON.stringify({ memberId, choice })
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.error || `投票失败：${response.status}`);
  }
  const data = await response.json();
  return normalizeZongBattle(data.zongBattle);
}

async function saveApiZongMessage(memberId, text) {
  const response = await fetch(apiUrl("/zong-battle/message"), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache"
    },
    body: JSON.stringify({ memberId, text })
  });
  apiStateVersion = response.headers.get("X-State-Version") || response.headers.get("ETag") || apiStateVersion;
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.error || `留言失败：${response.status}`);
  }
  const data = await response.json();
  return normalizeZongBattle(data.zongBattle);
}

function upsertLocalMember(member) {
  const normalized = normalizeState({ members: [member], activities: [] }).members[0];
  if (!normalized) return;
  const index = state.members.findIndex((item) => item.id === normalized.id);
  if (index >= 0) {
    state.members[index] = { ...state.members[index], ...normalized };
  } else {
    state.members.push(normalized);
  }
}

function upsertLocalActivity(activity) {
  const normalized = normalizeState({ members: state.members, activities: [activity] }).activities[0];
  if (!normalized) return;
  const index = state.activities.findIndex((item) => item.id === normalized.id);
  if (index >= 0) {
    state.activities[index] = { ...state.activities[index], ...normalized };
  } else {
    state.activities.push(normalized);
  }
}

function upsertLocalGroupCp(cp) {
  const normalized = normalizeGroupCps([cp], state.members)[0];
  if (!normalized) return;
  const index = state.groupCps.findIndex((item) => item.id === normalized.id);
  if (index >= 0) {
    state.groupCps[index] = { ...state.groupCps[index], ...normalized };
  } else {
    state.groupCps.push(normalized);
  }
}

function upsertLocalScoreGame(scoreGame) {
  const normalized = normalizeScoreGames([scoreGame], state.members)[0];
  if (!normalized) return;
  const index = state.scoreGames.findIndex((item) => item.id === normalized.id);
  if (index >= 0) {
    state.scoreGames[index] = { ...state.scoreGames[index], ...normalized };
  } else {
    state.scoreGames.push(normalized);
  }
  activeScoreGameId = normalized.id;
}

function getChangedMemberFields(previous, next) {
  if (!previous) return null;
  const fields = ["name", "tags", "mbti", "zodiac", "avatar", "hasParticipated", "note"];
  return fields.filter((field) => JSON.stringify(previous[field] ?? "") !== JSON.stringify(next[field] ?? ""));
}

function getChangedActivityFields(previous, next) {
  if (!previous) return null;
  const fields = [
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
  return fields.filter((field) => JSON.stringify(previous[field] ?? "") !== JSON.stringify(next[field] ?? ""));
}

async function loadCloudState() {
  const rows = await supabaseRequest(
    `${CLOUD_CONFIG.stateTable}?id=eq.${encodeURIComponent(CLOUD_CONFIG.stateId)}&select=data`
  );
  return rows[0]?.data || null;
}

async function saveCloudState(data) {
  await supabaseRequest(`${CLOUD_CONFIG.stateTable}?on_conflict=id`, {
    method: "POST",
    headers: {
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify({
      id: CLOUD_CONFIG.stateId,
      data: normalizeState(data),
      updated_at: new Date().toISOString()
    })
  });
}

async function supabaseRequest(path, options = {}) {
  const url = `${CLOUD_CONFIG.supabaseUrl.replace(/\/$/, "")}/rest/v1/${path}`;
  const response = await fetch(url, {
    method: options.method || "GET",
    headers: {
      apikey: CLOUD_CONFIG.supabaseAnonKey,
      Authorization: `Bearer ${CLOUD_CONFIG.supabaseAnonKey}`,
      "Content-Type": "application/json",
      ...options.headers
    },
    body: options.body
  });

  if (!response.ok) {
    throw new Error(`Supabase request failed: ${response.status}`);
  }

  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

function selectedValues(select) {
  return [...select.selectedOptions].map((option) => option.value);
}

function selectOptions(select, values) {
  [...select.options].forEach((option) => {
    option.selected = values.includes(option.value);
  });
}

function getShanghaiDateKey(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

function uniqueIds(ids) {
  return [...new Set(ids.filter(Boolean))];
}

async function imageFileToDataUrl(file, options = {}) {
  const { maxSize = 900, quality = 0.82 } = options;
  const original = await fileToDataUrl(file);
  if (typeof document === "undefined") return original;

  const image = await loadImage(original);
  const scale = Math.min(1, maxSize / Math.max(image.naturalWidth || image.width, image.naturalHeight || image.height));
  if (scale >= 1 && file.size < 180 * 1024) return original;

  const width = Math.max(1, Math.round((image.naturalWidth || image.width) * scale));
  const height = Math.max(1, Math.round((image.naturalHeight || image.height) * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", quality);
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

function renderQrPreview(src) {
  els.qrPreview.src = src || "";
  els.qrPreview.classList.toggle("show", Boolean(src));
  els.clearQrBtn.classList.toggle("show", Boolean(src));
}

function renderAvatarPreview(src) {
  els.avatarPreview.src = src || "";
  els.avatarPreview.classList.toggle("show", Boolean(src));
  els.clearAvatarBtn.classList.toggle("show", Boolean(src));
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

function startOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function endOfToday() {
  const date = startOfToday();
  date.setHours(23, 59, 59, 999);
  return date;
}

function startOfWeek() {
  const date = startOfToday();
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - day + 1);
  return date;
}

function endOfWeek() {
  const date = startOfWeek();
  date.setDate(date.getDate() + 6);
  date.setHours(23, 59, 59, 999);
  return date;
}

function startOfMonth() {
  const date = startOfToday();
  date.setDate(1);
  return date;
}

function endOfMonth() {
  const date = startOfMonth();
  date.setMonth(date.getMonth() + 1);
  date.setMilliseconds(-1);
  return date;
}

function sameDate(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function toDateTimeInput(dateValue) {
  const date = new Date(dateValue);
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatShortDate(dateValue) {
  return new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric", weekday: "short" }).format(new Date(dateValue));
}

function formatFullDate(dateValue) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(dateValue));
}

function formatDateOnly(dateValue) {
  return new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(dateValue));
}

function statusText(status) {
  return { open: "可报名", full: "已满员", expired: "已过期", draft: "草稿" }[status] || status;
}

function emptyState(text) {
  return `<div class="empty">${text}</div>`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => els.toast.classList.remove("show"), 2200);
}

function isBusy() {
  return busyCount > 0;
}

async function withBusy(task, fallbackMessage = "") {
  setBusy(true);
  try {
    return await task();
  } catch (error) {
    if (fallbackMessage) showToast(error?.message || fallbackMessage);
    throw error;
  } finally {
    setBusy(false);
  }
}

function setBusy(active) {
  busyCount = Math.max(0, busyCount + (active ? 1 : -1));
  const busy = busyCount > 0;
  els.loadingOverlay.classList.toggle("show", busy);
  els.loadingOverlay.setAttribute("aria-hidden", busy ? "false" : "true");
  document.body.classList.toggle("is-busy", busy);
}

async function copyText(text, sourceElement) {
  if (!text) return false;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      console.warn("Clipboard API failed, using fallback.", error);
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch (error) {
    console.warn("execCommand copy failed.", error);
  }
  textarea.remove();

  if (!copied && sourceElement) {
    sourceElement.focus();
    sourceElement.select();
    sourceElement.setSelectionRange(0, sourceElement.value.length);
  }
  return copied;
}

function showFatalError(message) {
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;padding:14px 16px;background:#ffdddd;border:3px solid #2b2530;border-radius:16px;color:#2b2530;font-weight:900;box-shadow:6px 6px 0 rgba(43,37,48,.18);";
  box.textContent = `页面错误：${message}`;
  document.body.appendChild(box);
}
