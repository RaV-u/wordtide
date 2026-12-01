import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applySwaps, listenForKeyboardActivation, readableTextNodes, restore, SWAP_CLASS } from '../src/lib/dom';
import { PACKS } from '../src/lib/pack';
import { createPlanner } from '../src/lib/swap';

function swapPage() {
  const plan = createPlanner(PACKS['en-es'], { level: 1, progress: {}, density: 'high' });
  for (const node of readableTextNodes(document.body)) applySwaps(node, plan(node.data));
}
const shown = () => [...document.querySelectorAll(`.${SWAP_CLASS}`)].map((el) => el.textContent);

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('swapping a page', () => {
  it('swaps words in prose and keeps the original for hover', () => {
    document.body.innerHTML = '<p>The <b>house</b> was quiet.</p>';
    swapPage();
    const el = document.querySelector<HTMLElement>(`.${SWAP_CLASS}`)!;
    expect(el.textContent).toBe('casa');
    expect(el.title).toBe('house');
    expect(document.body.textContent).toBe('The casa was quiet.');
  });

  it('advertises the card and opens it from Enter or Space without following a link', () => {
    document.body.innerHTML = '<p><a href="/next">house</a></p>';
    swapPage();
    const word = document.querySelector<HTMLElement>(`.\${SWAP_CLASS}`)!;
    expect(word.getAttribute('aria-haspopup')).toBe('dialog');

    const open = vi.fn();
    const stopListening = listenForKeyboardActivation(document, open);
    try {
      word.focus();
      for (const key of ['Enter', ' ']) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        word.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
        expect(open).toHaveBeenLastCalledWith(word);
      }
      expect(open).toHaveBeenCalledTimes(2);
    } finally {
      stopListening();
    }
  });

  it('leaves code, form fields, editors, scripts and styles untouched', () => {
    document.body.innerHTML = `
      <code>house</code><pre>house</pre><textarea>house</textarea>
      <div contenteditable="true">house</div><div contenteditable><span>house</span></div>
      <script>var house = 1</script><style>.house{}</style><button>house</button>
      <span aria-hidden="true">house</span><span translate="no">house</span>`;
    const before = document.body.innerHTML;
    swapPage();
    expect(document.body.innerHTML).toBe(before);
  });

  it('does not swap inside words it already swapped', () => {
    document.body.innerHTML = '<p>house</p>';
    swapPage();
    swapPage();
    expect(shown()).toEqual(['casa']);
  });

  it('restores the page exactly, for one word or all of them', () => {
    const pad = ' and so on'.repeat(4);
    const html = `<p>My house${pad} my car${pad} my dog.</p>`;
    document.body.innerHTML = html;
    swapPage();
    expect(shown()).toEqual(['casa', 'coche', 'perro']);
    restore(document.body, 'car');
    expect(shown()).toEqual(['casa', 'perro']);
    restore(document.body);
    expect(document.body.innerHTML).toBe(html);
    expect(document.querySelector('p')!.childNodes).toHaveLength(1);
  });

  it('finds a text node given on its own, but not one in code', () => {
    document.body.innerHTML = '<p>The house</p><code>the house</code>';
    const [prose, code] = [document.querySelector('p')!.firstChild!, document.querySelector('code')!.firstChild!];
    expect(readableTextNodes(prose)).toEqual([prose]);
    expect(readableTextNodes(code)).toEqual([]);
  });
});
