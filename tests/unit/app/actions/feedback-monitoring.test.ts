import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    getFeedbackMonitoringData,
    sendPeriodAssessments,
    submitPeriodEmployeeAssessment,
    submitPeriodManagerAssessment,
} from '@/app/actions/feedback-monitoring';
import { db } from '@/lib/prisma';
import { auth } from '@/auth';
import { verifySecureToken } from '@/lib/security';
import {
    sendPeriodAssessmentEmployeeEmail,
    sendPeriodAssessmentManagerEmail,
} from '@/lib/email';

vi.mock('@/auth', () => ({
    auth: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
    db: {
        trainingSession: { findMany: vi.fn() },
        employee: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
        postTrainingAssessment: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
        },
        emailLog: { create: vi.fn() },
    },
}));

vi.mock('@/lib/security', () => ({
    generateSecureToken: vi.fn(() => 'mock-token'),
    verifySecureToken: vi.fn(),
}));

vi.mock('@/lib/email', () => ({
    getBaseUrl: vi.fn(() => 'https://portal.academythriveni.com'),
    sendPeriodAssessmentEmployeeEmail: vi.fn().mockResolvedValue({ success: true }),
    sendPeriodAssessmentManagerEmail: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('next/cache', () => ({
    revalidatePath: vi.fn(),
}));

describe('Feedback Monitoring & 30(+) Days Post-Training Assessment', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (auth as any).mockResolvedValue({ user: { role: 'ADMIN', email: 'admin@thriveni.com' } });
    });

    describe('getFeedbackMonitoringData', () => {
        it('rejects non-admin users', async () => {
            (auth as any).mockResolvedValue({ user: { role: 'USER' } });
            const res = await getFeedbackMonitoringData({ startMonth: '2026-11', endMonth: '2026-12' });
            expect(res.success).toBe(false);
            expect(res.error).toMatch(/Unauthorized/i);
        });

        it('includes both Present attendees without feedback and Enrollment feedback submitters without AttendanceRecord', async () => {
            (db.trainingSession.findMany as any).mockResolvedValue([
                {
                    id: 'sess-1',
                    programName: 'HEMM Maintenance',
                    altProgramName: null,
                    startDate: new Date('2026-12-16T00:00:00Z'),
                    endDate: new Date('2026-12-18T00:00:00Z'),
                    trainerName: 'Trainer A',
                    attendanceRecords: [
                        {
                            employee: {
                                id: 'EMP1',
                                name: 'Present No Feedback',
                                email: 'emp1@real.com',
                                department: 'Maint',
                                sectionName: 'HEMM',
                                location: 'Mine A',
                                managerId: null,
                                managerName: null,
                                managerEmail: 'mgr1@real.com',
                            },
                        },
                    ],
                    enrollments: [
                        {
                            empId: 'EMP2',
                            employeeName: 'Feedback No Attendance',
                            employeeEmail: 'emp2@real.com',
                            managerName: 'Mgr 2',
                            managerEmail: 'mgr2@real.com',
                            status: 'Pending',
                            trainingRating: 4,
                            postTrainingRating: null,
                        },
                    ],
                    nominationBatch: { nominations: [] },
                },
            ]);

            (db.employee.findMany as any).mockResolvedValue([
                {
                    id: 'EMP2',
                    name: 'Feedback No Attendance',
                    email: 'emp2@real.com',
                    department: 'Ops',
                    sectionName: 'Excavator',
                    location: 'Mine B',
                    managerId: null,
                    managerName: 'Mgr 2',
                    managerEmail: 'mgr2@real.com',
                },
            ]);
            (db.postTrainingAssessment.findMany as any).mockResolvedValue([]);

            const res = await getFeedbackMonitoringData({ startMonth: '2026-11', endMonth: '2026-12' });
            expect(res.success).toBe(true);
            expect(res.data?.employees).toHaveLength(2);

            const emp1 = res.data?.employees.find((e) => e.empId === 'EMP1');
            const emp2 = res.data?.employees.find((e) => e.empId === 'EMP2');
            expect(emp1?.feedbackGivenCount).toBe(0);
            expect(emp2?.feedbackGivenCount).toBe(1);
            expect(res.data?.kpis.sessionFeedbackGiven).toBe(1);
            expect(res.data?.kpis.sessionFeedbackPending).toBe(1);
        });
    });

    describe('sendPeriodAssessments', () => {
        it('skips demo emails cleanly and sends real emails', async () => {
            (db.employee.findMany as any).mockResolvedValue([
                { id: '1001', name: 'Demo User', email: '1001@thriveni.com', managerName: null, managerEmail: null },
                { id: '1002', name: 'Real User', email: 'real@company.com', managerName: 'Mgr', managerEmail: 'mgr@company.com' },
            ]);
            (db.postTrainingAssessment.findUnique as any).mockResolvedValue(null);
            (db.postTrainingAssessment.create as any)
                .mockResolvedValueOnce({ id: 'a-1' })
                .mockResolvedValueOnce({ id: 'a-2' });

            const res = await sendPeriodAssessments({
                periodLabel: 'Nov 2026 – Dec 2026',
                periodStart: '2026-11-01T00:00:00.000Z',
                periodEnd: '2026-12-31T23:59:59.999Z',
                targets: [
                    { empId: '1001', attendedSessions: [{ sessionId: 's1', programName: 'P1', startDate: '2026-12-01', endDate: '2026-12-02', trainerName: null, feedbackGiven: true }] },
                    { empId: '1002', attendedSessions: [{ sessionId: 's1', programName: 'P1', startDate: '2026-12-01', endDate: '2026-12-02', trainerName: null, feedbackGiven: true }] },
                ],
            });

            expect(res).toEqual({ success: true, sentCount: 1, skippedDemoCount: 1, failedCount: 0 });
            expect(sendPeriodAssessmentEmployeeEmail).toHaveBeenCalledTimes(1);
        });
    });

    describe('submitPeriodEmployeeAssessment', () => {
        it('rejects invalid token', async () => {
            (verifySecureToken as any).mockReturnValue(false);
            const fd = new FormData();
            fd.set('assessmentId', 'a-1');
            fd.set('token', 'bad');
            const res = await submitPeriodEmployeeAssessment(fd);
            expect(res.success).toBe(false);
            expect(res.error).toMatch(/token/i);
        });

        it('rejects incomplete Q1-Q5 ratings', async () => {
            (verifySecureToken as any).mockReturnValue(true);
            const fd = new FormData();
            fd.set('assessmentId', 'a-1');
            fd.set('token', 'good');
            fd.set('q1', '4');
            fd.set('q2', '5');
            const res = await submitPeriodEmployeeAssessment(fd);
            expect(res.success).toBe(false);
            expect(res.error).toMatch(/5 effectiveness/i);
        });

        it('sets status to NeedsManager when manager email is missing', async () => {
            (verifySecureToken as any).mockReturnValue(true);
            (db.postTrainingAssessment.findUnique as any).mockResolvedValue({
                id: 'a-1',
                periodLabel: 'Nov 2026',
                attendedSessions: [{ sessionId: 's1', programName: 'P1' }],
                employeeSubmittedAt: null,
                managerEmail: null,
                managerName: null,
                employee: { id: 'E1', name: 'Alice', managerId: null, managerName: null, managerEmail: null },
            });

            const fd = new FormData();
            fd.set('assessmentId', 'a-1');
            fd.set('token', 'good');
            fd.set('q1', '4');
            fd.set('q2', '5');
            fd.set('q3', '4');
            fd.set('q4', '5');
            fd.set('q5', '5');

            const res = await submitPeriodEmployeeAssessment(fd);
            expect(res.success).toBe(true);
            expect(db.postTrainingAssessment.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        q1_Relevance: 4,
                        q2_Application: 5,
                        q3_Performance: 4,
                        q4_Influence: 5,
                        q5_Efficiency: 5,
                        averageRating: 4.6,
                        status: 'NeedsManager',
                    }),
                })
            );
            expect(sendPeriodAssessmentManagerEmail).not.toHaveBeenCalled();
        });

        it('rejects duplicate employee submission', async () => {
            (verifySecureToken as any).mockReturnValue(true);
            (db.postTrainingAssessment.findUnique as any).mockResolvedValue({
                id: 'a-1',
                employeeSubmittedAt: new Date(),
                employee: { id: 'E1', name: 'Alice' },
            });

            const fd = new FormData();
            fd.set('assessmentId', 'a-1');
            fd.set('token', 'good');
            ['q1', 'q2', 'q3', 'q4', 'q5'].forEach((k) => fd.set(k, '5'));

            const res = await submitPeriodEmployeeAssessment(fd);
            expect(res.success).toBe(false);
            expect(res.error).toMatch(/already been submitted/i);
        });
    });

    describe('submitPeriodManagerAssessment', () => {
        it('requires reasoning when manager selects No, Disagree', async () => {
            (verifySecureToken as any).mockReturnValue(true);
            const fd = new FormData();
            fd.set('assessmentId', 'a-1');
            fd.set('token', 'good');
            fd.set('managerAgrees', 'No');

            const res = await submitPeriodManagerAssessment(fd);
            expect(res.success).toBe(false);
            expect(res.error).toMatch(/reason for disagreeing/i);
            expect(db.postTrainingAssessment.update).not.toHaveBeenCalled();
        });

        it('saves managerComment when Disagree with reason, and marks Completed', async () => {
            (verifySecureToken as any).mockReturnValue(true);
            (db.postTrainingAssessment.findUnique as any).mockResolvedValue({
                id: 'a-1',
                managerSubmittedAt: null,
            });

            const fd = new FormData();
            fd.set('assessmentId', 'a-1');
            fd.set('token', 'good');
            fd.set('managerAgrees', 'No');
            fd.set('managerComment', 'Needs follow-up coaching');

            const res = await submitPeriodManagerAssessment(fd);
            expect(res.success).toBe(true);
            expect(db.postTrainingAssessment.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        managerAgrees: 'No',
                        managerComment: 'Needs follow-up coaching',
                        status: 'Completed',
                    }),
                })
            );
        });

        it('clears managerComment when Agree and blocks duplicate manager submission', async () => {
            (verifySecureToken as any).mockReturnValue(true);
            (db.postTrainingAssessment.findUnique as any)
                .mockResolvedValueOnce({ id: 'a-1', managerSubmittedAt: null })
                .mockResolvedValueOnce({ id: 'a-1', managerSubmittedAt: new Date() });

            const fd = new FormData();
            fd.set('assessmentId', 'a-1');
            fd.set('token', 'good');
            fd.set('managerAgrees', 'Yes');
            fd.set('managerComment', 'ignored');

            const res1 = await submitPeriodManagerAssessment(fd);
            expect(res1.success).toBe(true);
            expect(db.postTrainingAssessment.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        managerAgrees: 'Yes',
                        managerComment: null,
                        status: 'Completed',
                    }),
                })
            );

            const res2 = await submitPeriodManagerAssessment(fd);
            expect(res2.success).toBe(false);
            expect(res2.error).toMatch(/already been submitted/i);
        });
    });
});
