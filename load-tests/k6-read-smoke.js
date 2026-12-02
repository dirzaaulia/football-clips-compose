import http from "k6/http";
import { check, sleep } from "k6";

const GATEWAY_BASE = __ENV.FC_GATEWAY_URL || "https://api.fc.dirzaaulia.com";
const EDGE_BASE = __ENV.FC_EDGE_URL || "https://edge.fc.dirzaaulia.com";

export const options = {
  stages: [
    { duration: "10s", target: 10 },
    { duration: "20s", target: 25 },
    { duration: "10s", target: 0 },
  ],
  thresholds: {
    http_req_duration: ["p(95)<400"],
    http_req_failed: ["rate<0.01"],
  },
};

export default function () {
  const livez = http.get(`${GATEWAY_BASE}/livez`);
  check(livez, { "livez 200": (r) => r.status === 200 });

  const readyz = http.get(`${GATEWAY_BASE}/readyz`);
  check(readyz, { "readyz 200": (r) => r.status === 200 });

  const offer = http.get(`${GATEWAY_BASE}/v1/affiliate/offer?country=US`);
  check(offer, {
    "offer 200": (r) => r.status === 200,
    "offer has destination_url": (r) => Boolean(r.json("destination_url")),
  });

  const matches = http.get(`${EDGE_BASE}/matches?select=id,status&limit=10`);
  check(matches, { "postgrest 200": (r) => r.status === 200 });

  sleep(0.5);
}
