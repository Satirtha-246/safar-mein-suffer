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
    expect(room['.read']).toContain('auth != null');
    expect(room.settings['.write']).toContain('meta/hostId');
    expect(room.state['.write']).toContain('meta/hostId');
    expect(room.players.$uid['.write']).toContain("meta/status').val() === 'lobby'");
    expect(room.players.$uid.roles['.write']).toContain('meta/hostId');
    expect(room.chat.$msg['.write']).toContain('!data.exists()');
    expect(room.chat.$msg['.validate']).toContain('<= 200');
    expect(room.chat.$msg['.validate']).toContain('>= 1');
    expect(room.rolePicks.$uid['.validate']).toContain('health-guard');
    expect(rulesDoc.rules.secrets.$code.$uid['.read']).toBe('auth != null && auth.uid === $uid');
  });
});
