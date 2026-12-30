CREATE TABLE "billing_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"external_id" text NOT NULL,
	"revision" integer NOT NULL,
	CONSTRAINT "billing_event_external_id_unique" UNIQUE("external_id")
);
--> statement-breakpoint
CREATE TABLE "operations_brief" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"author" text NOT NULL,
	"source" text NOT NULL,
	"summary" text NOT NULL,
	"inputs" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscription" (
	"org_id" uuid PRIMARY KEY NOT NULL,
	"plan" text NOT NULL,
	"status" text NOT NULL,
	"revision" integer NOT NULL,
	"valid_until" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "billing_event" ADD CONSTRAINT "billing_event_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "operations_brief" ADD CONSTRAINT "operations_brief_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE employee ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY scope_org ON employee USING (org_id::text = current_setting('rytmo.org_id',true)) WITH CHECK (org_id::text = current_setting('rytmo.org_id',true));

--> statement-breakpoint
ALTER TABLE contract ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY scope_org ON contract USING (org_id::text = current_setting('rytmo.org_id',true)) WITH CHECK (org_id::text = current_setting('rytmo.org_id',true));

--> statement-breakpoint
ALTER TABLE location ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY scope_org ON location USING (org_id::text = current_setting('rytmo.org_id',true)) WITH CHECK (org_id::text = current_setting('rytmo.org_id',true));

--> statement-breakpoint
ALTER TABLE shift ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY scope_org ON shift USING (org_id::text = current_setting('rytmo.org_id',true)) WITH CHECK (org_id::text = current_setting('rytmo.org_id',true));

--> statement-breakpoint
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY scope_org ON attendance USING (org_id::text = current_setting('rytmo.org_id',true)) WITH CHECK (org_id::text = current_setting('rytmo.org_id',true));

--> statement-breakpoint
ALTER TABLE absence ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY scope_org ON absence USING (org_id::text = current_setting('rytmo.org_id',true)) WITH CHECK (org_id::text = current_setting('rytmo.org_id',true));

--> statement-breakpoint
ALTER TABLE sale ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY scope_org ON sale USING (org_id::text = current_setting('rytmo.org_id',true)) WITH CHECK (org_id::text = current_setting('rytmo.org_id',true));

--> statement-breakpoint
ALTER TABLE scenario ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY scope_org ON scenario USING (org_id::text = current_setting('rytmo.org_id',true)) WITH CHECK (org_id::text = current_setting('rytmo.org_id',true));

--> statement-breakpoint
ALTER TABLE audit_event ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY scope_org ON audit_event USING (org_id::text = current_setting('rytmo.org_id',true)) WITH CHECK (org_id::text = current_setting('rytmo.org_id',true));

--> statement-breakpoint
ALTER TABLE operations_brief ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY scope_org ON operations_brief USING (org_id::text = current_setting('rytmo.org_id',true)) WITH CHECK (org_id::text = current_setting('rytmo.org_id',true));

--> statement-breakpoint
ALTER TABLE subscription ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY scope_org ON subscription USING (org_id::text = current_setting('rytmo.org_id',true)) WITH CHECK (org_id::text = current_setting('rytmo.org_id',true));

--> statement-breakpoint
ALTER TABLE billing_event ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY scope_org ON billing_event USING (org_id::text = current_setting('rytmo.org_id',true)) WITH CHECK (org_id::text = current_setting('rytmo.org_id',true));

--> statement-breakpoint
CREATE UNIQUE INDEX one_open_clock ON attendance (org_id,employee_id) WHERE clock_out IS NULL;
