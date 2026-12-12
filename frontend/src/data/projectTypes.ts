import type { ProjectType } from "../types/briefready";

export interface ProjectTypeOption {
  id: ProjectType;
  label: string;
  blindSpotsHint: string;
}

export const PROJECT_TYPE_OPTIONS: ProjectTypeOption[] = [
  {
    id: "auto",
    label: "Auto",
    blindSpotsHint:
      "Auto-detects project type from request text and audits core scope blind spots.",
  },
  {
    id: "web_app",
    label: "Web App",
    blindSpotsHint:
      "Audits auth & roles, API/data model, error states, hosting & deployment.",
  },
  {
    id: "marketing_website",
    label: "Marketing Site",
    blindSpotsHint:
      "Audits CMS & copy ownership, SEO/analytics, responsive breakpoints & launch.",
  },
  {
    id: "mobile_app",
    label: "Mobile App",
    blindSpotsHint:
      "Audits iOS/Android parity, App Store review, push notifications & offline state.",
  },
  {
    id: "internal_tool",
    label: "Internal Tool",
    blindSpotsHint:
      "Audits SSO/permissions, existing DB/API integrations, audit logs & rollout.",
  },
  {
    id: "design_branding",
    label: "Design / Brand",
    blindSpotsHint:
      "Audits revision rounds, source file formats, brand guidelines & asset handoff.",
  },
];

export function getProjectTypeOption(id: ProjectType): ProjectTypeOption {
  return (
    PROJECT_TYPE_OPTIONS.find((opt) => opt.id === id) ?? PROJECT_TYPE_OPTIONS[0]
  );
}
