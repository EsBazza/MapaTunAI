import { useQuery } from '@tanstack/react-query';
import type { ProjectLocation } from '@/lib/location';

interface ProjectsParams {
  region?: string;
  status?: string;
  category?: string;
  flag?: string;
  province?: string;
  /** exact: projects with an exact pin; approximate: the rest */
  location?: 'exact' | 'approximate';
  page?: number;
  limit?: number;
  sort?: string;
  order?: string;
  q?: string;
  search?: string;
}

/** What /api/projects read from `q` (src/lib/search/parse.ts). */
export interface SearchUnderstood {
  terms: Array<{ kind: 'place' | 'category' | 'status' | 'flag' | 'year' | 'contract'; label: string; without: string }>;
  text: string[];
  notices: string[];
}

interface ProjectListResponse {
  projects: ProjectWithRelations[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  understood?: SearchUnderstood;
}

interface ProjectWithRelations {
  id: string;
  name: string;
  /** The saved location (src/lib/location); `province` below is filled from it. */
  location?: ProjectLocation;
  province: {
    id: string;
    name: string;
    region: { id: string; name: string };
  };
  gpsLat: number;
  gpsLng: number;
  budgetPHP: number;
  amountPaid: number;
  progress: number;
  /** Null while a project is still in procurement. */
  startDate: string | null;
  completionDate: string | null;
  /** Set when DPWH stopped listing the project; the record is the last one it published. */
  missingSince?: string | null;
  status: string;
  category: string;
  contractorRaw: string;
  sourceOfFunds: string | null;
  programName: string | null;
  infraYear: string | null;
  hasSatelliteImage: boolean;
  reportCount: number;
  flagStalled: boolean;
  flagNeverStarted: boolean;
  flagOverdue: boolean;
  flagPaymentPending: boolean;
  flagOverpaid: boolean;
  lastActivityAt: string | null;
  aiSummary: string | null;
  updatedAt: string;
}

export interface ContractorGraphNode {
  data: {
    id: string;
    label: string;
    totalValue: number;
    totalContracts: number;
    avgProgress: number;
    overdueCount: number;
    terminatedCount: number;
  };
}

export interface ContractorGraphEdge {
  data: {
    id: string;
    source: string;
    target: string;
    weight: number;
  };
}

export interface ContractorGraphResponse {
  nodes: ContractorGraphNode[];
  edges: ContractorGraphEdge[];
}

export type { ProjectWithRelations, ProjectListResponse };

export function useProjects(params: ProjectsParams) {
  const searchParams = new URLSearchParams();
  if (params.region) searchParams.set('region', params.region);
  if (params.status) searchParams.set('status', params.status);
  if (params.category) searchParams.set('category', params.category);
  if (params.flag) searchParams.set('flag', params.flag);
  if (params.province) searchParams.set('province', params.province);
  if (params.location) searchParams.set('location', params.location);
  if (params.page) searchParams.set('page', params.page.toString());
  if (params.limit) searchParams.set('limit', params.limit.toString());
  if (params.sort) searchParams.set('sort', params.sort);
  if (params.order) searchParams.set('order', params.order);
  if (params.q) searchParams.set('q', params.q);
  if (params.search) searchParams.set('search', params.search);

  return useQuery<ProjectListResponse>({
    queryKey: ['projects', params],
    queryFn: async () => {
      const res = await fetch(`/api/projects?${searchParams.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch projects');
      return res.json();
    },
  });
}

export interface ProjectDetailData extends ProjectWithRelations {
  riskScore: number;
  /** Companies in the contractor field, lead first (ProjectContractor). */
  contractors?: Array<{ contractor: { id: string; name: string } }>;
  location?: ProjectLocation;
  /** Set when verified visitors placed the pin (locationQuality CROWD). */
  crowdFix?: { people: number; createdAt: string } | null;
  rawName?: string;
  avgRating?: number;
  reviewCount?: number;
  contractDocument?: {
    id: string;
    sourcePdfUrl: string;
    contractAgreementUrl?: string | null;
    noticeToProceedUrl?: string | null;
    noticeOfAwardUrl?: string | null;
    advertisementUrl?: string | null;
    biddersJson?: string | null;
    contractorLegalName?: string | null;
    tinNumber?: string | null;
    contractDurationDays?: number | null;
    extractionStatus: string;
    engineerSignature?: {
      engineerName: string;
      engineerTitle: string;
      district?: string | null;
    } | null;
  } | null;
}

/** `initialData` comes from the server-rendered page, so the first paint needs no request. */
export function useProject(id: string, initialData?: ProjectDetailData) {
  return useQuery<ProjectDetailData>({
    // Counts as fetched now, so it stays fresh for the default stale time; refetch() still works.
    initialData,
    queryKey: ['project', id],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error('Failed to fetch project');
      const data = await res.json();
      return (data.project || data) as ProjectDetailData;
    },
    enabled: !!id,
  });
}

export interface ContractorItem {
  id: string;
  name: string;
  revoked: boolean;
  totalContracts: number;
  totalValuePHP: number;
  avgProgress: number;
  terminatedCount: number;
  neverStartedCount: number;
}

export interface ContractorListResponse {
  contractors: ContractorItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ContractorsParams {
  q?: string;
  search?: string;
  page?: number;
  limit?: number;
  sort?: string;
  order?: string;
}

export function useContractors(params: ContractorsParams = {}) {
  const searchParams = new URLSearchParams();
  if (params.q) searchParams.set('q', params.q);
  if (params.search) searchParams.set('search', params.search);
  if (params.page) searchParams.set('page', params.page.toString());
  if (params.limit) searchParams.set('limit', params.limit.toString());
  if (params.sort) searchParams.set('sort', params.sort);
  if (params.order) searchParams.set('order', params.order);

  return useQuery<ContractorListResponse>({
    queryKey: ['contractors', params],
    queryFn: async () => {
      const res = await fetch(`/api/contractors?${searchParams.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch contractors');
      return res.json();
    },
  });
}

export function useNearbyProjects(lat: number | null, lng: number | null, radius = 5) {
  return useQuery<{ projects: Array<ProjectWithRelations & { distance: number }> }>({
    queryKey: ['nearby', lat, lng, radius],
    queryFn: async () => {
      const res = await fetch(`/api/nearby?lat=${lat}&lng=${lng}&radius=${radius}`);
      if (!res.ok) throw new Error('Failed to fetch nearby projects');
      return res.json();
    },
    enabled: lat !== null && lng !== null,
  });
}

export function useContractorGraph() {
  return useQuery<ContractorGraphResponse>({
    queryKey: ['contractors', 'graph'],
    queryFn: async () => {
      const res = await fetch('/api/contractors/graph');
      if (!res.ok) throw new Error('Failed to fetch contractor graph');
      return res.json();
    },
  });
}

