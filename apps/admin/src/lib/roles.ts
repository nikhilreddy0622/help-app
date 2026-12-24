import type { AdminMe } from '@help/api-client';

export type Role = AdminMe['role'];
export type ModuleKey =
  | 'overview' | 'people' | 'requests' | 'users' | 'providers' | 'categories' | 'verifications' | 'plans' | 'subscriptions' | 'payments'
  | 'reviews' | 'reports' | 'promotions' | 'analytics' | 'audit' | 'admins' | 'support';

/** Who can open each page. Mirrors requireAdmin(...) in services/api; the API is what really decides. SUPER_ADMIN sees all. */
const VIEW: Record<ModuleKey, Role[] | 'ANY'> = {
  overview: 'ANY', analytics: 'ANY',
  people: ['OPERATIONS', 'SUPPORT'], users: ['OPERATIONS', 'SUPPORT'], requests: ['OPERATIONS', 'SUPPORT'], support: ['OPERATIONS', 'SUPPORT'],
  providers: ['OPERATIONS', 'SUPPORT', 'MODERATOR'], categories: ['OPERATIONS', 'SUPPORT', 'MODERATOR'],
  verifications: ['OPERATIONS', 'SUPPORT'], promotions: ['OPERATIONS'],
  plans: ['FINANCE', 'OPERATIONS'], subscriptions: ['FINANCE', 'OPERATIONS', 'SUPPORT'], payments: ['FINANCE'],
  reviews: ['MODERATOR', 'SUPPORT'], reports: ['MODERATOR', 'SUPPORT'],
  audit: [], admins: [],
};
/** Buttons that change something and are narrower than the page they sit on. */
const DO = {
  hideProvider: ['OPERATIONS', 'MODERATOR'], sponsor: ['OPERATIONS'], editCategories: ['OPERATIONS'], resolveRequests: ['OPERATIONS'],
  editPlans: ['FINANCE'], reconcile: ['FINANCE', 'OPERATIONS'], moderateReviews: ['MODERATOR'], erase: [],
} satisfies Record<string, Role[]>;

export const canView = (role: Role, m: ModuleKey) => role === 'SUPER_ADMIN' || VIEW[m] === 'ANY' || VIEW[m].includes(role);
export const can = (role: Role | undefined, what: keyof typeof DO) => !!role && (role === 'SUPER_ADMIN' || (DO[what] as Role[]).includes(role));
