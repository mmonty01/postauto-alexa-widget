'use strict';
/**
 * Push departures to the Alexa Data Store (namespace "PostAuto", key "departures").
 * Env vars: ALEXA_CLIENT_ID, ALEXA_CLIENT_SECRET, optional ALEXA_API_ENDPOINT.
 * Trigger from EventBridge Scheduler every 5 minutes with payload {"job":"postauto"}.
 */
async function pushPostAuto(userId, display, fetchImpl = fetch) {
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: process.env.ALEXA_CLIENT_ID || '',
    client_secret: process.env.ALEXA_CLIENT_SECRET || '',
    scope: 'alexa::datastore',
  });
  const tok = await fetchImpl('https://api.amazon.com/auth/o2/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body,
  });
  if (!tok.ok) throw new Error(`LWA-Token HTTP ${tok.status}`);
  const { access_token } = await tok.json();
  const endpoint = process.env.ALEXA_API_ENDPOINT || 'https://api.eu.amazonalexa.com';
  const res = await fetchImpl(`${endpoint}/v1/datastore/commands`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      commands: [{ type: 'PUT_OBJECT', namespace: 'PostAuto', key: 'departures', content: display }],
      target: { type: 'USER', id: userId },
    }),
  });
  if (!res.ok) throw new Error(`Data-Store-Push HTTP ${res.status} ${await res.text()}`);
  return { ok: true };
}
module.exports = { pushPostAuto };
