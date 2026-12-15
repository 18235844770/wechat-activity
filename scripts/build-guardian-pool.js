const fs = require("fs");
const path = require("path");
const dns = require("dns");
const childProcess = require("child_process");

dns.setDefaultResultOrder("ipv4first");

const ROOT = path.resolve(__dirname, "..");
const ASSET_DIR = path.join(ROOT, "assets", "fortune", "guardians");
const JSON_FILE = path.join(ROOT, "guardian-data.json");
const JS_FILE = path.join(ROOT, "guardian-data.js");
const POKEMON_COUNT = 198;

const PERSONALITIES = [
  "活泼机敏，擅长在变化里找到机会。它会陪你保持好奇，也提醒你及时回应心里的小期待。",
  "温柔坚定，表面安静却有可靠的力量。它守护你的耐心，让每一步都走得更踏实。",
  "热情勇敢，遇到困难也愿意先迈出一步。它会为你点亮行动力，同时提醒你保留一点从容。",
  "细腻敏锐，很会发现别人忽略的小细节。它守护你的直觉，也鼓励你相信真实的感受。",
  "自由洒脱，不喜欢被单一答案束缚。它会带你看见更多可能，并在转弯处送来灵感。",
  "沉稳可靠，拥有让周围安定下来的气场。它提醒你不用赶路，合适的节奏自有力量。",
  "聪明俏皮，擅长把压力变成轻松的玩笑。它会替你赶走沉闷，让今天多一点惊喜。",
  "忠诚坦率，对重要的人和事格外认真。它守护你的原则，也让付出的真心被温柔看见。",
  "浪漫柔软，愿意为普通日子增添仪式感。它会提醒你关注生活里微小却真实的快乐。",
  "独立清醒，习惯观察之后再做决定。它守护你的边界，也会在关键时刻给你果断的勇气。",
  "元气十足，带着不服输的可爱劲头。它会为你补充能量，也提醒你累了就大方休息。",
  "神秘灵动，总能从意想不到的方向找到答案。它守护你的想象力，让巧合成为今天的线索。"
];

async function fetchText(url) {
  try {
    return await withRetry(async () => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      return response.text();
    });
  } catch {
    return childProcess.execFileSync("curl.exe", [
      "--silent", "--show-error", "--fail", "--location",
      "--retry", "6", "--retry-all-errors", url
    ], { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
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

async function withRetry(action, attempts = 4) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await action();
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, attempt * 700));
    }
  }
  throw lastError;
}

function parseCsvLine(line) {
  const values = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        value += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      values.push(value);
      value = "";
    } else {
      value += char;
    }
  }
  values.push(value);
  return values;
}

async function run() {
  fs.mkdirSync(ASSET_DIR, { recursive: true });
  const base = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv";
  const [speciesCsv, namesCsv] = await Promise.all([
    fetchText(`${base}/pokemon_species.csv`),
    fetchText(`${base}/pokemon_species_names.csv`)
  ]);

  const slugs = new Map();
  speciesCsv.split(/\r?\n/).slice(1).forEach((line) => {
    if (!line) return;
    const columns = parseCsvLine(line);
    const id = Number(columns[0]);
    if (id >= 1 && id <= POKEMON_COUNT) slugs.set(id, columns[1]);
  });

  const chineseNames = new Map();
  namesCsv.split(/\r?\n/).slice(1).forEach((line) => {
    if (!line) return;
    const columns = parseCsvLine(line);
    const id = Number(columns[0]);
    const languageId = Number(columns[1]);
    if (id >= 1 && id <= POKEMON_COUNT && languageId === 12) {
      chineseNames.set(id, columns[2]);
    }
  });

  const guardians = [];
  for (let id = 1; id <= POKEMON_COUNT; id += 1) {
    const slug = slugs.get(id);
    if (!slug) throw new Error(`Missing Pokemon slug: ${id}`);
    const filename = `pokemon-${id}.png`;
    await download(
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/${id}.png`,
      path.join(ASSET_DIR, filename)
    );
    guardians.push({
      id: slug,
      name: chineseNames.get(id) || slug,
      asset: `assets/fortune/guardians/${filename}`,
      personality: PERSONALITIES[(id - 1) % PERSONALITIES.length],
      series: "pokemon"
    });
    if (id % 20 === 0) process.stdout.write(`Pokemon assets: ${id}/${POKEMON_COUNT}\n`);
  }

  const digimon = [
    {
      id: "tailmon",
      name: "迪路兽",
      source: "https://digi-api.com/images/digimon/w/Tailmon.png",
      personality: "好奇、独立又带着一点小骄傲。它看起来轻盈可爱，遇到重要的人却会展现坚定的守护力。"
    },
    {
      id: "angewomon",
      name: "天女兽",
      source: "https://digi-api.com/images/digimon/w/Angewomon.png",
      personality: "温柔、清醒而充满正义感。她拥有安抚人心的光，也会在关键时刻坚定地守护善意与希望。"
    }
  ];
  for (const item of digimon) {
    const filename = `${item.id}.png`;
    await download(item.source, path.join(ASSET_DIR, filename));
    guardians.push({
      id: item.id,
      name: item.name,
      asset: `assets/fortune/guardians/${filename}`,
      personality: item.personality,
      series: "digimon"
    });
  }

  if (guardians.length !== 200) throw new Error(`Expected 200 guardians, got ${guardians.length}`);
  fs.writeFileSync(JSON_FILE, `${JSON.stringify(guardians, null, 2)}\n`);
  fs.writeFileSync(JS_FILE, `window.GUARDIAN_META_DATA = ${JSON.stringify(
    Object.fromEntries(guardians.map((guardian) => [guardian.id, guardian])),
    null,
    2
  )};\n`);
  process.stdout.write(`Guardian pool ready: ${guardians.length}\n`);
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
