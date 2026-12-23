import { redirect } from 'next/navigation';
import { auth } from '@/auth';

export default async function EmployeePortalLoginPage() {
    const session = await auth();

    if (session?.user?.id) {
        redirect('/user-hub/dashboard');
    }

    redirect('/login');
}
