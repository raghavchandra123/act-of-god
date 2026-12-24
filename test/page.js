const VOID = new Set(['br', 'path', 'circle', 'rect', 'ellipse', 'input', 'img', 'use', 'image']), UNSEEN = new Set(['title', 'style', 'script']);

class Node {
  constructor(tag) { this.tag = tag; this.kids = []; this.at = {}; this.up = null; this.className = ''; this.hidden = false; this.style = { setProperty() {} }; this.dataset = {}; this.tabIndex = -1; }
  get id() { return this.at.id ?? ''; } set id(v) { this.at.id = v; }
  get children() { return this.kids.filter(k => k instanceof Node); } get firstChild() { return this.kids[0] ?? null; } get lastChild() { return this.kids.at(-1) ?? null; } get firstElementChild() { return this.children[0] ?? null; }
  get textContent() { return this.kids.map(k => (k instanceof Node ? k.textContent : k)).join(''); } set textContent(v) { this.kids = v === '' ? [] : [String(v)]; }
  get innerHTML() { return this.html ?? ''; } set innerHTML(v) { this.html = v; this.kids = []; parse(v, this); }
  get classList() { const n = this, all = () => n.className.split(/\s+/).filter(Boolean), set = a => { n.className = a.join(' '); }; return { add: (...c) => set([...new Set([...all(), ...c])]), remove: (...c) => set(all().filter(x => !c.includes(x))), contains: c => all().includes(c), toggle: (c, on = !all().includes(c)) => { set(on ? [...new Set([...all(), c])] : all().filter(x => x !== c)); return on; } }; }
  append(...k) { for (const x of k) { if (x instanceof Node) { x.remove(); x.up = this; } this.kids.push(x instanceof Node ? x : String(x)); } } prepend(...k) { const old = this.kids; this.kids = []; this.append(...k); this.kids.push(...old); } replaceChildren(...k) { this.kids = []; this.append(...k); } remove() { if (this.up) this.up.kids = this.up.kids.filter(k => k !== this); this.up = null; }
  setAttribute(k, v) { this.at[k] = String(v); if (k === 'class') this.className = String(v); if (k === 'hidden') this.hidden = true; } getAttribute(k) { return this.at[k] ?? null; } removeAttribute(k) { delete this.at[k]; } toggleAttribute(k, on) { if (on) this.at[k] = ''; else delete this.at[k]; }
  addEventListener() {} focus() {} scrollIntoView() {} closest() { return null; }
  all() { return this.children.flatMap(k => [k, ...k.all()]); }
  is(q) { return q.split(',').some(one => { const [, tag, rest] = one.trim().match(/^([a-z0-9]*)(.*)$/i); return (!tag || this.tag === tag) && [...rest.matchAll(/([#.])([\w-]+)/g)].every(([, k, v]) => (k === '#' ? this.id === v : this.classList.contains(v))); }); }
  querySelectorAll(q) { const last = q.trim().split(/\s+/).at(-1); return this.all().filter(n => n.is(last)); } querySelector(q) { return this.querySelectorAll(q)[0] ?? null; }
}

function parse(html, root) {
  const open = [root]; for (const [, close, tag, attrs, self, text] of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g)) {
    if (text !== undefined) { open.at(-1).kids.push(text.replace(/&amp;/g, '&')); continue; } if (close) { if (open.length > 1) open.pop(); continue; }
    const n = new Node(tag.toLowerCase()); for (const [, k, v] of attrs.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) n.setAttribute(k, v ?? ''); open.at(-1).append(n); if (!self && !VOID.has(n.tag)) open.push(n);
  }
}

export function page(...ids) { const root = new Node('body'); for (const id of ids) { const n = new Node('div'); n.id = id; root.append(n); } globalThis.document = { createElement: t => new Node(t), getElementById: id => root.all().find(n => n.id === id) ?? null, addEventListener() {} }; globalThis.addEventListener ??= () => {}; return root; }

export const seen = (n, skip = () => false) => (n.hidden || UNSEEN.has(n.tag) || n.classList.contains('sr') || skip(n) ? [] : n.kids.flatMap(k => (k instanceof Node ? (k.tag === 'kbd' && k.textContent.trim().length < 2 ? [] : seen(k, skip)) : k.split(/\s+/).filter(w => /[\p{L}\d]/u.test(w)))));
export const said = n => (UNSEEN.has(n.tag) ? '' : [n.getAttribute('aria-label') ?? n.kids.map(k => (k instanceof Node ? (k.getAttribute('aria-hidden') === 'true' ? '' : said(k)) : k)).join(' ')].join(' ').replace(/\s+/g, ' ').trim());
