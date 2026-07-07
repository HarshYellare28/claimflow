import { useApp } from "@/store/app";
import { users, roleLabels } from "@/mock/users";
import { Search, ShieldAlert } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function Topbar() {
  const userId = useApp((s) => s.currentUserId);
  const setUser = useApp((s) => s.setCurrentUser);
  const user = users.find((u) => u.id === userId)!;

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border/70 bg-background/95 px-4 backdrop-blur">
      <div className="hidden items-center gap-2 lg:flex">
        <ShieldAlert className="h-4 w-4 text-amber-600" />
        <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          Karnataka Commercial Taxes · Demo dataset · No live PII
        </span>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <div className="relative hidden md:block">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            placeholder="Search GSTIN, case, invoice…"
            className="h-9 w-[280px] rounded-md border border-input bg-background pl-8 pr-3 text-[13px] placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-indigo-600/40"
          />
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2 rounded-md border border-input bg-background py-1 pr-2 pl-1 text-left hover:bg-accent">
              <div className="grid h-7 w-7 place-items-center rounded bg-indigo-600 text-[11px] font-semibold text-white">
                {user.initials}
              </div>
              <div className="hidden leading-tight sm:block">
                <div className="text-[12.5px] font-medium">{user.name}</div>
                <div className="text-[10.5px] text-muted-foreground">{roleLabels[user.role]}</div>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel>Switch role / officer</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {users.map((u) => (
              <DropdownMenuItem
                key={u.id}
                onClick={() => setUser(u.id)}
                className="flex flex-col items-start gap-0.5"
              >
                <span className="text-[13px] font-medium">
                  {u.name} {u.id === userId ? <span className="ml-1 text-indigo-600">·active</span> : null}
                </span>
                <span className="text-[11px] text-muted-foreground">{u.designation}</span>
                <span className="text-[10.5px] text-muted-foreground/80">{u.jurisdiction}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
