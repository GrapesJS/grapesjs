import grapesjs, { Editor } from '../../../../src';

describe('JsGenerator', () => {
  let editor: Editor;

  beforeEach(() => {
    editor = grapesjs.init({ headless: true });
    editor.Components.addType('with-script', {
      model: {
        defaults: {
          script(this: HTMLElement) {
            this.title = 'ran';
          },
        },
      },
    });
    editor.Components.addType('with-props', {
      model: {
        defaults: {
          text: 'props',
          'script-props': ['text'],
          script(this: HTMLElement, props: { text: string }) {
            this.title = props.text;
          },
        },
      },
    });
  });

  afterEach(() => {
    editor.destroy();
    document.body.innerHTML = '';
  });

  test.each([
    ['with-script', 'ran'],
    ['with-props', 'props'],
  ])('runs the script of a `%s` component with any id', (type, title) => {
    const ids = ['valid-id', '2024-offers', 'section.1', 'a:b', `it's "5"`];
    editor.addComponents(ids.map((id) => ({ type, attributes: { id } })));
    document.body.innerHTML = editor.getHtml();
    new Function(editor.getJs())();

    expect(ids.map((id) => document.getElementById(id)!.title)).toEqual(ids.map(() => title));
  });
});
