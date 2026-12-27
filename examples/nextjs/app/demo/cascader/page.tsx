"use client";

import { Cascader, type CascaderOption, type CascaderOptions } from "@qingwu-ui/cascader";
import "@qingwu-ui/cascader/style.css";
import "@qingwu-ui/button/style.css";
import Playground, { type FieldDef, type LogFn } from "@/components/Playground";
import { PKG } from "@/lib/pkg-meta";

const fields: FieldDef[] = [
  {
    key: "expandTrigger",
    label: "展开下一级",
    type: "select",
    defaultValue: "click",
    options: [
      { label: "点击展开", value: "click" },
      { label: "悬停自动展开", value: "hover" },
    ],
  },
  {
    key: "expandDelay",
    label: "联动延迟",
    type: "select",
    defaultValue: "auto",
    options: [
      { label: "默认（点击 100 / 悬停 220 毫秒）", value: "auto" },
      { label: "立即展开", value: "0" },
      { label: "100 毫秒", value: "100" },
      { label: "220 毫秒", value: "220" },
      { label: "350 毫秒", value: "350" },
    ],
  },
  { key: "multiple", label: "多选", type: "boolean", defaultValue: "true" },
  { key: "async", label: "异步加载", type: "boolean", defaultValue: "true" },
  {
    key: "showCheckedStrategy",
    label: "全选回显",
    type: "select",
    defaultValue: "SHOW_CHILD",
    options: [
      { label: "显示子级", value: "SHOW_CHILD" },
      { label: "合并父级", value: "SHOW_PARENT" },
    ],
  },
];

const areas: Record<string, Record<string, string[]>> = {
  浙江省: {
    杭州市: ["西湖区", "上城区", "拱墅区", "滨江区", "余杭区"],
    宁波市: ["海曙区", "江北区", "鄞州区"],
    温州市: ["鹿城区", "龙湾区", "瓯海区"],
  },
  江苏省: { 南京市: ["玄武区", "秦淮区", "鼓楼区"], 苏州市: ["姑苏区", "吴中区", "相城区"] },
  广东省: { 广州市: ["天河区", "越秀区", "海珠区"], 深圳市: ["南山区", "福田区", "罗湖区"] },
  福建省: { 福州市: ["鼓楼区", "台江区"], 厦门市: ["思明区", "湖里区"] },
  四川省: { 成都市: ["锦江区", "青羊区", "武侯区"], 绵阳市: ["涪城区", "游仙区"] },
};
const options = Object.entries(areas).map(([label, cities]) => ({
  label,
  value: label,
  children: Object.entries(cities).map(([label, districts]) => ({
    label,
    value: label,
    children: districts.map((value) => ({ value, label: value })),
  })),
}));

function settings(v: Record<string, unknown>): CascaderOptions<boolean> {
  return {
    placeholder: "请选择配送区域",
    multiple: v.multiple === true,
    expandTrigger: v.expandTrigger === "hover" ? ("hover" as const) : ("click" as const),
    expandDelay: v.expandDelay === "auto" ? undefined : Number(v.expandDelay),
    showCheckedStrategy:
      v.showCheckedStrategy === "SHOW_CHILD" ? Cascader.SHOW_CHILD : Cascader.SHOW_PARENT,
    maxTagCount: "responsive" as const,
    defaultValue: v.multiple
      ? [
          ["浙江省", "杭州市", "西湖区"],
          ["浙江省", "杭州市", "滨江区"],
        ]
      : null,
    options: v.async
      ? options.map((o, i) => (i === 0 ? o : { label: o.label, value: o.value, isLeaf: false }))
      : options,
  };
}

function create(host: HTMLElement, v: Record<string, unknown>, log: LogFn) {
  return new Cascader(host, {
    ...settings(v),
    loadData: v.async
      ? async (path: CascaderOption[]) => {
          const name = path[0]?.label;
          log(`正在加载${name}`);
          await new Promise((resolve) => setTimeout(resolve, 600));
          return options.find((o) => o.label === name)?.children ?? [];
        }
      : undefined,
    onChange: (value) => log(JSON.stringify(value)),
  });
}

function toCode(v: Record<string, unknown>) {
  const config = settings(v);
  const lazy = v.async
    ? `
  async loadData(path) {
    const data = ${JSON.stringify(areas)};
    await new Promise(resolve => setTimeout(resolve, 600));
    return Object.entries(data[path[0].value]).map(([value, districts]) => ({
      value, label: value, children: districts.map(d => ({ value: d, label: d }))
    }));
  },`
    : "";
  return {
    meta: PKG.cascader,
    symbol: "Cascader",
    stmt: `const cascader = new Cascader(el, {
  ...${JSON.stringify(config, null, 2)},${lazy}
  onChange: value => console.log(value)
});`,
  };
}

export default function CascaderPage() {
  return (
    <div className="demo-grid">
      <Playground
        title="Cascader 级联下拉框"
        desc="选择配送区域。浙江省已预载，展开其他省份可体验异步加载。勾选父级可全选下属区域。"
        fields={fields}
        create={create}
        toCode={toCode}
        hostStyle={{ width: 600 }}
        log
        full
      />
    </div>
  );
}
