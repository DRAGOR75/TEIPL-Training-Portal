import { db } from '@/lib/prisma';
import { verifySecureToken } from '@/lib/security';
import { AttendedSessionItem, submitPeriodEmployeeAssessment } from '@/app/actions/feedback-monitoring';
import { EmployeeFeedbackClient } from '@/app/feedback/employee/[id]/EmployeeFeedbackClient';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function EmployeePeriodAssessmentPage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ token?: string }>;
}) {
    const { id } = await params;
    const { token } = await searchParams;

    if (!token || !verifySecureToken(token, id)) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 text-center">
                <div className="max-w-md bg-white p-8 rounded-2xl shadow-lg border-t-4 border-red-500">
                    <h1 className="text-2xl font-bold text-slate-800 mb-2">Access Denied</h1>
                    <p className="text-slate-600 text-sm">
                        Invalid or expired security token. Please use the link provided in your email.
                    </p>
                </div>
            </div>
        );
    }

    const assessment = await db.postTrainingAssessment.findUnique({
        where: { id },
        include: { employee: { select: { id: true, name: true, department: true, sectionName: true } } },
    });

    if (!assessment) {
        return <div className="p-8 text-center text-red-600 font-semibold">Invalid Assessment Link.</div>;
    }

    if (assessment.employeeSubmittedAt) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 text-center">
                <div className="max-w-md bg-white p-8 rounded-2xl shadow-lg border-t-4 border-emerald-500 space-y-2">
                    <h1 className="text-2xl font-bold text-slate-900">Already Submitted</h1>
                    <p className="text-slate-600 text-sm">
                        Your Post-Training Self-Assessment for <strong>{assessment.periodLabel}</strong> has already been recorded.
                    </p>
                </div>
            </div>
        );
    }

    const sessions = (assessment.attendedSessions as unknown as AttendedSessionItem[]) || [];

    async function saveAssessment(formData: FormData) {
        'use server';
        const res = await submitPeriodEmployeeAssessment(formData);
        if (!res.success) {
            throw new Error(res.error || 'Failed to submit assessment.');
        }
        redirect('/feedback/success');
    }

    return (
        <EmployeeFeedbackClient
            assessmentId={assessment.id}
            token={token}
            programName={assessment.periodLabel}
            employeeName={assessment.employee.name}
            sessions={sessions}
            saveFeedback={saveAssessment}
        />
    );
}
