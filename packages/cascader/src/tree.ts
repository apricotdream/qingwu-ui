import type { CascaderOption, CascaderPath } from "./types";

export class Item {
  readonly path: CascaderPath;
  readonly key: string;
  readonly trail: CascaderOption[];
  children: Item[] = [];
  lazy: boolean;
  status: "idle" | "loading" | "error" = "idle";

  constructor(
    readonly option: CascaderOption,
    parent?: Item,
  ) {
    this.trail = [...(parent?.trail ?? []), option];
    this.path = this.trail.map((o) => o.value);
    this.key = JSON.stringify(this.path);
    this.lazy = option.isLeaf === false && !option.children?.length;
    if (option.isLeaf !== true)
      this.children = option.children?.map((o) => new Item(o, this)) ?? [];
  }

  get branch() {
    return this.lazy || this.children.length > 0;
  }

  // 懒节点在展开前代表整棵子树，展开后自动映射到可选子项。
  leaves(): Item[] {
    if (this.option.disabled) return [];
    return this.children.length ? this.children.flatMap((child) => child.leaves()) : [this];
  }
}

export function find(items: Item[], path: CascaderPath) {
  let item: Item | undefined;
  for (const value of path) {
    item = items.find((o) => o.option.value === value);
    if (!item) break;
    items = item.children;
  }
  return item;
}

export function expand(items: Item[], paths: CascaderPath[]) {
  const result = new Map<string, CascaderPath>();
  for (const path of paths) {
    const item = find(items, path);
    if (!item || item.trail.some((o) => o.disabled)) result.set(JSON.stringify(path), path);
    else for (const leaf of item.leaves()) result.set(leaf.key, leaf.path);
  }
  return result;
}

export function merge(items: Item[], selected: Map<string, CascaderPath>) {
  const remaining = new Map(selected);
  const result: CascaderPath[] = [];
  function visit(item: Item) {
    if (item.option.disabled) return;
    const leaves = item.leaves();
    if (leaves.length && leaves.every((o) => remaining.has(o.key))) {
      result.push(item.path);
      for (const leaf of leaves) remaining.delete(leaf.key);
    } else {
      for (const child of item.children) visit(child);
    }
  }
  for (const item of items) visit(item);
  return [...result, ...remaining.values()];
}
