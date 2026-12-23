export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {},
  ...children: Array<Node | string | null | false>
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  const { class: cls, ...rest } = props;
  Object.assign(el, rest);
  if (cls) el.className = cls;
  for (const c of children) if (c !== null && c !== false) el.append(c);
  return el;
}

export const button = (label: string, onclick: () => void, props: Partial<HTMLButtonElement> & { class?: string } = {}) =>
  h('button', { type: 'button', ...props, onclick }, label);
