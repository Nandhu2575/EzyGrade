// Verifies Firebase Authentication ID tokens without a service account:
// the token is a JWT signed by Google, checked against Google's public keys.
import { createRemoteJWKSet, jwtVerify } from 'jose';

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let jwks = null;

export function createFirebaseVerifier(projectId) {
  if (!projectId) throw new Error('FIREBASE_PROJECT_ID is not set');
  return async function verify(token) {
    jwks ||= createRemoteJWKSet(new URL(JWKS_URL));
    const { payload } = await jwtVerify(token, jwks, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    });
    if (!payload.sub) throw new Error('Token has no subject');
    return {
      uid: payload.sub,
      email: (payload.email || '').toLowerCase(),
      name: payload.name || (payload.email ? payload.email.split('@')[0] : 'User'),
    };
  };
}
