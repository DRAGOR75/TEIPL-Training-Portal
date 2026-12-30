'use client';

import { useState, useMemo } from 'react';
import toast from 'react-hot-toast';
import {
    HiOutlineCalendarDays,
    HiOutlineCheckCircle,
    HiOutlineClipboardDocumentList,
    HiOutlineEnvelope,
    HiOutlineExclamationTriangle,
    HiOutlineLink,
    HiOutlineMagnifyingGlass,
    HiOutlinePaperAirplane,
    HiOutlineArrowDownTray,
    HiOutlineUserPlus,
    HiOutlineXMark,
} from 'react-icons/hi2';
import {
    FeedbackMonitoringData,
    MonitoringEmployeeRow,
    assignAssessmentManager,
    getAssessmentShareLink,
    getFeedbackMonitoringData,
    resendAssessmentStepEmail,
    sendPeriodAssessments,
    toggleEmployeeAutoReminders,
} from '@/app/actions/feedback-monitoring';

function formatYMD(value: Date | string) {
    const d = typeof value === 'string' ? new Date(value) : value;
    return d.toISOString().slice(0, 10);
}

export default function FeedbackMonitoringClient({
    initialData,
}: {
    initialData: FeedbackMonitoringData;
}) {
    const [data, setData] = useState<FeedbackMonitoringData>(initialData);
    const [startDate, setStartDate] = useState(() => formatYMD(initialData.periodStart));
    const [endDate, setEndDate] = useState(() => formatYMD(initialData.periodEnd));
    const [isFetching, setIsFetching] = useState(false);

    // Filters
    const [search, setSearch] = useState('');
    const [sectionFilter, setSectionFilter] = useState('ALL');
    const [locationFilter, setLocationFilter] = useState('ALL');
    const [trainingLocationFilter, setTrainingLocationFilter] = useState('ALL');
    const [sessionFilter, setSessionFilter] = useState('ALL');
    const [feedbackFilter, setFeedbackFilter] = useState<'ALL' | 'GIVEN' | 'NOT_GIVEN'>('ALL');
    const [assessmentFilter, setAssessmentFilter] = useState<string>('ALL');

    // Selection & Dispatch
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isSending, setIsSending] = useState(false);

    // Manager Modal
    const [managerModalRow, setManagerModalRow] = useState<MonitoringEmployeeRow | null>(null);
    const [mgrEmail, setMgrEmail] = useState('');
    const [mgrName, setMgrName] = useState('');
    const [saveToEmployee, setSaveToEmployee] = useState(true);
    const [sendToManagerNow, setSendToManagerNow] = useState(true);
    const [isSavingMgr, setIsSavingMgr] = useState(false);

    async function loadPeriod(sDate: string, eDate: string, sessId: string = 'ALL') {
        setIsFetching(true);
        setSelectedIds(new Set());
        setSessionFilter(sessId);
        const res = await getFeedbackMonitoringData({
            startDate: sDate,
            endDate: eDate,
            sessionId: sessId !== 'ALL' ? sessId : undefined,
        });
        setIsFetching(false);
        if (res.success && res.data) {
            setData(res.data);
        } else {
            toast.error(res.error || 'Failed to load period data.');
        }
    }

    const filteredEmployees = useMemo(() => {
        const q = search.trim().toLowerCase();
        return data.employees.filter((emp) => {
            if (q) {
                const matchesEmp =
                    emp.name.toLowerCase().includes(q) ||
                    emp.empId.toLowerCase().includes(q) ||
                    emp.attendedSessions.some((s) => s.programName.toLowerCase().includes(q));
                if (!matchesEmp) return false;
            }
            if (sectionFilter !== 'ALL' && emp.section !== sectionFilter) return false;
            if (locationFilter !== 'ALL' && emp.location !== locationFilter) return false;
            if (
                trainingLocationFilter !== 'ALL' &&
                !emp.attendedSessions.some((s) => s.location?.trim() === trainingLocationFilter)
            ) {
                return false;
            }
            if (sessionFilter !== 'ALL' && !emp.attendedSessions.some((s) => s.sessionId === sessionFilter)) {
                return false;
            }
            if (feedbackFilter === 'GIVEN' && emp.feedbackGivenCount === 0) return false;
            if (feedbackFilter === 'NOT_GIVEN' && emp.feedbackGivenCount === emp.totalSessionsCount) return false;

            const status = emp.assessment?.status || 'NotSent';
            if (assessmentFilter === 'MISSING_MANAGER') {
                if (emp.managerEmail) return false;
            } else if (assessmentFilter !== 'ALL' && status !== assessmentFilter) {
                return false;
            }

            return true;
        });
    }, [data.employees, search, sectionFilter, locationFilter, trainingLocationFilter, sessionFilter, feedbackFilter, assessmentFilter]);

    function toggleSelectAll() {
        if (selectedIds.size === filteredEmployees.length && filteredEmployees.length > 0) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(filteredEmployees.map((e) => e.empId)));
        }
    }

    function toggleOne(empId: string) {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(empId)) next.delete(empId);
            else next.add(empId);
            return next;
        });
    }

    async function handleSendAssessments(rows: MonitoringEmployeeRow[]) {
        if (!rows.length) {
            toast.error('Select at least one employee.');
            return;
        }
        setIsSending(true);
        const res = await sendPeriodAssessments({
            periodLabel: data.periodLabel,
            periodStart: data.periodStart,
            periodEnd: data.periodEnd,
            targets: rows.map((r) => ({
                empId: r.empId,
                attendedSessions: r.attendedSessions,
                managerEmail: r.managerEmail,
                managerName: r.managerName,
            })),
        });
        setIsSending(false);

        if (!res.success) {
            toast.error(res.error || 'Failed to send assessments.');
            return;
        }

        const parts = [`Sent: ${res.sentCount}`];
        if (res.skippedDemoCount) parts.push(`Demo emails (use Copy Link): ${res.skippedDemoCount}`);
        if (res.failedCount) parts.push(`Failed: ${res.failedCount}`);
        toast.success(parts.join(' • '));

        setSelectedIds(new Set());
        await loadPeriod(startDate, endDate, sessionFilter);
    }

    async function handleCopyLink(assessmentId: string, target: 'employee' | 'manager') {
        try {
            const link = await getAssessmentShareLink(assessmentId, target);
            await navigator.clipboard.writeText(link);
            toast.success(`${target === 'employee' ? 'Employee' : 'Manager'} assessment link copied!`);
        } catch {
            toast.error('Failed to copy link.');
        }
    }

    async function handleResend(assessmentId: string, target: 'employee' | 'manager') {
        const res = await resendAssessmentStepEmail(assessmentId, target);
        if (res.success) {
            toast.success(`Resent ${target} assessment email!`);
        } else {
            toast.error(res.error || 'Failed to resend email.');
        }
    }

    async function handleToggleAutoReminders(assessmentId: string, stop: boolean) {
        const res = await toggleEmployeeAutoReminders(assessmentId, stop);
        if (res.success) {
            toast.success(stop ? 'Auto-reminders stopped for this employee.' : 'Auto-reminders resumed for this employee.');
            await loadPeriod(startDate, endDate, sessionFilter);
        } else {
            toast.error(res.error || 'Failed to update auto-reminder setting.');
        }
    }

    function openManagerModal(row: MonitoringEmployeeRow) {
        setManagerModalRow(row);
        setMgrEmail(row.managerEmail || '');
        setMgrName(row.managerName || '');
        setSaveToEmployee(true);
        setSendToManagerNow(Boolean(row.assessment?.employeeSubmittedAt));
    }

    async function handleSaveManager(e: React.FormEvent) {
        e.preventDefault();
        if (!managerModalRow) return;
        setIsSavingMgr(true);

        const res = await assignAssessmentManager({
            empId: managerModalRow.empId,
            periodLabel: data.periodLabel,
            periodStart: data.periodStart,
            periodEnd: data.periodEnd,
            attendedSessions: managerModalRow.attendedSessions,
            managerEmail: mgrEmail,
            managerName: mgrName,
            saveToEmployee,
            sendToManagerNow,
        });

        setIsSavingMgr(false);
        if (!res.success) {
            toast.error(res.error || 'Failed to assign manager.');
            return;
        }

        toast.success('Manager assigned successfully!');
        setManagerModalRow(null);
        await loadPeriod(startDate, endDate, sessionFilter);
    }

    function exportCSV() {
        const headers = [
            'Emp ID',
            'Name',
            'Email',
            'Section',
            'Location',
            'Attended Classes Count',
            'Attended Programs',
            'Session Feedback Given',
            'Manager Name',
            'Manager Email',
            'Assessment Status',
            'Manager Avg Rating',
        ];
        const rows = filteredEmployees.map((e) => [
            e.empId,
            `"${e.name.replace(/"/g, '""')}"`,
            e.email,
            `"${e.section}"`,
            `"${e.location}"`,
            e.totalSessionsCount,
            `"${e.attendedSessions.map((s) => s.programName).join('; ').replace(/"/g, '""')}"`,
            `${e.feedbackGivenCount}/${e.totalSessionsCount}`,
            `"${(e.managerName || '').replace(/"/g, '""')}"`,
            e.managerEmail || '',
            e.assessment?.status || 'NotSent',
            e.assessment?.averageRating ?? '',
        ]);

        const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `feedback-monitoring-${data.periodLabel.replace(/\s+/g, '_')}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }

    const statusBadge = (status?: string) => {
        switch (status) {
            case 'Completed':
                return <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700">Completed</span>;
            case 'AwaitingManager':
                return <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-700">Awaiting Manager</span>;
            case 'NeedsManager':
                return <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700">Employee Done • Assign Manager</span>;
            case 'SentToEmployee':
                return <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-700">Sent to Employee</span>;
            default:
                return <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600">Not Sent</span>;
        }
    };

    return (
        <div className="space-y-6">
            {/* Period Controls */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-start gap-4">
                <span className="text-sm font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                    <HiOutlineCalendarDays size={18} /> Period:
                </span>

                <div className="flex flex-wrap items-center justify-start gap-3">
                    <div className="flex flex-wrap items-center gap-2.5 text-sm">
                        <span className="font-bold text-slate-600">From</span>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="border border-slate-300 rounded-xl px-4 py-2 text-sm font-semibold bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <span className="font-bold text-slate-600">To</span>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="border border-slate-300 rounded-xl px-4 py-2 text-sm font-semibold bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>
                    <button
                        type="button"
                        disabled={isFetching}
                        onClick={() => loadPeriod(startDate, endDate)}
                        className="px-5 py-2 rounded-xl text-sm font-bold bg-slate-900 hover:bg-black text-white disabled:opacity-60 transition-colors"
                    >
                        {isFetching ? 'Loading...' : 'Apply'}
                    </button>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Attended Employees</div>
                    <div className="text-3xl font-black text-slate-900 mt-1">{data.kpis.totalAttendedEmployees}</div>
                    <div className="text-xs text-slate-500 mt-1">{data.kpis.totalSessionAttendances} total class attendances</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Session Feedback</div>
                    <div className="text-3xl font-black text-emerald-600 mt-1">{data.kpis.sessionFeedbackGiven}</div>
                    <div className="text-xs text-amber-600 font-semibold mt-1">{data.kpis.sessionFeedbackPending} pending / not given</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Assessment Pipeline</div>
                    <div className="text-3xl font-black text-indigo-600 mt-1">
                        {data.kpis.assessmentSentToEmployee + data.kpis.assessmentAwaitingManager + data.kpis.assessmentNeedsManager}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                        {data.kpis.assessmentNotSent} not sent • {data.kpis.assessmentNeedsManager} awaiting manager assignment
                    </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Assessments Completed</div>
                    <div className="text-3xl font-black text-slate-900 mt-1">{data.kpis.assessmentCompleted}</div>
                    <div className="text-xs text-slate-500 mt-1">Period: {data.periodLabel}</div>
                </div>
            </div>

            {/* Filters & Bulk Action Bar */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="relative flex-1 min-w-[220px]">
                        <HiOutlineMagnifyingGlass className="absolute left-3 top-2.5 text-slate-400" size={16} />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search employee name, ID, or program..."
                            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>

                    <select
                        value={sectionFilter}
                        onChange={(e) => setSectionFilter(e.target.value)}
                        className="text-xs border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 font-medium"
                    >
                        <option value="ALL">All Sections</option>
                        {data.filterOptions.sections.map((s) => (
                            <option key={s} value={s}>{s}</option>
                        ))}
                    </select>

                    <select
                        value={locationFilter}
                        onChange={(e) => setLocationFilter(e.target.value)}
                        className="text-xs border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 font-medium"
                    >
                        <option value="ALL">All Employee Locations</option>
                        {data.filterOptions.locations.map((l) => (
                            <option key={l} value={l}>{l}</option>
                        ))}
                    </select>

                    <select
                        value={trainingLocationFilter}
                        onChange={(e) => setTrainingLocationFilter(e.target.value)}
                        className="text-xs border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 font-medium"
                    >
                        <option value="ALL">All Training Locations</option>
                        {data.filterOptions.trainingLocations.map((tl) => (
                            <option key={tl} value={tl}>{tl}</option>
                        ))}
                    </select>

                    <select
                        value={sessionFilter}
                        onChange={(e) => loadPeriod(startDate, endDate, e.target.value)}
                        disabled={isFetching}
                        className="text-xs border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 font-medium max-w-[260px]"
                    >
                        <option value="ALL">All Sessions (Selected Period)</option>
                        {data.filterOptions.sessions.map((s) => {
                            const dateLabel = new Date(s.startDate).toLocaleDateString('en-GB', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                                timeZone: 'UTC',
                            });
                            return (
                                <option key={s.id} value={s.id}>
                                    {s.programName} ({dateLabel})
                                </option>
                            );
                        })}
                    </select>

                    <select
                        value={feedbackFilter}
                        onChange={(e) => setFeedbackFilter(e.target.value as 'ALL' | 'GIVEN' | 'NOT_GIVEN')}
                        className="text-xs border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 font-medium"
                    >
                        <option value="ALL">All Session Feedback</option>
                        <option value="GIVEN">Feedback Given (≥1)</option>
                        <option value="NOT_GIVEN">Missing Feedback</option>
                    </select>

                    <select
                        value={assessmentFilter}
                        onChange={(e) => setAssessmentFilter(e.target.value)}
                        className="text-xs border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 font-medium"
                    >
                        <option value="ALL">All Assessment Status</option>
                        <option value="NotSent">Not Sent</option>
                        <option value="SentToEmployee">Sent to Employee</option>
                        <option value="NeedsManager">Employee Done • Assign Manager</option>
                        <option value="AwaitingManager">Awaiting Manager</option>
                        <option value="Completed">Completed</option>
                        <option value="MISSING_MANAGER">No Manager Email</option>
                    </select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                    <div className="text-xs text-slate-500 font-medium">
                        Showing <span className="font-bold text-slate-900">{filteredEmployees.length}</span> employees •{' '}
                        <span className="font-bold text-indigo-600">{selectedIds.size}</span> selected
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            disabled={isSending || selectedIds.size === 0}
                            onClick={() =>
                                handleSendAssessments(
                                    filteredEmployees.filter((e) => selectedIds.has(e.empId))
                                )
                            }
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 transition-colors"
                        >
                            <HiOutlinePaperAirplane size={15} />
                            <span>
                                {isSending ? (
                                    'Sending...'
                                ) : (
                                    <>
                                        Send 30<sup className="text-[0.7em]">(+)</sup> Days Post-Training Effectiveness Feedback ({selectedIds.size})
                                    </>
                                )}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={exportCSV}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                        >
                            <HiOutlineArrowDownTray size={15} />
                            <span>Export CSV</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Employee Table */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider font-bold">
                            <tr>
                                <th className="p-4 w-12">S.No.</th>
                                <th className="p-4">Employee</th>
                                <th className="p-4">Attended Classes ({data.periodLabel})</th>
                                <th className="p-4">Session Feedback</th>
                                <th className="p-4">Reporting Manager</th>
                                <th className="p-4">Assessment Status</th>
                                <th className="p-4 text-right">Actions</th>
                                <th className="p-4 text-right whitespace-nowrap">
                                    <label className="inline-flex items-center justify-end gap-1.5 cursor-pointer select-none">
                                        <span className="text-[10px] font-bold tracking-normal">Select All</span>
                                        <input
                                            type="checkbox"
                                            title="Select All"
                                            checked={
                                                filteredEmployees.length > 0 &&
                                                selectedIds.size === filteredEmployees.length
                                            }
                                            onChange={toggleSelectAll}
                                            className="rounded border-slate-300"
                                        />
                                    </label>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredEmployees.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="p-10 text-center text-slate-400">
                                        No attended employees found for this period and filter criteria.
                                    </td>
                                </tr>
                            ) : (
                                filteredEmployees.map((row, index) => (
                                    <tr key={row.empId} className="hover:bg-slate-50/70 transition-colors align-top">
                                        <td className="p-4 font-semibold text-slate-500">
                                            {index + 1}
                                        </td>
                                        <td className="p-4">
                                            <div className="font-bold text-slate-900">{row.name}</div>
                                            <div className="text-slate-500 font-mono text-[11px]">{row.empId}</div>
                                            <div className="text-slate-400 text-[11px] mt-0.5">
                                                {row.section} • {row.location}
                                            </div>
                                            {row.email && (
                                                <div className="text-slate-500 text-[11px] mt-0.5 break-all">
                                                    {row.email}
                                                </div>
                                            )}
                                            {row.isDemoEmail && (
                                                <span className="inline-block mt-1 px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-semibold">
                                                    Demo Email
                                                </span>
                                            )}
                                        </td>
                                        <td className="p-4 max-w-xs">
                                            <div className="font-bold text-slate-800 mb-1">
                                                {row.totalSessionsCount} session{row.totalSessionsCount > 1 ? 's' : ''}
                                            </div>
                                            <div className="flex flex-wrap gap-1">
                                                {row.attendedSessions.map((s) => (
                                                    <span
                                                        key={s.sessionId}
                                                        title={s.feedbackGiven ? 'Session feedback given' : 'Session feedback not given'}
                                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border ${s.feedbackGiven
                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                            : 'bg-slate-50 text-slate-600 border-slate-200'
                                                            }`}
                                                    >
                                                        {s.feedbackGiven ? '✓' : '•'} {s.programName}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            {row.feedbackGivenCount === row.totalSessionsCount ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700">
                                                    <HiOutlineCheckCircle size={14} />
                                                    {row.feedbackGivenCount}/{row.totalSessionsCount} Given
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-700">
                                                    <HiOutlineClipboardDocumentList size={14} />
                                                    {row.feedbackGivenCount}/{row.totalSessionsCount} Given
                                                </span>
                                            )}
                                        </td>
                                        <td className="p-4">
                                            {row.managerEmail ? (
                                                <div>
                                                    <div className="font-semibold text-slate-800">
                                                        {row.managerName || 'Assigned Manager'}
                                                    </div>
                                                    <div className="text-slate-500 text-[11px]">{row.managerEmail}</div>
                                                    <button
                                                        type="button"
                                                        onClick={() => openManagerModal(row)}
                                                        className="text-[10px] font-bold text-indigo-600 hover:underline mt-1"
                                                    >
                                                        Edit Manager
                                                    </button>
                                                </div>
                                            ) : (
                                                <div>
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                                        <HiOutlineExclamationTriangle size={12} /> No Manager
                                                    </span>
                                                    <div>
                                                        <button
                                                            type="button"
                                                            onClick={() => openManagerModal(row)}
                                                            className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800"
                                                        >
                                                            <HiOutlineUserPlus size={13} /> Set Manager
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </td>
                                        <td className="p-4">
                                            {statusBadge(row.assessment?.status)}
                                            {row.assessment?.averageRating != null && (
                                                <div className="text-[11px] font-bold text-slate-700 mt-1">
                                                    Score: {row.assessment.averageRating.toFixed(1)} / 5
                                                </div>
                                            )}
                                        </td>
                                        <td className="p-4 text-right">
                                            {(() => {
                                                const isFormSent = Boolean(row.assessment);
                                                const isEmployeeDone = Boolean(row.assessment?.employeeSubmittedAt);
                                                const isManagerDone = Boolean(row.assessment?.managerSubmittedAt);
                                                const isMgrDemoEmail = Boolean(
                                                    row.managerEmail && /^\d+@thriveni\.com$/i.test(row.managerEmail.trim())
                                                );

                                                const canSendForm = !isFormSent && !isSending;
                                                const canRemindEmployee = isFormSent && !isEmployeeDone;
                                                const canRemindEmployeeEmail = canRemindEmployee && !row.isDemoEmail;
                                                const canSendManager = isEmployeeDone && !isManagerDone;
                                                const canSendManagerEmail = canSendManager && !isMgrDemoEmail;

                                                return (
                                                    <div className="flex flex-col items-end gap-1.5">
                                                        {/* 1. Send Feedback Form */}
                                                        <button
                                                            type="button"
                                                            disabled={!canSendForm}
                                                            onClick={() => handleSendAssessments([row])}
                                                            title={row.isDemoEmail ? 'Demo email: generates assessment link without sending mail' : undefined}
                                                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${canSendForm
                                                                ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                                                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                                                }`}
                                                        >
                                                            {isFormSent ? (
                                                                <>
                                                                    <HiOutlineCheckCircle size={13} /> Feedback Form Sent
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <HiOutlinePaperAirplane size={13} /> {row.isDemoEmail ? 'Generate Form Link' : 'Send Feedback Form'}
                                                                </>
                                                            )}
                                                        </button>

                                                        {/* 2. Send Reminder to Employee */}
                                                        <div className="flex items-center gap-1">
                                                            {canRemindEmployee && (
                                                                <button
                                                                    type="button"
                                                                    title="Copy Employee Link"
                                                                    onClick={() => handleCopyLink(row.assessment!.id, 'employee')}
                                                                    className="p-1 rounded-lg text-indigo-600 hover:bg-indigo-50 transition-colors"
                                                                >
                                                                    <HiOutlineLink size={13} />
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                disabled={!canRemindEmployeeEmail}
                                                                title={row.isDemoEmail && canRemindEmployee ? 'Demo email — emails are not sent; use Copy Link' : undefined}
                                                                onClick={() => handleResend(row.assessment!.id, 'employee')}
                                                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${canRemindEmployeeEmail
                                                                    ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                                                                    : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                                                    }`}
                                                            >
                                                                {isEmployeeDone ? (
                                                                    <>
                                                                        <HiOutlineCheckCircle size={13} /> Employee Done
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <HiOutlineEnvelope size={13} /> Remind Employee
                                                                    </>
                                                                )}
                                                            </button>
                                                        </div>

                                                        {canRemindEmployee && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handleToggleAutoReminders(
                                                                        row.assessment!.id,
                                                                        !row.assessment!.stopEmployeeReminders
                                                                    )
                                                                }
                                                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${row.assessment!.stopEmployeeReminders
                                                                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                                                                    : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                                                                    }`}
                                                            >
                                                                {row.assessment!.stopEmployeeReminders
                                                                    ? 'Auto-Reminders Stopped • Resume'
                                                                    : 'Stop Auto-Reminders'}
                                                            </button>
                                                        )}

                                                        {/* 3. Send Feedback to Manager */}
                                                        <div className="flex items-center gap-1">
                                                            {canSendManager && (
                                                                <button
                                                                    type="button"
                                                                    title="Copy Manager Link"
                                                                    onClick={() => handleCopyLink(row.assessment!.id, 'manager')}
                                                                    className="p-1 rounded-lg text-indigo-600 hover:bg-indigo-50 transition-colors"
                                                                >
                                                                    <HiOutlineLink size={13} />
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                disabled={!canSendManagerEmail}
                                                                title={isMgrDemoEmail && canSendManager ? 'Demo email — emails are not sent; use Copy Link' : undefined}
                                                                onClick={() =>
                                                                    row.managerEmail
                                                                        ? handleResend(row.assessment!.id, 'manager')
                                                                        : openManagerModal(row)
                                                                }
                                                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${canSendManagerEmail
                                                                    ? row.managerEmail
                                                                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                                                        : 'bg-rose-600 hover:bg-rose-700 text-white'
                                                                    : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                                                    }`}
                                                            >
                                                                {isManagerDone ? (
                                                                    <>
                                                                        <HiOutlineCheckCircle size={13} /> Manager Done
                                                                    </>
                                                                ) : canSendManager && !row.managerEmail ? (
                                                                    <>
                                                                        <HiOutlineUserPlus size={13} /> Assign &amp; Send Manager
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <HiOutlineEnvelope size={13} /> Remind Manager
                                                                    </>
                                                                )}
                                                            </button>
                                                        </div>
                                                    </div>
                                                );
                                            })()}
                                        </td>
                                        <td className="p-4 text-right">
                                            <input
                                                type="checkbox"
                                                title={`Select ${row.name}`}
                                                checked={selectedIds.has(row.empId)}
                                                onChange={() => toggleOne(row.empId)}
                                                className="rounded border-slate-300 mt-1"
                                            />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Assign Manager Modal */}
            {managerModalRow && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
                    <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-5 relative">
                        <button
                            type="button"
                            onClick={() => setManagerModalRow(null)}
                            className="absolute right-4 top-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                        >
                            <HiOutlineXMark size={18} />
                        </button>

                        <div>
                            <h3 className="text-lg font-black text-slate-900">Assign Reporting Manager</h3>
                            <p className="text-xs text-slate-500 mt-1">
                                For <span className="font-bold text-slate-800">{managerModalRow.name}</span> ({managerModalRow.empId})
                            </p>
                        </div>

                        <form onSubmit={handleSaveManager} className="space-y-4">
                            <div>
                                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide block mb-1">
                                    Manager Email *
                                </label>
                                <input
                                    type="email"
                                    required
                                    value={mgrEmail}
                                    onChange={(e) => setMgrEmail(e.target.value)}
                                    placeholder="manager@thriveni.com"
                                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>

                            <div>
                                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide block mb-1">
                                    Manager Name (Optional)
                                </label>
                                <input
                                    type="text"
                                    value={mgrName}
                                    onChange={(e) => setMgrName(e.target.value)}
                                    placeholder="Reporting Manager Name"
                                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>

                            <label className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                                <input
                                    type="checkbox"
                                    checked={saveToEmployee}
                                    onChange={(e) => setSaveToEmployee(e.target.checked)}
                                    className="rounded border-slate-300"
                                />
                                Also save this manager to the Employee master profile
                            </label>

                            {managerModalRow.assessment?.employeeSubmittedAt && (
                                <label className="flex items-center gap-2 text-xs text-indigo-700 font-semibold">
                                    <input
                                        type="checkbox"
                                        checked={sendToManagerNow}
                                        onChange={(e) => setSendToManagerNow(e.target.checked)}
                                        className="rounded border-slate-300"
                                    />
                                    Email the Manager Assessment link immediately
                                </label>
                            )}

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setManagerModalRow(null)}
                                    className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSavingMgr}
                                    className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-60"
                                >
                                    {isSavingMgr ? 'Saving...' : 'Save Manager'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
