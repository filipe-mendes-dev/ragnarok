ALTER TABLE "applicant_profile" ADD COLUMN "first_name" text;--> statement-breakpoint
ALTER TABLE "applicant_profile" ADD COLUMN "last_name" text;--> statement-breakpoint
ALTER TABLE "applicant_profile" ADD CONSTRAINT "applicant_profile_name_parts_valid" CHECK ((
                "applicant_profile"."first_name" IS NULL AND "applicant_profile"."last_name" IS NULL
            ) OR (
                "applicant_profile"."first_name" IS NOT NULL AND "applicant_profile"."first_name" ~ '[^[:space:]]'
                AND "applicant_profile"."last_name" IS NOT NULL AND "applicant_profile"."last_name" ~ '[^[:space:]]'
            ));