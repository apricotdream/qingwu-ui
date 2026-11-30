import { readFile, writeFile } from "node:fs/promises";

const path = new URL("../package.json", import.meta.url);
const changelogPath = new URL("../CHANGELOG.md", import.meta.url);
const [manifest, changelog] = await Promise.all([
  readFile(path, "utf8"),
  readFile(changelogPath, "utf8"),
]);
const pkg = JSON.parse(manifest) as { version: string };
const currentHeading = changelog.match(/^## (.+)$/m);
if (currentHeading?.[1] !== pkg.version) {
  throw new Error("holiday-data 的更新日志与包版本不一致");
}
const [major, minor, patch] = pkg.version.split(".").map(Number);
if (major === undefined || minor === undefined || patch === undefined) {
  throw new Error(`无效的 holiday-data 版本 ${pkg.version}`);
}
pkg.version = `${major}.${minor}.${patch + 1}`;
const nextChangelog = changelog.replace(
  /^## /m,
  `## ${pkg.version}\n\n- 同步已公布或修订的年度放假调休数据。\n\n## `,
);
await writeFile(path, `${JSON.stringify(pkg, null, 2)}\n`);
await writeFile(changelogPath, nextChangelog);
