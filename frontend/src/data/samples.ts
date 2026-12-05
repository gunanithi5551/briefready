export interface SampleRequest {
  id: string;
  label: string;
  shortDescription: string;
  text: string;
}

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: "vague-oneliner",
    label: "Vague 1-Liner",
    shortDescription: "Minimal prompt with unanchored adjectives",
    text: "Build a modern website quickly",
  },
  {
    id: "messy-chat",
    label: "Messy Startup Chat",
    shortDescription: "Informal Slack/WhatsApp message with partial features & gaps",
    text:
      "hey!! quick ask — we need a clean responsive web app for our beta launch soon (ideally next month?). " +
      "Users should be able to sign up with Google OAuth, search and filter our vendor directory, and pay via Stripe. " +
      "Budget is kinda tight/standard, maybe around $4k? Let us know ASAP — oh and we haven't finalized logo or copy yet lol",
  },
  {
    id: "detailed-email",
    label: "Detailed Email with Hidden Gaps",
    shortDescription: "Concrete pages & features, missing deadline, hosting & DoD",
    text:
      "Subject: Website Rebuild Scope for Northstar Legal\n\n" +
      "Hi team,\n\n" +
      "We need a 6-page marketing website built in Next.js and Tailwind CSS for Northstar Legal " +
      "(Home, Practice Areas, Attorney Directory, Case Studies, Insights Blog, and Contact). " +
      "Required features include a CMS-backed Insights Blog, attorney search filter, and a multi-step consultation contact form.\n\n" +
      "Target device support covers mobile (375px), tablet, and desktop viewports, with a strict budget ceiling of $12,000.\n\n" +
      "Looking forward to your proposal and kickoff steps.",
  },
];
