import { parseFragment } from 'parse5';

// Only called with validated, canonical prose. The canvas and panel share
// these runs. No browser HTML injection, including for literal angle brackets.
export const blocks = (html) => parseFragment(html).childNodes;
export function lines(html) {
  const rows = [];
  let row;
  function start(prefix = '') {
    row = { runs: [], bullet: !!prefix };
    rows.push(row);
    if (prefix) row.runs.push({ text: prefix });
  }
  function visit(n, bold = false, italic = false) {
    const t = n.tagName;
    if (t === 'br') return start();
    if (t === 'li')
      start(
        n.parentNode.tagName === 'ol'
          ? n.parentNode.childNodes.filter((c) => c.tagName === 'li').indexOf(n) + 1 + '. '
          : '• ',
      );
    if (t === 'p') start();
    if (n.nodeName === '#text') {
      for (const [i, text] of n.value.split(/\r?\n/).entries()) {
        if (!row || i) start();
        row.runs.push({ text, bold, italic });
      }
    }
    for (const c of n.childNodes ?? []) visit(c, bold || t === 'strong', italic || t === 'em');
  }
  for (const n of blocks(html)) visit(n);
  return rows;
}
