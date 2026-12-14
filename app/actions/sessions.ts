'use server';

import { db } from '@/lib/prisma';
import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache'; // Added cache imports
import { sendEmail, sendFeedbackRequestEmail, sendManagerRejectionNotification, sendFeedbackReviewRequestEmail, sendManagerSessionApprovalEmail, sendBatchInvitationEmail, generateBatchInvitationHtml } from '@/lib/email';
import { SessionWithDetails } from '@/types/sessions';
import { auth } from "@/auth";
import { after } from 'next/server';

export async function getBatchInvitationPreview(sessionId: string) {
    const session = await auth();
    if (!session?.user?.email) {
        return { success: false, error: "Unauthorized" };
    }

    try {
        const trainingSession = await db.trainingSession.findUnique({
            where: { id: sessionId },
            include: {
                nominationBatch: {
                    include: {
                        program: true,
                        nominations: {
                            where: { status: 'Batched' },
                            include: { employee: true }
                        }
                    }
                }
            }
        });

        if (!trainingSession || !trainingSession.nominationBatch) {
            return { success: false, error: "Session not found." };
        }

        const nominations = trainingSession.nominationBatch.nominations;

        const toEmails = nominations.map(nom => nom.employee.email).filter(Boolean);
        const managerEmails = [...new Set(nominations.map(nom => nom.employee.managerEmail).filter(Boolean))] as string[];

        if (!managerEmails.includes('training.trc@thriveni.com')) {
            managerEmails.push('training.trc@thriveni.com');
        }

        // Generate Preview HTML
        // Participants are needed for the table
        const participants = nominations.map(nom => ({
            empId: nom.employee.id,
            name: nom.employee.name,
            designation: nom.employee.designation
        }));

        const topics = trainingSession.topics || trainingSession.nominationBatch.program?.objectives;

        const html = generateBatchInvitationHtml(
            trainingSession.altProgramName || trainingSession.programName,
            trainingSession.startDate,
            trainingSession.endDate,
            trainingSession.startTime || "8:30 am",
            trainingSession.endTime || "6:00 pm",
            trainingSession.location || "Training classroom, TRC",
            trainingSession.trainerName || "Internal/External",
            participants,
            topics
        );

        const sessionData = {
            programName: trainingSession.programName,
            altProgramName: trainingSession.altProgramName,
            startDate: trainingSession.startDate,
            endDate: trainingSession.endDate,
            startTime: trainingSession.startTime || "8:30 am",
            endTime: trainingSession.endTime || "6:00 pm",
            location: trainingSession.location || "Training classroom, TRC",
            trainerName: trainingSession.trainerName || "Internal/External",
            participants
        };

        return { success: true, to: toEmails, cc: managerEmails, html, sessionData };
    } catch (error) {
        console.error("Preview Error:", error);
        return { success: false, error: "Failed to load recipient preview." };
    }
}

export async function generateBatchInvitationPreview(
    programName: string,
    startDate: Date,
    endDate: Date,
    startTime: string,
    endTime: string,
    location: string,
    trainerName: string,
    participants: any[]
) {
    try {
        const html = generateBatchInvitationHtml(
            programName,
            startDate,
            endDate,
            startTime,
            endTime,
            location,
            trainerName,
            participants
        );
        return { success: true, html };
    } catch (error) {
        return { success: false, error: "Failed to generate preview." };
    }
}

export async function sendBatchInvitation(sessionId: string, customTo?: string[], customCc?: string[], customHtml?: string, customSubject?: string, isReminder: boolean = false) {
    const session = await auth();
    if (!session?.user?.email) {
        return { success: false, error: "Unauthorized" };
    }

    try {
        const trainingSession = await db.trainingSession.findUnique({
            where: { id: sessionId },
            include: {
                nominationBatch: {
                    include: {
                        program: true,
                        nominations: {
                            where: { status: 'Batched' }, // Only currently enrolled
                            include: { employee: true }
                        }
                    }
                }
            }
        });

        if (!trainingSession || !trainingSession.nominationBatch) {
            return { success: false, error: "Session not found." };
        }

        const nominations = trainingSession.nominationBatch.nominations;
        // Even if sending to custom list, we typically want the participant TABLE to be accurate to the batch.
        // So we still gather participants from the DB.
        if (nominations.length === 0) {
            return { success: false, error: "No participants in this batch." };
        }

        // Collect Participant Details
        const participants = nominations.map(nom => ({
            empId: nom.employee.id,
            name: nom.employee.name,
            designation: nom.employee.designation
        }));

        // Determine Recipients
        let toEmails: string[];
        let managerEmails: string[];

        if (customTo && customCc) {
            // Use custom provided lists
            toEmails = customTo;
            managerEmails = customCc;
        } else {
            // Fallback to default logic
            toEmails = nominations.map(nom => nom.employee.email);
            managerEmails = [...new Set(nominations.map(nom => nom.employee.managerEmail).filter(email => email !== null))] as string[];
        }

        // Always include training.trc@thriveni.com in CC for invitation emails
        if (!managerEmails.includes('training.trc@thriveni.com')) {
            managerEmails.push('training.trc@thriveni.com');
        }

        // Update DB immediately so UI is responsive
        await db.trainingSession.update({
            where: { id: sessionId },
            data: { emailsSent: true } // Mark as sent
        });

        revalidatePath(`/admin/sessions/${sessionId}/manage`);
        revalidateTag('sessions-list', 'max');
        revalidateTag('session-details', 'max');

        const topics = trainingSession.topics || trainingSession.nominationBatch.program?.objectives;

        // Send Email in the background to avoid Vercel timeouts
        after(async () => {
            try {
                await sendBatchInvitationEmail(
                    toEmails,
                    managerEmails,
                    trainingSession.altProgramName || trainingSession.programName,
                    trainingSession.startDate,
                    trainingSession.endDate,
                    trainingSession.startTime || "8:30 am",
                    trainingSession.endTime || "6:00 pm",
                    trainingSession.location || "Training classroom, TRC",
                    trainingSession.trainerName || "Internal/External",
                    participants,
                    customHtml,
                    customSubject,
                    sessionId,
                    isReminder,
                    topics
                );
            } catch (err) {
                console.error("Background email send failed:", err);
            }
        });

        return { success: true };

    } catch (error) {
        console.error("Send Invitation Error:", error);
        return { success: false, error: "System error while sending invitation." };
    }
}

export async function lockSessionBatch(sessionId: string) {
    const session = await auth();
    if (!session?.user?.email) {
        return { success: false, error: "Unauthorized" };
    }
    try {
        const trainingSession = await db.trainingSession.findUnique({
            where: { id: sessionId },
            select: { nominationBatchId: true }
        });

        if (!trainingSession || !trainingSession.nominationBatchId) {
            return { success: false, error: "Session or Batch not found" };
        }

        const result = await db.nominationBatch.updateMany({
            where: {
                id: trainingSession.nominationBatchId,
                status: 'Forming' // Guard: Only lock if currently Forming
            },
            data: { status: 'Scheduled' }
        });

        if (result.count > 0) {
            await db.trainingSession.update({
                where: { id: sessionId },
                data: { status: 'Scheduled' }
            });
        }

        if (result.count === 0) {
            // Check why it failed (Already Scheduled is fine, Completed is bad to overwrite)
            const currentBatch = await db.nominationBatch.findUnique({
                where: { id: trainingSession.nominationBatchId },
                select: { status: true }
            });

            if (currentBatch?.status === 'Completed') {
                return { success: false, error: "Cannot lock a Completed batch." };
            }
            // If it was already Scheduled, that's fine, treat as success or ignore.
        }

        revalidatePath(`/admin/dashboard/session/${sessionId}`);
        revalidatePath(`/admin/sessions/${sessionId}/manage`);
        revalidatePath('/admin/sessions');
        revalidateTag('sessions-list', 'max');
        revalidateTag('session-details', 'max');
        return { success: true };
    } catch (error) {
        console.error("Lock Batch Error:", error);
        return { success: false, error: "Database error" };
    }
}


export async function unlockSessionBatch(sessionId: string) {
    const session = await auth();
    if (!session?.user?.email) {
        return { success: false, error: "Unauthorized" };
    }
    try {
        const trainingSession = await db.trainingSession.findUnique({
            where: { id: sessionId },
            select: { nominationBatchId: true }
        });

        if (!trainingSession || !trainingSession.nominationBatchId) {
            return { success: false, error: "Session or Batch not found" };
        }

        const result = await db.nominationBatch.updateMany({
            where: {
                id: trainingSession.nominationBatchId,
                status: 'Scheduled' // Guard: Only unlock if currently Scheduled
            },
            data: { status: 'Forming' }
        });

        if (result.count > 0) {
            await db.trainingSession.update({
                where: { id: sessionId },
                data: { status: 'Forming' }
            });
        }

        if (result.count === 0) {
            const currentBatch = await db.nominationBatch.findUnique({
                where: { id: trainingSession.nominationBatchId },
                select: { status: true }
            });

            if (currentBatch?.status === 'Completed') {
                return { success: false, error: "Cannot unlock a Completed batch." };
            }
        }

        revalidatePath(`/admin/dashboard/session/${sessionId}`);
        revalidatePath(`/admin/sessions/${sessionId}/manage`);
        revalidatePath('/admin/sessions');
        revalidateTag('sessions-list', 'max');
        revalidateTag('session-details', 'max');
        return { success: true };
    } catch (error) {
        console.error("Unlock Batch Error:", error);
        return { success: false, error: "Database error" };
    }
}

export async function createSession(formData: FormData) {
    const session = await auth();
    // Align with auth.ts middleware bypass in development
    if (!session?.user?.email && process.env.NODE_ENV !== 'development') {
        return { error: "Unauthorized" };
    }
    const programName = formData.get('programName') as string;
    const trainerName = formData.get('trainerName') as string;
    const startDateRaw = formData.get('startDate') as string;
    const endDateRaw = formData.get('endDate') as string;

    if (!programName || !startDateRaw || !endDateRaw) {
        return { error: 'Missing required fields' };
    }

    const startDate = new Date(startDateRaw);
    const endDate = new Date(endDateRaw);

    // Auto-calculate Assessment Dates (+20 days)
    const assessmentDateRaw = formData.get('assessmentDate') as string;
    const assessmentDate = assessmentDateRaw
        ? new Date(assessmentDateRaw)
        : new Date(endDate.getTime() + 20 * 24 * 60 * 60 * 1000);

    const feedbackCreationDate = assessmentDate; // Keep them in sync for now

    // Initialize class dates as an empty array.
    // Trainers will dynamically add specific training dates from the Attendance Dashboard.
    const classDates: Date[] = [];

    try {
        const program = await db.program.findUnique({
            where: { name: programName }
        });

        if (!program) {
            return { error: `Program '${programName}' not found.` };
        }

        const batch = await db.nominationBatch.create({
            data: {
                name: `${programName} - ${startDate.toLocaleDateString()}`,
                programId: program.id,
                status: 'Forming',
                capacity: formData.get('capacity') ? parseInt(formData.get('capacity') as string) : 20
            }
        });

        const trainingSession = await db.trainingSession.create({
            data: {
                programName,
                altProgramName: formData.get('altProgramName') as string || null,
                trainerName,
                coordinatorName: formData.get('coordinatorName') as string || null,
                startDate,
                endDate,
                trainingDays: formData.get('trainingDays') ? parseFloat(formData.get('trainingDays') as string) : null,
                trainingHours: formData.get('trainingHours') ? parseFloat(formData.get('trainingHours') as string) : null,
                location: formData.get('location') as string,
                region: formData.get('region') as string,
                trainingLocationAddress: formData.get('trainingLocationAddress') as string,
                topics: formData.get('topics') as string,
                sessionCategory: formData.get('sessionCategory') as string,
                assessmentDate,
                feedbackCreationDate,
                classDates,
                nominationBatchId: batch.id
            }
        });

        const cohortProgramId = formData.get('cohortProgramId') as string | null;
        if (cohortProgramId) {
            const cohortProgram = await db.cohortProgram.findUnique({
                where: { id: cohortProgramId },
                include: { cohort: { include: { members: { where: { status: 'Active' } } } } }
            });

            if (cohortProgram) {
                await db.cohortProgram.update({
                    where: { id: cohortProgramId },
                    data: { sessionId: trainingSession.id, status: 'InProgress' }
                });

                const { resequenceCohortPrograms } = await import('@/app/actions/cohorts');
                await resequenceCohortPrograms(cohortProgram.cohortId);

                const members = cohortProgram.cohort.members;
                if (members.length > 0) {
                    const memberEmpIds = members.map(m => m.employeeId);
                    const existingNominations = await db.nomination.findMany({
                        where: {
                            empId: { in: memberEmpIds },
                            programId: cohortProgram.programId,
                            batchId: null
                        }
                    });

                    const coveredEmpIds = new Set(existingNominations.map(n => n.empId));

                    if (existingNominations.length > 0) {
                        await db.nomination.updateMany({
                            where: { id: { in: existingNominations.map(n => n.id) } },
                            data: {
                                batchId: batch.id,
                                status: 'Batched',
                                managerApprovalStatus: 'Approved'
                            }
                        });
                    }

                    const newMembers = members.filter(m => !coveredEmpIds.has(m.employeeId));
                    if (newMembers.length > 0) {
                        await db.nomination.createMany({
                            data: newMembers.map(member => ({
                                empId: member.employeeId,
                                programId: cohortProgram.programId,
                                batchId: batch.id,
                                status: 'Batched',
                                source: 'COHORT',
                                managerApprovalStatus: 'Approved',
                            })),
                            skipDuplicates: true,
                        });
                    }
                }
            }
        }

        revalidateTag('sessions-list', 'max');
        revalidateTag('session-details', 'max');
        revalidatePath('/admin/sessions');
        return { success: true, sessionId: trainingSession.id };
    } catch (error) {
        console.error('Create Session Error:', error);
        return { error: 'Failed to create session' };
    }
}

// CACHED: Session List
// CACHED: Session List (Micro-Caching: 1 hour)
// This prevents DB floods (1000 reqs -> 1 DB call) while keeping UI "real-time" for admins.
export const getSessions = unstable_cache(
    async () => {
        return await db.trainingSession.findMany({
            orderBy: { startDate: 'desc' },
            include: {
                enrollments: true,
                nominationBatch: {
                    include: {
                        nominations: {
                            include: {
                                employee: true
                            }
                        }
                    }
                }
            }
        });
    },
    ['sessions-list'],
    { revalidate: 3600, tags: ['sessions-list'] } // 1 hour cache
);

// CACHED: Single Session
// CACHED: Single Session (Micro-Caching: 1 hour)
export const getSessionById = unstable_cache(
    async (sessionId: string) => {
        return await db.trainingSession.findUnique({
            where: { id: sessionId },
            include: {
                nominationBatch: {
                    include: {
                        nominations: {
                            include: { employee: true }
                        },
                        program: true
                    }
                },
                emailLogs: {
                    orderBy: { createdAt: 'desc' }
                },
                attendanceRecords: true
            }
        });
    },
    ['session-details'],
    { revalidate: 3600, tags: ['session-details'] } // 1 hour cache
);

export async function getTrainingSessionsForDate(dateStr: string, trainerName?: string): Promise<SessionWithDetails[]> {
    try {
        // Create dates in local time (assuming server acts as IST or we want full day coverage regardless of UTC shift)
        // Alternatively, shift UTC to match IST 00:00 to 23:59
        // IST is UTC+5:30.
        // 00:00 IST = Prev Day 18:30 UTC.
        // 23:59 IST = Today 18:29 UTC.
        // Ideally, we construct the date object using the input string and force it to be start/end of that day.

        const startOfDay = new Date(dateStr + "T00:00:00.000+05:30");
        const endOfDay = new Date(dateStr + "T23:59:59.999+05:30");

        const whereClause: any = {
            startDate: {
                gte: startOfDay,
                lte: endOfDay
            }
        };

        if (trainerName) {
            whereClause.OR = [
                {
                    trainerName: {
                        contains: trainerName,
                        mode: 'insensitive'
                    }
                },
                {
                    coordinatorName: {
                        contains: trainerName,
                        mode: 'insensitive'
                    }
                }
            ];
        }

        return await db.trainingSession.findMany({
            where: whereClause,
            orderBy: { startDate: 'desc' },
            include: {
                nominationBatch: {
                    include: {
                        nominations: true
                    }
                }
            }
        });
    } catch (error) {
        console.error('Get Training Sessions For Date Error:', error);
        return [];
    }
}

export async function getPendingNominationsForProgram(programId: string) {
    const nominations = await db.nomination.findMany({
        where: {
            programId,
            status: { in: ['Pending', 'Approved', 'Absent'] },
            // Extra safety: If manager explicitly rejected the topic, don't show here 
            // even if status was bugged to 'Pending' in old records.
            managerApprovalStatus: { not: 'Rejected' }
        },
        include: {
            employee: true
        }
    });

    const statusPriority: Record<string, number> = {
        'Approved': 1,
        'Pending': 2,
        'Absent': 3,
    };

    return nominations.sort((a, b) =>
        (statusPriority[a.status] || 99) - (statusPriority[b.status] || 99)
    );
}

export async function addNominationsToBatch(batchId: string, nominationIds: string[]) {
    console.log('🚀 addNominationsToBatch called:', { batchId, nominationIds });
    const session = await auth();

    // Auth Bypass for local development
    if (!session?.user?.email && process.env.NODE_ENV !== 'production') {
        console.warn('⚠️ Dev Mode: Bypassing auth check for batch update');
    } else if (!session?.user?.email) {
        return { success: false, error: "Unauthorized" };
    }

    try {
        // 0. Check Batch Lock Status
        const preCheckBatch = await db.nominationBatch.findUnique({
            where: { id: batchId },
            select: { status: true }
        });

        if (!preCheckBatch) return { success: false, error: "Batch not found." };
        if (preCheckBatch?.status === 'Scheduled' || preCheckBatch?.status === 'Completed') {
            return { success: false, error: "Batch is locked." };
        }

        // 1. Resolve Redundant Nominations & Update
        // To avoid P2002 (Unique constraint failed on emp_id, batch_id), we check if any
        // of these employees are already in this batch (e.g. via Cohort or QR).

        // Find the empIds for the incoming nominations
        const incomingNominations = await db.nomination.findMany({
            where: { id: { in: nominationIds } },
            select: { id: true, empId: true }
        });

        const empIds = incomingNominations.map(n => n.empId);

        // Check who is already in this batch
        const alreadyInBatch = await db.nomination.findMany({
            where: {
                batchId,
                empId: { in: empIds }
            },
            select: { empId: true }
        });

        const existingEmpIds = new Set(alreadyInBatch.map(n => n.empId));

        // Split IDs into "To Update" and "To Cleanup (Redundant)"
        const toUpdateIds: string[] = [];
        const toCleanupIds: string[] = [];

        incomingNominations.forEach(nom => {
            if (existingEmpIds.has(nom.empId)) {
                toCleanupIds.push(nom.id);
            } else {
                toUpdateIds.push(nom.id);
            }
        });

        // Execute changes
        if (toUpdateIds.length > 0) {
            await db.nomination.updateMany({
                where: { id: { in: toUpdateIds } },
                data: {
                    batchId,
                    status: 'Batched'
                    // Note: We keep original managerApprovalStatus or update as needed.
                    // Usually from waitlist they are either Pending or Approved.
                }
            });
            console.log(`✅ Updated ${toUpdateIds.length} nominations to batch ${batchId}`);
        }

        if (toCleanupIds.length > 0) {
            // These employees are already in the batch (maybe via Cohort).
            // We just delete the redundant pending TNI nomination to clear the waitlist.
            await db.nomination.deleteMany({
                where: { id: { in: toCleanupIds } }
            });
            console.log(`🧹 Cleaned up ${toCleanupIds.length} redundant nominations`);
        }

        // 2. Fetch details for emails
        const batch = await db.nominationBatch.findUnique({
            where: { id: batchId },
            include: {
                trainingSession: true,
                program: true
            }
        });

        if (batch?.trainingSession) {
            const nominations = await db.nomination.findMany({
                where: { id: { in: nominationIds } },
                include: { employee: true }
            });

            // Automatically create default 'Present' records for any existing class dates
            const classDates = batch.trainingSession.classDates;
            if (classDates && classDates.length > 0) {
                const newEmpIds = nominations.map(n => n.employee.id);
                const attendanceData = [];
                for (const date of classDates) {
                    for (const empId of newEmpIds) {
                        attendanceData.push({
                            sessionId: batch.trainingSession.id,
                            empId: empId,
                            date: date,
                            status: 'Present'
                        });
                    }
                }
                if (attendanceData.length > 0) {
                    await db.attendanceRecord.createMany({
                        data: attendanceData,
                        skipDuplicates: true
                    });
                }
            }

            const { startDate, endDate } = batch.trainingSession;
            const programName = batch.trainingSession.altProgramName || batch.program?.name || 'Training Program';
            const topics = batch.trainingSession.topics || batch.program?.objectives || 'Training Topics';

            await Promise.all(nominations.map(async (nom) => {
                if (nom.employee.managerEmail) {
                    await sendManagerSessionApprovalEmail(
                        nom.employee.managerEmail,
                        nom.employee.managerName,
                        nom.employee.name,
                        programName,
                        startDate,
                        endDate,
                        nom.id,
                        topics
                    ).catch(err => console.error("❌ Email failed for", nom.employee.name, err));
                }
            }));
        }

        revalidateTag('employee-profile', 'max');
        revalidateTag('sessions-list', 'max');
        revalidateTag('session-details', 'max');
        revalidatePath('/admin/sessions');
        revalidateTag('tni-reports', 'max');
        if (batch?.trainingSession?.id) {
            revalidatePath(`/admin/sessions/${batch.trainingSession.id}/manage`);
        }

        return { success: true };
    } catch (error) {
        console.error('❌ addNominationsToBatch Error:', error);
        return { success: false, error: 'Failed to update database.' };
    }
}

export async function joinBatch(batchId: string, empId: string, managerDetails?: { managerName: string, managerEmail: string }) {
    try {
        // 1. Check if Employee exists
        let employee = await db.employee.findUnique({
            where: { id: empId }
        });

        if (!employee) {
            return { error: 'EMPLOYEE_NOT_FOUND' }; // Signal to UI to show registration form
        }

        if (managerDetails) {
            employee = await db.employee.update({
                where: { id: empId },
                data: {
                    managerName: managerDetails.managerName,
                    managerEmail: managerDetails.managerEmail
                }
            });
        }

        // 2. Check if already nominated/enrolled
        const existing = await db.nomination.findFirst({
            where: {
                empId,
                batchId
            }
        });

        if (existing) {
            return { error: 'You are already enrolled in this session.' };
        }

        // 3. Get Batch to find Program ID (needed for Nomination)
        const batch = await db.nominationBatch.findUnique({
            where: { id: batchId },
            include: {
                program: true,
                trainingSession: true
            }
        });

        if (!batch) {
            return { error: 'Invalid Batch ID.' };
        }

        // SECURITY FIX: Only allow joining IF the batch is still forming
        if (batch.status !== 'Forming') {
            return { error: 'This training session has been locked or completed. You cannot join now.' };
        }

        // 4. Link existing TNI or create a new Nomination
        const existingProgramTni = await db.nomination.findFirst({
            where: {
                empId,
                programId: batch.programId,
                batchId: null // Look for an unassigned TNI
            }
        });

        let nomination;
        if (existingProgramTni) {
            nomination = await db.nomination.update({
                where: { id: existingProgramTni.id },
                data: {
                    batchId,
                    status: 'Batched',
                    ...(existingProgramTni.source ? {} : { source: 'QR' }),
                    managerApprovalStatus: batch.trainingSession?.requireManagerApproval ? 'Pending' : 'Approved'
                }
            });
        } else {
            nomination = await db.nomination.create({
                data: {
                    empId,
                    programId: batch.programId,
                    batchId,
                    status: 'Batched',
                    source: 'QR',
                    justification: 'Self-Enrollment via QR Scan',
                    managerApprovalStatus: batch.trainingSession?.requireManagerApproval ? 'Pending' : 'Approved'
                }
            });
        }

        // Automatically create default 'Present' records for any existing class dates
        if (batch.trainingSession?.classDates && batch.trainingSession.classDates.length > 0) {
            const attendanceData = batch.trainingSession.classDates.map(date => ({
                sessionId: batch.trainingSession!.id,
                empId: empId,
                date: date,
                status: 'Present'
            }));
            await db.attendanceRecord.createMany({
                data: attendanceData,
                skipDuplicates: true
            });
        }

        // 5. Send Email if Session exists
        if (batch.trainingSession && employee.managerEmail && batch.trainingSession.requireManagerApproval) {
            const { startDate, endDate } = batch.trainingSession;
            const programName = batch.trainingSession.altProgramName || batch.program.name;
            await sendManagerSessionApprovalEmail(
                employee.managerEmail,
                employee.managerName,
                employee.name,
                programName,
                startDate,
                endDate,
                nomination.id,
                batch.trainingSession.topics || batch.program.objectives
            ).catch(console.error);
        }

        revalidateTag('employee-profile', 'max');
        revalidateTag('sessions-list', 'max');
        revalidateTag('session-details', 'max');
        revalidateTag('tni-reports', 'max');
        revalidatePath(`/admin/sessions`); // Update admin view
        return { success: true, employeeName: employee.name, programName: batch.program.name };

    } catch (error) {
        console.error('Join Batch Error:', error);
        return { error: 'Failed to join session. Please try again.' };
    }
}

export async function getBatchBasicDetails(batchId: string) {
    try {
        const batch = await db.nominationBatch.findUnique({
            where: { id: batchId },
            include: {
                trainingSession: true,
                program: true
            }
        });

        if (!batch) {
            return { success: false, error: 'Batch not found' };
        }

        return {
            success: true,
            programName: batch.program?.name || batch.trainingSession?.programName,
            startDate: batch.trainingSession?.startDate,
            endDate: batch.trainingSession?.endDate,
            location: batch.trainingSession?.location || batch.proposedLocation,
            requireManagerApproval: batch.trainingSession?.requireManagerApproval || false
        };
    } catch (error) {
        console.error('Get Batch Basic Details Error:', error);
        return { success: false, error: 'System error' };
    }
}

export async function registerAndJoinBatch(batchId: string, formData: {
    empId: string;
    name: string;
    email: string;
    sectionName: string;
    designation: string;
    mobile: string;
    grade: 'EXECUTIVE' | 'WORKMAN';
    location: string;
    managerName: string;
    managerEmail: string;
    managerMobile?: string;
    doj?: string;
    dob?: string;
    projectLocation?: string;
}) {
    try {
        // 1. Double check batch validity
        const batch = await db.nominationBatch.findUnique({
            where: { id: batchId },
            include: {
                program: true,
                trainingSession: true
            }
        });

        if (!batch) {
            return { error: 'Invalid Batch ID.' };
        }

        // SECURITY FIX: Only allow joining IF the batch is still forming
        if (batch.status !== 'Forming') {
            return { error: 'This training session has been locked or completed. You cannot join now.' };
        }

        // Validation for JIT registration
        if (!formData.empId || formData.empId.length > 50) return { error: "Invalid Employee ID" };
        if (!formData.name || formData.name.length > 100) return { error: "Invalid Name" };
        if (!formData.email || formData.email.length > 100) return { error: "Invalid Email" };
        if (!formData.mobile || formData.mobile.length > 20) return { error: "Invalid Mobile" };
        if (!formData.managerEmail || formData.managerEmail.length > 100) return { error: "Invalid Manager Email" };

        // 2. Create Employee with ALL master fields
        // Use upsert just in case of race condition or if they were deactivated
        const employee = await db.employee.upsert({
            where: { id: formData.empId },
            update: {
                name: formData.name.substring(0, 100),
                email: formData.email.substring(0, 100),
                sectionName: formData.sectionName?.substring(0, 100),
                designation: formData.designation?.substring(0, 100),
                mobile: formData.mobile.substring(0, 20),
                grade: formData.grade,
                location: formData.location?.substring(0, 100),
                doj: formData.doj ? new Date(formData.doj) : undefined,
                dob: formData.dob ? new Date(formData.dob) : undefined,
                projectLocation: formData.projectLocation?.substring(0, 100),
                managerName: formData.managerName?.substring(0, 100),
                managerEmail: formData.managerEmail.substring(0, 100),
                managerMobile: formData.managerMobile?.substring(0, 15)
            },
            create: {
                id: formData.empId.substring(0, 50),
                name: formData.name.substring(0, 100),
                email: formData.email.substring(0, 100),
                sectionName: formData.sectionName?.substring(0, 100),
                designation: formData.designation?.substring(0, 100),
                mobile: formData.mobile.substring(0, 20),
                grade: formData.grade,
                location: formData.location?.substring(0, 100),
                doj: formData.doj ? new Date(formData.doj) : undefined,
                dob: formData.dob ? new Date(formData.dob) : undefined,
                projectLocation: formData.projectLocation?.substring(0, 100),
                managerName: formData.managerName?.substring(0, 100),
                managerEmail: formData.managerEmail.substring(0, 100),
                managerMobile: formData.managerMobile?.substring(0, 15)
            }
        });

        // 3. Link existing TNI or create a new Nomination
        const existingProgramTni = await db.nomination.findFirst({
            where: {
                empId: employee.id,
                programId: batch.programId,
                batchId: null // Look for an unassigned TNI
            }
        });

        let nomination;
        if (existingProgramTni) {
            nomination = await db.nomination.update({
                where: { id: existingProgramTni.id },
                data: {
                    batchId,
                    status: 'Batched',
                    ...(existingProgramTni.source ? {} : { source: 'QR' }),
                    managerApprovalStatus: batch.trainingSession?.requireManagerApproval ? 'Pending' : 'Approved'
                }
            });
        } else {
            nomination = await db.nomination.create({
                data: {
                    empId: employee.id,
                    programId: batch.programId,
                    batchId,
                    status: 'Batched',
                    source: 'QR',
                    justification: 'JIT Registration via QR Scan',
                    managerApprovalStatus: batch.trainingSession?.requireManagerApproval ? 'Pending' : 'Approved'
                }
            });
        }

        // Automatically create default 'Present' records for any existing class dates
        if (batch.trainingSession?.classDates && batch.trainingSession.classDates.length > 0) {
            const attendanceData = batch.trainingSession.classDates.map(date => ({
                sessionId: batch.trainingSession!.id,
                empId: employee.id,
                date: date,
                status: 'Present'
            }));
            await db.attendanceRecord.createMany({
                data: attendanceData,
                skipDuplicates: true
            });
        }

        // 4. Send Email if Session exists
        // Note: We use formData.managerEmail because employee object return from upsert might not have it if upsert return behavior varies, 
        // but robustly we should use employee.managerEmail or formData.managerEmail.
        if (batch.trainingSession && formData.managerEmail && batch.trainingSession.requireManagerApproval) {
            const { startDate, endDate } = batch.trainingSession;
            const programName = batch.trainingSession.altProgramName || batch.program.name;
            await sendManagerSessionApprovalEmail(
                formData.managerEmail,
                formData.managerName,
                formData.name,
                programName,
                startDate,
                endDate,
                nomination.id,
                batch.trainingSession.topics || batch.program.objectives
            ).catch(console.error);
        }

        revalidateTag('employee-profile', 'max');
        revalidateTag('sessions-list', 'max');
        revalidateTag('session-details', 'max');
        revalidateTag('tni-reports', 'max');
        revalidatePath(`/admin/sessions`);
        return { success: true, employeeName: employee.name, programName: batch.program.name };

    } catch (error) {

        console.error('Register and Join Error:', error);
        return { error: 'Failed to register and enroll. Please try again.' };
    }
}

export async function removeNominationFromBatch(nominationId: string) {
    const session = await auth();
    if (!session?.user?.email) {
        return { success: false, error: "Unauthorized" };
    }
    try {
        // 0. Check Batch Lock via Nomination -> Batch
        const nomination = await db.nomination.findUnique({
            where: { id: nominationId },
            include: { batch: { include: { trainingSession: true } } }
        });

        if (nomination?.batch?.status === 'Scheduled' || nomination?.batch?.status === 'Completed') {
            return { success: false, error: "Batch is locked." };
        }

        await db.nomination.update({
            where: { id: nominationId },
            data: {
                batchId: null,
                status: 'Pending',
                managerApprovalStatus: 'Pending', // Reset approval flow
                managerRejectionReason: null      // Clean up any old rejection reasons
            }
        });

        const sessionId = nomination?.batch?.trainingSession?.id;
        if (sessionId && nomination?.empId) {
            await db.attendanceRecord.deleteMany({
                where: {
                    sessionId: sessionId,
                    empId: nomination.empId
                }
            });
        }

        revalidatePath('/admin/sessions');
        revalidateTag('sessions-list', 'max');
        revalidateTag('session-details', 'max');
        revalidateTag('employee-profile', 'max');
        revalidateTag('tni-reports', 'max');
        return { success: true };
    } catch (error) {
        console.error('Remove Nomination Error:', error);
        return { error: 'Failed to remove participant.' };
    }
}

export async function toggleManagerApprovalRequirement(sessionId: string, requireApproval: boolean) {
    const session = await auth();
    if (!session?.user?.email) {
        return { success: false, error: "Unauthorized" };
    }
    try {
        await db.trainingSession.update({
            where: { id: sessionId },
            data: { requireManagerApproval: requireApproval }
        });

        revalidatePath(`/admin/sessions/${sessionId}/manage`);
        revalidatePath('/admin/sessions');
        revalidateTag('sessions-list', 'max');
        revalidateTag('session-details', 'max');
        return { success: true };
    } catch (error) {
        console.error('Toggle Manager Approval Error:', error);
        return { error: 'Failed to update manager approval requirement setting.' };
    }
}

export async function toggleAllowWalkIns(sessionId: string, allowWalkIns: boolean) {
    const session = await auth();
    if (!session?.user?.email) {
        return { success: false, error: "Unauthorized" };
    }
    try {
        await db.trainingSession.update({
            where: { id: sessionId },
            data: { allowWalkIns: allowWalkIns }
        });

        revalidatePath(`/admin/sessions/${sessionId}/manage`);
        revalidatePath('/admin/sessions');
        revalidateTag('sessions-list', 'max');
        revalidateTag('session-details', 'max');
        return { success: true };
    } catch (error) {
        console.error('Toggle Allow Walk-Ins Error:', error);
        return { error: 'Failed to update walk-in setting.' };
    }
}

export async function getEmployeeForConfirmation(empId: string) {
    try {
        const employee = await db.employee.findUnique({
            where: { id: empId },
            select: {
                id: true,
                name: true,
                designation: true,
                sectionName: true,
                location: true,
                managerName: true,
                managerEmail: true,
                managerId: true,
                managerMobile: true,
            }
        });

        if (!employee) {
            return { error: 'EMPLOYEE_NOT_FOUND' };
        }

        return { success: true, employee };
    } catch (error) {
        console.error('Get Employee For Confirmation Error:', error);
        return { error: 'System error' };
    }
}
