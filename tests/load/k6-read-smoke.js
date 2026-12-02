import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.API_BASE_URL || 'https://api.fc.dirzaaulia.com';
const SAMPLE_MATCH_ID = __ENV.SAMPLE_MATCH_ID || '401879255';

export const options = {
  vus: 5,
  duration: '30s',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};

export default function runSmokeProbe() {
  const healthRes = http.get(`${BASE_URL}/livez`);
  check(healthRes, {
    'livez status 200': (r) => r.status === 200,
  });

  const tacticsRes = http.get(`${BASE_URL}/v1/matches/${SAMPLE_MATCH_ID}/tactics`);
  check(tacticsRes, {
    'tactics status ok or not found': (r) => r.status === 200 || r.status === 404,
  });

  const pollRes = http.get(`${BASE_URL}/v1/matches/${SAMPLE_MATCH_ID}/poll`);
  check(pollRes, {
    'poll status ok': (r) => r.status === 200 || r.status === 404,
  });

  sleep(1);
}
