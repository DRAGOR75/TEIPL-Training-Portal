import { Gender, Grade } from '@prisma/client';

const VALID_GRADES = new Set<Grade>(['EXECUTIVE', 'WORKMAN', 'APPRENTICE', 'TRAINEE', 'LOCAL']);

/**
 * Normalizes Employee Group (M/NM/W) values to Title Case:
 * 'Manager', 'Non Manager', or 'Workman'.
 */
export function normalizeEmployeeGroup(value?: string | null): string | undefined {
    if (!value) return undefined;
    const trimmed = value.trim();
    if (!trimmed) return undefined;

    const upper = trimmed.toUpperCase();
    if (upper === 'MANAGER' || upper === 'M') return 'Manager';
    if (upper === 'NON MANAGER' || upper === 'NON-MANAGER' || upper === 'NONMANAGER' || upper === 'NM') {
        return 'Non Manager';
    }
    if (upper === 'WORKMAN' || upper === 'W') return 'Workman';

    return trimmed.substring(0, 100);
}

/**
 * Normalizes On-Roll / Contract values to 'On-Roll' or 'Contract'.
 */
export function normalizeOnRollContract(value?: string | null): string | undefined {
    if (!value) return undefined;
    const trimmed = value.trim();
    if (!trimmed) return undefined;

    const upper = trimmed.toUpperCase();
    if (upper === 'ON-ROLL' || upper === 'ON ROLL' || upper === 'ONROLL') return 'On-Roll';
    if (upper === 'CONTRACT') return 'Contract';

    return trimmed.substring(0, 100);
}

/**
 * Normalizes Gender strings to the Prisma Gender enum.
 */
export function normalizeGender(value?: string | null): Gender | null {
    if (!value) return null;
    const upper = value.trim().toUpperCase();
    if (upper === 'MALE' || upper === 'M') return 'MALE';
    if (upper === 'FEMALE' || upper === 'F') return 'FEMALE';
    if (upper === 'OTHER' || upper === 'O') return 'OTHER';
    return null;
}

/**
 * Normalizes Grade strings to the Prisma Grade enum.
 */
export function normalizeGrade(value?: string | null): Grade | undefined {
    if (!value) return undefined;
    const upper = value.trim().toUpperCase() as Grade;
    return VALID_GRADES.has(upper) ? upper : undefined;
}
