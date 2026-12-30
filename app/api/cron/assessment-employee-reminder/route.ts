import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/prisma';
import { sendPeriodAssessmentEmployeeEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

const REMINDER_DELAY_DAYS = 7;

function isDemoEmailAddress(email?: string | null, empId?: string | null): boolean {
    const emailLower = (email || '').trim().toLowerCase();
    if (!emailLower) return true;
    if (empId && emailLower === `${empId.trim().toLowerCase()}@thriveni.com`) return true;
    return /^\d+@thriveni\.com$/i.test(emailLower);
}

export async function GET(req: NextRequest) {
    const authHeader = req.headers.get('authorization');
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
        return new Response('Unauthorized', { status: 401 });
    }

    try {
        const cutoffDate = new Date(Date.now() - REMINDER_DELAY_DAYS * 24 * 60 * 60 * 1000);

        const pendingAssessments = await db.postTrainingAssessment.findMany({
            where: {
                employeeSubmittedAt: null,
                stopEmployeeReminders: false,
                sentAt: {
                    lte: cutoffDate,
                },
            },
            include: {
                employee: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
            },
        });

        if (pendingAssessments.length === 0) {
            return NextResponse.json(
                { success: true, message: 'No pending employee assessment reminders to send.', processed: 0 },
                { status: 200 }
            );
        }

        let sentCount = 0;
        let skippedDemoCount = 0;
        let failedCount = 0;
        const details: Array<{ empId: string; assessmentId: string; status: string; error?: string }> = [];

        for (const assessment of pendingAssessments) {
            if (isDemoEmailAddress(assessment.employee.email, assessment.empId)) {
                skippedDemoCount++;
                details.push({
                    empId: assessment.empId,
                    assessmentId: assessment.id,
                    status: 'SkippedDemo',
                });
                continue;
            }

            const sessions = (assessment.attendedSessions as Array<{ programName: string }> | null) || [];
            const programNames = sessions.map((s) => s.programName);

            const res = await sendPeriodAssessmentEmployeeEmail({
                employeeEmail: assessment.employee.email,
                employeeName: assessment.employee.name,
                periodLabel: assessment.periodLabel,
                programNames,
                assessmentId: assessment.id,
            });

            if (res.success) {
                sentCount++;
                details.push({
                    empId: assessment.empId,
                    assessmentId: assessment.id,
                    status: 'Sent',
                });
            } else {
                failedCount++;
                details.push({
                    empId: assessment.empId,
                    assessmentId: assessment.id,
                    status: 'Failed',
                    error: res.error,
                });
            }
        }

        return NextResponse.json({
            success: true,
            processed: pendingAssessments.length,
            sentCount,
            skippedDemoCount,
            failedCount,
            details,
        });
    } catch (error: unknown) {
        console.error('Assessment Employee Reminder Cron Error:', error);
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : 'Cron job failed.' },
            { status: 500 }
        );
    }
}
