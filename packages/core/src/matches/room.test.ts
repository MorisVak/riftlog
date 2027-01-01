import { describe, expect, it } from 'vitest';
import { cleanRoomCode, formatRoomCode, isRoomCode, roomCodeFromScan, roomLink } from './room';

describe('room codes', () => {
  it('cleans what people type', () => {
    expect(cleanRoomCode(' k7m-4qx ')).toBe('K7M4QX');
    expect(cleanRoomCode('K7M 4QXZZ')).toBe('K7M4QX');
  });
  it('knows a code', () => {
    expect(isRoomCode('K7M4QX')).toBe(true);
    for (const bad of ['K7M4Q', 'K7M4Q0', 'KIM4QX', 'k7m4qx', '']) expect(isRoomCode(bad)).toBe(false);
  });
  it('is readable', () => expect(formatRoomCode('K7M4QX')).toBe('K7M 4QX'));
  it('reads its own link back, and nothing else', () => {
    expect(roomCodeFromScan(roomLink('K7M4QX'))).toBe('K7M4QX');
    expect(roomCodeFromScan('https://riftlog.net/join#k7m4qx')).toBe('K7M4QX');
    for (const other of ['K7M4QX', 'https://evil.example/join#K7M4QX', 'https://www.riftlog.net/join#K7M4Q0', 'https://www.riftlog.net/'])
      expect(roomCodeFromScan(other)).toBeNull();
  });
});
