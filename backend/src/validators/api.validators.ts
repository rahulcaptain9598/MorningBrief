import { z } from 'zod';

export const addWatchlistSchema = z.object({
  symbol: z
    .string({ required_error: 'Symbol is required' })
    .trim()
    .min(1, 'Symbol cannot be empty')
    .max(20, 'Symbol is too long')
    .transform((s) => s.toUpperCase()),
});

export const briefDateQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format. Expected YYYY-MM-DD')
    .refine((val) => {
      const parsed = new Date(`${val}T00:00:00Z`);
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(val);
    }, 'Invalid calendar date')
    .optional(),
});
