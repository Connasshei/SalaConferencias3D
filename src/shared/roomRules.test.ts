import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRoomInviteUrl,
  generateRoomCode,
  isValidRoomCodeMatch,
  isValidTeamRole,
  isValidUserRole,
  normalizeRoomCode,
} from './roomRules';

test('normalizeRoomCode and generateRoomCode format IMP codes cleanly', () => {
  assert.equal(normalizeRoomCode(' imp-204! '), 'IMP-204');
  assert.equal(generateRoomCode(42), 'IMP-142');
  assert.match(generateRoomCode(), /^IMP-\d{3}$/);
});

test('buildRoomInviteUrl builds clean single invite URL without role lock', () => {
  const url = buildRoomInviteUrl('https://impulsa.local', '/', 'imp-305');
  assert.equal(url, 'https://impulsa.local/?room=IMP-305');
});

test('isValidRoomCodeMatch matches case-insensitively and allows empty quick join', () => {
  assert.equal(isValidRoomCodeMatch('imp-101', 'IMP-101'), true);
  assert.equal(isValidRoomCodeMatch('IMP-999', 'IMP-101'), false);
  assert.equal(isValidRoomCodeMatch('', 'IMP-101'), true);
});

test('role validators enforce allowed UserRole and TeamRole values', () => {
  assert.equal(isValidUserRole('admin'), true);
  assert.equal(isValidUserRole('facilitator'), true);
  assert.equal(isValidUserRole('player'), true);
  assert.equal(isValidUserRole('guest'), false);

  assert.equal(isValidTeamRole('Líder de Proyecto'), true);
  assert.equal(isValidTeamRole('Mediador de Conflictos'), true);
  assert.equal(isValidTeamRole('Rol Inventado'), false);
});
