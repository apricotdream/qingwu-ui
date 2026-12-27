export type CascaderPath = (string | number)[];
export type CascaderValue<Multiple extends boolean> = Multiple extends true
  ? CascaderPath[]
  : CascaderPath | null;

export interface CascaderOption {
  value: string | number;
  label: string;
  disabled?: boolean;
  children?: CascaderOption[];
  /** 无 children 时，设为 false 表示展开时请求下一级。 */
  isLeaf?: boolean;
}

export interface CascaderOptions<Multiple extends boolean = false> {
  options: CascaderOption[];
  multiple?: Multiple;
  value?: CascaderValue<Multiple>;
  defaultValue?: CascaderValue<Multiple>;
  placeholder?: string;
  disabled?: boolean;
  defaultOpen?: boolean;
  expandTrigger?: "click" | "hover";
  /** 展开下一级的延迟（毫秒）。默认点击 100、悬停 220，设为 0 立即展开。 */
  expandDelay?: number;
  loadData?: (path: CascaderOption[]) => Promise<CascaderOption[]>;
  maxTagCount?: number | "responsive";
  /** 全选时默认合并为父路径，SHOW_CHILD 展示每条子路径。 */
  showCheckedStrategy?: "SHOW_CHILD" | "SHOW_PARENT";
  onChange?: (value: CascaderValue<Multiple>) => void;
  onOpenChange?: (open: boolean) => void;
}
