import { CanvasSpotBuiltInTypes } from '../../../src/canvas/model/CanvasSpot';
import EditorModel from '../../../src/editor/model/Editor';

const { Select, Target } = CanvasSpotBuiltInTypes;

describe('Canvas', () => {
  let em: EditorModel;
  let canvas: EditorModel['Canvas'];

  beforeEach(() => {
    em = new EditorModel({});
    canvas = em.Canvas;
  });

  afterEach(() => {
    em.destroy();
  });

  test('Canvas module exists', () => {
    expect(canvas).toBeTruthy();
  });

  describe('Focus', () => {
    test('hasFocus() returns false if document is unavailable', () => {
      jest.spyOn(canvas, 'getDocument').mockReturnValue(null as any);
      expect(canvas.hasFocus()).toBe(false);
    });

    test('hasFocus() proxies document hasFocus when available', () => {
      const hasFocus = jest.fn(() => true);
      jest.spyOn(canvas, 'getDocument').mockReturnValue({ hasFocus } as any);
      expect(canvas.hasFocus()).toBe(true);
      expect(hasFocus).toHaveBeenCalledTimes(1);
    });
  });

  describe('getTargetToElementFixed()', () => {
    const toolbarWidth = 100;
    const canvasWidth = 1000;
    let scrollLeft: number;

    // Horizontal offset of the toolbar relative to the left edge of the element
    const getLeft = (elLeft: number, elWidth: number) => {
      const pos = { top: 200, left: elLeft, width: elWidth, height: 20 };
      const el = document.createElement('div');
      const targetEl = { offsetWidth: toolbarWidth, offsetHeight: 30 } as HTMLElement;
      const canvasOff = { top: pos.top, left: pos.left };
      return canvas.getTargetToElementFixed(el, targetEl, { pos, canvasOff }).left;
    };

    beforeEach(() => {
      scrollLeft = 0;
      jest.spyOn(canvas, 'getCanvasView').mockReturnValue({
        getCanvasScroll: () => ({ scrollTop: 0, scrollLeft }),
        getPosition: () => ({ top: 0, left: 0, width: canvasWidth, height: 800 }),
      } as any);
    });

    test('Toolbar is aligned to the right edge of the element if there is enough space', () => {
      expect(getLeft(100, 300)).toBe(200);
    });

    test('Toolbar extends to the left of a narrow element away from the canvas edges', () => {
      expect(getLeft(500, 20)).toBe(-80);
    });

    test('Toolbar stays inside the canvas for a narrow element at the left edge', () => {
      const elLeft = 0;
      expect(getLeft(elLeft, 20)).toBe(0);
    });

    test('Toolbar stays inside the canvas for a narrow element partially outside the left edge', () => {
      const elLeft = -10;
      const left = getLeft(elLeft, 20);
      expect(left).toBe(10);
      expect(elLeft + left).toBe(0);
    });

    test('Toolbar stays inside the canvas if the visible part of the element is narrower than the toolbar', () => {
      const elLeft = -250;
      const left = getLeft(elLeft, 300);
      expect(left).toBe(250);
      expect(elLeft + left).toBe(0);
    });

    test('Canvas scroll is considered for the left edge limit', () => {
      scrollLeft = 300;
      const elLeft = 300;
      const left = getLeft(elLeft, 20);
      expect(left).toBe(0);
      expect(elLeft + left).toBe(scrollLeft);
    });

    test('Toolbar stays inside the canvas for a narrow element at the right edge', () => {
      const elLeft = 980;
      const left = getLeft(elLeft, 20);
      expect(left).toBe(-80);
      expect(elLeft + left + toolbarWidth).toBe(canvasWidth);
    });

    test('Toolbar stays inside the canvas for an element extending past the right edge', () => {
      const elLeft = 800;
      const left = getLeft(elLeft, 400);
      expect(left).toBe(100);
      expect(elLeft + left + toolbarWidth).toBe(canvasWidth);
    });
  });

  describe('Canvas Spots', () => {
    describe('addSpot()', () => {
      test('Add single spot', () => {
        canvas.addSpot({ type: Select });
        const spots = canvas.getSpots();
        expect(spots.length).toBe(1);
        expect(spots[0].type).toBe(Select);
      });

      test('Add multiple spots with the same schema', () => {
        const spot1 = canvas.addSpot({ type: Select });
        // The id of this spot is the same as the one above
        const spot2 = canvas.addSpot({ type: Select });
        const spots = canvas.getSpots();
        expect(spots.length).toBe(1);
        expect(spots[0].type).toBe(Select);
        expect(spot1).toBe(spot2);
      });

      test('Adding multiple spots with the same id, will update the spot', () => {
        const spot1 = canvas.addSpot({ id: 'spot1', type: Select });
        const spot2 = canvas.addSpot({ id: 'spot1', type: Target });
        const spots = canvas.getSpots();
        expect(spots.length).toBe(1);
        expect(spots[0].type).toBe(Target);
        expect(spot1).toBe(spot2);
      });
    });

    describe('getSpots()', () => {
      test('Get all spots', () => {
        canvas.addSpot({ type: Select });
        canvas.addSpot({ type: Target });
        const spots = canvas.getSpots();
        expect(spots.length).toBe(2);
        expect(spots[0].type).toBe(Select);
        expect(spots[1].type).toBe(Target);
      });

      test('Get spots by props', () => {
        canvas.addSpot({ type: Select });
        canvas.addSpot({ type: Target });
        canvas.addSpot({ id: 'target2', type: Target });
        const spotsSelect = canvas.getSpots({ type: Select });
        const spotsTarget = canvas.getSpots({ type: Target });
        expect(spotsSelect.length).toBe(1);
        expect(spotsTarget.length).toBe(2);
      });

      test('Get spot by id', () => {
        canvas.addSpot({ type: Select });
        canvas.addSpot({ type: Target });
        const spotT2 = canvas.addSpot({ id: 'target2', type: Target });

        const spotsTarget = canvas.getSpots({ id: 'target2', type: Select });
        expect(spotsTarget.length).toBe(1);
        expect(spotsTarget[0]).toBe(spotT2);
      });
    });

    describe('removeSpots()', () => {
      test('Remove all spots', () => {
        canvas.addSpot({ type: Select });
        canvas.addSpot({ type: Target });
        canvas.removeSpots();
        const spots = canvas.getSpots();
        expect(spots.length).toBe(0);
      });

      test('Remove spots by props', () => {
        canvas.addSpot({ type: Select });
        canvas.addSpot({ type: Target });
        canvas.addSpot({ id: 'target2', type: Target });
        canvas.removeSpots({ type: Target });
        const spots = canvas.getSpots();
        expect(spots.length).toBe(1);
      });

      test('Remove spots by id', () => {
        canvas.addSpot({ type: Select });
        canvas.addSpot({ type: Target });
        canvas.addSpot({ id: 'target2', type: Target });
        canvas.removeSpots({ id: 'target2' });
        const spots = canvas.getSpots();
        expect(spots.length).toBe(2);
      });

      test('Remove spots by array of spots', () => {
        const spotSelect = canvas.addSpot({ type: Select });
        const spotTarget1 = canvas.addSpot({ type: Target });
        const spotTarget2 = canvas.addSpot({ id: 'target2', type: Target });
        canvas.removeSpots([spotTarget1, spotTarget2]);
        const spots = canvas.getSpots();
        expect(spots.length).toBe(1);
        expect(spots[0]).toBe(spotSelect);
      });
    });

    describe('Spot Events', () => {
      test('addSpot() triggers proper events', (done) => {
        const eventAdd = jest.fn();
        const eventAll = jest.fn();
        em.on(canvas.events.spotAdd, eventAdd);
        em.on(canvas.events.spot, eventAll);
        const spot = canvas.addSpot({ type: Select });
        expect(eventAdd).toHaveBeenCalledTimes(1);
        expect(eventAdd).toHaveBeenCalledWith({ spot });
        setTimeout(() => {
          expect(eventAll).toHaveBeenCalledTimes(1);
          done();
        });
      });

      test('Update of spots triggers proper events', (done) => {
        const eventUpdate = jest.fn();
        const eventAll = jest.fn();
        em.on(canvas.events.spotUpdate, eventUpdate);
        em.on(canvas.events.spot, eventAll);
        const spot = canvas.addSpot({ id: 'spot1', type: Select });
        canvas.addSpot({ id: 'spot1', type: Target });

        expect(eventUpdate).toHaveBeenCalledTimes(1);
        expect(eventUpdate).toHaveBeenCalledWith({ spot });
        setTimeout(() => {
          expect(eventAll).toHaveBeenCalledTimes(1);
          done();
        });
      });

      test('removeSpot() triggers proper events', (done) => {
        const eventRemove = jest.fn();
        const eventAll = jest.fn();
        em.on(canvas.events.spotRemove, eventRemove);
        em.on(canvas.events.spot, eventAll);
        const spot = canvas.addSpot({ type: Select });
        canvas.removeSpots();
        expect(eventRemove).toHaveBeenCalledTimes(1);
        expect(eventRemove).toHaveBeenCalledWith({ spot });
        setTimeout(() => {
          expect(eventAll).toHaveBeenCalledTimes(1);
          done();
        });
      });
    });
  });
});
