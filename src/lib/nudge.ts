import type { ChatMessage } from './types';

const HOUR = 60 * 60 * 1000;

/**
 * A gentle prompt when the conversation has gone quiet, so a good match doesn't fade out by accident.
 * Their message unanswered for 12 hours, or yours unanswered for two days.
 */
export function quietNudge(
  messages: ChatMessage[],
  name: string,
  now: number = Date.now(),
): string | null {
  const last = messages[messages.length - 1];
  if (!last) return null;
  const since = now - new Date(last.sentAt).getTime();
  if (!last.fromMe && since > 12 * HOUR)
    return `${name} is waiting to hear from you. Even a short reply keeps things going.`;
  if (last.fromMe && since > 48 * HOUR)
    return `It's been quiet for a couple of days. Ask ${name} something new, or let them go kindly from Matches if it's not right.`;
  return null;
}
