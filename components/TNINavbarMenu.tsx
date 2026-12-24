'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    HiOutlineBars3,
    HiOutlineXMark,
    HiOutlineHome,
    HiOutlineCalendarDays,
    HiOutlineClipboardDocumentList,
    HiOutlineWrench,
    HiOutlineSquares2X2,
    HiOutlineShieldCheck,
    HiOutlineAcademicCap,
} from 'react-icons/hi2';

interface TNINavbarMenuProps {
    empId: string;
    userName?: string;
    userRole?: string;
}

export default function TNINavbarMenu({ empId, userName, userRole }: TNINavbarMenuProps) {
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const pathname = usePathname();

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                setIsOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, []);

    const navItems = [
        { label: 'Home', href: '/', icon: HiOutlineHome },
        { label: 'Employee Portal', href: '/user-hub/dashboard', icon: HiOutlineSquares2X2 },
        { label: 'Training Calendar', href: '/calendar', icon: HiOutlineCalendarDays },
        { label: 'Training Dashboard', href: `/tni/${empId}`, icon: HiOutlineClipboardDocumentList },
        { label: 'Troubleshooting Library', href: '/troubleshoot', icon: HiOutlineWrench },
    ];

    if (userRole === 'ADMIN') {
        navItems.push({ label: 'Admin Dashboard', href: '/admin', icon: HiOutlineShieldCheck });
    } else if (userRole === 'TRAINER') {
        navItems.push({ label: 'Trainer Dashboard', href: '/trainer', icon: HiOutlineAcademicCap });
    }

    return (
        <div className="flex items-center gap-1.5 md:gap-2 relative" ref={menuRef}>
            {/* Home Icon */}
            <Link
                href="/"
                title="Home"
                aria-label="Home"
                className="p-2 rounded-xl text-slate-600 hover:text-blue-600 hover:bg-slate-100 transition-all duration-200 active:scale-95"
            >
                <HiOutlineHome size={20} />
            </Link>

            {/* Hamburger Icon */}
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-label="Toggle navigation menu"
                aria-expanded={isOpen}
                className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-all duration-200 active:scale-95"
            >
                {isOpen ? <HiOutlineXMark size={22} /> : <HiOutlineBars3 size={22} />}
            </button>

            {/* Dropdown Menu */}
            {isOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50">
                    {userName && (
                        <div className="px-4 py-2 border-b border-slate-100 sm:hidden">
                            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Logged in as</div>
                            <div className="text-sm font-bold text-slate-800 truncate">{userName}</div>
                        </div>
                    )}
                    <div className="py-1">
                        {navItems.map((item) => {
                            const Icon = item.icon;
                            const isActive = pathname === item.href;
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    onClick={() => setIsOpen(false)}
                                    className={`flex items-center gap-3 px-4 py-2.5 text-sm font-semibold transition-colors ${isActive
                                            ? 'bg-blue-50 text-blue-700'
                                            : 'text-slate-700 hover:bg-slate-50 hover:text-blue-600'
                                        }`}
                                >
                                    <Icon size={18} className={isActive ? 'text-blue-600' : 'text-slate-400'} />
                                    <span>{item.label}</span>
                                </Link>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
