import DataSourceManager from '../../../src/data_sources';
import { DataVariableType } from '../../../src/data_sources/model/DataVariable';
import { DataSourceProps } from '../../../src/data_sources/types';
import ComponentWrapper from '../../../src/dom_components/model/ComponentWrapper';
import EditorModel from '../../../src/editor/model/Editor';
import { setupTestEditor } from '../../common';

describe('DataSourceManager', () => {
  let em: EditorModel;
  let dsm: DataSourceManager;
  let cmpRoot: ComponentWrapper;
  type Record = { id: string; name: string; metadata?: any };
  const dsTest: DataSourceProps<Record> = {
    id: 'ds1',
    records: [
      { id: 'id1', name: 'Name1' },
      { id: 'id2', name: 'Name2' },
      { id: 'id3', name: 'Name3' },
    ],
  };

  const addDataSource = () => dsm.add(dsTest);

  beforeEach(() => {
    ({ em, dsm, cmpRoot } = setupTestEditor());
  });

  afterEach(() => {
    em.destroy();
  });

  test('DataSourceManager exists', () => {
    expect(dsm).toBeTruthy();
  });

  test('add DataSource with records', () => {
    const eventAdd = jest.fn();
    em.on(dsm.events.add, eventAdd);
    const ds = addDataSource();
    expect(dsm.getAll().length).toBe(1);
    expect(eventAdd).toHaveBeenCalledTimes(1);
    expect(ds.getRecords().length).toBe(3);
  });

  test('get added DataSource', () => {
    const ds = addDataSource();
    expect(dsm.get(dsTest.id)).toBe(ds);
  });

  test('remove DataSource', () => {
    const event = jest.fn();
    em.on(dsm.events.remove, event);
    const ds = addDataSource();
    dsm.remove('ds1');
    expect(dsm.getAll().length).toBe(0);
    expect(event).toHaveBeenCalledTimes(1);
    expect(event).toHaveBeenCalledWith(ds, expect.any(Object));
  });

  describe('getValue', () => {
    test('get value from records', () => {
      const ds = addDataSource();
      const testPath = ds.getRecord('id2')?.getPath('name') || '';
      expect(dsm.getValue(testPath)).toBe('Name2');
      expect(dsm.getValue(`ds1.id1.name`)).toBe('Name1');
      expect(dsm.getValue(`ds1[id1]name`)).toBe('Name1');
      expect(dsm.getValue(`ds1.non-existing.name`)).toBeUndefined();
      expect(dsm.getValue(`ds1.non-existing.name`, 'Default name')).toBe('Default name');
      expect(dsm.getValue(`ds1.id1.nonExisting`)).toBeUndefined();
      expect(dsm.getValue('non-existing-ds.id1.name')).toBeUndefined();
    });

    test('with nested values', () => {
      const ds = addDataSource();
      const address = { city: 'CityName' };
      const roles = ['admin', 'user'];
      ds.addRecord({
        id: 'id4',
        name: 'Name4',
        metadata: { address, roles },
      });

      expect(dsm.getValue(`ds1.id4.metadata.address`)).toEqual(address);
      expect(dsm.getValue(`ds1.id4.metadata.address.city`)).toEqual(address.city);
      expect(dsm.getValue(`ds1.id4.metadata.roles`)).toEqual(roles);
      expect(dsm.getValue(`ds1.id4.metadata.roles[1]`)).toEqual(roles[1]);
    });

    test('with index-based record path', () => {
      dsm.add({
        id: 'recordsByIndex',
        records: [{ name: 'First item' }, { name: 'Second item' }] as any,
      });

      expect(dsm.getValue('recordsByIndex.0.name')).toBe('First item');
      expect(dsm.getValue('recordsByIndex.1.name')).toBe('Second item');
    });
  });

  describe('getContext', () => {
    test('memoizes until data changes', () => {
      const ds = addDataSource();

      const contextA = dsm.getContext();
      const contextB = dsm.getContext();

      expect(contextA).toBe(contextB);

      ds.getRecord('id1')?.set({ name: 'Name1 updated' });

      const contextC = dsm.getContext();

      expect(contextC).not.toBe(contextA);
      expect(contextC.ds1.id1.name).toBe('Name1 updated');
    });
  });

  describe('setValue', () => {
    test('set value in existing record', () => {
      addDataSource();
      expect(dsm.setValue('ds1.id1.name', 'Name1 Up')).toBe(true);
      expect(dsm.getValue('ds1.id1.name')).toBe('Name1 Up');

      expect(dsm.setValue('ds1.id1.newField', 'new field value')).toBe(true);
      expect(dsm.getValue('ds1.id1.newField')).toBe('new field value');
      expect(dsm.setValue('non-existing-ds.id1.name', 'New Name')).toBe(false);
      expect(dsm.setValue('non-existing-ds.none.name', 'New Name')).toBe(false);

      expect(dsm.setValue('invalid-path', 'New Name')).toBe(false);
    });

    test('set nested values', () => {
      const ds = addDataSource();
      const address = { city: 'CityName' };
      const roles = ['admin', 'user', 'member'];
      const newObj = { newValue: '1' };
      ds.addRecord({
        id: 'id4',
        name: 'Name4',
        metadata: { address, roles },
      });

      // Check object updates
      expect(dsm.setValue('ds1.id4.metadata.address.city', 'NewCity')).toBe(true);
      expect(dsm.getValue('ds1.id4.metadata.address.city')).toBe('NewCity');
      expect(dsm.setValue('ds1.id4.metadata.newObj', newObj)).toBe(true);
      expect(dsm.getValue('ds1.id4.metadata.newObj')).toEqual(newObj);

      // Check array updates
      expect(dsm.setValue('ds1.id4.metadata.roles[1]', 'editor')).toBe(true);
      expect(dsm.getValue('ds1.id4.metadata')).toEqual({
        newObj: { newValue: '1' },
        address: { city: 'NewCity' },
        roles: ['admin', 'editor', 'member'],
      });

      // Set entirely new nested object
      const newAddress = { city: 'AnotherCity', country: 'SomeCountry' };
      expect(dsm.setValue('ds1.id4.metadata.address', newAddress)).toBe(true);
      expect(dsm.getValue('ds1.id4.metadata.address')).toEqual(newAddress);

      const newRoles = ['editor', 'viewer'];
      expect(dsm.setValue('ds1.id4.metadata.roles', newRoles)).toBe(true);
      expect(dsm.getValue('ds1.id4.metadata.roles')).toEqual(newRoles);

      expect(dsm.getValue('ds1.id4.metadata')).toEqual({
        newObj: { newValue: '1' },
        address: { city: 'AnotherCity', country: 'SomeCountry' },
        roles: ['editor', 'viewer'],
      });

      // Set completely new nested structure
      const newMetadata = { tags: ['tag1', 'tag2'], settings: { theme: 'dark' } };
      expect(dsm.setValue('ds1.id4.metadata', newMetadata)).toBe(true);
      expect(dsm.getValue('ds1.id4.metadata')).toEqual(newMetadata);
      expect(dsm.getValue('ds1.id4.metadata.settings.theme')).toBe('dark');

      expect(dsm.getValue('ds1.id4.metadata')).toEqual({
        tags: ['tag1', 'tag2'],
        settings: { theme: 'dark' },
      });
    });

    test('set nested values updates the bound components', () => {
      dsm.add({ id: 'ds1', records: [{ id: 'id1', user: { name: 'Name1', roles: ['admin', 'user'] } }] });
      const [cmpName, cmpRole] = cmpRoot.append(
        ['ds1.id1.user.name', 'ds1.id1.user.roles[1]'].map((path) => ({
          type: DataVariableType,
          dataResolver: { path },
        })),
      );
      const onChange = jest.fn();
      em.on(`${dsm.events.path}:ds1.id1.user`, onChange);

      dsm.setValue('ds1.id1.user.name', 'Name1 Up');
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(cmpName.getInnerHTML()).toBe('Name1 Up');

      dsm.setValue('ds1.id1.user.roles[1]', 'editor');
      expect(onChange).toHaveBeenCalledTimes(2);
      expect(cmpRole.getInnerHTML()).toBe('editor');
    });

    test('set nested values keeps the previous record values', () => {
      const user = { name: 'Name1', roles: ['admin', 'user'] };
      const ds = dsm.add({ id: 'ds1', records: [{ id: 'id1', user }] });
      const onChange = jest.fn((record) => record.previous('user'));
      ds.getRecord('id1')?.on('change:user', onChange);

      dsm.setValue('ds1.id1.user.roles[1]', 'editor');

      expect(onChange).toHaveReturnedWith({ name: 'Name1', roles: ['admin', 'user'] });
      expect(user).toEqual({ name: 'Name1', roles: ['admin', 'user'] });
    });

    test('set nested values does not change immutable records', () => {
      dsm.add({ id: 'ds1', records: [{ id: 'id1', mutable: false, user: { name: 'Name1' } }] });

      expect(() => dsm.setValue('ds1.id1.user.name', 'Name1 Up')).toThrow('Cannot modify immutable record');
      expect(dsm.getValue('ds1.id1.user.name')).toBe('Name1');
    });
  });
});
