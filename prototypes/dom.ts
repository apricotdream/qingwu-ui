export function requireElement<T extends Element = HTMLElement>(
  selector: string,
  parent: ParentNode = document,
): T {
  const element = parent.querySelector<T>(selector);
  if (!element) throw new Error(`找不到原型元素 ${selector}`);
  return element;
}
