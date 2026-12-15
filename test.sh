#!/usr/bin/env bash
set -u

APP_DIR="/root/wechat-activity-manager"
TARGET="${TARGET:-http://127.0.0.1}"
LOG_DIR="${APP_DIR}/logs"
LOG_FILE="${LOG_DIR}/load-test-$(date +%Y%m%d-%H%M%S).log"

mkdir -p "$LOG_DIR"

print_line() {
  printf '%*s\n' 80 '' | tr ' ' '='
}

log() {
  echo "$@" | tee -a "$LOG_FILE"
}

run_case() {
  local name="$1"
  local mode="$2"
  local concurrency="$3"
  local seconds="$4"
  local started_at
  local ended_at
  local cost
  local status

  started_at="$(date +%s)"
  print_line | tee -a "$LOG_FILE"
  log "测试项目：${name}"
  log "开始时间：$(date '+%Y-%m-%d %H:%M:%S')"
  log "执行命令：node load-test.js --target ${TARGET} --mode ${mode} --concurrency ${concurrency} --seconds ${seconds}"
  print_line | tee -a "$LOG_FILE"

  node load-test.js --target "$TARGET" --mode "$mode" --concurrency "$concurrency" --seconds "$seconds" 2>&1 | tee -a "$LOG_FILE"
  status=${PIPESTATUS[0]}

  ended_at="$(date +%s)"
  cost=$((ended_at - started_at))
  print_line | tee -a "$LOG_FILE"
  log "结束时间：$(date '+%Y-%m-%d %H:%M:%S')"
  log "本项耗时：${cost} 秒"
  if [ "$status" -eq 0 ]; then
    log "本项结果：通过"
  else
    log "本项结果：失败，退出码 ${status}"
    FAILED=1
  fi
  echo | tee -a "$LOG_FILE"
}

FAILED=0

print_line | tee -a "$LOG_FILE"
log "不择手段活动管理 - 性能测试"
log "应用目录：${APP_DIR}"
log "测试地址：${TARGET}"
log "日志文件：${LOG_FILE}"
log "启动时间：$(date '+%Y-%m-%d %H:%M:%S')"
print_line | tee -a "$LOG_FILE"

if [ ! -d "$APP_DIR" ]; then
  log "错误：应用目录不存在：${APP_DIR}"
  exit 1
fi

cd "$APP_DIR" || exit 1

if [ ! -f "load-test.js" ]; then
  log "错误：找不到 load-test.js，请确认文件在 ${APP_DIR} 目录下。"
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  log "错误：Node.js 未安装，或者不在 PATH 中。"
  exit 1
fi

log "环境检查："
log "Node 版本：$(node -v)"
log "当前目录：$(pwd)"
log "服务健康检查："
curl -sS "${TARGET}/api/health" 2>&1 | tee -a "$LOG_FILE"
echo | tee -a "$LOG_FILE"
echo | tee -a "$LOG_FILE"

run_case "只读压测：50 并发，持续 30 秒" "read" "50" "30"
run_case "保存压测：10 并发，持续 30 秒" "save" "10" "30"
run_case "混合压测：50 并发，持续 30 秒" "mixed" "50" "30"

print_line | tee -a "$LOG_FILE"
log "全部测试完成"
log "完成时间：$(date '+%Y-%m-%d %H:%M:%S')"
if [ "$FAILED" -eq 0 ]; then
  log "总体结果：全部通过"
else
  log "总体结果：存在失败项，请查看上方详细输出"
fi
log "完整日志：${LOG_FILE}"
print_line | tee -a "$LOG_FILE"

exit "$FAILED"
