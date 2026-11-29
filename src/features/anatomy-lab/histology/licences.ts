import type { AssetRecord, LicenceId, LicenceInfo } from "./schema";

/**
 * Licence facts used by the rights gate. NC and ND licences, and anything all-rights-reserved,
 * can never be used: Medley is a potentially commercial product and derivatives are generated.
 */
export const LICENCES: Record<LicenceId, LicenceInfo> = {
  "CC0-1.0": {
    name: "CC0 1.0 (public domain dedication)",
    url: "https://creativecommons.org/publicdomain/zero/1.0/",
    commercialUse: true,
    derivatives: true,
    attributionRequired: false,
    shareAlike: false,
  },
  PD: {
    name: "Public domain",
    url: null,
    commercialUse: true,
    derivatives: true,
    attributionRequired: false,
    shareAlike: false,
  },
  "CC-BY-2.0": {
    name: "CC BY 2.0",
    url: "https://creativecommons.org/licenses/by/2.0/",
    commercialUse: true,
    derivatives: true,
    attributionRequired: true,
    shareAlike: false,
  },
  "CC-BY-4.0": {
    name: "CC BY 4.0",
    url: "https://creativecommons.org/licenses/by/4.0/",
    commercialUse: true,
    derivatives: true,
    attributionRequired: true,
    shareAlike: false,
  },
  "CC-BY-SA-2.0": {
    name: "CC BY-SA 2.0",
    url: "https://creativecommons.org/licenses/by-sa/2.0/",
    commercialUse: true,
    derivatives: true,
    attributionRequired: true,
    shareAlike: true,
  },
  "CC-BY-SA-3.0": {
    name: "CC BY-SA 3.0",
    url: "https://creativecommons.org/licenses/by-sa/3.0/",
    commercialUse: true,
    derivatives: true,
    attributionRequired: true,
    shareAlike: true,
  },
  "CC-BY-SA-4.0": {
    name: "CC BY-SA 4.0",
    url: "https://creativecommons.org/licenses/by-sa/4.0/",
    commercialUse: true,
    derivatives: true,
    attributionRequired: true,
    shareAlike: true,
  },
  "CC-BY-NC-4.0": {
    name: "CC BY-NC 4.0",
    url: "https://creativecommons.org/licenses/by-nc/4.0/",
    commercialUse: false,
    derivatives: true,
    attributionRequired: true,
    shareAlike: false,
  },
  "ALL-RIGHTS-RESERVED": {
    name: "All rights reserved",
    url: null,
    commercialUse: false,
    derivatives: false,
    attributionRequired: true,
    shareAlike: false,
  },
};

/** Why an asset may not be shown (null = usable). This is the hard rights gate. */
export function rightsBlocker(a: AssetRecord): string | null {
  const l = LICENCES[a.licence];
  if (!l) return `unknown licence ${a.licence}`;
  if (a.rights.status !== "verified") return `rights ${a.rights.status}`;
  if (!l.commercialUse) return `${l.name} does not allow commercial use`;
  if (!l.derivatives) return `${l.name} does not allow derivatives`;
  if (l.attributionRequired && !a.attribution.trim()) return "attribution text missing";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.rights.checkedOn)) return "rights check date missing";
  return null;
}
