import { createElement } from 'react';
import { blocks } from '../prose.mjs';
function render(n, key) {
  if (!n.tagName) return n.value;
  const props = { key };
  if (n.tagName === 'a')
    Object.assign(props, {
      href: n.attrs.find((a) => a.name === 'href').value,
      target: '_blank',
      rel: 'noopener noreferrer',
    });
  return createElement(n.tagName, props, ...n.childNodes.map(render));
}
export function Prose({ text }) {
  return <div className="markdown">{blocks(text).map(render)}</div>;
}
