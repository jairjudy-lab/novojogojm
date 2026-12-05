import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : EPHEMERAL_SECRET;
}

export function isAdminConfigured(): boolean {
  const hash = process.env.ADMIN_PASSWORD_HASH?.trim();
  const plain = process.env.ADMIN_PASSWORD?.trim();
  return Boolean((hash && hash.length > 0) || (plain && plain.length > 0));
}

export function hashPasswordScrypt(password: string, salt?: string): string {
  const useSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, useSalt, 64).toString('hex');
  return `${useSalt}:${derived}`;
}

export function verifyAdminPassword(candidate: string): boolean {
  if (!candidate || typeof candidate !== 'string') return false;
  const configuredHash = process.env.ADMIN_PASSWORD_HASH?.trim();
  if (configuredHash) {
    const parts = configuredHash.split(':');
    if (parts.length !== 2) return false;
    const [salt, expectedHex] = parts;
    const actualBuf = crypto.scryptSync(candidate, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (actualBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  }

  const configuredPlain = process.env.ADMIN_PASSWORD?.trim();
  if (!configuredPlain) return false;
  const salt = crypto.randomBytes(16).toString('hex');
  const expectedBuf = crypto.scryptSync(configuredPlain, salt, 64);
  const actualBuf = crypto.scryptSync(candidate, salt, 64);
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export interface AdminTokenPayload {
  role: 'admin';
  iat: number;
  exp: number;
  jti: string;
}

export function issueAdminToken(ttlSeconds = 60 * 60 * 4): {token: string; expiresAt: string} {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: AdminTokenPayload = {
    role: 'admin',
    iat: nowSec,
    exp: nowSec + ttlSeconds,
    jti: crypto.randomUUID(),
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(body).digest('base64url');
  return {
    token: `${body}.${sig}`,
    expiresAt: new Date(payload.exp * 1000).toISOString(),
  };
}

export function verifyAdminToken(token: string | undefined): AdminTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', getSigningSecret()).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as AdminTokenPayload;
    if (parsed.role !== 'admin' || typeof parsed.exp !== 'number') return null;
    if (Math.floor(Date.now() / 1000) >= parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function sanitizeText(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, maxLen);
}

export function isSafeMediaUrl(url: string, allowDataImage = true): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= 2_500_000;
  }
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeAudioDataUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (/^data:audio\/(wav|mpeg|mp3|ogg|webm);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= 4_500_000;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const octets = ip.split('.').map(Number);
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n))) return true;
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('::ffff:')) {
      return isPrivateOrReservedIp(normalized.slice('::ffff:'.length));
    }
    return false;
  }
  return true;
}

export async function validateSafeExternalJsonUrl(rawUrl: string): Promise<{ok: true; url: URL} | {ok: false; reason: string}> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return {ok: false, reason: 'URL inválida.'};
  }
  if (parsed.protocol !== 'https:') {
    return {ok: false, reason: 'Apenas URLs HTTPS são permitidas para importação de catálogo.'};
  }
  if (parsed.username || parsed.password) {
    return {ok: false, reason: 'Credenciais em URL não são permitidas.'};
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return {ok: false, reason: 'Host interno ou local bloqueado por segurança.'};
  }

  const allowedHostsEnv = process.env.CATALOG_ALLOWED_HOSTS?.trim();
  if (allowedHostsEnv) {
    const allowlist = allowedHostsEnv
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean);
    if (allowlist.length > 0 && !allowlist.includes(host)) {
      return {ok: false, reason: 'Domínio não autorizado na lista CATALOG_ALLOWED_HOSTS.'};
    }
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      return {ok: false, reason: 'Endereço IP privado ou reservado bloqueado.'};
    }
    return {ok: true, url: parsed};
  }

  try {
    const records = await dns.lookup(host, {all: true});
    if (!records.length) {
      return {ok: false, reason: 'Não foi possível resolver o domínio informado.'};
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return {ok: false, reason: 'O domínio resolve para faixa de IP privada ou reservada.'};
      }
    }
  } catch {
    return {ok: false, reason: 'Falha na verificação DNS do domínio informado.'};
  }

  return {ok: true, url: parsed};
}
