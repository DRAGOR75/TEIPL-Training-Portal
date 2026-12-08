import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth, signOut } from '@/auth';
import {
    HiOutlineClipboardDocumentList,
    HiOutlineWrench,
    HiOutlineArrowRight,
    HiOutlineCalendar,
    HiOutlineArrowRightOnRectangle
} from 'react-icons/hi2';

export default async function UserHubDashboardPage() {
    const session = await auth();
    const empId = session?.user?.id;

    if (!empId) {
        redirect('/login');
    }

    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-20">
            {/* Header */}
            <div className="bg-white border-b border-slate-200 pt-16 pb-12">
                <div className="container mx-auto px-6 max-w-7xl">
                    <div className="flex flex-col items-start space-y-2 relative">
                        <Link href="/" className="text-xs font-bold text-slate-400 uppercase tracking-widest hover:text-orange-600 transition-colors mb-2 flex items-center gap-1 group">
                            <span className="group-hover:-translate-x-1 transition-transform">←</span> Back to Home
                        </Link>
                        <h1 className="text-4xl md:text-5xl font-black tracking-tighter text-slate-900 uppercase">
                            Employee <span className="text-orange-600">Portal</span>
                        </h1>
                        <p className="text-slate-500 font-medium">Logged in as: <span className="text-slate-800 font-bold">{session.user.name || empId} ({empId})</span></p>

                        <div className="absolute right-0 top-1/2 -translate-y-1/2">
                            <form action={async () => {
                                'use server';
                                await signOut({ redirectTo: '/login' });
                            }}>
                                <button type="submit" className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 text-sm font-bold rounded-xl transition-colors">
                                    <HiOutlineArrowRightOnRectangle size={18} />
                                    <span>Sign Out</span>
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
            </div>

            <div className="container mx-auto px-6 py-12 max-w-7xl">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">

                    {/* Card 1: Training Management - Amber */}
                    <UserCard
                        href={`/tni/${empId}`}
                        title="Profile & TNI"
                        description="Update your Training Need Identification, Nominations and Track your learning journey."
                        icon={<HiOutlineClipboardDocumentList size={32} />}
                        tag="Personal Growth"
                        color="amber"
                    />


                    {/* Card 3: Troubleshooting - Red */}
                    <UserCard
                        href="/troubleshoot"
                        title="Troubleshooting Library"
                        description="Access diagnostic procedures and solutions for machine faults and operational issues."
                        icon={<HiOutlineWrench size={32} />}
                        tag="Support"
                        color="red"
                    />

                    <UserCard
                        href="/calendar"
                        title="Training Calendar"
                        description="View the trainer's master schedule and upcoming training sessions."
                        icon={<HiOutlineCalendar size={32} />}
                        tag="Schedule"
                        color="emerald"
                    />

                </div>

                <div className="mt-20 text-center">
                    <p className="text-slate-400 font-bold text-xs uppercase tracking-[0.25em]">
                        Thriveni Earthmovers &copy; {new Date().getFullYear()}
                    </p>
                </div>
            </div>
        </div>
    );
}

function UserCard({ href, title, description, icon, tag, color }: {
    href: string;
    title: string;
    description: string;
    icon: React.ReactNode;
    tag: string;
    color: 'amber' | 'red' | 'emerald';
}) {
    const colorStyles = {
        amber: 'bg-amber-50 border-amber-100 text-amber-600 hover:border-amber-500 hover:shadow-amber-900/5',
        red: 'bg-red-50 border-red-100 text-red-600 hover:border-red-500 hover:shadow-red-900/5',
        emerald: 'bg-emerald-50 border-emerald-100 text-emerald-600 hover:border-emerald-500 hover:shadow-emerald-900/5',
    };

    return (
        <Link href={href} className={`group ${colorStyles[color]} border rounded-[2.5rem] p-10 transition-all duration-500 hover:shadow-air-lg hover:-translate-y-1 block relative overflow-hidden bg-white`}>
            {/* Themed Background Accent */}
            <div className={`absolute top-0 right-0 w-48 h-48 ${colorStyles[color].split(' ')[0]} rounded-full -mr-24 -mt-24 opacity-40 blur-3xl group-hover:scale-150 transition-transform duration-700`} />

            <div className="relative z-10 flex flex-col h-full">
                <div className="flex items-center justify-between mb-10">
                    <div className="w-16 h-16 rounded-2xl bg-white shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform">
                        {icon}
                    </div>
                    <span className="text-xs font-black uppercase tracking-widest opacity-60">
                        {tag}
                    </span>
                </div>

                <div className="space-y-3 mb-10">
                    <h3 className="text-3xl font-black tracking-tight text-slate-900 group-hover:text-current transition-colors">
                        {title}
                    </h3>
                    <p className="text-slate-500 font-medium leading-relaxed text-base">
                        {description}
                    </p>
                </div>

                <div className="mt-auto flex items-center gap-3 font-bold text-sm uppercase tracking-wider group-hover:gap-4 transition-all pt-8 border-t border-slate-100">
                    <span>Open Hub</span>
                    <HiOutlineArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
                </div>
            </div>
        </Link>
    );
}
