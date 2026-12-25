// app/profile/[id]/page.tsx

import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileDataSkeleton } from "@/components/profile/ProfileDataSkeleton";
import {
  evaluateProfile,
  withEvaluatedProfileMetadata,
} from "@/lib/profile-evaluation";
import { createClient } from "@/utils/supabase/server";
import ProfilePageClient from "./ProfilePageClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const baseUrl =
    process.env.NEXT_PUBLIC_BASE_URL || "https://litheplan.vercel.app";

  try {
    const { id: profileId } = await params;
    const supabase = await createClient();

    // Fetch profile to generate dynamic metadata
    const { data: profileData, error } = await supabase
      .from("academic_profiles")
      .select("name, profile_data, is_public")
      .eq("id", profileId)
      .single();

    if (error && error.code !== "PGRST116") {
      throw error;
    }

    // If profile not found or not public, return generic metadata with noindex
    if (!profileData?.is_public) {
      return {
        title: "Profile Not Found",
        description: "This profile does not exist or is not publicly shared.",
        robots: {
          index: false,
          follow: false,
        },
      };
    }

    // Calculate course statistics for description
    const profile = withEvaluatedProfileMetadata(profileData.profile_data);
    const evaluation = evaluateProfile(profile);
    const totalCourses = evaluation.totalCourses;
    const totalCredits = evaluation.totalCredits;
    const advancedCredits = evaluation.advancedCredits;

    const description = `View ${profileData.name}'s master's program plan at Linköping University. ${totalCourses} courses totaling ${totalCredits}hp (${advancedCredits}hp advanced level) across terms 7-9. Created using LiTHePlan, an unofficial student tool.`;

    return {
      title: `${profileData.name} - LiU Course Profile`,
      description,
      openGraph: {
        title: `${profileData.name} - LiTHePlan Course Profile`,
        description,
        type: "website",
        images: ["/web-app-manifest-512x512.png"],
        url: `${baseUrl}/profile/${profileId}`,
      },
      twitter: {
        card: "summary",
        title: `${profileData.name} - LiU Course Profile`,
        description,
        images: ["/web-app-manifest-512x512.png"],
      },
      alternates: {
        canonical: `${baseUrl}/profile/${profileId}`,
      },
    };
  } catch (error) {
    console.error("Error generating profile metadata:", error);

    return {
      title: "Profile",
      description:
        "View a student's course profile created with LiTHePlan, an unofficial planning tool for Linköping University students",
      robots: {
        index: false,
        follow: false,
      },
    };
  }
}

export default function ProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Suspense streaming for dynamic profile data
  // Profile data fetched inside ProfilePageClient with user-specific content
  return (
    <Suspense fallback={<ProfileDataSkeleton />}>
      <ProfilePageClient params={params} />
    </Suspense>
  );
}
