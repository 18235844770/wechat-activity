const config = require("../config");
const list = require("../data/guardian-list.js");

const GUARDIAN_META = Object.create(null);
list.forEach((item) => {
  if (item && item.id) GUARDIAN_META[item.id] = item;
});

function hasGuardianId(id) {
  return Boolean(GUARDIAN_META[id]);
}

function getGuardian(id) {
  return GUARDIAN_META[id] || GUARDIAN_META.pikachu || list[0];
}

function guardianImageUrl(guardian) {
  const asset = String(guardian?.asset || "");
  if (!asset) return "";
  if (asset.startsWith("http")) return asset;
  return `${config.assetOrigin.replace(/\/$/, "")}/${asset.replace(/^\//, "")}`;
}

module.exports = {
  GUARDIAN_META,
  hasGuardianId,
  getGuardian,
  guardianImageUrl,
  guardianList: list
};