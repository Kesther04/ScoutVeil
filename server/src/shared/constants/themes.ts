/** Directions a software company's messaging can take. */
export const MESSAGE_THEMES: [string, RegExp][] = [
  [
    "enterprise",
    /\b(?:enterprises?|large (?:teams|organi[sz]ations|companies)|fortune (?:500|1000)|global (?:teams|companies)|mission[- ]critical|at scale|procurement)\b/i,
  ],
  [
    "small teams",
    /\b(?:start-?ups?|small (?:teams?|business(?:es)?)|smbs?|founders?|solo(?:preneurs?)?|freelancers?|indie)\b/i,
  ],
  [
    "AI",
    /\b(?:ai|a\.i\.|artificial intelligence|agents?|agentic|copilot|llms?|machine learning|gpt)\b/i,
  ],
  [
    "security and compliance",
    /\b(?:security|secure|compliance|compliant|soc ?2|iso ?27001|hipaa|gdpr|sso|audit logs?|privacy|trust center)\b/i,
  ],
  [
    "price and value",
    /\b(?:affordable|cheaper|lower (?:price|cost)s?|save money|free (?:plan|forever|tier)|half the (?:price|cost)|no hidden)\b/i,
  ],
  ["developers", /\b(?:developers?|apis?|sdks?|open[- ]source|cli|webhooks?|engineers)\b/i],
  ["mobile", /\b(?:mobile|ios|android|iphone|app store|on the go)\b/i],
  [
    "all-in-one platform",
    /\b(?:all[- ]in[- ]one|platform|suite|single place|one place|ecosystem)\b/i,
  ],
];
