import { secureHandle } from './validateSender';
import {
  listCustomPrompts,
  addCustomPrompt,
  deleteCustomPrompt,
  type CustomPrompt,
} from '../services/promptStore';
import { ShortString, LongString } from './schemas';
import { z } from 'zod';

const CustomPromptSchema = z.object({
  id: ShortString,
  title: ShortString,
  description: ShortString,
  prompt: LongString,
  category: ShortString,
  image: z.string().max(500_000).optional(), // data-URI can be large
});

export function registerPromptHandlers(): void {
  secureHandle('prompts:listCustom', async () => {
    return listCustomPrompts();
  });

  secureHandle(
    'prompts:addCustom',
    async (_event, data: unknown) => {
      const parsed = CustomPromptSchema.parse(data) as CustomPrompt;
      return addCustomPrompt(parsed);
    },
    { maxPerWindow: 20 },
  );

  secureHandle(
    'prompts:deleteCustom',
    async (_event, id: string) => {
      ShortString.parse(id);
      return deleteCustomPrompt(id);
    },
    { maxPerWindow: 20 },
  );
}
