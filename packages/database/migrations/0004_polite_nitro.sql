ALTER TABLE "shift" ADD CONSTRAINT "shift_org_id_id_unique" UNIQUE("org_id","id");
--> statement-breakpoint
CREATE TABLE "unavailable_period" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"employee_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	CONSTRAINT "valid_interval" CHECK ("unavailable_period"."ends_at">"unavailable_period"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "coverage_request" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"shift_id" uuid NOT NULL,
	"from_id" uuid NOT NULL,
	"candidate_id" uuid,
	"status" "approval" DEFAULT 'pending' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "unavailable_period" ADD CONSTRAINT "unavailable_period_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unavailable_period" ADD CONSTRAINT "unavailable_period_org_id_employee_id_employee_org_id_id_fk" FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employee"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coverage_request" ADD CONSTRAINT "coverage_request_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coverage_request" ADD CONSTRAINT "coverage_request_org_id_shift_id_shift_org_id_id_fk" FOREIGN KEY ("org_id","shift_id") REFERENCES "public"."shift"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coverage_request" ADD CONSTRAINT "coverage_request_org_id_from_id_employee_org_id_id_fk" FOREIGN KEY ("org_id","from_id") REFERENCES "public"."employee"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coverage_request" ADD CONSTRAINT "coverage_request_org_id_candidate_id_employee_org_id_id_fk" FOREIGN KEY ("org_id","candidate_id") REFERENCES "public"."employee"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE coverage_request ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY scope_org ON coverage_request USING (org_id::text = current_setting('rytmo.org_id',true)) WITH CHECK (org_id::text = current_setting('rytmo.org_id',true));
--> statement-breakpoint
ALTER TABLE unavailable_period ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY scope_org ON unavailable_period USING (org_id::text = current_setting('rytmo.org_id',true)) WITH CHECK (org_id::text = current_setting('rytmo.org_id',true));
--> statement-breakpoint
CREATE UNIQUE INDEX one_pending_cover ON coverage_request (org_id,shift_id) WHERE status = 'pending';
