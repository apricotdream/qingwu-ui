import type { FlowchartShape } from "./types";

export const FLOWCHART_SHAPES: ReadonlyArray<{ value: FlowchartShape; label: string }> = [
  { value: "rounded", label: "圆角矩形" },
  { value: "rectangle", label: "矩形" },
  { value: "circle", label: "圆形" },
  { value: "ellipse", label: "椭圆" },
  { value: "diamond", label: "菱形" },
  { value: "parallelogram", label: "平行四边形" },
];

export const SHAPES = {
  rounded: {
    left: 2,
    right: 152,
    clean: "M11 2 H143 Q152 2 152 11 V85 Q152 94 143 94 H11 Q2 94 2 85 V11 Q2 2 11 2 Z",
    rough:
      "M11 3 Q47 1 78 3 T143 2 Q153 2 152 11 Q150 45 152 68 L151 85 Q153 94 143 93 Q108 95 76 93 T11 94 Q2 94 3 85 Q4 58 2 34 L3 12 Q2 3 11 3 Z",
  },
  rectangle: {
    left: 2,
    right: 152,
    clean: "M2 2 H152 V94 H2 Z",
    rough: "M3 3 Q53 1 101 3 L152 2 Q150 44 152 94 Q100 92 50 94 L2 93 Q4 49 3 3 Z",
  },
  circle: {
    left: 31,
    right: 123,
    clean: "M123 48 A46 46 0 1 1 31 48 A46 46 0 1 1 123 48 Z",
    rough:
      "M123 48 C125 74 103 95 77 94 C51 96 30 74 31 48 C29 23 51 1 77 2 C103 0 125 23 123 48 Z",
  },
  ellipse: {
    left: 2,
    right: 152,
    clean: "M152 48 A75 46 0 1 1 2 48 A75 46 0 1 1 152 48 Z",
    rough: "M152 48 C154 74 121 95 77 94 C34 96 1 73 2 48 C0 22 34 1 77 2 C121 0 154 23 152 48 Z",
  },
  diamond: {
    left: 2,
    right: 152,
    clean: "M77 2 L152 48 L77 94 L2 48 Z",
    rough: "M77 2 Q114 23 152 48 Q113 73 77 94 Q37 69 2 48 Q41 24 77 2 Z",
  },
  parallelogram: {
    left: 11,
    right: 143,
    clean: "M20 2 H152 L134 94 H2 Z",
    rough: "M20 3 Q61 1 106 3 L152 2 Q144 46 133 94 Q91 92 48 94 L3 93 Q12 47 20 3 Z",
  },
} as const;
