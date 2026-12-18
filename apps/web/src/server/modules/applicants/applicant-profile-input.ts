import { z } from "zod";

import type { ApplicantProfileInput } from "@/shared/applicants";

function optionalTextSchema(maximumLength: number) {
    return z.string().trim().max(maximumLength).nullable()
        .transform((value) => value || null);
}

function isOptionalHttpUrl(value: string): boolean {
    if (!value) return true;
    try {
        const url = new URL(value);
        return url.protocol === "https:" || url.protocol === "http:";
    } catch {
        return false;
    }
}

const optionalUrlSchema = z.string().trim().max(2048)
    .refine(isOptionalHttpUrl, "Links must be valid URLs beginning with https:// or http://")
    .nullable().transform((value) => value || null);

function normalizeExperienceMonths(input: unknown): unknown {
    if (typeof input !== "string") return input;
    const value = input.trim();
    if (!value) return null;
    return /^\d+$/.test(value) ? Number(value) : input;
}

const saveApplicantProfileInputSchema = z.object({
    firstName: z.string().trim().min(1, "First name is required").max(200),
    lastName: z.string().trim().min(1, "Last name is required").max(200),
    applicationEmail: z.string().trim().max(254).email("Enter a valid application email"),
    phone: optionalTextSchema(50),
    githubUrl: optionalUrlSchema,
    linkedInUrl: optionalUrlSchema,
    portfolioUrl: optionalUrlSchema,
    city: optionalTextSchema(100),
    country: optionalTextSchema(100),
    currentJobTitle: optionalTextSchema(200),
    professionalExperienceMonths: z.preprocess(
        normalizeExperienceMonths,
        z.number({ error: "Experience must be a whole number of months" })
            .int("Experience must be a whole number of months")
            .min(0, "Experience cannot be negative")
            .max(2_147_483_647, "Experience exceeds the supported range")
            .nullable(),
    ),
}).strict();

export function parseSaveApplicantProfileInput(input: unknown): ApplicantProfileInput {
    return saveApplicantProfileInputSchema.parse(input);
}
