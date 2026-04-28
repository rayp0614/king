import { z } from 'zod';

// ---------------------------------------------------------------------------
// Reusable primitives
// ---------------------------------------------------------------------------

/** Short user-facing strings (names, labels). */
export const ShortString = z.string().min(1).max(500);

/** Medium-length strings (URLs, descriptions). */
export const MediumString = z.string().max(2_000);

/** Long text (prompts, messages). */
export const LongString = z.string().max(50_000);

/** UUID-format identifier. */
export const IdString = z.string().uuid();

/** Positive finite number. */
export const PositiveNumber = z.number().finite().positive();

/** Non-negative finite integer. */
export const NonNegInt = z.number().int().nonnegative().finite();

/** Max file buffer size: 20 MB. */
const MAX_FILE_BYTES = 20 * 1024 * 1024;

/** A file payload from the renderer (name + raw bytes). */
export const FilePayload = z.object({
  name: ShortString,
  buffer: z
    .instanceof(Uint8Array)
    .refine((b) => b.byteLength <= MAX_FILE_BYTES, `File exceeds ${MAX_FILE_BYTES / 1024 / 1024}MB limit`),
});

// ---------------------------------------------------------------------------
// Entity schemas
// ---------------------------------------------------------------------------

export const EntityType = z.enum(['characters', 'products']);

export const EntityCreateSchema = z.object({
  name: ShortString,
  files: z.array(FilePayload).min(1).max(14),
  productType: ShortString.optional(),
});

export const EntityUpdateSchema = z.object({
  name: ShortString,
  existingImages: z.array(MediumString).max(50),
  newFiles: z.array(FilePayload).max(14),
  productType: ShortString.optional(),
});

// ---------------------------------------------------------------------------
// Image schemas
// ---------------------------------------------------------------------------

export const ImageSaveSchema = z.object({
  url: MediumString,
  prompt: LongString,
  aspectRatio: z.string().max(20),
});

export const ImageListSchema = z.object({
  cursor: z.string().max(200).optional(),
  limit: z.number().int().min(1).max(100).optional(),
});

// ---------------------------------------------------------------------------
// Generation schemas
// ---------------------------------------------------------------------------

export const GenerateImageSchema = z.object({
  prompt: LongString,
  aspectRatio: z.string().max(20),
  resolution: z.string().max(10),
  outputFormat: z.string().max(10),
  imageUrls: z.array(MediumString).max(14),
  modelVariant: z.enum(['nano_banana_pro', 'gpt_image_2']).optional(),
});

// ---------------------------------------------------------------------------
// API Key schemas
// ---------------------------------------------------------------------------

export const ApiKeySetSchema = z.object({
  service: ShortString,
  key: z.string().min(1).max(2_000),
});

export const ApiKeyDeleteSchema = z.object({
  service: ShortString,
});

// ---------------------------------------------------------------------------
// Ad Reference schemas
// ---------------------------------------------------------------------------

export const AdReferenceCreateSchema = z.object({
  file: FilePayload,
  width: PositiveNumber,
  height: PositiveNumber,
  aspectRatio: z.string().max(20),
});

// ---------------------------------------------------------------------------
// File download schema
// ---------------------------------------------------------------------------

export const FileDownloadSchema = z.object({
  url: MediumString,
  filename: ShortString,
});

// ---------------------------------------------------------------------------
// Facebook Ads schemas
// ---------------------------------------------------------------------------

export const FbSaveCredentialsSchema = z.object({
  accessToken: z.string().min(1).max(2_000),
  defaultAdAccountId: z.string().max(200).optional(),
  defaultPageId: z.string().max(200).optional(),
});

const FbObjective = z.enum([
  'OUTCOME_AWARENESS',
  'OUTCOME_ENGAGEMENT',
  'OUTCOME_LEADS',
  'OUTCOME_SALES',
  'OUTCOME_TRAFFIC',
  'OUTCOME_APP_PROMOTION',
]);

const FbCtaType = z.enum([
  'SHOP_NOW',
  'LEARN_MORE',
  'SIGN_UP',
  'BOOK_TRAVEL',
  'CONTACT_US',
  'DOWNLOAD',
  'GET_OFFER',
  'GET_QUOTE',
  'SUBSCRIBE',
  'WATCH_MORE',
  'APPLY_NOW',
  'ORDER_NOW',
  'BUY_NOW',
  'NO_BUTTON',
]);

export const FbCreateAdSchema = z.object({
  adAccountId: z.string().max(200).optional(),
  pageId: z.string().max(200).optional(),
  campaignId: z.string().max(200).optional(),
  newCampaign: z
    .object({
      name: ShortString,
      objective: FbObjective,
    })
    .optional(),
  adSetId: z.string().max(200).optional(),
  newAdSet: z
    .object({
      name: ShortString,
      dailyBudget: PositiveNumber,
      countries: z.array(z.string().length(2)).min(1).max(50),
      ageMin: z.number().int().min(13).max(65),
      ageMax: z.number().int().min(13).max(65),
    })
    .optional(),
  ad: z.object({
    name: ShortString,
    headline: ShortString,
    message: LongString,
    link: MediumString,
    ctaType: FbCtaType,
    status: z.enum(['ACTIVE', 'PAUSED']),
  }),
  image: z.object({
    filename: ShortString,
    bytes: z.instanceof(Uint8Array).or(z.instanceof(ArrayBuffer)),
  }),
});

// ---------------------------------------------------------------------------
// Google Ads schemas
// ---------------------------------------------------------------------------

export const GAdsCampaignIdSchema = z.object({
  campaignId: z.string().min(1).max(200),
  customerId: z.string().max(200).optional(),
});

export const GAdsBudgetSchema = z.object({
  budgetId: z.string().min(1).max(200),
  amountMicros: z.number().int().nonnegative(),
  customerId: z.string().max(200).optional(),
});

// ---------------------------------------------------------------------------
// Shopify schemas
// ---------------------------------------------------------------------------

export const ShopifySaveSchema = z.object({
  shopDomain: z.string().min(1).max(200),
  accessToken: z.string().min(1).max(2_000),
});

// ---------------------------------------------------------------------------
// Telegram schemas
// ---------------------------------------------------------------------------

export const TelegramSaveTokenSchema = z.object({
  botToken: z.string().min(1).max(500),
});

export const TelegramSendMessageSchema = z.object({
  chatId: z.union([z.string().min(1).max(200), z.number()]),
  text: LongString,
});

// ---------------------------------------------------------------------------
// Pagination helper (shared across platform list endpoints)
// ---------------------------------------------------------------------------

export const OptionalLimit = z.number().int().min(1).max(200).optional();

export const OptionalIdString = z.string().max(200).optional();
