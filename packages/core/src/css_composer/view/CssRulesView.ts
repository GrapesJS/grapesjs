import { bindAll } from 'underscore';

import { View } from '../../common';
import { createEl, setNonce } from '../../utils/dom';
import CssRuleView from './CssRuleView';
import CssGroupRuleView from './CssGroupRuleView';
import EditorModel from '../../editor/model/Editor';
import CssRule from '../model/CssRule';

const getBlockId = (pfx: string, order?: string | number) => `${pfx}${order ? `-${parseFloat(order as string)}` : ''}`;

export default class CssRulesView extends View {
  atRules: Record<string, Text>;
  config: Record<string, any>;
  em: EditorModel;
  pfx: string;
  renderStarted?: boolean;
  private ruleContainers: Record<string, HTMLElement> = {};
  private ruleViews = new Map<string, CssRuleView>();

  constructor(o: any) {
    super(o);
    bindAll(this, 'sortRules');

    const config = o.config || {};
    this.atRules = {};
    this.config = config;
    this.em = config.em;
    this.pfx = config.stylePrefix || '';
    this.className = this.pfx + 'rules';
    const coll = this.collection;
    this.listenTo(coll, 'add', this.addTo);
    this.listenTo(coll, 'remove', this.removeFromCollection);
    this.listenTo(coll, 'reset', this.render);
  }

  private clearRuleViews() {
    this.ruleViews.forEach((view) => view.remove());
    this.ruleViews.clear();
  }

  private removeFromCollection(model: CssRule) {
    this.ruleViews.delete(model.cid);
    if (model.get('atRuleType') !== 'keyframes') return;

    const atRule = model.getAtRule();
    const stylesheet = this.atRules[atRule]?.parentElement;
    // The rule view has removed its step. If only the braces remain, remove the stylesheet.
    if (stylesheet?.childNodes.length === 2) {
      stylesheet.remove();
      delete this.atRules[atRule];
    }
  }

  remove() {
    // Detach the whole rules tree before removing its individual stylesheets.
    super.remove();
    this.clearRuleViews();
    this.atRules = {};
    this.ruleContainers = {};
    return this;
  }

  /**
   * Add to collection
   * @param {Object} model
   * @private
   * */
  addTo(model: CssRule) {
    this.addToCollection(model);
  }

  /**
   * Add new object to collection
   * @param {Object} model
   * @param {Object} fragmentEl
   * @return {Object}
   * @private
   * */
  addToCollection(model: CssRule, fragmentEl?: DocumentFragment) {
    // If the render is not yet started
    if (!this.renderStarted) {
      return;
    }

    const { config } = this;
    const opts = { model, config };
    let rendered, view;

    // Render keyframes of the same name together. Keep each view's text node
    // in the stylesheet so subsequent edits update the canvas.
    if (model.get('atRuleType') === 'keyframes') {
      const atRule = model.getAtRule();
      let closingBrace = this.atRules[atRule];

      if (!closingBrace) {
        const styleEl = document.createElement('style');
        setNonce(styleEl, this.em?.config.cspNonce);
        closingBrace = document.createTextNode('}');
        styleEl.appendChild(document.createTextNode(`${atRule}{`));
        styleEl.appendChild(closingBrace);
        this.atRules[atRule] = closingBrace;
        rendered = styleEl;
      }

      view = new CssGroupRuleView(opts);
      closingBrace.before(view.render().el);
    } else {
      view = new CssRuleView(opts);
      rendered = view.render().el;
    }

    this.ruleViews.set(model.cid, view);

    const clsName = this.className!;
    const mediaText = model.get('mediaText');
    const defaultBlockId = getBlockId(clsName);
    let blockId = defaultBlockId;

    // If the rule contains a media query it might have a different container
    // for it (eg. rules created with Device Manager)
    if (mediaText) {
      blockId = getBlockId(clsName, this.getMediaWidth(mediaText));
    }

    if (rendered) {
      const contRules = this.ruleContainers[blockId] || this.ruleContainers[defaultBlockId];
      contRules?.appendChild(rendered);
    }

    return rendered;
  }

  getMediaWidth(mediaText: string) {
    return mediaText && mediaText.replace(`(${this.em.getConfig().mediaCondition}: `, '').replace(')', '');
  }

  sortRules(a: number, b: number) {
    const { em } = this;
    const isMobFirst = (em.getConfig().mediaCondition || '').indexOf('min-width') !== -1;

    if (!isMobFirst) return 0;

    const left = isMobFirst ? a : b;
    const right = isMobFirst ? b : a;

    return left - right;
  }

  render() {
    // Remove the containers together so per-rule cleanup runs off the live canvas.
    this.$el.empty();
    this.clearRuleViews();
    this.renderStarted = true;
    this.atRules = {};
    this.ruleContainers = {};
    const { em, $el, collection } = this;
    const cls = this.className!;
    const frag = document.createDocumentFragment();
    // Create devices related DOM structure, ensure also to have a default container
    const prs = em.Devices.getAll().pluck('priority').sort(this.sortRules) as number[];
    prs.every((pr) => pr) && prs.unshift(0);
    prs.forEach((pr) => {
      const id = getBlockId(cls, pr);
      const container = createEl('div', { id });
      this.ruleContainers[id] = this.ruleContainers[id] || container;
      frag.appendChild(container);
    });

    collection.each((model) => this.addToCollection(model, frag));
    $el.append(frag);
    $el.attr('class', cls);
    return this;
  }
}
