import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../src/store/useAppStore';

const VALUES = {
  name: 'Morning',
  prepSeconds: 60,
  meditationTime: 60,
  startBell: 'Aguda',
  endBell: 'Grave',
};

const reload = async () => {
  useAppStore.setState({ savedTimers: [], sessionDefaults: {} });
  await useAppStore.getState().hydrate();
  return useAppStore.getState();
};

beforeEach(async () => {
  await AsyncStorage.clear();
  await useAppStore.getState().hydrate();
});

describe('saved timers', () => {
  it('a new timer is selected and survives a restart', async () => {
    await useAppStore.getState().addTimer(VALUES);
    const { savedTimers, sessionDefaults } = await reload();
    expect(savedTimers).toEqual([{ ...VALUES, id: expect.any(String) }]);
    expect(sessionDefaults.lastTimerId).toBe(savedTimers[0].id);
  });

  it('edits and deletes survive a restart', async () => {
    await useAppStore.getState().addTimer(VALUES);
    const { id } = useAppStore.getState().savedTimers[0];
    await useAppStore.getState().updateTimer(id, { name: 'Dawn', meditationTime: 45 });
    expect((await reload()).savedTimers).toEqual([
      { ...VALUES, id, name: 'Dawn', meditationTime: 45 },
    ]);
    await useAppStore.getState().deleteTimer(id);
    expect((await reload()).savedTimers).toEqual([]);
  });

  it('skips unusable stored timers and repairs out-of-range values', async () => {
    await AsyncStorage.setItem(
      'savedTimers',
      JSON.stringify([
        null,
        { id: 'a', name: 'No times' },
        { ...VALUES, id: 'b', meditationTime: 9999 },
      ])
    );
    expect((await reload()).savedTimers).toEqual([{ ...VALUES, id: 'b', meditationTime: 240 }]);
  });
});
