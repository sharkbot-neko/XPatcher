const { spawn, spawnSync } = require("node:child_process");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const tsc = path.join(root, "node_modules/typescript/bin/tsc");
const webpackCli = path.join(root, "node_modules/webpack-cli/bin/cli.js");

// 最初に一度ビルドして .build/ を用意してから、watch を開始する
const initial = spawnSync(
  process.execPath,
  [tsc, "-p", "tsconfig.build.json"],
  { cwd: root, stdio: "inherit" }
);

if (initial.status !== 0) {
  process.exit(initial.status ?? 1);
}

const children = [
  spawn(
    process.execPath,
    [
      tsc,
      "-p",
      "tsconfig.build.json",
      "--watch",
      "--preserveWatchOutput",
    ],
    { cwd: root, stdio: "inherit" }
  ),
  spawn(
    process.execPath,
    [webpackCli, "--mode", "development", "--watch"],
    { cwd: root, stdio: "inherit" }
  ),
];

let shuttingDown = false;

function shutdown(code) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;

  for (const child of children) {
    child.kill();
  }

  process.exit(code);
}

for (const child of children) {
  child.on("exit", (code) => shutdown(code ?? 0));
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
