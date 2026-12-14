/**
 * What the records can say about a contractor today. "Late" needs project target
 * dates, which DPWH's public data doesn't have yet, so the stored late counts are
 * not shown (see src/lib/anomaly-flags.ts).
 */
export type ContractorRisk = 'clean' | 'cancelled';
export type RiskFilter = 'all' | ContractorRisk;
export type ContractorSortField = 'totalValuePHP' | 'totalContracts' | 'terminatedCount' | 'avgProgress';

export interface Contractor {
  id: string;
  name: string;
  totalContracts: number;
  totalValuePHP: number;
  avgProgress: number;
  overdueCount: number;
  terminatedCount: number;
}

export interface ContractorCounts {
  all: number;
  clean: number;
  cancelled: number;
}

export interface ContractorListResponse {
  contractors: Contractor[];
  counts: ContractorCounts;
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface ContractorProject {
  id: string;
  name: string;
  budgetPHP: number;
  progress: number;
  status: string;
  province?: { name: string; region?: { name: string } | null } | null;
}

/** Must mirror RISK_WHERE in src/app/api/contractors/route.ts. */
export function getContractorRisk(c: Pick<Contractor, 'terminatedCount'>): ContractorRisk {
  return c.terminatedCount > 0 ? 'cancelled' : 'clean';
}

export const RISK_LABELS: Record<ContractorRisk, string> = {
  clean: 'No cancelled contracts on record',
  cancelled: 'Has cancelled contracts',
};
