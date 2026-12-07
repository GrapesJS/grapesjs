import { parseHtml } from '../../../src/utils/dom';

describe('parseHtml', () => {
  test('applies style attributes through CSSOM', () => {
    const [el] = parseHtml('<div style="color: red; float: left">a</div>') as HTMLElement[];
    expect(el.style.color).toBe('red');
    expect(el.style.float).toBe('left');
  });

  test('keeps table fragments and all sibling nodes', () => {
    const nodes = parseHtml('<td style="padding: 2px">a</td> <td>b</td>') as HTMLElement[];
    expect(nodes.map((n) => n.nodeName)).toEqual(['TD', '#text', 'TD']);
    expect(nodes[0].style.padding).toBe('2px');
  });

  test('returns nodes owned by the given document', () => {
    const doc = document.implementation.createHTMLDocument('');
    const [el] = parseHtml('<span>x</span>', doc);
    expect(el.ownerDocument).toBe(doc);
  });

  test('keeps <tr> rows and <tbody> sections', () => {
    expect(parseHtml('<tr><td>a</td></tr>').map((n) => n.nodeName)).toEqual(['TR']);
    expect(parseHtml('<tbody><tr></tr></tbody>').map((n) => n.nodeName)).toEqual(['TBODY']);
  });
});
