'use server';
// Force recompile

import { db } from '@/lib/prisma';
import { Grade, Gender } from '@prisma/client';
import {
    normalizeEmployeeGroup,
    normalizeOnRollContract,
    normalizeGender,
    normalizeGrade,
} from '@/lib/employee-normalization';
import { redirect } from 'next/navigation';
import { revalidatePath, revalidateTag, updateTag, unstable_cache } from 'next/cache';
import { after } from 'next/server';
import { auth } from '@/auth';
import { verifySecureToken } from '@/lib/security';

export async function checkEmployeeAccess(formData: FormData) {
    const empId = formData.get('empId') as string;
    if (!empId || empId.length > 50) {
        throw new Error('Valid Employee ID is required (max 50 chars)');
    }
    redirect(`/tni/${empId}`);
}

export async function getManagerDetails(managerId: string) {
    if (!managerId) return null;
    const employee = await db.employee.findUnique({
        where: { id: managerId },
        select: {
            name: true,
            email: true,
            mobile: true
        }
    });
    return employee;
}

export async function searchEmployeesAction(query: string) {
    const session = await auth();
    if (!session || !['ADMIN', 'TRAINER'].includes(session.user?.role || '')) {
        return [];
    }

    const q = query.trim();
    if (!q) {
        return await db.employee.findMany({
            select: {
                id: true,
                name: true,
                email: true,
                mobile: true
            },
            orderBy: { name: 'asc' },
            take: 25
        });
    }

    return await db.employee.findMany({
        where: {
            OR: [
                { id: { contains: q, mode: 'insensitive' } },
                { name: { contains: q, mode: 'insensitive' } },
                { email: { contains: q, mode: 'insensitive' } },
                { mobile: { contains: q, mode: 'insensitive' } }
            ]
        },
        select: {
            id: true,
            name: true,
            email: true,
            mobile: true
        },
        orderBy: { name: 'asc' },
        take: 25
    });
}

export async function getEmployeeSearchSummary(empId: string) {
    if (!empId) return null;
    return await db.employee.findUnique({
        where: { id: empId },
        select: {
            id: true,
            name: true,
            email: true,
            mobile: true
        }
    });
}

const getCachedSections = unstable_cache(
    async () => {
        return await db.section.findMany({
            select: { id: true, name: true },
            orderBy: { name: 'asc' }
        });
    },
    ['tni-sections-list'],
    { revalidate: 3600, tags: ['sections'] }
);

// We need to wrap the cached function to pass the empId to the keyParts
export const getEmployeeProfile = async (empId: string) => {
    const fetchEmployee = unstable_cache(
        async (id: string) => {
            const employee = await db.employee.findUnique({
                where: { id },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    grade: true,
                    sectionName: true,
                    location: true,
                    mobile: true,
                    designation: true,
                    doj: true,
                    dob: true,
                    projectLocation: true,
                    gender: true,
                    managerId: true,
                    managerName: true,
                    managerEmail: true,
                    managerMobile: true,
                    status: true,
                    departmentGroup: true,
                    region: true,
                    organization: true,
                    highestQualification: true,
                    department: true,
                    aadharNumber: true,
                    employeeGrouupMNmw: true,
                    onRollContract: true,
                    nominations: {
                        where: {
                            createdAt: { gte: new Date(new Date().getFullYear(), 0, 1) },
                            status: { not: 'Inactive' }
                        },
                        select: {
                            id: true,
                            status: true,
                            justification: true,
                            managerApprovalStatus: true,
                            managerRejectionReason: true,
                            createdAt: true,
                            program: {
                                select: {
                                    id: true,
                                    name: true,
                                    category: true
                                }
                            },
                            batch: {
                                select: {
                                    id: true,
                                    proposedStartDate: true,
                                    trainingSession: {
                                        select: {
                                            id: true,
                                            startDate: true
                                        }
                                    }
                                }
                            }
                        }
                    },
                    trainingHistory: {
                        orderBy: { startDate: 'desc' },
                        select: {
                            id: true,
                            programName: true,
                            altProgramName: true,
                            subjectCode: true,
                            progCategory: true,
                            startDate: true,
                            endDate: true,
                            trainingDays: true,
                            trainingHours: true,
                            location: true,
                            region: true,
                            status: true
                        }
                    },
                    systemTrainingHistory: {
                        orderBy: { startDate: 'desc' },
                        select: {
                            id: true,
                            programName: true,
                            altProgramName: true,
                            subjectCode: true,
                            progCategory: true,
                            startDate: true,
                            endDate: true,
                            trainingDays: true,
                            trainingHours: true,
                            location: true,
                            status: true
                        }
                    },
                    testRecords: {
                        orderBy: { testDate: 'desc' },
                        select: {
                            id: true,
                            subjectId: true,
                            subjectName: true,
                            altSubjectName: true,
                            testDate: true,
                            month: true,
                            year: true,
                            obtainedMarks: true,
                            maxMarks: true,
                            trainingMode: true,
                            facilitator: true,
                            qualified: true
                        }
                    },
                    lmsRecords: {
                        orderBy: { completionDate: 'desc' },
                        select: {
                            id: true,
                            courseId: true,
                            courseName: true,
                            altCourseName: true,
                            completionDate: true,
                            enrollmentDate: true,
                            month: true,
                            year: true,
                            obtainedMarks: true,
                            maxMarks: true,
                            trainingMode: true,
                            facilitator: true,
                            qualified: true
                        }
                    }
                }
            });

            const priority: Record<string, number> = { 'Approved': 1, 'Pending': 2, 'Rejected': 3 };
            if (employee) {
                employee.nominations.sort((a, b) => (priority[a.status] || 99) - (priority[b.status] || 99));
            }

            return employee;
        },
        [`employee-profile-${empId}`],
        { revalidate: 3600, tags: ['employee-profile', `employee-${empId}`] }
    );

    const [employee, sections] = await Promise.all([
        fetchEmployee(empId),
        getCachedSections()
    ]);

    return { employee, sections };
};

export async function updateEmployeeProfile(empId: string, data: {
    newId?: string;
    name: string;
    email: string;
    grade: unknown;
    sectionName: string;
    location: string;
    gender?: string;
    mobile?: string;
    designation?: string;
    doj?: Date | null;
    dob?: Date | null;
    projectLocation?: string;
    managerId?: string;
    managerName?: string;
    managerEmail?: string;
    managerMobile?: string;
    status?: string;
    departmentGroup?: string;
    region?: string;
    organization?: string;
    highestQualification?: string;
    department?: string;
    aadharNumber?: string;
    employeeGrouupMNmw?: string;
    onRollContract?: string;
}) {
    try {
        const updated = await db.employee.upsert({
            where: { id: empId },
            update: {
                ...(data.newId && data.newId !== empId ? { id: data.newId } : {}),
                name: data.name.substring(0, 100),
                email: data.email.substring(0, 100),
                grade: (() => {
                    const g = normalizeGrade(typeof data.grade === 'string' ? data.grade : undefined);
                    if (!g) throw new Error("Grade is required");
                    return g;
                })(),
                sectionName: data.sectionName.substring(0, 100),
                location: data.location.substring(0, 100),
                gender: normalizeGender(data.gender),
                mobile: data.mobile?.substring(0, 15),
                designation: data.designation?.substring(0, 100),
                doj: data.doj,
                dob: data.dob,
                projectLocation: data.projectLocation?.substring(0, 100),
                managerId: data.managerId?.substring(0, 100),
                managerName: data.managerName?.substring(0, 100),
                managerEmail: data.managerEmail?.substring(0, 100),
                managerMobile: data.managerMobile?.substring(0, 15),
                status: data.status,
                departmentGroup: data.departmentGroup?.substring(0, 100),
                region: data.region?.substring(0, 100),
                organization: data.organization?.substring(0, 100),
                highestQualification: data.highestQualification?.substring(0, 100),
                department: data.department?.substring(0, 100),
                aadharNumber: data.aadharNumber?.substring(0, 50),
                employeeGrouupMNmw: normalizeEmployeeGroup(data.employeeGrouupMNmw),
                onRollContract: normalizeOnRollContract(data.onRollContract),
            },
            create: {
                id: empId.substring(0, 50),
                name: data.name.substring(0, 100),
                email: data.email.substring(0, 100),
                grade: normalizeGrade(typeof data.grade === 'string' ? data.grade : undefined) || (data.grade as Grade),
                sectionName: data.sectionName.substring(0, 100),
                location: data.location.substring(0, 100),
                gender: normalizeGender(data.gender),
                mobile: data.mobile?.substring(0, 15),
                designation: data.designation?.substring(0, 100),
                doj: data.doj,
                dob: data.dob,
                projectLocation: data.projectLocation?.substring(0, 100),
                managerId: data.managerId?.substring(0, 100),
                managerName: data.managerName?.substring(0, 100),
                managerEmail: data.managerEmail?.substring(0, 100),
                managerMobile: data.managerMobile?.substring(0, 15),
                status: data.status || 'Active',
                departmentGroup: data.departmentGroup?.substring(0, 100),
                region: data.region?.substring(0, 100),
                organization: data.organization?.substring(0, 100),
                highestQualification: data.highestQualification?.substring(0, 100),
                department: data.department?.substring(0, 100),
                aadharNumber: data.aadharNumber?.substring(0, 50),
                employeeGrouupMNmw: normalizeEmployeeGroup(data.employeeGrouupMNmw),
                onRollContract: normalizeOnRollContract(data.onRollContract),
            }
        });

        updateTag(`employee-${empId}`);
        updateTag('employees-search');
        if (data.newId && data.newId !== empId) {
            updateTag(`employee-${data.newId}`);
            revalidatePath(`/tni/${data.newId}`);
        }
        revalidatePath(`/tni/${empId}`);
        revalidatePath(`/admin/employee-tni`);
        revalidatePath(`/trainer/employee-tni`);
        return { success: true, employee: updated };
    } catch (error: any) {
        console.error('Profile Update Error:', error);
        if (error?.code === 'P2002') {
            return { error: 'Employee ID or Email already exists in the system.' };
        }
        return { error: 'Failed to update profile' };
    }
}

// CACHED: Available Programs
export const getAvailablePrograms = async (grade?: Grade, sectionName?: string) => {
    return unstable_cache(
        async (g?: Grade, s?: string) => {
            const where: { AND: any[] } = {
                AND: []
            };

            if (g) {
                where.AND.push({ targetGrades: { has: g } });
            }

            // Removed the section-based locking for HEMM programs as per request,
            // so everyone can see all HEMM programs regardless of their section.

            return await db.program.findMany({
                where,
                orderBy: { name: 'asc' },
                include: { sections: true }
            });
        },
        [`available-programs-${grade || 'all'}-${sectionName || 'all'}`],
        { revalidate: 86400, tags: ['programs'] }
    )(grade, sectionName);
};

// CACHED: Manager Approval Data
export const getManagerApprovalData = async (empId: string) => {
    const employee = await db.employee.findUnique({
        where: { id: empId },
        include: {
            nominations: {
                where: { managerApprovalStatus: 'Pending' },
                include: { program: true }
            }
        }
    });

    const priority: Record<string, number> = { 'Approved': 1, 'Pending': 2, 'Rejected': 3 };
    if (employee) {
        employee.nominations.sort((a, b) => (priority[a.managerApprovalStatus] || 99) - (priority[b.managerApprovalStatus] || 99));
    }

    return employee;
};

import { sendTNIApprovalEmail } from '@/lib/email';

export async function submitTNINomination(formData: FormData) {
    const empId = formData.get('empId') as string;
    const justification = formData.get('justification') as string;
    const bypassEmail = formData.get('bypassEmail') === 'on';
    const redirectUrl = formData.get('redirectUrl') as string;

    const session = await auth();
    let sourceValue = 'MANUAL';
    if (session?.user) {
        if (session.user.role === 'ADMIN') {
            sourceValue = 'MANUAL-ADMIN';
        } else if (session.user.role === 'TRAINER') {
            const trainerName = session.user.name ? session.user.name.replace(/\s+/g, '-') : 'Unknown';
            sourceValue = `MANUAL-TRAINER-${trainerName}`.toUpperCase();
        } else if (session.user.role === 'MANAGER') {
            sourceValue = 'MANUAL-MANAGER';
        } else if (session.user.role === 'USER') {
            sourceValue = 'MANUAL-SELF';
        }
    }

    // Collect all selected program IDs
    const programIds: string[] = [];
    for (const [key, value] of formData.entries()) {
        if (key.startsWith('programId_') && value) {
            programIds.push(value as string);
        }
    }

    if (!empId || empId.length > 50 || programIds.length === 0) {
        throw new Error("Employee ID (max 50) and at least one Program are required");
    }

    const safeJustification = justification?.substring(0, 1000);

    try {
        // OPTIMIZATION: Use createMany to insert all records in a SINGLE database transaction.
        // This is much faster and reduces connection overhead compared to multiple individual creates.
        await db.nomination.createMany({
            data: programIds.map(programId => ({
                empId,
                programId,
                justification: safeJustification,
                status: bypassEmail ? 'Approved' : 'Pending',
                managerApprovalStatus: bypassEmail ? 'Approved' : 'Pending',
                source: sourceValue
            }))
        });


        // 1. Fetch Employee Details to get Manager Email & Name
        const employee = await db.employee.findUnique({
            where: { id: empId },
            select: { name: true, managerEmail: true, managerName: true }
        });

        if (!bypassEmail) {
            if (employee && employee.managerEmail) {
                // 2. Fetch Program Names for the email
                const programs = await db.program.findMany({
                    where: { id: { in: programIds } },
                    select: { name: true }
                });
                const programNames = programs.map(p => p.name);

                // 3. Send the single consolidated email in the BACKGROUND
                after(async () => {
                    try {
                        await sendTNIApprovalEmail(
                            employee.managerEmail!,
                            employee.managerName || 'Manager',
                            employee.name,
                            programNames,
                            safeJustification || 'No justification provided',
                            empId
                        );
                    } catch (emailError) {
                        console.error("Background Email Error:", emailError);
                    }
                });
            } else {
                console.warn(`Manager email not found for employee ${empId}, skipping email notification.`);
            }
        }

        updateTag(`employee-${empId}`);
        updateTag('employees-search');
        revalidateTag('manager-approval', 'max');
        revalidateTag('tni-reports', 'max');
    } catch (error) {
        console.error("Failed to submit nominations:", error);
        throw new Error("Failed to submit nominations");
    }

    if (redirectUrl) {
        redirect(redirectUrl);
    } else {
        redirect(`/tni/${empId}`);
    }
}

export async function updateNominationStatus(nominationId: string, status: 'Approved' | 'Rejected', token?: string) {
    const session = await auth();
    const isAdmin = session?.user?.role === 'ADMIN';

    // SECURITY CHECK: If NOT admin, must provide valid token matching nominationId or employee ID (context dependent)
    // For TNI Manager Approval, the token is signed against the ID in the URL.
    if (!isAdmin) {
        if (!token) return { success: false, error: 'Unauthorized' };

        // For TNI approval, the ID in the link is often the employee ID. 
        // Let's find the nomination to see who it belongs to.
        const nomination = await db.nomination.findUnique({
            where: { id: nominationId },
            select: { empId: true }
        });

        if (!nomination) return { error: 'Nomination not found' };

        // Verify token against nomination ID OR employee ID (to support both link types if needed)
        const isValid = verifySecureToken(token, nominationId) || verifySecureToken(token, nomination.empId);

        if (!isValid) return { success: false, error: 'Invalid or expired security token.' };
    }

    try {
        const updatedNomination = await db.nomination.update({
            where: { id: nominationId },
            data: {
                status,
                managerApprovalStatus: status // Sync manager status when admin updates main status
            },
            select: { empId: true } // Fetch empId to revalidate specific dashboard
        });

        // Revalidate the Manager Approval Page (where the action happened)
        revalidatePath(`/nominations/manager/${updatedNomination.empId}`);

        // Revalidate the Employee's Dashboard (so they see the change)
        revalidatePath(`/tni/${updatedNomination.empId}`);

        // Invalidate the cache for this specific employee's profile immediately
        updateTag(`employee-${updatedNomination.empId}`);

        // Invalidate the manager approval cache
        revalidateTag('manager-approval', 'max');

        // Invalidate TNI Reports cache
        revalidateTag('tni-reports', 'max');

        return { success: true };
    } catch (error) {
        console.error("Failed to update status:", error);
        return { success: false, error: 'Failed to update status' };
    }
}

export async function getAllNominations() {
    try {
        return await db.nomination.findMany({
            include: {
                employee: true,
                program: true,
                batch: true
            },
            orderBy: { createdAt: 'desc' }
        });
    } catch (error) {
        console.error("Failed to fetch all nominations:", error);
        return [];
    }
}

export async function markNominationInactive(nominationId: string) {
    const session = await auth();
    if (!session?.user?.role || !['ADMIN', 'TRAINER'].includes(session.user.role)) {
        return { success: false, error: 'Unauthorized' };
    }

    try {
        const updated = await db.nomination.update({
            where: { id: nominationId },
            data: {
                status: 'Inactive',
                managerApprovalStatus: 'Inactive'
            },
            select: { empId: true }
        });
        updateTag(`employee-${updated.empId}`);
        revalidateTag('manager-approval', 'max');
        revalidateTag('tni-reports', 'max');
        revalidatePath(`/tni/${updated.empId}`);
        revalidatePath('/admin/tni-dashboard/nominations');
        return { success: true };
    } catch (error) {
        console.error("Failed to mark inactive:", error);
        return { success: false, error: 'Failed to mark as inactive' };
    }
}

