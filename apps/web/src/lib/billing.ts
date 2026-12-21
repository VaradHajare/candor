export interface PlanDefinition {
  id: "STARTER" | "GROWTH" | "ENTERPRISE";
  name: string;
  monthlyPriceUsd: number | null;
  annualPriceUsd: number | null;
  monthlyCredits: number;
  features: string[];
  recommended?: boolean;
}

export const PLANS: PlanDefinition[] = [
  {
    id: "STARTER",
    name: "Starter",
    monthlyPriceUsd: 79,
    annualPriceUsd: 63,
    monthlyCredits: 50,
    features: [
      "Up to 50 candidates / month",
      "DSA Coding, SQL & MCQ assessments",
      "Built-in Live IDE & WebRTC video",
      "Standard integrity telemetry",
    ],
  },
  {
    id: "GROWTH",
    name: "Growth",
    monthlyPriceUsd: 299,
    annualPriceUsd: 239,
    monthlyCredits: 250,
    recommended: true,
    features: [
      "Up to 250 candidates / month",
      "Full Code & SQL Playback + AI Co-Pilot",
      "Campus Intake Forms & Auto-Eligibility",
      "Group Discussion (GD) rooms & analytics",
    ],
  },
  {
    id: "ENTERPRISE",
    name: "Enterprise",
    monthlyPriceUsd: null,
    annualPriceUsd: null,
    monthlyCredits: 2500,
    features: [
      "1,000+ concurrent campus exam mode",
      "Tauri OS-Level Lockdown Desktop Client",
      "SAML / OIDC SSO & ATS Webhooks",
      "Dedicated compliance & custom retention",
    ],
  },
];

export function getPlanById(id: string): PlanDefinition {
  return PLANS.find((p) => p.id === id) || PLANS[0];
}
