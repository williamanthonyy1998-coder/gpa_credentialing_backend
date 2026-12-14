import { Role } from '@prisma/client';
import { prisma } from '../src/lib/prisma';
import { closeTestServer, issueAdminBearer, request } from '../src/test/httpApp';

type Hit = {
  name: string;
  status: number;
  error?: string;
  ok: boolean;
};

function errorText(body: any): string {
  if (!body) return '';
  if (typeof body === 'string') return body;
  return String(body.error || body.message || '');
}

function rejectedForTenant(status: number, body: any): boolean {
  const message = errorText(body);
  return message.toLowerCase().includes('tenant context required') || (status === 403 && message.toLowerCase().includes('tenant'));
}

async function hit(
  name: string,
  method: string,
  path: string,
  token: string
): Promise<Hit> {
  const res = await request(method, path, {
    token,
    headers: { 'X-Platform-Access': '1' }
  });
  const message = errorText(res.body);
  const blocked = rejectedForTenant(res.status, res.body);
  return {
    name,
    status: res.status,
    error: message || undefined,
    ok: !blocked && res.status < 500
  };
}

async function main() {
  const admin = await prisma.user.findFirst({
    where: { role: Role.ADMIN, active: true },
    select: { id: true, email: true, role: true },
    orderBy: { createdAt: 'asc' }
  });
  if (!admin) throw new Error('No ADMIN user found');

  const token = await issueAdminBearer({ userId: admin.id, email: admin.email });
  const headers = { 'X-Platform-Access': '1' };

  const practiceList = await request('GET', '/api/practices?limit=1', { token, headers });
  const practiceId = Array.isArray(practiceList.body) ? practiceList.body[0]?.id : practiceList.body?.data?.[0]?.id;
  const enrollmentList = await request('GET', '/api/enrollments?limit=1', { token, headers });
  const enrollmentId = Array.isArray(enrollmentList.body)
    ? enrollmentList.body[0]?.id
    : enrollmentList.body?.data?.[0]?.id;

  const targets: Array<[string, string, string]> = [
    ['dashboard', 'GET', '/api/dashboard'],
    ['practices', 'GET', '/api/practices?limit=5'],
    ['facilities', 'GET', '/api/facilities?limit=5'],
    ['providers', 'GET', '/api/providers?limit=5'],
    ['practice resource detail', 'GET', practiceId ? `/api/practices/${practiceId}` : '/api/practices/missing'],
    ['practice directory detail', 'GET', practiceId ? `/api/directory/practices/${practiceId}/detail` : '/api/directory/practices/missing/detail'],
    ['enrollments', 'GET', '/api/enrollments?limit=5'],
    ['enrollment lifecycle', 'GET', enrollmentId ? `/api/enrollments/${enrollmentId}` : '/api/enrollments/missing'],
    ['cases', 'GET', '/api/cases?limit=5'],
    ['credentials', 'GET', '/api/credentials?limit=5'],
    ['documents', 'GET', '/api/documents?limit=5'],
    ['tasks', 'GET', '/api/tasks?limit=5'],
    ['intake', 'GET', '/api/intake?limit=5'],
    ['search', 'GET', '/api/search?q=a'],
    ['automation dashboard', 'GET', '/api/automation/dashboard'],
    ['employees', 'GET', '/api/employees?limit=5']
  ];

  const results: Hit[] = [];
  for (const [name, method, path] of targets) {
    if ((name === 'practice resource detail' || name === 'practice directory detail') && !practiceId) {
      results.push({ name, status: 0, error: 'no practice id from list', ok: false });
      continue;
    }
    if (name === 'enrollment lifecycle' && !enrollmentId) {
      results.push({ name, status: 0, error: 'no enrollment id from list', ok: false });
      continue;
    }
    results.push(await hit(name, method, path, token));
  }

  // Negative: Client Portal remains tenant-scoped for Admin without a tenant.
  const portal = await request('GET', '/api/portal/dashboard', { token, headers });
  const portalBlocked = rejectedForTenant(portal.status, portal.body) || portal.status === 403 || portal.status === 400;
  results.push({
    name: 'portal stays tenant-scoped',
    status: portal.status,
    error: errorText(portal.body) || undefined,
    ok: portalBlocked
  });

  for (const row of results) {
    console.log(
      row.ok ? 'PASS' : 'FAIL',
      row.name,
      row.status,
      row.error || ''
    );
  }

  const failed = results.filter((r) => !r.ok);
  await closeTestServer();
  await prisma.$disconnect();
  if (failed.length) {
    console.error('smoke_failed', failed.map((f) => f.name).join(', '));
    process.exit(1);
  }
  console.log('smoke_ok', results.length);
}

main().catch(async (err) => {
  console.error(err);
  await closeTestServer().catch(() => {});
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
