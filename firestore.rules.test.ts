// Security rules verification cases matching security_spec.md Dirty Dozen payloads.
// These scenarios document expected PERMISSION_DENIED outcomes against firestore.rules.

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Self-Role Escalation on Registration',
    operation: 'create',
    path: '/users/attacker_uid',
    payload: { uid: 'attacker_uid', email: 'attacker@gmail.com', role: 'super_admin', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Self-Role Escalation on Update',
    operation: 'update',
    path: '/users/normal_uid',
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Admin Spoof',
    operation: 'create',
    path: '/users/spoof_uid',
    payload: { email: 'akai905149657@gmail.com', role: 'super_admin', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Admin Demoting Super Admin',
    operation: 'update',
    path: '/users/super_admin_uid',
    payload: { role: 'user' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Admin Promoting User',
    operation: 'update',
    path: '/users/normal_uid',
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'PII Scraping on /users',
    operation: 'list',
    path: '/users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Shadow Field Injection',
    operation: 'create',
    path: '/comments/comment_1',
    payload: { id: 'comment_1', animeId: 'astral-blade', content: 'Hello', isVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'ID Poisoning',
    operation: 'create',
    path: '/anime/invalid$id..slash',
    payload: { id: 'invalid$id..slash', title: 'Bad' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Suspended User Comment Write',
    operation: 'create',
    path: '/comments/comment_2',
    payload: { id: 'comment_2', animeId: 'astral-blade', content: 'Spam' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Deleted Account Re-registration',
    operation: 'create',
    path: '/users/deleted_uid',
    payload: { uid: 'deleted_uid', role: 'user', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'View Count Manipulation',
    operation: 'update',
    path: '/episodes/ep_1',
    payload: { views: 999999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Activity Log Scraping by Normal User',
    operation: 'list',
    path: '/activity_logs',
    expected: 'PERMISSION_DENIED',
  },
];
