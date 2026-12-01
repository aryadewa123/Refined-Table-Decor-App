import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { DecorTableRecord, GeneratedDecorAssetSpec } from '../types';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const VALID_ZONES = new Set([
  'Grand Conservatory',
  'Courtyard Terrace',
  'Glasshouse Pavilion',
  'Velvet Alcove',
]);
const VALID_PERIODS = new Set(['today', 'week', 'month']);
const VALID_STATUSES = new Set(['verified', 'in_setup', 'ready', 'needs_attention']);

export function sanitizeId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}-${Date.now()}`;
}

export function clampString(raw: string | undefined, max: number, fallback = ''): string {
  const str = (raw ?? '').trim();
  if (!str) return fallback.slice(0, max);
  return str.slice(0, max);
}

export function sanitizeRecapForFirestore(ownerUid: string, rec: DecorTableRecord) {
  const safeId = sanitizeId(rec.id, 'rec');
  return {
    id: safeId,
    ownerUid,
    tableCode: clampString(rec.tableCode, 32, 'TBL-01'),
    title: clampString(rec.title, 120, 'Untitled Setup'),
    zone: VALID_ZONES.has(rec.zone) ? rec.zone : 'Grand Conservatory',
    leadWorker: clampString(rec.leadWorker, 80, 'Atelier Crew'),
    shiftTime: clampString(rec.shiftTime, 64, '09:00 – 13:00'),
    scheduledDate: /^\d{4}-\d{2}-\d{2}$/.test(rec.scheduledDate)
      ? rec.scheduledDate
      : '2026-11-27',
    period: VALID_PERIODS.has(rec.period) ? rec.period : 'today',
    floralRecipe: clampString(rec.floralRecipe, 240, 'Seasonal Poppies'),
    stemCount: Math.max(0, Math.min(10000, Math.round(rec.stemCount || 0))),
    hoursLogged: Math.max(0, Math.min(72, Number(rec.hoursLogged || 0))),
    status: VALID_STATUSES.has(rec.status) ? rec.status : 'in_setup',
    linens: Math.max(0, Math.min(2000, Math.round(rec.pieces.linens || 0))),
    chargers: Math.max(0, Math.min(2000, Math.round(rec.pieces.chargers || 0))),
    tapers: Math.max(0, Math.min(2000, Math.round(rec.pieces.tapers || 0))),
    vessels: Math.max(0, Math.min(2000, Math.round(rec.pieces.vessels || 0))),
    stemware: Math.max(0, Math.min(2000, Math.round(rec.pieces.stemware || 0))),
    damagedCount: Math.max(0, Math.min(500, Math.round(rec.damagedCount || 0))),
    notes: clampString(rec.notes, 600, ''),
  };
}

export function sanitizePropForFirestore(ownerUid: string, spec: GeneratedDecorAssetSpec) {
  const safeId = sanitizeId(spec.id, 'prop');
  return {
    id: safeId,
    ownerUid,
    name: clampString(spec.name, 80, 'Decor Prop'),
    category: spec.category,
    materialFinish: spec.materialFinish,
    primaryColorHex: clampString(spec.primaryColorHex, 12, '#C43C32'),
    secondaryColorHex: clampString(spec.secondaryColorHex, 12, '#3B3530'),
    positionX: Math.max(-5, Math.min(5, Number(spec.positionX || 0))),
    positionZ: Math.max(-5, Math.min(5, Number(spec.positionZ || 0))),
    rotationY: Math.max(-10, Math.min(10, Number(spec.rotationY || 0))),
    scaleFactor: Math.max(0.2, Math.min(3, Number(spec.scaleFactor || 1))),
  };
}
