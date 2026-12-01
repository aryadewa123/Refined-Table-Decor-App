import crypto from 'crypto';
import { createPool } from '../db/index.ts';
import {
  INITIAL_DECOR_BRIEFS,
  INITIAL_MONTHLY_DEALS,
  INITIAL_RUNDOWNS,
  INITIAL_TEAM_CLOSERS,
} from '../data/atelierSeeds.ts';
import { INITIAL_GUDANG_SLOTS } from '../data/gudangData.ts';
import type {
  AtelierRole,
  EventDecorBrief,
  EventRundown,
  GudangSlot,
  LookbookArrangement,
  MonthlyDealRecap,
  TeamCloserMember,
} from '../types.ts';

const PRIMARY_ADMIN_EMAIL = 'aryadewa123november@gmail.com';
const HIDDEN_DEVELOPER_EMAIL = 'kamisatoayaka0851@gmail.com';

// Ephemeral fallback signing key per process if ATELIER_SESSION_SECRET isn't injected
const SESSION_SECRET =
  process.env.ATELIER_SESSION_SECRET && process.env.ATELIER_SESSION_SECRET.length >= 16
    ? process.env.ATELIER_SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

interface StoredAccessCredential {
  role: 'crew' | 'admin';
  salt: string;
  hash: string;
  tokenVersion: number;
  updatedAt: string;
}

interface AtelierWorkspaceState {
  credentials: {
    crew: StoredAccessCredential;
    admin: StoredAccessCredential;
  };
  teamMembers: TeamCloserMember[];
  carouselSlides: LookbookArrangement[];
  monthlyDeals: MonthlyDealRecap[];
  rundowns: EventRundown[];
  briefs: EventDecorBrief[];
  gudangSlots: GudangSlot[];
}

export interface VerifiedSessionPayload {
  sub: string;
  operatorName: string;
  email?: string;
  role: AtelierRole;
  authMethod: 'token' | 'google';
  tokenVersion: number;
  memberId?: string;
  exp: number;
}

function hashTokenScrypt(plainToken: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainToken, salt, 64);
  return { salt, hash: derived.toString('hex') };
}

function verifyTokenTimingSafe(plainToken: string, cred: StoredAccessCredential): boolean {
  if (!plainToken || !cred.salt || !cred.hash) return false;
  const candidate = crypto.scryptSync(plainToken, cred.salt, 64);
  const stored = Buffer.from(cred.hash, 'hex');
  if (candidate.length !== stored.length) return false;
  return crypto.timingSafeEqual(candidate, stored);
}

function buildDefaultState(): AtelierWorkspaceState {
  const initialAdminPlain =
    process.env.ATELIER_ADMIN_TOKEN && process.env.ATELIER_ADMIN_TOKEN.length > 0
      ? process.env.ATELIER_ADMIN_TOKEN
      : 'Makan1122';

  const initialCrewPlain =
    process.env.ATELIER_CREW_TOKEN && process.env.ATELIER_CREW_TOKEN.length > 0
      ? process.env.ATELIER_CREW_TOKEN
      : 'YabesCrew26';

  const adminHashed = hashTokenScrypt(initialAdminPlain);
  const crewHashed = hashTokenScrypt(initialCrewPlain);

  return {
    credentials: {
      admin: {
        role: 'admin',
        salt: adminHashed.salt,
        hash: adminHashed.hash,
        tokenVersion: 1,
        updatedAt: new Date().toISOString(),
      },
      crew: {
        role: 'crew',
        salt: crewHashed.salt,
        hash: crewHashed.hash,
        tokenVersion: 1,
        updatedAt: new Date().toISOString(),
      },
    },
    teamMembers: INITIAL_TEAM_CLOSERS,
    carouselSlides: [],
    monthlyDeals: INITIAL_MONTHLY_DEALS,
    rundowns: INITIAL_RUNDOWNS,
    briefs: INITIAL_DECOR_BRIEFS,
    gudangSlots: INITIAL_GUDANG_SLOTS,
  };
}

let memoryState: AtelierWorkspaceState | null = null;
let kvTableReady = false;
let dbUnavailableWarned = false;

async function ensureKvTable(): Promise<boolean> {
  if (kvTableReady) return true;
  if (!process.env.SQL_HOST) return false;
  try {
    const pool = createPool();
    await pool.query(
      'CREATE TABLE IF NOT EXISTS atelier_kv_store (key TEXT PRIMARY KEY, value JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())'
    );
    kvTableReady = true;
    return true;
  } catch (err) {
    if (!dbUnavailableWarned) {
      dbUnavailableWarned = true;
      console.warn('Postgres atelier_kv_store unavailable, using resilient in-memory store:', (err as Error)?.message);
    }
    return false;
  }
}

async function readKv<T>(key: string, fallback: T): Promise<T> {
  const hasDb = await ensureKvTable();
  if (hasDb) {
    try {
      const pool = createPool();
      const result = await pool.query('SELECT value FROM atelier_kv_store WHERE key = $1 LIMIT 1', [key]);
      if (result.rows.length > 0 && result.rows[0].value !== undefined) {
        return result.rows[0].value as T;
      }
    } catch (err) {
      console.warn(`Failed reading ${key} from Postgres, falling back to memory:`, (err as Error)?.message);
    }
  }
  return fallback;
}

async function writeKv<T>(key: string, value: T): Promise<void> {
  const hasDb = await ensureKvTable();
  if (hasDb) {
    try {
      const pool = createPool();
      await pool.query(
        'INSERT INTO atelier_kv_store (key, value, updated_at) VALUES ($1, $2::jsonb, NOW()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()',
        [key, JSON.stringify(value)]
      );
    } catch (err) {
      console.warn(`Failed writing ${key} to Postgres (kept in memory):`, (err as Error)?.message);
    }
  }
}

export async function getAtelierState(): Promise<AtelierWorkspaceState> {
  if (!memoryState) {
    const defaults = buildDefaultState();
    const persisted = await readKv<Partial<AtelierWorkspaceState>>('workspace_state_v1', {});
    memoryState = {
      credentials: persisted.credentials ?? defaults.credentials,
      teamMembers: Array.isArray(persisted.teamMembers) && persisted.teamMembers.length > 0
        ? persisted.teamMembers
        : defaults.teamMembers,
      carouselSlides: Array.isArray(persisted.carouselSlides) && persisted.carouselSlides.length > 0
        ? persisted.carouselSlides
        : defaults.carouselSlides,
      monthlyDeals: (() => {
        const seedStartById = new Map(
          defaults.monthlyDeals.map((d) => [d.id, d.startTime])
        );
        const list =
          Array.isArray(persisted.monthlyDeals) && persisted.monthlyDeals.length > 0
            ? persisted.monthlyDeals
            : defaults.monthlyDeals;
        return list.map((d) =>
          d.startTime ? d : { ...d, startTime: seedStartById.get(d.id) || d.startTime }
        );
      })(),
      rundowns: Array.isArray(persisted.rundowns) && persisted.rundowns.length > 0
        ? persisted.rundowns
        : defaults.rundowns,
      briefs: Array.isArray(persisted.briefs) && persisted.briefs.length > 0
        ? persisted.briefs
        : defaults.briefs,
      gudangSlots: Array.isArray(persisted.gudangSlots) && persisted.gudangSlots.length > 0
        ? persisted.gudangSlots
        : defaults.gudangSlots,
    };

    // If env vars explicitly set ATELIER_ADMIN_TOKEN / ATELIER_CREW_TOKEN, enforce on boot
    if (process.env.ATELIER_ADMIN_TOKEN) {
      const h = hashTokenScrypt(process.env.ATELIER_ADMIN_TOKEN);
      memoryState.credentials.admin = {
        ...memoryState.credentials.admin,
        salt: h.salt,
        hash: h.hash,
      };
    }
    if (process.env.ATELIER_CREW_TOKEN) {
      const h = hashTokenScrypt(process.env.ATELIER_CREW_TOKEN);
      memoryState.credentials.crew = {
        ...memoryState.credentials.crew,
        salt: h.salt,
        hash: h.hash,
      };
    }

    await writeKv('workspace_state_v1', memoryState);
  }
  return memoryState;
}

export async function persistAtelierState(next: AtelierWorkspaceState): Promise<void> {
  memoryState = next;
  await writeKv('workspace_state_v1', next);
}

export function signSessionToken(payload: Omit<VerifiedSessionPayload, 'exp'>): string {
  const fullPayload: VerifiedSessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const body = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export async function verifySessionToken(rawToken: string): Promise<VerifiedSessionPayload | null> {
  if (!rawToken || !rawToken.includes('.')) return null;
  const [body, sig] = rawToken.split('.');
  if (!body || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as VerifiedSessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }

    const state = await getAtelierState();
    if (parsed.authMethod === 'token') {
      if (parsed.role === 'admin' && parsed.tokenVersion !== state.credentials.admin.tokenVersion) {
        return null;
      }
      if (parsed.role === 'crew' && parsed.tokenVersion !== state.credentials.crew.tokenVersion) {
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function verifyAccessGateToken(
  plainToken: string,
  operatorName: string
): Promise<{
  role: 'crew' | 'admin';
  sessionToken: string;
  operatorName: string;
  memberId?: string;
} | null> {
  const state = await getAtelierState();
  const cleanName = operatorName.trim().slice(0, 60) || 'Operator';

  // Strictly case-sensitive verification: Admin checked first, then Crew
  let matchedRole: 'crew' | 'admin' | null = null;
  if (verifyTokenTimingSafe(plainToken, state.credentials.admin)) {
    matchedRole = 'admin';
  } else if (verifyTokenTimingSafe(plainToken, state.credentials.crew)) {
    matchedRole = 'crew';
  }

  if (!matchedRole) return null;

  const matchingMember = state.teamMembers.find(
    (m) => m.name.toLowerCase() === cleanName.toLowerCase()
  );

  const tokenVersion =
    matchedRole === 'admin' ? state.credentials.admin.tokenVersion : state.credentials.crew.tokenVersion;

  const sessionToken = signSessionToken({
    sub: `token:${matchedRole}:${cleanName.toLowerCase()}`,
    operatorName: matchingMember?.name || cleanName,
    role: matchedRole,
    authMethod: 'token',
    tokenVersion,
    memberId: matchingMember?.id,
  });

  return {
    role: matchedRole,
    sessionToken,
    operatorName: matchingMember?.name || cleanName,
    memberId: matchingMember?.id,
  };
}

export async function resolveGoogleRole(
  email: string,
  displayName?: string
): Promise<{
  role: AtelierRole;
  operatorName: string;
  memberId?: string;
} | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  const state = await getAtelierState();

  if (normalized === HIDDEN_DEVELOPER_EMAIL) {
    return {
      role: 'developer',
      operatorName: displayName?.trim() || 'Developer',
    };
  }

  const matchedMember = state.teamMembers.find(
    (m) => m.email?.trim().toLowerCase() === normalized
  );

  if (normalized === PRIMARY_ADMIN_EMAIL || matchedMember?.role === 'admin') {
    return {
      role: 'admin',
      operatorName: matchedMember?.name || displayName?.trim() || 'Arya Dewa',
      memberId: matchedMember?.id,
    };
  }

  return null;
}

export async function rotateAccessToken(
  targetRole: 'crew' | 'admin',
  newPlainToken: string
): Promise<{ role: 'crew' | 'admin'; tokenVersion: number; updatedAt: string }> {
  const state = await getAtelierState();
  const hashed = hashTokenScrypt(newPlainToken);
  const current = state.credentials[targetRole];
  const updatedCred: StoredAccessCredential = {
    role: targetRole,
    salt: hashed.salt,
    hash: hashed.hash,
    tokenVersion: current.tokenVersion + 1,
    updatedAt: new Date().toISOString(),
  };

  const nextState: AtelierWorkspaceState = {
    ...state,
    credentials: {
      ...state.credentials,
      [targetRole]: updatedCred,
    },
  };
  await persistAtelierState(nextState);

  return {
    role: targetRole,
    tokenVersion: updatedCred.tokenVersion,
    updatedAt: updatedCred.updatedAt,
  };
}

export function sanitizeImageUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/')) {
    return trimmed;
  }
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    if (trimmed.length > 5_500_000) return null;
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}
