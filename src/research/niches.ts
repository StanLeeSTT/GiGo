export interface ResearchNiche {
  id: string;
  name: string;
  focus: string;
  signals: string[];
  riskChecks: string[];
}

/**
 * GiGo's default research portfolio. These are discovery priorities, not
 * endorsements or instructions to invest, purchase, contact or publish.
 */
export const RESEARCH_NICHES: readonly ResearchNiche[] = [
  { id: "ai-automation", name: "AI automation and AI agents", focus: "Practical agent workflows, business process automation, model capabilities, open-source tools and measurable time or cost savings.", signals: ["repeated workflow pain", "active buyer questions", "reliable task completion", "clear cost or time savings"], riskChecks: ["benchmark claims", "data handling", "model/provider costs", "human review for consequential actions"] },
  { id: "digital-products", name: "Digital products and online education", focus: "Guides, templates, courses, workbooks, memberships and practical knowledge products solving a specific buyer problem.", signals: ["search demand", "communities asking for help", "existing paid alternatives", "clear transformation or deliverable"], riskChecks: ["copyright and source rights", "credential claims", "refund expectations", "actual buyer willingness to pay"] },
  { id: "creator-economy", name: "Creator economy and partnerships", focus: "Creator businesses, audience needs, sponsorship fit, creator-led products, distribution partnerships and evidence-backed partner discovery.", signals: ["consistent relevant views", "audience questions", "authentic engagement", "commercial fit"], riskChecks: ["fake engagement", "audience mismatch", "undisclosed sponsorships", "contact consent and platform rules"] },
  { id: "affiliate-marketing", name: "Affiliate and performance marketing", focus: "Affiliate programmes, attribution, commissions, conversion journeys, partner economics and compliant performance campaigns.", signals: ["transparent commission terms", "buyer intent", "conversion evidence", "reliable tracking"], riskChecks: ["misleading earnings claims", "cookie/privacy compliance", "reversal and refund terms", "programme eligibility"] },
  { id: "saas-microsaas", name: "SaaS and micro-SaaS", focus: "Narrow software problems, underserved workflows, recurring-revenue products, competitor gaps and low-cost MVP opportunities.", signals: ["frequent painful task", "workarounds or spreadsheets", "repeat usage", "reachable buyer segment"], riskChecks: ["hosting/API cost", "security and privacy", "support burden", "incumbent competition"] },
  { id: "ecommerce-commerce", name: "E-commerce and social commerce", focus: "Product categories, buying behaviour, storefront operations, fulfilment, customer experience and commerce automation.", signals: ["verified demand", "repeat purchases", "clear differentiation", "manageable fulfilment"], riskChecks: ["supplier reliability", "returns and consumer rights", "shipping costs", "inventory and cash-flow exposure"] },
  { id: "sme-digitisation", name: "SME digitisation and local-business services", focus: "Affordable digital tools and services for small businesses, especially validated needs in Nigeria and African markets when geography is relevant.", signals: ["manual business processes", "poor digital presence", "owner interviews or public demand", "clear service outcomes"], riskChecks: ["local operating constraints", "ability to pay", "data protection", "service delivery capacity"] },
  { id: "fintech-payments", name: "Fintech, payments and financial inclusion", focus: "Payment infrastructure, merchant tools, reconciliation, remittances, financial access and business finance software.", signals: ["documented payment friction", "merchant demand", "regulatory clarity", "reliable infrastructure"], riskChecks: ["licensing and regulation", "fraud and consumer harm", "custody of funds", "never initiate financial actions"] },
  { id: "crypto-web3", name: "Crypto, Web3 and blockchain infrastructure", focus: "Developer tools, blockchain infrastructure, security, DeFi mechanisms, tokenisation and verifiable ecosystem activity.", signals: ["working product", "public code and builders", "real usage", "independent technical evidence"], riskChecks: ["token promotion and conflicts", "rug-pull or fraud indicators", "security audits", "volatility; research only, no investment execution"] },
  { id: "property-hospitality", name: "Real estate, short-let and hospitality technology", focus: "Property marketing, listing operations, guest experience, visual media services, pricing workflows and hospitality automation.", signals: ["operator pain", "occupancy or conversion evidence", "service gaps", "repeatable delivery"], riskChecks: ["local laws and licences", "property/guest privacy", "seasonality", "no unverified income or occupancy claims"] },
  { id: "marketing-growth", name: "Digital marketing, SEO and audience growth", focus: "Search demand, content distribution, conversion optimisation, email funnels, analytics and measurable customer acquisition.", signals: ["search intent", "content gaps", "conversion friction", "measurable channel performance"], riskChecks: ["platform policy", "spam and consent", "attribution quality", "claims supported by results"] },
  { id: "skills-careers", name: "Skills, careers and workforce learning", focus: "High-demand skills, practical training gaps, career transitions, professional workflows and education technology.", signals: ["job-posting patterns", "employer skill requirements", "learner pain points", "portfolio-based outcomes"], riskChecks: ["outdated labour-market data", "credential misrepresentation", "learner privacy", "guaranteed-job claims"] }
] as const;

export const RESEARCH_OPPORTUNITY_SCORE = [
  { id: "demand", label: "Demonstrated demand", weight: 20 },
  { id: "evidence", label: "Evidence quality and independent corroboration", weight: 20 },
  { id: "pain", label: "Severity and frequency of customer problem", weight: 15 },
  { id: "feasibility", label: "Low-cost feasibility and execution fit", weight: 15 },
  { id: "monetization", label: "Plausible monetisation and unit economics", weight: 15 },
  { id: "distribution", label: "Reachable distribution and partner access", weight: 10 },
  { id: "risk", label: "Risk and compliance readiness", weight: 5 }
] as const;

export function getResearchNicheGuidance(): string {
  const niches = RESEARCH_NICHES.map((niche, index) =>
    `${index + 1}. ${niche.name}: ${niche.focus} Signals: ${niche.signals.join(", ")}. Check: ${niche.riskChecks.join(", ")}.`
  );
  const scoring = RESEARCH_OPPORTUNITY_SCORE.map((item) => `${item.label} ${item.weight}/100`).join("; ");
  return [
    "DEFAULT RESEARCH PORTFOLIO (priorities, not assumptions or endorsements):",
    ...niches,
    `OPPORTUNITY SCORING: ${scoring}. Score only dimensions supported by evidence; mark missing dimensions unknown and do not fabricate a total. Risk is a readiness assessment, not a reason to ignore legal or safety blockers.`,
    "RESEARCH RULES: Choose niches based on the user's actual question and geography; do not force every brief into every niche. Consider Nigeria/Africa opportunities when geographically relevant, but validate local demand rather than assuming it. Prefer primary sources and independent corroboration. Separate observed facts, metadata, claims, estimates and hypotheses. Record source URL, publisher, publication/observation date, retrieval date, excerpt and confidence. Investigate competitor alternatives and customer complaints. Flag stale evidence, conflicts of interest, scams, unrealistic revenue claims, regulatory exposure and missing data. Research never authorises spending, investing, contacting prospects, publishing or changing accounts."
  ].join("\n");
}
