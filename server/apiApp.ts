import crypto from 'node:crypto';
import express, {type NextFunction, type Request, type Response} from 'express';
import {z} from 'zod';
import {generateOriginalChart} from '../src/engine/charts.ts';
import {computeMaxTheoreticalScore, evaluateEventSequence} from '../src/engine/scoring.ts';
import type {DifficultyLevel, MusicStyle, RhythmMode} from '../src/types/domain.ts';
import {
  isAdminConfigured,
  isSafeAudioDataUrl,
  isSafeMediaUrl,
  issueAdminToken,
  sanitizeText,
  validateSafeExternalJsonUrl,
  verifyAdminPassword,
  verifyAdminToken,
} from './security.ts';
import {dataStore} from './store.ts';

const startSessionSchema = z.object({
  playerId: z.string().min(3).max(80),
  style: z.enum(['Rock', 'Metal', 'Blues', 'Jazz', 'Funk', 'Samba', 'Pop']),
  difficulty: z.enum(['Iniciante', 'Intermediário', 'Avançado', 'Profissional', 'Lenda']),
  mode: z.enum(['Clássico', 'Treinamento', 'Desafio de Viradas', 'Resistência', 'Batalha Rítmica']),
  championshipId: z.string().max(80).optional(),
});

const submitScoreSchema = z.object({
  sessionId: z.string().min(8).max(100),
  nickname: z.string().min(2).max(40),
  events: z
    .array(
      z.object({
        noteId: z.string().min(1).max(80),
        deltaMs: z.number().finite().min(-1000).max(1000),
      }),
    )
    .max(2500),
});

const productSchema = z.object({
  id: z.string().min(1).max(80),
  category: z.enum([
    'Baterias acústicas',
    'Baterias eletrônicas',
    'Caixas',
    'Pratos',
    'Ferragens',
    'Peles',
    'Acessórios',
    'Baterias vintage e raridades',
  ]),
  brand: z.string().min(1).max(80),
  model: z.string().min(1).max(120),
  description: z.string().min(1).max(1500),
  specs: z.string().max(1500).default(''),
  price: z.number().nonnegative().max(1_000_000).optional(),
  priceLabel: z.string().max(80).optional(),
  condition: z.enum(['Novo', 'Seminovo', 'Vintage / Colecionador']),
  availability: z.enum(['Disponível', 'Sob Consulta', 'Vendido / Reservado']),
  commercialUrl: z.string().max(500).optional(),
  whatsappNumber: z.string().max(40).optional(),
  imageUrls: z.array(z.string().max(2_500_000)).max(6).default([]),
  featured: z.boolean().default(false),
  collectionItemId: z.string().max(80).optional(),
});

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!isAdminConfigured()) {
    res.status(503).json({
      error: 'Painel administrativo bloqueado: credenciais administrativas não configuradas no servidor.',
    });
    return;
  }
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({error: 'Sessão administrativa ausente, inválida ou expirada.'});
    return;
  }
  next();
}

export function createApiRouter() {
  const router = express.Router();
  router.use(express.json({limit: '4mb'}));
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    next();
  });

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      serverTime: new Date().toISOString(),
      dbConfigured: dataStore.isDbConfigured(),
      adminConfigured: isAdminConfigured(),
      environment: process.env.NODE_ENV || 'development',
    });
  });

  router.get('/bootstrap', async (_req, res, next) => {
    try {
      const content = await dataStore.getBootstrapContent();
      const championships = await dataStore.listChampionships();
      res.json({
        dbConfigured: dataStore.isDbConfigured(),
        serverTime: new Date().toISOString(),
        ...content,
        championships,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/rankings', async (req, res, next) => {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const championshipId = typeof req.query.championshipId === 'string' ? req.query.championshipId : undefined;
      const items = await dataStore.listRankings(category, championshipId);
      res.json({
        dbConfigured: dataStore.isDbConfigured(),
        items,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/championships', async (_req, res, next) => {
    try {
      const items = await dataStore.listChampionships();
      res.json({
        dbConfigured: dataStore.isDbConfigured(),
        serverTime: new Date().toISOString(),
        items,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/game/session', async (req, res, next) => {
    try {
      const ip = getClientIp(req);
      const allowed = await dataStore.checkRateLimit(`session:${ip}`, 30, 60_000);
      if (!allowed) {
        res.status(429).json({error: 'Muitas solicitações de sessão. Aguarde alguns instantes.'});
        return;
      }

      const parsed = startSessionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({error: 'Parâmetros inválidos para iniciar sessão.'});
        return;
      }

      const {playerId, style, difficulty, mode, championshipId} = parsed.data;
      if (championshipId && !dataStore.isDbConfigured()) {
        res.status(503).json({
          error: 'Campeonatos oficiais exigem banco de dados persistente conectado.',
        });
        return;
      }

      if (championshipId) {
        const champs = await dataStore.listChampionships();
        const target = champs.find((c) => c.id === championshipId);
        if (!target || target.status !== 'Ativo') {
          res.status(400).json({error: 'Campeonato indisponível ou fora do período oficial.'});
          return;
        }
      }

      const chart = generateOriginalChart(style as MusicStyle, difficulty as DifficultyLevel, mode as RhythmMode);
      const fillCount = chart.notes.filter((n) => n.isFill).length;
      const maxTheoreticalScore = computeMaxTheoreticalScore(chart.notes.length, fillCount);
      const sessionId = crypto.randomUUID();
      const now = Date.now();
      const expiresAt = new Date(now + (chart.durationSec + 180) * 1000).toISOString();

      await dataStore.createGameSession({
        id: sessionId,
        playerId: sanitizeText(playerId, 80),
        mode,
        chartId: chart.id,
        difficulty,
        style,
        championshipId,
        maxTheoreticalScore,
        startedAt: new Date(now).toISOString(),
        expiresAt,
      });

      res.json({
        sessionId,
        expiresAt,
        serverTime: new Date(now).toISOString(),
        maxTheoreticalScore,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/game/submit', async (req, res, next) => {
    try {
      const ip = getClientIp(req);
      const allowed = await dataStore.checkRateLimit(`submit:${ip}`, 20, 60_000);
      if (!allowed) {
        res.status(429).json({error: 'Limite de envios atingido temporariamente.'});
        return;
      }

      const parsed = submitScoreSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({error: 'Dados da partida inválidos.'});
        return;
      }

      const {sessionId, nickname, events} = parsed.data;
      const consumed = await dataStore.consumeGameSession(sessionId);
      if (!consumed.ok) {
        res.status(400).json({error: consumed.reason});
        return;
      }

      const session = consumed.session;
      const chart = generateOriginalChart(
        session.style as MusicStyle,
        session.difficulty as DifficultyLevel,
        session.mode as RhythmMode,
      );

      const evaluation = evaluateEventSequence(chart, events);
      if (!evaluation.valid || !evaluation.result) {
        res.status(400).json({error: evaluation.reason || 'Falha na validação da sequência de notas.'});
        return;
      }

      if (evaluation.result.score > session.maxTheoreticalScore) {
        res.status(400).json({error: 'Pontuação excede o limite matemático da partitura.'});
        return;
      }

      const cleanNick = sanitizeText(nickname, 32) || 'Baterista';
      let persistedOnline = false;
      if (dataStore.isDbConfigured()) {
        const inserted = await dataStore.insertRanking({
          playerId: session.playerId,
          nickname: cleanNick,
          category: session.championshipId ? 'championship' : 'rhythm',
          mode: session.mode,
          difficulty: session.difficulty,
          score: evaluation.result.score,
          accuracy: evaluation.result.accuracy,
          maxCombo: evaluation.result.maxCombo,
          championshipId: session.championshipId,
          validated: true,
          source: session.championshipId ? 'championship' : 'online',
        });
        persistedOnline = Boolean(inserted);
      }

      res.json({
        validated: true,
        persistedOnline,
        result: evaluation.result,
      });
    } catch (err) {
      next(err);
    }
  });

  // Admin Authentication
  router.post('/admin/login', async (req, res) => {
    const ip = getClientIp(req);
    const allowed = await dataStore.checkRateLimit(`admin-login:${ip}`, 8, 10 * 60_000);
    if (!allowed) {
      res.status(429).json({error: 'Muitas tentativas de login. Tente novamente mais tarde.'});
      return;
    }

    if (!isAdminConfigured()) {
      res.status(503).json({
        error: 'Painel administrativo bloqueado: defina ADMIN_PASSWORD ou ADMIN_PASSWORD_HASH nas variáveis de ambiente do servidor.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!verifyAdminPassword(password)) {
      res.status(401).json({error: 'Credencial administrativa inválida.'});
      return;
    }

    const {token, expiresAt} = issueAdminToken();
    await dataStore.recordAuditLog('LOGIN', 'admin', 'Sessão administrativa autenticada');
    res.json({token, expiresAt});
  });

  router.get('/admin/status', requireAdmin, async (_req, res, next) => {
    try {
      const logs = await dataStore.getAuditLogs();
      res.json({
        ok: true,
        dbConfigured: dataStore.isDbConfigured(),
        serverTime: new Date().toISOString(),
        auditLogs: logs,
      });
    } catch (err) {
      next(err);
    }
  });

  router.put('/admin/settings', requireAdmin, async (req, res, next) => {
    try {
      if (!dataStore.isDbConfigured()) {
        res.status(503).json({
          savedToServer: false,
          error: 'Banco de dados externo não configurado. Alteração mantida apenas localmente.',
        });
        return;
      }
      const body = req.body || {};
      const logoUrl = typeof body.logoUrl === 'string' && body.logoUrl ? body.logoUrl : undefined;
      if (logoUrl && !isSafeMediaUrl(logoUrl, true)) {
        res.status(400).json({error: 'Formato ou origem de logomarca inválido.'});
        return;
      }
      const customSamples: Record<string, string> = {};
      if (body.customSamples && typeof body.customSamples === 'object') {
        for (const [piece, val] of Object.entries(body.customSamples as Record<string, unknown>)) {
          if (typeof val === 'string' && isSafeAudioDataUrl(val)) {
            customSamples[sanitizeText(piece, 32)] = val;
          }
        }
      }
      const safeSettings = {
        companyName: sanitizeText(body.companyName, 80) || 'JM DRUMS ABC',
        slogan: sanitizeText(body.slogan, 140) || 'TOQUE. EVOLUA. TORNE-SE UMA LENDA.',
        logoUrl,
        accentColor: /^#[0-9a-fA-F]{6}$/.test(String(body.accentColor)) ? String(body.accentColor) : '#d4af37',
        showroomIntro: sanitizeText(body.showroomIntro, 1500),
        address: sanitizeText(body.address, 240) || undefined,
        hours: sanitizeText(body.hours, 180) || undefined,
        whatsapp: sanitizeText(body.whatsapp, 40) || undefined,
        instagram: sanitizeText(body.instagram, 160) || undefined,
        googleMapsUrl:
          typeof body.googleMapsUrl === 'string' && isSafeMediaUrl(body.googleMapsUrl, false)
            ? body.googleMapsUrl.trim()
            : undefined,
        externalCatalogUrl:
          typeof body.externalCatalogUrl === 'string' && isSafeMediaUrl(body.externalCatalogUrl, false)
            ? body.externalCatalogUrl.trim()
            : undefined,
        virtualTour360Url:
          typeof body.virtualTour360Url === 'string' && isSafeMediaUrl(body.virtualTour360Url, false)
            ? body.virtualTour360Url.trim()
            : undefined,
        showroomPhotos: Array.isArray(body.showroomPhotos)
          ? (body.showroomPhotos as string[]).filter((u) => isSafeMediaUrl(u, true)).slice(0, 12)
          : [],
        showroomVideos: Array.isArray(body.showroomVideos)
          ? (body.showroomVideos as string[]).filter((u) => isSafeMediaUrl(u, false)).slice(0, 6)
          : [],
        customSamples,
      };

      const saved = await dataStore.saveSettings(safeSettings);
      res.json(saved);
    } catch (err) {
      next(err);
    }
  });

  router.post('/admin/products', requireAdmin, async (req, res, next) => {
    try {
      if (!dataStore.isDbConfigured()) {
        res.status(503).json({savedToServer: false, error: 'Banco de dados não configurado.'});
        return;
      }
      const parsed = productSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({error: 'Dados do produto inválidos.'});
        return;
      }
      const p = parsed.data;
      const cleanImages = p.imageUrls.filter((u) => isSafeMediaUrl(u, true));
      await dataStore.upsertProduct({
        ...p,
        brand: sanitizeText(p.brand, 80),
        model: sanitizeText(p.model, 120),
        description: sanitizeText(p.description, 1500),
        specs: sanitizeText(p.specs, 1500),
        commercialUrl: p.commercialUrl && isSafeMediaUrl(p.commercialUrl, false) ? p.commercialUrl : undefined,
        imageUrls: cleanImages,
      });
      res.json({savedToServer: true});
    } catch (err) {
      next(err);
    }
  });

  router.delete('/admin/products/:id', requireAdmin, async (req, res, next) => {
    try {
      if (!dataStore.isDbConfigured()) {
        res.status(503).json({savedToServer: false, error: 'Banco de dados não configurado.'});
        return;
      }
      await dataStore.deleteProduct(String(req.params.id));
      res.json({savedToServer: true});
    } catch (err) {
      next(err);
    }
  });

  router.post('/admin/import-feed', requireAdmin, async (req, res, next) => {
    try {
      const ip = getClientIp(req);
      const allowed = await dataStore.checkRateLimit(`import-feed:${ip}`, 10, 10 * 60_000);
      if (!allowed) {
        res.status(429).json({error: 'Limite de importação de feeds atingido.'});
        return;
      }

      const feedUrl = typeof req.body?.url === 'string' ? req.body.url : '';
      const check = await validateSafeExternalJsonUrl(feedUrl);
      if (!check.ok) {
        res.status(400).json({error: check.reason});
        return;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      let response: globalThis.Response;
      try {
        response = await fetch(check.url.toString(), {
          method: 'GET',
          redirect: 'error',
          signal: controller.signal,
          headers: {Accept: 'application/json'},
        });
      } finally {
        clearTimeout(timeout);
      }

      if (!response.ok) {
        res.status(502).json({error: `O servidor externo respondeu com status ${response.status}.`});
        return;
      }

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.toLowerCase().includes('application/json')) {
        res.status(400).json({error: 'O destino não retornou JSON válido (páginas HTML são rejeitadas).'});
        return;
      }

      const rawText = await response.text();
      if (rawText.length > 2_000_000) {
        res.status(413).json({error: 'Feed JSON excede o tamanho máximo permitido (2 MB).'});
        return;
      }
      if (/^\s*</.test(rawText)) {
        res.status(400).json({error: 'Conteúdo HTML detectado no lugar de feed JSON.'});
        return;
      }

      let jsonBody: unknown;
      try {
        jsonBody = JSON.parse(rawText);
      } catch {
        res.status(400).json({error: 'JSON malformado no feed externo.'});
        return;
      }

      const rawList = Array.isArray(jsonBody)
        ? jsonBody
        : typeof jsonBody === 'object' && jsonBody && Array.isArray((jsonBody as {products?: unknown[]}).products)
          ? (jsonBody as {products: unknown[]}).products
          : null;

      if (!rawList) {
        res.status(400).json({error: 'Formato de feed inválido: esperado array ou { products: [] }.'});
        return;
      }

      const validatedProducts = [];
      for (const entry of rawList.slice(0, 100)) {
        const parsed = productSchema.safeParse(entry);
        if (parsed.success) {
          validatedProducts.push({
            ...parsed.data,
            brand: sanitizeText(parsed.data.brand, 80),
            model: sanitizeText(parsed.data.model, 120),
            description: sanitizeText(parsed.data.description, 1500),
            specs: sanitizeText(parsed.data.specs, 1500),
            imageUrls: parsed.data.imageUrls.filter((u) => isSafeMediaUrl(u, false)),
          });
        }
      }

      if (dataStore.isDbConfigured()) {
        for (const prod of validatedProducts) {
          await dataStore.upsertProduct(prod);
        }
      }

      await dataStore.recordAuditLog('IMPORT_FEED', 'products', `Importados ${validatedProducts.length} itens via feed JSON`);
      res.json({
        importedCount: validatedProducts.length,
        savedToServer: dataStore.isDbConfigured(),
        products: validatedProducts,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/admin/championships', requireAdmin, async (req, res, next) => {
    try {
      if (!dataStore.isDbConfigured()) {
        res.status(503).json({savedToServer: false, error: 'Banco de dados não configurado.'});
        return;
      }
      const c = req.body;
      if (!c || typeof c.id !== 'string' || typeof c.name !== 'string') {
        res.status(400).json({error: 'Dados de campeonato inválidos.'});
        return;
      }
      await dataStore.upsertChampionship({
        id: sanitizeText(c.id, 80),
        name: sanitizeText(c.name, 120),
        description: sanitizeText(c.description, 800),
        rules: sanitizeText(c.rules, 1500),
        startsAt: String(c.startsAt),
        endsAt: String(c.endsAt),
        style: c.style,
        difficulty: c.difficulty,
        challengeScope: c.challengeScope || 'Semanal',
        scoringCriteria: sanitizeText(c.scoringCriteria, 400),
        prizeDescription: c.prizeAuthorized ? sanitizeText(c.prizeDescription, 300) : undefined,
        prizeAuthorized: Boolean(c.prizeAuthorized),
        status: c.status || 'Agendado',
        participantsCount: Number(c.participantsCount || 0),
      });
      res.json({savedToServer: true});
    } catch (err) {
      next(err);
    }
  });

  router.delete('/admin/championships/:id', requireAdmin, async (req, res, next) => {
    try {
      if (!dataStore.isDbConfigured()) {
        res.status(503).json({savedToServer: false, error: 'Banco de dados não configurado.'});
        return;
      }
      await dataStore.deleteChampionship(String(req.params.id));
      res.json({savedToServer: true});
    } catch (err) {
      next(err);
    }
  });

  router.delete('/admin/rankings/:id', requireAdmin, async (req, res, next) => {
    try {
      if (!dataStore.isDbConfigured()) {
        res.status(503).json({savedToServer: false, error: 'Banco de dados não configurado.'});
        return;
      }
      await dataStore.deleteRanking(String(req.params.id));
      res.json({savedToServer: true});
    } catch (err) {
      next(err);
    }
  });

  // Generic CRUD for JSON-backed admin content (collections, quiz_questions, guess_questions, campaigns, coupons, challenges)
  const ALLOWED_TABLES = new Set([
    'collections',
    'quiz_questions',
    'guess_questions',
    'campaigns',
    'coupons',
    'challenges',
  ]);

  router.post('/admin/content/:table', requireAdmin, async (req, res, next) => {
    try {
      const table = String(req.params.table);
      if (!ALLOWED_TABLES.has(table)) {
        res.status(404).json({error: 'Recurso desconhecido.'});
        return;
      }
      if (!dataStore.isDbConfigured()) {
        res.status(503).json({savedToServer: false, error: 'Banco de dados não configurado.'});
        return;
      }
      const item = req.body;
      if (!item || typeof item.id !== 'string') {
        res.status(400).json({error: 'Registro sem identificador.'});
        return;
      }
      await dataStore.upsertJsonItem(table, item);
      res.json({savedToServer: true});
    } catch (err) {
      next(err);
    }
  });

  router.delete('/admin/content/:table/:id', requireAdmin, async (req, res, next) => {
    try {
      const table = String(req.params.table);
      if (!ALLOWED_TABLES.has(table)) {
        res.status(404).json({error: 'Recurso desconhecido.'});
        return;
      }
      if (!dataStore.isDbConfigured()) {
        res.status(503).json({savedToServer: false, error: 'Banco de dados não configurado.'});
        return;
      }
      await dataStore.deleteJsonItem(table, String(req.params.id));
      res.json({savedToServer: true});
    } catch (err) {
      next(err);
    }
  });

  // Ensure unknown /api/* routes return JSON 404 (never masked by SPA HTML)
  router.use((_req, res) => {
    res.status(404).json({error: 'Endpoint da API não encontrado.'});
  });

  // API JSON Error Handler
  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Erro interno no servidor.';
    res.status(500).json({error: message});
  });

  return router;
}
