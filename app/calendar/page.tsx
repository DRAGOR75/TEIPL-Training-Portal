import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from '@/lib/prisma';
import { getSessions } from '@/app/actions/sessions';
import { getTrainers } from '@/app/actions/trainers';
import CalendarSyncClient from '@/components/user/CalendarSyncClient';
import { auth } from '@/auth';

export const dynamic = 'force-dynamic';

export default async function EmployeeCalendarPage() {
    const session = await auth();
    const empId = session?.user?.id;

    if (!session?.user) {
        redirect('/login');
    }

    const [programs, rawSessions, trainers, locations] = await Promise.all([
        db.program.findMany({
            select: { id: true, name: true },
            orderBy: { name: 'asc' }
        }),
        getSessions(),
        getTrainers(),
        db.location.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } })
    ]);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const activeSessions = rawSessions.filter(s => new Date(s.endDate) >= today);

    // Map to the simple interface required by the Gantt component
    const normalizedSessions = activeSessions.map(s => ({
        id: s.id,
        programName: s.altProgramName || s.programName,
        trainerName: s.trainerName,
        startDate: s.startDate,
        endDate: s.endDate,
        location: s.location ?? undefined
    }));

    // Map upcoming actual sessions for the enrollment table
    const upcomingEvents = activeSessions
        .filter(s => s.nominationBatchId)
        .map(s => ({
            id: s.nominationBatchId, // Used by selfNominateCalendar which expects a batchId
            capacity: s.nominationBatch?.capacity || 30,
            nominations: s.nominationBatch?.nominations || [],
            proposedStartDate: s.startDate,
            proposedEndDate: s.endDate,
            program: { name: s.altProgramName || s.programName },
            proposedTrainer: s.trainerName,
            proposedLocation: s.location
        }))
        .sort((a, b) => new Date(a.proposedStartDate).getTime() - new Date(b.proposedStartDate).getTime());

    return (
        <main className="min-h-screen bg-slate-50 py-6 sm:py-12 px-3 sm:px-6">
            <div className="max-w-[1600px] mx-auto">
                <div className="mb-6 sm:mb-10">
                    <h1 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight uppercase mb-2 sm:mb-3 italic">Training <span className="text-emerald-600">Calendar</span> </h1>

                </div>

                <CalendarSyncClient
                    programs={programs}
                    sessions={normalizedSessions}
                    trainers={trainers}
                    locations={locations}
                    upcomingEvents={upcomingEvents}
                    empId={empId ?? null}
                />
            </div>
        </main>
    );
}
