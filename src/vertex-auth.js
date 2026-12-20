import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Minimal service-account OAuth2 for Vertex AI: hand-signed RS256 JWT
// exchanged at oauth2.googleapis.com/token. No extra dependencies.
// The SA key file is read from disk only; its contents are never logged.
let cached = null; // { token, expiresAt, projectId }

function loadSa(path) {
  const sa = JSON.parse(process.env.VERTEX_SA_JSON || readFileSync(path, 'utf8'));
  if (!sa.client_email || !sa.private_key) throw new Error('vertex SA key file missing client_email/private_key');
  return sa;
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');

export async function vertexAccessToken(saPath) {
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached;
  const sa = loadSa(saPath);
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(JSON.stringify({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/cloud-platform',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now, exp: now + 3600,
  }));
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${claims}`);
  const jwt = `${header}.${claims}.${signer.sign(sa.private_key, 'base64url')}`;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', signal: AbortSignal.timeout(4500),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  if (!res.ok) throw new Error(`vertex oauth ${res.status}: ${await res.text()}`);
  const data = await res.json();
  cached = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
    projectId: sa.project_id,
  };
  return cached;
}
