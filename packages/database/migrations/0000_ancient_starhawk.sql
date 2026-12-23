CREATE TABLE "schema_capabilities" (
	"name" text PRIMARY KEY NOT NULL,
	"installed_at" timestamp with time zone DEFAULT now() NOT NULL
);

--> statement-breakpoint
INSERT INTO schema_capabilities (name) VALUES ('foundation');
