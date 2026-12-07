import { each, isArray, isString, isUndefined } from 'underscore';
import { ObjectAny } from '../common';

type vNode = {
  tag?: string;
  attributes?: ObjectAny;
  children?: vNode[];
};

type ChildHTML = HTMLElement | string;

type ClassNameInputType = string | number | boolean | null | undefined;

type ClassNameInput = ClassNameInputType | Array<ClassNameInputType>;

const KEY_TAG = 'tag';
const KEY_ATTR = 'attributes';
const KEY_CHILD = 'children';

export const motionsEv = 'transitionend oTransitionEnd transitionend webkitTransitionEnd';

/** Set a CSP nonce on a `<style>` element, when one is configured */
export const setNonce = (el: HTMLElement, nonce?: string) => nonce && (el.nonce = nonce);

/** The ` nonce="…"` attribute for `<style>` markup, when a CSP nonce is configured */
export const nonceAttr = (nonce?: string) => (nonce ? ` nonce="${nonce.replace(/"/g, '&quot;')}"` : '');

/**
 * Parse an HTML string into nodes of `doc`, applying its `style` attributes through CSSOM.
 * A Content-Security-Policy without `'unsafe-inline'` in `style-src` blocks style attributes in markup,
 * but not `el.style`. DOMParser's document has no CSP, so parsing there reports nothing
 * (unlike an `innerHTML` setter, which Chrome checks against the page CSP even on an inert document).
 */
/** Opening markup that keeps a table fragment (`<td>`, `<tr>`…), and the element it ends up in */
const tableContexts: Record<string, [string, string]> = {
  td: ['<table><tbody><tr>', 'tr'],
  th: ['<table><tbody><tr>', 'tr'],
  tr: ['<table><tbody>', 'tbody'],
  thead: ['<table>', 'table'],
  tbody: ['<table>', 'table'],
  tfoot: ['<table>', 'table'],
  caption: ['<table>', 'table'],
  colgroup: ['<table>', 'table'],
};

let parser: DOMParser | undefined;

export const parseHtml = (html: string, doc: Document = document): ChildNode[] => {
  if (html === '') return [];

  // Fast path: without style attributes the page CSP has nothing to block
  if (!/\sstyle\s*=/i.test(html)) {
    const tpl = doc.createElement('template');
    tpl.innerHTML = html;
    return Array.from(tpl.content.childNodes).map((node) => doc.adoptNode(node));
  }

  // Table fragments are dropped outside a table, so parse them inside one
  const tag = /^\s*<(\w+)/.exec(html)?.[1].toLowerCase() || '';
  const [open, parent] = tableContexts[tag] || ['', 'body'];
  const parsed = (parser ??= new DOMParser()).parseFromString(`<body>${open}${html}`, 'text/html');
  const content = parsed.body.querySelector(parent) || parsed.body;
  const styled = Array.from(content.querySelectorAll<HTMLElement>('[style]'), (node) => {
    const css = node.getAttribute('style')!;
    node.removeAttribute('style');
    return { node, css };
  });
  // Copy first: adopting removes the node from the live `childNodes`
  const nodes = Array.from(content.childNodes).map((node) => doc.adoptNode(node));
  // After adopting: Chrome reports CSSOM writes in the template's document
  styled.forEach(({ node, css }) => (node.style.cssText = css));
  return nodes;
};

/** Set `style` through CSSOM: a Content-Security-Policy without `'unsafe-inline'` blocks only the attribute */
export const setStyleAttr = (el: Element, css: string) => ((el as HTMLElement).style.cssText = css);

export const isDoc = (el?: Node): el is Document => el?.nodeType === Node.DOCUMENT_NODE;

/**
 * Prevent the default of an event.
 * Events coming from the canvas frame are re-dispatched on the main document (see `createCustomEvent`),
 * so the original one, kept in `_parentEvent`, has to be prevented as well.
 */
export const preventDefault = (ev?: Event) => {
  if (!ev) return;
  ev.preventDefault();
  (ev as any)._parentEvent?.preventDefault();
};

export const removeEl = (el?: HTMLElement) => {
  const parent = el && el.parentNode;
  parent && parent.removeChild(el);
};

export function cx(...inputs: ClassNameInput[]): string {
  const inp = Array.isArray(inputs[0]) ? inputs[0] : [...inputs];
  return inp.filter(Boolean).join(' ');
}

export const find = (el: HTMLElement, query: string) => el.querySelectorAll(query);

export const attrUp = (el?: HTMLElement, attrs: ObjectAny = {}) =>
  el && el.setAttribute && each(attrs, (value, key) => el.setAttribute(key, value));

export const isVisible = (el?: HTMLElement) => {
  return el && !!(el.offsetWidth || el.offsetHeight || el.getClientRects?.().length);
};

export const empty = (node: HTMLElement) => {
  while (node.firstChild) node.removeChild(node.firstChild);
};

export const replaceWith = (oldEl: HTMLElement, newEl: HTMLElement) => {
  oldEl.parentNode?.replaceChild(newEl, oldEl);
};

export const appendAtIndex = (parent: HTMLElement | DocumentFragment, child: ChildHTML, index?: number) => {
  const { childNodes } = parent;
  const total = childNodes.length;
  const at = isUndefined(index) ? total : index;

  if (isString(child)) {
    child = parseHtml(child, parent.ownerDocument || (parent as Node as Document)).pop() as HTMLElement;
  }

  if (at >= total) {
    parent.appendChild(child);
  } else {
    parent.insertBefore(child, childNodes[at]);
  }
};

export const append = (parent: HTMLElement, child: ChildHTML) => appendAtIndex(parent, child);

export const createEl = (tag: string, attrs: ObjectAny = {}, child?: ChildHTML) => {
  const el = document.createElement(tag);
  attrs && each(attrs, (value, key) => (key === 'style' ? setStyleAttr(el, value) : el.setAttribute(key, value)));

  if (child) {
    if (isString(child)) el.replaceChildren(...parseHtml(child));
    else el.appendChild(child);
  }

  return el;
};

export const createText = (str: string) => document.createTextNode(str);

// Unfortunately just creating `KeyboardEvent(e.type, e)` is not enough,
// the keyCode/which will be always `0`. Even if it's an old/deprecated
// property keymaster (and many others) still use it... using `defineProperty`
// hack seems the only way
export const createCustomEvent = (e: any, cls: any) => {
  let oEvent: any;
  const { type } = e;
  try {
    // @ts-ignore
    oEvent = new window[cls](type, e);
  } catch (err) {
    oEvent = document.createEvent(cls);
    oEvent.initEvent(type, true, true);
  }
  oEvent._parentEvent = e;
  if (type.indexOf('key') === 0) {
    oEvent.keyCodeVal = e.keyCode;
    ['keyCode', 'which'].forEach((prop) => {
      Object.defineProperty(oEvent, prop, {
        get() {
          return this.keyCodeVal;
        },
      });
    });
  }
  return oEvent;
};

/**
 * Append an array of vNodes to an element
 * @param {HTMLElement} node HTML element
 * @param {Array} vNodes Array of node objects
 */
export const appendVNodes = (node: HTMLElement, vNodes: vNode | vNode[] = []) => {
  const vNodesArr = Array.isArray(vNodes) ? vNodes : [vNodes];
  vNodesArr.forEach((vnode) => {
    const tag = vnode[KEY_TAG] || 'div';
    const attr = vnode[KEY_ATTR] || {};
    const el = document.createElement(tag);

    each(attr, (value, key) => {
      el.setAttribute(key, value);
    });

    node.appendChild(el);
  });
};

/**
 * Check if element is a text node
 * @param  {Node} el
 * @return {Boolean}
 */
export const isTextNode = (el?: Node): el is Text => el?.nodeType === Node.TEXT_NODE;

/**
 * Check if element is a comment node
 * @param  {Node} el
 * @return {Boolean}
 */
export const isCommentNode = (el?: Node): el is Comment => el?.nodeType === Node.COMMENT_NODE;

/**
 * Check if taggable node
 * @param  {Node} el
 * @return {Boolean}
 */
export const isTaggableNode = (el?: Node) => el && !isTextNode(el) && !isCommentNode(el);

/**
 * Get DOMRect of the element.
 * @param el
 * @returns {DOMRect}
 */
export const getElRect = (el?: Element) => {
  const def = {
    top: 0,
    left: 0,
    width: 0,
    height: 0,
  };
  if (!el) return def;
  let rectText;

  if (isTextNode(el)) {
    if (!el.parentNode) return def;
    const range = el.ownerDocument.createRange();
    range.selectNode(el);
    rectText = range.getBoundingClientRect();
    range.detach();
  }

  return rectText || (el.getBoundingClientRect ? el.getBoundingClientRect() : def);
};

/**
 * Get document scroll coordinates
 */
export const getDocumentScroll = (el?: HTMLElement) => {
  const doc = el?.ownerDocument || document;
  const docEl = doc.documentElement;
  const win = doc.defaultView || window;

  return {
    x: (win.pageXOffset || docEl.scrollLeft || 0) - (docEl.clientLeft || 0),
    y: (win.pageYOffset || docEl.scrollTop || 0) - (docEl.clientTop || 0),
  };
};

export const getKeyCode = (ev: KeyboardEvent) => ev.which || ev.keyCode;

export const getKeyChar = (ev: KeyboardEvent) => String.fromCharCode(getKeyCode(ev));

export const getPointerEvent = (ev: any): PointerEvent => (ev.touches && ev.touches[0] ? ev.touches[0] : ev);

export const isEscKey = (ev: KeyboardEvent) => getKeyCode(ev) === 27;

export const isEnterKey = (ev: KeyboardEvent) => getKeyCode(ev) === 13;

export const hasCtrlKey = (ev: WheelEvent) => ev.ctrlKey;

export const hasModifierKey = (ev: WheelEvent) => hasCtrlKey(ev) || ev.metaKey;

// Ref: https://stackoverflow.com/a/10162353
export const doctypeToString = (dt?: DocumentType | null) => {
  if (!dt) return '';
  const { name, publicId, systemId } = dt;
  const pubId = publicId ? ` PUBLIC "${publicId}"` : '';
  const sysId = !publicId && systemId ? ` SYSTEM "${systemId}"` : '';
  return `<!DOCTYPE ${name}${pubId}${sysId}>`;
};

export const attrToString = (attrs: ObjectAny = {}) => {
  const res: string[] = [];
  each(attrs, (value, key) => res.push(`${key}="${value}"`));
  return res.join(' ');
};

export const on = <E extends Event = Event>(
  el: EventTarget | EventTarget[],
  ev: string,
  fn: (ev: E) => void,
  opts?: boolean | AddEventListenerOptions,
) => {
  const evs = ev.split(/\s+/);
  const els = isArray(el) ? el : [el];

  evs.forEach((ev) => {
    els.forEach((el) => el?.addEventListener(ev, fn as EventListener, opts));
  });
};

export const off = <E extends Event = Event>(
  el: EventTarget | EventTarget[],
  ev: string,
  fn: (ev: E) => void,
  opts?: boolean | AddEventListenerOptions,
) => {
  const evs = ev.split(/\s+/);
  const els = isArray(el) ? el : [el];

  evs.forEach((ev) => {
    els.forEach((el) => el?.removeEventListener(ev, fn as EventListener, opts));
  });
};

export const processDataGjsAttributeHyphen = (str: string): string => {
  const camelCased = str.replace(/-([a-zA-Z0-9])/g, (_, char) => char.toUpperCase());

  return camelCased;
};
