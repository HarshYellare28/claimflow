import { Link, useRouterState } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Inbox, Banknote, Building2, Folder, FileWarning, ShieldCheck,
  FileSearch, Sparkles, Sliders,
} from "lucide-react";

type Item = { to: string; label: string; icon: React.ComponentType<{ className?: string }> };
type Section = { label: string; items: Item[] };

const sections: Section[] = [
  {
    label: "Overview",
    items: [{ to: "/", label: "Command Center", icon: LayoutDashboard }],
  },
  {
    label: "Claims Workbench",
    items: [
      { to: "/claims", label: "Scrutiny Queue", icon: FileSearch },
      { to: "/reconciliation", label: "Reconciliation", icon: Inbox },
      { to: "/refunds", label: "Refund Scrutiny", icon: Banknote },
    ],
  },
  {
    label: "AI Engine",
    items: [
      { to: "/rules", label: "Rule Library", icon: Sliders },
      { to: "/intelligence", label: "Doc Intelligence", icon: Sparkles },
    ],
  },
  {
    label: "Investigation",
    items: [
      { to: "/entities", label: "Entity 360", icon: Building2 },
      { to: "/cases", label: "Cases", icon: Folder },
      { to: "/audit", label: "Audit Trail", icon: FileWarning },
    ],
  },
];

export function Sidebar() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <aside className="sticky top-0 z-20 hidden h-screen w-[244px] shrink-0 flex-col self-start border-r border-border/70 bg-sidebar text-sidebar-foreground lg:flex">
      <div className="flex h-14 items-center gap-2 border-b border-border/70 px-4">
        <div className="grid h-8 w-8 place-items-center rounded-md bg-indigo-600 text-white">
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div className="leading-tight">
          <div className="text-[13px] font-semibold tracking-tight">GSTShield</div>
          <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Claims Verification</div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 py-3">
        {sections.map((sec) => (
          <div key={sec.label} className="mb-4">
            <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/80">
              {sec.label}
            </div>
            <ul className="space-y-0.5">
              {sec.items.map((it) => {
                const active = it.to === "/" ? path === "/" : path.startsWith(it.to);
                const Icon = it.icon;
                return (
                  <li key={it.to}>
                    <Link
                      to={it.to}
                      className={cn(
                        "group flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] transition-colors",
                        active
                          ? "bg-indigo-600/10 text-indigo-700 font-medium"
                          : "text-foreground/80 hover:bg-sidebar-accent hover:text-foreground",
                      )}
                    >
                      <Icon className={cn("h-4 w-4", active ? "text-indigo-600" : "text-muted-foreground group-hover:text-foreground")} />
                      <span className="truncate">{it.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-border/70 px-4 py-3 text-[10.5px] text-muted-foreground">
        <div>Demo build · Mock data only</div>
        <div className="mt-0.5 font-mono">v1.0-lean</div>
      </div>
    </aside>
  );
}
