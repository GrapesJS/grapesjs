import grapesjs from '../../../src';
import Frame from '../../../src/canvas/model/Frame';
import FrameView from '../../../src/canvas/view/FrameView';
import EditorModel from '../../../src/editor/model/Editor';
import ComponentView from '../../../src/dom_components/view/ComponentView';

describe('Canvas frame accessible name', () => {
  let em: EditorModel;

  afterEach(() => {
    em.destroy();
  });

  const createFrame = () => new FrameView(new Frame(em.Canvas, {}));

  test('names the editor iframe by default', () => {
    em = new EditorModel({});
    const view = createFrame();
    expect(view.el.tagName).toBe('IFRAME');
    expect(view.el.title).toBe('Editor canvas');
    expect(view.el.hasAttribute('allowfullscreen')).toBe(true);
  });

  test('uses the configured translation', () => {
    em = new EditorModel({
      i18n: {
        locale: 'fr',
        detectLocale: false,
        messagesAdd: { fr: { canvas: { frameTitle: 'Zone de contenu' } } },
      },
    });
    expect(createFrame().el.title).toBe('Zone de contenu');
  });

  test('falls back to English when the locale has no frame title', () => {
    em = new EditorModel({ i18n: { locale: 'fr', detectLocale: false } });
    expect(createFrame().el.title).toBe('Editor canvas');
  });

  test('does not render a removed frame when a late iframe load arrives', () => {
    em = new EditorModel({});
    const view = createFrame();
    const doc = document.implementation.createHTMLDocument();
    jest.spyOn(view, 'getDoc').mockReturnValue(doc);
    jest.spyOn(view, 'getWindow').mockReturnValue(window);
    jest.spyOn(view, 'renderHead').mockImplementation(() => {});
    const renderBody = jest.spyOn(view, 'renderBody').mockImplementation(() => {});
    view.renderScripts();

    view.remove();
    view.el.dispatchEvent(new Event('load'));

    expect(renderBody).not.toHaveBeenCalled();
  });

  test('Releases CSS rule views when the canvas frame is removed', () => {
    em = new EditorModel({});
    const view = createFrame();
    const doc = document.implementation.createHTMLDocument();
    jest.spyOn(view, 'getDoc').mockReturnValue(doc);
    const rule = em.Css.setRule('.test', { color: 'red' });
    const rootOptions = { model: view.model.getComponent(), config: { em, frameView: view } };
    const rootView = new ComponentView(rootOptions);
    view._onRootMount(rootView);
    expect(rule.views).toHaveLength(1);
    view._onRootMount(rootView);
    expect(rule.views).toHaveLength(1);
    view.remove();
    expect(rule.views).toHaveLength(0);
    rootView.remove();
  });
});

describe('Shallow editor CSP nonce', () => {
  test('nonces the <style> elements of the hidden shallow canvas', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const editor = grapesjs.init({ container, cspNonce: 'n0nce' });
    const { shallow } = editor.getModel();
    const shallowCanvasEl = shallow.Canvas.getElement();
    const frameView = shallow.Canvas.getFrame()!.view!;
    // jsdom doesn't load the about:blank iframe on its own
    frameView.renderBody();

    expect(shallowCanvasEl.querySelector<HTMLStyleElement>('style[data-canvas-style]')!.nonce).toBe('n0nce');
    expect(frameView.getBody().querySelector('style')!.nonce).toBe('n0nce');
    editor.destroy();
  });
});
