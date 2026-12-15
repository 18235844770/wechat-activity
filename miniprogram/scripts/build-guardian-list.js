/** 从 guardian-list.json 生成可被 require 的 guardian-list.js（勿手写大文件） */
const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "..", "data");
const jsonPath = path.join(dir, "guardian-list.json");
const jsPath = path.join(dir, "guardian-list.js");

const json = fs.readFileSync(jsonPath, "utf8");
fs.writeFileSync(jsPath, `module.exports = ${json};\n`, "utf8");
console.log("Wrote", jsPath);