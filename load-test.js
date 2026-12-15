#!/usr/bin/env node
"use strict";

const DEFAULTS = {
  target: "http://127.0.0.1",
  mode: "read",
  concurrency: 20,
  seconds: 20
};

const args = parseArgs(process.argv.slice(2));
const target = trimSlash(args.target || DEFAULTS.target);
const mode = args.mode || DEFAULTS.mode;
const concurrency = Number(args.concurrency || DEFAULTS.concurrency);
const seconds = Number(args.seconds || DEFAULTS.seconds);

if (!["read", "save", "mixed"].includes(mode)) {
  fail("mode must be one of: read, save, mixed");
}

if (!Number.isFinite(concurrency) || concurrency < 1 || !Number.isFinite(seconds) || seconds < 1) {
  fail("concurrency and seconds must be positive numbers");
}

main().catch((error) => fail(error.message || String(error)));

async function main() {
  console.log(`Target: ${target}`);
  console.log(`Mode: ${mode}`);
  console.log(`Concurrency: ${concurrency}`);
  console.log(`Seconds: ${seconds}`);

  const health = await request("GET", "/api/health");
  if (health.status !== 200) fail(`health check failed: ${health.status}`);
  console.log(`Health: ${health.body}`);

  const stateResponse = await request("GET", "/api/state");
  if (stateResponse.status !== 200) fail(`state load failed: ${stateResponse.status}`);
  const stateBody = stateResponse.body;
  const stateBytes = Buffer.byteLength(stateBody);
  console.log(`State size: ${formatBytes(stateBytes)}`);

  const deadline = Date.now() + seconds * 1000;
  const stats = {
    total: 0,
    ok: 0,
    failed: 0,
    read: 0,
    save: 0,
    latencies: [],
    statuses: new Map()
  };

  await Promise.all(
    Array.from({ length: concurrency }, (_, index) => worker(index, deadline, stateBody, stats))
  );

  stats.latencies.sort((a, b) => a - b);
  const elapsed = seconds;
  console.log("");
  console.log("Result");
  console.log(`Requests: ${stats.total}`);
  console.log(`OK: ${stats.ok}`);
  console.log(`Failed: ${stats.failed}`);
  console.log(`Read: ${stats.read}`);
  console.log(`Save: ${stats.save}`);
  console.log(`RPS: ${(stats.total / elapsed).toFixed(2)}`);
  console.log(`Latency avg: ${average(stats.latencies).toFixed(1)} ms`);
  console.log(`Latency p50: ${percentile(stats.latencies, 50).toFixed(1)} ms`);
  console.log(`Latency p95: ${percentile(stats.latencies, 95).toFixed(1)} ms`);
  console.log(`Latency p99: ${percentile(stats.latencies, 99).toFixed(1)} ms`);
  console.log(`Statuses: ${[...stats.statuses.entries()].map(([key, value]) => `${key}=${value}`).join(", ")}`);
}

async function worker(index, deadline, stateBody, stats) {
  let counter = index;
  while (Date.now() < deadline) {
    const shouldSave = mode === "save" || (mode === "mixed" && counter % 10 === 0);
    const started = Date.now();
    const response = shouldSave
      ? await request("PUT", "/api/state", stateBody)
      : await request("GET", `/api/state?_=${Date.now()}-${index}-${counter}`);
    const latency = Date.now() - started;
    stats.total += 1;
    stats.latencies.push(latency);
    stats.statuses.set(response.status, (stats.statuses.get(response.status) || 0) + 1);
    if (response.status >= 200 && response.status < 300) stats.ok += 1;
    else stats.failed += 1;
    if (shouldSave) stats.save += 1;
    else stats.read += 1;
    counter += 1;
  }
}

function request(method, path, body = "") {
  const url = new URL(path, target);
  const headers = {
    "Cache-Control": "no-cache"
  };
  if (body) {
    headers["Content-Type"] = "application/json";
    headers["Content-Length"] = Buffer.byteLength(body);
  }

  return fetch(url, { method, headers, body: body || undefined, cache: "no-store" })
    .then(async (response) => ({
      status: response.status,
      body: await response.text()
    }))
    .catch((error) => ({
      status: "ERR",
      body: error.message
    }));
}

function parseArgs(items) {
  const parsed = {};
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    if (!item.startsWith("--")) continue;
    const key = item.slice(2);
    const next = items[index + 1];
    if (!next || next.startsWith("--")) {
      parsed[key] = "true";
    } else {
      parsed[key] = next;
      index += 1;
    }
  }
  return parsed;
}

function trimSlash(value) {
  return String(value).replace(/\/+$/, "");
}

function percentile(values, p) {
  if (!values.length) return 0;
  const index = Math.min(values.length - 1, Math.ceil((p / 100) * values.length) - 1);
  return values[index];
}

function average(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
