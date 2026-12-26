"use client";

import { useActionState, useState } from "react";

import type { ApplicantProfileInput, SaveApplicantProfileActionState } from "@/shared/applicants";

interface ApplicantProfileFormProps {
    initialProfile: ApplicantProfileInput;
    nameToConfirm: string;
    action: (state: SaveApplicantProfileActionState, formData: FormData) => Promise<SaveApplicantProfileActionState>;
}

interface ProfileFormValues extends Omit<ApplicantProfileInput, "professionalExperienceMonths"> {
    professionalExperienceMonths: string;
}

interface ProfileField {
    name: Exclude<keyof ApplicantProfileInput, "professionalExperienceMonths">;
    label: string;
    type: "text" | "email" | "tel" | "url";
    maxLength: number;
    autoComplete?: string;
    required?: boolean;
}

interface ProfileFieldGroup {
    legend: string;
    fields: ProfileField[];
    includeExperience?: boolean;
}

const FIELD_GROUPS: ProfileFieldGroup[] = [
    {
        legend: "Contact details",
        fields: [
            { name: "firstName", label: "First name", type: "text", maxLength: 200, autoComplete: "given-name", required: true },
            { name: "lastName", label: "Last name", type: "text", maxLength: 200, autoComplete: "family-name", required: true },
            { name: "applicationEmail", label: "Application email", type: "email", maxLength: 254, autoComplete: "email", required: true },
            { name: "phone", label: "Phone", type: "tel", maxLength: 50, autoComplete: "tel" },
            { name: "city", label: "City", type: "text", maxLength: 100, autoComplete: "address-level2" },
            { name: "country", label: "Country", type: "text", maxLength: 100, autoComplete: "country-name" },
        ],
    },
    {
        legend: "Links",
        fields: [
            { name: "githubUrl", label: "GitHub URL", type: "url", maxLength: 2048 },
            { name: "linkedInUrl", label: "LinkedIn URL", type: "url", maxLength: 2048 },
            { name: "portfolioUrl", label: "Portfolio URL", type: "url", maxLength: 2048 },
        ],
    },
    {
        legend: "Professional background",
        fields: [
            { name: "currentJobTitle", label: "Current job title", type: "text", maxLength: 200, autoComplete: "organization-title" },
        ],
        includeExperience: true,
    },
];

const INPUT_CLASS = "h-11 min-w-0 w-full rounded-control border border-border bg-surface px-3 text-base transition-colors enabled:hover:border-muted-foreground focus:border-accent disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm";

const INITIAL_STATE: SaveApplicantProfileActionState = { errorMessage: null, saved: false, profile: null };

function toFormValues(profile: ApplicantProfileInput): ProfileFormValues {
    return {
        ...profile,
        professionalExperienceMonths: profile.professionalExperienceMonths?.toString() ?? "",
    };
}

export function ApplicantProfileForm({ initialProfile, nameToConfirm, action }: ApplicantProfileFormProps) {
    const complete = Boolean(initialProfile.firstName && initialProfile.lastName);
    const [savedProfile, setSavedProfile] = useState<ApplicantProfileInput | null>(complete ? initialProfile : null);
    const [isEditing, setIsEditing] = useState(!complete);
    const [showFeedback, setShowFeedback] = useState(false);
    const [values, setValues] = useState<ProfileFormValues>(toFormValues(initialProfile));

    async function submitProfile(previousState: SaveApplicantProfileActionState, formData: FormData): Promise<SaveApplicantProfileActionState> {
        const result = await action(previousState, formData);
        setShowFeedback(true);
        if (result.profile) {
            setSavedProfile(result.profile);
            setValues(toFormValues(result.profile));
            setIsEditing(false);
        }
        return result;
    }

    const [state, formAction, isPending] = useActionState(submitProfile, INITIAL_STATE);

    function updateField(field: keyof ProfileFormValues, value: string): void {
        setValues((current) => ({ ...current, [field]: value }));
        setShowFeedback(false);
    }

    function startEditing(): void {
        setShowFeedback(false);
        setIsEditing(true);
    }

    function cancelEditing(): void {
        if (!savedProfile) return;
        setValues(toFormValues(savedProfile));
        setShowFeedback(false);
        setIsEditing(false);
    }

    if (!isEditing && savedProfile) {
        return (
            <div className="min-w-0 space-y-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-semibold">Your profile</h2>
                    <button
                        className="inline-flex min-h-11 items-center justify-center rounded-control border border-border px-4 text-sm font-semibold hover:bg-surface-muted"
                        onClick={startEditing}
                        type="button"
                    >
                        Edit profile
                    </button>
                </div>
                {FIELD_GROUPS.map((group) => (
                    <section key={group.legend} className="min-w-0">
                        <h3 className="mb-4 font-semibold">{group.legend}</h3>
                        <dl className="grid min-w-0 gap-5 sm:grid-cols-2">
                            {group.fields.map((field) => (
                                <div key={field.name} className="min-w-0">
                                    <dt className="text-sm text-muted-foreground">{field.label}</dt>
                                    <dd className="mt-1 break-words [overflow-wrap:anywhere]">
                                        {savedProfile[field.name] || "Not provided"}
                                    </dd>
                                </div>
                            ))}
                            {group.includeExperience && (
                                <div className="min-w-0">
                                    <dt className="text-sm text-muted-foreground">Professional experience</dt>
                                    <dd className="mt-1">
                                        {savedProfile.professionalExperienceMonths === null
                                            ? "Not provided"
                                            : `${savedProfile.professionalExperienceMonths} months`}
                                    </dd>
                                </div>
                            )}
                        </dl>
                    </section>
                ))}
                <div aria-live="polite">
                    {showFeedback && state.saved && <p role="status" className="text-sm">Profile saved.</p>}
                </div>
            </div>
        );
    }

    return (
        <form action={formAction} aria-busy={isPending} className="min-w-0 space-y-8">
            <p className="text-sm leading-6 text-muted-foreground">
                First name, last name, and application email are required. Other fields are optional.
            </p>
            {!savedProfile && nameToConfirm && (
                <p className="text-sm leading-6 text-muted-foreground">
                    Name on record: {nameToConfirm}. Enter your first name and last name separately to confirm them.
                </p>
            )}
            {FIELD_GROUPS.map((group) => (
                <fieldset key={group.legend} disabled={isPending} className="min-w-0">
                    <legend className="mb-4 text-lg font-semibold">{group.legend}</legend>
                    <div className="grid min-w-0 gap-5 sm:grid-cols-2">
                        {group.fields.map((field) => (
                            <div className="grid min-w-0 gap-1.5" key={field.name}>
                                <label className="text-sm font-medium" htmlFor={`applicant-${field.name}`}>
                                    {field.label}
                                </label>
                                <input
                                    autoComplete={field.autoComplete}
                                    className={INPUT_CLASS}
                                    id={`applicant-${field.name}`}
                                    maxLength={field.maxLength}
                                    name={field.name}
                                    onChange={(event) => updateField(field.name, event.currentTarget.value)}
                                    required={field.required}
                                    type={field.type}
                                    value={values[field.name] ?? ""}
                                />
                            </div>
                        ))}
                        {group.includeExperience && (
                            <div className="grid min-w-0 gap-1.5">
                                <label className="text-sm font-medium" htmlFor="applicant-experience">
                                    Professional experience in months
                                </label>
                                <input
                                    aria-describedby="applicant-experience-help"
                                    className={INPUT_CLASS}
                                    id="applicant-experience"
                                    inputMode="numeric"
                                    max={2_147_483_647}
                                    min={0}
                                    name="professionalExperienceMonths"
                                    onChange={(event) => updateField("professionalExperienceMonths", event.currentTarget.value)}
                                    step={1}
                                    type="number"
                                    value={values.professionalExperienceMonths}
                                />
                                <p id="applicant-experience-help" className="text-xs leading-5 text-muted-foreground">
                                    For example, 54 months is 4 years and 6 months. Leave blank if unknown.
                                </p>
                            </div>
                        )}
                    </div>
                </fieldset>
            ))}
            <div aria-live="polite" className="min-h-6 text-sm">
                {showFeedback && state.errorMessage ? (
                    <p className="text-danger" role="alert">{state.errorMessage}</p>
                ) : null}
            </div>
            <button
                className="inline-flex min-h-11 w-full items-center justify-center rounded-control bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-colors enabled:hover:bg-accent-hover enabled:active:bg-accent-active disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                disabled={isPending}
                type="submit"
            >
                {isPending ? "Saving..." : "Save profile"}
            </button>
            {savedProfile && (
                <button
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-control border border-border px-5 py-2.5 text-sm font-semibold enabled:hover:bg-surface-muted disabled:opacity-60 sm:ml-3 sm:w-auto"
                    disabled={isPending}
                    onClick={cancelEditing}
                    type="button"
                >
                    Cancel
                </button>
            )}
        </form>
    );
}
