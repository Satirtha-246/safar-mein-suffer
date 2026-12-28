import { describe, expect, it } from 'vitest';
import rulesDoc from '../database.rules.json' with { type: 'json' };

describe('database.rules.json security audit', () => {
  it('keeps the database root closed to everyone', () => {
    expect(rulesDoc.rules['.read']).toBe(false);
    expect(rulesDoc.rules['.write']).toBe(false);
  });

  it('never uses wide-open true rules anywhere in the file', () => {
    const raw = JSON.stringify(rulesDoc);
    expect(raw).not.toContain('".read":true');
    expect(raw).not.toContain('".write":true');
    expect(raw).not.toContain('".read": true');
    expect(raw).not.toContain('".write": true');
  });

  it('guards rooms, chat length, late joins, roles, and secrets', () => {
    const room = rulesDoc.rules.rooms.$code;
    const player = room.players.$uid;

    expect(room['.read']).toContain('auth != null');
    expect(room.settings['.write']).toContain('meta/hostId');
    expect(room.state['.write']).toContain('meta/hostId');
    expect(room.state.stage['.validate']).toContain('planning-room');
    expect(room.state.stage['.validate']).toContain('darjeeling');
    expect(room.state.stage['.validate']).toContain('return-report');

    // Non-host cannot overwrite existing players/$uid node (blocks role tampering!)
    expect(player['.write']).toContain('!data.exists()');
    expect(player['.write']).toContain("meta/status').val() === 'lobby'");
    expect(player['.write']).not.toContain('data.exists() ||');

    // Only host can write OR validate non-empty roles
    expect(player.roles['.write']).toContain('meta/hostId');
    expect(player.roles['.validate']).toContain('meta/hostId');

    // Pos bounds match the +/-600 m Darjeeling map
    expect(player.pos['.validate']).toContain('-600');
    expect(player.pos['.validate']).toContain('600');

    // Reconnecting/existing players can still update their own allowed fields
    for (const field of ['name', 'choice', 'connected', 'ready', 'lastSeen', 'pos']) {
      expect(player[field]['.write'], `${field} should be writable by owner`).toContain(
        'auth.uid === $uid'
      );
    }

    expect(room.chat.$msg['.write']).toContain('!data.exists()');
    expect(room.chat.$msg['.validate']).toContain('<= 200');
    expect(room.chat.$msg['.validate']).toContain('>= 1');
    expect(room.rolePicks.$uid['.validate']).toContain('health-guard');
    expect(rulesDoc.rules.secrets.$code.$uid['.read']).toBe('auth != null && auth.uid === $uid');
  });
});
