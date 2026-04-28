import log from 'electron-log/main';
import {
  getFacebookCredentials,
  setFacebookCredentials,
  resolveAdAccountId,
} from '../services/facebookCredentials';
import {
  validateToken,
  listAdAccounts,
  listPages,
  listCampaigns,
  listAdSets,
  createAdEndToEnd,
  exchangeForLongLivedToken,
  beginFacebookOAuth,
  FacebookApiError,
  type EndToEndInput,
} from '../services/facebookAdsClient';
import { secureHandle } from './validateSender';
import { FbSaveCredentialsSchema, FbCreateAdSchema, OptionalIdString } from './schemas';

/**
 * Wrap a handler so FB API errors come back to the renderer as a clean
 * `{ message, code, fbtraceId }` shape that the wizard can display verbatim.
 * Anything else is rethrown so the IPC bridge can serialise it normally.
 */
function wrap<A extends unknown[], R>(fn: (...args: A) => Promise<R>): (...args: A) => Promise<R> {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof FacebookApiError) {
        log.warn('[fb] api error', err.message, { code: err.code, fbtraceId: err.fbtraceId });
        const e = new Error(err.message) as Error & {
          code?: number | string;
          fbtraceId?: string;
        };
        e.code = err.code;
        e.fbtraceId = err.fbtraceId;
        throw e;
      }
      throw err;
    }
  };
}

function requireCreds() {
  const creds = getFacebookCredentials();
  if (!creds) throw new Error('Facebook is not connected. Save an access token in API Keys.');
  return creds;
}

export function registerFacebookAdsHandlers(): void {
  secureHandle(
    'facebookAds:status',
    wrap(async () => {
      const creds = getFacebookCredentials();
      return {
        connected: !!creds,
        defaultAdAccountId: creds?.defaultAdAccountId,
        defaultPageId: creds?.defaultPageId,
        expiresAt: creds?.expiresAt,
      };
    }),
  );

  secureHandle(
    'facebookAds:saveCredentials',
    wrap(async (_event, input: unknown) => {
      const parsed = FbSaveCredentialsSchema.parse(input);
      const inputToken = parsed.accessToken.trim();

      // If FACEBOOK_APP_ID/_SECRET are configured, swap the short-lived token
      // for a 60-day long-lived one before persisting.
      const exchanged = await exchangeForLongLivedToken(inputToken);
      const accessToken = exchanged.accessToken;

      // Validate up front so the user gets immediate feedback on bad scopes.
      const result = await validateToken({ accessToken });

      // Auto-pick first account / page if user left those blank.
      const defaultAdAccountId =
        parsed.defaultAdAccountId?.trim() || result.adAccounts[0]?.id || undefined;
      const defaultPageId = parsed.defaultPageId?.trim() || result.pages[0]?.id || undefined;

      await setFacebookCredentials({
        accessToken,
        defaultAdAccountId,
        defaultPageId,
        expiresAt: exchanged.expiresAt,
      });
      return {
        adAccountCount: result.adAccounts.length,
        pageCount: result.pages.length,
        defaultAdAccountId,
        defaultPageId,
      };
    }),
    { maxPerWindow: 10 },
  );

  secureHandle(
    'facebookAds:beginOAuth',
    wrap(async () => {
      const { accessToken: shortLived } = await beginFacebookOAuth();
      const exchanged = await exchangeForLongLivedToken(shortLived);
      const accessToken = exchanged.accessToken;
      const result = await validateToken({ accessToken });
      const defaultAdAccountId = result.adAccounts[0]?.id;
      const defaultPageId = result.pages[0]?.id;
      await setFacebookCredentials({
        accessToken,
        defaultAdAccountId,
        defaultPageId,
        expiresAt: exchanged.expiresAt,
      });
      return {
        adAccountCount: result.adAccounts.length,
        pageCount: result.pages.length,
        defaultAdAccountId,
        defaultPageId,
      };
    }),
    { maxPerWindow: 5, windowMs: 30_000 },
  );

  secureHandle(
    'facebookAds:listAdAccounts',
    wrap(async () => listAdAccounts(requireCreds())),
  );

  secureHandle(
    'facebookAds:listPages',
    wrap(async () => listPages(requireCreds())),
  );

  secureHandle(
    'facebookAds:listCampaigns',
    wrap(async (_event, adAccountId?: string) => {
      OptionalIdString.parse(adAccountId);
      const creds = requireCreds();
      const id = resolveAdAccountId(creds, adAccountId);
      return listCampaigns(creds, id);
    }),
  );

  secureHandle(
    'facebookAds:listAdSets',
    wrap(async (_event, adAccountId?: string, campaignId?: string) => {
      OptionalIdString.parse(adAccountId);
      OptionalIdString.parse(campaignId);
      const creds = requireCreds();
      const id = resolveAdAccountId(creds, adAccountId);
      return listAdSets(creds, id, campaignId);
    }),
  );

  secureHandle(
    'facebookAds:createAd',
    wrap(async (_event, request: unknown) => {
      const parsed = FbCreateAdSchema.parse(request);
      const creds = requireCreds();
      const adAccountId = resolveAdAccountId(creds, parsed.adAccountId);
      const pageId = parsed.pageId?.trim() || creds.defaultPageId;
      if (!pageId) throw new Error('No page selected. Pass pageId or save a default.');

      const buffer = Buffer.from(parsed.image.bytes as ArrayBuffer);

      const e2e: EndToEndInput = {
        ...(parsed.campaignId
          ? { campaignId: parsed.campaignId }
          : parsed.newCampaign
            ? {
                campaign: {
                  name: parsed.newCampaign.name,
                  objective: parsed.newCampaign.objective,
                  specialAdCategories: [],
                },
              }
            : {}),
        ...(parsed.adSetId
          ? { adSetId: parsed.adSetId }
          : parsed.newAdSet
            ? {
                adSet: {
                  name: parsed.newAdSet.name,
                  dailyBudget: parsed.newAdSet.dailyBudget,
                  targeting: {
                    countries: parsed.newAdSet.countries,
                    ageMin: parsed.newAdSet.ageMin,
                    ageMax: parsed.newAdSet.ageMax,
                  },
                },
              }
            : {}),
        pageId,
        image: { bytes: buffer, filename: parsed.image.filename },
        creative: {
          name: parsed.ad.name,
          message: parsed.ad.message,
          headline: parsed.ad.headline,
          link: parsed.ad.link,
          ctaType: parsed.ad.ctaType,
        },
        ad: { name: parsed.ad.name, status: parsed.ad.status },
      };

      const result = await createAdEndToEnd(creds, adAccountId, e2e);
      return { ...result, adAccountId };
    }),
    { maxPerWindow: 10, windowMs: 30_000 },
  );
}
