/**
 * Intention's Terms of Use and Privacy Policy, shown in the app (src/app/legal/) and linked from sign-in.
 *
 * These are a plain-language starting point written to match what the app and server actually do.
 * They are NOT legal advice: have a lawyer review them for the places you launch (biometric-data laws
 * such as Illinois' BIPA, GDPR in the EU/UK, PIPEDA and Quebec's Law 25 in Canada) before going live,
 * and fill in the company name and contact address.
 */

export interface LegalSection {
  heading: string;
  body: string[];
}

export interface LegalDoc {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}

export const CONTACT_EMAIL = 'privacy@intention.app';

export const terms: LegalDoc = {
  title: 'Terms of Use',
  updated: 'December 2026',
  intro: 'Intention introduces you to one person a day. These terms are the rules that keep it a good place to meet people. By creating an account you agree to them.',
  sections: [
    {
      heading: 'Who can join',
      body: [
        'You must be at least 18 and legally able to agree to these terms.',
        'You may have one account. It is for you alone: don’t share it or sign in as anyone else.',
        'You may not join if you have been convicted of a violent or sexual offence, or if we have removed you before.',
      ],
    },
    {
      heading: 'Being real',
      body: [
        'Your photos must be of you, recent, and show your face. Your details — name, age, where you live — must be true.',
        'We check new photos and ask for a live selfie to confirm they are you. Trying to get around these checks will end your account.',
      ],
    },
    {
      heading: 'How you treat people',
      body: [
        'Be kind and honest. No harassment, threats, hate, or sexual content anyone hasn’t asked for.',
        'No selling, advertising, scams, or asking for money.',
        'No sharing anyone’s messages, photos or details outside Intention without their permission.',
        'If someone makes you uncomfortable, you can report or block them from their profile or your chat. Reporting someone also ends your match with them.',
        'Don’t try to get your match to end things so you’re introduced to someone sooner. If a conversation clearly shows that, it counts as ending the match yourself, and you’ll meet someone new the next day.',
      ],
    },
    {
      heading: 'Meeting in person',
      body: [
        'We don’t run background checks. Meet in public, tell a friend where you’ll be, and get there and back on your own.',
        'You are responsible for your own interactions with other members, online and off.',
      ],
    },
    {
      heading: 'Your content',
      body: [
        'You own what you post. You give us permission to store it and show it to the people you’re matched with, only to run Intention.',
        'We may remove anything that breaks these terms, and suspend or close accounts that do.',
      ],
    },
    {
      heading: 'Leaving',
      body: ['You can delete your account at any time from your Profile. It deletes your profile, photos, matches and messages straight away.'],
    },
    {
      heading: 'The fine print',
      body: [
        'Intention is provided as it is. We work hard to keep it running and safe, but we can’t promise it will always be available or that every member is who they say they are.',
        'To the extent the law allows, we are not liable for indirect losses or for how other members behave.',
        'We may update these terms. If the changes matter, we’ll tell you in the app before they take effect.',
        `Questions: ${CONTACT_EMAIL}`,
      ],
    },
  ],
};

export const privacy: LegalDoc = {
  title: 'Privacy Policy',
  updated: 'December 2026',
  intro: 'This explains what Intention collects, why, who sees it, and how to delete it. In short: we collect what it takes to find you a good match, we never sell it, and you can delete it whenever you like.',
  sections: [
    {
      heading: 'What we collect',
      body: [
        'Your account: your email or phone number and a password (stored only as a scrambled hash), or the account ID Google or Apple gives us if you sign in with them.',
        'Your profile: name, birthday, gender, who you’d like to meet, interests, lifestyle answers, height and build, and the photos you add.',
        'Your answers to the personality test, and the five scores they give (openness, conscientiousness, extraversion, agreeableness and emotional steadiness). We use them to help choose who you’ll get along with.',
        'Your approximate location, to find people near you. We use it while the app is open, never in the background.',
        'Your matches and the messages you send them.',
        'When someone ends a match with you after you’ve talked, an AI reads that conversation to check you didn’t push them into ending it to get a new match sooner. The verdict is kept for our moderators.',
        'Reports and blocks you make, and reports made about you.',
        'A notification token from your phone, if you turn notifications on, and your time zone so your daily match arrives in the morning.',
      ],
    },
    {
      heading: 'Your face and the photo checks',
      body: [
        'When you add a photo we check that it shows one real adult’s face clearly. When you verify, we compare a live selfie with your photos to confirm they’re you.',
        'These checks use facial analysis, which some laws treat as biometric data. We ask for your consent before doing them, and you can decline — though you’ll need to verify to use Intention.',
        'The checks are carried out for us by an AI service (Anthropic’s Claude), which processes the images only to give us an answer and doesn’t use them to train its models.',
        'We don’t keep your selfie. We don’t create or store a face template or faceprint. We keep only a record that the check passed, linked to the exact photos it checked.',
      ],
    },
    {
      heading: 'Who sees what',
      body: [
        'Your match sees your first name, age, photos, interests, lifestyle answers, height and build, and roughly how far away you are — never your exact birthday, your exact location, your contact details, your preferences, or anything about your personality test.',
        'Nobody else browses profiles. There’s no public feed.',
        'Service providers who help run Intention handle data only on our instructions: hosting, notification delivery, the AI service above, and an image search that catches photos copied from elsewhere on the web.',
        'We share information with authorities only when the law requires it or someone is in danger.',
        'We never sell your data or use it for advertising.',
      ],
    },
    {
      heading: 'How long we keep it',
      body: [
        'For as long as you have an account. When you delete it, your profile, photos, matches, messages, blocks and notification tokens are deleted straight away.',
        'Reports you made about others are kept, without your name, so we can keep people safe. Reports about you are kept for as long as needed to keep others safe.',
      ],
    },
    {
      heading: 'Your choices',
      body: [
        'You can see and change your profile at any time, and delete your account from your Profile.',
        'You can turn notifications and location off in your phone’s settings.',
        `You can ask us for a copy of your data, or ask any other privacy question, at ${CONTACT_EMAIL}.`,
      ],
    },
    {
      heading: 'Children',
      body: ['Intention is only for adults. If we learn that someone under 18 has an account, we delete it.'],
    },
    {
      heading: 'Changes',
      body: ['If we change this policy in a way that matters, we’ll tell you in the app first.'],
    },
  ],
};

export const legalDocs = { terms, privacy };
export type LegalDocName = keyof typeof legalDocs;
