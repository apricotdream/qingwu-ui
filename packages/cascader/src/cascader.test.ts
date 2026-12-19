import { afterEach, expect, test, vi } from "vitest";
import { Cascader, type CascaderOption } from "./index";

const options = [
  {
    value: "a",
    label: "茶",
    children: [
      { value: 0, label: "绿茶" },
      { value: "0", label: "红茶" },
      { value: 3, label: "白茶", disabled: true },
    ],
  },
  { value: "b", label: "水" },
];
const root = document.createElement("div");
document.body.append(root);
function get(selector: string) {
  const node = root.querySelector<HTMLInputElement>(selector);
  if (!node) throw new Error(selector);
  return node;
}
const choose = (text: string) => get(`.qcas-option[title="${text}"]`).click();
const check = (text: string) => get(`[aria-label="选择${text}"]`);
afterEach(() => {
  vi.useRealTimers();
  root.replaceChildren();
});

test("单选保留数字路径，受控回填后才更新", () => {
  const onChange = vi.fn();
  const c = new Cascader(root, { options, value: null, onChange, defaultOpen: true });
  choose("茶");
  choose("绿茶");
  expect(onChange).toHaveBeenCalledWith(["a", 0]);
  expect(c.value).toBeNull();
  expect(c.expanded).toBe(false);
  c.update({ value: ["a", 0] });
  expect(get(".qcas-values").textContent).toBe("茶 / 绿茶");
  c.destroy();
});

test("父级默认值、半选、全选和禁用子项", () => {
  const c = new Cascader(root, {
    options,
    multiple: true,
    defaultValue: [["a"]],
    defaultOpen: true,
  });
  choose("茶");
  expect(check("绿茶").checked).toBe(true);
  expect(check("白茶").disabled).toBe(true);
  check("绿茶").click();
  expect(check("茶").indeterminate).toBe(true);
  expect(c.value).toEqual([["a", "0"]]);
  check("茶").click();
  expect(c.value).toEqual([["a"]]);
  get(".qcas-tag").click();
  expect(c.value).toEqual([]);
  c.destroy();
});

test("子级策略展示叶节点、折叠标签并清空", () => {
  const c = new Cascader(root, {
    options,
    multiple: true,
    defaultValue: [
      ["a", 0],
      ["a", "0"],
    ],
    maxTagCount: 1,
    showCheckedStrategy: Cascader.SHOW_CHILD,
    defaultOpen: true,
  });
  expect(c.value).toEqual([
    ["a", 0],
    ["a", "0"],
  ]);
  expect(get(".qcas-more").textContent).toBe("+1");
  get(".qcas-clear").click();
  expect(c.value).toEqual([]);
  c.destroy();
});

test("点击与悬停模式可切换", () => {
  vi.useFakeTimers();
  const c = new Cascader(root, { options, defaultOpen: true });
  function hover() {
    get('[title="茶"]').dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
    vi.advanceTimersByTime(200);
  }
  hover();
  expect(root.textContent).not.toContain("红茶");
  c.update({ expandTrigger: "hover" });
  hover();
  expect(root.textContent).toContain("红茶");
  c.destroy();
});

const lazy = options.map(({ value, label }) => ({ value, label, isLeaf: false }));
test("并发加载不串列，重复展开命中缓存", async () => {
  let finish: (items: CascaderOption[]) => void = () => {};
  const first = new Promise<CascaderOption[]>((resolve) => {
    finish = resolve;
  });
  const loadData = vi.fn(async (path: CascaderOption[]) =>
    path[0]?.value === "a" ? first : [{ label: "苏打水", value: "s" }],
  );
  const c = new Cascader(root, { options: lazy, loadData, defaultOpen: true });
  choose("茶");
  choose("茶");
  choose("水");
  await vi.waitFor(() => expect(root.textContent).toContain("苏打水"));
  finish([{ label: "绿茶", value: 0 }]);
  await vi.waitFor(() => expect(root.textContent).not.toContain("加载中"));
  await new Promise((r) => setTimeout(r, 0));
  expect(root.textContent).not.toContain("绿茶");
  choose("茶");
  expect(root.textContent).toContain("绿茶");
  expect(loadData).toHaveBeenCalledTimes(2);
  c.destroy();
});
test("失败重试，销毁后不回写", async () => {
  const loadData = vi.fn().mockRejectedValueOnce(new Error("网络异常")).mockResolvedValue(options);
  const c = new Cascader(root, { options: lazy, loadData, defaultOpen: true });
  choose("茶");
  await vi.waitFor(() => expect(root.textContent).toContain("加载失败"));
  get(".qcas-retry").click();
  c.destroy();
  await Promise.resolve();
  expect(loadData).toHaveBeenCalledTimes(2);
  expect(root.children).toHaveLength(0);
});
