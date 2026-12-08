'use server';

import { auth } from '@/auth';
import { db } from '@/lib/prisma';
import bcrypt from 'bcryptjs';

export interface ChangePasswordResult {
    success?: boolean;
    error?: string;
    empId?: string;
}

const DEFAULT_EMPLOYEE_PASSWORD = "Thriveni@123";

/**
 * Allows an authenticated employee to update their initial default password to a personal password.
 */
export async function changeInitialPassword(formData: FormData): Promise<ChangePasswordResult> {
    const session = await auth();
    const empId = session?.user?.id;

    if (!empId) {
        return { error: 'You must be logged in to change your password.' };
    }

    const currentPassword = (formData.get('currentPassword') as string) || '';
    const newPassword = (formData.get('newPassword') as string) || '';
    const confirmPassword = (formData.get('confirmPassword') as string) || '';

    if (!newPassword || !confirmPassword) {
        return { error: 'New password and confirmation are required.' };
    }

    if (newPassword.length < 6) {
        return { error: 'New password must be at least 6 characters long.' };
    }

    if (newPassword === DEFAULT_EMPLOYEE_PASSWORD) {
        return { error: 'Your new password cannot be the default company password.' };
    }

    if (newPassword !== confirmPassword) {
        return { error: 'Passwords do not match.' };
    }

    try {
        const employee = await db.employee.findUnique({
            where: { id: empId }
        });

        if (!employee) {
            return { error: 'Employee account not found.' };
        }

        // If employee has a saved password, verify current password
        if (employee.password) {
            const matches = await bcrypt.compare(currentPassword, employee.password);
            if (!matches) {
                return { error: 'Current password is incorrect.' };
            }
        } else {
            // First time change: current password must match company default
            if (currentPassword !== DEFAULT_EMPLOYEE_PASSWORD) {
                return { error: 'Current password does not match the default company password.' };
            }
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        await db.employee.update({
            where: { id: empId },
            data: {
                password: hashedPassword,
                passwordSetAt: new Date()
            }
        });

        return { success: true, empId };
    } catch (err) {
        console.error('Error changing initial password:', err);
        return { error: 'An unexpected error occurred. Please try again.' };
    }
}
