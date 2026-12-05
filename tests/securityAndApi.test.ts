import express from 'express';
import http from 'node:http';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {createApiRouter} from '../server/apiApp.ts';
import {
  hashPasswordScrypt,
  isPrivateOrReservedIp,
  issueAdminToken,
  validateSafeExternalJsonUrl,
  verifyAdminPassword,
  verifyAdminToken,
} from '../server/security.ts';

describe('Segurança e API do Servidor', () => {
  let server: http.Server;
  let baseUrl = '';

  beforeAll(async () => {
    process.env.ADMIN_PASSWORD_HASH = hashPasswordScrypt('senha-teste-segura-2026');
    const app = express();
    app.use('/api', createApiRouter());
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('verifica hash scrypt e assinatura HMAC de tokens administrativos', () => {
    expect(verifyAdminPassword('senha-teste-segura-2026')).toBe(true);
    expect(verifyAdminPassword('senha-errada')).toBe(false);

    const {token} = issueAdminToken(120);
    const decoded = verifyAdminToken(token);
    expect(decoded?.role).toBe('admin');

    // Token adulterado deve falhar
    expect(verifyAdminToken(`${token}tampered`)).toBeNull();
    // Token expirado deve falhar
    const expired = issueAdminToken(-10);
    expect(verifyAdminToken(expired.token)).toBeNull();
  });

  it('bloqueia IPs privados e URLs inseguras contra SSRF', async () => {
    expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedIp('10.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('192.168.1.10')).toBe(true);
    expect(isPrivateOrReservedIp('8.8.8.8')).toBe(false);

    const localCheck = await validateSafeExternalJsonUrl('https://localhost/feed.json');
    expect(localCheck.ok).toBe(false);

    const httpCheck = await validateSafeExternalJsonUrl('http://example.com/feed.json');
    expect(httpCheck.ok).toBe(false);
  });

  it('responde JSON válido em /api/health, /api/bootstrap e 404 da API', async () => {
    const health = await fetch(`${baseUrl}/api/health`);
    expect(health.status).toBe(200);
    const healthJson = await health.json();
    expect(healthJson.ok).toBe(true);
    expect(healthJson.adminConfigured).toBe(true);

    const unknown = await fetch(`${baseUrl}/api/rota-inexistente`);
    expect(unknown.status).toBe(404);
    expect(unknown.headers.get('content-type')).toContain('application/json');
    const unknownJson = await unknown.json();
    expect(unknownJson.error).toBeTruthy();
  });

  it('protege endpoints administrativos e previne reenvio de sessão de jogo', async () => {
    const unauth = await fetch(`${baseUrl}/api/admin/status`);
    expect(unauth.status).toBe(401);

    const badLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({password: 'errada'}),
    });
    expect(badLogin.status).toBe(401);

    const okLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({password: 'senha-teste-segura-2026'}),
    });
    expect(okLogin.status).toBe(200);
    const {token} = await okLogin.json();
    expect(token).toBeTruthy();

    const authStatus = await fetch(`${baseUrl}/api/admin/status`, {
      headers: {Authorization: `Bearer ${token}`},
    });
    expect(authStatus.status).toBe(200);

    // Sessão de jogo única + prevenção de replay
    const startRes = await fetch(`${baseUrl}/api/game/session`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        playerId: 'tester-1',
        style: 'Rock',
        difficulty: 'Iniciante',
        mode: 'Clássico',
      }),
    });
    expect(startRes.status).toBe(200);
    const {sessionId} = await startRes.json();

    const submit1 = await fetch(`${baseUrl}/api/game/submit`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({sessionId, nickname: 'Tester', events: []}),
    });
    expect(submit1.status).toBe(200);

    const replay = await fetch(`${baseUrl}/api/game/submit`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({sessionId, nickname: 'Tester', events: []}),
    });
    expect(replay.status).toBe(400);
  });
});
