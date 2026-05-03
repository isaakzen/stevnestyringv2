import { menuConfig, type RoleKey } from "./appConfig";

export const VIEW_ROUTES = {
  Oversikt: "",
  Bruksanvisning: "bruksanvisning",
  Resultatliste: "resultatliste",
  Sammelagt: "sammelagt",
  Startliste: "startliste",
  Speaker: "speaker",
  Tidtaker: "tidtaker",
  "Mobil klokke 1": "mobil-klokke-1",
  "Mobil klokke 2": "mobil-klokke-2",
  "Mobil klokke 3": "mobil-klokke-3",
  "Mobil klokke 4": "mobil-klokke-4",
  Deltakere: "deltakere",
  Arrangør: "arrangor",
  Adminpanel: "adminpanel",
  Publikum: "publikum",
} as const satisfies Record<string, string>;

export type ViewLabel = keyof typeof VIEW_ROUTES;
export type ViewSlug = (typeof VIEW_ROUTES)[ViewLabel];

const slugToView = new Map<string, ViewLabel>(
  Object.entries(VIEW_ROUTES).map(([label, slug]) => [slug, label as ViewLabel])
);

const LEGACY_VIEW_ALIASES: Record<string, ViewLabel> = {
  Admin: "Arrangør",
  "Arrang\u00c3\u00b8r": "Arrangør",
  "Arrang\u00c3\u0192\u00c2\u00b8r": "Arrangør",
  "Arrang\u00c3\u0192\u00c6\u2019\u00c3\u201a\u00c2\u00b8r": "Arrangør",
};

function normalizeViewLabel(view: string): string {
  return LEGACY_VIEW_ALIASES[view] ?? view;
}

export function getPathForView(view: string): string {
  const normalizedView = normalizeViewLabel(view);
  const slug = VIEW_ROUTES[normalizedView as ViewLabel];
  return slug ? `/${slug}` : "/";
}

export function getViewFromPathname(pathname: string): ViewLabel | null {
  if (pathname === "/") return "Oversikt";

  const normalized = pathname.replace(/^\/+|\/+$/g, "");
  return slugToView.get(normalized) || null;
}

export function getViewFromSlug(slug: string): ViewLabel | null {
  return slugToView.get(slug) || null;
}

export function isKnownViewLabel(view: string): view is ViewLabel {
  return normalizeViewLabel(view) in VIEW_ROUTES;
}

export function getDefaultViewForRole(role: RoleKey): ViewLabel {
  switch (role) {
    case "MobilKlokke1":
      return "Mobil klokke 1";
    case "MobilKlokke2":
      return "Mobil klokke 2";
    case "MobilKlokke3":
      return "Mobil klokke 3";
    case "MobilKlokke4":
      return "Mobil klokke 4";
    case "Publikum":
      return "Publikum";
    default:
      return "Oversikt";
  }
}

export const ROUTABLE_VIEWS = menuConfig
  .map((item) => item.label)
  .filter((label): label is ViewLabel => isKnownViewLabel(label));
