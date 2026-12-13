# PostAuto Alexa Widget

A live Swiss public-transport departure board as an Alexa widget for the
Echo Show 15, styled like a PostAuto station display: yellow header,
dark-blue board, line badges, horizontal dividers.

It shows the next 5 departures from your stop in chronological order,
with countdown, delay warning (⚠ +x Min) and a walking indicator:

- **● entspannt** (green) — more than 20 minutes left
- **● jetzt los** (yellow, blinking) — 12–20 minutes: time to leave
- **● zu spät** (red) — under 12 minutes: you won't make it walking

Thresholds are configurable (`WALK_MINUTES`, `LEAVE_MINUTES`).

Data comes from the free [transport.opendata.ch](https://transport.opendata.ch)
API — no API key needed. Note that this API occasionally returns HTTP 504;
the client retries three times, and the 5-minute refresh cycle covers the rest.

## How it works

```
EventBridge Scheduler (every 5 min, payload {"job":"postauto"})
  -> AWS Lambda: fetchDepartures() + toDisplay()   (lambda/transport.js)
  -> Alexa Data Store push                          (lambda/push.js)
  -> APL widget on the Echo Show home screen        (widget/)
```

The widget can live inside an existing skill (that is how it runs in
production, sharing one Lambda with a solar widget) or in its own skill.

## Setup

1. **Find your stop ID**: `https://transport.opendata.ch/v1/locations?query=<your stop>`
2. **Alexa Developer Console**: in your skill, enable APL + Data Store,
   create a widget from a Text List template, paste
   `widget/widget-document.json` as the APL document and
   `widget/widget-datasource.json` as the data source. Build the skill.
3. **Lambda** (Node.js 20+): add `lambda/transport.js` and `lambda/push.js`
   next to your `index.js`, and add a handler branch:

   ```js
   const { fetchDepartures, toDisplay } = require('./transport');
   const { pushPostAuto } = require('./push');

   exports.handler = async (event) => {
     if (event && event.job === 'postauto') {
       const display = toDisplay(await fetchDepartures());
       await pushPostAuto(process.env.ALEXA_USER_ID, display);
       return { ok: true, updatedAt: display.updatedAt };
     }
     // ... your existing skill handler
   };
   ```

4. **Environment variables** on the Lambda:
   - `STATION_ID` — your stop ID from step 1
   - `STATION_NAME` — heading shown on the widget, e.g. `Bern, Bahnhof`
   - `ALEXA_CLIENT_ID`, `ALEXA_CLIENT_SECRET` — from the Developer Console
     (skill → Permissions / LWA credentials), never commit these
   - `ALEXA_USER_ID` — your Alexa user ID (log it once from a skill request)
   - optional: `ALEXA_API_ENDPOINT` (default `https://api.eu.amazonalexa.com`),
     `WALK_MINUTES` (default 12), `LEAVE_MINUTES` (default 20)
5. **Test** with event `{"job":"postauto"}` — expect `{"ok":true,"updatedAt":"..."}`.
6. **Install** the widget once via Developer Console → Install / Send to
   Device (sending again creates duplicate copies on the Echo).
7. **EventBridge Scheduler**: recurring rate of 5 minutes, target your
   Lambda, payload `{"job":"postauto"}`, with a new execution role.

## Lessons learned (Echo Show 15, Dec 2026)

- APL `Container` background colors do not render in widgets — use `Frame`.
- APL `spacing` is ignored in the console preview; use explicit layout.
- Each blinking animation needs its own sequencer, otherwise a tap on the
  widget stops the MAIN sequencer and the animation dies.
- The console preview needs a `payload.*` fallback next to the Data Store
  binding, or it stays blank.
- "Send to Device" adds a copy every time instead of replacing.

## Disclaimer

Private hobby project, not affiliated with PostAuto Schweiz AG or SBB.
The header is a text recreation, no official logo is included.
Departure data: transport.opendata.ch.

## License

MIT — see [LICENSE](LICENSE).
