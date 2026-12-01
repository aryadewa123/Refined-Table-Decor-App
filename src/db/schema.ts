import { relations } from 'drizzle-orm';
import {
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { GeneratedDecorAssetSpec, TablePieces } from '../types.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const shiftRecaps = pgTable('shift_recaps', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  recordKey: text('record_key').notNull(),
  tableCode: text('table_code').notNull(),
  title: text('title').notNull(),
  zone: text('zone').notNull(),
  leadWorker: text('lead_worker').notNull(),
  shiftTime: text('shift_time').notNull(),
  scheduledDate: text('scheduled_date').notNull().default('2026-11-27'),
  period: text('period').notNull(),
  floralRecipe: text('floral_recipe').notNull(),
  stemCount: integer('stem_count').notNull().default(0),
  hoursLogged: doublePrecision('hours_logged').notNull().default(0),
  status: text('status').notNull().default('in_setup'),
  pieces: jsonb('pieces').$type<TablePieces>().notNull(),
  damagedCount: integer('damaged_count').notNull().default(0),
  notes: text('notes').notNull().default(''),
  imageUrl: text('image_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const customProps = pgTable('custom_props', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  propKey: text('prop_key').notNull(),
  spec: jsonb('spec').$type<GeneratedDecorAssetSpec>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(),
  content: text('content').notNull(),
  model: text('model').notNull().default('gemini-4-hydrogen'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  shiftRecaps: many(shiftRecaps),
  customProps: many(customProps),
  chatMessages: many(chatMessages),
}));

export const shiftRecapsRelations = relations(shiftRecaps, ({ one }) => ({
  owner: one(users, {
    fields: [shiftRecaps.userId],
    references: [users.id],
  }),
}));

export const customPropsRelations = relations(customProps, ({ one }) => ({
  owner: one(users, {
    fields: [customProps.userId],
    references: [users.id],
  }),
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  owner: one(users, {
    fields: [chatMessages.userId],
    references: [users.id],
  }),
}));
