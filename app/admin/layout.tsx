export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="flex h-[calc(100vh-80px)] bg-slate-50 overflow-hidden print:block print:h-auto print:overflow-visible print:bg-white">
            <div className="flex-1 overflow-y-auto w-full relative print:overflow-visible print:h-auto">
                {children}
            </div>
        </div>
    );
}
