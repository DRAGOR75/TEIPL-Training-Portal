'use server';

import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/prisma';
import { getBaseUrl, sendPasswordResetEmail } from '@/lib/email';

const DEFAULT_EMPLOYEE_PASSWORD = 'Thriveni@123';
const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX = 5;

function hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export interface ForgotPasswordResult {
    success?: boolean;
    demoEmail?: boolean;
    found?: boolean;
    email?: string;
    name?: string | null;
    sentToEmail?: string;
    error?: string;
}

async function findResetAccount(rawIdentifier: string) {
    const normalizedIdentifier = rawIdentifier.toLowerCase();

    // 1. Primary lookup: Employee by Employee ID (case-insensitive)
    let employee = await db.employee.findFirst({
        where: { id: { equals: rawIdentifier, mode: 'insensitive' } },
        select: { id: true, email: true, name: true },
    });

    // 2. Fallback lookup if an email was entered (e.g. Admin/Trainer accounts)
    let user: { email: string; name: string | null } | null = null;
    if (!employee && rawIdentifier.includes('@')) {
        employee = await db.employee.findFirst({
            where: { email: { equals: normalizedIdentifier, mode: 'insensitive' } },
            select: { id: true, email: true, name: true },
        });

        if (!employee) {
            user = await db.user.findFirst({
                where: { email: { equals: normalizedIdentifier, mode: 'insensitive' } },
                select: { email: true, name: true },
            });
        }
    }

    return { employee, user };
}

/**
 * Step 1: Looks up the Employee/User by Employee ID (or staff email) and returns the target email
 * for identity confirmation before sending any reset link.
 */
export async function lookupPasswordResetAccount(formData: FormData): Promise<ForgotPasswordResult> {
    const rawIdentifier = (
        (formData.get('identifier') as string) ||
        (formData.get('empId') as string) ||
        (formData.get('email') as string) ||
        ''
    ).trim();

    if (!rawIdentifier) {
        return { error: 'Please enter your Employee ID.' };
    }

    try {
        const { employee, user } = await findResetAccount(rawIdentifier);

        if (employee) {
            const empEmailLower = (employee.email || '').trim().toLowerCase();
            const demoEmail = `${employee.id.trim().toLowerCase()}@thriveni.com`;
            if (!empEmailLower || empEmailLower === demoEmail) {
                return {
                    demoEmail: true,
                    error: 'This Employee ID uses a demo email address. Please contact the Training Department at cyn@thriveni.com or bvg@thriveni.com to reset your password.',
                };
            }
        }

        const account = employee || user;
        if (!account || !account.email) {
            return {
                error: 'No account found for this Employee ID. Please check your ID or contact cyn@thriveni.com / bvg@thriveni.com.',
            };
        }

        return {
            found: true,
            email: account.email,
            name: account.name,
        };
    } catch (err) {
        console.error('Error looking up password reset account:', err);
        return { error: 'An unexpected error occurred. Please try again.' };
    }
}

/**
 * Step 2: Generates a single-use password reset link for an Employee (by Employee ID) or User (by email)
 * and emails it after the user confirms their identity.
 */
export async function requestPasswordReset(formData: FormData): Promise<ForgotPasswordResult> {
    const rawIdentifier = (
        (formData.get('identifier') as string) ||
        (formData.get('empId') as string) ||
        (formData.get('email') as string) ||
        ''
    ).trim();

    if (!rawIdentifier) {
        return { error: 'Please enter your Employee ID.' };
    }

    const normalizedIdentifier = rawIdentifier.toLowerCase();

    try {
        const rateKey = `pwd-reset:${normalizedIdentifier}`;
        const now = new Date();
        const existingLimit = await db.rateLimit.findUnique({ where: { key: rateKey } });

        if (existingLimit && existingLimit.expiresAt > now && existingLimit.count >= RATE_LIMIT_MAX) {
            return { error: 'Too many reset requests. Please wait 15 minutes and try again.' };
        }

        if (!existingLimit || existingLimit.expiresAt <= now) {
            await db.rateLimit.upsert({
                where: { key: rateKey },
                update: { count: 1, expiresAt: new Date(Date.now() + RATE_LIMIT_WINDOW_MS) },
                create: { key: rateKey, count: 1, expiresAt: new Date(Date.now() + RATE_LIMIT_WINDOW_MS) },
            });
        } else {
            await db.rateLimit.update({
                where: { key: rateKey },
                data: { count: { increment: 1 } },
            });
        }

        const { employee, user } = await findResetAccount(rawIdentifier);

        // Check if Employee has a demo/placeholder email (<empId>@thriveni.com)
        if (employee) {
            const empEmailLower = (employee.email || '').trim().toLowerCase();
            const demoEmail = `${employee.id.trim().toLowerCase()}@thriveni.com`;
            if (!empEmailLower || empEmailLower === demoEmail) {
                return {
                    demoEmail: true,
                    error: 'This Employee ID uses a demo email address. Please contact the Training Department at cyn@thriveni.com or bvg@thriveni.com to reset your password.',
                };
            }
        }

        const account = employee || user;
        if (!account || !account.email) {
            // Do not reveal whether the account exists
            return { success: true };
        }

        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = hashToken(rawToken);
        const normalizedEmail = account.email.toLowerCase();

        await db.$transaction([
            db.passwordResetToken.deleteMany({ where: { email: normalizedEmail } }),
            db.passwordResetToken.create({
                data: {
                    email: normalizedEmail,
                    tokenHash,
                    expiresAt: new Date(Date.now() + RESET_TTL_MS),
                },
            }),
        ]);

        const resetUrl = `${getBaseUrl()}/reset-password?token=${rawToken}`;
        const mailResult = await sendPasswordResetEmail({
            to: account.email,
            name: account.name,
            resetUrl,
        });

        if (!mailResult.success) {
            console.error('Failed to send password reset email:', mailResult.error);
            return { error: 'Unable to send reset email right now. Please try again later.' };
        }

        return { success: true, sentToEmail: account.email };
    } catch (err) {
        console.error('Error requesting password reset:', err);
        return { error: 'An unexpected error occurred. Please try again.' };
    }
}

/**
 * Validates a reset token and updates the matching Employee or User password.
 */
export async function resetPasswordWithToken(formData: FormData): Promise<ForgotPasswordResult> {
    const rawToken = ((formData.get('token') as string) || '').trim();
    const newPassword = (formData.get('newPassword') as string) || '';
    const confirmPassword = (formData.get('confirmPassword') as string) || '';

    if (!rawToken) {
        return { error: 'Invalid or missing reset token.' };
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
        const tokenHash = hashToken(rawToken);
        const record = await db.passwordResetToken.findUnique({ where: { tokenHash } });

        if (!record) {
            return { error: 'This reset link is invalid or has already been used.' };
        }

        if (record.expiresAt < new Date()) {
            await db.passwordResetToken.delete({ where: { id: record.id } }).catch(() => { });
            return { error: 'This reset link has expired. Please request a new one.' };
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        const employee = await db.employee.findFirst({
            where: { email: { equals: record.email, mode: 'insensitive' } },
            select: { id: true },
        });

        const user = await db.user.findFirst({
            where: { email: { equals: record.email, mode: 'insensitive' } },
            select: { id: true },
        });

        if (!employee && !user) {
            return { error: 'Account not found for this reset link.' };
        }

        if (employee) {
            await db.employee.update({
                where: { id: employee.id },
                data: {
                    password: hashedPassword,
                    passwordSetAt: new Date(),
                },
            });
        }

        if (user) {
            await db.user.update({
                where: { id: user.id },
                data: { password: hashedPassword },
            });
        }

        await db.passwordResetToken.deleteMany({ where: { email: record.email } });

        return { success: true };
    } catch (err) {
        console.error('Error resetting password:', err);
        return { error: 'An unexpected error occurred. Please try again.' };
    }
}
