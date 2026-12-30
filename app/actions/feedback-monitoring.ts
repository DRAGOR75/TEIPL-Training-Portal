'use server';

import { auth } from '@/auth';
import { db } from '@/lib/prisma';
import {
    getBaseUrl,
    sendPeriodAssessmentEmployeeEmail,
    sendPeriodAssessmentManagerEmail,
} from '@/lib/email';
import { generateSecureToken, verifySecureToken } from '@/lib/security';
import { revalidatePath } from 'next/cache';

export interface AttendedSessionItem {
    sessionId: string;
    programName: string;
    startDate: string;
    endDate: string;
    trainerName: string | null;
    location?: string | null;
    feedbackGiven: boolean;
}

export interface MonitoringEmployeeRow {
    empId: string;
    name: string;
    email: string;
    isDemoEmail: boolean;
    department: string;
    section: string;
    location: string;
    managerId: string | null;
    managerName: string | null;
    managerEmail: string | null;
    attendedSessions: AttendedSessionItem[];
    feedbackGivenCount: number;
    totalSessionsCount: number;
    assessment: {
        id: string;
        status: string;
        sentAt: string;
        employeeSubmittedAt: string | null;
        managerSubmittedAt: string | null;
        stopEmployeeReminders: boolean;
        managerEmail: string | null;
        managerName: string | null;
        averageRating: number | null;
    } | null;
}

export interface MonthlyBreakdownItem {
    monthKey: string;
    monthLabel: string;
    sessionsCount: number;
    attendedCount: number;
    feedbackGivenCount: number;
}

export interface SessionFilterOption {
    id: string;
    programName: string;
    startDate: string;
    endDate: string;
}

export interface FeedbackMonitoringData {
    periodLabel: string;
    periodStart: string;
    periodEnd: string;
    kpis: {
        totalAttendedEmployees: number;
        totalSessionAttendances: number;
        sessionFeedbackGiven: number;
        sessionFeedbackPending: number;
        assessmentNotSent: number;
        assessmentSentToEmployee: number;
        assessmentNeedsManager: number;
        assessmentAwaitingManager: number;
        assessmentCompleted: number;
    };
    monthlyBreakdown: MonthlyBreakdownItem[];
    employees: MonitoringEmployeeRow[];
    filterOptions: {
        sections: string[];
        locations: string[];
        trainingLocations: string[];
        sessions: SessionFilterOption[];
    };
}

async function requireAdminSession() {
    const session = await auth();
    const role = (session?.user as { role?: string } | undefined)?.role;
    if (!session?.user || role !== 'ADMIN') {
        throw new Error('Unauthorized: Admin access required.');
    }
    return session;
}

function isDemoEmailAddress(email?: string | null, empId?: string | null): boolean {
    const emailLower = (email || '').trim().toLowerCase();
    if (!emailLower) return true;
    if (empId && emailLower === `${empId.trim().toLowerCase()}@thriveni.com`) return true;
    return /^\d+@thriveni\.com$/i.test(emailLower);
}

function getMonthBounds(startYM: string, endYM: string) {
    const [sy, sm] = startYM.split('-').map(Number);
    const [ey, em] = endYM.split('-').map(Number);

    const start = new Date(Date.UTC(sy, sm - 1, 1, 0, 0, 0, 0));
    const end = new Date(Date.UTC(ey, em, 0, 23, 59, 59, 999));

    const fmt = (d: Date) =>
        d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

    const label = startYM === endYM ? fmt(start) : `${fmt(start)} – ${fmt(end)}`;
    return { start, end, label };
}

function getDateBounds(startDateStr: string, endDateStr: string) {
    const [sy, sm, sd] = startDateStr.split('-').map(Number);
    const [ey, em, ed] = endDateStr.split('-').map(Number);

    const start = new Date(Date.UTC(sy, sm - 1, sd, 0, 0, 0, 0));
    const end = new Date(Date.UTC(ey, em - 1, ed, 23, 59, 59, 999));

    const fmt = (d: Date) =>
        d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

    const label = startDateStr === endDateStr ? fmt(start) : `${fmt(start)} – ${fmt(end)}`;
    return { start, end, label };
}

export async function getFeedbackMonitoringData(params?: {
    startMonth?: string;
    endMonth?: string;
    startDate?: string;
    endDate?: string;
    sessionId?: string;
}): Promise<{ success: boolean; data?: FeedbackMonitoringData; error?: string }> {
    try {
        await requireAdminSession();

        const now = new Date();
        const defaultEndYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const defaultStartYM = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;

        const startYM = params?.startMonth || defaultStartYM;
        const endYM = params?.endMonth || defaultEndYM;
        const { start, end, label: periodLabel } =
            params?.startDate && params?.endDate
                ? getDateBounds(params.startDate, params.endDate)
                : getMonthBounds(startYM, endYM);
        const selectedSessionId = params?.sessionId && params.sessionId !== 'ALL' ? params.sessionId : undefined;

        const completedSessions = await db.trainingSession.findMany({
            where: {
                status: { not: 'Cancelled' },
                OR: [
                    { status: 'Completed' },
                    { endDate: { lte: now } },
                ],
            },
            select: {
                id: true,
                programName: true,
                altProgramName: true,
                startDate: true,
                endDate: true,
            },
            orderBy: { endDate: 'desc' },
        });

        // Fetch either the selected session or all non-cancelled sessions overlapping the period
        const sessions = await db.trainingSession.findMany({
            where: selectedSessionId
                ? {
                    id: selectedSessionId,
                    status: { not: 'Cancelled' },
                }
                : {
                    status: { not: 'Cancelled' },
                    startDate: { lte: end },
                    endDate: { gte: start },
                },
            include: {
                attendanceRecords: {
                    where: { status: 'Present' },
                    include: {
                        employee: {
                            select: {
                                id: true,
                                name: true,
                                email: true,
                                department: true,
                                sectionName: true,
                                location: true,
                                managerId: true,
                                managerName: true,
                                managerEmail: true,
                            },
                        },
                    },
                },
                enrollments: {
                    select: {
                        empId: true,
                        employeeName: true,
                        employeeEmail: true,
                        managerName: true,
                        managerEmail: true,
                        status: true,
                        trainingRating: true,
                        postTrainingRating: true,
                    },
                },
                nominationBatch: {
                    include: {
                        nominations: {
                            where: { status: 'Completed' },
                            include: {
                                employee: {
                                    select: {
                                        id: true,
                                        name: true,
                                        email: true,
                                        department: true,
                                        sectionName: true,
                                        location: true,
                                        managerId: true,
                                        managerName: true,
                                        managerEmail: true,
                                    },
                                },
                            },
                        },
                    },
                },
            },
            orderBy: { startDate: 'desc' },
        });

        type EmpAcc = {
            empId: string;
            name: string;
            email: string;
            department: string;
            section: string;
            location: string;
            managerId: string | null;
            managerName: string | null;
            managerEmail: string | null;
            sessionsMap: Map<string, AttendedSessionItem>;
        };

        const isEnrollmentSubmitted = (enr: (typeof sessions)[number]['enrollments'][number]) =>
            enr.status !== 'Pending' ||
            enr.trainingRating !== null ||
            enr.postTrainingRating !== null;

        // Batch-fetch Employee profiles for submitted enrollments (in case attendance/completion wasn't marked)
        const submittedEmpIds = new Set<string>();
        const submittedEmails = new Set<string>();
        for (const s of sessions) {
            for (const enr of s.enrollments) {
                if (!isEnrollmentSubmitted(enr)) continue;
                if (enr.empId) submittedEmpIds.add(enr.empId);
                if (enr.employeeEmail) submittedEmails.add(enr.employeeEmail);
            }
        }

        const enrollmentEmployees =
            submittedEmpIds.size > 0 || submittedEmails.size > 0
                ? await db.employee.findMany({
                    where: {
                        OR: [
                            ...(submittedEmpIds.size > 0 ? [{ id: { in: Array.from(submittedEmpIds) } }] : []),
                            ...(submittedEmails.size > 0 ? [{ email: { in: Array.from(submittedEmails) } }] : []),
                        ],
                    },
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        department: true,
                        sectionName: true,
                        location: true,
                        managerId: true,
                        managerName: true,
                        managerEmail: true,
                    },
                })
                : [];

        const empById = new Map(enrollmentEmployees.map((e) => [e.id.toUpperCase(), e]));
        const empByEmail = new Map(
            enrollmentEmployees.filter((e) => e.email).map((e) => [e.email!.toLowerCase(), e])
        );

        const employeeMap = new Map<string, EmpAcc>();
        const monthMap = new Map<string, { monthLabel: string; sessionIds: Set<string>; attended: number; feedbackGiven: number }>();

        for (const s of sessions) {
            const monthKey = `${s.startDate.getUTCFullYear()}-${String(s.startDate.getUTCMonth() + 1).padStart(2, '0')}`;
            const monthLabel = s.startDate.toLocaleDateString('en-US', {
                month: 'short',
                year: 'numeric',
                timeZone: 'UTC',
            });
            if (!monthMap.has(monthKey)) {
                monthMap.set(monthKey, { monthLabel, sessionIds: new Set(), attended: 0, feedbackGiven: 0 });
            }
            const mBucket = monthMap.get(monthKey)!;
            mBucket.sessionIds.add(s.id);

            // Build feedback lookup for this session
            const feedbackByEmpId = new Set<string>();
            const feedbackByEmail = new Set<string>();
            for (const enr of s.enrollments) {
                if (isEnrollmentSubmitted(enr)) {
                    if (enr.empId) feedbackByEmpId.add(enr.empId.toUpperCase());
                    if (enr.employeeEmail) feedbackByEmail.add(enr.employeeEmail.toLowerCase());
                }
            }

            // Collect unique employees for this session from AttendanceRecord, Completed Nominations, or submitted Enrollment feedback
            const sessionAttendees = new Map<string, NonNullable<(typeof s.attendanceRecords)[number]['employee']>>();
            for (const att of s.attendanceRecords) {
                if (att.employee) sessionAttendees.set(att.employee.id, att.employee);
            }
            for (const nom of s.nominationBatch?.nominations || []) {
                if (nom.employee && !sessionAttendees.has(nom.employee.id)) {
                    sessionAttendees.set(nom.employee.id, nom.employee);
                }
            }
            for (const enr of s.enrollments) {
                if (!isEnrollmentSubmitted(enr)) continue;
                const matched =
                    (enr.empId ? empById.get(enr.empId.toUpperCase()) : undefined) ||
                    (enr.employeeEmail ? empByEmail.get(enr.employeeEmail.toLowerCase()) : undefined);
                if (matched && !sessionAttendees.has(matched.id)) {
                    sessionAttendees.set(matched.id, matched);
                } else if (!matched && enr.empId && !sessionAttendees.has(enr.empId)) {
                    sessionAttendees.set(enr.empId, {
                        id: enr.empId,
                        name: enr.employeeName,
                        email: enr.employeeEmail || '',
                        department: null,
                        sectionName: null,
                        location: null,
                        managerId: null,
                        managerName: enr.managerName || null,
                        managerEmail: enr.managerEmail || null,
                    });
                }
            }

            for (const emp of sessionAttendees.values()) {
                const feedbackGiven =
                    feedbackByEmpId.has(emp.id.toUpperCase()) ||
                    (emp.email ? feedbackByEmail.has(emp.email.toLowerCase()) : false);

                mBucket.attended += 1;
                if (feedbackGiven) mBucket.feedbackGiven += 1;

                if (!employeeMap.has(emp.id)) {
                    employeeMap.set(emp.id, {
                        empId: emp.id,
                        name: emp.name,
                        email: emp.email || '',
                        department: emp.department || emp.sectionName || 'N/A',
                        section: emp.sectionName || 'N/A',
                        location: emp.location || 'N/A',
                        managerId: emp.managerId,
                        managerName: emp.managerName,
                        managerEmail: emp.managerEmail,
                        sessionsMap: new Map(),
                    });
                }

                const acc = employeeMap.get(emp.id)!;
                if (!acc.sessionsMap.has(s.id)) {
                    acc.sessionsMap.set(s.id, {
                        sessionId: s.id,
                        programName: s.altProgramName || s.programName,
                        startDate: s.startDate.toISOString(),
                        endDate: s.endDate.toISOString(),
                        trainerName: s.trainerName,
                        location: s.location || null,
                        feedbackGiven,
                    });
                }
            }
        }

        // Resolve missing managerEmail from managerId if possible
        const missingMgrIds = Array.from(
            new Set(
                Array.from(employeeMap.values())
                    .filter((e) => !e.managerEmail && e.managerId)
                    .map((e) => e.managerId!)
            )
        );

        const resolvedManagers = missingMgrIds.length
            ? await db.employee.findMany({
                where: { id: { in: missingMgrIds } },
                select: { id: true, name: true, email: true },
            })
            : [];
        const managerLookup = new Map(resolvedManagers.map((m) => [m.id.toUpperCase(), m]));

        // Fetch existing consolidated assessments for this periodLabel
        const existingAssessments = await db.postTrainingAssessment.findMany({
            where: { periodLabel },
        });
        const assessmentMap = new Map(existingAssessments.map((a) => [a.empId, a]));

        const employees: MonitoringEmployeeRow[] = [];
        const sectionsSet = new Set<string>();
        const locationsSet = new Set<string>();
        const trainingLocationsSet = new Set<string>();

        let totalSessionAttendances = 0;
        let sessionFeedbackGiven = 0;
        let assessmentNotSent = 0;
        let assessmentSentToEmployee = 0;
        let assessmentNeedsManager = 0;
        let assessmentAwaitingManager = 0;
        let assessmentCompleted = 0;

        for (const acc of employeeMap.values()) {
            const attendedSessions = Array.from(acc.sessionsMap.values());
            const feedbackGivenCount = attendedSessions.filter((x) => x.feedbackGiven).length;
            const totalSessionsCount = attendedSessions.length;

            totalSessionAttendances += totalSessionsCount;
            sessionFeedbackGiven += feedbackGivenCount;

            let mgrEmail = acc.managerEmail;
            let mgrName = acc.managerName;
            if (!mgrEmail && acc.managerId) {
                const mgr = managerLookup.get(acc.managerId.toUpperCase());
                if (mgr) {
                    mgrEmail = mgr.email;
                    if (!mgrName) mgrName = mgr.name;
                }
            }

            const existing = assessmentMap.get(acc.empId) || null;
            if (!existing) {
                assessmentNotSent += 1;
            } else if (existing.status === 'SentToEmployee') {
                assessmentSentToEmployee += 1;
            } else if (existing.status === 'NeedsManager') {
                assessmentNeedsManager += 1;
            } else if (existing.status === 'AwaitingManager') {
                assessmentAwaitingManager += 1;
            } else if (existing.status === 'Completed') {
                assessmentCompleted += 1;
            }

            if (acc.section && acc.section !== 'N/A') sectionsSet.add(acc.section);
            if (acc.location && acc.location !== 'N/A') locationsSet.add(acc.location);
            for (const attSess of attendedSessions) {
                if (attSess.location && attSess.location.trim()) {
                    trainingLocationsSet.add(attSess.location.trim());
                }
            }

            const isDemoEmail = isDemoEmailAddress(acc.email, acc.empId);

            employees.push({
                empId: acc.empId,
                name: acc.name,
                email: acc.email,
                isDemoEmail,
                department: acc.department,
                section: acc.section,
                location: acc.location,
                managerId: acc.managerId,
                managerName: mgrName,
                managerEmail: existing?.managerEmail || mgrEmail || null,
                attendedSessions,
                feedbackGivenCount,
                totalSessionsCount,
                assessment: existing
                    ? {
                        id: existing.id,
                        status: existing.status,
                        sentAt: existing.sentAt.toISOString(),
                        employeeSubmittedAt: existing.employeeSubmittedAt?.toISOString() || null,
                        managerSubmittedAt: existing.managerSubmittedAt?.toISOString() || null,
                        stopEmployeeReminders: existing.stopEmployeeReminders,
                        managerEmail: existing.managerEmail,
                        managerName: existing.managerName,
                        averageRating: existing.averageRating,
                    }
                    : null,
            });
        }

        employees.sort((a, b) => a.name.localeCompare(b.name));

        const monthlyBreakdown: MonthlyBreakdownItem[] = Array.from(monthMap.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([monthKey, val]) => ({
                monthKey,
                monthLabel: val.monthLabel,
                sessionsCount: val.sessionIds.size,
                attendedCount: val.attended,
                feedbackGivenCount: val.feedbackGiven,
            }));

        return {
            success: true,
            data: {
                periodLabel,
                periodStart: start.toISOString(),
                periodEnd: end.toISOString(),
                kpis: {
                    totalAttendedEmployees: employees.length,
                    totalSessionAttendances,
                    sessionFeedbackGiven,
                    sessionFeedbackPending: totalSessionAttendances - sessionFeedbackGiven,
                    assessmentNotSent,
                    assessmentSentToEmployee,
                    assessmentNeedsManager,
                    assessmentAwaitingManager,
                    assessmentCompleted,
                },
                monthlyBreakdown,
                employees,
                filterOptions: {
                    sections: Array.from(sectionsSet).sort(),
                    locations: Array.from(locationsSet).sort(),
                    trainingLocations: Array.from(trainingLocationsSet).sort(),
                    sessions: completedSessions.map((s) => ({
                        id: s.id,
                        programName: s.altProgramName || s.programName,
                        startDate: s.startDate.toISOString(),
                        endDate: s.endDate.toISOString(),
                    })),
                },
            },
        };
    } catch (error: unknown) {
        console.error('Error fetching feedback monitoring data:', error);
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to load monitoring data.',
        };
    }
}

export async function sendPeriodAssessments(input: {
    periodLabel: string;
    periodStart: string;
    periodEnd: string;
    targets: Array<{
        empId: string;
        attendedSessions: AttendedSessionItem[];
        managerEmail?: string | null;
        managerName?: string | null;
    }>;
}): Promise<{ success: boolean; sentCount: number; skippedDemoCount: number; failedCount: number; error?: string }> {
    try {
        await requireAdminSession();

        if (!input.targets.length) {
            return { success: false, sentCount: 0, skippedDemoCount: 0, failedCount: 0, error: 'No employees selected.' };
        }

        const empIds = input.targets.map((t) => t.empId);
        const employees = await db.employee.findMany({
            where: { id: { in: empIds } },
            select: { id: true, name: true, email: true, managerEmail: true, managerName: true },
        });
        const empLookup = new Map(employees.map((e) => [e.id, e]));

        let sentCount = 0;
        let skippedDemoCount = 0;
        let failedCount = 0;

        for (const target of input.targets) {
            const emp = empLookup.get(target.empId);
            if (!emp) {
                failedCount += 1;
                continue;
            }

            const existing = await db.postTrainingAssessment.findUnique({
                where: { empId_periodLabel: { empId: emp.id, periodLabel: input.periodLabel } },
            });

            const assessment = existing
                ? await db.postTrainingAssessment.update({
                    where: { id: existing.id },
                    data: {
                        attendedSessions: target.attendedSessions as unknown as object,
                        managerEmail: existing.managerEmail || target.managerEmail || emp.managerEmail || null,
                        managerName: existing.managerName || target.managerName || emp.managerName || null,
                    },
                })
                : await db.postTrainingAssessment.create({
                    data: {
                        empId: emp.id,
                        periodLabel: input.periodLabel,
                        periodStart: new Date(input.periodStart),
                        periodEnd: new Date(input.periodEnd),
                        attendedSessions: target.attendedSessions as unknown as object,
                        status: 'SentToEmployee',
                        managerEmail: target.managerEmail || emp.managerEmail || null,
                        managerName: target.managerName || emp.managerName || null,
                    },
                });

            if (isDemoEmailAddress(emp.email, emp.id)) {
                skippedDemoCount += 1;
                continue;
            }

            const programNames = target.attendedSessions.map((s) => s.programName);
            const mailRes = await sendPeriodAssessmentEmployeeEmail({
                employeeEmail: emp.email,
                employeeName: emp.name,
                periodLabel: input.periodLabel,
                programNames,
                assessmentId: assessment.id,
            });

            await db.emailLog.create({
                data: {
                    recipientEmail: emp.email,
                    recipientType: 'Participant',
                    emailType: 'PeriodAssessmentEmployee',
                    subject: `Action Required: 30(+) Days Post-Training Effectiveness Feedback (${input.periodLabel})`,
                    status: mailRes.success ? 'Sent' : 'Failed',
                    errorMessage: mailRes.success ? null : String(mailRes.error || 'Unknown error'),
                },
            });

            if (mailRes.success) {
                sentCount += 1;
            } else {
                failedCount += 1;
            }
        }

        revalidatePath('/admin/feedback-monitoring');
        return { success: true, sentCount, skippedDemoCount, failedCount };
    } catch (error: unknown) {
        console.error('Error sending period assessments:', error);
        return {
            success: false,
            sentCount: 0,
            skippedDemoCount: 0,
            failedCount: 0,
            error: error instanceof Error ? error.message : 'Failed to send assessments.',
        };
    }
}

export async function assignAssessmentManager(input: {
    empId: string;
    periodLabel: string;
    periodStart: string;
    periodEnd: string;
    attendedSessions: AttendedSessionItem[];
    managerEmail: string;
    managerName?: string;
    saveToEmployee: boolean;
    sendToManagerNow: boolean;
}): Promise<{ success: boolean; error?: string }> {
    try {
        await requireAdminSession();

        const email = input.managerEmail.trim();
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return { success: false, error: 'Please enter a valid manager email address.' };
        }

        const emp = await db.employee.findUnique({
            where: { id: input.empId },
            select: { id: true, name: true },
        });
        if (!emp) return { success: false, error: 'Employee not found.' };

        if (input.saveToEmployee) {
            await db.employee.update({
                where: { id: emp.id },
                data: {
                    managerEmail: email,
                    ...(input.managerName?.trim() ? { managerName: input.managerName.trim() } : {}),
                },
            });
        }

        const existing = await db.postTrainingAssessment.findUnique({
            where: { empId_periodLabel: { empId: emp.id, periodLabel: input.periodLabel } },
        });

        const assessment = existing
            ? await db.postTrainingAssessment.update({
                where: { id: existing.id },
                data: {
                    managerEmail: email,
                    managerName: input.managerName?.trim() || existing.managerName,
                    status:
                        existing.employeeSubmittedAt && existing.status === 'NeedsManager'
                            ? 'AwaitingManager'
                            : existing.status,
                },
            })
            : await db.postTrainingAssessment.create({
                data: {
                    empId: emp.id,
                    periodLabel: input.periodLabel,
                    periodStart: new Date(input.periodStart),
                    periodEnd: new Date(input.periodEnd),
                    attendedSessions: input.attendedSessions as unknown as object,
                    managerEmail: email,
                    managerName: input.managerName?.trim() || null,
                    status: 'SentToEmployee',
                },
            });

        if (input.sendToManagerNow && assessment.employeeSubmittedAt && !isDemoEmailAddress(email)) {
            const sessions = (assessment.attendedSessions as unknown as AttendedSessionItem[]) || input.attendedSessions;
            const mailRes = await sendPeriodAssessmentManagerEmail({
                managerEmail: email,
                managerName: assessment.managerName,
                employeeName: emp.name,
                periodLabel: input.periodLabel,
                programNames: sessions.map((s) => s.programName),
                assessmentId: assessment.id,
            });

            await db.emailLog.create({
                data: {
                    recipientEmail: email,
                    recipientType: 'Manager',
                    emailType: 'PeriodAssessmentManager',
                    subject: `Manager Review Required: ${emp.name} — 30(+) Days Post-Training Effectiveness Feedback (${input.periodLabel})`,
                    status: mailRes.success ? 'Sent' : 'Failed',
                    errorMessage: mailRes.success ? null : String(mailRes.error || 'Unknown error'),
                },
            });

            if (!mailRes.success) {
                return { success: false, error: 'Manager saved, but email delivery failed.' };
            }
        }

        revalidatePath('/admin/feedback-monitoring');
        return { success: true };
    } catch (error: unknown) {
        console.error('Error assigning manager:', error);
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to assign manager.',
        };
    }
}

export async function getAssessmentShareLink(assessmentId: string, target: 'employee' | 'manager') {
    await requireAdminSession();
    const baseUrl = getBaseUrl();
    const token = generateSecureToken(assessmentId);
    return `${baseUrl}/assessment/${target}/${assessmentId}?token=${token}`;
}

export async function toggleEmployeeAutoReminders(assessmentId: string, stop: boolean) {
    try {
        await requireAdminSession();
        await db.postTrainingAssessment.update({
            where: { id: assessmentId },
            data: { stopEmployeeReminders: stop },
        });
        revalidatePath('/admin/feedback-monitoring');
        return { success: true };
    } catch (error: unknown) {
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to update reminder preference.',
        };
    }
}

export async function resendAssessmentStepEmail(assessmentId: string, target: 'employee' | 'manager') {
    try {
        await requireAdminSession();
        const assessment = await db.postTrainingAssessment.findUnique({
            where: { id: assessmentId },
            include: { employee: { select: { id: true, name: true, email: true } } },
        });
        if (!assessment) return { success: false, error: 'Assessment not found.' };

        const sessions = (assessment.attendedSessions as unknown as AttendedSessionItem[]) || [];
        const programNames = sessions.map((s) => s.programName);

        if (target === 'employee') {
            if (isDemoEmailAddress(assessment.employee.email, assessment.empId)) {
                return { success: false, error: 'Employee has a demo email. Use Copy Link instead.' };
            }
            const res = await sendPeriodAssessmentEmployeeEmail({
                employeeEmail: assessment.employee.email,
                employeeName: assessment.employee.name,
                periodLabel: assessment.periodLabel,
                programNames,
                assessmentId: assessment.id,
            });
            return res.success ? { success: true } : { success: false, error: 'Failed to send email.' };
        } else {
            if (!assessment.managerEmail) {
                return { success: false, error: 'No manager email assigned yet.' };
            }
            if (isDemoEmailAddress(assessment.managerEmail)) {
                return { success: false, error: 'Manager has a demo email. Use Copy Link instead.' };
            }
            const res = await sendPeriodAssessmentManagerEmail({
                managerEmail: assessment.managerEmail,
                managerName: assessment.managerName,
                employeeName: assessment.employee.name,
                periodLabel: assessment.periodLabel,
                programNames,
                assessmentId: assessment.id,
            });
            return res.success ? { success: true } : { success: false, error: 'Failed to send email.' };
        }
    } catch (error: unknown) {
        return { success: false, error: error instanceof Error ? error.message : 'Failed to resend email.' };
    }
}

export async function submitPeriodEmployeeAssessment(formData: FormData) {
    const assessmentId = (formData.get('assessmentId') as string) || '';
    const token = (formData.get('token') as string) || '';

    if (!assessmentId || !token || !verifySecureToken(token, assessmentId)) {
        return { success: false, error: 'Invalid or expired security token.' };
    }

    const q1 = Number(formData.get('q1') ?? formData.get('q1_Relevance'));
    const q2 = Number(formData.get('q2') ?? formData.get('q2_Application'));
    const q3 = Number(formData.get('q3') ?? formData.get('q3_Performance'));
    const q4 = Number(formData.get('q4') ?? formData.get('q4_Influence'));
    const q5 = Number(formData.get('q5') ?? formData.get('q5_Efficiency'));

    if (!q1 || !q2 || !q3 || !q4 || !q5) {
        return { success: false, error: 'Please rate all 5 effectiveness questions.' };
    }

    const averageRating = Number(((q1 + q2 + q3 + q4 + q5) / 5).toFixed(2));

    try {
        const assessment = await db.postTrainingAssessment.findUnique({
            where: { id: assessmentId },
            include: {
                employee: {
                    select: {
                        id: true,
                        name: true,
                        managerId: true,
                        managerName: true,
                        managerEmail: true,
                    },
                },
            },
        });

        if (!assessment) return { success: false, error: 'Assessment record not found.' };
        if (assessment.employeeSubmittedAt) {
            return { success: false, error: 'Self-assessment has already been submitted.' };
        }

        // Resolve manager email
        let mgrEmail = assessment.managerEmail || assessment.employee.managerEmail || null;
        let mgrName = assessment.managerName || assessment.employee.managerName || null;
        if (!mgrEmail && assessment.employee.managerId) {
            const mgr = await db.employee.findUnique({
                where: { id: assessment.employee.managerId },
                select: { email: true, name: true },
            });
            if (mgr?.email) {
                mgrEmail = mgr.email;
                if (!mgrName) mgrName = mgr.name;
            }
        }

        const nextStatus = mgrEmail ? 'AwaitingManager' : 'NeedsManager';

        await db.postTrainingAssessment.update({
            where: { id: assessment.id },
            data: {
                q1_Relevance: q1,
                q2_Application: q2,
                q3_Performance: q3,
                q4_Influence: q4,
                q5_Efficiency: q5,
                averageRating,
                employeeSubmittedAt: new Date(),
                managerEmail: mgrEmail,
                managerName: mgrName,
                status: nextStatus,
            },
        });

        if (mgrEmail && !isDemoEmailAddress(mgrEmail, assessment.employee.managerId)) {
            const sessions = (assessment.attendedSessions as unknown as AttendedSessionItem[]) || [];
            const mailRes = await sendPeriodAssessmentManagerEmail({
                managerEmail: mgrEmail,
                managerName: mgrName,
                employeeName: assessment.employee.name,
                periodLabel: assessment.periodLabel,
                programNames: sessions.map((s) => s.programName),
                assessmentId: assessment.id,
            });

            await db.emailLog.create({
                data: {
                    recipientEmail: mgrEmail,
                    recipientType: 'Manager',
                    emailType: 'PeriodAssessmentManager',
                    subject: `Manager Review Required: ${assessment.employee.name} — 30(+) Days Post-Training Effectiveness Feedback (${assessment.periodLabel})`,
                    status: mailRes.success ? 'Sent' : 'Failed',
                    errorMessage: mailRes.success ? null : String(mailRes.error || 'Unknown error'),
                },
            });
        }

        revalidatePath('/admin/feedback-monitoring');
        return { success: true };
    } catch (error: unknown) {
        console.error('Error submitting employee period assessment:', error);
        return { success: false, error: 'Failed to submit assessment.' };
    }
}

export async function submitPeriodManagerAssessment(formData: FormData) {
    const assessmentId = (formData.get('assessmentId') as string) || '';
    const token = (formData.get('token') as string) || '';

    if (!assessmentId || !token || !verifySecureToken(token, assessmentId)) {
        return { success: false, error: 'Invalid or expired security token.' };
    }

    const managerAgrees = ((formData.get('managerAgrees') as string) || '').trim();
    const managerComment = ((formData.get('managerComment') as string) || '').trim();

    if (!managerAgrees) {
        return { success: false, error: 'Please select your agreement decision.' };
    }
    if (managerAgrees === 'No' && !managerComment) {
        return { success: false, error: 'Please provide a reason for disagreeing.' };
    }

    try {
        const assessment = await db.postTrainingAssessment.findUnique({
            where: { id: assessmentId },
        });
        if (!assessment) return { success: false, error: 'Assessment not found.' };
        if (assessment.managerSubmittedAt) {
            return { success: false, error: 'Manager review has already been submitted.' };
        }

        await db.postTrainingAssessment.update({
            where: { id: assessment.id },
            data: {
                managerAgrees,
                managerComment: managerAgrees === 'No' ? managerComment : null,
                managerSubmittedAt: new Date(),
                status: 'Completed',
            },
        });

        revalidatePath('/admin/feedback-monitoring');
        return { success: true };
    } catch (error: unknown) {
        console.error('Error submitting manager period assessment:', error);
        return { success: false, error: 'Failed to submit manager review.' };
    }
}
