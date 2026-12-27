export interface ApplicantProfileInput {
    firstName: string;
    lastName: string;
    applicationEmail: string;
    phone: string | null;
    githubUrl: string | null;
    linkedInUrl: string | null;
    portfolioUrl: string | null;
    city: string | null;
    country: string | null;
    currentJobTitle: string | null;
    professionalExperienceMonths: number | null;
}

export interface ApplicantProfileDetails extends ApplicantProfileInput {
    legacyFullName: string;
}

export interface SaveApplicantProfileActionState {
    errorMessage: string | null;
    saved: boolean;
    profile: ApplicantProfileInput | null;
}
