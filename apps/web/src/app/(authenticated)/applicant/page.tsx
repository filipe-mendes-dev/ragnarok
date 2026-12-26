import { ApplicantProfileForm } from "@/features/applicants/ApplicantProfileForm";
import { requireCurrentUser } from "@/server/auth/session";
import { applicantProfileService } from "@/server/modules/applicants/applicant-profile-runtime";

import { saveApplicantProfileAction } from "./actions";

export default async function ApplicantPage() {
    const user = await requireCurrentUser();
    const savedProfile = await applicantProfileService.getProfile(user.id);
    const initialProfile = savedProfile ?? {
        firstName: "",
        lastName: "",
        applicationEmail: user.email,
        phone: null,
        githubUrl: null,
        linkedInUrl: null,
        portfolioUrl: null,
        city: null,
        country: null,
        currentJobTitle: null,
        professionalExperienceMonths: null,
    };

    return (
        <main className="px-5 py-10 sm:px-8 sm:py-14">
            <section className="mx-auto min-w-0 max-w-3xl" aria-labelledby="applicant-heading">
                <h1 id="applicant-heading" className="text-3xl font-semibold tracking-[-0.03em]">
                    Applicant
                </h1>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    Save the contact details and professional information you use in job applications.
                </p>
                <div className="mt-8 rounded-panel border border-border bg-surface p-5 sm:p-8">
                    <ApplicantProfileForm
                        initialProfile={initialProfile}
                        nameToConfirm={savedProfile?.legacyFullName ?? user.name}
                        action={saveApplicantProfileAction}
                    />
                </div>
            </section>
        </main>
    );
}
