import { sharedInterests } from './matching';
import type { Profile } from './types';

const list = (xs: string[]) =>
  xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;

/** One warm sentence about what two people have in common, instead of a percentage. */
export function whyYouClick(me: Profile, them: Profile): string {
  const shared = sharedInterests(me.interests, them.interests).map((i) => i.toLowerCase());
  const parts: string[] = [];
  if (shared.length) parts.push(`you both love ${list(shared.slice(0, 3))}`);

  const a = me.lifestyle;
  const b = them.lifestyle;
  const wants = (k: string) => k === 'want' || k === 'have-and-want-more';
  if (wants(a.kids) && wants(b.kids)) parts.push('you both want a family someday');
  else if (a.kids === b.kids) parts.push('you see eye to eye on kids');
  if (a.religion === b.religion && a.religion !== 'Other') parts.push(`you share your ${a.religion} faith`);
  if (a.schedule === b.schedule && a.schedule !== 'flexible') parts.push(a.schedule === 'early-bird' ? "you're both early birds" : "you're both night owls");
  if (a.exercise === b.exercise && (a.exercise === 'daily' || a.exercise === 'regularly')) parts.push('you both like to stay active');

  if (!parts.length) return 'You want the same thing: something real. Start there.';
  const sentence = list(parts.slice(0, 3));
  return sentence.charAt(0).toUpperCase() + sentence.slice(1) + '.';
}
