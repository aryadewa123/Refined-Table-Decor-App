import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { chatMessages, customProps, shiftRecaps, users } from './schema.ts';
import type { DecorTableRecord, GeneratedDecorAssetSpec, RecapPeriod, SetupStatus, TableZone } from '../types.ts';

export async function listShiftRecapsForUid(uid: string): Promise<DecorTableRecord[]> {
  try {
    const rows = await db
      .select({
        recap: shiftRecaps,
      })
      .from(shiftRecaps)
      .innerJoin(users, eq(shiftRecaps.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(shiftRecaps.createdAt));

    return rows.map(({ recap }) => ({
      id: recap.recordKey,
      tableCode: recap.tableCode,
      title: recap.title,
      zone: recap.zone as TableZone,
      leadWorker: recap.leadWorker,
      shiftTime: recap.shiftTime,
      scheduledDate: recap.scheduledDate,
      period: recap.period as RecapPeriod,
      floralRecipe: recap.floralRecipe,
      stemCount: recap.stemCount,
      hoursLogged: recap.hoursLogged,
      status: recap.status as SetupStatus,
      pieces: recap.pieces,
      damagedCount: recap.damagedCount,
      notes: recap.notes,
      imageUrl: recap.imageUrl ?? undefined,
    }));
  } catch (error) {
    console.error('Database query failed in listShiftRecapsForUid:', error);
    throw new Error('Unable to load shift recaps right now.', { cause: error });
  }
}

export async function upsertShiftRecapForUser(userId: number, rec: DecorTableRecord): Promise<DecorTableRecord> {
  try {
    const existing = await db
      .select()
      .from(shiftRecaps)
      .where(and(eq(shiftRecaps.userId, userId), eq(shiftRecaps.recordKey, rec.id)))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(shiftRecaps)
        .set({
          tableCode: rec.tableCode,
          title: rec.title,
          zone: rec.zone,
          leadWorker: rec.leadWorker,
          shiftTime: rec.shiftTime,
          scheduledDate: rec.scheduledDate,
          period: rec.period,
          floralRecipe: rec.floralRecipe,
          stemCount: rec.stemCount,
          hoursLogged: rec.hoursLogged,
          status: rec.status,
          pieces: rec.pieces,
          damagedCount: rec.damagedCount,
          notes: rec.notes,
          imageUrl: rec.imageUrl ?? null,
          updatedAt: new Date(),
        })
        .where(and(eq(shiftRecaps.userId, userId), eq(shiftRecaps.recordKey, rec.id)));
    } else {
      await db.insert(shiftRecaps).values({
        userId,
        recordKey: rec.id,
        tableCode: rec.tableCode,
        title: rec.title,
        zone: rec.zone,
        leadWorker: rec.leadWorker,
        shiftTime: rec.shiftTime,
        scheduledDate: rec.scheduledDate,
        period: rec.period,
        floralRecipe: rec.floralRecipe,
        stemCount: rec.stemCount,
        hoursLogged: rec.hoursLogged,
        status: rec.status,
        pieces: rec.pieces,
        damagedCount: rec.damagedCount,
        notes: rec.notes,
        imageUrl: rec.imageUrl ?? null,
      });
    }
    return rec;
  } catch (error) {
    console.error('Database query failed in upsertShiftRecapForUser:', error);
    throw new Error('Unable to save shift recap.', { cause: error });
  }
}

export async function listCustomPropsForUid(uid: string): Promise<GeneratedDecorAssetSpec[]> {
  try {
    const rows = await db
      .select({ prop: customProps })
      .from(customProps)
      .innerJoin(users, eq(customProps.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(asc(customProps.createdAt));

    return rows.map(({ prop }) => prop.spec);
  } catch (error) {
    console.error('Database query failed in listCustomPropsForUid:', error);
    throw new Error('Unable to load custom 3D table props.', { cause: error });
  }
}

export async function upsertCustomPropForUser(userId: number, spec: GeneratedDecorAssetSpec) {
  try {
    const existing = await db
      .select()
      .from(customProps)
      .where(and(eq(customProps.userId, userId), eq(customProps.propKey, spec.id)))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(customProps)
        .set({ spec })
        .where(and(eq(customProps.userId, userId), eq(customProps.propKey, spec.id)));
    } else {
      await db.insert(customProps).values({
        userId,
        propKey: spec.id,
        spec,
      });
    }
    return spec;
  } catch (error) {
    console.error('Database query failed in upsertCustomPropForUser:', error);
    throw new Error('Unable to save custom 3D prop.', { cause: error });
  }
}

export async function deleteCustomPropForUser(userId: number, propKey: string) {
  try {
    await db
      .delete(customProps)
      .where(and(eq(customProps.userId, userId), eq(customProps.propKey, propKey)));
  } catch (error) {
    console.error('Database query failed in deleteCustomPropForUser:', error);
    throw new Error('Unable to delete custom 3D prop.', { cause: error });
  }
}

export async function listChatMessagesForUid(uid: string) {
  try {
    const rows = await db
      .select({ msg: chatMessages })
      .from(chatMessages)
      .innerJoin(users, eq(chatMessages.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(asc(chatMessages.createdAt));

    return rows.map(({ msg }) => ({
      id: String(msg.id),
      role: msg.role as 'user' | 'model',
      content: msg.content,
      model: msg.model,
      createdAt: msg.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error('Database query failed in listChatMessagesForUid:', error);
    throw new Error('Unable to load chat history.', { cause: error });
  }
}

export async function saveChatMessageForUser(
  userId: number,
  role: 'user' | 'model',
  content: string,
  model: string
) {
  try {
    const [inserted] = await db
      .insert(chatMessages)
      .values({ userId, role, content, model })
      .returning();
    return inserted;
  } catch (error) {
    console.error('Database query failed in saveChatMessageForUser:', error);
    throw new Error('Unable to save chat message.', { cause: error });
  }
}

export async function clearChatMessagesForUser(userId: number) {
  try {
    await db.delete(chatMessages).where(eq(chatMessages.userId, userId));
  } catch (error) {
    console.error('Database query failed in clearChatMessagesForUser:', error);
    throw new Error('Unable to clear chat messages.', { cause: error });
  }
}
