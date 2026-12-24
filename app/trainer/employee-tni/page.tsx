import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import StaffEmployeeTNIPage from '@/components/shared/StaffEmployeeTNIPage';

export const dynamic = 'force-dynamic';

export const metadata = {
    title: 'Profile & TNI | Trainer | Thriveni Training',
};

export default async function TrainerEmployeeTNIPage({ searchParams }: { searchParams: Promise<{ empId?: string }> }) {
    const [session, { empId }] = await Promise.all([auth(), searchParams]);
    if (!session || !['ADMIN', 'TRAINER'].includes(session.user?.role || '')) {
        redirect('/api/auth/signin');
    }

    return <StaffEmployeeTNIPage empId={empId} basePath="/trainer/employee-tni" roleView="trainer" />;
}
