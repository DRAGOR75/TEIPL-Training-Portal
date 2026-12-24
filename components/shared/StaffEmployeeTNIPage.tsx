import { Suspense } from 'react';
import { getEmployeeProfile, getAvailablePrograms, getEmployeeSearchSummary } from '@/app/actions/tni';
import TNIProfile from '@/components/TNIProfile';
import TNIDashboardClient from '@/components/TNIDashboardClient';
import EmployeeSearch from '@/components/shared/EmployeeSearch';

function ProfileSectionSkeleton() {
    return (
        <div className="space-y-8 animate-pulse">
            <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
                <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-slate-200" />
                    <div className="space-y-2 flex-1">
                        <div className="h-6 w-56 bg-slate-200 rounded-lg" />
                        <div className="h-4 w-40 bg-slate-100 rounded-lg" />
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="h-14 bg-slate-100 rounded-xl" />
                    <div className="h-14 bg-slate-100 rounded-xl" />
                    <div className="h-14 bg-slate-100 rounded-xl" />
                </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
                <div className="h-6 w-48 bg-slate-200 rounded-lg" />
                <div className="h-32 bg-slate-100 rounded-2xl" />
            </div>
        </div>
    );
}

async function StaffEmployeeProfileSection({
    empId,
    roleView,
}: {
    empId: string;
    roleView: 'admin' | 'trainer';
}) {
    const profileData = await getEmployeeProfile(empId);

    const rawEmployee = profileData.employee;
    const currentEmployee: any = rawEmployee || {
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
    };

    const sections = profileData.sections || [];
    const programs = await getAvailablePrograms(
        (currentEmployee.grade as any) || undefined,
        currentEmployee.sectionName || undefined
    );

    const nominations = currentEmployee.nominations || [];

    const {
        nominations: _noms,
        trainingHistory: _th,
        systemTrainingHistory: _sth,
        testRecords: _tr,
        lmsRecords: _lr,
        ...profileOnly
    } = currentEmployee;

    const combinedHistory = [
        ...(currentEmployee?.trainingHistory || []),
        ...(currentEmployee?.systemTrainingHistory || []),
    ].sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime());

    return (
        <div className="space-y-8">
            <TNIProfile key={`profile-${currentEmployee?.id}`} employee={profileOnly as any} sections={sections} />

            {currentEmployee?.name ? (
                <TNIDashboardClient
                    key={`dashboard-${currentEmployee?.id}`}
                    nominations={nominations}
                    programs={programs as any}
                    empId={empId}
                    trainingHistory={combinedHistory}
                    testRecords={currentEmployee?.testRecords || []}
                    lmsRecords={currentEmployee?.lmsRecords || []}
                    managerEmail={currentEmployee?.managerEmail || undefined}
                    managerName={currentEmployee?.managerName || undefined}
                    isAdminView={roleView === 'admin'}
                    isTrainerView={roleView === 'trainer'}
                    sections={sections}
                />
            ) : (
                <div className="bg-amber-50 border border-amber-200 p-6 rounded-2xl text-amber-800 text-center">
                    <h3 className="font-bold text-lg mb-2">New Employee</h3>
                    <p className="text-sm">Please fill out and save the profile details above before managing training needs.</p>
                </div>
            )}
        </div>
    );
}

export default async function StaffEmployeeTNIPage({
    empId,
    basePath,
    roleView,
}: {
    empId?: string;
    basePath: string;
    roleView: 'admin' | 'trainer';
}) {
    const selectedSummary = empId ? await getEmployeeSearchSummary(empId) : null;

    return (
        <main className="min-h-screen bg-slate-100 py-10 px-4 md:px-8 selection:bg-blue-600 selection:text-white">
            <div className="max-w-7xl mx-auto space-y-8">
                <EmployeeSearch basePath={basePath} initialSelected={selectedSummary} />

                {empId ? (
                    <Suspense key={empId} fallback={<ProfileSectionSkeleton />}>
                        <StaffEmployeeProfileSection empId={empId} roleView={roleView} />
                    </Suspense>
                ) : (
                    <div className="bg-white border border-slate-200 p-12 rounded-3xl text-center shadow-sm">
                        <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <span className="text-slate-400 text-3xl font-black">?</span>
                        </div>
                        <h3 className="font-bold text-xl text-slate-900 mb-2">No Employee Selected</h3>
                        <p className="text-slate-500 max-w-md mx-auto">
                            Use the search bar above to find an existing employee by ID, or type a new ID and click &quot;Add New Employee&quot; to create one.
                        </p>
                    </div>
                )}
            </div>
        </main>
    );
}
