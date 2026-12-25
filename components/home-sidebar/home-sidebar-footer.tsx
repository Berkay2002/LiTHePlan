"use client";

import type { User } from "@supabase/supabase-js";
import { LoaderCircle, LogIn, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { accountsEnabled } from "@/lib/accounts";
import { cn } from "@/lib/utils";
import type { Tables } from "@/types/database";
import { createClient } from "@/utils/supabase/client";

type ProfileSummary = Pick<Tables<"profiles">, "avatar_url" | "username">;

const collapsedFooterButtonClassName =
  "group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:rounded-2xl group-data-[collapsible=icon]:p-0! [&>svg]:size-5";

function FooterShell({
  children,
  isCollapsed,
}: {
  children: ReactNode;
  isCollapsed: boolean;
}) {
  return (
    <SidebarFooter
      className={cn(
        "border-t border-sidebar-border/70 p-3",
        isCollapsed && "px-2"
      )}
    >
      {children}
    </SidebarFooter>
  );
}

function FooterActionMenu({
  children,
  isCollapsed,
}: {
  children: ReactNode;
  isCollapsed: boolean;
}) {
  return (
    <SidebarMenu className={cn(isCollapsed && "items-center gap-2")}>
      {children}
    </SidebarMenu>
  );
}

function LoadingFooter({ isCollapsed }: { isCollapsed: boolean }) {
  return (
    <FooterShell isCollapsed={isCollapsed}>
      <div className="flex flex-col gap-3">
        <FooterActionMenu isCollapsed={isCollapsed}>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className={cn("cursor-pointer", collapsedFooterButtonClassName)}
              size="lg"
              tooltip="Course Profile"
            >
              <Link href="/profile/edit">
                <UserRound />
                {isCollapsed ? null : <span>Course Profile</span>}
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </FooterActionMenu>

        {isCollapsed ? (
          <>
            <div className="border-t border-sidebar-border/60" />
            <div className="flex justify-center py-2">
              <LoaderCircle className="size-5 animate-spin text-sidebar-foreground/75" />
            </div>
          </>
        ) : (
          <div className="flex items-center gap-3 rounded-xl border border-sidebar-border/70 bg-sidebar-accent/35 px-3 py-3 text-sidebar-foreground/75">
            <LoaderCircle className="size-4 animate-spin" />
            <span className="text-sm font-medium">Loading account</span>
          </div>
        )}
      </div>
    </FooterShell>
  );
}

function GuestFooter({ isCollapsed }: { isCollapsed: boolean }) {
  return (
    <FooterShell isCollapsed={isCollapsed}>
      <FooterActionMenu isCollapsed={isCollapsed}>
        {accountsEnabled ? (
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className={collapsedFooterButtonClassName}
              size="lg"
              tooltip="Log in"
            >
              <Link href="/login">
                <LogIn />
                {isCollapsed ? null : <span>Log in</span>}
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ) : null}
        <SidebarMenuItem>
          <SidebarMenuButton
            asChild
            className={collapsedFooterButtonClassName}
            size="lg"
            tooltip="Course Profile"
          >
            <Link href="/profile/edit">
              <UserRound />
              {isCollapsed ? null : <span>Course Profile</span>}
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </FooterActionMenu>
    </FooterShell>
  );
}

function SignedInFooter({
  avatarFallback,
  displayName,
  isCollapsed,
  onSignOut,
  profile,
  secondaryText,
}: {
  avatarFallback: string;
  displayName: string;
  isCollapsed: boolean;
  onSignOut: () => Promise<void>;
  profile: ProfileSummary | null;
  secondaryText: string;
}) {
  return (
    <FooterShell isCollapsed={isCollapsed}>
      <div className="flex flex-col gap-3">
        <FooterActionMenu isCollapsed={isCollapsed}>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className={cn("cursor-pointer", collapsedFooterButtonClassName)}
              size="lg"
              tooltip="Course Profile"
            >
              <Link href="/profile/edit">
                <UserRound />
                {isCollapsed ? null : <span>Course Profile</span>}
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              className={cn("cursor-pointer", collapsedFooterButtonClassName)}
              onClick={onSignOut}
              size="lg"
              tooltip="Sign out"
              type="button"
            >
              <LogOut />
              {isCollapsed ? null : <span>Sign out</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </FooterActionMenu>

        {isCollapsed ? (
          <>
            <div className="border-t border-sidebar-border/60" />
            <div className="flex justify-center py-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Avatar className="size-10 shrink-0 cursor-default">
                    <AvatarImage
                      alt={`${displayName} avatar`}
                      src={profile?.avatar_url ?? undefined}
                    />
                    <AvatarFallback>{avatarFallback}</AvatarFallback>
                  </Avatar>
                </TooltipTrigger>
                <TooltipContent side="right">{displayName}</TooltipContent>
              </Tooltip>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-3 rounded-2xl border border-sidebar-border/70 bg-sidebar-accent/35 px-3 py-3">
            <Avatar className="size-10 shrink-0">
              <AvatarImage
                alt={`${displayName} avatar`}
                src={profile?.avatar_url ?? undefined}
              />
              <AvatarFallback>{avatarFallback}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-sidebar-foreground">
                {displayName}
              </p>
              <p className="truncate text-xs text-sidebar-foreground/65">
                {secondaryText}
              </p>
            </div>
          </div>
        )}
      </div>
    </FooterShell>
  );
}

async function fetchProfileSummary(
  supabase: ReturnType<typeof createClient>,
  userId: string
): Promise<ProfileSummary | null> {
  const { data } = await supabase
    .from("profiles")
    .select("avatar_url, username")
    .eq("id", userId)
    .maybeSingle();

  return data;
}

function useSidebarAccountState() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let isMounted = true;

    const finishLoading = () => {
      if (isMounted) {
        setLoading(false);
      }
    };

    // Timeout fallback: if auth never resolves, show guest state
    const timeout = setTimeout(finishLoading, 5000);

    const loadUser = async () => {
      try {
        const {
          data: { user: currentUser },
        } = await supabase.auth.getUser();
        if (isMounted) {
          setUser(currentUser);
        }
      } catch {
        if (!isMounted) {
          return;
        }

        setUser(null);
        setProfile(null);
      } finally {
        clearTimeout(timeout);
        finishLoading();
      }
    };

    loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (isMounted) {
        setUser(session?.user ?? null);
        finishLoading();
      }
    });

    return () => {
      isMounted = false;
      clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }

    const supabase = createClient();
    let isMounted = true;

    const loadProfile = async () => {
      try {
        const nextProfile = await fetchProfileSummary(supabase, user.id);

        if (isMounted) {
          setProfile(nextProfile);
        }
      } catch {
        if (isMounted) {
          setProfile(null);
        }
      }
    };

    loadProfile();

    return () => {
      isMounted = false;
    };
  }, [user]);

  return {
    loading,
    profile,
    user,
  };
}

export function HomeSidebarFooter() {
  const { isMobile, state } = useSidebar();
  const isCollapsed = state === "collapsed" && !isMobile;
  const { loading, profile, user } = useSidebarAccountState();

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.reload();
  };

  const username = profile?.username?.trim();
  const displayName = username || user?.email || "LiTHePlan";
  const secondaryText = username ? (user?.email ?? "Signed in") : "Signed in";
  const avatarFallback = displayName.charAt(0).toUpperCase() || "L";

  if (loading) {
    return <LoadingFooter isCollapsed={isCollapsed} />;
  }

  if (!user) {
    return <GuestFooter isCollapsed={isCollapsed} />;
  }

  return (
    <SignedInFooter
      avatarFallback={avatarFallback}
      displayName={displayName}
      isCollapsed={isCollapsed}
      onSignOut={handleSignOut}
      profile={profile}
      secondaryText={secondaryText}
    />
  );
}
