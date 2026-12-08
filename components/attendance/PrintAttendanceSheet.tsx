'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import {
    HiOutlinePrinter,
    HiOutlineArrowLeft,
    HiOutlineMapPin,
    HiOutlineBriefcase,
    HiOutlineSquares2X2,
    HiOutlineAdjustmentsHorizontal,
} from 'react-icons/hi2';

export type ColumnMode = 'location' | 'designation' | 'both';
export type MarginMode = 'browser' | 'custom';
export type Orientation = 'portrait' | 'landscape';

interface PrintAttendanceSheetProps {
    session: any;
    initialColMode?: ColumnMode;
    autoPrint?: boolean;
    backUrl?: string;
}

export default function PrintAttendanceSheet({
    session,
    initialColMode = 'location',
    autoPrint = false,
    backUrl
}: PrintAttendanceSheetProps) {
    const [columnMode, setColumnMode] = useState<ColumnMode>(initialColMode);
    const [showSettings, setShowSettings] = useState(true);
    const [marginMode, setMarginMode] = useState<MarginMode>('custom');
    const [margins, setMargins] = useState({ top: 8, right: 8, bottom: 8, left: 8 });
    const [orientation, setOrientation] = useState<Orientation>('portrait');
    const [fontSize, setFontSize] = useState<number>(11);
    const [rowHeight, setRowHeight] = useState<number>(32);
    const [minRows, setMinRows] = useState<number>(20);

    // Auto-print if requested via search params
    useEffect(() => {
        if (autoPrint) {
            const timer = setTimeout(() => {
                window.print();
            }, 600);
            return () => clearTimeout(timer);
        }
    }, [autoPrint]);

    const handleModeChange = (mode: ColumnMode) => {
        setColumnMode(mode);
        try {
            const url = new URL(window.location.href);
            url.searchParams.set('col', mode);
            window.history.replaceState({}, '', url.toString());
        } catch {
            // Ignore if in environments where URL manipulation fails
        }
    };

    // Determine the columns for dates
    let dateColumns: string[] = [];
    if (session.classDates && session.classDates.length > 0) {
        dateColumns = session.classDates.map((d: any) => {
            const dateObj = new Date(d);
            return dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
        });
    } else {
        // Provide 5 blank columns if no specific dates are logged
        dateColumns = ['', '', '', '', ''];
    }

    const startStr = new Date(session.startDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const endStr = new Date(session.endDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

    // Dynamically calculate column widths to perfectly fill the A4 width
    let snWidth = '5%';
    let empIdWidth = '12%';
    let nameWidth = '33%';
    let locWidth = '15%';
    let desigWidth = '15%';
    let dateColWidth = `${35 / Math.max(1, dateColumns.length)}%`;

    if (columnMode === 'both') {
        snWidth = '5%';
        empIdWidth = '11%';
        nameWidth = '27%';
        locWidth = '11%';
        desigWidth = '14%';
        dateColWidth = `${32 / Math.max(1, dateColumns.length)}%`;
    }

    const nominations = session.nominationBatch?.nominations || [];
    const emptyRowCount = Math.max(0, minRows - nominations.length);

    const pageMarginRule =
        marginMode === 'custom'
            ? `margin: ${margins.top}mm ${margins.right}mm ${margins.bottom}mm ${margins.left}mm;`
            : '';

    return (
        <div className="bg-white min-h-screen font-sans text-black" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
            <style dangerouslySetInnerHTML={{
                __html: `
                @media print {
                    @page {
                        size: A4 ${orientation};
                        ${pageMarginRule}
                    }
                    html, body {
                        background: white;
                        color: black;
                        height: auto !important;
                        overflow: visible !important;
                    }
                    .print\\:hidden, .no-print {
                        display: none !important;
                    }
                    .print\\:p-0 {
                        padding: 0 !important;
                    }
                    .print-header-block {
                        break-inside: avoid;
                        page-break-inside: avoid;
                    }
                    table {
                        page-break-inside: auto;
                    }
                    thead {
                        display: table-header-group;
                    }
                    tr {
                        break-inside: avoid;
                        page-break-inside: avoid;
                    }
                }
                table {
                    table-layout: fixed;
                    width: 100%;
                }
                th, td {
                    word-wrap: break-word;
                    overflow-wrap: break-word;
                    white-space: normal !important;
                }
            `}} />

            {/* Interactive Control Toolbar (Hidden during print) */}
            <div className="print:hidden sticky top-0 z-50 bg-slate-900 border-b border-slate-800 text-white px-4 py-3 shadow-lg">
                <div className="max-w-[1000px] mx-auto flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        {backUrl ? (
                            <a
                                href={backUrl}
                                className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg border border-slate-700 transition-colors"
                            >
                                <HiOutlineArrowLeft className="w-3.5 h-3.5" />
                                <span>Back</span>
                            </a>
                        ) : (
                            <button
                                type="button"
                                onClick={() => window.close()}
                                className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg border border-slate-700 transition-colors"
                            >
                                <HiOutlineArrowLeft className="w-3.5 h-3.5" />
                                <span>Close</span>
                            </button>
                        )}

                        <div className="h-4 w-px bg-slate-700 hidden sm:block" />

                        {/* Column Mode Selection */}
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-400 font-medium hidden md:inline">Column Option:</span>
                            <div className="inline-flex bg-slate-800 p-0.5 rounded-lg border border-slate-700 text-xs">
                                <button
                                    type="button"
                                    onClick={() => handleModeChange('location')}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition-all ${columnMode === 'location'
                                            ? 'bg-blue-600 text-white shadow-sm'
                                            : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                                        }`}
                                >
                                    <HiOutlineMapPin className="w-3.5 h-3.5" />
                                    <span>Location</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleModeChange('designation')}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition-all ${columnMode === 'designation'
                                            ? 'bg-blue-600 text-white shadow-sm'
                                            : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                                        }`}
                                >
                                    <HiOutlineBriefcase className="w-3.5 h-3.5" />
                                    <span>Designation</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleModeChange('both')}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition-all ${columnMode === 'both'
                                            ? 'bg-blue-600 text-white shadow-sm'
                                            : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                                        }`}
                                >
                                    <HiOutlineSquares2X2 className="w-3.5 h-3.5" />
                                    <span>Both</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Print Settings Toggle & Print Button */}
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setShowSettings((prev) => !prev)}
                            className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border transition-all cursor-pointer ${showSettings
                                    ? 'bg-slate-800 text-blue-400 border-blue-500/40'
                                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white'
                                }`}
                        >
                            <HiOutlineAdjustmentsHorizontal className="w-4 h-4" />
                            <span>Page Setup</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white text-xs font-bold px-4 py-2 rounded-lg shadow-md transition-all cursor-pointer"
                        >
                            <HiOutlinePrinter className="w-4 h-4" />
                            <span>Print Sheet</span>
                        </button>
                    </div>
                </div>

                {/* Collapsible Page & Print Setup Controls */}
                {showSettings && (
                    <div className="max-w-[1000px] mx-auto mt-3 pt-3 border-t border-slate-800 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs">
                        {/* Margins */}
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-slate-400 font-medium">Margins:</span>
                            <div className="inline-flex bg-slate-800 p-0.5 rounded-md border border-slate-700">
                                <button
                                    type="button"
                                    onClick={() => setMarginMode('custom')}
                                    className={`px-2 py-1 rounded font-semibold transition-colors ${marginMode === 'custom' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                                        }`}
                                >
                                    Custom (mm)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setMarginMode('browser')}
                                    title="Let the browser print dialog control margins"
                                    className={`px-2 py-1 rounded font-semibold transition-colors ${marginMode === 'browser' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                                        }`}
                                >
                                    Browser Dialog
                                </button>
                            </div>
                            {marginMode === 'custom' && (
                                <div className="flex items-center gap-1.5">
                                    {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                                        <label key={side} className="flex items-center gap-1 text-slate-400 uppercase text-[10px]">
                                            <span>{side[0]}</span>
                                            <input
                                                type="number"
                                                min={0}
                                                max={50}
                                                value={margins[side]}
                                                onChange={(e) =>
                                                    setMargins((prev) => ({
                                                        ...prev,
                                                        [side]: Math.max(0, Number(e.target.value) || 0),
                                                    }))
                                                }
                                                className="w-12 bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5 text-white text-xs text-center focus:outline-none focus:border-blue-500"
                                            />
                                        </label>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="h-4 w-px bg-slate-700 hidden sm:block" />

                        {/* Orientation */}
                        <div className="flex items-center gap-1.5">
                            <span className="text-slate-400 font-medium">Orientation:</span>
                            <div className="inline-flex bg-slate-800 p-0.5 rounded-md border border-slate-700">
                                {(['portrait', 'landscape'] as const).map((dir) => (
                                    <button
                                        key={dir}
                                        type="button"
                                        onClick={() => setOrientation(dir)}
                                        className={`px-2 py-1 rounded capitalize font-semibold transition-colors ${orientation === dir ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                                            }`}
                                    >
                                        {dir}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="h-4 w-px bg-slate-700 hidden sm:block" />

                        {/* Font Size */}
                        <label className="flex items-center gap-1.5">
                            <span className="text-slate-400 font-medium">Font (px):</span>
                            <input
                                type="number"
                                min={8}
                                max={16}
                                value={fontSize}
                                onChange={(e) => setFontSize(Math.min(16, Math.max(8, Number(e.target.value) || 11)))}
                                className="w-14 bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5 text-white text-xs text-center focus:outline-none focus:border-blue-500"
                            />
                        </label>

                        {/* Row Height */}
                        <label className="flex items-center gap-1.5">
                            <span className="text-slate-400 font-medium">Row Ht (px):</span>
                            <input
                                type="number"
                                min={20}
                                max={60}
                                value={rowHeight}
                                onChange={(e) => setRowHeight(Math.min(60, Math.max(20, Number(e.target.value) || 32)))}
                                className="w-14 bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5 text-white text-xs text-center focus:outline-none focus:border-blue-500"
                            />
                        </label>

                        {/* Min Rows */}
                        <label className="flex items-center gap-1.5">
                            <span className="text-slate-400 font-medium">Min Rows:</span>
                            <input
                                type="number"
                                min={0}
                                max={100}
                                value={minRows}
                                onChange={(e) => setMinRows(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                                className="w-14 bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5 text-white text-xs text-center focus:outline-none focus:border-blue-500"
                            />
                        </label>
                    </div>
                )}
            </div>

            {/* Printable Sheet Content */}
            <div
                className="max-w-[1000px] mx-auto p-4 print:p-0 print:max-w-none"
                style={
                    marginMode === 'custom'
                        ? { padding: `${margins.top}mm ${margins.right}mm ${margins.bottom}mm ${margins.left}mm` }
                        : undefined
                }
            >
                <div className="print-header-block">
                    {/* Header Logos */}
                    <div className="flex justify-between items-center mb-3">
                        <div className="relative w-36 h-10">
                            <Image src="/LLoyds_logo.svg" alt="LLoyds Metals" fill className="object-contain object-left" priority />
                        </div>
                        <div className="relative w-32 h-10">
                            <Image src="/thriveny_logo.svg" alt="Thriveni" fill className="object-contain object-right" priority />
                        </div>
                    </div>

                    {/* Title */}
                    <h1 className="text-xl font-bold text-[#1e3a8a] mb-3">Attendance Sheet</h1>

                    {/* Info Box */}
                    <div className="border border-black mb-4 text-xs">
                        <div className="border-b border-black p-2 font-bold">
                            Program Name : {session.altProgramName || session.programName}
                        </div>
                        <div className="flex border-b border-black">
                            <div className="flex-1 p-2 border-r border-black">
                                <span className="font-bold">Start Date: </span>{startStr}
                            </div>
                            <div className="flex-1 p-2 border-r border-black">
                                <span className="font-bold">End Date: </span>{endStr}
                            </div>
                            <div className="flex-1 p-2">
                                <span className="font-bold">Location: </span>{session.location || 'TRC'}
                            </div>
                        </div>
                        <div className="flex">
                            <div className="flex-1 p-2 border-r border-black">
                                <span className="font-bold">Trainer Name: </span>{session.trainerName}
                            </div>
                            <div className="flex-1 p-2">
                                <span className="font-bold">Coordinator Name: </span> {session.coordinatorName || '_____________________'}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Table */}
                <table className="w-full border-collapse border border-black" style={{ fontSize: `${fontSize}px` }}>
                    <thead>
                        <tr className="bg-slate-50">
                            <th className="border border-black p-1.5 text-left font-bold" style={{ width: snWidth }}>SN</th>
                            <th className="border border-black p-1.5 text-left font-bold" style={{ width: empIdWidth }}>Emp ID</th>
                            <th className="border border-black p-1.5 text-left font-bold" style={{ width: nameWidth }}>Emp Name</th>

                            {(columnMode === 'location' || columnMode === 'both') && (
                                <th className="border border-black p-1.5 text-left font-bold" style={{ width: locWidth }}>
                                    Location
                                </th>
                            )}

                            {(columnMode === 'designation' || columnMode === 'both') && (
                                <th className="border border-black p-1.5 text-left font-bold" style={{ width: desigWidth }}>
                                    Designation
                                </th>
                            )}

                            {dateColumns.map((col, idx) => (
                                <th key={idx} className="border border-black p-1.5 text-center font-bold" style={{ width: dateColWidth }}>
                                    {col}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {nominations.map((nom: any, idx: number) => (
                            <tr key={nom.id} style={{ height: `${rowHeight}px` }}>
                                <td className="border border-black p-1 text-center">{idx + 1}</td>
                                <td className="border border-black p-1">{nom.empId}</td>
                                <td className="border border-black p-1 font-semibold">{nom.employee?.name || '-'}</td>

                                {(columnMode === 'location' || columnMode === 'both') && (
                                    <td className="border border-black p-1">{nom.employee?.location || '-'}</td>
                                )}

                                {(columnMode === 'designation' || columnMode === 'both') && (
                                    <td className="border border-black p-1">{nom.employee?.designation || '-'}</td>
                                )}

                                {dateColumns.map((_, i) => (
                                    <td key={i} className="border border-black p-1"></td>
                                ))}
                            </tr>
                        ))}

                        {/* Empty rows to fill sheet up to minRows total rows */}
                        {Array.from({ length: emptyRowCount }).map((_, idx) => (
                            <tr key={`empty-${idx}`} style={{ height: `${rowHeight}px` }}>
                                <td className="border border-black p-1 text-center">{nominations.length + idx + 1}</td>
                                <td className="border border-black p-1"></td>
                                <td className="border border-black p-1"></td>
                                {(columnMode === 'location' || columnMode === 'both') && (
                                    <td className="border border-black p-1"></td>
                                )}
                                {(columnMode === 'designation' || columnMode === 'both') && (
                                    <td className="border border-black p-1"></td>
                                )}
                                {dateColumns.map((_, i) => (
                                    <td key={`empty-col-${i}`} className="border border-black p-1"></td>
                                ))}
                            </tr>
                        ))}

                        {/* Trainer Signature Row */}
                        <tr className="h-12">
                            <td
                                colSpan={columnMode === 'both' ? 5 : 4}
                                className="border border-black p-2 text-left align-middle font-bold bg-slate-50/30"
                            >
                                Trainer Signature: <span className="underline decoration-dotted ml-2">{session.trainerName}</span>
                            </td>
                            {dateColumns.map((_, i) => (
                                <td key={`sig-${i}`} className="border border-black p-2 text-center align-bottom text-[8px] text-slate-400 font-medium">
                                    Sign Here
                                </td>
                            ))}
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    );
}
