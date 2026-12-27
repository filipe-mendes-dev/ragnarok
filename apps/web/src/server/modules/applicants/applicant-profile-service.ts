import type { ApplicantProfileDetails, ApplicantProfileInput } from "@/shared/applicants";

import { parseSaveApplicantProfileInput } from "./applicant-profile-input";
import type { ApplicantProfileRepository } from "./applicant-profile-repository";

function requireUserId(userId: string): void {
    if (!userId.trim()) throw new Error("Authenticated user ID is required");
}

export function createApplicantProfileService(repository: ApplicantProfileRepository) {
    async function getProfile(userId: string): Promise<ApplicantProfileDetails | null> {
        requireUserId(userId);
        return repository.findForUser(userId);
    }

    async function saveProfile(userId: string, rawInput: unknown): Promise<ApplicantProfileInput> {
        requireUserId(userId);
        const input = parseSaveApplicantProfileInput(rawInput);
        await repository.upsertForUser(userId, input);
        return input;
    }

    return { getProfile, saveProfile };
}
