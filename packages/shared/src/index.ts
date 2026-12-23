export interface Overview {
  user: { id: string; name: string; email: string };
}
export interface ApiError {
  error: { code: string; message: string };
}
export interface PublicCI {
  branch: string;
  name?: string | null;
  revision?: string;
  status?: string;
  updated?: string;
  url?: string;
  incomplete?: boolean;
  steps?: string[];
  job?: string;
  notes?: {
    id: string;
    file: string;
    line: number;
    title: string | null;
    level: string;
    message: string;
  }[];
}
