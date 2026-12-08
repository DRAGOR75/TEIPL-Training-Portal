'use server';

import { auth } from '@/auth';
import { db } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';

const DEFAULT_EMPLOYEE_PASSWORD = "Thriveni@123";

export interface AdminResetPasswordResult {
    success?: boolean;
    error?: string;
    message?: string;
}

/**
 * Admin action to reset an employee's password.
 * Can either reset back to company default (Thriveni@123) or set a specific custom password.
 */
export async function adminResetEmployeePassword(
    empId: string,
    actionType: 'default' | 'custom',
    customPassword?: string
): Promise<AdminResetPasswordResult> {
    const session = await auth();
    const role = (session?.user as any)?.role;

    if (!session || role !== 'ADMIN') {
        return { error: 'Unauthorized. Only Administrators can reset passwords.' };
    }

    if (!empId) {
        return { error: 'Employee ID is required.' };
    }

    try {
        const employee = await db.employee.findUnique({
            where: { id: empId }
        });

        if (!employee) {
            return { error: `Employee with ID ${empId} not found.` };
        }

        if (actionType === 'default') {
            // Setting password to null makes the system treat it as requiring initial login with Thriveni@123
            await db.employee.update({
                where: { id: empId },
                data: {
                    password: null,
                    passwordSetAt: null
                }
            });

            revalidatePath('/admin/tni-dashboard/employees');
            return {
                success: true,
                message: `Password for ${employee.name} (${empId}) has been reset to default (${DEFAULT_EMPLOYEE_PASSWORD}).`
            };
        } else {
            if (!customPassword || customPassword.length < 6) {
                return { error: 'Custom password must be at least 6 characters long.' };
            }

            const hashedPassword = await bcrypt.hash(customPassword, 10);

            await db.employee.update({
                where: { id: empId },
                data: {
                    password: hashedPassword,
                    passwordSetAt: new Date()
                }
            });

            revalidatePath('/admin/tni-dashboard/employees');
            return {
                success: true,
                message: `Password for ${employee.name} (${empId}) has been updated.`
            };
        }
    } catch (err) {
        console.error('Error in adminResetEmployeePassword:', err);
        return { error: 'Failed to reset employee password.' };
    }
}
