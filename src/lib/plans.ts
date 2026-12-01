export const PLANS = [
  { id: "free", name: "Starter", price: 0, blurb: "For trying it on your own files.", seats: 1, docs: 10, questions: 100, features: ["Browser-only storage", "Cited answers + evidence check", "Markdown and print export"] },
  { id: "team", name: "Team", price: 24, blurb: "Shared collections for a small team.", seats: 10, docs: 200, questions: 5000, features: ["Roles: owner, admin, editor, viewer", "Activity and audit log", "Usage analytics and CSV export", "Share links with copy control"] },
  { id: "business", name: "Business", price: 79, blurb: "Governance for regulated teams.", seats: 50, docs: 2000, questions: 50000, features: ["SSO and SCIM (roadmap)", "Retention policies", "Priority support", "Bring your own model key"] },
] as const;
