"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageLayout } from "@/components/layout/PageLayout";
import { ProfileStatsCard } from "@/components/ProfileStatsCard";
import { SimpleTermCard } from "@/components/SimpleTermCard";
import { SharedProfileBanner } from "@/components/shared/AlertBanner";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Card, CardContent } from "@/components/ui/card";
import { useResponsiveSidebar } from "@/hooks/useResponsiveSidebar";
import { withEvaluatedProfileMetadata } from "@/lib/profile-evaluation";
import type { StudentProfile } from "@/types/profile";

const MIN_LOADING_TIME_MS = 400; // Minimum time to show skeleton for UX

type SharedProfilePayload = Omit<
  StudentProfile,
  "created_at" | "updated_at"
> & {
  created_at?: string;
  updated_at?: string;
};

type SharedProfileResponse =
  | SharedProfilePayload
  | { data: SharedProfilePayload };

const DEFAULT_PROFILE_TERMS: SharedProfilePayload["terms"] = {
  7: [],
  8: [],
  9: [],
};

const DEFAULT_PROFILE_METADATA: SharedProfilePayload["metadata"] = {
  total_credits: 0,
  advanced_credits: 0,
  is_valid: false,
};

const NOT_FOUND = "Profile not found";

const getProfileLoadErrorMessage = (status: number) =>
  status === 400 || status === 404 ? NOT_FOUND : "Failed to load profile";

const unwrapSharedProfileResponse = (
  responseData: SharedProfileResponse
): SharedProfilePayload =>
  "data" in responseData ? responseData.data : responseData;

function normalizeSharedProfile(
  profileData: SharedProfilePayload
): StudentProfile {
  return withEvaluatedProfileMetadata({
    ...profileData,
    terms: profileData.terms ?? DEFAULT_PROFILE_TERMS,
    metadata: profileData.metadata ?? DEFAULT_PROFILE_METADATA,
    created_at: profileData.created_at
      ? new Date(profileData.created_at)
      : new Date(),
    updated_at: profileData.updated_at
      ? new Date(profileData.updated_at)
      : new Date(),
  });
}

export default function ProfilePageClient({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { isOpen: sidebarOpen, setIsOpen: setSidebarOpen } =
    useResponsiveSidebar();
  const [profileId, setProfileId] = useState<string>("");
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [showLoading, setShowLoading] = useState(true);
  const [loadingStartTime] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    params.then((p) => setProfileId(p.id));
  }, [params]);

  useEffect(() => {
    const loadProfile = async () => {
      if (!profileId) {
        return;
      }

      try {
        setLoading(true);

        // Fetch the shared profile from Supabase API
        const response = await fetch(`/api/profile/${profileId}`);

        if (!response.ok) {
          setError(getProfileLoadErrorMessage(response.status));
          return;
        }

        const responseData = (await response.json()) as SharedProfileResponse;
        const profileData = unwrapSharedProfileResponse(responseData);

        setProfile(normalizeSharedProfile(profileData));
      } catch (err) {
        setError("Failed to load profile");
        console.error("Error loading profile:", err);
      } finally {
        setLoading(false);
      }
    };

    if (profileId) {
      loadProfile();
    }
  }, [profileId]);

  // Handle minimum loading time for smooth UX
  useEffect(() => {
    if (!loading && showLoading) {
      // Calculate remaining time to show skeleton
      const elapsed = Date.now() - loadingStartTime;
      const remaining = Math.max(0, MIN_LOADING_TIME_MS - elapsed);

      setTimeout(() => {
        setShowLoading(false);
      }, remaining);
    }
  }, [loading, showLoading, loadingStartTime]);

  if (showLoading) {
    return (
      <PageLayout
        onSidebarOpenChange={setSidebarOpen}
        sidebarOpen={sidebarOpen}
      >
        <div className="min-h-screen bg-background">
          <div className="container mx-auto px-4 py-8">
            <div className="flex items-center justify-center min-h-[400px]">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4" />
                <p className="text-muted-foreground">Loading profile...</p>
              </div>
            </div>
          </div>
        </div>
      </PageLayout>
    );
  }

  if (error || !profile) {
    return (
      <PageLayout
        onSidebarOpenChange={setSidebarOpen}
        sidebarOpen={sidebarOpen}
      >
        <div className="min-h-screen bg-background">
          <div className="container mx-auto px-4 py-8">
            <div className="flex items-center justify-center min-h-[400px]">
              <Card className="w-full max-w-md bg-card border-border shadow-lg">
                <CardContent className="pt-6 text-center">
                  <h2 className="text-xl font-semibold text-card-foreground mb-2">
                    {error === NOT_FOUND
                      ? "Profile Not Found"
                      : "This profile can't be opened right now"}
                  </h2>
                  <p className="text-muted-foreground">
                    {error === NOT_FOUND
                      ? "The profile you're looking for doesn't exist or has been removed."
                      : "The saved profiles don't answer. Try the link again in a while."}
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </PageLayout>
    );
  }

  const baseUrl =
    process.env.NEXT_PUBLIC_BASE_URL || "https://litheplan.vercel.app";
  const displayName = profile.name || `Profile ${profileId}`;

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: baseUrl,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: displayName,
        item: `${baseUrl}/profile/${profileId}`,
      },
    ],
  };

  return (
    <PageLayout
      breadcrumbs={
        <div className="container mx-auto px-4 pt-8">
          <Breadcrumb className="mb-6">
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href="/">Home</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{displayName}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      }
      onSidebarOpenChange={setSidebarOpen}
      sidebarOpen={sidebarOpen}
    >
      <script type="application/ld+json">
        {JSON.stringify(breadcrumbSchema)}
      </script>
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 pb-8 space-y-8">
          {/* Shared Profile Header */}
          <SharedProfileBanner />

          {/* Profile Statistics Card */}
          <ProfileStatsCard profile={profile} />

          {/* Term Cards (Read-only) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <SimpleTermCard courses={profile.terms?.[7] || []} termNumber={7} />
            <SimpleTermCard courses={profile.terms?.[8] || []} termNumber={8} />
            <SimpleTermCard courses={profile.terms?.[9] || []} termNumber={9} />
          </div>
        </div>
      </div>
    </PageLayout>
  );
}
