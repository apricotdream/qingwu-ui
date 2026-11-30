/**
 * 发布前产物校验（本地门禁）
 *
 * 检查：
 * 1. dependencies / peerDependencies 中不允许残留 workspace:* 协议
 *    （按原样发布会安装失败，0.3.0 曾因此发布失败）
 * 2. 每个包的 CHANGELOG 首条版本号与 package.json 一致
 * 3. dist 产物齐全（index.mjs / index.cjs / index.d.mts / style.css）
 *
 * --fix：将 workspace:* 依赖自动替换为 ^<当前版本>（按 packages 下同名包版本）
 *
 * 用法：
 *   bun tooling/publish-check/index.ts
 *   bun tooling/publish-check/index.ts --fix
 *   bun tooling/publish-check/index.ts holiday-data
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const fix = process.argv.includes("--fix");
const requested = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const errors = [];
const fixes = [];

interface PackageManifest {
  name: string;
  version: string;
  private?: boolean;
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  exports?: Record<string, string | { import?: string; require?: string; types?: string }>;
  main?: string;
  module?: string;
  types?: string;
}

/** 发现 packages 下的真实包：兼容 calendar/ui 这类嵌套包（与 ci-publish 保持一致） */
const pkgDirs = [];
for (const d of readdirSync(join(root, "packages"), { withFileTypes: true })) {
  if (!d.isDirectory()) continue;
  const base = join(root, "packages", d.name);
  for (const sub of ["", "ui"]) {
    const dir = sub ? join(base, sub) : base;
    if (existsSync(join(dir, "package.json"))) pkgDirs.push(dir);
  }
}

/** packages 下各包的当前版本（用于 workspace 替换） */
const versions = new Map<string, string>();
for (const dir of pkgDirs) {
  const pkgPath = join(dir, "package.json");
  if (!existsSync(pkgPath)) continue;
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as PackageManifest;
  if (pkg.name) versions.set(pkg.name, pkg.version);
}

const selected = new Set();
for (const name of requested) {
  const fullName = name.startsWith("@qingwu-ui/") ? name : `@qingwu-ui/${name}`;
  if (!versions.has(fullName)) {
    console.error(`未知包：${name}`);
    process.exit(1);
  }
  selected.add(fullName);
}

for (const dir of pkgDirs) {
  const pkgPath = join(dir, "package.json");
  if (!existsSync(pkgPath)) continue;
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as PackageManifest;
  if (pkg.private) continue;
  if (selected.size && !selected.has(pkg.name)) continue;

  /* 1. workspace 协议残留（devDependencies 不发版，不检查） */
  const deps = { ...pkg.dependencies, ...pkg.peerDependencies, ...pkg.optionalDependencies };
  for (const [name, ver] of Object.entries(deps)) {
    if (!ver.includes("workspace:")) continue;
    const msg = `${pkg.name}: 依赖 ${name} 仍是 workspace 协议 (${ver})`;
    const target = versions.get(name);
    if (fix && target) {
      fixes.push(`${pkg.name} → ${name}@^${target}`);
      if (pkg.dependencies?.[name]) pkg.dependencies[name] = `^${target}`;
      if (pkg.peerDependencies?.[name]) pkg.peerDependencies[name] = `^${target}`;
      if (pkg.optionalDependencies?.[name]) pkg.optionalDependencies[name] = `^${target}`;
    } else {
      errors.push(`${msg}，发布前需替换为 ^<版本>（可用 --fix）`);
    }
  }
  if (fix && (pkg.dependencies || pkg.peerDependencies || pkg.optionalDependencies)) {
    writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
  }

  /* 2. CHANGELOG 首条版本与 package.json 一致 */
  const changelogPath = join(dir, "CHANGELOG.md");
  if (existsSync(changelogPath)) {
    const head = readFileSync(changelogPath, "utf8").match(/^## (.+)$/m)?.[1];
    if (head !== pkg.version) {
      errors.push(
        `${pkg.name}: CHANGELOG 首条版本 ${head ?? "(无)"} 与 package.json ${pkg.version} 不一致`,
      );
    }
  }

  /* 3. 产物齐全：按 exports / main / module / types 声明逐一验证（兼容不同构建工具命名） */
  const declared = [];
  if (pkg.exports && typeof pkg.exports === "object") {
    for (const [subpath, target] of Object.entries(pkg.exports)) {
      if (subpath === "./package.json") continue;
      const t =
        typeof target === "string" ? target : (target.import ?? target.require ?? target.types);
      if (typeof t === "string" && t.startsWith("./")) declared.push(t);
    }
  }
  for (const f of [pkg.main, pkg.module, pkg.types]) {
    if (f) declared.push(f);
  }
  for (const f of new Set(declared)) {
    if (!existsSync(join(dir, f))) {
      errors.push(`${pkg.name}: ${f} 缺失，请先 bun run build`);
    }
  }
}

if (fixes.length > 0) {
  console.log("已替换 workspace 依赖：");
  for (const f of fixes) console.log(`  ${f}`);
}

if (errors.length > 0) {
  console.error("\npublish-check 未通过：");
  for (const e of errors) console.error(`  ✕ ${e}`);
  process.exit(1);
}

console.log("publish-check: 全部通过 ✓");
