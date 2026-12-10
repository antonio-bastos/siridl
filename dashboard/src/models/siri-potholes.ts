import {
  EMPTY_ANOMALY_FILTERS,
  type SectorAudit,
  type SectorSelection,
} from "@/models/road-anomalies";
import { LOULE_BOUNDARY } from "@/models/loule-boundary";

export const DEFAULT_AUDIT_ID = "8362dbe6-a3ea-4586-967d-955378a65ded";

export const CONCELHO_LOULE_SELECTION: SectorSelection = {
  kind: "polygon",
  points: LOULE_BOUNDARY,
};

const DEFAULT_SNAPSHOT_AT = "2026-11-12T11:00:00.000Z";

export const INITIAL_SECTOR_AUDITS: SectorAudit[] = [
  {
    id: DEFAULT_AUDIT_ID,
    kind: "sector",
    name: "Concelho de Loulé — Município Completo",
    place: "Concelho de Loulé",
    saved: true,
    saved_at: DEFAULT_SNAPSHOT_AT,
    selection: CONCELHO_LOULE_SELECTION,
    filters: EMPTY_ANOMALY_FILTERS,
    target: null,
    anomalies: null,
    snapshot: {
      count: 0,
      measured: 0,
      at: DEFAULT_SNAPSHOT_AT,
    },
    inspectedIds: [],
    created_at: DEFAULT_SNAPSHOT_AT,
    updated_at: DEFAULT_SNAPSHOT_AT,
  },
];
