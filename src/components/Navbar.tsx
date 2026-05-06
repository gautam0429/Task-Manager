import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/src/contexts/AuthContext";
import { useNotifications } from "@/src/hooks/useNotifications";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Bell, LayoutDashboard, FolderKanban, ListChecks, LogOut, User, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDistanceToNow } from "date-fns";

import { ModeToggle } from "./ModeToggle";

const Navbar = () => {
  const { user, logout } = useAuth();
  const { notifications, markAsRead } = useNotifications();
  const location = useLocation();

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const navItems = [
    { label: "Dashboard", href: "/", icon: LayoutDashboard },
    { label: "Projects", href: "/projects", icon: FolderKanban },
    { label: "Workflows", href: "/tasks", icon: ListChecks },
  ];

  if (user?.role === "ADMIN") {
    navItems.push({ label: "Team", href: "/team", icon: Users });
  }

  return (
    <nav className="border-b bg-background/80 backdrop-blur-md sticky top-0 z-50">
      <div className="container mx-auto px-4 md:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2 font-bold text-xl tracking-tight group">
            <div className="w-9 h-9 bg-primary rounded-xl flex items-center justify-center text-primary-foreground shadow-lg shadow-primary/20 transition-transform group-hover:scale-105">
              <ListChecks className="w-5 h-5" />
            </div>
            <span className="hidden sm:inline bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">Task Manager</span>
          </Link>

          <div className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <Link key={item.href} to={item.href}>
                <Button
                  variant={location.pathname === item.href ? "secondary" : "ghost"}
                  className={`gap-2 h-9 rounded-full transition-all duration-200 ${location.pathname === item.href ? "shadow-sm" : ""}`}
                >
                  <item.icon className="w-4 h-4" />
                  <span className="text-sm font-medium">{item.label}</span>
                </Button>
              </Link>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ModeToggle />
          
    <DropdownMenu>
      <DropdownMenuTrigger 
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "relative group rounded-full h-9 w-9 outline-none ring-0 focus-visible:ring-0"
        )}
      >
        <Bell className="w-5 h-5 transition-transform group-hover:rotate-12" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 flex items-center justify-center text-[9px] bg-primary text-primary-foreground rounded-full font-bold ring-2 ring-background animate-pulse">
            {unreadCount}
          </span>
        )}
      </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 rounded-xl mt-1 shadow-2xl border-none ring-1 ring-border/50">
              <div className="p-3 border-b font-bold text-sm flex justify-between items-center bg-muted/30">
                Activity Feed
                <Badge variant="secondary" className="text-[10px] rounded-full h-5 px-2 bg-primary/10 text-primary border-none">
                  {unreadCount} New
                </Badge>
              </div>
              <ScrollArea className="h-[300px]">
                {notifications.length === 0 ? (
                  <div className="p-4 text-center text-sm text-muted-foreground">No notifications</div>
                ) : (
                  notifications.map((n) => (
                    <DropdownMenuItem
                      key={n.id}
                      className={`flex flex-col items-start p-3 gap-1 cursor-pointer ${!n.isRead ? "bg-accent/50" : ""}`}
                      onClick={() => markAsRead(n.id)}
                    >
                      <p className={`text-sm ${!n.isRead ? "font-semibold" : ""}`}>{n.message}</p>
                      <span className="text-[10px] text-muted-foreground">
                        {n.createdAt && formatDistanceToNow(n.createdAt.toDate ? n.createdAt.toDate() : new Date(n.createdAt), { addSuffix: true })}
                      </span>
                    </DropdownMenuItem>
                  ))
                )}
              </ScrollArea>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* User Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2 px-3 h-9 rounded-md hover:bg-accent outline-none">
                <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center border">
                  <User className="w-4 h-4" />
                </div>
                <span className="hidden sm:inline font-medium text-sm">{user?.name}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <div className="p-2 border-b">
                <p className="text-sm font-medium">{user?.name}</p>
                <p className="text-xs text-muted-foreground">{user?.role}</p>
              </div>
              <DropdownMenuItem onClick={logout} className="text-destructive">
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
