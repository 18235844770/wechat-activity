const STATUS_LABEL = {
  open: "报名中",
  full: "已满员",
  expired: "已结束",
  draft: "草稿"
};

function pad(n) {
  return String(n).padStart(2, "0");
}

function formatFullDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "—";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatShortDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "—";
  return `${pad(d.getMonth() + 1)}月${pad(d.getDate())}日`;
}

function statusText(status) {
  return STATUS_LABEL[status] || status || "—";
}

function getShanghaiDateKey(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

module.exports = {
  formatFullDate,
  formatShortDate,
  statusText,
  getShanghaiDateKey,
  STATUS_LABEL
};