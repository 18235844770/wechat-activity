#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const childProcess = require("child_process");

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const STATE_FILE = path.join(DATA_DIR, "state.json");
const DB_FILE = path.join(DATA_DIR, "app.sqlite");
const APP_URL = (process.env.APP_URL || "http://127.0.0.1").replace(/\/+$/, "");
const SQLITE_MAX_BUFFER = 120 * 1024 * 1024;

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});

async function main() {
  const apiResult = await tryUpdateViaApi();
  if (apiResult) {
    console.log(`Done by API. Updated ${apiResult.changed}/${apiResult.total} friends to participated=true.`);
    return;
  }

  const state = readLocalState();
  const result = markAll(state);
  writeLocalState(state);
  console.log(`Done locally. Updated ${result.changed}/${result.total} friends to participated=true.`);
  console.log("Please restart the service so the in-memory cache reloads this local change.");
}

async function tryUpdateViaApi() {
  try {
    const response = await fetch(`${APP_URL}/api/state?_=${Date.now()}`, {
      cache: "no-store",
      headers: { "Cache-Control": "no-cache" }
    });
    if (!response.ok) throw new Error(`API load failed: ${response.status}`);
    const state = await response.json();
    const result = markAll(state);
    const save = await fetch(`${APP_URL}/api/state?_=${Date.now()}`, {
      method: "PUT",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache"
      },
      body: JSON.stringify(state)
    });
    if (!save.ok) throw new Error(`API save failed: ${save.status}`);
    return result;
  } catch (error) {
    console.warn(`API update unavailable, falling back to local files. ${error.message}`);
    return null;
  }
}

function markAll(state) {
  if (!Array.isArray(state.members)) {
    throw new Error("Invalid state: members is not an array.");
  }
  let changed = 0;
  state.members.forEach((member) => {
    if (member.hasParticipated !== true) {
      changed += 1;
      member.hasParticipated = true;
    }
  });
  return { changed, total: state.members.length };
}

function readLocalState() {
  const dbState = readStateFromDatabase();
  if (dbState) return dbState;
  if (!fs.existsSync(STATE_FILE)) {
    throw new Error(`No local state found at ${STATE_FILE}`);
  }
  return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
}

function writeLocalState(state) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
  writeStateToDatabase(state);
}

function readStateFromDatabase() {
  if (!fs.existsSync(DB_FILE) || !hasSqlite()) return null;
  const output = childProcess.execFileSync("sqlite3", [
    DB_FILE,
    "select data from app_state where id = 'main' limit 1;"
  ], { encoding: "utf8", maxBuffer: SQLITE_MAX_BUFFER }).trim();
  return output ? JSON.parse(output) : null;
}

function writeStateToDatabase(state) {
  if (!hasSqlite()) return;
  const json = JSON.stringify(state).replaceAll("'", "''");
  const now = new Date().toISOString().replaceAll("'", "''");
  const sql = `
    create table if not exists app_state (id text primary key, data text not null, updated_at text not null);
    insert into app_state (id, data, updated_at)
    values ('main', '${json}', '${now}')
    on conflict(id) do update set data = excluded.data, updated_at = excluded.updated_at;
  `;
  childProcess.execFileSync("sqlite3", [DB_FILE], { input: sql, maxBuffer: SQLITE_MAX_BUFFER });
}

function hasSqlite() {
  try {
    childProcess.execFileSync("sqlite3", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}
