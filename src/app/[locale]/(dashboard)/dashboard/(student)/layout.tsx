import { Sidebar } from "@/components/layout/sidebar";
import { StudentMobileNav } from "@/components/layout/student-mobile-nav";

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[calc(100vh-4rem)]">
      <aside className="w-64 shrink-0 border-r border-border bg-surface hidden lg:block">
        <Sidebar />
      </aside>
      <div className="flex-1 flex flex-col overflow-auto">
        <StudentMobileNav />
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
