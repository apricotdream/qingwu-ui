"use client";

import { createElement, memo, useEffect, useRef } from "react";
import { type MarkdownOptions, type MarkdownView, mountMarkdown } from "./index";

export interface QingWuMarkdownProps extends MarkdownOptions {
  content: string;
  className?: string;
}

export const QingWuMarkdown = memo(function QingWuMarkdown({
  content,
  className,
  math,
  mermaid,
  streaming,
  showCursor,
  codeCopy,
  codeHighlight,
}: QingWuMarkdownProps) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<MarkdownView | null>(null);

  useEffect(() => {
    const options = {
      math,
      mermaid,
      streaming,
      showCursor,
      codeCopy: codeCopy ?? true,
      codeHighlight,
    };
    if (view.current) view.current.update(content, options);
    else if (root.current) view.current = mountMarkdown(root.current, content, options);
  }, [content, math, mermaid, streaming, showCursor, codeCopy, codeHighlight]);

  useEffect(
    () => () => {
      view.current?.destroy();
      view.current = null;
    },
    [],
  );

  return createElement("div", { className }, createElement("div", { ref: root }));
});
