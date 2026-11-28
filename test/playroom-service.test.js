'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { configuredPlayroomService, withOptionalPlayroom } = require('../src/services/playroom');

test('Playroom is omitted unless an explicit public URL is configured', () => {
  assert.equal(configuredPlayroomService(undefined), null);
  assert.equal(configuredPlayroomService(''), null);
});

test('Playroom configuration accepts only its exact HTTPS origin', () => {
  assert.deepEqual(configuredPlayroomService('https://playroom.nhkhuy.run.place'), {
    id: 'playroom',
    name: 'Playroom',
    description: 'Private game development workspace',
    url: 'https://playroom.nhkhuy.run.place',
    category: 'Development',
    icon: 'gamepad'
  });
  assert.deepEqual(configuredPlayroomService('https://playroom.example.test/', 'example.test').url,
    'https://playroom.example.test');
});

test('Playroom URL rejects insecure, wrong-host, credentialed, and non-origin URLs', () => {
  for (const url of [
    'http://playroom.nhkhuy.run.place',
    'https://other.nhkhuy.run.place',
    'https://playroom.nhkhuy.run.place:8443',
    'https://user:pass@playroom.nhkhuy.run.place',
    'https://playroom.nhkhuy.run.place/app',
    'https://playroom.nhkhuy.run.place/?next=https://evil.test',
    'https://playroom.nhkhuy.run.place/#fragment',
    ' https://playroom.nhkhuy.run.place'
  ]) {
    assert.throws(() => configuredPlayroomService(url), /PLAYROOM_PUBLIC_URL/);
  }
});

test('optional Playroom is added once, sorted, and never overrides a stored entry', () => {
  const configured = configuredPlayroomService('https://playroom.nhkhuy.run.place');
  const base = [{ id: 'zeta', name: 'Zeta' }, { id: 'alpha', name: 'Alpha' }];
  assert.deepEqual(withOptionalPlayroom(base, null).map(item => item.id), ['alpha', 'zeta']);
  assert.deepEqual(withOptionalPlayroom(base, configured).map(item => item.id),
    ['alpha', 'playroom', 'zeta']);
  assert.deepEqual(withOptionalPlayroom(base, configured, ['zeta', 'playroom']).map(item => item.id),
    ['alpha', 'zeta']);
});
