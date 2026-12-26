import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { db } from '@/lib/prisma';
import { unstable_cache } from 'next/cache';

const getCachedInitialEmployees = unstable_cache(
    async () => {
        return await db.employee.findMany({
            select: {
                id: true,
                name: true,
                email: true,
                mobile: true,
            },
            orderBy: { id: 'asc' },
            take: 25,
        });
    },
    ['initial-employees-search-list'],
    { revalidate: 3600, tags: ['employees-search'] }
);

export async function GET(req: NextRequest) {
    const session = await auth();
    if (!session || !['ADMIN', 'TRAINER'].includes(session.user?.role || '')) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const q = (req.nextUrl.searchParams.get('q') || '').trim();

    if (!q) {
        const initial = await getCachedInitialEmployees();
        return NextResponse.json(initial);
    }

    const matches = await db.employee.findMany({
        where: {
            OR: [
                { id: { contains: q, mode: 'insensitive' } },
                { name: { contains: q, mode: 'insensitive' } },
                { email: { contains: q, mode: 'insensitive' } },
                { mobile: { contains: q, mode: 'insensitive' } },
            ],
        },
        select: {
            id: true,
            name: true,
            email: true,
            mobile: true,
        },
        take: 25,
    });

    return NextResponse.json(matches);
}
