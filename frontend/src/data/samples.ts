export interface SampleRequest {
  id: string;
  label: string;
  shortDescription: string;
  text: string;
  sampleReply: string;
}

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: "vague-oneliner",
    label: "Vague 1-Liner",
    shortDescription: "Minimal prompt with unanchored adjectives",
    text: "Build a modern website quickly",
    sampleReply:
      "Thanks for the questions! Actually, instead of a simple website, we need a 5-page Next.js web portal (Home, About, Services, Pricing, Contact) with a lead capture form.\n" +
      "Budget ceiling is $6,500, target launch is May 30, 2026 (6-week timeline, not rushed), we will provide all copy and logo assets, and Definition of Done is Lighthouse 90+ on mobile and desktop.",
  },
  {
    id: "messy-chat",
    label: "Messy Startup Chat",
    shortDescription: "Informal Slack/WhatsApp message with partial features & gaps",
    text:
      "hey!! quick ask — we need a clean responsive web app for our beta launch soon (ideally next month?). " +
      "Users should be able to sign up with Google OAuth, search and filter our vendor directory, and pay via Stripe. " +
      "Budget is kinda tight/standard, maybe around $4k? Let us know ASAP — oh and we haven't finalized logo or copy yet lol",
    sampleReply:
      "Good catch on the details! Quick update from our co-founder:\n" +
      "- Budget: we actually got approved for $7,500 max (up from $4k).\n" +
      "- Timeline: hard launch deadline is June 15, 2026.\n" +
      "- Responsibilities: our team will deliver final logo and copy by May 25, and your team handles Vercel deployment and Stripe webhook setup.\n" +
      "- Definition of Done: Google OAuth, directory filter, and Stripe checkout all pass end-to-end QA on mobile and desktop.",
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
    sampleReply:
      "Hi team,\n\n" +
      "Following up on your questions:\n" +
      "1. Page count & Budget update: Partners asked to expand this to an 8-page website (adding Careers and Client Portal Landing), and our revised strict budget ceiling is $15,500.\n" +
      "2. Timeline: Target launch is July 10, 2026, with staging review on July 1.\n" +
      "3. Responsibilities & Hosting: Northstar Legal will provide all attorney bios, headshots, and legal copy; your team will deploy to our Vercel account and configure Sanity CMS.\n" +
      "4. Definition of Done: WCAG 2.1 AA accessibility check, mobile 375px QA sign-off, and zero console errors on production.",
  },
];
