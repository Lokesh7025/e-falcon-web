# E-Falcon website

Showcase, investor pitch and owner portal for the E-Falcon electric BAJA (eBAJA 2027, Anna University).

- `index.html`: scroll story with the team's 3D model (rolls in, callouts, X-ray powertrain), spec sheet, variants, business case, service network, the ask, enquiry form.
- `owners.html`: owner portal. Sign in by VIN and phone, vehicle record (VIN, serial, motor and battery numbers, age, odometer), service gauges, live slot booking, warranty, history, manual and FAQ, and the RAKSH assistant (only on this page).

## Run it

```powershell
npm install
npm run dev
```

Open http://localhost:5173. Demo owner: click **Use the demo vehicle** on the portal (VIN `MA9EF27A1TN000427`, phone `9840000427`). **Reset demo data** under the sign-in form restores the seed.

## RAKSH (AI assistant)

RAKSH runs in two modes and switches automatically:

| Mode | When | How |
| --- | --- | --- |
| Live AI | `GROQ_API_KEY` is set and Groq answers | `/api/raksh` calls Groq (default `openai/gpt-oss-120b`; if it is rate-limited or missing, the next model your key can use, such as `openai/gpt-oss-20b`). The model calls tools (check warranty, find slots, book, reschedule, cancel, hand over) that run in the browser against the owner's record. |
| Offline | No key, no internet, or rate-limited | Rule-based answers from the same knowledge base and tools. English only. Good for the pit with no network. |

Safety messages (smoke, fire, swelling, sparks) never wait for a model: RAKSH shows the safety steps and opens a safety ticket immediately.

To enable live mode, copy `.env.example` to `.env` and paste a free key from https://console.groq.com/keys, then restart `npm run dev`. The key stays on the server and never reaches the browser.

Knowledge base: `src/data/knowledge.js` (troubleshooting guides, warranty, maintenance, FAQ). Tools: `src/owners/tools.js`. Server: `server/raksh-core.js`.

## Deploy

Every push to `main` publishes to https://e-falcon-web.vercel.app automatically, usually within a minute. This works for all collaborators because the repo is public (Vercel's free plan blocks collaborators' commits on private repos). Pushes to other branches get their own preview link and do not touch the live site.

If a push does not show up, check the Deployments tab of the `e-falcon-web` project in Vercel. `GROQ_API_KEY` is set there under Project Settings > Environment Variables; never commit it.

## Edit the numbers

Every figure on the site lives in `src/config.js`. Each one is tagged:

- `TEAM`: from the team (0 to 40 km/h in 2 s, 45° gradeability, 2 t towing, 100 kg payload).
- `CAD`: read from the Blender assembly (wheelbase 1,280 mm, track 1,248 / 1,220 mm, Carlisle AT489 tyres, AFCO and Fox shocks, KBX brakes, 5 kW controller).
- `PLACEHOLDER`: realistic stand-ins that **must be confirmed before the pitch**: price, motor, battery, range, top speed, kerb weight, variant prices and shares, market sizes, ramp, channel split, unit economics, the ask, warranty terms, contact numbers, RAKSH running cost.

## The 3D model

`public/models/efalcon.glb` (2.1 MB, Draco) is generated from `livery_design.blend` by `tools/export_glb.py`. It drops the studio props and PCBs, removes duplicates and tiny hardware, decimates 3.9M polygons to about 400k triangles, groups each wheel so it spins, paints the roll cage red and the panels black, and adds anchor points for the callouts. The livery PNGs referenced in the .blend were not on disk, so the panels use a plain black finish. To regenerate after a CAD change:

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" -b ..\livery_design.blend --python tools\export_glb.py -- public\models\efalcon.glb
```

## Structure

```
index.html, owners.html       pages
src/config.js                 all site data
src/home.js                   scroll story and pitch sections (GSAP, ScrollTrigger, Lenis)
src/lib/viewer.js             three.js stage (model, lights, wheels, anchors)
src/lib/ui.js                 nav, shutter transition, odometer counters, dimension rules
src/owners/*                  portal, store (localStorage), RAKSH chat, tools, offline mode
src/styles/*                  design tokens and page styles
api/raksh.js, server/         Groq proxy (Vercel function and dev middleware)
tools/export_glb.py           Blender to web model pipeline
```

Motion respects `prefers-reduced-motion`: the story becomes a static model with the chapters stacked.
