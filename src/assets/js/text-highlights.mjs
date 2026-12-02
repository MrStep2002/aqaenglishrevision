// Character offsets let highlights cross lines and survive changes to the markup.
export function offsetsForRange(passage, range) {
  const before = passage.ownerDocument.createRange();
  before.selectNodeContents(passage);
  before.setEnd(range.startContainer, range.startOffset);
  const start = before.toString().length;
  return { start, end: start + range.toString().length };
}

export function selectionOffsets(passage) {
  const selection = window.getSelection();
  if (!selection || !selection.rangeCount || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!passage.contains(range.startContainer) || !passage.contains(range.endContainer)) return null;
  const offsets = offsetsForRange(passage, range);
  const text = range.toString();
  offsets.start += text.length - text.trimStart().length;
  offsets.end -= text.length - text.trimEnd().length;
  return offsets.end > offsets.start ? offsets : null;
}

export function mergeHighlights(ranges) {
  const merged = [];
  for (const range of [...ranges].sort((a, b) => a.start - b.start)) {
    const previous = merged[merged.length - 1];
    if (previous && range.start <= previous.end) previous.end = Math.max(previous.end, range.end);
    else merged.push({ ...range });
  }
  return merged;
}

export function renderHighlights(passage, ranges, className) {
  passage.querySelectorAll('.' + className).forEach(mark => mark.replaceWith(...mark.childNodes));
  passage.normalize();
  if (!ranges.length) return;

  const document = passage.ownerDocument;
  const walker = document.createTreeWalker(passage, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let node;
  let offset = 0;
  while ((node = walker.nextNode())) {
    nodes.push({ node, start: offset, end: offset + node.length });
    offset += node.length;
  }
  for (const item of nodes) {
    const overlapping = ranges.filter(range => range.start < item.end && range.end > item.start);
    if (!overlapping.length) continue;
    const fragment = document.createDocumentFragment();
    const text = item.node.data;
    let cursor = 0;
    for (const range of overlapping) {
      const start = Math.max(range.start, item.start) - item.start;
      const end = Math.min(range.end, item.end) - item.start;
      fragment.append(document.createTextNode(text.slice(cursor, start)));
      const mark = document.createElement('mark');
      mark.className = className;
      mark.textContent = text.slice(start, end);
      fragment.append(mark);
      cursor = end;
    }
    fragment.append(document.createTextNode(text.slice(cursor)));
    item.node.replaceWith(fragment);
  }
}
