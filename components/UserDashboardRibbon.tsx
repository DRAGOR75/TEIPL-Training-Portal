'use client';

import { useState } from 'react';
import {
    HiOutlineUser,
    HiOutlineAcademicCap,
    HiOutlineDocumentCheck,
    HiOutlineComputerDesktop,
    HiOutlineClipboardDocumentList,
    HiOutlinePlusCircle,
} from 'react-icons/hi2';
import TNIProfile from './TNIProfile';
import TNIDashboardClient from './TNIDashboardClient';

type DashboardTab = 'PROFILE' | 'HISTORY' | 'TESTS' | 'LMS' | 'TNI' | 'ADD_TNI';

interface UserDashboardRibbonProps {
    employee: any;
    sections: { id: string; name: string }[];
    nominations: any[];
    programs: any[];
    empId: string;
    trainingHistory: any[];
    testRecords: any[];
    lmsRecords: any[];
    managerEmail?: string;
    managerName?: string;
    isAddTNIDisabled: boolean;
}

export default function UserDashboardRibbon({
    employee,
    sections,
    nominations,
    programs,
    empId,
    trainingHistory,
    testRecords,
    lmsRecords,
    managerEmail,
    managerName,
    isAddTNIDisabled,
}: UserDashboardRibbonProps) {
    const [activeTab, setActiveTab] = useState<DashboardTab>('PROFILE');
    const effectiveTab: DashboardTab = isAddTNIDisabled && activeTab === 'ADD_TNI' ? 'PROFILE' : activeTab;

    const activeNominationsCount = nominations.filter((n) => n.status !== 'Completed').length;

    const tabs: {
        id: DashboardTab;
        label: string;
        icon: React.ComponentType<{ size?: number; className?: string }>;
        count?: number;
    }[] = [
        { id: 'PROFILE', label: 'Profile', icon: HiOutlineUser },
        { id: 'HISTORY', label: 'Training History', icon: HiOutlineAcademicCap, count: trainingHistory.length },
        { id: 'TESTS', label: 'Test Records', icon: HiOutlineDocumentCheck, count: testRecords.length },
        { id: 'LMS', label: 'LMS Records', icon: HiOutlineComputerDesktop, count: lmsRecords.length },
        { id: 'TNI', label: 'TNI', icon: HiOutlineClipboardDocumentList, count: activeNominationsCount },
        ...(!isAddTNIDisabled
            ? [{ id: 'ADD_TNI' as const, label: 'Add TNI', icon: HiOutlinePlusCircle }]
            : []),
    ];

    return (
        <div className="space-y-6">
            {/* Page Title & Segmented Control */}
            <div className="space-y-4">
                <h1 className="text-3xl font-black text-slate-900 tracking-tight uppercase italic">
                    Training <span className="text-blue-600">Dashboard</span>
                </h1>

                <div className="bg-slate-200/50 p-1.5 rounded-2xl inline-flex overflow-x-auto max-w-full shadow-inner border border-slate-200/60">
                    <div className="flex items-center gap-1 min-w-max">
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            const isActive = effectiveTab === tab.id;

                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`
                                        flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all duration-200 cursor-pointer
                                        ${isActive
                                            ? 'bg-white text-blue-600 shadow-sm border border-slate-200/50'
                                            : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50 border border-transparent'
                                        }
                                    `}
                                >
                                    <Icon size={18} className={isActive ? 'stroke-[2.5]' : ''} />
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Active Section Content */}
            <div className="animate-in fade-in slide-in-from-bottom-2 duration-200">
                {effectiveTab === 'PROFILE' ? (
                    <TNIProfile employee={employee} sections={sections} employeeView={true} />
                ) : (
                    <TNIDashboardClient
                        nominations={nominations}
                        programs={programs}
                        empId={empId}
                        trainingHistory={trainingHistory}
                        testRecords={testRecords}
                        lmsRecords={lmsRecords}
                        managerEmail={managerEmail}
                        managerName={managerName}
                        isAddTNIDisabled={isAddTNIDisabled}
                        sections={sections}
                        activeSection={effectiveTab}
                    />
                )}
            </div>
        </div>
    );
}
