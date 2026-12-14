import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

import { client, MODEL } from './claude.js';

/** One message of the conversation, from the point of view of the person who was let go. */
export interface Line {
  from: 'let-go' | 'ended';
  text: string;
}

export const EndingVerdict = z.object({
  provoked: z
    .boolean()
    .describe('True only if the person who was let go clearly tried, on purpose, to get the other person to end the match.'),
  confidence: z.enum(['low', 'medium', 'high']).describe('How clear the messages make it.'),
  reason: z.string().describe('One neutral sentence for a moderator, quoting or describing the deciding messages. No speculation.'),
});
export type EndingVerdict = z.infer<typeof EndingVerdict>;

const SYSTEM = `You review how a match ended on Intention, an app that introduces people to one person at a time. When someone says "Not for me", they wait until tomorrow for someone new, but the person they let go gets someone new straight away. Some people try to exploit this: instead of ending a match themselves, they push the other person into ending it.

Decide whether the person who was let go did that on purpose. Clear signs:
- asking or urging the other person to unmatch, skip, reject or "hit Not for me";
- saying they want someone new or are only waiting to be let go;
- being deliberately rude, crude, insulting or off-putting in a way that reads as aimed at ending the match rather than as a real attempt to talk.

These are NOT provocation: being awkward, shy, brief or slow to reply; disagreeing politely; saying honestly that they don't feel a spark; simply not being a good fit; a conversation that fizzled; or the other person ending things for reasons of their own. Rudeness on its own is a matter for reports, not this check, unless it looks aimed at getting let go.

Be fair and careful: a wrong "yes" costs an innocent person a day. Answer provoked = true only when the messages make it clear, and use confidence "high" only when there is little room for another reading.`;

/** The AI's verdict, or null if it declined or failed (the member then gets the benefit of the doubt). */
export async function judgeEnding(lines: Line[], names: { letGo: string; ended: string }): Promise<EndingVerdict | null> {
  const transcript = lines
    .slice(-60)
    .map((l) => `${l.from === 'let-go' ? names.letGo : names.ended}: ${l.text.slice(0, 500)}`)
    .join('\n');
  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 2000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: betaZodOutputFormat(EndingVerdict) },
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: `${names.ended} ended the match with ${names.letGo}. Their conversation, oldest first:\n\n${transcript}\n\nDid ${names.letGo} deliberately try to get ${names.ended} to end it?`,
      },
    ],
  });
  if (response.stop_reason === 'refusal') return null;
  return response.parsed_output ?? null;
}
