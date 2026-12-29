import { describe, expect, it, vi } from 'vitest';

const writeStateMock = vi.fn().mockResolvedValue(undefined);
const setRoomStatusMock = vi.fn().mockResolvedValue(undefined);
const writePlayerRolesMock = vi.fn().mockResolvedValue(undefined);
const claimHostMock = vi.fn().mockResolvedValue(false);

vi.mock('../src/firebase/rooms.js', () => ({
  writeState: writeStateMock,
  setRoomStatus: setRoomStatusMock,
  writePlayerRoles: writePlayerRolesMock,
  claimHost: claimHostMock,
}));

const { computeDeadline, startDiscussion, startJourney, resolveCurrentEvent } =
  await import('../src/host/engine.js');

describe('host engine server-time deadlines', () => {
  it('computes deadlines from the provided server time, not local Date.now()', () => {
    const fakeServerNow = 1_800_000_000_000;
    const dateNowSpy = vi.spyOn(Date, 'now').mockReturnValue(fakeServerNow - 120_000);
    try {
      expect(computeDeadline(fakeServerNow, 45_000)).toBe(fakeServerNow + 45_000);
      expect(computeDeadline(fakeServerNow, 180_000)).toBe(fakeServerNow + 180_000);
    } finally {
      dateNowSpy.mockRestore();
    }
  });

  it('writes server-time-based deadlines in startDiscussion, startJourney, and resolveCurrentEvent', async () => {
    writeStateMock.mockClear();
    const serverNow = 1_900_000_000_000;
    const dateNowSpy = vi.spyOn(Date, 'now').mockReturnValue(serverNow + 300_000); // local clock 5 min fast

    try {
      await startDiscussion('ABC123', { settings: { discussionTime: 3 } }, serverNow);
      expect(writeStateMock).toHaveBeenLastCalledWith(
        'ABC123',
        expect.objectContaining({ deadline: serverNow + 180_000 })
      );

      await startJourney(
        'ABC123',
        { settings: { timer: 45 }, state: { destination: 'darjeeling', seed: 42 } },
        serverNow
      );
      const startedCall = writeStateMock.mock.calls.at(-1)?.[1];
      expect(startedCall.deadline).toBe(serverNow + 45_000);

      await resolveCurrentEvent(
        'ABC123',
        {
          settings: { timer: 30, days: 3 },
          players: { u1: { roles: { leader: true } } },
          votes: {},
          state: {
            destination: 'darjeeling',
            seed: 42,
            day: 1,
            slot: 'morning',
            challengeId: startedCall.challengeId,
            roundId: 'd1-morning',
            usedIds: [startedCall.challengeId],
            money: 12000,
            energy: 80,
            fun: 60,
            friendship: 70,
            history: [],
          },
        },
        serverNow
      );
      expect(writeStateMock.mock.calls.at(-1)?.[1].deadline).toBe(serverNow + 30_000);
    } finally {
      dateNowSpy.mockRestore();
    }
  });
});
