import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { getAuthorizedOrganizationIds } from '../services/orgAccess';
import {
  andWhere,
  hasGlobalPlatformScope,
  listWhereForResource,
  providerInTenantWhere,
  requireTenantContextOrPlatformScope
} from '../services/tenantAccess';

const router = Router();

const OPEN_ENROLLMENT_STATUSES_EXCLUDED = ['APPROVED', 'DENIED', 'WITHDRAWN', 'TERMINATED', 'CLOSED'] as const;

function intakeTenantWhere(tenantId: string) {
  return { OR: [{ tenantId }, { organization: { is: { tenantId } } }] };
}

/** Day-of-year index treating Feb 29 as day 60 in leap-aware month/day compare for upcoming windows. */
function monthDayKey(date: Date): number {
  return date.getMonth() * 100 + date.getDate();
}

function nextOccurrence(base: Date, from: Date): Date {
  const next = new Date(from.getFullYear(), base.getMonth(), base.getDate());
  next.setHours(0, 0, 0, 0);
  if (next < new Date(from.getFullYear(), from.getMonth(), from.getDate())) {
    next.setFullYear(next.getFullYear() + 1);
  }
  return next;
}

function daysUntil(target: Date, from: Date): number {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  const b = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  return Math.round((b - a) / 86400000);
}

function yearsBetween(from: Date, to: Date): number {
  let years = to.getFullYear() - from.getFullYear();
  const m = to.getMonth() - from.getMonth();
  if (m < 0 || (m === 0 && to.getDate() < from.getDate())) years -= 1;
  return Math.max(0, years);
}

router.get('/', async (req: AuthRequest, res, next) => {
  try {
    requireTenantContextOrPlatformScope(req.tenantContext);
    const globalScope = hasGlobalPlatformScope(req.tenantContext) && !req.tenantContext!.tenantId;
    const tenantId = req.tenantContext!.tenantId;
    const now = new Date();
    const soon = new Date(); soon.setDate(soon.getDate() + 30);
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);
    const todayKey = monthDayKey(now);

    let orgWhere: Record<string, unknown> = {};
    let practiceOrg: Record<string, unknown> = {};
    let facilityOrg: Record<string, unknown> = {};
    let enrollmentOrg: Record<string, unknown> = {};
    let caseWhere: Record<string, unknown> = {};
    let taskWhere: Record<string, unknown> = {};
    let documentWhere: Record<string, unknown> = {};
    let intakeWhere: Record<string, unknown> = {};
    let providerWhere: Record<string, unknown> = {};
    let auditWhere: Record<string, unknown> = {};

    if (globalScope) {
      orgWhere = {};
      practiceOrg = {};
      facilityOrg = {};
      enrollmentOrg = {};
      caseWhere = {};
      taskWhere = {};
      documentWhere = {};
      intakeWhere = {};
      providerWhere = {};
      auditWhere = {};
    } else {
      const orgIds = await getAuthorizedOrganizationIds(req.user!.id, req.user!.role, req.tenantContext);
      orgWhere = orgIds.length ? { id: { in: orgIds }, tenantId } : { tenantId };
      practiceOrg = orgIds.length
        ? { organizationId: { in: orgIds } }
        : { OR: [{ tenantId }, { organization: { is: { tenantId } } }] };
      facilityOrg = andWhere(
        listWhereForResource('facilities', tenantId!)!,
        orgIds.length ? { OR: [{ organizationId: { in: orgIds } }, { practice: { is: { organizationId: { in: orgIds } } } }] } : {}
      ) as Record<string, unknown>;
      enrollmentOrg = andWhere(
        listWhereForResource('enrollments', tenantId!)!,
        orgIds.length ? { OR: [{ organizationId: { in: orgIds } }, { practice: { is: { organizationId: { in: orgIds } } } }] } : {}
      ) as Record<string, unknown>;
      caseWhere = listWhereForResource('cases', tenantId!)!;
      taskWhere = andWhere(
        listWhereForResource('tasks', tenantId!)!,
        orgIds.length ? { organizationId: { in: orgIds } } : {}
      ) as Record<string, unknown>;
      documentWhere = andWhere(
        listWhereForResource('documents', tenantId!)!,
        orgIds.length ? {
          OR: [
            { organizationId: { in: orgIds } },
            { practice: { is: { organizationId: { in: orgIds } } } }
          ]
        } : {}
      ) as Record<string, unknown>;
      intakeWhere = intakeTenantWhere(tenantId!);
      providerWhere = providerInTenantWhere(tenantId!);
      auditWhere = { tenantId };
    }

    const openEnrollmentWhere = {
      AND: [enrollmentOrg, { status: { notIn: [...OPEN_ENROLLMENT_STATUSES_EXCLUDED] } }]
    };

    const [
      providers, activeProviders, inactiveProviders, organizations,
      practices, activePractices, inactivePractices,
      facilities, activeFacilities, inactiveFacilities,
      payers, employees,
      activeCases, pendingEnrollments, approvedEnrollments, rejectedEnrollments, overdueFollowUps,
      actionRequiredEnrollments, actionRequiredCases, approvedToday,
      overdueTasks, myTasks, expiringDocuments, missingCredentials, pendingIntake,
      onLeaveToday, checkedInToday, cases, enrollments, tasks, recentAudit, upcomingFollowUps, expiringList
    ] = await Promise.all([
      prisma.provider.count({ where: providerWhere }),
      prisma.provider.count({ where: { AND: [providerWhere, { status: 'ACTIVE' }] } }),
      prisma.provider.count({ where: { AND: [providerWhere, { status: 'INACTIVE' }] } }),
      prisma.organization.count({ where: orgWhere }),
      prisma.practice.count({ where: practiceOrg }),
      prisma.practice.count({ where: { AND: [practiceOrg, { status: 'ACTIVE' }] } }),
      prisma.practice.count({ where: { AND: [practiceOrg, { status: 'INACTIVE' }] } }),
      prisma.facility.count({ where: facilityOrg }),
      prisma.facility.count({ where: { AND: [facilityOrg, { status: 'ACTIVE' }] } }),
      prisma.facility.count({ where: { AND: [facilityOrg, { status: 'INACTIVE' }] } }),
      prisma.payer.count(),
      prisma.user.count({ where: { active: true } }),
      prisma.credentialingCase.count({ where: { AND: [caseWhere, { status: { notIn: ['APPROVED', 'REJECTED'] } }] } }),
      prisma.enrollmentApplication.count({ where: openEnrollmentWhere }),
      prisma.enrollmentApplication.count({ where: { AND: [enrollmentOrg, { status: 'APPROVED' }] } }),
      prisma.enrollmentApplication.count({ where: { AND: [enrollmentOrg, { status: 'DENIED' }] } }),
      prisma.enrollmentApplication.count({
        where: {
          AND: [
            enrollmentOrg,
            { nextFollowUpAt: { lt: now }, status: { notIn: [...OPEN_ENROLLMENT_STATUSES_EXCLUDED] } }
          ]
        }
      }),
      prisma.enrollmentApplication.count({
        where: { AND: [enrollmentOrg, { status: 'ADDITIONAL_INFORMATION_NEEDED' }] }
      }),
      prisma.credentialingCase.count({
        where: { AND: [caseWhere, { status: 'INFORMATION_NEEDED' }] }
      }),
      prisma.enrollmentApplication.count({
        where: {
          AND: [
            enrollmentOrg,
            { status: 'APPROVED' },
            {
              OR: [
                { decisionAt: { gte: todayStart, lte: todayEnd } },
                { decisionAt: null, updatedAt: { gte: todayStart, lte: todayEnd } }
              ]
            }
          ]
        }
      }),
      prisma.task.count({ where: { AND: [taskWhere, { status: { in: ['OPEN', 'IN_PROGRESS', 'BLOCKED'] }, dueAt: { lt: now } }] } }),
      prisma.task.count({
        where: {
          AND: [
            taskWhere,
            { assignedToId: req.user!.id, status: { in: ['OPEN', 'IN_PROGRESS', 'BLOCKED'] } }
          ]
        }
      }),
      prisma.document.count({ where: { AND: [documentWhere, { expiresAt: { gte: now, lte: soon }, ignored: false }] } }),
      prisma.document.count({
        where: {
          AND: [
            documentWhere,
            { OR: [{ status: 'MISSING' }, { required: true, storageKey: null }], ignored: false }
          ]
        }
      }),
      prisma.intakeRequest.count({ where: { AND: [intakeWhere, { status: { in: ['SENT', 'IN_PROGRESS', 'SUBMITTED', 'UNDER_REVIEW'] } }] } }),
      prisma.leaveRequest.count({
        where: { status: 'APPROVED', startDate: { lte: todayEnd }, endDate: { gte: todayStart } }
      }),
      prisma.attendanceRecord.count({ where: { workDate: todayStart, checkInAt: { not: null }, checkOutAt: null } }),
      prisma.credentialingCase.findMany({
        where: { AND: [caseWhere, { status: { notIn: ['APPROVED', 'REJECTED'] } }] },
        include: {
          provider: { select: { id: true, firstName: true, lastName: true, npi: true, primarySpecialty: true, status: true } },
          practice: { select: { id: true, name: true } }
        },
        orderBy: [{ dueAt: 'asc' }, { updatedAt: 'desc' }],
        take: 8
      }),
      prisma.enrollmentApplication.findMany({
        where: openEnrollmentWhere,
        include: {
          provider: { select: { id: true, firstName: true, lastName: true, npi: true, primarySpecialty: true, status: true } },
          organization: { select: { id: true, legalName: true } },
          facility: { select: { id: true, name: true } },
          payerPlan: { include: { payer: true } }
        },
        orderBy: [{ nextFollowUpAt: 'asc' }, { updatedAt: 'desc' }],
        take: 8
      }),
      prisma.task.findMany({
        where: { AND: [taskWhere, { status: { in: ['OPEN', 'IN_PROGRESS', 'BLOCKED'] } }] },
        include: { assignedTo: { select: { id: true, name: true } } },
        orderBy: [{ dueAt: 'asc' }, { priority: 'desc' }],
        take: 8
      }),
      prisma.auditEvent.findMany({
        where: auditWhere,
        select: {
          id: true, action: true, entityType: true, entityId: true, createdAt: true,
          actor: { select: { name: true, email: true } }
        },
        orderBy: { createdAt: 'desc' },
        take: 10
      }),
      prisma.enrollmentApplication.findMany({
        where: {
          AND: [
            enrollmentOrg,
            { nextFollowUpAt: { gte: now, lte: soon }, status: { notIn: [...OPEN_ENROLLMENT_STATUSES_EXCLUDED] } }
          ]
        },
        select: { id: true, applicationNo: true, nextFollowUpAt: true, status: true, assignedTo: true },
        orderBy: { nextFollowUpAt: 'asc' },
        take: 8
      }),
      prisma.document.findMany({
        where: { AND: [documentWhere, { expiresAt: { gte: now, lte: soon }, ignored: false }] },
        select: { id: true, title: true, type: true, expiresAt: true, facilityId: true, providerId: true },
        orderBy: { expiresAt: 'asc' },
        take: 8
      })
    ]);

    const birthdayProviders = await prisma.provider.findMany({
      where: { AND: [providerWhere, { dateOfBirth: { not: null } }] },
      select: { id: true, firstName: true, lastName: true, dateOfBirth: true },
      take: 500
    });

    type DatedPerson = {
      id: string;
      name: string;
      date: Date;
      age?: number;
      years?: number;
      sortKey: number;
      nextDate: Date;
    };

    const birthdayMapped: DatedPerson[] = birthdayProviders
      .filter((p): p is typeof p & { dateOfBirth: Date } => Boolean(p.dateOfBirth))
      .map((p) => {
        const nextDate = nextOccurrence(p.dateOfBirth, todayStart);
        return {
          id: p.id,
          name: `${p.firstName} ${p.lastName}`.trim(),
          date: p.dateOfBirth,
          age: yearsBetween(p.dateOfBirth, nextDate),
          sortKey: daysUntil(nextDate, todayStart),
          nextDate
        };
      })
      .filter((p) => p.sortKey >= 0 && p.sortKey <= 30)
      .sort((a, b) => a.sortKey - b.sortKey || a.name.localeCompare(b.name));

    const birthdaysToday = birthdayMapped
      .filter((p) => monthDayKey(p.date) === todayKey)
      .slice(0, 20)
      .map(({ id, name, date, age }) => ({ id, name, dateOfBirth: date, age, date }));
    const birthdaysUpcoming = birthdayMapped
      .filter((p) => monthDayKey(p.date) !== todayKey)
      .slice(0, 20)
      .map(({ id, name, date, age, nextDate }) => ({
        id, name, dateOfBirth: date, age, date: nextDate
      }));

    const [anniversaryOrgs, anniversaryPractices] = await Promise.all([
      prisma.organization.findMany({
        where: { establishedAt: { not: null }, ...orgWhere },
        select: { id: true, legalName: true, establishedAt: true },
        take: 300
      }),
      prisma.practice.findMany({
        where: { AND: [practiceOrg, { establishedAt: { not: null } }] },
        select: { id: true, name: true, establishedAt: true },
        take: 300
      })
    ]);

    const anniversaryMapped: DatedPerson[] = [
      ...anniversaryOrgs
        .filter((o): o is typeof o & { establishedAt: Date } => Boolean(o.establishedAt))
        .map((o) => {
          const nextDate = nextOccurrence(o.establishedAt, todayStart);
          return {
            id: `org-${o.id}`,
            name: o.legalName,
            date: o.establishedAt,
            years: yearsBetween(o.establishedAt, nextDate),
            sortKey: daysUntil(nextDate, todayStart),
            nextDate
          };
        }),
      ...anniversaryPractices
        .filter((p): p is typeof p & { establishedAt: Date } => Boolean(p.establishedAt))
        .map((p) => {
          const nextDate = nextOccurrence(p.establishedAt, todayStart);
          return {
            id: `practice-${p.id}`,
            name: p.name,
            date: p.establishedAt,
            years: yearsBetween(p.establishedAt, nextDate),
            sortKey: daysUntil(nextDate, todayStart),
            nextDate
          };
        })
    ]
      .filter((item) => item.sortKey >= 0 && item.sortKey <= 30)
      .sort((a, b) => a.sortKey - b.sortKey || a.name.localeCompare(b.name));

    const anniversariesToday = anniversaryMapped
      .filter((item) => monthDayKey(item.date) === todayKey)
      .slice(0, 20)
      .map(({ id, name, date, years }) => ({ id, name, establishedAt: date, years, date }));
    const anniversariesUpcoming = anniversaryMapped
      .filter((item) => monthDayKey(item.date) !== todayKey)
      .slice(0, 20)
      .map(({ id, name, date, years, nextDate }) => ({
        id, name, establishedAt: date, years, date: nextDate
      }));

    // Backward-compatible flat arrays (today only) plus structured today/upcoming.
    const birthdaysFlat = birthdaysToday.map(({ id, name, dateOfBirth }) => ({ id, name, dateOfBirth }));
    const anniversariesFlat = anniversariesToday.map(({ id, name, establishedAt }) => ({ id, name, establishedAt }));

    res.json({
      metrics: {
        providers,
        activeProviders,
        inactiveProviders,
        individualPractitioners: activeProviders,
        organizations,
        practices,
        activePractices,
        inactivePractices,
        facilities,
        activeFacilities,
        inactiveFacilities,
        payers,
        employees,
        activeCases,
        pendingEnrollments,
        approvedEnrollments,
        rejectedEnrollments,
        overdueFollowUps,
        actionRequired: actionRequiredEnrollments + actionRequiredCases,
        actionRequiredEnrollments,
        actionRequiredCases,
        approvedToday,
        overdueTasks,
        myTasks,
        expiringDocuments,
        missingCredentials,
        pendingIntake,
        onLeaveToday,
        checkedInToday
      },
      cases,
      enrollments,
      tasks,
      recentAudit,
      upcomingFollowUps,
      expiringList,
      birthdays: birthdaysFlat,
      anniversaries: anniversariesFlat,
      birthdaysToday,
      birthdaysUpcoming,
      anniversariesToday,
      anniversariesUpcoming
    });
  } catch (e) { next(e); }
});

export default router;
