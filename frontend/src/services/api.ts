import {
  User,
  Asset,
  AccessRequest,
  Grant,
  AuditLog,
  DashboardStats,
} from '../types';

let envBase = (import.meta as any).env?.VITE_API_BASE_URL;
if (envBase && typeof envBase === 'string' && !envBase.startsWith('http://') && !envBase.startsWith('https://')) {
  envBase = `https://${envBase}`;
}
const API_BASE = envBase ? `${envBase.replace(/\/$/, '')}/api` : '/api';

class ApiClient {
  private getToken(): string | null {
    return localStorage.getItem('gatekeeper_token');
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const method = options.method || 'GET';
    console.log(`%c[GateKeeper API -> ${method}] ${API_BASE}${endpoint}`, 'color: #10b981; font-weight: bold;', options.body ? JSON.parse(options.body as string) : '');

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers,
      });

      const data = await response.json();

      if (!response.ok) {
        console.error(`%c[GateKeeper API ERROR ${response.status}] ${method} ${API_BASE}${endpoint}`, 'color: #ef4444; font-weight: bold;', data);
        throw new Error(data.error || data.message || 'Request failed');
      }

      console.log(`%c[GateKeeper API <- ${response.status}] ${method} ${API_BASE}${endpoint}`, 'color: #3b82f6; font-weight: bold;', data);
      return data;
    } catch (err: any) {
      console.error(`%c[GateKeeper Network Exception] ${method} ${API_BASE}${endpoint}`, 'color: #dc2626; font-weight: bold;', err.message);
      throw err;
    }
  }

  // Auth APIs
  public auth = {
    login: async (credentials: { email: string; password: string }) => {
      const res = await this.request<{ success: boolean; token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      });
      localStorage.setItem('gatekeeper_token', res.token);
      return res;
    },
    me: async () => {
      return this.request<{ success: boolean; user: User }>('/auth/me');
    },
    logout: async () => {
      try {
        await this.request<{ success: boolean }>('/auth/logout', { method: 'POST' });
      } finally {
        localStorage.removeItem('gatekeeper_token');
      }
    },
  };

  // Asset APIs
  public assets = {
    list: async () => {
      return this.request<{ success: boolean; assets: Asset[] }>('/assets');
    },
    get: async (id: string) => {
      return this.request<{ success: boolean; asset: Asset }>(`/assets/${id}`);
    },
  };

  // Request APIs
  public requests = {
    list: async (params: { status?: string; asset_id?: string; vendor_id?: string; search?: string } = {}) => {
      const cleanParams: Record<string, string> = {};
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '' && v !== 'undefined') {
          cleanParams[k] = String(v);
        }
      });
      const q = new URLSearchParams(cleanParams).toString();
      return this.request<{ success: boolean; requests: AccessRequest[]; total: number }>(`/requests${q ? `?${q}` : ''}`);
    },
    get: async (id: string) => {
      return this.request<{ success: boolean; request: AccessRequest }>(`/requests/${id}`);
    },
    create: async (payload: { asset_id: string; reason: string; start_time: string; duration_minutes: number }) => {
      return this.request<{ success: boolean; request: AccessRequest }>('/requests', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    approve: async (id: string, comments?: string) => {
      return this.request<{ success: boolean; message: string; request: AccessRequest; grant?: Grant }>(
        `/requests/${id}/approve`,
        {
          method: 'POST',
          body: JSON.stringify({ comments }),
        }
      );
    },
    reject: async (id: string, reason: string) => {
      return this.request<{ success: boolean; message: string; request: AccessRequest }>(
        `/requests/${id}/reject`,
        {
          method: 'POST',
          body: JSON.stringify({ reason }),
        }
      );
    },
  };

  // Grant APIs
  public grants = {
    list: async (params: { status?: string; asset_id?: string; vendor_id?: string; search?: string } = {}) => {
      const cleanParams: Record<string, string> = {};
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '' && v !== 'undefined') {
          cleanParams[k] = String(v);
        }
      });
      const q = new URLSearchParams(cleanParams).toString();
      return this.request<{ success: boolean; grants: Grant[]; total: number }>(`/grants${q ? `?${q}` : ''}`);
    },
    get: async (id: string) => {
      return this.request<{ success: boolean; grant: Grant }>(`/grants/${id}`);
    },
    revoke: async (id: string, reason: string) => {
      return this.request<{ success: boolean; message: string; grant: Grant }>(
        `/grants/${id}/revoke`,
        {
          method: 'POST',
          body: JSON.stringify({ reason }),
        }
      );
    },
    checkValidity: async (id: string, atTime?: string) => {
      const q = atTime ? `?at_time=${encodeURIComponent(atTime)}` : '';
      return this.request<{ success: boolean; result: any }>(`/grants/${id}/validity${q}`);
    },
  };

  // Audit Log APIs
  public audit = {
    list: async (params: {
      action?: string;
      outcome?: string;
      actor_id?: string;
      asset_tag?: string;
      search?: string;
      start_date?: string;
      end_date?: string;
      limit?: number;
      offset?: number;
    } = {}) => {
      const cleanParams: Record<string, string> = {};
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          cleanParams[k] = String(v);
        }
      });
      const q = new URLSearchParams(cleanParams).toString();
      return this.request<{
        success: boolean;
        logs: AuditLog[];
        pagination: { total: number; limit: number; offset: number; hasMore: boolean };
      }>(`/audit${q ? `?${q}` : ''}`);
    },
    get: async (id: string) => {
      return this.request<{ success: boolean; log: AuditLog }>(`/audit/${id}`);
    },
  };

  // Dashboard Stats
  public stats = {
    get: async () => {
      return this.request<{ success: boolean; stats: DashboardStats }>('/stats');
    },
  };

  // System Simulation Controls (Time travel for live demo/testing)
  public system = {
    getTime: async () => {
      return this.request<{ currentTime: string }>('/system/time');
    },
    advanceTime: async (minutes: number = 15) => {
      return this.request<{ success: boolean; previousTime: string; newTime: string; grantsProcessed: number }>(
        '/system/time/advance',
        {
          method: 'POST',
          body: JSON.stringify({ minutes }),
        }
      );
    },
    resetTime: async () => {
      return this.request<{ success: boolean; currentTime: string }>('/system/time/reset', {
        method: 'POST',
      });
    },
    simulateThreat: async (params: { asset_tag?: string; threat_type?: string } = {}) => {
      return this.request<{
        success: boolean;
        threat: {
          asset_tag: string;
          asset_name: string;
          threat_type: string;
          severity: string;
          revoked_count: number;
          message: string;
          timestamp: string;
        };
      }>('/system/simulate-threat', {
        method: 'POST',
        body: JSON.stringify(params),
      });
    },
  };
}

export const api = new ApiClient();
