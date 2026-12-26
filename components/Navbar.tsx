'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import {
    HiOutlineBars3, HiOutlineXMark, HiOutlineHome,
    HiOutlineSquares2X2, HiOutlineClipboardDocumentList,
    HiOutlineChartBar, HiOutlineWrench, HiOutlineBookOpen, HiOutlineUsers, HiOutlineUserPlus,
    HiOutlinePaperAirplane, HiOutlineChatBubbleBottomCenterText, HiOutlineChevronDown,
    HiOutlineCalendarDays, HiOutlineQuestionMarkCircle, HiOutlineAcademicCap,
    HiOutlineBuildingOffice2, HiOutlineArrowTopRightOnSquare
} from 'react-icons/hi2';
import { SiLooker } from 'react-icons/si';
import SignOutButton from './auth/SignOutButton';
import { Session } from 'next-auth';

export default function Navbar({ session, hostname = '' }: { session: Session | null; hostname?: string }) {
    const [isOpen, setIsOpen] = useState(false);
    const isLoggedIn = !!session?.user;
    const userRole = (session?.user as { role?: string } | undefined)?.role;
    const pathname = usePathname();
    const isTroubleshootHost = hostname.toLowerCase().startsWith('troubleshoot') || hostname.toLowerCase().includes('hemmts');

    // Hide Navbar on Troubleshooting Subdomain or specific paths
    const isTroubleshootPage = isTroubleshootHost ||
        pathname?.startsWith('/join') ||
        pathname?.startsWith('/feedback') ||
        pathname?.startsWith('/troubleshoot') ||
        pathname?.includes('/print');

    if (isTroubleshootPage) {
        return null;
    }

    return (
        <nav className="glass shadow-air border-b border-white/20 sticky top-0 z-50">
            <div className="w-full px-2 sm:px-4 lg:px-6">
                <div className="flex justify-between items-center h-20">

                    {/* Left Side: Stacked Logos */}
                    <div className="flex items-center gap-4">
                        <Link href="/" className="flex items-center gap-3 group">
                            {/* Thriveni Logo */}
                            <div className="relative w-24 sm:w-32 h-16 transition-transform group-hover:scale-105">
                                <Image
                                    src="/thriveny_logo.svg"
                                    alt="Thriveni Logo"
                                    fill
                                    className="object-contain"
                                    priority
                                />
                            </div>
                            <div className="h-8 w-[1px] bg-slate-300 mx-2 hidden sm:block"></div>
                            {/* Lloyds Logo */}
                            <div className="relative w-24 sm:w-36 h-10 transition-transform group-hover:scale-105">
                                <Image
                                    src="/LLoyds_logo.svg"
                                    alt="Lloyds Metals Logo"
                                    fill
                                    className="object-contain"
                                    priority
                                    sizes="100px"
                                />
                            </div>
                        </Link>
                    </div>

                    {/* Right Side: Desktop Menu */}
                    <div className="hidden md:flex items-center space-x-6">
                        <NavLink href="/" icon={<HiOutlineHome size={18} />} text="Home" />
                        {userRole === 'ADMIN' && (
                            <RoleDropdown label="Admin" tabs={ADMIN_TABS} theme="indigo" />
                        )}
                        {userRole === 'TRAINER' && (
                            <RoleDropdown label="Trainer" tabs={TRAINER_TABS} theme="emerald" />
                        )}
                        {isLoggedIn && userRole !== 'ADMIN' && userRole !== 'TRAINER' && (
                            <RoleDropdown label="Menu" tabs={getUserTabs(session?.user?.id)} theme="orange" />
                        )}

                        {isLoggedIn ? (
                            <div className="ml-4 pl-4 border-l border-slate-200 flex flex-col items-center">
                                <span className="text-xs font-bold text-slate-700 mb-1">{session?.user?.name || session?.user?.id}</span>
                                <SignOutButton />
                            </div>
                        ) : (
                            <div className="ml-4 pl-4 border-l border-slate-200">
                                <Link
                                    href="/login"
                                    className="px-4 py-2 bg-slate-900 hover:bg-black text-white text-xs font-bold rounded-xl transition-all shadow-sm"
                                >
                                    Sign In
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Mobile Menu Button */}
                    <div className="md:hidden flex items-center">
                        <button
                            onClick={() => setIsOpen(!isOpen)}
                            className="text-slate-600 hover:text-blue-700 p-2 rounded-md focus:outline-none transition-colors"
                        >
                            {isOpen ? <HiOutlineXMark size={28} /> : <HiOutlineBars3 size={28} />}
                        </button>
                    </div>
                </div>
            </div>

            {/* Mobile Dropdown Menu */}
            {isOpen && (
                <div className="md:hidden bg-white border-t border-slate-100 absolute w-full shadow-lg animate-in slide-in-from-top-5">
                    <div className="px-4 pt-2 pb-6 space-y-2">
                        <MobileNavLink href="/" onClick={() => setIsOpen(false)} text="Home" />
                        {userRole === 'ADMIN' && (
                            <MobileRoleMenu label="Admin Menu" tabs={ADMIN_TABS} theme="indigo" closeNav={() => setIsOpen(false)} />
                        )}
                        {userRole === 'TRAINER' && (
                            <MobileRoleMenu label="Trainer Menu" tabs={TRAINER_TABS} theme="emerald" closeNav={() => setIsOpen(false)} />
                        )}
                        {isLoggedIn && userRole !== 'ADMIN' && userRole !== 'TRAINER' && (
                            <MobileRoleMenu label="Quick Links" tabs={getUserTabs(session?.user?.id)} theme="orange" closeNav={() => setIsOpen(false)} />
                        )}

                        {isLoggedIn && (
                            <div className="pt-4 border-t border-slate-100 mt-2 flex flex-col items-center gap-2">
                                <span className="text-sm font-bold text-slate-700">{session?.user?.name}</span>
                                <SignOutButton />
                            </div>
                        )}
                    </div>
                </div>
            )}
        </nav>
    );
}

// Helper Components
function NavLink({ href, icon, text }: { href: string; icon: React.ReactNode; text: string }) {
    return (
        <Link
            href={href}
            className="flex items-center gap-2 text-slate-600 hover:text-blue-700 font-medium text-sm transition-colors py-2 px-3 rounded-lg hover:bg-white/50"
        >
            {icon}
            <span>{text}</span>
        </Link>
    );
}

function MobileNavLink({ href, onClick, text }: { href: string; onClick: () => void; text: string }) {
    return (
        <Link
            href={href}
            onClick={onClick}
            className="block text-lg font-semibold text-slate-800 py-3 px-2 border-b border-slate-50 hover:bg-slate-50 hover:pl-4 transition-all"
        >
            {text}
        </Link>
    );
}

type NavTab = {
    id: string;
    label: string;
    href: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    isExternal?: boolean;
    exactMatch?: boolean;
};

const ADMIN_TABS: NavTab[] = [
    { id: 'planning', label: 'Training Calendar', href: '/admin/tni-dashboard/calendar', icon: HiOutlineCalendarDays },
    { id: 'employee-tni', label: 'Profile & TNI', href: '/admin/employee-tni', icon: HiOutlineClipboardDocumentList },
    { id: 'registration-requests', label: 'Registration Requests', href: '/admin/registration-requests', icon: HiOutlineUserPlus },
    { id: 'sessions', label: 'Training Sessions', href: '/admin/sessions', icon: HiOutlineUsers },
    { id: 'feedback', label: 'Training Feedback', href: '/admin/dashboard', icon: HiOutlineChatBubbleBottomCenterText },
    { id: 'feedback-monitoring', label: 'Feedback Monitoring', href: '/admin/feedback-monitoring', icon: HiOutlineClipboardDocumentList },
    { id: 'cohorts', label: 'Cohort Control Panel', href: '/admin/cohorts', icon: HiOutlineAcademicCap },
    { id: 'reports', label: 'Training Reports / TNI Analytics', href: '/admin/reports', icon: HiOutlineChartBar, exactMatch: true },
    { id: 'workforce-status', label: 'Workforce Training & Deficit Analytics', href: '/admin/reports/workforce-training-status', icon: HiOutlineBuildingOffice2 },
    { id: 'trainer-performance', label: 'Trainer Performance', href: '/admin/reports/trainer-performance', icon: HiOutlineChartBar },
    { id: 'looker', label: 'Data Studio', href: 'https://datastudio.google.com/reporting/1d92cfc8-4daa-4419-9966-4bc9dc0947a5/page/G1izF', icon: SiLooker, isExternal: true },
    { id: 'manager-team', label: 'Manager & Team Management', href: '/admin/reports/manager-team', icon: HiOutlineUsers },
    { id: 'tni', label: 'Master Data', href: '/admin/tni-dashboard', icon: HiOutlineClipboardDocumentList, exactMatch: true },
    { id: 'troubleshooting', label: 'HEMM Troubleshooting', href: '/admin/troubleshooting', icon: HiOutlineWrench },
    { id: 'manuals', label: 'Manuals', href: '/training-manuals', icon: HiOutlineBookOpen },
    { id: 'email', label: 'Bulk Email', href: '/admin/bulk-email', icon: HiOutlinePaperAirplane },
];

const TRAINER_TABS: NavTab[] = [
    { id: 'calendar', label: 'Training Calendar', href: '/calendar', icon: HiOutlineCalendarDays },
    { id: 'employee-tni', label: 'Profile & TNI', href: '/trainer/employee-tni', icon: HiOutlineClipboardDocumentList },
    { id: 'sessions', label: 'Training Sessions', href: '/trainer/sessions', icon: HiOutlineUsers },
    { id: 'feedback', label: 'Training Feedback', href: '/trainer/dashboard', icon: HiOutlineChatBubbleBottomCenterText },
    { id: 'workforce-status', label: 'Workforce Training & Deficit Analytics', href: '/trainer/workforce-training-status', icon: HiOutlineBuildingOffice2 },
    { id: 'reports', label: 'Performance & Impact', href: '/trainer/reports', icon: HiOutlineChartBar },
    { id: 'looker', label: 'Data Studio', href: 'https://lookerstudio.google.com/reporting/de8484cd-fb51-4155-b9d5-1130c3365c4f/page/p_px2aw4z0yd', icon: SiLooker, isExternal: true },
    { id: 'manager-team', label: 'Manager & Team Management', href: '/trainer/manager-team', icon: HiOutlineUsers },
    { id: 'help', label: 'Help Book', href: 'https://drive.google.com/file/d/1zki4mlepeFs7j_KILirR64kNcWkwuMeO/view?usp=drive_link', icon: HiOutlineQuestionMarkCircle, isExternal: true },
];

function getUserTabs(userId?: string): NavTab[] {
    return [
        { id: 'calendar', label: 'Training Calendar', href: '/calendar', icon: HiOutlineCalendarDays },
        { id: 'tni', label: 'My Training Dashboard', href: `/tni/${userId}`, icon: HiOutlineClipboardDocumentList },
        { id: 'troubleshoot', label: 'Troubleshooting Library', href: '/troubleshoot', icon: HiOutlineWrench },
        { id: 'lms', label: 'LMS Portal', href: 'https://academythriveni.com', icon: HiOutlineBookOpen, isExternal: true },
    ];
}

const THEME_STYLES = {
    indigo: {
        button: 'hover:text-indigo-700 hover:bg-indigo-50/50',
        active: 'bg-indigo-50 text-indigo-700 font-bold',
        hover: 'hover:text-indigo-600',
        icon: 'text-indigo-600',
        mobileActive: 'text-indigo-700 font-bold bg-indigo-50/50',
        mobileHover: 'hover:text-indigo-700',
    },
    emerald: {
        button: 'hover:text-emerald-700 hover:bg-emerald-50/50',
        active: 'bg-emerald-50 text-emerald-700 font-bold',
        hover: 'hover:text-emerald-600',
        icon: 'text-emerald-600',
        mobileActive: 'text-emerald-700 font-bold bg-emerald-50/50',
        mobileHover: 'hover:text-emerald-700',
    },
    orange: {
        button: 'hover:text-orange-600 hover:bg-orange-50/50',
        active: 'bg-orange-50 text-orange-700 font-bold',
        hover: 'hover:text-orange-600',
        icon: 'text-orange-600',
        mobileActive: 'text-orange-700 font-bold bg-orange-50/50',
        mobileHover: 'hover:text-orange-700',
    },
} as const;

type RoleTheme = keyof typeof THEME_STYLES;

function isTabActive(tab: NavTab, pathname: string | null): boolean {
    if (!pathname || tab.isExternal) return false;
    if (pathname === tab.href) return true;
    return !tab.exactMatch && pathname.startsWith(tab.href);
}

function RoleDropdown({ label, tabs, theme }: { label: string; tabs: NavTab[]; theme: RoleTheme }) {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const pathname = usePathname();
    const styles = THEME_STYLES[theme];

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`flex items-center gap-2 text-slate-600 ${styles.button} font-medium text-sm transition-colors py-2 px-3 rounded-lg focus:outline-none`}
            >
                <HiOutlineBars3 size={20} />
                <span>{label}</span>
            </button>

            {isOpen && (
                <div className="absolute top-full mt-2 right-0 w-64 max-h-[calc(100vh-7rem)] overflow-y-auto bg-white shadow-xl border border-slate-100 rounded-xl animate-in fade-in slide-in-from-top-2 z-50">
                    <div className="py-2 px-2 space-y-1">
                        {tabs.map(tab => {
                            const isActive = isTabActive(tab, pathname);
                            const className = `flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg transition-colors ${isActive
                                ? styles.active
                                : `text-slate-600 hover:bg-slate-50 ${styles.hover} font-medium`
                                }`;

                            if (tab.isExternal) {
                                return (
                                    <a
                                        key={tab.id}
                                        href={tab.href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => setIsOpen(false)}
                                        className={className}
                                    >
                                        <span className="flex items-center gap-3">
                                            <tab.icon size={18} className="text-slate-400" />
                                            <span className="text-sm">{tab.label}</span>
                                        </span>
                                        <HiOutlineArrowTopRightOnSquare size={14} className="text-slate-400 shrink-0" />
                                    </a>
                                );
                            }

                            return (
                                <Link
                                    key={tab.id}
                                    href={tab.href}
                                    onClick={() => setIsOpen(false)}
                                    className={className}
                                >
                                    <span className="flex items-center gap-3">
                                        <tab.icon size={18} className={isActive ? styles.icon : 'text-slate-400'} />
                                        <span className="text-sm">{tab.label}</span>
                                    </span>
                                </Link>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}

function MobileRoleMenu({ label, tabs, theme, closeNav }: { label: string; tabs: NavTab[]; theme: RoleTheme; closeNav: () => void }) {
    const [isExpanded, setIsExpanded] = useState(false);
    const pathname = usePathname();
    const styles = THEME_STYLES[theme];

    return (
        <div>
            <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="w-full flex items-center justify-between text-lg font-semibold text-slate-800 py-3 px-2 border-b border-slate-50 hover:bg-slate-50 hover:pl-4 transition-all focus:outline-none"
            >
                <div className="flex items-center gap-3">
                    <HiOutlineBars3 size={24} className="text-slate-500" />
                    <span>{label}</span>
                </div>
                <HiOutlineChevronDown size={20} className={`text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
            </button>
            {isExpanded && (
                <div className="bg-slate-50/50 py-2 space-y-1 animate-in slide-in-from-top-2 fade-in duration-200 border-b border-slate-50">
                    {tabs.map(tab => {
                        const isActive = isTabActive(tab, pathname);
                        const className = `flex items-center justify-between gap-3 py-3 px-6 transition-colors ${isActive ? styles.mobileActive : `text-slate-600 ${styles.mobileHover} font-medium`
                            }`;

                        if (tab.isExternal) {
                            return (
                                <a
                                    key={tab.id}
                                    href={tab.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={closeNav}
                                    className={className}
                                >
                                    <span className="flex items-center gap-3">
                                        <tab.icon size={20} className="text-slate-400" />
                                        <span>{tab.label}</span>
                                    </span>
                                    <HiOutlineArrowTopRightOnSquare size={16} className="text-slate-400 shrink-0" />
                                </a>
                            );
                        }

                        return (
                            <Link
                                key={tab.id}
                                href={tab.href}
                                onClick={closeNav}
                                className={className}
                            >
                                <span className="flex items-center gap-3">
                                    <tab.icon size={20} className={isActive ? styles.icon : 'text-slate-400'} />
                                    <span>{tab.label}</span>
                                </span>
                            </Link>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
