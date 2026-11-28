'use strict';

const SERVICE_ID = 'playroom';

function configuredPlayroomService(value, baseDomain = 'nhkhuy.run.place') {
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string' || value.trim() !== value) {
    throw new Error('PLAYROOM_PUBLIC_URL must be the Playroom HTTPS origin.');
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('PLAYROOM_PUBLIC_URL must be the Playroom HTTPS origin.');
  }

  const expectedHost = 'playroom.' + String(baseDomain).toLowerCase();
  if (url.protocol !== 'https:' || url.hostname.toLowerCase() !== expectedHost ||
      url.username || url.password || url.port || url.pathname !== '/' ||
      url.search || url.hash) {
    throw new Error('PLAYROOM_PUBLIC_URL must be exactly https://' + expectedHost + '/.');
  }

  return {
    id: SERVICE_ID,
    name: 'Playroom',
    description: 'Private game development workspace',
    url: url.origin,
    category: 'Development',
    icon: 'gamepad'
  };
}

function withOptionalPlayroom(services, playroomService, occupiedIds = services.map(service => service.id)) {
  const result = services.slice();
  if (playroomService && !occupiedIds.includes(SERVICE_ID)) result.push(playroomService);
  return result.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}

module.exports = { configuredPlayroomService, withOptionalPlayroom };
