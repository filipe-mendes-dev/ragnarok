import { eq } from "drizzle-orm";

import type { Database } from "@/server/db/client";
import { applicantProfile } from "@/server/db/schema/applicants";
import type { ApplicantProfileDetails, ApplicantProfileInput } from "@/shared/applicants";

const profileFields = {
    legacyFullName: applicantProfile.legacyFullName,
    firstName: applicantProfile.firstName,
    lastName: applicantProfile.lastName,
    applicationEmail: applicantProfile.applicationEmail,
    phone: applicantProfile.phone,
    githubUrl: applicantProfile.githubUrl,
    linkedInUrl: applicantProfile.linkedInUrl,
    portfolioUrl: applicantProfile.portfolioUrl,
    city: applicantProfile.city,
    country: applicantProfile.country,
    currentJobTitle: applicantProfile.currentJobTitle,
    professionalExperienceMonths: applicantProfile.professionalExperienceMonths,
};

export function createApplicantProfileRepository(db: Database) {
    async function findForUser(userId: string): Promise<ApplicantProfileDetails | null> {
        const [profile] = await db.select(profileFields).from(applicantProfile)
            .where(eq(applicantProfile.userId, userId)).limit(1);
        return profile ? {
            ...profile,
            firstName: profile.firstName ?? "",
            lastName: profile.lastName ?? "",
        } : null;
    }

    async function upsertForUser(userId: string, input: ApplicantProfileInput): Promise<void> {
        const values = {
            ...input,
            legacyFullName: `${input.firstName} ${input.lastName}`,
        };
        await db.insert(applicantProfile).values({ ...values, userId })
            .onConflictDoUpdate({ target: applicantProfile.userId, set: values });
    }

    return { findForUser, upsertForUser };
}

export type ApplicantProfileRepository = ReturnType<typeof createApplicantProfileRepository>;
