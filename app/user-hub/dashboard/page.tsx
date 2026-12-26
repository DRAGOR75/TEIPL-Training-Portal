import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth, signOut } from '@/auth';
import {
    HiOutlineClipboardDocumentList,
    HiOutlineWrench,
    HiOutlineArrowRight,
    HiOutlineCalendar,
    HiOutlineComputerDesktop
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


                    </div>
                </div>
            </div>

            <div className="container mx-auto px-6 py-12 max-w-7xl">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">

                    <UserCard
                        href="/calendar"
                        title="Training Calendar"
                        description="View the trainer's master schedule and upcoming training sessions."
                        icon={<HiOutlineCalendar size={32} />}
                        tag="Schedule"
                        color="emerald"
                    />


                    <UserCard
                        href={`/tni/${empId}`}
                        title="My Training Dashboard"
                        description="Update your Training Need Identification, Nominations and Track your learning journey."
                        icon={<HiOutlineClipboardDocumentList size={32} />}
                        tag="Personal Growth"
                        color="blue"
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

                    {/* Card 4: LMS Portal - Indigo */}
                    <UserCard
                        href="https://academythriveni.com"
                        title="Self Learning Portal (LMS)"
                        description="Access Self learning courses, learning modules, and assessments on the Thriveni LMS."
                        urlLabel="academythriveni.com"
                        caution="Requires separate login credentials."
                        icon={<HiOutlineComputerDesktop size={32} />}
                        tag="Self-Learning"
                        color="indigo"
                        isExternal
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

function UserCard({ href, title, description, icon, tag, color, isExternal, urlLabel, caution }: {
    href: string;
    title: string;
    description: string;
    icon: React.ReactNode;
    tag: string;
    color: 'blue' | 'red' | 'emerald' | 'indigo';
    isExternal?: boolean;
    urlLabel?: string;
    caution?: string;
}) {
    const colorStyles = {
        blue: 'bg-blue-50 border-blue-100 text-blue-600 hover:border-blue-500 hover:shadow-blue-900/5',
        red: 'bg-red-50 border-red-100 text-red-600 hover:border-red-500 hover:shadow-red-900/5',
        emerald: 'bg-emerald-50 border-emerald-100 text-emerald-600 hover:border-emerald-500 hover:shadow-emerald-900/5',
        indigo: 'bg-indigo-50 border-indigo-100 text-indigo-600 hover:border-indigo-500 hover:shadow-indigo-900/5',
    };

    const cardContent = (
        <>
            {/* Themed Background Accent */}
            <div className={`absolute top-0 right-0 w-48 h-48 ${colorStyles[color].split(' ')[0]} rounded-full -mr-24 -mt-24 opacity-40 blur-3xl group-hover:scale-150 transition-transform duration-700`} />

            <div className="relative z-10 flex flex-col h-full">
                <div className="flex items-center justify-between mb-5 sm:mb-6">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform">
                        {icon}
                    </div>
                    <span className="text-xs font-black uppercase tracking-widest opacity-60">
                        {tag}
                    </span>
                </div>

                <div className="space-y-2 mb-5 sm:mb-6">
                    <h3 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 group-hover:text-current transition-colors">
                        {title}
                    </h3>
                    <p className="text-slate-500 font-medium leading-relaxed text-sm">
                        {description}
                    </p>
                    {urlLabel && (
                        <span className="inline-block text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-lg">
                            {urlLabel}
                        </span>
                    )}
                    {caution && (
                        <p className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 px-2.5 py-1.5 rounded-xl">
                            {caution}
                        </p>
                    )}
                </div>

                <div className="mt-auto flex items-center gap-3 font-bold text-xs sm:text-sm uppercase tracking-wider group-hover:gap-4 transition-all pt-4 sm:pt-5 border-t border-slate-100">
                    <span>{isExternal ? 'Open LMS' : 'Open Hub'}</span>
                    <HiOutlineArrowRight className="w-4 h-4 sm:w-5 sm:h-5 transition-transform group-hover:translate-x-1" />
                </div>
            </div>
        </>
    );

    const cardClassName = `group ${colorStyles[color]} border rounded-3xl p-6 sm:p-7 transition-all duration-500 hover:shadow-air-lg hover:-translate-y-1 block relative overflow-hidden bg-white`;

    if (isExternal) {
        return (
            <a href={href} target="_blank" rel="noopener noreferrer" className={cardClassName}>
                {cardContent}
            </a>
        );
    }

    return (
        <Link href={href} className={cardClassName}>
            {cardContent}
        </Link>
    );
}
