import { db } from '@/lib/prisma';
import { verifySecureToken } from '@/lib/security';
import { AttendedSessionItem } from '@/app/actions/feedback-monitoring';
import ManagerAssessmentClient from './ManagerAssessmentClient';

export const dynamic = 'force-dynamic';

export default async function ManagerPeriodAssessmentPage({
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
                    <p className="text-slate-600 text-sm">Invalid or expired security token.</p>
                </div>
            </div>
        );
    }

    const assessment = await db.postTrainingAssessment.findUnique({
        where: { id },
        include: {
            employee: {
                select: { id: true, name: true, designation: true, sectionName: true },
            },
        },
    });

    if (!assessment) {
        return <div className="p-8 text-center text-red-600 font-semibold">Invalid Assessment Link.</div>;
    }

    if (!assessment.employeeSubmittedAt) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 text-center">
                <div className="max-w-md bg-white p-8 rounded-2xl shadow-lg border-t-4 border-amber-500 space-y-2">
                    <h1 className="text-xl font-bold text-slate-900">Awaiting Employee Submission</h1>
                    <p className="text-slate-600 text-sm">
                        <strong>{assessment.employee.name}</strong> has not submitted their Self-Assessment for{' '}
                        <strong>{assessment.periodLabel}</strong> yet.
                    </p>
                </div>
            </div>
        );
    }

    if (assessment.managerSubmittedAt) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 text-center">
                <div className="max-w-md bg-white p-8 rounded-2xl shadow-lg border-t-4 border-emerald-500 space-y-2">
                    <h1 className="text-2xl font-bold text-slate-900">Review Already Completed</h1>
                    <p className="text-slate-600 text-sm">
                        You have already completed the Manager Assessment for <strong>{assessment.employee.name}</strong> ({assessment.periodLabel}).
                    </p>
                </div>
            </div>
        );
    }

    const sessions = (assessment.attendedSessions as unknown as AttendedSessionItem[]) || [];

    return (
        <ManagerAssessmentClient
            assessmentId={assessment.id}
            token={token}
            periodLabel={assessment.periodLabel}
            employeeName={assessment.employee.name}
            empId={assessment.employee.id}
            designation={assessment.employee.designation}
            section={assessment.employee.sectionName}
            sessions={sessions}
            q1_Relevance={assessment.q1_Relevance}
            q2_Application={assessment.q2_Application}
            q3_Performance={assessment.q3_Performance}
            q4_Influence={assessment.q4_Influence}
            q5_Efficiency={assessment.q5_Efficiency}
            averageRating={assessment.averageRating}
        />
    );
}
