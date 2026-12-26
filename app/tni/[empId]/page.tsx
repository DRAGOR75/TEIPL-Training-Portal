import { getEmployeeProfile, getAvailablePrograms } from '@/app/actions/tni';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import UserDashboardRibbon from '@/components/UserDashboardRibbon';
import { getSystemSetting } from '@/app/actions/settings';
import {
    HiOutlineArrowRightOnRectangle,
    HiOutlineChevronRight,
    HiOutlineClipboardDocumentList,
    HiOutlineClock,
    HiOutlineStar,
    HiOutlineUser,
    HiOutlineMapPin,
    HiOutlineServer,
    HiOutlineFolder,
    HiOutlineCheckCircle
} from 'react-icons/hi2';

export const dynamic = 'force-dynamic';

export default async function TNIDashboardPage({ params }: { params: Promise<{ empId: string }> }) {
    const { empId } = await params;
    const session = await auth();

    // Route Protection: must be logged in
    if (!session?.user) {
        redirect('/login');
    }

    const sessionUserId = session.user.id?.toLowerCase();
    const targetEmpId = empId?.toLowerCase();
    const userRole = (session.user as any)?.role;

    // Authorization: only ADMIN, TRAINER, or the matching employee themselves can view this profile
    const isOwner = sessionUserId === targetEmpId;
    const isStaff = userRole === 'ADMIN' || userRole === 'TRAINER';

    if (!isOwner && !isStaff) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-xl border border-slate-200 text-center space-y-4">
                    <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto text-2xl font-bold">
                        ✕
                    </div>
                    <h2 className="text-xl font-black text-slate-900">Access Restricted</h2>
                    <p className="text-slate-600 text-sm">
                        You are logged in as <span className="font-bold text-slate-900">{session.user.id}</span> and do not have permission to view profile <span className="font-bold text-slate-900">{empId}</span>.
                    </p>
                    <div className="pt-2 flex justify-center gap-3">
                        <Link
                            href={`/tni/${session.user.id}`}
                            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-black transition-colors"
                        >
                            Go to My Profile
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    const [{ employee, sections }, isTniEnabledStr] = await Promise.all([
        getEmployeeProfile(empId),
        getSystemSetting('enable_employee_tni_add', 'true'),
    ]);

    const currentEmployee = employee || {
        id: empId,
        name: '',
        email: '',
        grade: '',
        sectionName: '',
        location: '',
        mobile: '',
        designation: '',
        yearsOfExperience: '',
        projectLocation: '',
        managerName: '',
        managerEmail: '',
        nominations: [],
        trainingHistory: [],
        systemTrainingHistory: [],
        testRecords: [],
        lmsRecords: []
    };

    // Fetch Programs (Filtered by Grade & Section)
    const programs = await getAvailablePrograms(
        (currentEmployee.grade as any) || undefined,
        currentEmployee.sectionName || undefined
    );

    const nominations = currentEmployee.nominations || [];
    const isAddTNIDisabled = isTniEnabledStr === 'false';

    const {
        nominations: _noms,
        trainingHistory: _th,
        systemTrainingHistory: _sth,
        testRecords: _tr,
        lmsRecords: _lr,
        ...profileOnly
    } = currentEmployee as any;

    return (

        <div className="min-h-screen bg-slate-50/50 pb-12 selection:bg-blue-600 selection:text-white">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 md:py-10">
                <UserDashboardRibbon
                    employee={profileOnly}
                    sections={sections}
                    nominations={nominations}
                    programs={programs as any}
                    empId={empId}
                    trainingHistory={[...(currentEmployee.trainingHistory || []), ...(currentEmployee.systemTrainingHistory || [])].sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())}
                    testRecords={currentEmployee.testRecords || []}
                    lmsRecords={currentEmployee.lmsRecords || []}
                    managerEmail={currentEmployee.managerEmail || undefined}
                    managerName={currentEmployee.managerName || undefined}
                    isAddTNIDisabled={isAddTNIDisabled}
                />
            </div>
        </div>
    );
}
