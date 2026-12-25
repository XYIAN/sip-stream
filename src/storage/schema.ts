import * as z from 'zod/mini';
import type { Card, CustomCard, Game } from '@/domain/types';
import { DATA_VERSION, type AppData } from './app-data';

const count = z.number().check(z.int(), z.nonnegative());
const target = z.enum(['nobody', 'drawer', 'everyone', 'neighbours', 'one-other', 'one', 'any']);

const card: z.ZodMiniType<Card> = z.object({
  id: z.string(),
  title: z.string(),
  text: z.string(),
  target,
  sips: count,
  special: z.optional(z.enum(['mate', 'question-master', 'house-rule'])),
  face: z.optional(
    z.object({
      rank: z.enum(['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']),
      suit: z.enum(['spades', 'hearts', 'diamonds', 'clubs']),
    })
  ),
});

const customCard: z.ZodMiniType<CustomCard> = z.object({
  id: z.string(),
  text: z.string(),
  target,
  sips: count,
});

const game: z.ZodMiniType<Game> = z
  .object({
    id: z.string(),
    type: z.enum(['kings-cup', 'never-have-i-ever', 'custom-deck']),
    alcoholFree: z.boolean(),
    players: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        sipping: z.boolean(),
        playing: z.boolean(),
        owed: count,
        taken: count,
      })
    ),
    turnId: z.string(),
    deck: z.array(card),
    current: z.nullable(card),
    kings: count,
    mates: z.array(z.tuple([z.string(), z.string()])),
    questionMasterId: z.nullable(z.string()),
    houseRules: z.array(z.string()),
    prompts: z.array(z.object({ playerId: z.string(), kind: z.enum(['water', 'stop']) })),
    log: z.array(
      z.object({
        at: z.number(),
        kind: z.enum([
          'drew',
          'owes',
          'took',
          'passed',
          'mate',
          'question-master',
          'house-rule',
          'joined',
          'left',
          'no-sips',
          'sips-again',
          'water',
          'alcohol-free',
          'finished',
        ]),
        names: z.array(z.string()),
        count: z.optional(count),
        text: z.optional(z.string()),
      })
    ),
    startedAt: z.number(),
    finishedAt: z.nullable(z.number()),
  })
  .check(
    z.refine(({ players, turnId }) => players.some(({ id, playing }) => id === turnId && playing))
  );

export const appDataSchema: z.ZodMiniType<AppData> = z.object({
  version: z.literal(DATA_VERSION),
  audience: z.nullable(z.enum(['adults', 'alcohol-free'])),
  roster: z.array(z.object({ name: z.string(), sipping: z.boolean() })),
  customCards: z.array(customCard),
  game: z.nullable(game),
  past: z.array(game),
});
