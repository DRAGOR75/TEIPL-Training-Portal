'use client';

import { useState, useRef, useEffect } from 'react';
import {
    HiOutlineUser,
    HiOutlineAcademicCap,
    HiOutlineDocumentCheck,
    HiOutlineComputerDesktop,
    HiOutlineClipboardDocumentList,
    HiOutlinePlusCircle,
    HiOutlineChevronDown,
    HiOutlineCheck,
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
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const effectiveTab: DashboardTab = isAddTNIDisabled && activeTab === 'ADD_TNI' ? 'PROFILE' : activeTab;

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsMobileMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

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

    const currentTab = tabs.find((t) => t.id === effectiveTab) || tabs[0];
    const CurrentIcon = currentTab.icon;

    return (
        <div className="space-y-4 sm:space-y-6">
            {/* Page Title & Segmented Control */}
            <div className="space-y-3 sm:space-y-4">
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight uppercase italic">
                    Training <span className="text-blue-600">Dashboard</span>
                </h1>

                {/* Mobile Dropdown Selector */}
                <div className="relative sm:hidden" ref={dropdownRef}>
                    <button
                        type="button"
                        onClick={() => setIsMobileMenuOpen((prev) => !prev)}
                        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl shadow-sm text-sm font-bold text-slate-900 active:scale-[0.99] transition-all"
                    >
                        <span className="flex items-center gap-2 min-w-0">
                            <CurrentIcon size={18} className="text-blue-600 shrink-0 stroke-[2.2]" />
                            <span className="truncate">{currentTab.label}</span>
                            {typeof currentTab.count === 'number' && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full font-extrabold bg-blue-50 text-blue-600">
                                    {currentTab.count}
                                </span>
                            )}
                        </span>
                        <HiOutlineChevronDown
                            size={18}
                            className={`text-slate-400 shrink-0 transition-transform duration-200 ${isMobileMenuOpen ? 'rotate-180 text-blue-600' : ''}`}
                        />
                    </button>

                    {isMobileMenuOpen && (
                        <div className="absolute z-40 mt-1.5 w-full bg-white border border-slate-200 rounded-xl shadow-xl p-1.5 space-y-0.5 animate-in fade-in zoom-in-95 duration-150">
                            {tabs.map((tab) => {
                                const Icon = tab.icon;
                                const isActive = effectiveTab === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => {
                                            setActiveTab(tab.id);
                                            setIsMobileMenuOpen(false);
                                        }}
                                        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-bold transition-colors ${
                                            isActive
                                                ? 'bg-blue-50 text-blue-600'
                                                : 'text-slate-700 hover:bg-slate-50'
                                        }`}
                                    >
                                        <span className="flex items-center gap-2 min-w-0">
                                            <Icon size={16} className="shrink-0" />
                                            <span className="truncate">{tab.label}</span>
                                        </span>
                                        <span className="flex items-center gap-1.5 shrink-0">
                                            {typeof tab.count === 'number' && (
                                                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${isActive ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>
                                                    {tab.count}
                                                </span>
                                            )}
                                            {isActive && <HiOutlineCheck size={14} className="text-blue-600" />}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Desktop Segmented Control */}
                <div className="hidden sm:inline-flex bg-slate-200/60 p-1.5 rounded-2xl shadow-inner border border-slate-200/60">
                    <div className="flex flex-wrap items-center gap-1">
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
                                            : 'text-slate-600 hover:text-slate-800 hover:bg-slate-200/50 border border-transparent'
                                        }
                                    `}
                                >
                                    <Icon size={18} className={`shrink-0 ${isActive ? 'stroke-[2.5]' : ''}`} />
                                    <span>{tab.label}</span>
                                    {typeof tab.count === 'number' && (
                                        <span className={`ml-0.5 text-[10px] px-1.5 py-0.5 rounded-full font-extrabold shrink-0 ${isActive ? 'bg-blue-50 text-blue-600' : 'bg-slate-300/60 text-slate-600'}`}>
                                            {tab.count}
                                        </span>
                                    )}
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
