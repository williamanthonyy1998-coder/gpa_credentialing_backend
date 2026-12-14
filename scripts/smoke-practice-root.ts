import { Role } from '@prisma/client';
import { prisma } from '../src/lib/prisma';
import { closeTestServer, issueAdminBearer, request } from '../src/test/httpApp';

async function main() {
  const before = {
    organizations: await prisma.organization.count(),
    practices: await prisma.practice.count(),
    facilities: await prisma.facility.count(),
    providers: await prisma.provider.count()
  };
  console.log('counts_before', before);

  const admin = await prisma.user.findFirst({
    where: { role: Role.ADMIN, active: true, email: { contains: 'admin' } },
    select: { id: true, email: true },
    orderBy: { createdAt: 'asc' }
  });
  if (!admin) throw new Error('No ADMIN user');

  const token = await issueAdminBearer({ userId: admin.id, email: admin.email });
  const headers = { 'X-Platform-Access': '1' };
  const suffix = Date.now();

  const practice = await request('POST', '/api/practices', {
    token,
    headers,
    body: { name: `Practice Root Smoke ${suffix}`, status: 'ACTIVE' }
  });
  console.log('create_practice_no_org', practice.status, practice.body?.id || practice.body?.error);
  if (practice.status !== 201 || !practice.body?.id) throw new Error('Practice create failed');

  const facility = await request('POST', '/api/facilities', {
    token,
    headers,
    body: {
      practiceId: practice.body.id,
      name: `Facility Root Smoke ${suffix}`,
      status: 'ACTIVE'
    }
  });
  console.log('create_facility_under_practice', facility.status, facility.body?.id || facility.body?.error);
  if (facility.status !== 201 || !facility.body?.id) throw new Error('Facility create failed');

  const missingPractice = await request('POST', '/api/facilities', {
    token,
    headers,
    body: { name: `Orphan Facility ${suffix}`, status: 'ACTIVE' }
  });
  console.log('facility_without_practice_rejected', missingPractice.status, missingPractice.body?.error || 'unexpected_ok');

  const provider = await request('POST', '/api/providers', {
    token,
    headers,
    body: { firstName: 'Root', lastName: `Smoke${suffix}`, status: 'ACTIVE' }
  });
  console.log('create_provider', provider.status, provider.body?.id || provider.body?.error);

  if (provider.status === 201 && provider.body?.id) {
    const aff = await request('POST', '/api/directory/provider-practices', {
      token,
      headers,
      body: { providerId: provider.body.id, practiceId: practice.body.id }
    });
    console.log('link_provider_practice', aff.status, aff.body?.id || aff.body?.error || 'ok');
  }

  const dash = await request('GET', '/api/dashboard', { token, headers });
  console.log('dashboard', dash.status, {
    practices: dash.body?.metrics?.practices,
    facilities: dash.body?.metrics?.facilities,
    providers: dash.body?.metrics?.providers
  });

  const after = {
    organizations: await prisma.organization.count(),
    practices: await prisma.practice.count(),
    facilities: await prisma.facility.count(),
    providers: await prisma.provider.count()
  };
  console.log('counts_after', after);
  console.log('orgs_preserved', after.organizations === before.organizations);

  await closeTestServer();
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await closeTestServer().catch(() => {});
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
