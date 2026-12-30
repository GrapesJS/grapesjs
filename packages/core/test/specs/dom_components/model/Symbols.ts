import Editor from '../../../../src/editor';
import Component, { keySymbol, keySymbols } from '../../../../src/dom_components/model/Component';
import { isSymbolNested } from '../../../../src/dom_components/model/SymbolUtils';
import { DataVariableType } from '../../../../src/data_sources/model/DataVariable';

describe('Symbols', () => {
  let editor: Editor;
  let wrapper: NonNullable<ReturnType<Editor['getWrapper']>>;
  let cmps: Editor['Components'];
  let um: Editor['UndoManager'];

  const getSymbols = () => cmps.getSymbols();

  const createSymbol = (component: Component) => cmps.addSymbol(component)!;

  const detachSymbol = (component: Component) => cmps.detachSymbol(component);

  const getSymbolInfo = ((comp, opts) => {
    const result = cmps.getSymbolInfo(comp, opts);
    // @ts-ignore skip for now from check
    delete result.isRoot;
    return result;
  }) as Editor['Components']['getSymbolInfo'];

  const setSymbolOverride = (comp: Component, value: Parameters<Component['setSymbolOverride']>[0]) => {
    comp.setSymbolOverride(value);
  };

  const duplicate = (comp: Component): Component => {
    const cloned = comp.clone({});
    comp.parent()?.append(cloned, { at: comp.index() + 1 });
    return cloned;
  };

  const simpleCompDef = {
    type: 'text',
    components: [{ type: 'textnode', content: 'Component' }],
  };
  const simpleComp = '<div data-a="b">Component</div>';
  const simpleComp2 = '<div data-b="c">Component 3</div>';
  const compMultipleNodes = `<div data-v="a">
    <div data-v="b">Component 1</div>
    <div data-v="c">Component 2</div>
  </div>`;

  let allInst: Component[];
  let all: Component[];
  let comp: Component;
  let symbol: Component;
  let secComp: Component;
  let secSymbol: Component;
  let compInitChild = 0;

  const toHTML = (cmp: Component) =>
    cmp.toHTML({
      attributes: (m, attr) => {
        delete attr.id;
        return attr;
      },
    });
  const getInnerComp = (cmp: Component, i = 0) => cmp.components().at(i);
  const getFirstInnSymbol = (cmp: Component) => getSymbolInfo(getInnerComp(cmp)).main;
  const getInnSymbol = (cmp: Component, i = 0) => getSymbolInfo(getInnerComp(cmp, i)).main;
  const basicSymbUpdate = (cFrom: Component, cTo: Component) => {
    const rand = (Math.random() + 1).toString(36).slice(-7);
    const newAttr = { class: `cls-${rand}`, [`myattr-${rand}`]: `val-${rand}` };
    cFrom.setAttributes(newAttr);
    cFrom.components(`New text content ${rand}`);
    const toAttr = cTo.getAttributes();
    delete toAttr.id;
    expect(toAttr).toEqual(newAttr);
    expect(toHTML(cFrom)).toBe(toHTML(cTo));
  };

  beforeEach(() => {
    editor = new Editor();
    editor.Components.postLoad();
    editor.Pages.onLoad();
    wrapper = editor.getWrapper()!;
    cmps = editor.Components;
    um = editor.UndoManager;
    editor.UndoManager.clear();
  });

  afterEach(() => {
    editor.destroy();
  });

  test("Simple clone doesn't create any symbol", () => {
    const comp = wrapper.append(simpleComp)[0];
    const cloned = comp.clone();
    [comp, cloned].forEach((item) => {
      expect(getSymbolInfo(item).isSymbol).toBeFalsy();
    });
  });

  test('Create symbol from a component', () => {
    expect(getSymbols()).toEqual([]);
    const comp = wrapper.append(simpleComp)[0];

    expect(getSymbolInfo(comp)).toEqual({
      isSymbol: false,
      isMain: false,
      isInstance: false,
      main: undefined,
      instances: [],
      relatives: [],
    });

    const symbol = createSymbol(comp);

    expect(getSymbolInfo(symbol)).toEqual({
      isSymbol: true,
      isMain: true,
      isInstance: false,
      main: symbol,
      instances: [comp],
      relatives: [comp],
    });
    expect(getSymbolInfo(comp)).toEqual({
      isSymbol: true,
      isMain: false,
      isInstance: true,
      main: symbol,
      instances: [comp],
      relatives: [symbol],
    });

    expect(toHTML(comp)).toBe(toHTML(symbol));
    expect(getSymbols()).toEqual([symbol]);
    // Symbols should have an id
    expect(symbol.getAttributes().id).toEqual(symbol.getId());
    expect(comp.getAttributes().id).toEqual(comp.getId());
  });

  test('Create 1 symbol and clone the instance for another one', () => {
    const comp = wrapper.append(simpleComp)[0];
    const symbol = createSymbol(comp);
    const comp2 = createSymbol(comp);

    const commonInfo = {
      isSymbol: true,
      main: symbol,
      instances: [comp, comp2],
    };

    expect(getSymbolInfo(symbol)).toEqual({
      ...commonInfo,
      isMain: true,
      isInstance: false,
      relatives: commonInfo.instances,
    });
    expect(getSymbolInfo(comp)).toEqual({
      ...commonInfo,
      isMain: false,
      isInstance: true,
      relatives: [symbol, comp2],
    });
    expect(getSymbolInfo(comp2)).toEqual({
      ...commonInfo,
      isMain: false,
      isInstance: true,
      relatives: [symbol, comp],
    });

    expect(toHTML(comp2)).toBe(toHTML(symbol));
    expect(getSymbols()).toEqual([symbol]);
  });

  test('Create 1 symbol and clone it to have another instance', () => {
    const comp = wrapper.append(simpleComp)[0];
    const symbol = createSymbol(comp);
    const comp2 = createSymbol(symbol);

    const commonInfo = {
      isSymbol: true,
      main: symbol,
      instances: [comp, comp2],
    };

    expect(getSymbolInfo(symbol)).toEqual({
      ...commonInfo,
      isMain: true,
      isInstance: false,
      relatives: commonInfo.instances,
    });
    expect(getSymbolInfo(comp)).toEqual({
      ...commonInfo,
      isMain: false,
      isInstance: true,
      relatives: [symbol, comp2],
    });
    expect(getSymbolInfo(comp2)).toEqual({
      ...commonInfo,
      isMain: false,
      isInstance: true,
      relatives: [symbol, comp],
    });

    expect(toHTML(comp2)).toBe(toHTML(symbol));
  });

  describe('ID references inside symbols', () => {
    const idRefComp = `<div id="root">
      <input id="field" type="text"/>
      <label for="field" aria-describedby="field hint">Name</label>
      <label for="other">Other</label>
    </div>`;
    const getInput = (cmp: Component) => cmp.components().at(0);
    const getLabel = (cmp: Component, i = 1) => cmp.components().at(i);

    test('Symbol creation keeps `for` pointing to the ID of the cloned element', () => {
      const comp = wrapper.append(idRefComp)[0];
      const symbol = createSymbol(comp);

      [comp, symbol].forEach((cmp) => {
        const inputId = getInput(cmp).getAttributes().id;
        const label = getLabel(cmp).getAttributes();
        expect(label.for).toBe(inputId);
        expect(label['aria-describedby']).toBe(`${inputId} hint`);
        // Unrelated references are not touched
        expect(getLabel(cmp, 2).getAttributes().for).toBe('other');
      });
      // The 2 trees keep unique IDs
      expect(getInput(comp).getAttributes().id).not.toBe(getInput(symbol).getAttributes().id);
    });

    test('Duplicating a symbol instance keeps `for` pointing to its own element', () => {
      const comp = wrapper.append(idRefComp)[0];
      createSymbol(comp);
      const originalFor = getLabel(comp).getAttributes().for;
      const dup = duplicate(comp);

      expect(getLabel(dup).getAttributes().for).toBe(getInput(dup).getAttributes().id);
      expect(getInput(dup).getAttributes().id).not.toBe(getInput(comp).getAttributes().id);
      // The source instance is left as it was
      expect(getLabel(comp).getAttributes().for).toBe(originalFor);
      expect(getLabel(comp).getAttributes().for).toBe(getInput(comp).getAttributes().id);
    });

    test.each(['instance', 'main', 'duplicate'] as const)(
      'Unrelated attribute edits from the %s preserve each relative’s ID references',
      (origin) => {
        const comp = wrapper.append(idRefComp)[0];
        const main = createSymbol(comp);
        const dup = duplicate(comp);
        const trees = { instance: comp, main, duplicate: dup };
        const label = getLabel(trees[origin]);

        label.addAttributes({ title: 'Updated title' });
        label.addAttributes({ 'data-label': 'Name' });

        Object.values(trees).forEach((tree) => {
          const attrs = getLabel(tree).getAttributes();
          const inputId = getInput(tree).getId();
          expect(attrs.title).toBe('Updated title');
          expect(attrs['data-label']).toBe('Name');
          expect(attrs.for).toBe(inputId);
          expect(attrs['aria-describedby']).toBe(`${inputId} hint`);
        });
      },
    );

    test('Explicit external reference changes and removals still propagate', () => {
      const comp = wrapper.append(idRefComp)[0];
      const main = createSymbol(comp);
      const dup = duplicate(comp);
      const trees = [comp, main, dup];

      getLabel(main).addAttributes({ for: 'external' });
      trees.forEach((tree) => expect(getLabel(tree).getAttributes().for).toBe('external'));

      getLabel(main).removeAttributes('for');
      trees.forEach((tree) => {
        const attrs = getLabel(tree).getAttributes();
        expect(attrs.for).toBeUndefined();
        expect(attrs['aria-describedby']).toBe(`${getInput(tree).getId()} hint`);
      });
    });

    test.each(['clone', 'symbol', 'duplicate'] as const)(
      'Retargeting references during %s preserves unrelated attribute bindings',
      (operation) => {
        editor.DataSources.add({ id: 'labels', records: [{ id: 'name', title: 'Original' }] });
        const binding = { type: DataVariableType, path: 'labels.name.title' };
        const comp = wrapper.append({
          components: [
            { tagName: 'input', attributes: { id: 'field' } },
            { tagName: 'label', attributes: { for: 'field', title: binding } },
          ],
        })[0];
        if (operation === 'duplicate') createSymbol(comp);
        const cloned = operation === 'symbol' ? createSymbol(comp) : comp.clone();
        const label = getLabel(cloned);

        expect(label.getAttributes().for).toBe(getInput(cloned).getId());
        expect(label.getAttributes({ skipResolve: true }).title).toEqual(binding);
        expect(label.toJSON().attributes!.title).toEqual(binding);

        editor.DataSources.setValue('labels.name.title', 'Updated');
        expect(getLabel(comp).getAttributes().title).toBe('Updated');
        expect(label.getAttributes().title).toBe('Updated');
      },
    );

    test('References to elements outside of the cloned tree are not changed', () => {
      const outside = wrapper.append('<input id="outside"/>')[0];
      const comp = wrapper.append('<div><label for="outside">X</label></div>')[0];
      const cloned = comp.clone();
      expect(getInput(wrapper).getId()).toBe(outside.getId());
      expect(cloned.components().at(0).getAttributes().for).toBe('outside');
    });

    test('Repeated instances from the instance, the main symbol, and duplicate stay isolated', () => {
      const comp = wrapper.append(idRefComp)[0];
      const main = createSymbol(comp);
      const fromInstance = createSymbol(comp);
      const fromMain = createSymbol(main);
      const dup = duplicate(fromInstance);
      wrapper.append([fromInstance, fromMain, dup]);

      const trees = [comp, main, fromInstance, fromMain, dup];
      const inputIds = trees.map((tree) => getInput(tree).getAttributes().id);
      expect(new Set(inputIds).size).toBe(trees.length);
      trees.forEach((tree) => {
        const inputId = getInput(tree).getAttributes().id;
        const label = getLabel(tree).getAttributes();
        expect(label.for).toBe(inputId);
        expect(label['aria-describedby']).toBe(`${inputId} hint`);
        expect(getLabel(tree, 2).getAttributes().for).toBe('other');
      });
    });

    test('Representative ID reference attributes are retargeted and unrelated attributes stay', () => {
      const source = wrapper.append(`<div id="card">
        <input id="field" type="email" name="email" placeholder="Email"/>
        <div id="hint">Hint</div>
        <button id="go" type="submit" form="field" list="field" headers="field col-b"
          aria-activedescendant="field" aria-controls="field outside" aria-labelledby="hint field"
          aria-owns="field" aria-errormessage="hint" title="field" href="#field" data-ref="field">Go</button>
      </div>`)[0];
      const symbol = createSymbol(source);
      const again = createSymbol(symbol);
      wrapper.append(again);

      [source, symbol, again].forEach((tree) => {
        const inputId = tree.components().at(0).getAttributes().id;
        const hintId = tree.components().at(1).getAttributes().id;
        const button = tree.components().at(2).getAttributes();
        expect(button.form).toBe(inputId);
        expect(button.list).toBe(inputId);
        expect(button.headers).toBe(`${inputId} col-b`);
        expect(button['aria-activedescendant']).toBe(inputId);
        expect(button['aria-controls']).toBe(`${inputId} outside`);
        expect(button['aria-labelledby']).toBe(`${hintId} ${inputId}`);
        expect(button['aria-owns']).toBe(inputId);
        expect(button['aria-errormessage']).toBe(hintId);
        expect(button['aria-details']).toBeUndefined();
        expect(button['aria-flowto']).toBeUndefined();
        expect(button.type).toBe('submit');
        expect(button.name).toBeUndefined();
        expect(tree.components().at(0).getAttributes().name).toBe('email');
        expect(tree.components().at(0).getAttributes().placeholder).toBe('Email');
        expect(tree.components().at(0).getAttributes().type).toBe('email');
        expect(button.title).toBe('field');
        expect(button.href).toBe('#field');
        expect(button['data-ref']).toBe('field');
      });
      expect(source.components().at(0).getAttributes().id).not.toBe(symbol.components().at(0).getAttributes().id);
    });

    test('A plain clone, not only a symbol, retargets internal references', () => {
      const comp = wrapper.append(idRefComp)[0];
      const cloned = comp.clone();
      wrapper.append(cloned);
      expect(getLabel(cloned).getAttributes().for).toBe(getInput(cloned).getAttributes().id);
      expect(getLabel(cloned).getAttributes()['aria-describedby']).toBe(`${getInput(cloned).getAttributes().id} hint`);
      expect(getLabel(comp).getAttributes().for).toBe(getInput(comp).getAttributes().id);
      expect(getLabel(cloned, 2).getAttributes().for).toBe('other');
    });

    test('Nested symbol instances keep their own ID references', () => {
      const inner = wrapper.append(`<div id="inner">
        <input id="in-field" type="text"/>
        <label for="in-field" aria-labelledby="in-field">In</label>
      </div>`)[0];
      const innerMain = createSymbol(inner);
      const outer = wrapper.append('<section id="outer"></section>')[0];
      const outerMain = createSymbol(outer);
      outerMain.append(inner);
      const outerAgain = createSymbol(outerMain);
      wrapper.append(outerAgain);

      const roots = [outer, outerMain, outerAgain];
      const inputIds = roots.map((root) => root.components().at(0).components().at(0).getAttributes().id);
      expect(new Set(inputIds).size).toBe(roots.length);
      roots.forEach((root) => {
        const box = root.components().at(0);
        const inputId = box.components().at(0).getAttributes().id;
        const label = box.components().at(1).getAttributes();
        expect(label.for).toBe(inputId);
        expect(label['aria-labelledby']).toBe(inputId);
        expect(getSymbolInfo(box).main).toBe(innerMain);
        expect(isSymbolNested(box)).toBe(true);
      });
      expect(getLabel(inner).getAttributes().for).toBe(getInput(inner).getAttributes().id);
    });
  });

  describe('ID styles across pages', () => {
    const styledHtml = `<div id="root"><input id="field" type="text"/></div>`;
    const ruleText = (selector: string) => editor.Css.getRules(selector).map((rule) => rule.toCSS());

    test('A new instance copies its ID rule once, and a later edit stays on the edited instance', () => {
      const comp = wrapper.append(styledHtml)[0];
      const field = getInnerComp(comp);
      field.addStyle({ color: 'red' });
      const main = createSymbol(comp);
      const page2 = editor.Pages.add({ id: 'page-b', component: '<div id="slot"></div>' })!;
      const inst = createSymbol(main);
      page2.getMainComponent().append(inst);

      const instField = getInnerComp(inst);
      expect(instField.getId()).not.toBe(field.getId());
      expect(ruleText(`#${field.getId()}`)).toEqual(['#field{color:red;}']);
      expect(ruleText(`#${instField.getId()}`)).toEqual([`#${instField.getId()}{color:red;}`]);
      expect(ruleText(`#${getInnerComp(main).getId()}`)).toHaveLength(1);

      field.addStyle({ color: 'blue' });
      expect(field.getStyle()).toEqual({ color: 'blue' });
      expect(instField.getStyle()).toEqual({ color: 'red' });
      expect(ruleText(`#${instField.getId()}`)).toEqual([`#${instField.getId()}{color:red;}`]);
    });

    test('Shared cross-page IDs keep a single ID rule', () => {
      editor.Components.config.keepAttributeIdsCrossPages = true;
      const comp = wrapper.append(styledHtml)[0];
      const field = getInnerComp(comp);
      field.addStyle({ color: 'red' });
      const main = createSymbol(comp);
      const page2 = editor.Pages.add({ id: 'page-b', component: '<div id="slot"></div>' })!;
      const inst = createSymbol(main);
      page2.getMainComponent().append(inst);

      expect(field.getId()).toBe('field');
      expect(getInnerComp(main).getId()).toBe('field');
      expect(getInnerComp(inst).getId()).toBe('field');
      expect(ruleText('#field')).toEqual(['#field{color:red;}']);
      expect(editor.getHtml({ component: page2.getMainComponent() })).toContain('id="field"');

      field.addStyle({ color: 'blue' });
      expect(ruleText('#field')).toEqual(['#field{color:blue;}']);
      expect(getInnerComp(inst).getStyle()).toEqual({ color: 'blue' });
    });
  });

  test('When symbol is removed, all instances are detached', () => {
    const comp = wrapper.append(compMultipleNodes)[0];
    const symbol = createSymbol(comp);

    [comp, ...comp.components().models].forEach((i) => {
      expect(getSymbolInfo(i).isInstance).toBe(true);
    });

    symbol.remove();

    [comp, ...comp.components().models].forEach((i) => {
      expect(getSymbolInfo(i)).toEqual({
        isSymbol: false,
        isMain: false,
        isInstance: false,
        instances: [],
        relatives: [],
      });
    });
  });

  test('Detach symbol instance', () => {
    const comp = wrapper.append(compMultipleNodes)[0];
    const symbol = createSymbol(comp);
    const comp2 = createSymbol(comp);

    detachSymbol(comp);

    [comp, ...comp.components().models].forEach((i) => {
      expect(getSymbolInfo(i)).toEqual({
        isSymbol: false,
        isMain: false,
        isInstance: false,
        instances: [],
        relatives: [],
      });
    });

    expect(getSymbolInfo(comp2)).toEqual({
      isSymbol: true,
      isMain: false,
      isInstance: true,
      main: symbol,
      instances: [comp2],
      relatives: [symbol],
    });
  });

  test('Symbols and instances are correctly serialized', () => {
    const comp = wrapper.append(simpleComp)[0];
    const symbol = createSymbol(comp);
    const idComp = comp.getId();
    const idSymb = symbol.getId();
    const jsonComp = JSON.parse(JSON.stringify(comp));
    const jsonSymb = JSON.parse(JSON.stringify(symbol));
    expect(jsonComp[keySymbol]).toBe(idSymb);
    expect(jsonSymb[keySymbols]).toEqual([idComp]);
  });

  test('Serialized symbol references are always recovered', () => {
    const comp = wrapper.append(simpleComp)[0];
    const symbol = createSymbol(comp);
    const idComp = comp.getId();
    const idSymb = symbol.getId();
    // Serialize symbols
    comp.set(keySymbol, idSymb);
    symbol.set(keySymbols, [idComp]);
    // Check updates from instance
    basicSymbUpdate(comp, symbol);
    // Check updates from symbol
    basicSymbUpdate(symbol, comp);
  });

  test('Symbols recovers correctly from serialization', () => {
    const idComp = 'c1';
    const idSymb = 's1';
    const defComp = {
      ...simpleCompDef,
      [keySymbol]: idSymb,
      attributes: { id: idComp },
    };
    const defSymb = {
      ...simpleCompDef,
      [keySymbols]: [idComp],
      attributes: { id: idSymb },
    };
    const [comp, symbol] = wrapper.append([defComp, defSymb]);

    const commonInfo = {
      isSymbol: true,
      main: symbol,
      instances: [comp],
    };

    expect(getSymbolInfo(symbol)).toEqual({
      ...commonInfo,
      isMain: true,
      isInstance: false,
      relatives: commonInfo.instances,
    });
    expect(getSymbolInfo(comp)).toEqual({
      ...commonInfo,
      isMain: false,
      isInstance: true,
      relatives: [symbol],
    });

    expect(comp.get(keySymbol)).toBe(symbol);
    expect(symbol.get(keySymbols)[0]).toBe(comp);
    basicSymbUpdate(comp, symbol);
    basicSymbUpdate(symbol, comp);
  });

  test('Symbols are properly stored in project data', () => {
    expect(editor.getProjectData().symbols).toEqual([]);
    const comp = wrapper.append(simpleComp)[0];
    const symbol = createSymbol(comp);
    const symbolsJSON = [JSON.parse(JSON.stringify(symbol))];
    expect(editor.getProjectData().symbols).toEqual(symbolsJSON);
    // Check post remove
    symbol.remove();
    expect(editor.getProjectData().symbols).toEqual([]);
  });

  test('Symbols are properly loaded from project data', () => {
    const idComp = 'c1';
    const idSymb = 's1';
    const projectData = {
      symbols: [
        {
          ...simpleCompDef,
          [keySymbols]: [idComp],
          attributes: { id: idSymb },
        },
      ],
      pages: [
        {
          id: 'page-1',
          frames: [
            {
              component: {
                type: 'wrapper',
                components: [
                  {
                    ...simpleCompDef,
                    [keySymbol]: idSymb,
                    attributes: { id: idComp },
                  },
                ],
              },
              id: 'wrap-1',
            },
          ],
        },
      ],
    };
    editor.loadProjectData(projectData);
    const symbols = getSymbols();
    const symbol = symbols[0];
    const comp = cmps.getWrapper()!.components().at(0);

    const commonInfo = {
      isSymbol: true,
      main: symbol,
      instances: [comp],
    };

    expect(getSymbolInfo(symbol)).toEqual({
      ...commonInfo,
      isMain: true,
      isInstance: false,
      relatives: commonInfo.instances,
    });
    expect(getSymbolInfo(comp)).toEqual({
      ...commonInfo,
      isMain: false,
      isInstance: true,
      relatives: [symbol],
    });

    const symbolsJSON = JSON.parse(JSON.stringify(symbols));
    expect(editor.getProjectData().symbols).toEqual(symbolsJSON);
  });

  test('Removing an instance whose main has no instances list does not throw', () => {
    const idComp = 'c1';
    const idSymb = 's1';
    editor.loadProjectData({
      symbols: [{ ...simpleCompDef, attributes: { id: idSymb } }],
      pages: [
        {
          id: 'page-1',
          frames: [
            {
              component: {
                type: 'wrapper',
                components: [{ ...simpleCompDef, [keySymbol]: idSymb, attributes: { id: idComp } }],
              },
              id: 'wrap-1',
            },
          ],
        },
      ],
    });
    const main = getSymbols()[0];
    const comp = cmps.getWrapper()!.components().at(0);

    expect(() => comp.remove()).not.toThrow();
    expect(cmps.getWrapper()!.components().length).toBe(0);
    // The component it pointed to does not become a main symbol
    expect(getSymbolInfo(main).isMain).toBe(false);
  });

  test('Moving an instance preserves references to instances loaded later', () => {
    const [main, first, container] = wrapper.append([
      { attributes: { id: 'sym' }, [keySymbols]: ['first', 'later'] },
      { attributes: { id: 'first' }, [keySymbol]: 'sym' },
      { tagName: 'section' },
    ]);

    container.append(first);
    const [later] = wrapper.append({ attributes: { id: 'later' }, [keySymbol]: 'sym' });

    main.set('name', 'Updated');
    expect(later.get('name')).toBe('Updated');
    expect(getSymbolInfo(main).instances).toEqual([first, later]);
  });

  test("Removing one instance doesn't affect others", () => {
    const comp = wrapper.append(simpleComp)[0];
    const symbol = createSymbol(comp);
    const comp2 = createSymbol(comp);
    wrapper.append(comp2);

    expect(wrapper.components().length).toBe(2);
    comp.remove();
    expect(wrapper.components().models).toEqual([comp2]);

    const commonInfo = {
      isSymbol: true,
      main: symbol,
      instances: [comp2],
    };

    expect(getSymbolInfo(symbol)).toEqual({
      ...commonInfo,
      isMain: true,
      isInstance: false,
      relatives: [comp2],
    });
    expect(getSymbolInfo(comp2)).toEqual({
      ...commonInfo,
      isMain: false,
      isInstance: true,
      relatives: [symbol],
    });
  });

  test('Removing a component containing an instance, will remove the reference in the main', () => {
    const container = wrapper.append('<custom-el></custom-el>')[0];
    const comp = container.append(simpleComp)[0];
    const symbol = createSymbol(comp);

    const commonInfo = {
      isSymbol: true,
      main: symbol,
      instances: [comp],
    };

    expect(getSymbolInfo(symbol)).toEqual({
      ...commonInfo,
      isMain: true,
      isInstance: false,
      relatives: [comp],
    });
    expect(comp.parent()).toEqual(container);

    container.remove();

    expect(getSymbolInfo(symbol)).toEqual({
      ...commonInfo,
      isMain: true,
      isInstance: false,
      relatives: [],
      instances: [],
    });

    // the main doesn't lose its children
    expect(symbol.getInnerHTML()).toBe('Component');
  });

  test('Symbols are working properly when using resetFromString (text component)', () => {
    const comp = wrapper.append('<div data-a="b">Component <b id="bld">bold</b></div>')[0];
    const innerNode = comp.components().at(0);
    const innerCmp = comp.components().at(1);
    expect(innerNode.toHTML()).toBe('Component ');
    expect(innerCmp.getInnerHTML()).toBe('bold');

    const symbol = createSymbol(comp);
    const comp2 = createSymbol(comp);
    const symbolInner = symbol.components().at(1);
    const innerCmp2 = comp2.components().at(1);

    expect(getSymbolInfo(innerCmp)).toEqual({
      isSymbol: true,
      main: symbolInner,
      instances: [innerCmp, innerCmp2],
      isMain: false,
      isInstance: true,
      relatives: [symbolInner, innerCmp2],
    });

    comp.components().resetFromString('Component2 <b id="bld">bold2</b>');
    expect(comp.components().at(1)).toBe(innerCmp);
    expect(comp2.components().at(1)).toBe(innerCmp2);
    expect(innerCmp.getInnerHTML()).toBe('bold2');

    expect(getSymbolInfo(innerCmp)).toEqual({
      isSymbol: true,
      main: symbolInner,
      instances: [innerCmp, innerCmp2],
      isMain: false,
      isInstance: true,
      relatives: [symbolInner, innerCmp2],
    });

    expect(getSymbolInfo(innerCmp2)).toEqual({
      isSymbol: true,
      main: symbolInner,
      instances: [innerCmp, innerCmp2],
      isMain: false,
      isInstance: true,
      relatives: [symbolInner, innerCmp],
    });

    expect(comp.components().at(0).getInnerHTML()).toBe('Component2 ');
    expect(symbol.components().at(0).getInnerHTML()).toBe('Component2 ');
    expect(comp2.components().at(0).getInnerHTML()).toBe('Component2 ');
    expect(innerCmp.getInnerHTML()).toBe('bold2');
    expect(innerCmp2.getInnerHTML()).toBe('bold2');
    expect(symbolInner.getInnerHTML()).toBe('bold2');
  });

  test('New component added to an instance is correctly propogated to all others', () => {
    const comp = wrapper.append(compMultipleNodes)[0];
    const compLen = comp.components().length;
    const symbol = createSymbol(comp);
    // Create and add 2 instances
    const comp2 = createSymbol(comp);
    const comp3 = createSymbol(comp2);
    const allInst = [comp, comp2, comp3];
    const all = [...allInst, symbol];
    all.forEach((cmp) => expect(cmp.components().length).toBe(compLen));
    wrapper.append([comp2, comp3]);
    expect(wrapper.components().length).toBe(3);
    // Append new component to one of the instances
    const comp3Added = comp3.append(simpleComp, { at: 0 })[0];
    // The append should be propagated
    all.forEach((cmp) => expect(cmp.components().length).toBe(compLen + 1));
    // The new added component became part of the symbol instance
    const symbAdded = symbol.components().at(0);
    const compAdded = comp.components().at(0);
    const comp2Added = comp2.components().at(0);
    const commonInfo = {
      isSymbol: true,
      main: symbAdded,
      instances: [comp3Added, compAdded, comp2Added], // comp3 was edited first
    };
    expect(getSymbolInfo(symbAdded)).toEqual({
      ...commonInfo,
      isMain: true,
      isInstance: false,
      relatives: commonInfo.instances,
    });
    expect(getSymbolInfo(compAdded)).toEqual({
      ...commonInfo,
      isMain: false,
      isInstance: true,
      relatives: [symbAdded, comp3Added, comp2Added],
    });
    expect(getSymbolInfo(comp2Added)).toEqual({
      ...commonInfo,
      isMain: false,
      isInstance: true,
      relatives: [symbAdded, comp3Added, compAdded],
    });
    expect(getSymbolInfo(comp3Added)).toEqual({
      ...commonInfo,
      isMain: false,
      isInstance: true,
      relatives: [symbAdded, compAdded, comp2Added],
    });
  });

  describe('Creating multiple symbols', () => {
    beforeEach(() => {
      comp = wrapper.append(compMultipleNodes)[0];
      compInitChild = comp.components().length;
      symbol = createSymbol(comp);
      const comp2 = createSymbol(comp);
      const comp3 = createSymbol(comp);
      allInst = [comp, comp2, comp3];
      all = [...allInst, symbol];
      wrapper.append([comp2, comp3]);
      editor.UndoManager.clear();
    });

    afterEach(() => {
      wrapper.components().reset();
    });

    test('The wrapper contains all the symbols', () => {
      expect(wrapper.components().length).toBe(allInst.length);
    });

    test('All the symbols contain the same amount of children', () => {
      all.forEach((cmp) => expect(cmp.components().length).toBe(compInitChild));
    });

    test('Removing one instance, will remove the reference from the symbol', () => {
      expect(getSymbolInfo(symbol).instances.length).toBe(allInst.length);
      allInst[2].remove();
      expect(getSymbolInfo(symbol).instances.length).toBe(allInst.length - 1);
    });

    test('Removing one instance, works with UndoManager', (done) => {
      setTimeout(() => {
        // This will commit the undo
        allInst[0].remove();
        um.undo();
        expect(wrapper.components().length).toBe(allInst.length);
        expect(getSymbolInfo(symbol).instances.length).toBe(allInst.length);
        done();
      });
    });

    test('Adding a new component to a symbol, it will be propogated to all instances', () => {
      const added = symbol.append(simpleComp, { at: 0 })[0];
      all.forEach((cmp) => expect(cmp.components().length).toBe(compInitChild + 1));
      // Check symbol references
      const addedInstances = allInst.map((cmp) => cmp.components().at(0));
      expect(getSymbolInfo(added)).toEqual({
        isSymbol: true,
        isMain: true,
        isInstance: false,
        main: added,
        instances: addedInstances,
        relatives: addedInstances,
      });
      allInst.forEach((cmp) => expect(getFirstInnSymbol(cmp)).toBe(added));
    });

    test('Adding a new component to an instance of the symbol, it will be propogated to all symbols', () => {
      const added = comp.append(simpleComp, { at: 0 })[0];
      all.forEach((cmp) => expect(cmp.components().length).toBe(compInitChild + 1));
      // Check symbol references
      const addSymb = symbol.components().at(0);
      const addedInstances = allInst.map((cmp) => cmp.components().at(0));
      expect(getSymbolInfo(added)).toEqual({
        isSymbol: true,
        isMain: false,
        isInstance: true,
        main: addSymb,
        instances: addedInstances,
        relatives: [addSymb, ...addedInstances.filter((s) => s !== added)],
      });
      allInst.forEach((cmp) => expect(getFirstInnSymbol(cmp)).toBe(addSymb));
    });

    test('Adding a new component to an instance of the symbol, works correctly with Undo Manager', () => {
      const added = comp.append(simpleComp, { at: 0 })[0];
      um.undo();
      all.forEach((cmp) => expect(cmp.components().length).toBe(compInitChild));
      um.redo();
      um.undo();
      um.redo(); // check multiple undo/redo
      all.forEach((cmp) => expect(cmp.components().length).toBe(compInitChild + 1));
      // Check symbol references
      const addSymb = symbol.components().at(0);
      const addedInstances = allInst.map((cmp) => cmp.components().at(0));
      expect(getSymbolInfo(added)).toEqual({
        isSymbol: true,
        isMain: false,
        isInstance: true,
        main: addSymb,
        instances: addedInstances,
        relatives: [addSymb, ...addedInstances.filter((s) => s !== added)],
      });
    });

    test('Moving a new added component in the instance, will propagate the action in all symbols', () => {
      const added = comp.append(simpleComp)[0];
      expect(added.index()).toBe(compInitChild);
      const newChildLen = compInitChild + 1;
      added.move(comp, { at: 0 });
      expect(added.index()).toBe(0); // extra checks
      expect(added.parent()).toBe(comp);

      const addSymb = symbol.components().at(0);
      const addedInstances = allInst.map((cmp) => cmp.components().at(0));
      const commonInfo = {
        isSymbol: true,
        main: addSymb,
        instances: addedInstances,
      };
      expect(getSymbolInfo(added)).toEqual({
        ...commonInfo,
        isMain: false,
        isInstance: true,
        relatives: [addSymb, ...addedInstances.filter((s) => s !== added)],
      });
      expect(getSymbolInfo(addSymb)).toEqual({
        ...commonInfo,
        isMain: true,
        isInstance: false,
        relatives: addedInstances,
      });

      // All symbols still have the same amount of components
      all.forEach((cmp) => expect(cmp.components().length).toBe(newChildLen));
      // All instances refer to the same symbol
      allInst.forEach((cmp) => expect(getFirstInnSymbol(cmp)).toBe(addSymb));
    });

    test('Moving a new added component in the symbol, will propagate the action in all instances', () => {
      const addSymb = symbol.append(simpleComp)[0];
      const newChildLen = compInitChild + 1;
      addSymb.move(symbol, { at: 0 });
      // All symbols still have the same amount of components
      all.forEach((cmp) => expect(cmp.components().length).toBe(newChildLen));
      // All instances refer to the same symbol
      allInst.forEach((cmp) => expect(getFirstInnSymbol(cmp)).toBe(addSymb));
      // The moved symbol contains all its instances
      const addedInstances = allInst.map((cmp) => cmp.components().at(0));
      expect(getSymbolInfo(addSymb)).toEqual({
        isSymbol: true,
        isMain: true,
        isInstance: false,
        main: addSymb,
        instances: addedInstances,
        relatives: addedInstances,
      });
    });

    test('Adding a class, reflects changes to all symbols', () => {
      const initSel = symbol.getSelectorsString();
      all.forEach((cmp) => expect(cmp.getSelectorsString()).toBe(initSel));
      // Adding a class to a symbol
      symbol.addClass('myclass');
      const newSel = symbol.getSelectorsString();
      expect(newSel).not.toBe(initSel);
      all.forEach((cmp) => expect(cmp.getSelectorsString()).toBe(newSel));
      // Adding a class to an instance
      comp.addClass('myclass2');
      const newSel2 = comp.getSelectorsString();
      expect(newSel2).not.toBe(newSel);
      all.forEach((cmp) => expect(cmp.getSelectorsString()).toBe(newSel2));
    });

    test('Updating some prop, reflects changes to all symbols', () => {
      const propKey = 'someprop';
      const propValue = 'somevalue';
      all.forEach((cmp) => expect(cmp.get(propKey)).toBeFalsy());
      // Updating the symbol
      symbol.set(propKey, propValue);
      all.forEach((cmp) => expect(cmp.get(propKey)).toBe(propValue));
      // Updating the instance
      const propValue2 = 'somevalue2';
      comp.set(propKey, propValue2);
      all.forEach((cmp) => expect(cmp.get(propKey)).toBe(propValue2));
    });

    test('Updating some attribute, reflects changes to all symbols', () => {
      const attrKey = 'data-attr';
      const attrValue = 'somevalue';
      all.forEach((cmp) => expect(cmp.getAttributes()[attrKey]).toBeFalsy());
      // Updating the symbol
      symbol.addAttributes({ [attrKey]: attrValue });
      all.forEach((cmp) => expect(cmp.getAttributes()[attrKey]).toBe(attrValue));
      // Updating the instance with another attribute
      const attrKey2 = 'data-attr2';
      const attrValue2 = 'somevalue2';
      comp.addAttributes({ [attrKey2]: attrValue2 });
      all.forEach((cmp) => {
        const attrs = cmp.getAttributes();
        expect(attrs[attrKey]).toBe(attrValue);
        expect(attrs[attrKey2]).toBe(attrValue2);
      });
      // All symbols still have the same HTML
      const symbHtml = toHTML(symbol);
      all.forEach((cmp) => expect(toHTML(cmp)).toBe(symbHtml));
    });

    test('Cloning a component in an instance, reflects changes to all symbols', () => {
      const cloned = duplicate(comp.components().at(0));
      const clonedSymb = symbol.components().at(1);
      const newLen = comp.components().length;
      expect(newLen).toBe(compInitChild + 1);
      // All symbols have the same amount of components
      all.forEach((cmp) => expect(cmp.components().length).toBe(newLen));
      // All instances refer to the same symbol
      allInst.forEach((cmp) => expect(getInnSymbol(cmp, 1)).toBe(clonedSymb));

      const commonInfo = {
        isSymbol: true,
        main: clonedSymb,
        instances: allInst.map((cmp) => cmp.components().at(1)),
      };
      expect(getSymbolInfo(cloned)).toEqual({
        ...commonInfo,
        isMain: false,
        isInstance: true,
        relatives: [clonedSymb, ...commonInfo.instances.filter((i) => i !== cloned)],
      });
      expect(getSymbolInfo(clonedSymb)).toEqual({
        ...commonInfo,
        isMain: true,
        isInstance: false,
        relatives: commonInfo.instances,
      });
    });

    test('Cloning a component in a symbol, reflects changes to all instances', () => {
      const clonedSymb = duplicate(getInnerComp(symbol));
      const cloned = getInnerComp(comp, 1);
      const newLen = symbol.components().length;
      // As above
      expect(newLen).toBe(compInitChild + 1);
      all.forEach((cmp) => expect(cmp.components().length).toBe(newLen));
      allInst.forEach((cmp) => expect(getInnSymbol(cmp, 1)).toBe(clonedSymb));

      const commonInfo = {
        isSymbol: true,
        main: clonedSymb,
        instances: allInst.map((cmp) => cmp.components().at(1)),
      };
      expect(getSymbolInfo(cloned)).toEqual({
        ...commonInfo,
        isMain: false,
        isInstance: true,
        relatives: [clonedSymb, ...commonInfo.instances.filter((i) => i !== cloned)],
      });
      expect(getSymbolInfo(clonedSymb)).toEqual({
        ...commonInfo,
        isMain: true,
        isInstance: false,
        relatives: commonInfo.instances,
      });
    });

    describe('Symbols override', () => {
      test('Symbol with override returns correctly relatives to update', () => {
        expect(getSymbolInfo(symbol).relatives).toEqual(allInst);
        // With override as `true`, it will return empty array with any 'changed'
        setSymbolOverride(symbol, true);
        expect(getSymbolInfo(symbol, { withChanges: 'anything' }).relatives).toEqual([]);
        // With override as an array with props, changed option will count
        setSymbolOverride(symbol, ['components']);
        expect(getSymbolInfo(symbol, { withChanges: 'anything' }).relatives).toEqual(allInst);
        expect(getSymbolInfo(symbol, { withChanges: 'components' }).relatives).toEqual([]);
        expect(getSymbolInfo(symbol, { withChanges: 'components:reset' }).relatives).toEqual([]);
        // Support also overrides with type of actions
        // symbol.set(keySymbolOvrd, ['components:change']); // specific change
        setSymbolOverride(symbol, 'components:change');
        expect(getSymbolInfo(symbol, { withChanges: 'components' }).relatives).toEqual(allInst);
        expect(getSymbolInfo(symbol, { withChanges: 'components:change' }).relatives).toEqual([]);
        expect(getSymbolInfo(symbol, { withChanges: 'components:reset' }).relatives).toEqual(allInst);
      });

      test('Symbol is not propagating props changes if override is set', () => {
        const propKey = 'someprop';
        const propValue = 'somevalue';
        setSymbolOverride(symbol, true);
        // Single prop update
        symbol.set(propKey, propValue);
        allInst.forEach((cmp) => expect(cmp.get(propKey)).toBeFalsy());
        // Multiple props
        symbol.set({ prop1: 'value1', prop2: 'value2' });
        allInst.forEach((cmp) => {
          expect(cmp.get('prop1')).toBeFalsy();
          expect(cmp.get('prop2')).toBeFalsy();
        });
      });

      test('Symbol is propagating properly props changes not indicated in override', () => {
        // Override applied on specific properties
        setSymbolOverride(symbol, 'prop1');
        symbol.set({ prop1: 'value1-2', prop2: 'value2-2' });
        allInst.forEach((cmp) => {
          expect(cmp.get('prop1')).toBeFalsy();
          expect(cmp.get('prop2')).toBe('value2-2');
        });
      });

      test('On symbol update propagation, those having override are ignored', () => {
        const propKey = 'someprop';
        const propValue = 'somevalue';
        setSymbolOverride(comp, true);
        symbol.set(propKey, propValue);
        // All symbols are updated except the one with override
        all.forEach((cmp) => {
          if (cmp === comp) {
            expect(cmp.get(propKey)).toBeFalsy();
          } else {
            expect(cmp.get(propKey)).toBe(propValue);
          }
        });
        setSymbolOverride(comp, ['prop1']);
        symbol.set({ prop1: 'value1', prop2: 'value2' });
        // Only the overrided property is ignored
        all.forEach((cmp) => {
          if (cmp === comp) {
            expect(cmp.get('prop1')).toBeFalsy();
            expect(cmp.get('prop2')).toBe('value2');
          } else {
            expect(cmp.get('prop1')).toBe('value1');
            expect(cmp.get('prop2')).toBe('value2');
          }
        });
      });

      test('Symbol is not propagating components data if override is set', () => {
        setSymbolOverride(symbol, ['components']);
        const innCompsLen = symbol.components().length;
        all.forEach((cmp) => expect(cmp.components().length).toBe(innCompsLen));
        symbol.components('Test text');
        // The symbol has changed, but istances should remain the same
        expect(symbol.components().length).toBe(1);
        allInst.forEach((cmp) => expect(toHTML(cmp)).toBe(toHTML(comp)));
        allInst.forEach((cmp) => expect(cmp.components().length).toBe(innCompsLen));
        // Check for add action
        symbol.append('<div>B</div><div>C</div>');
        expect(symbol.components().length).toBe(3);
        allInst.forEach((cmp) => expect(cmp.components().length).toBe(innCompsLen));
      });

      test('Symbol is not removing components data if override is set', () => {
        setSymbolOverride(symbol, ['components']);
        const innCompsLen = symbol.components().length;
        symbol.components().at(0).remove();
        expect(symbol.components().length).toBe(innCompsLen - 1);
        allInst.forEach((cmp) => expect(cmp.components().length).toBe(innCompsLen));
      });

      test('Symbol is not propagating remove on instances with ovverride', () => {
        setSymbolOverride(comp, ['components']);
        const innCompsLen = symbol.components().length;
        symbol.components().at(0).remove();
        all.forEach((cmp) => expect(cmp.components().length).toBe(cmp === comp ? innCompsLen : innCompsLen - 1));
      });

      test('On symbol components update, those having override are ignored', () => {
        setSymbolOverride(comp, ['components']);
        const innCompsLen = comp.components().length;
        // Check reset action
        symbol.components('Test text');
        all.forEach((cmp) => {
          expect(cmp.components().length).toBe(cmp === comp ? innCompsLen : 1);
        });
        // Align comp with others
        comp.components('Test text');
        all.forEach((cmp) => expect(cmp.components().length).toBe(1));

        // Check add action
        symbol.append('<div>A</div>');
        all.forEach((cmp) => {
          expect(cmp.components().length).toBe(cmp === comp ? 1 : 2);
        });
        // Align comp with others
        comp.append('<div>A</div>');
        all.forEach((cmp) => expect(cmp.components().length).toBe(2));

        // Check remove action
        symbol.components().at(0).remove();
        all.forEach((cmp) => {
          expect(cmp.components().length).toBe(cmp === comp ? 2 : 1);
        });
      });
    });
  });

  describe('Nested symbols', () => {
    let comp2: Component;
    let comp3: Component;

    beforeEach(() => {
      comp = wrapper.append(compMultipleNodes)[0];
      compInitChild = comp.components().length;
      symbol = createSymbol(comp);
      comp2 = createSymbol(comp);
      comp3 = createSymbol(comp);
      allInst = [comp, comp2, comp3];
      all = [symbol, ...allInst];
      wrapper.append([comp2, comp3]);
      // Second symbol
      secComp = wrapper.append(simpleComp2)[0];
      secSymbol = createSymbol(secComp);
    });

    afterEach(() => {
      wrapper.components().reset();
    });

    test('Second symbol created properly', () => {
      expect(getSymbolInfo(secSymbol)).toEqual({
        isSymbol: true,
        isMain: true,
        isInstance: false,
        main: secSymbol,
        instances: [secComp],
        relatives: [secComp],
      });
      expect(toHTML(secComp)).toBe(toHTML(secSymbol));
    });

    test('Adding the instance, of the second symbol, inside the first symbol, propagates correctly to all first instances', () => {
      const added = symbol.append(secComp)[0];
      expect(added).toBe(secComp);

      const allAdded = all.map((s) => s.components().last());
      expect(getSymbolInfo(secComp)).toEqual({
        isSymbol: true,
        isMain: false,
        isInstance: true,
        main: secSymbol,
        instances: allAdded,
        relatives: [secSymbol, ...allAdded.filter((s) => s !== secComp)],
      });

      expect(isSymbolNested(added)).toBe(true);
      // All instances still refer to the second symbol
      allAdded.forEach((secInst) => expect(getSymbolInfo(secInst).main).toBe(secSymbol));
    });

    test('Adding the instance, of the second symbol, inside one of the first instances, propagates correctly to all first symbols', () => {
      const added = comp.append(secComp)[0];
      expect(added).toBe(secComp);

      const allAdded = [comp, symbol, comp2, comp3].map((s) => s.components().last());
      expect(getSymbolInfo(secComp)).toEqual({
        isSymbol: true,
        isMain: false,
        isInstance: true,
        main: secSymbol,
        instances: allAdded,
        relatives: [secSymbol, ...allAdded.filter((s) => s !== secComp)],
      });

      // All instances still refer to the second symbol
      allAdded.forEach((s) => expect(getSymbolInfo(s).main).toBe(secSymbol));
    });

    test('Adding the instance, of the second symbol, inside one of the first instances, and then removing it, will not affect second instances outside', () => {
      const secComp2 = createSymbol(secComp);
      const added = comp.append(secComp)[0];
      const allAdded = [comp, symbol, comp2, comp3].map((s) => s.components().last());
      allAdded.splice(1, 0, secComp2);
      expect(getSymbolInfo(secComp2)).toEqual({
        isSymbol: true,
        isMain: false,
        isInstance: true,
        main: secSymbol,
        instances: allAdded,
        relatives: [secSymbol, ...allAdded.filter((s) => s !== secComp2)],
      });
      expect(isSymbolNested(secComp2)).toBe(false);
      // Remove the second instance, added in one of the first instances
      added.remove();
      // Only the secComp2 will remain
      expect(getSymbolInfo(secSymbol)).toEqual({
        isSymbol: true,
        isMain: true,
        isInstance: false,
        main: secSymbol,
        instances: [secComp2],
        relatives: [secComp2],
      });
      // First symbols has the previous number of components inside
      all.forEach((s) => expect(s.components().length).toBe(compInitChild));
    });

    test('Moving the second instance inside first instances, propagates correctly to all other first symbols', () => {
      const added = comp.append(secComp)[0];
      expect(added.parent()).toBe(comp); // extra checks
      expect(added.index()).toBe(compInitChild);
      const secInstansArr = getSymbolInfo(secSymbol).instances.map((i) => i.cid);
      expect(secInstansArr.length).toBe(all.length);
      added.move(comp, { at: 0 });
      // After the move, the symbol still have the same references
      const secInstansArr2 = getSymbolInfo(secSymbol).instances.map((i) => i.cid);
      expect(secInstansArr2).toEqual(secInstansArr);
      // All second instances refer to the same second symbol
      all.forEach((c) => expect(getFirstInnSymbol(c)).toBe(secSymbol));

      const allAdded = [comp, symbol, comp2, comp3].map((s) => s.components().first());
      expect(getSymbolInfo(secSymbol)).toEqual({
        isSymbol: true,
        isMain: true,
        isInstance: false,
        main: secSymbol,
        instances: allAdded,
        relatives: allAdded,
      });
    });
  });
});
