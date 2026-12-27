import "server-only";

import { database } from "@/server/db/client";

import { createApplicantProfileRepository } from "./applicant-profile-repository";
import { createApplicantProfileService } from "./applicant-profile-service";

export const applicantProfileService = createApplicantProfileService(
    createApplicantProfileRepository(database),
);
