"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";

import { requireCurrentUser } from "@/server/auth/session";
import { applicantProfileService } from "@/server/modules/applicants/applicant-profile-runtime";
import type { ApplicantProfileInput, SaveApplicantProfileActionState } from "@/shared/applicants";

export async function saveApplicantProfileAction(
    _previousState: SaveApplicantProfileActionState,
    formData: FormData,
): Promise<SaveApplicantProfileActionState> {
    const user = await requireCurrentUser();
    let profile: ApplicantProfileInput;
    try {
        profile = await applicantProfileService.saveProfile(user.id, {
            firstName: formData.get("firstName"),
            lastName: formData.get("lastName"),
            applicationEmail: formData.get("applicationEmail"),
            phone: formData.get("phone"),
            githubUrl: formData.get("githubUrl"),
            linkedInUrl: formData.get("linkedInUrl"),
            portfolioUrl: formData.get("portfolioUrl"),
            city: formData.get("city"),
            country: formData.get("country"),
            currentJobTitle: formData.get("currentJobTitle"),
            professionalExperienceMonths: formData.get("professionalExperienceMonths"),
        });
    } catch (error: unknown) {
        return {
            errorMessage: error instanceof ZodError
                ? error.issues[0]?.message ?? "Check your profile details"
                : "Could not save your profile. Please try again.",
            saved: false,
            profile: null,
        };
    }
    revalidatePath("/applicant");
    return { errorMessage: null, saved: true, profile };
}
