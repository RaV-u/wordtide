import type { Swap } from './swap';

/** Class on every swapped word. Its `data-source` is the pack key, `data-original` the page text, `data-reading` how to read it. */
export const SWAP_CLASS = 'wordtide-word';

const SKIP_TAGS = new Set([
  'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'BUTTON',
  'CODE', 'PRE', 'KBD', 'SAMP', 'VAR', 'SVG', 'MATH', 'CANVAS', 'IFRAME', 'TITLE', 'HEAD',
]);

function isSkipped(el: Element | null): boolean {
  for (let node = el; node; node = node.parentElement) {
    if (SKIP_TAGS.has(node.tagName.toUpperCase())) return true;
    if (node.classList.contains(SWAP_CLASS)) return true;
    if (node instanceof HTMLElement && node.isContentEditable) return true;
    const editable = node.getAttribute('contenteditable');
    if (editable !== null && editable !== 'false') return true;
    if (node.getAttribute('translate') === 'no' || node.getAttribute('aria-hidden') === 'true') return true;
  }
  return false;
}

/** Text nodes at or under `root` a reader would see as prose, in document order. */
export function readableTextNodes(root: Node): Text[] {
  const readable = (node: Node) => !!node.nodeValue?.trim() && !isSkipped(node.parentElement);
  if (root.nodeType === Node.TEXT_NODE) return readable(root) ? [root as Text] : [];
  const doc = root.ownerDocument ?? (root as Document);
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => (readable(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  return nodes;
}

/** Replaces each swap's range in `node` with a swapped-word element. Swaps must be in order. */
export function applySwaps(node: Text, swaps: Swap[]): void {
  if (swaps.length === 0) return;
  const doc = node.ownerDocument;
  const text = node.data;
  const parts = doc.createDocumentFragment();
  let cursor = 0;
  for (const swap of swaps) {
    parts.append(text.slice(cursor, swap.start));
    const el = doc.createElement('span');
    el.className = SWAP_CLASS;
    el.textContent = swap.shown;
    el.dataset.source = swap.entry.source;
    el.dataset.original = swap.original;
    el.title = swap.original;
    el.lang = swap.lang;
    if (swap.entry.reading) el.dataset.reading = swap.entry.reading;
    el.tabIndex = 0;
    el.setAttribute('aria-haspopup', 'dialog');
    if (swap.learning) el.dataset.state = 'learning';
    parts.append(el);
    cursor = swap.end;
  }
  parts.append(text.slice(cursor));
  node.replaceWith(parts);
}

/** Activate a focused swapped word with Enter or Space, without triggering a link or page scroll. */
export function listenForKeyboardActivation(
  root: Document,
  onOpen: (el: HTMLElement) => void
): () => void {
  const onKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const el = target.closest<HTMLElement>(`.${SWAP_CLASS}`);
    if (!(el instanceof HTMLElement)) return;
    event.preventDefault();
    event.stopPropagation();
    onOpen(el);
  };
  root.addEventListener('keydown', onKeydown, true);
  return () => root.removeEventListener('keydown', onKeydown, true);
}

/** Puts the page's own words back, for every swapped word or only those with `source`. */
export function restore(root: ParentNode, source?: string): void {
  for (const el of root.querySelectorAll<HTMLElement>(`.${SWAP_CLASS}`)) {
    if (source !== undefined && el.dataset.source !== source) continue;
    const parent = el.parentNode;
    el.replaceWith(el.dataset.original ?? '');
    parent?.normalize();
  }
}
