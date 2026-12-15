const fs = require("fs");
const path = require("path");
const dns = require("dns");
const childProcess = require("child_process");

dns.setDefaultResultOrder("ipv4first");

const ROOT = path.resolve(__dirname, "..");
const DATA_FILE = path.join(ROOT, "guardian-data.json");
const JS_FILE = path.join(ROOT, "guardian-data.js");
const RAW_DIR = path.join(ROOT, "assets", "fortune", "digimon");

const DIGIMON = [
  ["Agumon", "亚古兽"],
  ["Greymon", "暴龙兽"],
  ["Metal Greymon (Virus)", "机械暴龙兽"],
  ["War Greymon", "战斗暴龙兽"],
  ["Koromon", "滚球兽"],
  ["Gabumon", "加布兽"],
  ["Garurumon", "加鲁鲁兽"],
  ["Were Garurumon", "兽人加鲁鲁"],
  ["Metal Garurumon", "钢铁加鲁鲁"],
  ["Tunomon", "独角兽"],
  ["Piyomon", "比丘兽"],
  ["Birdramon", "巴多拉兽"],
  ["Garudamon", "伽楼达兽"],
  ["Hououmon", "凤凰兽"],
  ["Pyocomon", "比高兽"],
  ["Tentomon", "甲虫兽"],
  ["Kabuterimon", "比多兽"],
  ["Atlur Kabuterimon (Blue)", "超比多兽"],
  ["Herakle Kabuterimon", "究极比多兽"],
  ["Mochimon", "年糕兽"],
  ["Palmon", "巴鲁兽"],
  ["Togemon", "仙人掌兽"],
  ["Lilimon", "花仙兽"],
  ["Rosemon", "蔷薇兽"],
  ["Tanemon", "种子兽"],
  ["Gomamon", "哥玛兽"],
  ["Ikkakumon", "海狮兽"],
  ["Zudomon", "祖顿兽"],
  ["Vikemon", "维京兽"],
  ["Pukamon", "布加兽"],
  ["Patamon", "巴达兽"],
  ["Angemon", "天使兽"],
  ["Holy Angemon", "神圣天使兽"],
  ["Seraphimon", "究极天使兽"],
  ["Tokomon", "迪哥兽"],
  ["Plotmon", "小狗兽"],
  ["Nyaromon", "喵喵兽"],
  ["Holydramon", "圣龙兽"],
  ["Devimon", "恶魔兽"],
  ["Orgemon", "奥加兽"],
  ["Leomon", "狮子兽"],
  ["Etemon", "悟空兽"],
  ["Metal Etemon", "钢铁悟空兽"],
  ["Vamdemon", "吸血魔兽"],
  ["Venom Vamdemon", "究极吸血魔兽"],
  ["Piemon", "小丑皇"],
  ["Mugendramon", "机械邪龙兽"],
  ["Pinochimon", "木偶兽"],
  ["Metal Seadramon", "钢铁海龙兽"],
  ["Lady Devimon", "妖女兽"],
  ["Wizarmon", "巫师兽"],
  ["Apocalymon", "启示录兽"],
  ["Skull Greymon", "丧尸暴龙兽"],
  ["Andromon", "安杜路兽"],
  ["Numemon", "鼻涕兽"],
  ["Sukamon", "大便兽"],
  ["Tyumon", "老鼠兽"],
  ["Bakemon", "猛鬼兽"],
  ["Raremon", "烂泥兽"],
  ["Kuwagamon", "古加兽"],
  ["Shellmon", "贝壳兽"],
  ["Seadramon", "海龙兽"],
  ["Monzaemon", "熊仔兽"],
  ["Meramon", "火焰兽"],
  ["Yukidarumon", "雪人兽"],
  ["Whamon", "巨鲸兽"],
  ["Drimogemon", "钻地兽"],
  ["Piccolomon", "妖精兽"],
  ["Mamemon", "豆豆兽"],
  ["Metal Mamemon", "钢铁豆豆兽"],
  ["Tyranomon", "巨龙兽"],
  ["Dark Tyranomon", "黑暗巨龙兽"],
  ["Betamon", "比特兽"],
  ["Airdramon", "飞龙兽"],
  ["Centalmon", "人马兽"],
  ["Cockatrimon", "公鸡兽"],
  ["Coelamon", "腔棘鱼兽"],
  ["Cyclomon", "独眼兽"],
  ["Devidramon", "恶魔龙兽"],
  ["Digitamamon", "数码蛋兽"],
  ["Ebidramon", "虾龙兽"],
  ["Evilmon", "邪魔兽"],
  ["Flymon", "飞虫兽"],
  ["Ganimon", "蟹兽"],
  ["Mammon", "猛犸兽"],
  ["Marin Angemon", "海天使兽"],
  ["Marin Devimon", "海恶魔兽"],
  ["Mechanorimon", "机械装甲兽"],
  ["Mega Seadramon", "百万海龙兽"],
  ["Megadramon", "百万龙兽"],
  ["Metal Tyranomon", "机械巨龙兽"],
  ["Minotaurmon", "牛人兽"],
  ["Mojyamon", "毛人兽"],
  ["Monochromon", "独角龙兽"],
  ["Nanimon", "豆豆怪"],
  ["Nanomon", "分子兽"],
  ["Octmon", "章鱼兽"],
  ["Okuwamon", "大古加兽"],
  ["Otamamon", "蝌蚪兽"],
  ["Pagumon", "柏古兽"],
  ["Vademon", "外星兽"]
];

const PERSONALITIES = [
  "元气很足，遇到事情会先往前冲。它会把今天的勇气点亮，也提醒你别把小火苗憋在心里。",
  "外表可靠，内心热血。它擅长把犹豫变成行动，让你在关键时刻更相信自己的判断。",
  "带着一点机械感的冷静，却不缺温柔。它守护你的效率，也帮你把复杂问题拆成简单步骤。",
  "气场强大，像把阳光做成盔甲。它会提醒你站直一点，今天适合把重要的话说清楚。",
  "圆滚滚又很治愈，擅长把紧张揉软。它会陪你慢慢恢复能量，别急着证明自己。",
  "忠诚、敏锐，懂得守住边界。它提醒你把温柔留给值得的人，也把锋芒留给必要的时刻。",
  "行动干脆，风一样自由。它会带你跳出原来的路线，找到更轻快的解法。",
  "沉稳又有担当，越到关键时刻越可靠。它守护你的责任感，也提醒你不要独自扛完所有事。",
  "冷静、强大，像一束蓝色的光。它让你在混乱里保持方向感，别被噪音带偏。",
  "小小的身体藏着大大的预感。它会提醒你相信第一感觉，今天的细节很会说话。",
  "明亮、亲切，适合把气氛变轻。它鼓励你主动一点，快乐有时候需要先发出邀请。",
  "热烈又保护欲强。它会把消极情绪烧成灰，给你留下一点重新开始的勇气。",
  "视野很高，心里却很柔软。它提醒你别只盯着眼前，抬头看看更大的方向。",
  "像清晨的风一样温柔。它会让今天多一点好运，也让你更容易发现别人释放的善意。",
  "看似害羞，其实很会积攒力量。它告诉你不用急着盛开，适合你的时机会自己靠近。",
  "认真、聪明，带着一点可爱的执拗。它守护你的专注，也提醒你别忘了给自己充电。",
  "稳定、可靠，擅长撑住场面。它会帮你把混乱压下去，让事情按更清楚的节奏推进。",
  "像一面小盾牌，保护你也保护伙伴。它提醒你勇敢不是硬撑，而是知道什么时候站出来。",
  "力量很大，脾气却不坏。它会给你一点硬气，也让你把善意表达得更有分量。",
  "软软的、弹弹的，适合化解尴尬。它提醒你放松一点，今天别把自己绷得太紧。"
];

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function withRetry(action, attempts = 4) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await action();
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, 700 * attempt));
    }
  }
  throw lastError;
}

async function fetchJson(url) {
  try {
    return await withRetry(async () => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      return response.json();
    });
  } catch {
    const text = childProcess.execFileSync("curl.exe", [
      "--silent", "--show-error", "--fail", "--location",
      "--retry", "6", "--retry-all-errors", url
    ], { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
    return JSON.parse(text);
  }
}

async function download(url, destination) {
  if (fs.existsSync(destination) && fs.statSync(destination).size > 1000) return;
  try {
    const content = await withRetry(async () => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      return Buffer.from(await response.arrayBuffer());
    });
    fs.writeFileSync(destination, content);
  } catch {
    childProcess.execFileSync("curl.exe", [
      "--silent", "--show-error", "--fail", "--location",
      "--retry", "6", "--retry-all-errors",
      "--output", destination, url
    ]);
  }
}

function writeMetadata(guardians) {
  fs.writeFileSync(DATA_FILE, `${JSON.stringify(guardians, null, 2)}\n`, "utf8");
  fs.writeFileSync(
    JS_FILE,
    `window.GUARDIAN_META_DATA = ${JSON.stringify(
      Object.fromEntries(guardians.map((guardian) => [guardian.id, guardian])),
      null,
      2
    )};\n`,
    "utf8"
  );
}

async function run() {
  fs.mkdirSync(RAW_DIR, { recursive: true });
  const guardians = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  const byId = new Map(guardians.map((guardian) => [guardian.id, guardian]));
  const currentDigimonIds = new Set(guardians.filter((guardian) => guardian.series === "digimon").map((guardian) => guardian.id));
  let added = 0;

  for (let index = 0; index < DIGIMON.length; index += 1) {
    const [apiName, chineseName] = DIGIMON[index];
    const id = slugify(apiName);
    if (currentDigimonIds.has(id)) continue;
    const detail = await fetchJson(`https://digi-api.com/api/v1/digimon/${encodeURIComponent(apiName)}`);
    const imageUrl = detail.images?.find((image) => image.href)?.href || detail.images?.[0]?.href;
    if (!imageUrl) throw new Error(`Missing image for ${apiName}`);
    const rawFile = path.join(RAW_DIR, `${id}.png`);
    await download(imageUrl, rawFile);
    byId.set(id, {
      id,
      name: chineseName,
      asset: `assets/fortune/digimon/${id}.png`,
      personality: PERSONALITIES[index % PERSONALITIES.length],
      series: "digimon"
    });
    currentDigimonIds.add(id);
    added += 1;
    if (added % 10 === 0) process.stdout.write(`Added Digimon: ${added}/100\n`);
    if (added >= 100) break;
  }

  if (added !== 100) throw new Error(`Expected to add 100 Digimon, added ${added}`);
  const next = guardians.map((guardian) => byId.get(guardian.id)).concat(
    [...byId.values()].filter((guardian) => !guardians.some((item) => item.id === guardian.id))
  );
  writeMetadata(next);
  process.stdout.write(`Guardian pool expanded: ${guardians.length} -> ${next.length}\n`);
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
