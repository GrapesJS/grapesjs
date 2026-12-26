import ParserHtml from '../../../../src/parser/model/ParserHtml';
import ParserCss from '../../../../src/parser/model/ParserCss';
import DomComponents from '../../../../src/dom_components';
import Editor from '../../../../src/editor/model/Editor';
import { CSS_BG_STR } from './ParserCss';

describe('ParserHtml', () => {
  let obj: ParserHtml;
  let em: Editor;

  beforeEach(() => {
    em = new Editor({});
    const dom = new DomComponents(em);
    obj = new ParserHtml(em, {
      textTags: ['br', 'b', 'i', 'u'],
      textTypes: ['text', 'textnode', 'comment'],
      returnArray: true,
    });
    obj.compTypes = dom.componentTypes;
  });

  afterEach(() => {
    em.destroy();
  });

  test('Extend parser input', () => {
    const str = '<div></div>';
    const result = { tagName: 'div' };
    em.on(em.Parser.events.htmlBefore, (opts) => {
      opts.input += str;
    });
    expect(obj.parse(str).html).toEqual([result, result]);
  });

  test('Simple div node', () => {
    const str = '<div></div>';
    const result = [{ tagName: 'div' }];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Simple article node', () => {
    const str = '<article></article>';
    const result = [{ tagName: 'article' }];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Node with attributes', () => {
    const str = '<div id="test1" class="test2 test3" data-one="test4" strange="test5"></div>';
    const result = [
      {
        tagName: 'div',
        classes: ['test2', 'test3'],
        attributes: {
          'data-one': 'test4',
          id: 'test1',
          strange: 'test5',
        },
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Parse style string to object', () => {
    const str = 'color:black; width:100px; --test:value;';
    const result = {
      color: 'black',
      width: '100px',
      '--test': 'value',
    };
    expect(obj.parseStyle(str)).toEqual(result);
  });

  test('Parse style string with values containing colon to object', () => {
    const str = 'background-image:url("https://some-website.ex"); --test:value;';
    const result = {
      'background-image': 'url("https://some-website.ex")',
      '--test': 'value',
    };
    expect(obj.parseStyle(str)).toEqual(result);
  });

  test('Parse style string with values containing semicolon to object', () => {
    const str =
      'background-image:url(data:image/png;base64,iVBORw0KGgo=); ' +
      'mask-image:url(\'data:image/svg+xml;utf8,<svg></svg>\'); content:"a;b"; --test:value;';
    const result = {
      'background-image': 'url("data:image/png;base64,iVBORw0KGgo=")',
      'mask-image': "url('data:image/svg+xml;utf8,<svg></svg>')",
      content: '"a;b"',
      '--test': 'value',
    };
    expect(obj.parseStyle(str)).toEqual(result);
  });

  test('Parse repeated declarations using native CSS parser semantics', () => {
    expect(obj.parseStyle(CSS_BG_STR)).toEqual({
      'background-image': 'linear-gradient(rgb(170, 170, 170), rgb(187, 187, 187))',
    });
  });

  test('Parse inline data URLs without consuming following declarations', () => {
    expect(
      obj.parse('<div style="background-image:url(data:image/png;base64,iVBORw0KGgo=);color:red"></div>').html,
    ).toEqual([
      {
        tagName: 'div',
        style: { 'background-image': 'url("data:image/png;base64,iVBORw0KGgo=")', color: 'red' },
      },
    ]);
  });

  test('Use the configured CSS parser without an editor', () => {
    const style = { test: ['first', 'second'] };
    const parser = new ParserHtml(undefined, { parserCss: () => [{ selectors: '.inline', style }] });

    expect(parser.parseStyle('test:first;test:second')).toEqual(style);
  });

  test('Parse style with comments', () => {
    expect(obj.parseStyle('/* color #ffffff; */ width: 100px; /* height: 10px; */')).toEqual({
      width: '100px',
    });
  });

  test('Parse style with broken comments', () => {
    expect(obj.parseStyle('/* color #ffffff; */ height: 50px; /* width: 10px; ')).toEqual({
      height: '50px',
    });
  });

  test('Parse class string to array', () => {
    const str = 'test1 test2    test3 test-4';
    const result = ['test1', 'test2', 'test3', 'test-4'];
    expect(obj.parseClass(str)).toEqual(result);
  });

  test('Parse class string to array with special classes', () => {
    const str = 'test1 test2    test3 test-4 gjs-test';
    const result = ['test1', 'test2', 'test3', 'test-4', 'gjs-test'];
    expect(obj.parseClass(str)).toEqual(result);
  });

  test('Parse class string separated by new lines and tabs', () => {
    const str = '\n\ttest1\n\ttest2\ttest3\r\ntest-4\n';
    const result = ['test1', 'test2', 'test3', 'test-4'];
    expect(obj.parseClass(str)).toEqual(result);
  });

  test('Style attribute is isolated', () => {
    const str = '<div id="test1" style="color:black; width:100px; --test:value;"></div>';
    const result = [
      {
        tagName: 'div',
        attributes: { id: 'test1' },
        style: {
          color: 'black',
          width: '100px',
          '--test': 'value',
        },
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Class attribute is isolated', () => {
    const str = '<div id="test1" class="test2 test3 test4"></div>';
    const result = [
      {
        tagName: 'div',
        attributes: { id: 'test1' },
        classes: ['test2', 'test3', 'test4'],
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Class attribute on multiple lines', () => {
    const str = '<div class="test1\n\ttest2\n\ttest3"></div>';
    const result = [{ tagName: 'div', classes: ['test1', 'test2', 'test3'] }];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Parse images nodes', () => {
    const str = '<img id="test1" src="./index.html"/>';
    const result = [
      {
        tagName: 'img',
        type: 'image',
        attributes: {
          id: 'test1',
          src: './index.html',
        },
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Parse text nodes', () => {
    const str = '<div id="test1">test2 </div>';
    const result = [
      {
        tagName: 'div',
        attributes: { id: 'test1' },
        type: 'text',
        components: { type: 'textnode', content: 'test2 ' },
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Parse text with few text tags', () => {
    const str = '<div id="test1"><br/> test2 <br/> a b <b>b</b> <i>i</i> <u>u</u> test </div>';
    const result = [
      {
        tagName: 'div',
        attributes: { id: 'test1' },
        type: 'text',
        components: [
          { tagName: 'br' },
          {
            content: ' test2 ',
            type: 'textnode',
            tagName: '',
          },
          { tagName: 'br' },
          {
            content: ' a b ',
            type: 'textnode',
            tagName: '',
          },
          {
            components: { type: 'textnode', content: 'b' },
            type: 'text',
            tagName: 'b',
          },
          {
            content: ' ',
            type: 'textnode',
            tagName: '',
          },
          {
            components: { type: 'textnode', content: 'i' },
            tagName: 'i',
            type: 'text',
          },
          {
            content: ' ',
            type: 'textnode',
            tagName: '',
          },
          {
            components: { type: 'textnode', content: 'u' },
            tagName: 'u',
            type: 'text',
          },
          {
            content: ' test ',
            type: 'textnode',
            tagName: '',
          },
        ],
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Parse text with few text tags and nested node', () => {
    const str = '<div id="test1">a b <b>b</b> <i>i</i>c <div>ABC</div> <i>i</i> <u>u</u> test </div>';
    const result = [
      {
        tagName: 'div',
        attributes: { id: 'test1' },
        type: 'text',
        components: [
          {
            content: 'a b ',
            type: 'textnode',
            tagName: '',
          },
          {
            components: { type: 'textnode', content: 'b' },
            tagName: 'b',
            type: 'text',
          },
          {
            content: ' ',
            type: 'textnode',
            tagName: '',
          },
          {
            components: { type: 'textnode', content: 'i' },
            tagName: 'i',
            type: 'text',
          },
          {
            content: 'c ',
            type: 'textnode',
            tagName: '',
          },
          {
            tagName: 'div',
            type: 'text',
            components: { type: 'textnode', content: 'ABC' },
          },
          {
            content: ' ',
            type: 'textnode',
            tagName: '',
          },
          {
            components: { type: 'textnode', content: 'i' },
            tagName: 'i',
            type: 'text',
          },
          {
            content: ' ',
            type: 'textnode',
            tagName: '',
          },
          {
            components: { type: 'textnode', content: 'u' },
            tagName: 'u',
            type: 'text',
          },
          {
            content: ' test ',
            type: 'textnode',
            tagName: '',
          },
        ],
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Parse text with few text tags and comment', () => {
    const str = '<div id="test1">Some text <br/><!-- comment --><b>Bold</b></div>';
    const result = [
      {
        tagName: 'div',
        attributes: { id: 'test1' },
        type: 'text',
        components: [
          {
            content: 'Some text ',
            type: 'textnode',
            tagName: '',
          },
          { tagName: 'br' },
          {
            content: ' comment ',
            type: 'comment',
            tagName: '',
          },
          {
            components: { type: 'textnode', content: 'Bold' },
            type: 'text',
            tagName: 'b',
          },
        ],
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Parse nested nodes', () => {
    const str =
      '<article id="test1">   <div></div> <footer id="test2"></footer>  Text mid <div id="last"></div></article>';
    const result = [
      {
        tagName: 'article',
        attributes: { id: 'test1' },
        components: [
          {
            tagName: 'div',
          },
          {
            content: ' ',
            type: 'textnode',
            tagName: '',
          },
          {
            tagName: 'footer',
            attributes: { id: 'test2' },
          },
          {
            tagName: '',
            type: 'textnode',
            content: '  Text mid ',
          },
          {
            tagName: 'div',
            attributes: { id: 'last' },
          },
        ],
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Parse nested text nodes', () => {
    const str = '<div>content1 <div>nested</div> content2</div>';
    const result = [
      {
        tagName: 'div',
        type: 'text',
        components: [
          {
            tagName: '',
            type: 'textnode',
            content: 'content1 ',
          },
          {
            tagName: 'div',
            type: 'text',
            components: { type: 'textnode', content: 'nested' },
          },
          {
            tagName: '',
            type: 'textnode',
            content: ' content2',
          },
        ],
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Parse nested span text nodes', () => {
    const str = '<div>content1 <div><span>nested</span></div> content2</div>';
    const result = [
      {
        tagName: 'div',
        components: [
          {
            tagName: '',
            type: 'textnode',
            content: 'content1 ',
          },
          {
            tagName: 'div',
            components: [
              {
                tagName: 'span',
                type: 'text',
                components: { type: 'textnode', content: 'nested' },
              },
            ],
          },
          {
            tagName: '',
            type: 'textnode',
            content: ' content2',
          },
        ],
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Parse multiple nodes', () => {
    const str = '<div></div><div></div>';
    const result = [{ tagName: 'div' }, { tagName: 'div' }];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Remove script tags', () => {
    const str = '<div><script>const test;</script></div><div></div><script>const test2;</script>';
    const result = [{ tagName: 'div' }, { tagName: 'div' }];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Isolate styles', () => {
    const str = '<div><style>.a{color: red}</style></div><div></div><style>.b{color: blue}</style>';
    const resHtml = [{ tagName: 'div' }, { tagName: 'div' }];
    const resCss = [
      {
        selectors: ['a'],
        style: { color: 'red' },
      },
      {
        selectors: ['b'],
        style: { color: 'blue' },
      },
    ];
    const res = obj.parse(str, new ParserCss());
    expect(res.html).toEqual(resHtml);
    expect(res.css).toEqual(resCss);
  });

  test('Respect multiple font-faces contained in styles in html', () => {
    const str = `
      <style>
      @font-face {
        font-family: "Open Sans";
        src:url(https://fonts.gstatic.com/s/droidsans/v8/SlGVmQWMvZQIdix7AFxXkHNSbRYXags.woff2)
      }
      @font-face {
        font-family: 'Glyphicons Halflings';
        src:url(https://cdnjs.cloudflare.com/ajax/libs/twitter-bootstrap/3.3.7/fonts/glyphicons-halflings-regular.eot)
      }
      </style>
      <div>a div</div>
    `;

    const css = obj.parse(str, new ParserCss()).css || [];
    expect(css).toHaveLength(2);
    expect(css[0]).toEqual({
      selectors: [],
      selectorsAdd: '',
      style: {
        'font-family': '"Open Sans"',
      },
      singleAtRule: true,
      atRuleType: 'font-face',
    });
    expect(css[1]).toMatchObject({
      selectors: [],
      selectorsAdd: '',
      style: {
        'font-family': '"Glyphicons Halflings"',
      },
      singleAtRule: true,
      atRuleType: 'font-face',
    });
  });

  test('Parse nested div with text and spaces', () => {
    const str = '<div> <p>TestText</p> </div>';
    const result = [
      {
        tagName: 'div',
        type: 'text',
        components: [
          {
            tagName: '',
            type: 'textnode',
            content: ' ',
          },
          {
            tagName: 'p',
            components: { type: 'textnode', content: 'TestText' },
            type: 'text',
          },
          {
            tagName: '',
            type: 'textnode',
            content: ' ',
          },
        ],
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Cleanup useless empty whitespaces', () => {
    const str = `<div>
      <p>TestText</p>
    </div>`;
    const result = [
      {
        tagName: 'div',
        components: [
          {
            tagName: 'p',
            components: { type: 'textnode', content: 'TestText' },
            type: 'text',
          },
        ],
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Keep meaningful whitespaces', () => {
    const str = `<div>
      <p>A</p> <p>B</p>   <p>C</p>&nbsp;<p>D</p>
    </div>`;
    const result = [
      {
        tagName: 'div',
        type: 'text',
        components: [
          {
            tagName: 'p',
            components: { type: 'textnode', content: 'A' },
            type: 'text',
          },
          { type: 'textnode', content: ' ', tagName: '' },
          {
            tagName: 'p',
            components: { type: 'textnode', content: 'B' },
            type: 'text',
          },
          { type: 'textnode', content: '   ', tagName: '' },
          {
            tagName: 'p',
            components: { type: 'textnode', content: 'C' },
            type: 'text',
          },
          { type: 'textnode', content: ' ', tagName: '' },
          {
            tagName: 'p',
            components: { type: 'textnode', content: 'D' },
            type: 'text',
          },
        ],
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Parse node with model attributes to fetch', () => {
    const str =
      '<div id="test1" data-test="test-value" data-gjs-draggable=".myselector" data-gjs-stuff="test">test2 </div>';
    const result = [
      {
        tagName: 'div',
        draggable: '.myselector',
        stuff: 'test',
        attributes: {
          id: 'test1',
          'data-test': 'test-value',
        },
        type: 'text',
        components: { type: 'textnode', content: 'test2 ' },
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Parse model attributes with true and false', () => {
    const str = '<div id="test1" data-test="test-value" data-gjs-draggable="true" data-gjs-stuff="false">test2 </div>';
    const result = [
      {
        tagName: 'div',
        draggable: true,
        stuff: false,
        attributes: {
          id: 'test1',
          'data-test': 'test-value',
        },
        type: 'text',
        components: { type: 'textnode', content: 'test2 ' },
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Parse attributes with object inside', () => {
    const str = '<div data-gjs-test=\'{ "prop1": "value1", "prop2": 10, "prop3": true}\'>test2 </div>';
    const result = [
      {
        tagName: 'div',
        type: 'text',
        test: {
          prop1: 'value1',
          prop2: 10,
          prop3: true,
        },
        components: { type: 'textnode', content: 'test2 ' },
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('Parse attributes with arrays inside', () => {
    const str = '<div data-gjs-test=\'["value1", "value2"]\'>test2 </div>';
    const result = [
      {
        tagName: 'div',
        type: 'text',
        test: ['value1', 'value2'],
        components: { type: 'textnode', content: 'test2 ' },
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('SVG is properly parsed', () => {
    const str = `<div>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
        <linearGradient x1="0%" y1="0%"/>
        <path d="M13 12h7v1.5h-7m0-4h7V11h-7m0 3.5h7V16h-7m8-12H3c-1.1 0-2 .9-2 2v13c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2m0 15h-9V6h9"></path>
      </svg>
    </div>`;
    const result = [
      {
        tagName: 'div',
        components: [
          {
            type: 'svg',
            tagName: 'svg',
            attributes: {
              xmlns: 'http://www.w3.org/2000/svg',
              viewBox: '0 0 24 24',
            },
            components: [
              {
                tagName: 'linearGradient',
                attributes: { x1: '0%', y1: '0%' },
                type: 'svg-in',
              },
              {
                tagName: 'path',
                attributes: {
                  d: 'M13 12h7v1.5h-7m0-4h7V11h-7m0 3.5h7V16h-7m8-12H3c-1.1 0-2 .9-2 2v13c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2m0 15h-9V6h9',
                },
                type: 'svg-in',
              },
            ],
          },
        ],
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  test('<template> with content is properly parsed', () => {
    const str = `<template class="test">
      <tr>
        <td>Cell</td>
      </tr>
    </template>`;
    const result = [
      {
        tagName: 'template',
        classes: ['test'],
        components: [
          {
            type: 'row',
            tagName: 'tr',
            components: [
              {
                type: 'cell',
                tagName: 'td',
                components: { type: 'textnode', content: 'Cell' },
              },
            ],
          },
        ],
      },
    ];
    expect(obj.parse(str).html).toEqual(result);
  });

  describe('Options', () => {
    test('Remove unsafe attributes', () => {
      const str = '<img src="path/img" data-test="1" class="test" onload="unsafe"/>';
      const result = {
        type: 'image',
        tagName: 'img',
        classes: ['test'],
        attributes: {
          src: 'path/img',
          'data-test': '1',
        },
      };
      expect(obj.parse(str).html).toEqual([result]);
      expect(obj.parse(str, null, { allowUnsafeAttr: true }).html).toEqual([
        {
          ...result,
          attributes: {
            ...result.attributes,
            onload: 'unsafe',
          },
        },
      ]);
    });

    test('Remove unsafe attribute values', () => {
      const str = '<iframe src="javascript:alert(1)"></iframe>';
      const result = {
        type: 'iframe',
        tagName: 'iframe',
      };
      expect(obj.parse(str).html).toEqual([result]);
      expect(obj.parse(str, null, { allowUnsafeAttrValue: true }).html).toEqual([
        {
          ...result,
          attributes: {
            src: 'javascript:alert(1)',
          },
        },
      ]);
    });

    test.each([
      ['in any case', 'JavaScript:alert(1)'],
      ['after spaces and control characters', ' \u0001\n javascript:alert(1)'],
      ['with tabs and newlines in the scheme', 'java\tscript\n:alert(1)'],
    ])('Remove unsafe attribute values %s', (_, value) => {
      const el = document.createElement('iframe');
      el.setAttribute('src', value);
      const str = el.outerHTML;
      const result = {
        type: 'iframe',
        tagName: 'iframe',
      };
      expect(obj.parse(str).html).toEqual([result]);
      expect(obj.parse(str, null, { allowUnsafeAttrValue: true }).html).toEqual([
        { ...result, attributes: { src: value } },
      ]);
    });

    test.each(['javascript.html', '/search?q=javascript:alert(1)'])('Keep safe attribute value %s', (src) => {
      expect(obj.parse(`<iframe src="${src}"></iframe>`).html).toEqual([
        { type: 'iframe', tagName: 'iframe', attributes: { src } },
      ]);
    });

    test('Custom preParser option', () => {
      const str = '<iframe src="javascript:alert(1)"></iframe>';
      const result = {
        type: 'iframe',
        tagName: 'iframe',
        attributes: {
          src: 'test:alert(1)',
        },
      };
      const preParser = (str: string) => str.replace('javascript:', 'test:');
      expect(obj.parse(str, null, { preParser }).html).toEqual([result]);
    });

    test('parsing as document', () => {
      const str = `
        <!DOCTYPE html>
        <html class="cls-html" lang="en" data-gjs-htmlp="true">
          <head class="cls-head" data-gjs-headp="true">
            <meta charset="utf-8">
            <title>Test</title>
            <link rel="stylesheet" href="/noop.css">
            <!-- comment -->
            <script src="/noop.js"></script>
            <style>.test { color: red }</style>
          </head>
          <body class="cls-body" data-gjs-bodyp="true">
            <h1>H1</h1>
          </body>
        </html>
      `;

      expect(obj.parse(str, null, { asDocument: true })).toEqual({
        doctype: '<!DOCTYPE html>',
        root: { classes: ['cls-html'], attributes: { lang: 'en' }, htmlp: true },
        head: {
          type: 'head',
          tagName: 'head',
          headp: true,
          classes: ['cls-head'],
          components: [
            { tagName: 'meta', attributes: { charset: 'utf-8' } },
            {
              tagName: 'title',
              type: 'text',
              components: { type: 'textnode', content: 'Test' },
            },
            {
              tagName: 'link',
              attributes: { rel: 'stylesheet', href: '/noop.css' },
            },
            {
              type: 'comment',
              tagName: '',
              content: ' comment ',
            },
            {
              tagName: 'style',
              type: 'text',
              components: { type: 'textnode', content: '.test { color: red }' },
            },
          ],
        },
        html: {
          tagName: 'body',
          bodyp: true,
          classes: ['cls-body'],
          components: [
            {
              tagName: 'h1',
              type: 'text',
              components: { type: 'textnode', content: 'H1' },
            },
          ],
        },
      });
    });
  });

  describe('with convertAttributeValues', () => {
    test('keeps regular attribute values as strings by default', () => {
      const str = `<div data-bool="true" data-list="[1,2,3]" data-obj='{"key":"value"}' data-gjs-test='{"key":"value"}'></div>`;
      const result = [
        {
          tagName: 'div',
          test: { key: 'value' },
          attributes: {
            'data-bool': 'true',
            'data-list': '[1,2,3]',
            'data-obj': '{"key":"value"}',
          },
        },
      ];
      expect(obj.parse(str).html).toEqual(result);
    });

    test('converts all regular attribute values when true', () => {
      const str = `<div data-bool="true" data-false="false" data-list="[1,2,3]" data-obj='{"key":"value"}'></div>`;
      const result = [
        {
          tagName: 'div',
          attributes: {
            'data-bool': true,
            'data-false': false,
            'data-list': [1, 2, 3],
            'data-obj': { key: 'value' },
          },
        },
      ];
      expect(obj.parse(str, null, { convertAttributeValues: true }).html).toEqual(result);
    });

    test('converts only exact attribute names when an array is provided', () => {
      const str = `<img src='["image.png"]' srcset='["image@2x.png"]' data-test="false"/>`;
      const result = [
        {
          tagName: 'img',
          type: 'image',
          attributes: {
            src: ['image.png'],
            srcset: '["image@2x.png"]',
            'data-test': 'false',
          },
        },
      ];
      expect(obj.parse(str, null, { convertAttributeValues: ['src'] }).html).toEqual(result);
    });

    test('converts attributes with a dynamic resolver function', () => {
      const str = `<img src="[1,2,3]" alt="[1,2,3]"/><a href="[1,2,3]"></a>`;
      const result = [
        {
          tagName: 'img',
          type: 'image',
          attributes: {
            src: [1, 2, 3],
            alt: '[1,2,3]',
          },
        },
        {
          tagName: 'a',
          type: 'link',
          attributes: {
            href: '[1,2,3]',
          },
        },
      ];

      expect(
        obj.parse(str, null, {
          convertAttributeValues: ({ attribute, value, node }) =>
            attribute === 'src' && value === '[1,2,3]' && node.tagName.toLowerCase() === 'img',
        }).html,
      ).toEqual(result);
    });
  });

  describe('with convertDataGjsAttributesHyphens OFF (default)', () => {
    beforeEach(() => {
      em = new Editor({});
      em.Components.addType('test-cmp', {
        isComponent: (el) => el.tagName === 'a',
        model: {
          defaults: {
            type: 'default',
            testAttr: 'value',
            otherAttr: 'value',
          },
        },
      });

      obj = new ParserHtml(em, {
        textTags: ['br', 'b', 'i', 'u'],
        textTypes: ['text', 'textnode', 'comment'],
        returnArray: true,
        optionsHtml: { convertDataGjsAttributesHyphens: false },
      });

      obj.compTypes = em.Components.componentTypes;
    });

    test('keeps original attribute names', () => {
      const str = '<a data-gjs-type="test-cmp" data-gjs-test-attr="value1" data-gjs-other-attr="value2"></a>';
      const result = [
        {
          tagName: 'a',
          type: 'test-cmp',
          'test-attr': 'value1',
          'other-attr': 'value2',
        },
      ];
      expect(obj.parse(str).html).toEqual(result);
    });

    test('does not convert data-gjs-data-resolver', () => {
      const str = '<div data-gjs-type="data-variable" data-gjs-data-resolver="test"></div>';
      const result = [
        {
          type: 'data-variable',
          tagName: 'div',
          'data-resolver': 'test',
        },
      ];
      expect(obj.parse(str).html).toEqual(result);
    });
  });

  describe('with convertDataGjsAttributesHyphens ON', () => {
    beforeEach(() => {
      em = new Editor({});
      em.Components.addType('test-cmp', {
        isComponent: (el) => el.tagName === 'a',
        model: {
          defaults: {
            testAttr: 'value',
            otherAttr: 'value',
            nullAttr: null,
            undefinedAttr: undefined,
            'hyphen-attr': 'value',
            duplicatedAttr: 'value',
            'duplicated-attr': 'value',
          },
        },
      });

      obj = new ParserHtml(em, {
        returnArray: true,
        optionsHtml: { convertDataGjsAttributesHyphens: true },
      });
      obj.compTypes = em.Components.componentTypes;
    });

    test('converts hyphenated to camelCase', () => {
      const str = '<a data-gjs-type="test-cmp" data-gjs-test-attr="value1" data-gjs-other-attr="value2"></a>';
      const result = [
        {
          tagName: 'a',
          type: 'test-cmp',
          testAttr: 'value1',
          otherAttr: 'value2',
        },
      ];

      expect(obj.parse(str).html).toEqual(result);
    });

    test('handles null/undefined values', () => {
      const str = '<a data-gjs-type="test-cmp" data-gjs-null-attr="value" data-gjs-undefined-attr="some value"></a>';
      const result = [
        {
          tagName: 'a',
          type: 'test-cmp',
          nullAttr: 'value',
          undefinedAttr: 'some value',
        },
      ];

      expect(obj.parse(str).html).toEqual(result);
    });

    test('converts data-gjs-data-resolver to dataResolver', () => {
      const str = `
          <div
            data-gjs-type="data-variable"
            data-gjs-data-resolver='{"type":"data-variable","path":"some path","collectionId":"someCollectionId"}'
          ></div>
        `;
      const result = [
        {
          tagName: 'div',
          type: 'data-variable',
          dataResolver: {
            type: 'data-variable',
            path: 'some path',
            collectionId: 'someCollectionId',
          },
        },
      ];
      expect(obj.parse(str).html).toEqual(result);
    });

    test('handles defaults with original hyphenated', () => {
      const str = '<a data-gjs-type="test-cmp" data-gjs-hyphen-attr="value1"></a>';
      const result = [
        {
          tagName: 'a',
          type: 'test-cmp',
          'hyphen-attr': 'value1',
        },
      ];
      expect(obj.parse(str).html).toEqual(result);
    });

    test('handles defaults not containing camelCase or hyphenated', () => {
      const str = '<a data-gjs-type="test-cmp" data-gjs-new-attr="value1"></a>';
      const result = [
        {
          tagName: 'a',
          type: 'test-cmp',
          'new-attr': 'value1',
        },
      ];
      expect(obj.parse(str).html).toEqual(result);
    });

    test('handles defaults with hyphenated and camelCase', () => {
      const str = '<a data-gjs-type="test-cmp" data-gjs-duplicated-attr="value1"></a>';
      const result = [
        {
          tagName: 'a',
          type: 'test-cmp',
          'duplicated-attr': 'value1',
        },
      ];
      expect(obj.parse(str).html).toEqual(result);
    });
  });

  describe('with keepEmptyTextNodes ON', () => {
    beforeEach(() => {
      obj = new ParserHtml(em, {
        returnArray: true,
        optionsHtml: { keepEmptyTextNodes: true },
      });
      obj.compTypes = em.Components.componentTypes;
    });

    test('Keep empty whitespaces', () => {
      const str = `<div>
        <p>TestText</p>
      </div>`;
      const result = [
        {
          tagName: 'div',
          components: [
            {
              tagName: '',
              type: 'textnode',
              content: '\n        ',
            },
            {
              tagName: 'p',
              components: { type: 'textnode', content: 'TestText' },
              type: 'text',
            },
            {
              tagName: '',
              type: 'textnode',
              content: '\n      ',
            },
          ],
        },
      ];
      expect(obj.parse(str).html).toEqual(result);
    });
  });

  describe('with custom code parser', () => {
    test('parses nodes from parserCode', () => {
      em.Parser.addParserCode('custom-html', () => [{ nodeType: 1, tagName: 'section' }]);

      expect(obj.parse('<div></div>', null, { parserCode: 'custom-html' }).html).toEqual([{ tagName: 'section' }]);
    });

    test('prefers isParsedNode even on DOM parser runs', () => {
      em.Components.addType('parsed-dom-cmp', {
        isParsedNode: (node) => node.tagName === 'DIV' && { type: 'parsed-dom-cmp', parsed: true },
        isComponent: () => ({ type: 'legacy-dom-cmp' }),
      });
      obj.compTypes = em.Components.componentTypes;

      expect(obj.parse('<div></div>').html).toEqual([
        {
          tagName: 'div',
          type: 'parsed-dom-cmp',
          parsed: true,
        },
      ]);
    });

    test('uses isParsedNode when available', () => {
      em.Components.addType('parsed-cmp', {
        isParsedNode: (node) => node.tagName === 'parsed-node' && { type: 'parsed-cmp', parsed: true },
        isComponent: () => false,
      });
      obj.compTypes = em.Components.componentTypes;
      em.Parser.addParserCode('custom-html', () => [{ nodeType: 1, tagName: 'parsed-node' }]);

      expect(obj.parse('', null, { parserCode: 'custom-html' }).html).toEqual([
        {
          tagName: 'parsed-node',
          type: 'parsed-cmp',
          parsed: true,
        },
      ]);
    });

    test('falls back to synthetic element for legacy isComponent', () => {
      em.Components.addType('legacy-cmp', {
        isComponent: (el: any) =>
          el.tagName === 'A'
            ? {
                type: 'legacy-cmp',
                hrefProp: el.getAttribute('href'),
                hasTextChild: !!el.childNodes.length,
              }
            : false,
      });
      obj.compTypes = em.Components.componentTypes;
      em.Parser.addParserCode('custom-html', () => [
        {
          nodeType: 1,
          tagName: 'a',
          attributes: { href: 'https://grapesjs.com' },
          childNodes: [{ nodeType: 3, textContent: 'Read more' }],
        },
      ]);

      expect(obj.parse('', null, { parserCode: 'custom-html' }).html).toEqual([
        {
          tagName: 'a',
          type: 'legacy-cmp',
          hrefProp: 'https://grapesjs.com',
          hasTextChild: true,
          attributes: { href: 'https://grapesjs.com' },
          components: {
            type: 'textnode',
            content: 'Read more',
          },
        },
      ]);
    });

    test('supports custom synthetic element extensions', () => {
      em.destroy();
      em = new Editor({
        parser: {
          customSyntheticElement: (SyntheticElement) =>
            class CustomSyntheticElement extends SyntheticElement {
              get foo() {
                return this.getAttribute('data-foo') || '';
              }
            },
        },
      });
      em.Components.addType('custom-synthetic', {
        isComponent: (el: any) => el.foo === 'bar' && { type: 'custom-synthetic' },
      });
      obj = new ParserHtml(em, {
        returnArray: true,
      });
      obj.compTypes = em.Components.componentTypes;
      em.Parser.addParserCode('custom-html', () => [
        {
          nodeType: 1,
          tagName: 'div',
          attributes: { 'data-foo': 'bar' },
        },
      ]);

      expect(obj.parse('', null, { parserCode: 'custom-html' }).html).toEqual([
        {
          tagName: 'div',
          type: 'custom-synthetic',
          attributes: { 'data-foo': 'bar' },
        },
      ]);
    });

    test('normalizes documents from parserCode', () => {
      em.Parser.addParserCode('custom-html', () => [
        {
          nodeType: 1,
          tagName: 'html',
          attributes: { lang: 'en', class: 'cls-html' },
          childNodes: [
            {
              nodeType: 1,
              tagName: 'head',
              childNodes: [{ nodeType: 1, tagName: 'title', childNodes: [{ nodeType: 3, textContent: 'Test' }] }],
            },
            {
              nodeType: 1,
              tagName: 'body',
              attributes: { class: 'cls-body' },
              childNodes: [{ nodeType: 1, tagName: 'h1', childNodes: [{ nodeType: 3, textContent: 'H1' }] }],
            },
          ],
        },
      ]);

      expect(obj.parse('', null, { parserCode: 'custom-html', asDocument: true })).toEqual({
        root: {
          classes: ['cls-html'],
          attributes: { lang: 'en' },
        },
        head: {
          type: 'head',
          tagName: 'head',
          components: [
            {
              tagName: 'title',
              type: 'text',
              components: { type: 'textnode', content: 'Test' },
            },
          ],
        },
        html: {
          tagName: 'body',
          classes: ['cls-body'],
          components: [
            {
              tagName: 'h1',
              type: 'text',
              components: { type: 'textnode', content: 'H1' },
            },
          ],
        },
      });
    });

    test('extracts styles, strips scripts, sanitizes attrs, and emits normalized root', () => {
      let rootNode: any;
      em.on(em.Parser.events.htmlRoot, ({ root }) => {
        rootNode = root;
      });
      em.Parser.addParserCode('custom-html', () => [
        {
          nodeType: 1,
          tagName: 'style',
          childNodes: [{ nodeType: 3, textContent: '.cls { color: red }' }],
        },
        {
          nodeType: 1,
          tagName: 'a',
          attributes: {
            href: 'javascript:alert(1)',
            onload: 'alert(1)',
            'data-safe': 'yes',
          },
        },
        {
          nodeType: 1,
          tagName: 'script',
          childNodes: [{ nodeType: 3, textContent: 'alert(1)' }],
        },
      ]);

      expect(obj.parse('', new ParserCss(), { parserCode: 'custom-html' })).toEqual({
        html: [
          {
            tagName: 'a',
            type: 'link',
            attributes: {
              'data-safe': 'yes',
            },
          },
        ],
        css: [
          {
            selectors: ['cls'],
            style: { color: 'red' },
          },
        ],
      });
      expect(rootNode.nodeType).toBe(11);
      expect(rootNode.childNodes).toHaveLength(1);
      expect(rootNode.childNodes?.[0].tagName).toBe('a');
    });

    test('removes unsafe attributes in any case', () => {
      em.Parser.addParserCode('custom-html', () => [
        { nodeType: 1, tagName: 'a', attributes: { OnClick: 'alert(1)', title: 'Link' } },
      ]);
      const result = { tagName: 'a', type: 'link', attributes: { title: 'Link' } };

      expect(obj.parse('', null, { parserCode: 'custom-html' }).html).toEqual([result]);
      expect(obj.parse('', null, { parserCode: 'custom-html', allowUnsafeAttr: true }).html).toEqual([
        { ...result, attributes: { OnClick: 'alert(1)', title: 'Link' } },
      ]);
    });
  });
});
