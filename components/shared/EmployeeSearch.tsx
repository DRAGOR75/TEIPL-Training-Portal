"use client"

import { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { HiOutlineMagnifyingGlass, HiOutlineChevronDown, HiOutlineXMark } from 'react-icons/hi2';

type Employee = {
    id: string;
    name: string;
    email: string;
    mobile: string | null;
};

function formatEmployeeLabel(emp: Employee) {
    return `${emp.name || 'Unknown'} (ID: ${emp.id})${emp.email ? ` - ${emp.email}` : ''}${emp.mobile ? ` - ${emp.mobile}` : ''}`;
}

export default function EmployeeSearch({
    basePath,
    initialSelected,
}: {
    basePath: string;
    initialSelected?: Employee | null;
}) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const currentEmpId = searchParams.get('empId') || '';

    const [isOpen, setIsOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [results, setResults] = useState<Employee[]>([]);
    const [initialResults, setInitialResults] = useState<Employee[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [hasLoadedInitial, setHasLoadedInitial] = useState(false);

    const containerRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const abortControllerRef = useRef<AbortController | null>(null);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Prefetch initial 25 employees in background on mount so opening is instant
    useEffect(() => {
        const controller = new AbortController();
        fetch('/api/employees/search', { signal: controller.signal })
            .then((res) => (res.ok ? res.json() : []))
            .then((data: Employee[]) => {
                setInitialResults(data);
                setResults(data);
                setHasLoadedInitial(true);
            })
            .catch(() => {
                // Ignore abort
            });
        return () => controller.abort();
    }, []);

    // Focus input when opened
    useEffect(() => {
        if (isOpen && searchInputRef.current) {
            searchInputRef.current.focus();
        }
    }, [isOpen]);

    // Debounced abortable search when dropdown is open
    useEffect(() => {
        if (!isOpen) return;

        const trimmed = searchQuery.trim();
        if (!trimmed) {
            if (hasLoadedInitial) {
                setResults(initialResults);
                setIsSearching(false);
                return;
            }
        }

        const delay = trimmed ? 150 : 0;
        if (trimmed) setIsSearching(true);

        const timer = setTimeout(async () => {
            abortControllerRef.current?.abort();
            const controller = new AbortController();
            abortControllerRef.current = controller;

            setIsSearching(true);
            try {
                const url = trimmed
                    ? `/api/employees/search?q=${encodeURIComponent(trimmed)}`
                    : '/api/employees/search';
                const res = await fetch(url, { signal: controller.signal });
                if (res.ok) {
                    const data: Employee[] = await res.json();
                    setResults(data);
                    if (!trimmed) {
                        setInitialResults(data);
                        setHasLoadedInitial(true);
                    }
                }
            } catch (err: any) {
                if (err?.name !== 'AbortError') {
                    console.error('Employee search failed:', err);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setIsSearching(false);
                }
            }
        }, delay);

        return () => {
            clearTimeout(timer);
        };
    }, [isOpen, searchQuery, hasLoadedInitial, initialResults]);

    const handleSelect = (val: string) => {
        setIsOpen(false);
        setSearchQuery('');
        if (val) {
            router.push(`${basePath}?empId=${encodeURIComponent(val)}`);
        } else {
            router.push(basePath);
        }
    };

    const handleAddNew = (query: string) => {
        const trimmed = query.trim();
        if (trimmed) {
            setIsOpen(false);
            setSearchQuery('');
            router.push(`${basePath}?empId=${encodeURIComponent(trimmed)}`);
        }
    };

    const handleClear = (e: React.MouseEvent) => {
        e.stopPropagation();
        setSearchQuery('');
        setIsOpen(false);
        router.push(basePath);
    };

    const selectedLabel = initialSelected
        ? formatEmployeeLabel(initialSelected)
        : currentEmpId
            ? `Employee ID: ${currentEmpId}`
            : null;

    return (
        <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl shadow-sm border border-slate-200 mb-6 sm:mb-8">
            <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight uppercase mb-3 sm:mb-4">
                Employee TNI Search
            </h2>
            <div className="relative w-full" ref={containerRef}>
                <div
                    className={`
                        w-full rounded-xl border shadow-sm bg-white font-medium text-slate-900
                        transition-all flex items-center justify-between cursor-pointer min-h-[46px]
                        ${isOpen
                            ? 'border-thriveni-blue ring-2 ring-thriveni-blue/20 bg-white shadow-md'
                            : 'border-slate-200 hover:border-thriveni-blue/30 focus-within:ring-2 focus-within:ring-thriveni-blue/20 focus-within:border-thriveni-blue'
                        }
                    `}
                    onClick={() => {
                        if (!isOpen) setIsOpen(true);
                    }}
                >
                    <div className={`absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${isOpen ? 'text-thriveni-blue' : 'text-slate-400'}`}>
                        <HiOutlineMagnifyingGlass size={20} />
                    </div>

                    <div className="flex-1 flex flex-col justify-center min-w-0 pl-11 py-2">
                        {!isOpen ? (
                            <div className="w-full text-left text-sm min-w-0 leading-snug truncate">
                                {selectedLabel ? (
                                    <span>{selectedLabel}</span>
                                ) : (
                                    <span className="text-slate-500">Search by Name, Employee ID, Email, or Mobile...</span>
                                )}
                            </div>
                        ) : (
                            <input
                                ref={searchInputRef}
                                type="text"
                                className="w-full bg-transparent border-none text-sm focus:outline-none placeholder:text-slate-400 min-w-0"
                                placeholder="Type Name, ID, Email, or Mobile to search..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                                onKeyDown={(e) => {
                                    if (e.key === 'Escape') setIsOpen(false);
                                }}
                                autoComplete="off"
                            />
                        )}
                    </div>

                    <div className="pr-3.5 flex items-center gap-2 text-slate-400 self-center">
                        {(currentEmpId || searchQuery) && (
                            <div
                                onClick={handleClear}
                                className="p-1 hover:bg-slate-200 rounded-full cursor-pointer transition-colors"
                                title="Clear selection"
                            >
                                <HiOutlineXMark size={14} />
                            </div>
                        )}
                        <HiOutlineChevronDown
                            size={16}
                            className={`transition-transform duration-200 ${isOpen ? 'rotate-180 text-thriveni-blue' : ''}`}
                        />
                    </div>
                </div>

                {isOpen && (
                    <div className="absolute z-50 w-full mt-2 bg-white border border-slate-200 rounded-xl shadow-xl max-h-72 overflow-y-auto animate-in fade-in zoom-in-95 duration-100">
                        <div className="p-1.5 space-y-0.5">
                            {isSearching && (
                                <div className="px-3 py-2 space-y-1.5 animate-pulse">
                                    <div className="h-4 bg-slate-100 rounded w-3/4" />
                                    <div className="h-4 bg-slate-100 rounded w-1/2" />
                                </div>
                            )}

                            {!isSearching && results.length === 0 && (
                                <div className="p-4 text-center text-sm text-slate-500">
                                    No employees found.
                                </div>
                            )}

                            {!isSearching && results.map((emp) => {
                                const selected = String(currentEmpId) === String(emp.id);
                                return (
                                    <div
                                        key={emp.id}
                                        onClick={() => handleSelect(emp.id)}
                                        className={`
                                            px-3 py-2.5 rounded-lg text-sm cursor-pointer transition-colors flex items-center justify-between
                                            ${selected
                                                ? 'bg-thriveni-blue/10 text-thriveni-blue font-bold'
                                                : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-medium'
                                            }
                                        `}
                                    >
                                        <span className="truncate">{formatEmployeeLabel(emp)}</span>
                                        {selected && <span className="text-thriveni-blue text-xs ml-2 shrink-0">Selected</span>}
                                    </div>
                                );
                            })}

                            {searchQuery.trim() && (
                                <div
                                    onClick={() => handleAddNew(searchQuery)}
                                    className="px-3 py-2.5 rounded-lg text-sm cursor-pointer transition-colors bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold border-t border-slate-100 mt-1 flex items-center justify-between"
                                >
                                    <span>Add New Employee with ID &ldquo;{searchQuery.trim()}&rdquo;</span>
                                    <span className="text-xs bg-blue-600 text-white px-2 py-0.5 rounded">+ New</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
            <p className="text-xs text-slate-400 mt-3 font-medium">
                * Note: To add a new employee, type their new Employee ID in the search box and select &ldquo;Add New Employee&rdquo;.
            </p>
        </div>
    );
}
