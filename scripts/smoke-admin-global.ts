import { Role } from '@prisma/client';
import { prisma } from '../src/lib/prisma';
import {
  hasGlobalPlatformScope,
  requireTenantContextOrPlatformScope,
  resolveTenantAuthContext
} from '../src/services/tenantAccess';
import { closeTestServer, issueAdminBearer, request } from '../src/test/httpApp';

async function main() {
  const admin = await prisma.user.findFirst({
    where: { role: Role.ADMIN, active: true, email: { contains: 'admin' } },
    select: { id: true, email: true, role: true },
    orderBy: { createdAt: 'asc' }
  });
  if (!admin) throw new Error('No ADMIN user found');

  const ctx = await resolveTenantAuthContext({
    userId: admin.id,
    platformRole: admin.role,
    requestedTenantId: null,
    platformAccessHeader: '1'
  });
  console.log('resolve_ctx', {
    email: admin.email,
    tenantId: ctx.tenantId,
    platformAccess: ctx.platformAccess,
    global: hasGlobalPlatformScope(ctx) && !ctx.tenantId
  });
  requireTenantContextOrPlatformScope(ctx);

  const [organizations, practices, facilities, providers] = await Promise.all([
    prisma.organization.count(),
    prisma.practice.count(),
    prisma.facility.count(),
    prisma.provider.count()
  ]);
  console.log('db_counts', { organizations, practices, facilities, providers });

  const token = await issueAdminBearer({ userId: admin.id, email: admin.email });
  const dash = await request('GET', '/api/dashboard', {
    token,
    headers: { 'X-Platform-Access': '1' }
  });
  console.log('dashboard_status', dash.status);
  console.log('dashboard_metrics', dash.body?.metrics ? {
    organizations: dash.body.metrics.organizations,
    practices: dash.body.metrics.practices,
    facilities: dash.body.metrics.facilities,
    providers: dash.body.metrics.providers,
    payers: dash.body.metrics.payers,
    employees: dash.body.metrics.employees
  } : dash.body);

  const denied = await request('GET', '/api/dashboard', {
    token
    // no X-Platform-Access and no X-Tenant-Id → should fail for admin without platform header
    // actually ADMIN without platformAccess header won't have global scope
  });
  console.log('dashboard_without_platform_header', denied.status, denied.body?.error || 'ok');

  const orgList = await request('GET', '/api/organizations?limit=5', {
    token,
    headers: { 'X-Platform-Access': '1' }
  });
  console.log('organizations_list', orgList.status, Array.isArray(orgList.body) ? orgList.body.length : orgList.body);

  const suffix = Date.now();
  const createdOrg = await request('POST', '/api/organizations', {
    token,
    headers: { 'X-Platform-Access': '1' },
    body: {
      legalName: `Admin Global Smoke Org ${suffix}`,
      dba: `Smoke DBA ${suffix}`,
      status: 'ACTIVE'
    }
  });
  console.log('create_organization', createdOrg.status, createdOrg.body?.id || createdOrg.body?.error);

  let practiceId: string | null = null;
  if (createdOrg.status === 201 && createdOrg.body?.id) {
    const createdPractice = await request('POST', '/api/practices', {
      token,
      headers: { 'X-Platform-Access': '1' },
      body: {
        organizationId: createdOrg.body.id,
        name: `Admin Global Smoke Practice ${suffix}`,
        status: 'ACTIVE'
      }
    });
    console.log('create_practice', createdPractice.status, createdPractice.body?.id || createdPractice.body?.error);
    practiceId = createdPractice.body?.id || null;

    if (practiceId) {
      const createdFacility = await request('POST', '/api/facilities', {
        token,
        headers: { 'X-Platform-Access': '1' },
        body: {
          organizationId: createdOrg.body.id,
          practiceId,
          name: `Admin Global Smoke Facility ${suffix}`,
          status: 'ACTIVE'
        }
      });
      console.log('create_facility', createdFacility.status, createdFacility.body?.id || createdFacility.body?.error);

      const createdProvider = await request('POST', '/api/providers', {
        token,
        headers: { 'X-Platform-Access': '1' },
        body: {
          firstName: 'Smoke',
          lastName: `Provider${suffix}`,
          status: 'ACTIVE'
        }
      });
      console.log('create_provider', createdProvider.status, createdProvider.body?.id || createdProvider.body?.error);
    }
  }

  await closeTestServer();
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await closeTestServer().catch(() => {});
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
