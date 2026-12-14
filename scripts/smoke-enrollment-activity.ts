import { Role } from '@prisma/client';
import { prisma } from '../src/lib/prisma';
import { closeTestServer, issueAdminBearer, request } from '../src/test/httpApp';

function fail(msg: string, detail?: unknown): never {
  console.error('FAIL', msg, detail || '');
  throw new Error(msg);
}

async function main() {
  const admin = await prisma.user.findFirst({
    where: { role: Role.ADMIN, active: true },
    select: { id: true, email: true },
    orderBy: { createdAt: 'asc' }
  });
  if (!admin) fail('No ADMIN user');

  const enrollment = await prisma.enrollmentApplication.findFirst({
    where: { applicationNo: 'ENR-000008' },
    select: { id: true, applicationNo: true, status: true }
  }) || await prisma.enrollmentApplication.findFirst({
    orderBy: { updatedAt: 'desc' },
    select: { id: true, applicationNo: true, status: true }
  });
  if (!enrollment) fail('No enrollment found');

  const token = await issueAdminBearer({ userId: admin.id, email: admin.email });
  const headers = { 'X-Platform-Access': '1' };
  const base = `/api/enrollments/${enrollment.id}`;

  const missing = await request('GET', '/api/enrollments/cmwjinc0o04z57oq11nr4ys4/activities', { token, headers });
  if (missing.status !== 404) fail('stale id should 404', missing);

  const t0 = Date.now();
  const [detail, activities, approval] = await Promise.all([
    request('GET', base, { token, headers }),
    request('GET', `${base}/activities`, { token, headers }),
    request('GET', `${base}/approval`, { token, headers })
  ]);
  const loadMs = Date.now() - t0;
  console.log('load_bundle_ms', loadMs);
  if (detail.status !== 200) fail('detail', detail.body);
  if (activities.status !== 200) fail('activities', activities.body);
  if (String(activities.body?.error || '').toLowerCase().includes('tenant')) {
    fail('activities tenant error', activities.body);
  }
  if (approval.status !== 200) fail('approval', approval.body);
  console.log('PASS load', {
    applicationNo: detail.body.applicationNo,
    activityCount: activities.body?.data?.length ?? 0,
    hasApprovalDetails: Boolean(approval.body?.details)
  });

  const note = await request('POST', `${base}/activities`, {
    token,
    headers,
    body: { body: `Smoke note ${Date.now()}`, activityType: 'MESSAGE' }
  });
  if (note.status !== 201 && note.status !== 200) fail('post note', note.body);
  console.log('PASS post note', note.status, note.body?.id);

  const followUpDate = new Date();
  followUpDate.setDate(followUpDate.getDate() + 7);
  const scheduled = await request('POST', `${base}/activities`, {
    token,
    headers,
    body: {
      body: 'Smoke schedule follow-up',
      activityType: 'FOLLOW_UP_SCHEDULED',
      nextFollowUpAt: followUpDate.toISOString()
    }
  });
  if (scheduled.status !== 201 && scheduled.status !== 200) fail('schedule follow-up', scheduled.body);
  console.log('PASS schedule follow-up', scheduled.status);

  const completed = await request('POST', `${base}/activities`, {
    token,
    headers,
    body: {
      body: 'Smoke complete follow-up',
      activityType: 'FOLLOW_UP_COMPLETED',
      completedAt: new Date().toISOString()
    }
  });
  if (completed.status !== 201 && completed.status !== 200) fail('complete follow-up', completed.body);
  console.log('PASS complete follow-up', completed.status);

  // Status changes must use lifecycle endpoints (not PATCH status).
  const lifecycleMap: Record<string, string> = {
    PREPARING: 'prepare',
    READY_TO_SUBMIT: 'ready',
    SUBMITTED: 'submit',
    ACKNOWLEDGED: 'acknowledge',
    PAYER_REVIEW: 'payer-review'
  };
  // From READY_TO_SUBMIT advance to SUBMITTED via /submit.
  const targetAction = detail.body.status === 'READY_TO_SUBMIT'
    ? 'submit'
    : detail.body.status === 'PREPARING'
      ? 'ready'
      : null;
  if (targetAction) {
    const statusPatch = await request('POST', `${base}/${targetAction}`, {
      token,
      headers,
      body: targetAction === 'submit'
        ? { submittedAt: new Date().toISOString(), notes: 'Smoke lifecycle submit' }
        : {}
    });
    if (statusPatch.status !== 200) fail('status lifecycle update', statusPatch.body);
    console.log('PASS status lifecycle update', targetAction, statusPatch.body?.status);
  } else {
    console.log('SKIP status lifecycle update (status=', detail.body.status, ')');
  }

  // Cross-tenant isolation: specialist without platform access / wrong tenant should not see global.
  const specialist = await prisma.user.findFirst({
    where: { role: Role.ENROLLMENT_SPECIALIST, active: true },
    select: { id: true, email: true }
  });
  if (specialist) {
    const otherToken = await issueAdminBearer({ userId: specialist.id, email: specialist.email });
    const denied = await request('GET', `${base}/activities`, { token: otherToken });
    const blocked = denied.status === 403 || denied.status === 400 || denied.status === 401
      || String(denied.body?.error || '').toLowerCase().includes('tenant');
    console.log(blocked ? 'PASS' : 'WARN', 'non-admin without tenant blocked', denied.status, denied.body?.error);
  } else {
    console.log('SKIP non-admin isolation (no ENROLLMENT_SPECIALIST user)');
  }

  await closeTestServer();
  await prisma.$disconnect();
  console.log('smoke_enrollment_activity_ok');
}

main().catch(async (e) => {
  console.error(e);
  await closeTestServer().catch(() => {});
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
