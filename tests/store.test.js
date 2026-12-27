import { describe, expect, it, vi } from 'vitest';
import { createStore } from '../src/state/store.js';

describe('store', () => {
  it('updates state and notifies subscribers until unsubscribed', () => {
    const store = createStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    store.setState({ uid: 'u1', roomCode: 'ABC234' });
    expect(store.getState()).toEqual({
      uid: 'u1',
      roomCode: 'ABC234',
      room: null,
      error: null,
    });
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    store.setState({ error: 'network error' });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('detects whether the current user is the host', () => {
    const store = createStore({ uid: 'host-1' });
    expect(store.isHost()).toBe(false);

    store.setState({ room: { meta: { hostId: 'other-user' } } });
    expect(store.isHost()).toBe(false);

    store.setState({ room: { meta: { hostId: 'host-1' } } });
    expect(store.isHost()).toBe(true);
  });

  it('clears room data without erasing the signed-in uid', () => {
    const store = createStore({
      uid: 'u1',
      roomCode: 'ABC234',
      room: { meta: { hostId: 'u1' } },
      error: 'old error',
    });

    store.clearRoom();
    expect(store.getState()).toEqual({
      uid: 'u1',
      roomCode: null,
      room: null,
      error: null,
    });
  });
});
