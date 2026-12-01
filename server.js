const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORT = Number(process.env.PORT || 3000);
const UPSTREAM = "https://ro-suceava.thoreb.com/thoreb-map/";
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, "public");
const PLATES_FILE = path.join(ROOT, "plates.json");

// Indices confirmed from the supplied THOREB config.js.php.
// No explicit registration-plate field was present in that mapping.
const IDX = { receivedAt: 0, ignition: 1, lat: 2, lng: 3, lineName: 4,
             lineNumber: 5, speed: 7, bearing: 124 };

function readPlates() {
  try { return JSON.parse(fs.readFileSync(PLATES_FILE, "utf8")); }
  catch { return {}; }
}
function send(res, status, data, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store",
    "access-control-allow-origin": "*" });
  res.end(type.startsWith("application/json") ? JSON.stringify(data) : data);
}
async function upstreamPost(file, fields = {}) {
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(fields)) body.set(k, String(v));
  const response = await fetch(new URL(file, UPSTREAM), {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
               "accept": "application/json, text/javascript, */*; q=0.01",
               "user-agent": "AutobuzeSV-Independent-Dashboard/1.0" },
    body
  });
  if (!response.ok) throw new Error(`THOREB returned HTTP ${response.status}`);
  return response.json();
}
function normalize(data, vehicleList = {}) {
  const plates = readPlates();
  return Object.entries(data || {}).map(([id, row]) => {
    const lat = Number(row?.[IDX.lat]);
    const lng = Number(row?.[IDX.lng]);
    const speed = Number(row?.[IDX.speed]);
    const bearing = Number(row?.[IDX.bearing]);
    return {
      id,
      // Plates must be explicitly mapped/verified. The THOREB vehicle key is
      // not assumed to be a registration plate.
      plate: plates[id] || null,
      fleetId: id,
      line: row?.[IDX.lineName] || row?.[IDX.lineNumber] || null,
      lineNumber: row?.[IDX.lineNumber] || null,
      latitude: Number.isFinite(lat) && lat !== 0 ? lat : null,
      longitude: Number.isFinite(lng) && lng !== 0 ? lng : null,
      speed: Number.isFinite(speed) ? speed : null,
      bearing: Number.isFinite(bearing) ? bearing : null,
      ignition: row?.[IDX.ignition] || "unknown",
      receivedAt: row?.[IDX.receivedAt] || null,
      metadata: vehicleList?.[id] || {}
    };
  });
}
async function getInitial() {
  const [vehicles, list] = await Promise.all([
    upstreamPost("xhr_init_vehicles_data.php"),
    upstreamPost("xhr_init_vehicles_list.php")
  ]);
  return normalize(vehicles, list);
}
async function getRefresh() {
  const data = await upstreamPost("xhr_update.php", {
    vehicle: "",
    showinactivewarnings: "0",
    sortwarningsby: "",
    updateWarnings: "false"
  });
  return normalize(data);
}
function contentType(file) {
  return ({".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",
    ".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",
    ".svg":"image/svg+xml"}[path.extname(file)] || "application/octet-stream");
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  try {
    if (req.method === "OPTIONS") {
      res.writeHead(204, {"access-control-allow-origin":"*",
        "access-control-allow-methods":"GET,POST,OPTIONS",
        "access-control-allow-headers":"content-type"}); return res.end();
    }
    if (url.pathname === "/api/vehicles" && req.method === "GET") {
      const vehicles = await getInitial();
      return send(res, 200, {vehicles, source:"THOREB", refreshedAt:new Date().toISOString()});
    }
    if (url.pathname === "/api/refresh" && req.method === "POST") {
      const vehicles = await getRefresh();
      return send(res, 200, {vehicles, source:"THOREB", refreshedAt:new Date().toISOString()});
    }
    if (url.pathname === "/api/health") {
      return send(res, 200, {ok:true, provider:"THOREB", plateMappingFile:"plates.json"});
    }
    const requested = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname.slice(1));
    const file = path.resolve(PUBLIC, requested);
    if (!file.startsWith(PUBLIC + path.sep) && file !== path.join(PUBLIC, "index.html"))
      return send(res, 403, {error:"Forbidden"});
    fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, "Not found", "text/plain; charset=utf-8");
      send(res, 200, data, contentType(file));
    });
  } catch (error) {
    send(res, 502, {error:"Unable to retrieve vehicle data from THOREB",
      detail:error.message,
      hint:"Check upstream availability, access permissions and the request schema."});
  }
});
server.listen(PORT, () => console.log(`Dashboard running at http://localhost:${PORT}`));
