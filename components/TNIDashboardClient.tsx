'use client';

import { useState, useTransition } from 'react';
import { submitTNINomination, markNominationInactive } from '@/app/actions/tni';
import { FormSubmitButton } from '@/components/FormSubmitButton';
import SearchableSelect from './ui/SearchableSelect';
import { HiOutlinePlus, HiOutlineXMark, HiOutlineClipboardDocumentList, HiOutlineAcademicCap, HiOutlineCheckCircle, HiOutlineClock, HiOutlineDocumentCheck, HiOutlineComputerDesktop, HiChevronDown, HiChevronUp } from 'react-icons/hi2';

type Program = {
    id: string;
    name: string;
    category: string;
};

type TNIDashboardClientProps = {
    nominations: any[];
    programs: Program[];
    empId: string;
    trainingHistory?: any[];
    testRecords?: any[];
    lmsRecords?: any[];
    managerEmail?: string;
    managerName?: string;
    isAddTNIDisabled?: boolean;
    isTrainerView?: boolean;
    isAdminView?: boolean;
    sections?: { id: string; name: string }[];
    activeSection?: 'HISTORY' | 'TESTS' | 'LMS' | 'TNI' | 'ADD_TNI';
};

export default function TNIDashboardClient({
    nominations,
    programs,
    empId,
    trainingHistory = [],
    testRecords = [],
    lmsRecords = [],
    managerEmail,
    managerName,
    isAddTNIDisabled = false,
    isTrainerView = false,
    isAdminView = false,
    sections = [],
    activeSection
}: TNIDashboardClientProps) {
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [isHistoryOpen, setIsHistoryOpen] = useState(activeSection === 'HISTORY');
    const [isTestsOpen, setIsTestsOpen] = useState(activeSection === 'TESTS');
    const [isLmsOpen, setIsLmsOpen] = useState(activeSection === 'LMS');
    const [isActiveTNIOpen, setIsActiveTNIOpen] = useState(true);
    const [isPending, startTransition] = useTransition();

    // Form states
    const handleMarkInactive = (nominationId: string) => {
        if (!window.confirm("Are you sure you want to mark this TNI as inactive? It will be hidden from the dashboard.")) {
            return;
        }
        startTransition(async () => {
            const res = await markNominationInactive(nominationId);
            if (!res.success) {
                alert(res.error || "Failed to mark as inactive");
            }
        });
    };
    const [formValues, setFormValues] = useState<{
        selectedProgramId: string[];
        justification: string;
        selectedSectionId: string;
        selectedCategory: string;
    }>({
        selectedProgramId: [],
        justification: '',
        selectedSectionId: '',
        selectedCategory: ''
    });

    // Active nominations (not completed)
    const activeNominations = nominations
        .filter(nom => nom.status !== 'Completed')
        .sort((a, b) => {
            const isScheduled = (nom: any) => nom.status === 'Batched' && nom.managerApprovalStatus === 'Approved';
            const aScheduled = isScheduled(a);
            const bScheduled = isScheduled(b);

            if (aScheduled && !bScheduled) return -1;
            if (!aScheduled && bScheduled) return 1;

            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });

    // Helper status styling (clean borders, no emojis)
    const getStatusText = (nom: any) => {
        if (nom.status === 'Approved' || (nom.status === 'Batched' && nom.managerApprovalStatus === 'Approved')) {
            return nom.status === 'Batched' ? 'Scheduled' : 'Approved';
        }
        if (nom.status === 'Rejected' || nom.managerApprovalStatus === 'Rejected') {
            return 'Rejected';
        }
        if (nom.status === 'Completed') {
            return 'Completed';
        }
        return 'Pending';
    };

    const getStatusClass = (nom: any) => {
        if (nom.status === 'Batched' && nom.managerApprovalStatus === 'Approved') {
            return 'text-blue-600 bg-blue-50 border border-blue-100 rounded-xl';
        }
        if (nom.status === 'Approved') {
            return 'text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl';
        }
        if (nom.status === 'Rejected' || nom.managerApprovalStatus === 'Rejected') {
            return 'text-rose-600 bg-rose-50 border border-rose-100 rounded-xl';
        }
        if (nom.status === 'Completed') {
            return 'text-blue-600 bg-blue-50 border border-blue-100 rounded-xl';
        }
        return 'text-amber-600 bg-amber-50 border border-amber-100 rounded-xl';
    };

    // Programs mapped for searchable selects
    const mapPrograms = (cat: string) =>
        programs
            .filter(p => p.category === cat)
            .map(p => ({ label: p.name, value: p.id }));

    const resetForm = () => {
        setFormValues({
            selectedProgramId: [],
            justification: '',
            selectedSectionId: '',
            selectedCategory: ''
        });
        setIsFormOpen(false);
    };

    // Filter programs based on selected section and category
    const filteredPrograms = programs.filter(p => {
        let matchesSection = true;
        if (formValues.selectedSectionId) {
            const progSections = (p as any).sections || [];
            matchesSection = progSections.some((s: any) => s.id === formValues.selectedSectionId);
        }

        let matchesCategory = true;
        if (formValues.selectedCategory) {
            matchesCategory = p.category === formValues.selectedCategory;
        }

        return matchesSection && matchesCategory;
    });

    const uniqueCategories = Array.from(new Set(programs.map(p => p.category))).filter(Boolean).sort();

    const showHistory = !activeSection || activeSection === 'HISTORY';
    const showTests = !activeSection || activeSection === 'TESTS';
    const showLms = !activeSection || activeSection === 'LMS';
    const showTni = !activeSection || activeSection === 'TNI';
    const showAddTni = (!activeSection || activeSection === 'ADD_TNI') && !isAddTNIDisabled;
    const isAddTniExpanded = activeSection === 'ADD_TNI' ? true : isFormOpen;

    return (
        <div className="space-y-10">



            {/* 1. Training History Table */}
            {showHistory && (
                <div className="space-y-3 bg-white p-4 rounded-3xl border border-slate-200 shadow-sm">
                    <div
                        className="flex justify-between items-center cursor-pointer select-none"
                        onClick={() => setIsHistoryOpen(!isHistoryOpen)}
                    >
                        <h3 className="text-base sm:text-lg font-bold text-slate-800 uppercase tracking-tight flex items-center gap-2">
                            <HiOutlineAcademicCap className="text-amber-600 shrink-0 text-lg sm:text-xl" />
                            Training History
                            {!isHistoryOpen && (
                                <span className="ml-1 sm:ml-2 bg-amber-100 text-amber-800 text-[10px] sm:text-xs px-2 py-0.5 rounded-full font-bold">
                                    {trainingHistory.length}
                                </span>
                            )}
                        </h3>
                        <button className="p-1 rounded-full hover:bg-slate-100 text-slate-500 transition-colors">
                            {isHistoryOpen ? <HiChevronUp size={20} /> : <HiChevronDown size={20} />}
                        </button>
                    </div>
                    {isHistoryOpen && (
                        <div className="pt-2 animate-in fade-in slide-in-from-top-2 duration-200">
                            {trainingHistory.length === 0 ? (
                                <div className="p-8 border border-slate-200 rounded-3xl text-center text-xs text-slate-500 bg-slate-50 shadow-sm font-medium">
                                    No training history records found.
                                </div>
                            ) : (
                                <>
                                    {/* Mobile Card View */}
                                    <div className="md:hidden space-y-2">
                                        {trainingHistory.map((record: any, idx: number) => (
                                            <div key={record.id} className="border border-slate-200 rounded-xl p-2.5 bg-slate-50/40 space-y-1.5">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">#{idx + 1} • {record.progCategory || 'Training'}</span>
                                                        <h4 className="text-[13px] font-bold text-slate-900 leading-snug break-words mt-0.5">
                                                            {record.altProgramName || record.programName}
                                                        </h4>
                                                        {record.subjectCode && (
                                                            <span className="block text-[11px] text-slate-500 font-medium mt-0.5">Code: {record.subjectCode}</span>
                                                        )}
                                                    </div>
                                                    <span className="inline-flex px-2.5 py-0.5 rounded-xl text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-100 shrink-0">
                                                        Completed
                                                    </span>
                                                </div>
                                                <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-slate-200/70 text-[11px]">
                                                    <div>
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Schedule</span>
                                                        <span className="font-semibold text-slate-700">
                                                            {new Date(record.startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                            {record.endDate && new Date(record.startDate).getTime() !== new Date(record.endDate).getTime() && (
                                                                <span className="text-slate-400 font-medium"> to {new Date(record.endDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Duration</span>
                                                        <span className="font-medium text-slate-700">{record.trainingDays ? `${record.trainingDays} Days` : '-'}</span>
                                                    </div>
                                                    <div className="col-span-2">
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Training Region</span>
                                                        <span className="font-medium text-slate-700 break-words">{record.location || record.region || '-'}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Desktop Table View */}
                                    <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-2xl bg-white shadow-sm">
                                    <table className="w-full text-xs text-left border-collapse">
                                        <thead>
                                            <tr className="bg-slate-50 border-b border-slate-200">
                                                <th className="px-2 sm:px-3 py-2 sm:py-3 font-bold text-slate-400 uppercase tracking-wider border-r border-slate-200 text-center w-8 sm:w-10 whitespace-nowrap">No.</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">Program Course</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">Category</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">Schedule Details</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">Duration</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">Training Region</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider text-center whitespace-nowrap">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                            {trainingHistory.map((record: any, idx: number) => (
                                                <tr key={record.id} className="hover:bg-slate-50/50 transition-colors">
                                                    <td className="px-2 sm:px-3 py-1.5 sm:py-3 border-r border-slate-200 text-center text-slate-400 font-bold whitespace-nowrap">{idx + 1}</td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 font-bold text-slate-900 min-w-[150px]">
                                                        {record.altProgramName || record.programName}
                                                        {record.subjectCode && (
                                                            <span className="block text-[10px] sm:text-xs text-slate-500 font-medium mt-0.5">Code: {record.subjectCode}</span>
                                                        )}
                                                    </td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 font-bold text-slate-500 uppercase whitespace-nowrap">{record.progCategory || '-'}</td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 font-semibold text-slate-700 whitespace-nowrap">
                                                        {new Date(record.startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                        {record.endDate && new Date(record.startDate).getTime() !== new Date(record.endDate).getTime() && (
                                                            <span className="text-slate-400 font-medium"> to {new Date(record.endDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                                        )}
                                                    </td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 text-slate-600 font-medium whitespace-nowrap">{record.trainingDays ? `${record.trainingDays} Days` : '-'}</td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 text-slate-700 font-medium whitespace-nowrap">{record.location || record.region || '-'}</td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 text-center whitespace-nowrap">
                                                        <span className="inline-flex px-2 sm:px-3 py-0.5 sm:py-1 rounded-xl text-[9px] sm:text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-100">
                                                            Completed
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                </>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* 1b. Test Records Table */}
            {showTests && (
                <div className="space-y-3 bg-white p-4 rounded-3xl border border-slate-200 shadow-sm">
                    <div
                        className="flex justify-between items-center cursor-pointer select-none"
                        onClick={() => setIsTestsOpen(!isTestsOpen)}
                    >
                        <h3 className="text-base sm:text-lg font-bold text-slate-800 uppercase tracking-tight flex items-center gap-2">
                            <HiOutlineDocumentCheck className="text-emerald-600 shrink-0 text-lg sm:text-xl" />
                            Test Records
                            {!isTestsOpen && (
                                <span className="ml-1 sm:ml-2 bg-emerald-100 text-emerald-800 text-[10px] sm:text-xs px-2 py-0.5 rounded-full font-bold">
                                    {testRecords.length}
                                </span>
                            )}
                        </h3>
                        <button className="p-1 rounded-full hover:bg-slate-100 text-slate-500 transition-colors">
                            {isTestsOpen ? <HiChevronUp size={20} /> : <HiChevronDown size={20} />}
                        </button>
                    </div>
                    {isTestsOpen && (
                        <div className="pt-2 animate-in fade-in slide-in-from-top-2 duration-200">
                            {testRecords.length === 0 ? (
                                <div className="p-8 border border-slate-200 rounded-3xl text-center text-xs text-slate-500 bg-slate-50 shadow-sm font-medium">
                                    No test records found.
                                </div>
                            ) : (
                                <>
                                    {/* Mobile Card View */}
                                    <div className="md:hidden space-y-2">
                                        {testRecords.map((rec: any, idx: number) => (
                                            <div key={rec.id} className="border border-slate-200 rounded-xl p-2.5 bg-slate-50/40 space-y-1.5">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">#{idx + 1}</span>
                                                        <h4 className="text-[13px] font-bold text-slate-900 leading-snug break-words mt-0.5">
                                                            {rec.altSubjectName || rec.subjectName || 'Assessment'}
                                                        </h4>
                                                        {rec.subjectId && (
                                                            <span className="block text-[11px] text-slate-500 font-medium mt-0.5">Code: {rec.subjectId}</span>
                                                        )}
                                                    </div>
                                                    {rec.qualified === true ? (
                                                        <span className="inline-flex px-2.5 py-0.5 rounded-xl text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                                                            Qualified
                                                        </span>
                                                    ) : rec.qualified === false ? (
                                                        <span className="inline-flex px-2.5 py-0.5 rounded-xl text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                                                            Not Qualified
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex px-2.5 py-0.5 rounded-xl text-[10px] font-bold bg-slate-50 text-slate-600 border border-slate-200 shrink-0">
                                                            Recorded
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-slate-200/70 text-[11px]">
                                                    <div>
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Test Date</span>
                                                        <span className="font-semibold text-slate-700">
                                                            {rec.testDate ? new Date(rec.testDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : (rec.month && rec.year ? `${rec.month} ${rec.year}` : '-')}
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Marks</span>
                                                        <span className="font-bold text-slate-800">
                                                            {rec.obtainedMarks != null || rec.maxMarks != null
                                                                ? `${rec.obtainedMarks ?? '-'} / ${rec.maxMarks ?? '-'}`
                                                                : '-'}
                                                        </span>
                                                    </div>
                                                    <div className="col-span-2">
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Mode / Facilitator</span>
                                                        <span className="font-medium text-slate-600 break-words">
                                                            {[rec.trainingMode, rec.facilitator].filter(Boolean).join(' • ') || '-'}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Desktop Table View */}
                                    <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-2xl bg-white shadow-sm">
                                    <table className="w-full text-xs text-left border-collapse">
                                        <thead>
                                            <tr className="bg-slate-50 border-b border-slate-200">
                                                <th className="px-2 sm:px-3 py-2 sm:py-3 font-bold text-slate-400 uppercase tracking-wider border-r border-slate-200 text-center w-8 sm:w-10 whitespace-nowrap">No.</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">Subject / Test</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">Test Date</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">Marks</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">Mode / Facilitator</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider text-center whitespace-nowrap">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                            {testRecords.map((rec: any, idx: number) => (
                                                <tr key={rec.id} className="hover:bg-slate-50/50 transition-colors">
                                                    <td className="px-2 sm:px-3 py-1.5 sm:py-3 border-r border-slate-200 text-center text-slate-400 font-bold whitespace-nowrap">{idx + 1}</td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 font-bold text-slate-900 min-w-[160px]">
                                                        {rec.altSubjectName || rec.subjectName || 'Assessment'}
                                                        {rec.subjectId && (
                                                            <span className="block text-[10px] sm:text-xs text-slate-500 font-medium mt-0.5">Code: {rec.subjectId}</span>
                                                        )}
                                                    </td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 font-semibold text-slate-700 whitespace-nowrap">
                                                        {rec.testDate ? new Date(rec.testDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : (rec.month && rec.year ? `${rec.month} ${rec.year}` : '-')}
                                                    </td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 font-bold text-slate-800 whitespace-nowrap">
                                                        {rec.obtainedMarks != null || rec.maxMarks != null
                                                            ? `${rec.obtainedMarks ?? '-'} / ${rec.maxMarks ?? '-'}`
                                                            : '-'}
                                                    </td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 text-slate-600 font-medium whitespace-nowrap">
                                                        {[rec.trainingMode, rec.facilitator].filter(Boolean).join(' • ') || '-'}
                                                    </td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 text-center whitespace-nowrap">
                                                        {rec.qualified === true ? (
                                                            <span className="inline-flex px-2 sm:px-3 py-0.5 sm:py-1 rounded-xl text-[9px] sm:text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                                Qualified
                                                            </span>
                                                        ) : rec.qualified === false ? (
                                                            <span className="inline-flex px-2 sm:px-3 py-0.5 sm:py-1 rounded-xl text-[9px] sm:text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                                                Not Qualified
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex px-2 sm:px-3 py-0.5 sm:py-1 rounded-xl text-[9px] sm:text-[10px] font-bold bg-slate-50 text-slate-600 border border-slate-200">
                                                                Recorded
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                </>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* 1c. LMS Records Table */}
            {showLms && (
                <div className="space-y-3 bg-white p-4 rounded-3xl border border-slate-200 shadow-sm">
                    <div
                        className="flex justify-between items-center cursor-pointer select-none"
                        onClick={() => setIsLmsOpen(!isLmsOpen)}
                    >
                        <h3 className="text-base sm:text-lg font-bold text-slate-800 uppercase tracking-tight flex items-center gap-2">
                            <HiOutlineComputerDesktop className="text-indigo-600 shrink-0 text-lg sm:text-xl" />
                            LMS Records
                            {!isLmsOpen && (
                                <span className="ml-1 sm:ml-2 bg-indigo-100 text-indigo-800 text-[10px] sm:text-xs px-2 py-0.5 rounded-full font-bold">
                                    {lmsRecords.length}
                                </span>
                            )}
                        </h3>
                        <button className="p-1 rounded-full hover:bg-slate-100 text-slate-500 transition-colors">
                            {isLmsOpen ? <HiChevronUp size={20} /> : <HiChevronDown size={20} />}
                        </button>
                    </div>
                    {isLmsOpen && (
                        <div className="pt-2 animate-in fade-in slide-in-from-top-2 duration-200">
                            {lmsRecords.length === 0 ? (
                                <div className="p-8 border border-slate-200 rounded-3xl text-center text-xs text-slate-500 bg-slate-50 shadow-sm font-medium">
                                    No LMS records found.
                                </div>
                            ) : (
                                <>
                                    {/* Mobile Card View */}
                                    <div className="md:hidden space-y-2">
                                        {lmsRecords.map((rec: any, idx: number) => (
                                            <div key={rec.id} className="border border-slate-200 rounded-xl p-2.5 bg-slate-50/40 space-y-1.5">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">#{idx + 1}</span>
                                                        <h4 className="text-[13px] font-bold text-slate-900 leading-snug break-words mt-0.5">
                                                            {rec.altCourseName || rec.courseName || 'LMS Course'}
                                                        </h4>
                                                        {rec.courseId && (
                                                            <span className="block text-[11px] text-slate-500 font-medium mt-0.5">Code: {rec.courseId}</span>
                                                        )}
                                                    </div>
                                                    {(rec.qualified === true || (rec.qualified !== false && Boolean(rec.completionDate))) ? (
                                                        <span className="inline-flex px-2.5 py-0.5 rounded-xl text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                                                            Completed
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex px-2.5 py-0.5 rounded-xl text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                                                            Not Completed
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-slate-200/70 text-[11px]">
                                                    <div>
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Completion Date</span>
                                                        <span className="font-semibold text-slate-700">
                                                            {rec.completionDate
                                                                ? new Date(rec.completionDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                                                                : rec.enrollmentDate
                                                                    ? `Enrolled: ${new Date(rec.enrollmentDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`
                                                                    : (rec.month && rec.year ? `${rec.month} ${rec.year}` : '-')}
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Marks</span>
                                                        <span className="font-bold text-slate-800">
                                                            {rec.obtainedMarks != null || rec.maxMarks != null
                                                                ? `${rec.obtainedMarks ?? '-'} / ${rec.maxMarks ?? '-'}`
                                                                : '-'}
                                                        </span>
                                                    </div>
                                                    <div className="col-span-2">
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Mode / Facilitator</span>
                                                        <span className="font-medium text-slate-600 break-words">
                                                            {[rec.trainingMode, rec.facilitator].filter(Boolean).join(' • ') || '-'}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Desktop Table View */}
                                    <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-2xl bg-white shadow-sm">
                                    <table className="w-full text-xs text-left border-collapse">
                                        <thead>
                                            <tr className="bg-slate-50 border-b border-slate-200">
                                                <th className="px-2 sm:px-3 py-2 sm:py-3 font-bold text-slate-400 uppercase tracking-wider border-r border-slate-200 text-center w-8 sm:w-10 whitespace-nowrap">No.</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">LMS Course</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">Completion Date</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">Marks</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">Mode / Facilitator</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider text-center whitespace-nowrap">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                            {lmsRecords.map((rec: any, idx: number) => (
                                                <tr key={rec.id} className="hover:bg-slate-50/50 transition-colors">
                                                    <td className="px-2 sm:px-3 py-1.5 sm:py-3 border-r border-slate-200 text-center text-slate-400 font-bold whitespace-nowrap">{idx + 1}</td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 font-bold text-slate-900 min-w-[160px]">
                                                        {rec.altCourseName || rec.courseName || 'LMS Course'}
                                                        {rec.courseId && (
                                                            <span className="block text-[10px] sm:text-xs text-slate-500 font-medium mt-0.5">Code: {rec.courseId}</span>
                                                        )}
                                                    </td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 font-semibold text-slate-700 whitespace-nowrap">
                                                        {rec.completionDate
                                                            ? new Date(rec.completionDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                                                            : rec.enrollmentDate
                                                                ? `Enrolled: ${new Date(rec.enrollmentDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`
                                                                : (rec.month && rec.year ? `${rec.month} ${rec.year}` : '-')}
                                                    </td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 font-bold text-slate-800 whitespace-nowrap">
                                                        {rec.obtainedMarks != null || rec.maxMarks != null
                                                            ? `${rec.obtainedMarks ?? '-'} / ${rec.maxMarks ?? '-'}`
                                                            : '-'}
                                                    </td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 text-slate-600 font-medium whitespace-nowrap">
                                                        {[rec.trainingMode, rec.facilitator].filter(Boolean).join(' • ') || '-'}
                                                    </td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 text-center whitespace-nowrap">
                                                        {(rec.qualified === true || (rec.qualified !== false && Boolean(rec.completionDate))) ? (
                                                            <span className="inline-flex px-2 sm:px-3 py-0.5 sm:py-1 rounded-xl text-[9px] sm:text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                                Completed
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex px-2 sm:px-3 py-0.5 sm:py-1 rounded-xl text-[9px] sm:text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                                                Not Completed
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                </>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* 2. Active Nominations Table */}
            {showTni && (
                <div className="space-y-3 bg-white p-4 rounded-3xl border border-slate-200 shadow-sm">
                    <div
                        className="flex justify-between items-center cursor-pointer select-none pb-2"
                        onClick={() => setIsActiveTNIOpen(!isActiveTNIOpen)}
                    >
                        <h3 className="text-base sm:text-lg font-bold text-slate-800 uppercase tracking-tight flex items-center gap-2">
                            <HiOutlineClipboardDocumentList className="text-blue-600 shrink-0 text-lg sm:text-xl" />
                            Active Training Needs
                            {!isActiveTNIOpen && (
                                <span className="ml-1 sm:ml-2 bg-blue-100 text-blue-800 text-[10px] sm:text-xs px-2 py-0.5 rounded-full font-bold">
                                    {activeNominations.length}
                                </span>
                            )}
                        </h3>
                        <button className="p-1 rounded-full hover:bg-slate-100 text-slate-500 transition-colors">
                            {isActiveTNIOpen ? <HiChevronUp size={20} /> : <HiChevronDown size={20} />}
                        </button>
                    </div>

                    {isActiveTNIOpen && (
                        <div className="pt-2 animate-in fade-in slide-in-from-top-2 duration-200">
                            {activeNominations.length === 0 ? (
                                <div className="p-8 border border-slate-200 rounded-3xl text-center text-xs text-slate-500 bg-slate-50 shadow-sm font-medium">
                                    No active training needs found.
                                </div>
                            ) : (
                                <>
                                    {/* Mobile Card View */}
                                    <div className="md:hidden space-y-2">
                                        {activeNominations.map((nom: any, idx: number) => {
                                            const isRejected = nom.managerApprovalStatus === 'Rejected' || nom.status === 'Rejected';
                                            const mgrLabel = isRejected ? 'Rejected' : (nom.managerApprovalStatus === 'Approved' ? 'Approved' : 'Pending');
                                            const mgrBadgeClass = isRejected
                                                ? 'text-rose-600 bg-rose-50 border border-rose-100 rounded-xl'
                                                : (mgrLabel === 'Pending' ? 'text-amber-600 bg-amber-50 border border-amber-100 rounded-xl' : 'text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl');

                                            return (
                                                <div key={nom.id} className="border border-slate-200 rounded-xl p-2.5 bg-slate-50/40 space-y-1.5">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                                                #{idx + 1} • {nom.program?.category || '-'}
                                                            </span>
                                                            <h4 className="text-[13px] font-bold text-slate-900 leading-snug break-words mt-0.5">
                                                                {nom.program?.name || 'Unknown Program'}
                                                            </h4>
                                                        </div>
                                                        <span className={`inline-flex px-2.5 py-0.5 font-bold text-[10px] shrink-0 ${getStatusClass(nom)}`}>
                                                            {getStatusText(nom)}
                                                        </span>
                                                    </div>

                                                    {nom.justification && (
                                                        <p className="text-xs text-slate-600 italic bg-white border border-slate-200/70 rounded-xl p-2.5 break-words">
                                                            {nom.justification}
                                                        </p>
                                                    )}

                                                    <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-slate-200/70 text-[11px]">
                                                        <div>
                                                            <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Manager Approval</span>
                                                            <span className={`inline-flex px-2.5 py-0.5 font-bold text-[10px] ${mgrBadgeClass}`}>
                                                                {mgrLabel}
                                                            </span>
                                                            {isRejected && nom.managerRejectionReason && (
                                                                <span className="text-[10px] text-rose-500 font-bold block mt-1 break-words">
                                                                    Reason: {nom.managerRejectionReason}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div>
                                                            <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Submitted</span>
                                                            <span className="text-slate-600 font-semibold">
                                                                {new Date(nom.createdAt).toLocaleDateString(undefined, {
                                                                    month: 'short', day: 'numeric', year: 'numeric'
                                                                })}
                                                            </span>
                                                            {getStatusText(nom) === 'Scheduled' && (nom.batch?.trainingSession?.startDate || nom.batch?.proposedStartDate) && (
                                                                <span className="text-[10px] text-slate-500 font-medium block mt-0.5">
                                                                    On: {new Date(nom.batch.trainingSession?.startDate || nom.batch.proposedStartDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {isTrainerView && (
                                                        <div className="pt-2 border-t border-slate-200/70 flex justify-end">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleMarkInactive(nom.id)}
                                                                disabled={isPending}
                                                                className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:bg-rose-50 px-2.5 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                                                            >
                                                                <HiOutlineXMark size={14} /> Mark as Inactive
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Desktop Table View */}
                                    <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-2xl bg-white shadow-sm">
                                    <table className="w-full text-xs text-left border-collapse">
                                        <thead>
                                            <tr className="bg-slate-50 border-b border-slate-200">
                                                <th className="px-2 sm:px-3 py-2 sm:py-3 font-bold text-slate-400 uppercase tracking-wider border-r border-slate-200 text-center w-8 sm:w-10 whitespace-nowrap">No.</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">Program Course</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">Category</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">Justification</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">TNI Approval by Manager</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200 whitespace-nowrap">Program Status</th>
                                                <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap">Submitted</th>
                                                {isTrainerView && <th className="px-3 sm:px-4 py-2 sm:py-3 font-bold text-slate-500 uppercase tracking-wider text-center whitespace-nowrap">Mark as Inactive</th>}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                            {activeNominations.map((nom: any, idx: number) => (
                                                <tr key={nom.id} className="hover:bg-slate-50/50 transition-colors">
                                                    <td className="px-2 sm:px-3 py-1.5 sm:py-3 border-r border-slate-200 text-center text-slate-400 font-bold whitespace-nowrap">{idx + 1}</td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 font-bold text-slate-900 min-w-[150px]">{nom.program?.name || 'Unknown Program'}</td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 font-bold text-slate-500 uppercase whitespace-nowrap">{nom.program?.category || '-'}</td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 text-slate-600 font-medium italic min-w-[200px] max-w-xs sm:max-w-md" title={nom.justification}>
                                                        <div className="line-clamp-2">{nom.justification || '-'}</div>
                                                    </td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 whitespace-nowrap">
                                                        {(() => {
                                                            const isRejected = nom.managerApprovalStatus === 'Rejected' || nom.status === 'Rejected';
                                                            const label = isRejected ? 'Rejected' : (nom.managerApprovalStatus === 'Approved' ? 'Approved' : 'Pending');
                                                            const badgeClass = isRejected ? 'text-rose-600 bg-rose-50 border border-rose-100 rounded-xl' : (label === 'Pending' ? 'text-amber-600 bg-amber-50 border border-amber-100 rounded-xl' : 'text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl');
                                                            return (
                                                                <div className="flex flex-col gap-0.5">
                                                                    <span className={`inline-flex px-2 sm:px-3 py-0.5 sm:py-1 font-bold w-fit text-[9px] sm:text-[10px] ${badgeClass}`}>
                                                                        {label}
                                                                    </span>
                                                                    {isRejected && nom.managerRejectionReason && (
                                                                        <span className="text-[9px] text-rose-500 font-bold max-w-[150px] truncate block" title={nom.managerRejectionReason}>
                                                                            Reason: {nom.managerRejectionReason}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            );
                                                        })()}
                                                    </td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 border-r border-slate-200 whitespace-nowrap">
                                                        <div className="flex flex-col gap-0.5">
                                                            <span className={`inline-flex px-2 sm:px-3 py-0.5 sm:py-1 font-bold w-fit text-[9px] sm:text-[10px] ${getStatusClass(nom)}`}>
                                                                {getStatusText(nom)}
                                                            </span>
                                                            {getStatusText(nom) === 'Scheduled' && (nom.batch?.trainingSession?.startDate || nom.batch?.proposedStartDate) && (
                                                                <span className="text-[9px] text-slate-500 font-medium block mt-1">
                                                                    On: {new Date(nom.batch.trainingSession?.startDate || nom.batch.proposedStartDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 sm:px-4 py-1.5 sm:py-3 text-slate-400 font-semibold whitespace-nowrap">
                                                        {new Date(nom.createdAt).toLocaleDateString(undefined, {
                                                            month: 'short', day: 'numeric', year: 'numeric'
                                                        })}
                                                    </td>
                                                    {isTrainerView && (
                                                        <td className="px-3 sm:px-4 py-1.5 sm:py-3 text-center whitespace-nowrap">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleMarkInactive(nom.id)}
                                                                disabled={isPending}
                                                                className="text-rose-500 hover:bg-rose-50 p-1.5 rounded-lg transition-colors disabled:opacity-50"
                                                                title="Mark as Inactive"
                                                            >
                                                                <HiOutlineXMark size={16} />
                                                            </button>
                                                        </td>
                                                    )}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                </>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* 4. Add Training Need (Nomination Form) */}
            {showAddTni && (
                <div className="space-y-3 bg-white p-4 rounded-3xl border border-slate-200 shadow-sm">
                    <div
                        className="flex justify-between items-center cursor-pointer select-none"
                        onClick={() => activeSection !== 'ADD_TNI' && setIsFormOpen(!isFormOpen)}
                    >
                        <h3 className="text-base sm:text-lg font-bold text-slate-800 uppercase tracking-tight flex items-center gap-2">
                            <HiOutlinePlus className="text-blue-600 shrink-0 text-lg sm:text-xl" />
                            Add Training Need
                        </h3>
                        {activeSection !== 'ADD_TNI' && (
                            <button className="p-1 rounded-full hover:bg-slate-100 text-slate-500 transition-colors">
                                {isFormOpen ? <HiChevronUp size={20} /> : <HiChevronDown size={20} />}
                            </button>
                        )}
                    </div>

                    {isAddTniExpanded && (
                        <div className="pt-2 animate-in fade-in slide-in-from-top-2 duration-200">
                            <div className="p-6 border border-slate-200 bg-slate-50/50 rounded-2xl flex flex-col gap-4">
                                <div className="border-b border-slate-200 pb-3">
                                    <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wide">Submit Training Need</h4>
                                    <p className="text-xs text-slate-500 font-medium">Select relevant courses and provide justification details below</p>
                                    <p className="text-xs text-red-500 font-medium">Note: Please check Training History,Active TNI,Tests and LMS Records before submitting your training need. You may have already been enrolled in a program that covers your requirement.</p>
                                </div>

                                <form action={async (formData) => {
                                    const bypassEmail = formData.get('bypassEmail') === 'on';
                                    if (!bypassEmail) {
                                        const confirmMsg = managerEmail && managerName
                                            ? `An approval mail will be sent to your manager, ${managerName} (${managerEmail}). Do you want to proceed?`
                                            : managerEmail
                                                ? `An approval mail will be sent to this mail id: ${managerEmail}. Do you want to proceed?`
                                                : `An approval mail will be sent to your manager. Do you want to proceed?`;
                                        if (!window.confirm(confirmMsg)) {
                                            return;
                                        }
                                    }
                                    startTransition(async () => {
                                        await submitTNINomination(formData);
                                        resetForm();
                                    });
                                }} className="space-y-4">
                                    <input type="hidden" name="empId" value={empId} />
                                    <input type="hidden" name="redirectUrl" value={isAdminView ? `/admin/employee-tni?empId=${empId}` : isTrainerView ? `/trainer/employee-tni?empId=${empId}` : `/tni/${empId}`} />

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                                        {/* Section Filter */}
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Filter by Section</label>
                                            <SearchableSelect
                                                options={[
                                                    { label: 'All Sections', value: '' },
                                                    ...sections.map(s => ({ label: s.name, value: s.id }))
                                                ]}
                                                value={formValues.selectedSectionId}
                                                onChange={(val) => {
                                                    setFormValues(prev => ({ ...prev, selectedSectionId: val, selectedProgramId: [] }));
                                                }}
                                                placeholder="Select a section to filter programs..."
                                                className="w-full text-xs"
                                            />
                                        </div>

                                        {/* Category Filter */}
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Filter by Category</label>
                                            <SearchableSelect
                                                options={[
                                                    { label: 'All Categories', value: '' },
                                                    ...uniqueCategories.map(c => ({ label: c, value: c }))
                                                ]}
                                                value={formValues.selectedCategory}
                                                onChange={(val) => {
                                                    setFormValues(prev => ({ ...prev, selectedCategory: val, selectedProgramId: [] }));
                                                }}
                                                placeholder="Select a category..."
                                                className="w-full text-xs"
                                            />
                                        </div>

                                        {/* Universal Program Selector */}
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Select Program</label>
                                            <SearchableSelect
                                                isMulti={true}
                                                options={filteredPrograms.map(p => ({
                                                    label: `${p.name} - ${p.category} [ID: ${p.id.split('-')[0]}]`,
                                                    value: p.id
                                                }))}
                                                value={formValues.selectedProgramId}
                                                onChange={(val) => setFormValues(prev => ({ ...prev, selectedProgramId: val }))}
                                                placeholder="Search by name, category, or ID..."
                                                className="w-full text-xs"
                                            />

                                            {/* Hidden input to satisfy existing backend logic without modifying it */}
                                            {(() => {
                                                return formValues.selectedProgramId.map(id => {
                                                    const selectedProg = programs.find(p => p.id === id);
                                                    return selectedProg ? (
                                                        <input key={id} type="hidden" name={`programId_${selectedProg.category}`} value={selectedProg.id} />
                                                    ) : null;
                                                });
                                            })()}
                                        </div>
                                    </div>

                                    <div className="space-y-1">
                                        <label htmlFor="justification" className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Justification / Goal *</label>
                                        <textarea
                                            name="justification"
                                            id="justification"
                                            required
                                            value={formValues.justification}
                                            onChange={(e) => setFormValues(prev => ({ ...prev, justification: e.target.value }))}
                                            placeholder="Explain how this training supports operational requirements or individual development..."
                                            rows={3}
                                            className="w-full px-4 py-3 border border-slate-200 bg-slate-50 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition font-medium text-xs text-slate-800 resize-none"
                                        ></textarea>
                                    </div>

                                    {isTrainerView && (
                                        <div className="flex items-center gap-2">
                                            <input type="checkbox" id="bypassEmail" name="bypassEmail" className="w-4 h-4 text-blue-600 bg-slate-100 border-slate-300 rounded focus:ring-blue-500 cursor-pointer" />
                                            <label htmlFor="bypassEmail" className="text-xs font-bold text-slate-600 cursor-pointer select-none">Bypass Manager Approval Mail (Do not send email)</label>
                                        </div>
                                    )}

                                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                                        <button
                                            type="button"
                                            onClick={resetForm}
                                            className="px-4 py-2 border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl font-bold transition text-xs cursor-pointer shadow-sm"
                                        >
                                            Cancel
                                        </button>
                                        <FormSubmitButton className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-5 py-2.5 rounded-xl transition text-xs cursor-pointer shadow-lg shadow-blue-200">
                                            Submit Request
                                        </FormSubmitButton>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
