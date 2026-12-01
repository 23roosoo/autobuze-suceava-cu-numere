# Autobuze Suceava — vehicle registration dashboard

A small Node.js application that displays tracked THOREB vehicles, their fleet identifiers,
GPS positions and verified registration plates.

## Important data limitation

The supplied THOREB frontend source confirms the following positional fields:
- 0 reception time
- 1 ignition/main switch
- 2 GPS latitude
- 3 GPS longitude
- 4 route name
- 5 route number
- 7 vehicle speed
- 124 GPS bearing

It does **not** identify a dedicated registration-plate field. The THOREB vehicle key
is therefore shown as the fleet ID, not automatically labelled as a license plate.

To show plates, populate `plates.json` with verified mappings:

```json
{
  "THOREB-VEHICLE-ID-1": "SV 00 ABC",
  "THOREB-VEHICLE-ID-2": "SV 00 XYZ"
}
```

Do not guess registration numbers.

## Run locally

Requires Node.js 18+.

```bash
npm start
```

Open http://localhost:3000

No npm dependencies are required. Leaflet is loaded from its public CDN.

## Upstream integration

The server currently attempts these POST endpoints:
- `xhr_init_vehicles_data.php`
- `xhr_init_vehicles_list.php`
- `xhr_update.php`

at `https://ro-suceava.thoreb.com/thoreb-map/`.

The update request parameters are based on the supplied THOREB `update.js`.
The initial endpoints are based on the supplied `init.js`.

**Before using this integration beyond personal testing, confirm that THOREB permits
automated third-party requests and redistribution of vehicle data.** The server may
receive an HTTP error if the provider requires a browser session, blocks automation,
changes its request schema, or restricts access. This project does not bypass such
controls or contain private credentials.

## API

- `GET /api/vehicles` — initial vehicle snapshot
- `POST /api/refresh` — request an update
- `GET /api/health` — local server health

## Notes

- The dashboard refreshes every five seconds rather than reproducing THOREB's 700ms
  browser polling loop.
- The app only plots vehicles with valid coordinates.
- Unmapped plates display as `Neconfirmat`.

## Publish on GitHub and deploy publicly

1. Create a new repository on GitHub (for example `autobuzesv-vehicle-plates`).
2. Upload the contents of this project folder to the repository. Do not upload `node_modules/` or `.env` files.
3. In Render, choose **New → Blueprint**, connect the GitHub repository, and deploy. The included `render.yaml` configures the Node web service.
4. Render will provide a public URL for the dashboard. Each push to the connected branch can trigger a redeploy.

The app needs a Node.js host; GitHub Pages cannot run its server-side THOREB requests. The free hosting plan may sleep when idle and take a little time to wake up. Check the THOREB provider's permission and access requirements before public deployment.
