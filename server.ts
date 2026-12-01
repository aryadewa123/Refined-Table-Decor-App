import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { AuthRequest, requireAuth } from './src/middleware/auth.ts';
import { getOrCreateUser } from './src/db/users.ts';
import {
  clearChatMessagesForUser,
  deleteCustomPropForUser,
  listChatMessagesForUid,
  listCustomPropsForUid,
  listShiftRecapsForUid,
  saveChatMessageForUser,
  upsertCustomPropForUser,
  upsertShiftRecapForUser,
} from './src/db/atelierRepo.ts';
import type {
  DecorTableRecord,
  EventDecorBrief,
  EventRundown,
  GeneratedDecorAssetSpec,
  GudangSlot,
  LookbookArrangement,
  MonthlyDealRecap,
  TeamCloserMember,
} from './src/types.ts';
import {
  getAtelierState,
  persistAtelierState,
  resolveGoogleRole,
  rotateAccessToken,
  sanitizeImageUrl,
  signSessionToken,
  VerifiedSessionPayload,
  verifyAccessGateToken,
  verifySessionToken,
} from './src/server/atelierStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BASE64_LENGTH = 10_000_000;
const ALLOWED_CHAT_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.1-flash-lite']);

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function resolveOptionalUser(req: express.Request) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.split('Bearer ')[1];
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return await getOrCreateUser(
      decoded.uid,
      decoded.email || '',
      decoded.name ?? null,
      decoded.picture ?? null
    );
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '12mb' }));

  app.get('/api/weather', async (req, res) => {
    try {
      const rawLat = Number(req.query.lat);
      const rawLon = Number(req.query.lon);
      const lat = Number.isFinite(rawLat) && rawLat >= -90 && rawLat <= 90 ? rawLat : 43.7696;
      const lon = Number.isFinite(rawLon) && rawLon >= -180 && rawLon <= 180 ? rawLon : 11.2558;
      const label =
        typeof req.query.label === 'string' && req.query.label.trim().length > 0
          ? req.query.label.trim().slice(0, 60)
          : 'Atelier Studio';

      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto`;
      const weatherRes = await fetch(url);
      if (!weatherRes.ok) {
        res.status(502).json({ error: 'Unable to fetch local weather forecast.' });
        return;
      }

      const payload = await weatherRes.json();
      const current = payload?.current;
      if (!current || typeof current.temperature_2m !== 'number') {
        res.status(502).json({ error: 'Weather service returned incomplete readings.' });
        return;
      }

      const tempC = Math.round(current.temperature_2m * 10) / 10;
      const humidity = Math.round(current.relative_humidity_2m ?? 60);
      const windKmh = Math.round(current.wind_speed_10m ?? 0);
      const code = Number(current.weather_code ?? 0);

      let condition = 'Clear';
      if (code >= 1 && code <= 3) condition = 'Partly Cloudy';
      else if (code === 45 || code === 48) condition = 'Misty';
      else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) condition = 'Rain';
      else if (code >= 71 && code <= 77) condition = 'Snow';
      else if (code >= 95) condition = 'Storm';

      let idealStorageC = '2–4°C';
      let idealHumidity = '85–90% RH';
      let guidance =
        'Hold Iceland poppies & ranunculus at 2–4°C; bring out to ambient staging 45 min before seating.';

      if (tempC >= 24) {
        idealStorageC = '2–3°C';
        guidance =
          'Warm ambient conditions—move conditioned stems straight into 2–3°C cold storage and refresh vase water before service.';
      } else if (tempC <= 4) {
        idealStorageC = '4–6°C';
        guidance =
          'Chilly exterior air—protect cosmos and roses from frost drafts near loading doors and keep cooler steady at 4–6°C.';
      } else if (humidity < 45) {
        idealStorageC = '2–4°C';
        idealHumidity = '88–92% RH';
        guidance =
          'Dry ambient air detected—mist poppy foliage lightly and keep cooler humidity elevated near 90% RH.';
      }

      res.json({
        locationLabel: label,
        tempC,
        humidity,
        windKmh,
        condition,
        weatherCode: code,
        idealStorageC,
        idealHumidity,
        guidance,
        fetchedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Weather fetch error:', err);
      res.status(500).json({ error: 'Unable to retrieve studio weather data.' });
    }
  });

  app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      const dbUser = await getOrCreateUser(
        user.uid,
        user.email || '',
        user.name ?? null,
        user.picture ?? null
      );
      res.json({
        user: {
          uid: dbUser.uid,
          email: dbUser.email,
          displayName: dbUser.displayName,
        },
      });
    } catch (err: any) {
      console.error('Auth sync error:', err);
      res.status(500).json({ error: err?.message || 'Failed to sync user profile.' });
    }
  });

  app.get('/api/recaps', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      await getOrCreateUser(user.uid, user.email || '', user.name ?? null, user.picture ?? null);
      const recaps = await listShiftRecapsForUid(user.uid);
      res.json({ recaps });
    } catch (err: any) {
      console.error('GET /api/recaps failed:', err);
      res.status(500).json({ error: err?.message || 'Failed to load shift recaps.' });
    }
  });

  app.put('/api/recaps/:recordKey', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      const dbUser = await getOrCreateUser(
        user.uid,
        user.email || '',
        user.name ?? null,
        user.picture ?? null
      );
      const recordKey = String(req.params.recordKey || '').slice(0, 64);
      const payload = req.body?.recap as DecorTableRecord | undefined;
      if (!recordKey || !payload || typeof payload.title !== 'string') {
        res.status(400).json({ error: 'Invalid shift recap payload.' });
        return;
      }
      const saved = await upsertShiftRecapForUser(dbUser.id, {
        ...payload,
        id: recordKey,
      });
      res.json({ recap: saved });
    } catch (err: any) {
      console.error('PUT /api/recaps failed:', err);
      res.status(500).json({ error: err?.message || 'Failed to save shift recap.' });
    }
  });

  app.get('/api/props', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      await getOrCreateUser(user.uid, user.email || '', user.name ?? null, user.picture ?? null);
      const props = await listCustomPropsForUid(user.uid);
      res.json({ props });
    } catch (err: any) {
      console.error('GET /api/props failed:', err);
      res.status(500).json({ error: err?.message || 'Failed to load custom table props.' });
    }
  });

  app.put('/api/props/:propKey', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      const dbUser = await getOrCreateUser(
        user.uid,
        user.email || '',
        user.name ?? null,
        user.picture ?? null
      );
      const propKey = String(req.params.propKey || '').slice(0, 64);
      const spec = req.body?.prop as GeneratedDecorAssetSpec | undefined;
      if (!propKey || !spec || typeof spec.name !== 'string') {
        res.status(400).json({ error: 'Invalid custom prop payload.' });
        return;
      }
      const saved = await upsertCustomPropForUser(dbUser.id, {
        ...spec,
        id: propKey,
      });
      res.json({ prop: saved });
    } catch (err: any) {
      console.error('PUT /api/props failed:', err);
      res.status(500).json({ error: err?.message || 'Failed to save custom table prop.' });
    }
  });

  app.delete('/api/props/:propKey', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      const dbUser = await getOrCreateUser(
        user.uid,
        user.email || '',
        user.name ?? null,
        user.picture ?? null
      );
      const propKey = String(req.params.propKey || '').slice(0, 64);
      if (!propKey) {
        res.status(400).json({ error: 'Missing prop key.' });
        return;
      }
      await deleteCustomPropForUser(dbUser.id, propKey);
      res.json({ deleted: true });
    } catch (err: any) {
      console.error('DELETE /api/props failed:', err);
      res.status(500).json({ error: err?.message || 'Failed to remove custom prop.' });
    }
  });

  app.get('/api/chat/history', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      await getOrCreateUser(user.uid, user.email || '', user.name ?? null, user.picture ?? null);
      const messages = await listChatMessagesForUid(user.uid);
      res.json({ messages });
    } catch (err: any) {
      console.error('GET /api/chat/history failed:', err);
      res.status(500).json({ error: err?.message || 'Failed to load conversation history.' });
    }
  });

  app.delete('/api/chat/history', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      const dbUser = await getOrCreateUser(
        user.uid,
        user.email || '',
        user.name ?? null,
        user.picture ?? null
      );
      await clearChatMessagesForUser(dbUser.id);
      res.json({ cleared: true });
    } catch (err: any) {
      console.error('DELETE /api/chat/history failed:', err);
      res.status(500).json({ error: err?.message || 'Failed to clear conversation history.' });
    }
  });

  app.post('/api/chat', async (req, res) => {
    try {
      const { message, history, model, tableContext } = req.body ?? {};

      if (typeof message !== 'string' || message.trim().length === 0) {
        res.status(400).json({ error: 'Please enter a message for the Atelier Assistant.' });
        return;
      }

      const trimmedMessage = message.trim().slice(0, 2000);
      const chosenModel =
        typeof model === 'string' && ALLOWED_CHAT_MODELS.has(model)
          ? model
          : 'gemini-4-hydrogen';

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured. Check Settings > Secrets to enable the Atelier Assistant.',
        });
        return;
      }

      const sanitizedHistory = Array.isArray(history)
        ? history
            .slice(-16)
            .filter(
              (turn: any) =>
                turn &&
                (turn.role === 'user' || turn.role === 'model') &&
                typeof turn.content === 'string' &&
                turn.content.trim().length > 0
            )
            .map((turn: any) => ({
              role: turn.role as 'user' | 'model',
              parts: [{ text: turn.content.slice(0, 2000) }],
            }))
        : [];

      const contextSnippet =
        typeof tableContext === 'string' && tableContext.trim().length > 0
          ? `\nLive Atelier Shift Summary:\n${tableContext.trim().slice(0, 1200)}`
          : '';

      const systemInstruction = [
        'You are the Atelier Lead Assistant for Yabes Atelier, supporting table-decor and floral stylists during event prep and shift recaps.',
        'Provide practical, concise, grounded advice on floral conditioning (Iceland poppies, cosmos, chamomile, ranunculus), linen placement, candlelight spacing, glassware counts, breakage logging, and shift handoffs.',
        'Keep responses clear and scannable (2-5 concise sentences or tight bullet points) so crew members can read them easily on the floor.',
        contextSnippet,
      ]
        .filter(Boolean)
        .join('\n');

      const chat = ai.chats.create({
        model: chosenModel,
        history: sanitizedHistory,
        config: {
          systemInstruction,
          ...(chosenModel === 'gemini-4-hydrogen'
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      });

      const response = await chat.sendMessage({
        message: trimmedMessage,
      });

      const replyText = (response.text ?? '').trim();
      if (!replyText) {
        res.status(502).json({ error: 'Assistant returned an empty reply. Please try again.' });
        return;
      }

      const dbUser = await resolveOptionalUser(req);
      if (dbUser) {
        await saveChatMessageForUser(dbUser.id, 'user', trimmedMessage, chosenModel);
        await saveChatMessageForUser(dbUser.id, 'model', replyText, chosenModel);
      }

      res.json({
        reply: replyText,
        model: chosenModel,
      });
    } catch (err: any) {
      console.error('Error in /api/chat:', err);
      const status = typeof err?.status === 'number' ? err.status : 500;
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: err?.message || 'Unable to reach Gemini Atelier Assistant right now.',
      });
    }
  });

  app.post('/api/generate-3d-asset', async (req, res) => {
    try {
      const { imageBase64, mimeType, itemHint } = req.body ?? {};

      if (typeof imageBase64 !== 'string' || imageBase64.length === 0) {
        res.status(400).json({ error: 'Please provide an image file to analyze.' });
        return;
      }

      if (imageBase64.length > MAX_BASE64_LENGTH) {
        res.status(413).json({ error: 'Uploaded image is too large. Please keep it under 7MB.' });
        return;
      }

      if (typeof mimeType !== 'string' || !ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({ error: 'Unsupported image format. Please upload PNG, JPEG, or WebP.' });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
      const hintText =
        typeof itemHint === 'string' && itemHint.trim().length > 0
          ? `User note about item: "${itemHint.trim().slice(0, 120)}".`
          : '';

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured. Add your key in Settings > Secrets to generate 3D assets from photos.',
        });
        return;
      }

      const prompt = [
        'Analyze this photograph of a table decor item (such as a vase, bowl, candlestick, glass, plate, centerpiece, or decorative sculpture) so we can reconstruct it as a multi-part procedural 3D asset on a banquet table.',
        hintText,
        'Return a JSON blueprint:',
        '- name: short descriptive 2-4 word title for the item.',
        '- category: one of "vessel", "candleholder", "glassware", "plateware", "floral_bowl", "sculpture".',
        '- materialFinish: closest PBR surface finish among "ceramic", "glass", "brushed_metal", "matte_stone", "wood", "fabric".',
        '- primaryColorHex: accurate 6-digit hex color of the main body (e.g. "#C45D44").',
        '- secondaryColorHex: accurate 6-digit hex color of trim, base, or inner accent.',
        '- widthMeters: realistic table diameter/width in meters (between 0.08 and 0.48).',
        '- heightMeters: realistic height in meters (between 0.04 and 0.56).',
        '- profilePoints: 8 to 12 ordered lathe silhouette points {r, y} from bottom (y=0) to top (y=1) tracing the outer contour of the object in the photo. r is normalized radius from 0.0 (center axis) to 0.5 (outermost edge). Keep r >= 0.02 at base so it sits flat.',
        '- hasHandles: true if the item has side handles (like an amphora, pitcher, or cup).',
        '- hasFlorals: true if the photo contains flowers, leaves, or botanicals.',
        '- floralPalette: 1 to 3 hex colors of the blossoms/foliage if hasFlorals is true, otherwise empty array.',
        '- hasCandleFlame: true if the item is a lit candle, taper, or lantern.',
        '- description: one crisp sentence describing its silhouette and material finish.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              category: { type: Type.STRING },
              materialFinish: { type: Type.STRING },
              primaryColorHex: { type: Type.STRING },
              secondaryColorHex: { type: Type.STRING },
              widthMeters: { type: Type.NUMBER },
              heightMeters: { type: Type.NUMBER },
              profilePoints: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    r: { type: Type.NUMBER },
                    y: { type: Type.NUMBER },
                  },
                  required: ['r', 'y'],
                },
              },
              hasHandles: { type: Type.BOOLEAN },
              hasFlorals: { type: Type.BOOLEAN },
              floralPalette: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              hasCandleFlame: { type: Type.BOOLEAN },
              description: { type: Type.STRING },
            },
            required: [
              'name',
              'category',
              'materialFinish',
              'primaryColorHex',
              'secondaryColorHex',
              'widthMeters',
              'heightMeters',
              'profilePoints',
              'hasHandles',
              'hasFlorals',
              'floralPalette',
              'hasCandleFlame',
              'description',
            ],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Model returned an empty 3D blueprint. Please try another photo.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ asset: parsed });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate 3D asset from image.';
      console.error('Error generating 3D asset:', err);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/sandbox-render-look', async (req, res) => {
    try {
      const { prompt, itemSummary } = req.body ?? {};
      if (typeof prompt !== 'string' || prompt.trim().length === 0) {
        res.status(400).json({ error: 'Please enter a lighting or realism prompt.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured. Add your key in Settings > Secrets to synthesize studio lighting.',
        });
        return;
      }

      const userPrompt = prompt.trim().slice(0, 600);
      const tableSummary =
        typeof itemSummary === 'string' && itemSummary.trim().length > 0
          ? `Current table setup: ${itemSummary.trim().slice(0, 400)}.`
          : '';

      const systemPrompt = [
        'You are a Director of Photography and architectural lighting artist for a luxury botanical table-decor studio.',
        'Translate the user prompt into realistic 3D physically-based lighting, backdrop, tone-mapping exposure, and editorial photographic grading parameters for a banquet table showcase.',
        tableSummary,
        `User realism prompt: "${userPrompt}"`,
        'Return accurate 6-digit hex colors (starting with #) and physically grounded values:',
        '- title: 2-4 word editorial lighting title.',
        '- artDirectionNote: 1 crisp sentence describing key light direction, shadows, and photographic mood.',
        '- backgroundHex: studio wall/backdrop 6-digit hex matching the prompt mood (e.g. warm linen ivory #EDE7DC for sunlit, deep moody slate-espresso #23211E for candlelit evening).',
        '- exposure: ACESFilmic toneMappingExposure between 0.85 and 1.42.',
        '- keyColorHex: key directional light color hex (e.g. #FFE3BD for golden hour, #F4F7FC for overcast daylight).',
        '- keyIntensity: between 1.1 and 2.9.',
        '- keyX, keyY, keyZ: key directional light coordinates (x in -6..6, y in 2.5..8, z in -5..6).',
        '- hemiSkyHex, hemiGroundHex: sky & bounce ground fill hex colors.',
        '- hemiIntensity: between 0.35 and 1.15.',
        '- rimColorHex: rim backlight hex.',
        '- rimIntensity: between 0.5 and 1.9.',
        '- candleIntensity: between 0.0 (bright midday) and 2.3 (intimate candlelight).',
        '- vignette: subtle optical lens vignette between 0.05 and 0.45.',
        '- contrastBoost: photographic contrast multiplier between 1.0 and 1.16.',
        '- warmth: subtle color warmth shift between -0.12 and 0.18.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: systemPrompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              artDirectionNote: { type: Type.STRING },
              backgroundHex: { type: Type.STRING },
              exposure: { type: Type.NUMBER },
              keyColorHex: { type: Type.STRING },
              keyIntensity: { type: Type.NUMBER },
              keyX: { type: Type.NUMBER },
              keyY: { type: Type.NUMBER },
              keyZ: { type: Type.NUMBER },
              hemiSkyHex: { type: Type.STRING },
              hemiGroundHex: { type: Type.STRING },
              hemiIntensity: { type: Type.NUMBER },
              rimColorHex: { type: Type.STRING },
              rimIntensity: { type: Type.NUMBER },
              candleIntensity: { type: Type.NUMBER },
              vignette: { type: Type.NUMBER },
              contrastBoost: { type: Type.NUMBER },
              warmth: { type: Type.NUMBER },
            },
            required: [
              'title',
              'artDirectionNote',
              'backgroundHex',
              'exposure',
              'keyColorHex',
              'keyIntensity',
              'keyX',
              'keyY',
              'keyZ',
              'hemiSkyHex',
              'hemiGroundHex',
              'hemiIntensity',
              'rimColorHex',
              'rimIntensity',
              'candleIntensity',
              'vignette',
              'contrastBoost',
              'warmth',
            ],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Model returned an empty studio look response.' });
        return;
      }

      const look = JSON.parse(rawText);
      res.json({ look });
    } catch (err: any) {
      const message = err instanceof Error ? err.message : 'Failed to synthesize studio look.';
      console.error('Error in /api/sandbox-render-look:', err);
      res.status(500).json({ error: message });
    }
  });

  // =========================================================================
  // Yabes Atelier Access Gate, Governance & Excel-Aligned Operations API
  // =========================================================================
  interface AtelierSessionRequest extends express.Request {
    atelierSession?: VerifiedSessionPayload;
  }

  const requireAtelierSession = async (
    req: AtelierSessionRequest,
    res: express.Response,
    next: express.NextFunction
  ) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Unauthorized: Missing atelier session token.' });
      return;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    const verified = await verifySessionToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Session expired or token rotated. Please sign in again.' });
      return;
    }
    req.atelierSession = verified;
    next();
  };

  const requireAtelierAdmin = (
    req: AtelierSessionRequest,
    res: express.Response,
    next: express.NextFunction
  ) => {
    const role = req.atelierSession?.role;
    if (role !== 'admin' && role !== 'developer') {
      res.status(403).json({ error: 'Forbidden: Admin privileges required.' });
      return;
    }
    next();
  };

  app.post('/api/access/verify', async (req, res) => {
    try {
      const { token, operatorName } = req.body ?? {};
      if (typeof token !== 'string' || token.length === 0) {
        res.status(400).json({ error: 'Access token is required.' });
        return;
      }
      const cleanName = typeof operatorName === 'string' ? operatorName : 'Operator';
      const verified = await verifyAccessGateToken(token, cleanName);
      if (!verified) {
        res.status(401).json({ error: 'Invalid Access Token. Check uppercase/lowercase letters.' });
        return;
      }
      res.json(verified);
    } catch (err) {
      console.error('POST /api/access/verify failed:', err);
      res.status(500).json({ error: 'Failed to verify access token.' });
    }
  });

  app.post('/api/access/google-verify', async (req, res) => {
    try {
      const { idToken } = req.body ?? {};
      if (typeof idToken !== 'string' || idToken.length === 0) {
        res.status(400).json({ error: 'Missing Google ID token.' });
        return;
      }
      const decoded = await adminAuth.verifyIdToken(idToken);
      if (!decoded.email || decoded.email_verified === false) {
        res.status(403).json({ error: 'Google account email is not verified.' });
        return;
      }
      const resolved = await resolveGoogleRole(decoded.email, decoded.name);
      if (!resolved) {
        res.status(403).json({ error: 'This Google account does not have Admin privileges.' });
        return;
      }
      const sessionToken = signSessionToken({
        sub: decoded.uid,
        operatorName: resolved.operatorName,
        email: decoded.email,
        role: resolved.role,
        authMethod: 'google',
        tokenVersion: 1,
        memberId: resolved.memberId,
      });
      res.json({
        sessionToken,
        operatorName: resolved.operatorName,
        email: decoded.email,
        role: resolved.role,
        authMethod: 'google',
        memberId: resolved.memberId,
      });
    } catch (err) {
      console.error('POST /api/access/google-verify failed:', err);
      res.status(401).json({ error: 'Unable to verify Google Sign-In credentials.' });
    }
  });

  app.get('/api/access/session', requireAtelierSession, (req: AtelierSessionRequest, res) => {
    res.json({ valid: true, session: req.atelierSession });
  });

  app.put('/api/access/tokens', requireAtelierSession, requireAtelierAdmin, async (req, res) => {
    try {
      const { targetRole, newToken } = req.body ?? {};
      if (targetRole !== 'crew' && targetRole !== 'admin') {
        res.status(400).json({ error: 'Target role must be crew or admin.' });
        return;
      }
      if (typeof newToken !== 'string' || newToken.length < 4 || newToken.length > 64) {
        res.status(400).json({ error: 'New token must be 4 to 64 characters.' });
        return;
      }
      const result = await rotateAccessToken(targetRole, newToken);
      res.json(result);
    } catch (err) {
      console.error('PUT /api/access/tokens failed:', err);
      res.status(500).json({ error: 'Failed to rotate access token.' });
    }
  });

  app.get('/api/workspace-bundle', requireAtelierSession, async (_req, res) => {
    try {
      const state = await getAtelierState();
      res.json({
        teamMembers: state.teamMembers,
        carouselSlides: state.carouselSlides,
        monthlyDeals: state.monthlyDeals,
        rundowns: state.rundowns,
        briefs: state.briefs,
        gudangSlots: state.gudangSlots,
      });
    } catch (err) {
      console.error('GET /api/workspace-bundle failed:', err);
      res.status(500).json({ error: 'Failed to load workspace data.' });
    }
  });

  app.post('/api/team-members', requireAtelierSession, requireAtelierAdmin, async (req: AtelierSessionRequest, res) => {
    try {
      const body = req.body as Partial<TeamCloserMember> | undefined;
      const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 80) : '';
      if (!name) {
        res.status(400).json({ error: 'Member name is required.' });
        return;
      }
      const role = body?.role === 'admin' ? 'admin' : 'crew';
      const color =
        typeof body?.closerColorHex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(body.closerColorHex)
          ? body.closerColorHex.toUpperCase()
          : '#FF9900';
      const email =
        typeof body?.email === 'string' && body.email.trim().includes('@')
          ? body.email.trim().toLowerCase().slice(0, 120)
          : undefined;

      const state = await getAtelierState();
      const member: TeamCloserMember = {
        id: `closer-${Date.now().toString(36)}`,
        name,
        email,
        role,
        closerColorHex: color,
        grantedBy: req.atelierSession?.operatorName || 'Admin',
        updatedAt: new Date().toISOString(),
      };
      const next = { ...state, teamMembers: [...state.teamMembers, member] };
      await persistAtelierState(next);
      res.json({ member, teamMembers: next.teamMembers });
    } catch (err) {
      console.error('POST /api/team-members failed:', err);
      res.status(500).json({ error: 'Failed to add team member.' });
    }
  });

  app.put('/api/team-members/:id', requireAtelierSession, requireAtelierAdmin, async (req: AtelierSessionRequest, res) => {
    try {
      const id = String(req.params.id || '').slice(0, 64);
      const body = req.body as Partial<TeamCloserMember> | undefined;
      const state = await getAtelierState();
      const existing = state.teamMembers.find((m) => m.id === id);
      if (!existing) {
        res.status(404).json({ error: 'Team member not found.' });
        return;
      }
      const updated: TeamCloserMember = {
        ...existing,
        name: typeof body?.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 80) : existing.name,
        email:
          body?.email === ''
            ? undefined
            : typeof body?.email === 'string' && body.email.includes('@')
              ? body.email.trim().toLowerCase().slice(0, 120)
              : existing.email,
        role: body?.role === 'admin' || body?.role === 'crew' ? body.role : existing.role,
        closerColorHex:
          typeof body?.closerColorHex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(body.closerColorHex)
            ? body.closerColorHex.toUpperCase()
            : existing.closerColorHex,
        grantedBy: req.atelierSession?.operatorName || existing.grantedBy,
        updatedAt: new Date().toISOString(),
      };
      const next = {
        ...state,
        teamMembers: state.teamMembers.map((m) => (m.id === id ? updated : m)),
      };
      await persistAtelierState(next);
      res.json({ member: updated, teamMembers: next.teamMembers });
    } catch (err) {
      console.error('PUT /api/team-members/:id failed:', err);
      res.status(500).json({ error: 'Failed to update team member.' });
    }
  });

  app.delete('/api/team-members/:id', requireAtelierSession, requireAtelierAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || '').slice(0, 64);
      const state = await getAtelierState();
      const next = {
        ...state,
        teamMembers: state.teamMembers.filter((m) => m.id !== id),
      };
      await persistAtelierState(next);
      res.json({ teamMembers: next.teamMembers });
    } catch (err) {
      console.error('DELETE /api/team-members/:id failed:', err);
      res.status(500).json({ error: 'Failed to remove team member.' });
    }
  });

  app.put('/api/carousel-slides', requireAtelierSession, requireAtelierAdmin, async (req, res) => {
    try {
      const rawSlides = req.body?.slides;
      if (!Array.isArray(rawSlides)) {
        res.status(400).json({ error: 'Slides array is required.' });
        return;
      }
      const sanitized: LookbookArrangement[] = [];
      for (const s of rawSlides.slice(0, 20)) {
        if (!s || typeof s.title !== 'string' || typeof s.imageUrl !== 'string') continue;
        const safeUrl = sanitizeImageUrl(s.imageUrl);
        if (!safeUrl) {
          res.status(400).json({ error: `Invalid or oversized image URL for slide "${s.title}".` });
          return;
        }
        sanitized.push({
          id: typeof s.id === 'string' && s.id ? s.id.slice(0, 64) : `arr-${Date.now()}`,
          title: s.title.trim().slice(0, 120),
          zone: typeof s.zone === 'string' ? s.zone.trim().slice(0, 80) : 'Atelier Showcase',
          seasonNote: typeof s.seasonNote === 'string' ? s.seasonNote.trim().slice(0, 140) : '',
          imageUrl: safeUrl,
          linenSpec: typeof s.linenSpec === 'string' ? s.linenSpec.trim().slice(0, 220) : '',
          vesselSpec: typeof s.vesselSpec === 'string' ? s.vesselSpec.trim().slice(0, 220) : '',
          stemRecipe: Array.isArray(s.stemRecipe)
            ? s.stemRecipe.filter((x: unknown) => typeof x === 'string').slice(0, 16)
            : [],
          candleCount: Number.isFinite(Number(s.candleCount)) ? Math.max(0, Number(s.candleCount)) : 0,
          tableCapacity: typeof s.tableCapacity === 'string' ? s.tableCapacity.trim().slice(0, 40) : '',
          updatedAt: new Date().toISOString(),
        });
      }
      const state = await getAtelierState();
      const next = { ...state, carouselSlides: sanitized };
      await persistAtelierState(next);
      res.json({ carouselSlides: next.carouselSlides });
    } catch (err) {
      console.error('PUT /api/carousel-slides failed:', err);
      res.status(500).json({ error: 'Failed to save carousel slides.' });
    }
  });

  app.post('/api/deals-monthly', requireAtelierSession, async (req: AtelierSessionRequest, res) => {
    try {
      const body = req.body as Partial<MonthlyDealRecap> | undefined;
      if (!body || typeof body.clientName !== 'string' || !body.clientName.trim()) {
        res.status(400).json({ error: 'Client name is required.' });
        return;
      }
      const state = await getAtelierState();
      const deal: MonthlyDealRecap = {
        id: typeof body.id === 'string' && body.id ? body.id.slice(0, 64) : `deal-${Date.now().toString(36)}`,
        monthKey: typeof body.monthKey === 'string' ? body.monthKey.slice(0, 7) : '2026-11',
        dealingDate: typeof body.dealingDate === 'string' ? body.dealingDate.slice(0, 10) : '2026-11-27',
        clientName: body.clientName.trim().slice(0, 100),
        closerMemberId:
          typeof body.closerMemberId === 'string' && body.closerMemberId
            ? body.closerMemberId.slice(0, 64)
            : state.teamMembers[0]?.id || 'closer-arya',
        jenisDecor: typeof body.jenisDecor === 'string' ? body.jenisDecor.trim().slice(0, 160) : 'Table Décor',
        tempat: typeof body.tempat === 'string' ? body.tempat.trim().slice(0, 140) : '',
        eventDate: typeof body.eventDate === 'string' ? body.eventDate.slice(0, 10) : '2026-11-27',
        startTime:
          typeof body.startTime === 'string' && body.startTime.trim()
            ? body.startTime.trim().slice(0, 16)
            : undefined,
        totalRp: Math.max(0, Number(body.totalRp) || 0),
        transferRp: Math.max(0, Number(body.transferRp) || 0),
        status: body.status === 'DP' || body.status === 'Pending' ? body.status : 'Lunas',
        chargeRp: Number(body.chargeRp) > 0 ? Number(body.chargeRp) : undefined,
        verifiedBy:
          req.atelierSession?.role === 'admin' || req.atelierSession?.role === 'developer'
            ? body.verifiedBy
            : undefined,
        notes: typeof body.notes === 'string' ? body.notes.slice(0, 500) : undefined,
      };
      const next = { ...state, monthlyDeals: [...state.monthlyDeals, deal] };
      await persistAtelierState(next);
      res.json({ deal, monthlyDeals: next.monthlyDeals });
    } catch (err) {
      console.error('POST /api/deals-monthly failed:', err);
      res.status(500).json({ error: 'Failed to create monthly deal.' });
    }
  });

  app.put('/api/deals-monthly/:id', requireAtelierSession, async (req: AtelierSessionRequest, res) => {
    try {
      const id = String(req.params.id || '').slice(0, 64);
      const body = req.body as Partial<MonthlyDealRecap> | undefined;
      const state = await getAtelierState();
      const existing = state.monthlyDeals.find((d) => d.id === id);
      if (!existing) {
        res.status(404).json({ error: 'Deal not found.' });
        return;
      }
      const isAdminOrDev = req.atelierSession?.role === 'admin' || req.atelierSession?.role === 'developer';
      const updated: MonthlyDealRecap = {
        ...existing,
        ...body,
        id: existing.id,
        totalRp: body?.totalRp !== undefined ? Math.max(0, Number(body.totalRp) || 0) : existing.totalRp,
        transferRp: body?.transferRp !== undefined ? Math.max(0, Number(body.transferRp) || 0) : existing.transferRp,
        verifiedBy: isAdminOrDev ? body?.verifiedBy : existing.verifiedBy,
      };
      const next = {
        ...state,
        monthlyDeals: state.monthlyDeals.map((d) => (d.id === id ? updated : d)),
      };
      await persistAtelierState(next);
      res.json({ deal: updated, monthlyDeals: next.monthlyDeals });
    } catch (err) {
      console.error('PUT /api/deals-monthly/:id failed:', err);
      res.status(500).json({ error: 'Failed to update deal.' });
    }
  });

  app.delete('/api/deals-monthly/:id', requireAtelierSession, requireAtelierAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || '').slice(0, 64);
      const state = await getAtelierState();
      const next = {
        ...state,
        monthlyDeals: state.monthlyDeals.filter((d) => d.id !== id),
      };
      await persistAtelierState(next);
      res.json({ monthlyDeals: next.monthlyDeals });
    } catch (err) {
      console.error('DELETE /api/deals-monthly/:id failed:', err);
      res.status(500).json({ error: 'Failed to remove deal.' });
    }
  });

  app.put('/api/rundowns/:id', requireAtelierSession, async (req, res) => {
    try {
      const id = String(req.params.id || '').slice(0, 64);
      const payload = req.body as EventRundown | undefined;
      if (!id || !payload || typeof payload.eventTitle !== 'string') {
        res.status(400).json({ error: 'Invalid rundown payload.' });
        return;
      }
      const state = await getAtelierState();
      const exists = state.rundowns.some((r) => r.id === id);
      const clean: EventRundown = {
        ...payload,
        id,
        updatedAt: new Date().toISOString(),
      };
      const next = {
        ...state,
        rundowns: exists ? state.rundowns.map((r) => (r.id === id ? clean : r)) : [...state.rundowns, clean],
      };
      await persistAtelierState(next);
      res.json({ rundown: clean, rundowns: next.rundowns });
    } catch (err) {
      console.error('PUT /api/rundowns/:id failed:', err);
      res.status(500).json({ error: 'Failed to save rundown.' });
    }
  });

  app.put('/api/briefs/:id', requireAtelierSession, async (req, res) => {
    try {
      const id = String(req.params.id || '').slice(0, 64);
      const payload = req.body as EventDecorBrief | undefined;
      if (!id || !payload || typeof payload.eventTitle !== 'string') {
        res.status(400).json({ error: 'Invalid decor brief payload.' });
        return;
      }
      const safeSnap =
        typeof payload.attachedSnapshotUrl === 'string' && payload.attachedSnapshotUrl.trim()
          ? sanitizeImageUrl(payload.attachedSnapshotUrl) || undefined
          : undefined;
      const state = await getAtelierState();
      const exists = state.briefs.some((b) => b.id === id);
      const clean: EventDecorBrief = {
        ...payload,
        id,
        attachedSnapshotUrl: safeSnap,
        updatedAt: new Date().toISOString(),
      };
      const next = {
        ...state,
        briefs: exists ? state.briefs.map((b) => (b.id === id ? clean : b)) : [...state.briefs, clean],
      };
      await persistAtelierState(next);
      res.json({ brief: clean, briefs: next.briefs });
    } catch (err) {
      console.error('PUT /api/briefs/:id failed:', err);
      res.status(500).json({ error: 'Failed to save decor brief.' });
    }
  });

  app.put('/api/gudang-slots', requireAtelierSession, async (req, res) => {
    try {
      const slots = req.body?.slots as GudangSlot[] | undefined;
      if (!Array.isArray(slots)) {
        res.status(400).json({ error: 'Slots array is required.' });
        return;
      }
      const state = await getAtelierState();
      const next = { ...state, gudangSlots: slots };
      await persistAtelierState(next);
      res.json({ gudangSlots: next.gudangSlots });
    } catch (err) {
      console.error('PUT /api/gudang-slots failed:', err);
      res.status(500).json({ error: 'Failed to save gudang inventory.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Yabes Atelier server running on http://0.0.0.0:${port}`);
  });
}

startServer();
