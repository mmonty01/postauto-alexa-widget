'use strict';
/**
 * Swiss public-transport departures via transport.opendata.ch (no API key).
 * Configure your stop with STATION_ID (find it via
 * https://transport.opendata.ch/v1/locations?query=<your stop>)
 * and STATION_NAME for the widget heading.
 */
const STATION_ID = process.env.STATION_ID || '8507000'; // example: Bern
const STATION_NAME = process.env.STATION_NAME || 'Your Station';
const WALK_MINUTES = Number(process.env.WALK_MINUTES || 12); // zu spaet unter 12 Min
const LEAVE_MINUTES = Number(process.env.LEAVE_MINUTES || 20); // jetzt los 12-20 Min, entspannt darueber

async function fetchDepartures(fetchImpl = fetch) {
  const url = `https://transport.opendata.ch/v1/stationboard?id=${STATION_ID}&limit=16`;
  let res; for (let i=0;i<3;i++){ res = await fetchImpl(url, { headers: { 'User-Agent': 'postauto-alexa-widget/1.0' } }); if (res.ok) break; await new Promise(r=>setTimeout(r,2000)); }
  if (!res.ok) throw new Error(`transport.opendata.ch HTTP ${res.status}`);
  const json = await res.json();
  return json.stationboard || [];
}

function row(entry, now) {
  const planned = new Date(entry.stop.departure);
  const delay = entry.stop.delay || 0;
  const effective = new Date(planned.getTime() + delay * 60000);
  const mins = Math.round((effective - now) / 60000);
  const hhmm = effective.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' });
  // Indikator unter der Zeitangabe: entspannt >20 Min (gruen),
  // jetzt los 12-20 Min (gelb, blinkend), zu spaet <12 Min (rot).
  const indicator = mins < WALK_MINUTES
    ? { indicatorText: '● zu spät', indicatorColor: '#FF6464', indicatorBlink: false }
    : mins <= LEAVE_MINUTES
      ? { indicatorText: '● jetzt los', indicatorColor: '#FFD200', indicatorBlink: true }
      : { indicatorText: '● entspannt', indicatorColor: '#7CFFB2', indicatorBlink: false };
  return {
    line: String(entry.number || ''),
    destination: String(entry.to || '').replace(/, Bahnhof$/, ''),
    time: hhmm,
    delayText: delay > 0 ? `⚠ +${delay} Min` : '',
    // v7: immer Uhrzeit + "in X Min" anzeigen (auch ueber 60 Min).
    countdown: mins <= 0 ? 'jetzt' : `in ${mins} Min`,
    leaveNow: mins >= WALK_MINUTES && mins <= LEAVE_MINUTES,
    countdownColor: mins < WALK_MINUTES ? '#FF5A5A' : mins <= LEAVE_MINUTES ? '#FFD23F' : '#FFFFFF',
    ...indicator,
    _effective: effective,
  };
}

/** Naechste 5 Abfahrten insgesamt, chronologisch (inkl. Verspaetung), flach fuer APL (r1..r5). */
function toDisplay(board, now = new Date()) {
  const ordered = board.map((e) => row(e, now))
    .filter((r) => r._effective >= new Date(now - 60000))
    .sort((a, b) => a._effective - b._effective)
    .slice(0, 5);
  const out = {
    station: STATION_NAME,
    updatedAt: now.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' }),
  };
  ordered.forEach((r, i) => { const { _effective, ...pub } = r; out[`r${i + 1}`] = pub; });
  for (let i = ordered.length; i < 5; i++) out[`r${i + 1}`] = { line: '', destination: '–', time: '', delayText: '', countdown: '', leaveNow: false, countdownColor: '#FFFFFF', indicatorText: '', indicatorColor: '#FFFFFF', indicatorBlink: false };
  return out;
}
module.exports = { fetchDepartures, toDisplay, WALK_MINUTES, LEAVE_MINUTES };
