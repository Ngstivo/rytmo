CREATE TYPE "public"."approval" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TABLE "absence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"employee_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"status" "approval" DEFAULT 'pending' NOT NULL,
	CONSTRAINT "absence_dates" CHECK ("absence"."ends_at">"absence"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "attendance" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"employee_id" uuid NOT NULL,
	"clock_in" timestamp with time zone NOT NULL,
	"clock_out" timestamp with time zone,
	"break_minutes" integer DEFAULT 0 NOT NULL,
	"approved" boolean DEFAULT false NOT NULL,
	CONSTRAINT "attendance_org_id_employee_id_clock_in_unique" UNIQUE("org_id","employee_id","clock_in"),
	CONSTRAINT "attendance_dates" CHECK (("attendance"."clock_out" is null and not "attendance"."approved" or "attendance"."clock_out">"attendance"."clock_in") and "attendance"."break_minutes">=0)
);
--> statement-breakpoint
CREATE TABLE "contract" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"employee_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"start" date NOT NULL,
	"end" date,
	"hourly_grosz" integer NOT NULL,
	CONSTRAINT "contract_org_id_employee_id_start_unique" UNIQUE("org_id","employee_id","start"),
	CONSTRAINT "rate_positive" CHECK ("contract"."hourly_grosz">0),
	CONSTRAINT "contract_dates" CHECK ("contract"."end" is null or "contract"."end">="contract"."start")
);
--> statement-breakpoint
CREATE TABLE "employee" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"location_id" uuid NOT NULL,
	"name" text NOT NULL,
	"position" text NOT NULL,
	"email" text NOT NULL,
	"skills" text[] DEFAULT '{}' NOT NULL,
	"user_id" text,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "employee_org_id_id_unique" UNIQUE("org_id","id"),
	CONSTRAINT "employee_org_id_email_unique" UNIQUE("org_id","email"),
	CONSTRAINT "employee_org_id_user_id_unique" UNIQUE("org_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "location" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "location_org_id_id_unique" UNIQUE("org_id","id"),
	CONSTRAINT "location_org_id_name_unique" UNIQUE("org_id","name")
);
--> statement-breakpoint
CREATE TABLE "sale" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"location_id" uuid NOT NULL,
	"external_id" text NOT NULL,
	"sold_at" timestamp with time zone NOT NULL,
	"gross_grosz" integer NOT NULL,
	CONSTRAINT "sale_org_id_location_id_external_id_unique" UNIQUE("org_id","location_id","external_id")
);
--> statement-breakpoint
CREATE TABLE "scenario" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"inputs" jsonb NOT NULL,
	"result" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shift" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"employee_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	CONSTRAINT "shift_dates" CHECK ("shift"."ends_at">"shift"."starts_at")
);
--> statement-breakpoint
ALTER TABLE "absence" ADD CONSTRAINT "absence_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "absence" ADD CONSTRAINT "absence_org_id_employee_id_employee_org_id_id_fk" FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employee"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_org_id_employee_id_employee_org_id_id_fk" FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employee"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract" ADD CONSTRAINT "contract_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract" ADD CONSTRAINT "contract_org_id_employee_id_employee_org_id_id_fk" FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employee"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee" ADD CONSTRAINT "employee_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee" ADD CONSTRAINT "employee_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee" ADD CONSTRAINT "employee_org_id_location_id_location_org_id_id_fk" FOREIGN KEY ("org_id","location_id") REFERENCES "public"."location"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "location" ADD CONSTRAINT "location_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale" ADD CONSTRAINT "sale_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale" ADD CONSTRAINT "sale_org_id_location_id_location_org_id_id_fk" FOREIGN KEY ("org_id","location_id") REFERENCES "public"."location"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scenario" ADD CONSTRAINT "scenario_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift" ADD CONSTRAINT "shift_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift" ADD CONSTRAINT "shift_org_id_employee_id_employee_org_id_id_fk" FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employee"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "absence_org_id_employee_id_starts_at_index" ON "absence" USING btree ("org_id","employee_id","starts_at");--> statement-breakpoint
CREATE INDEX "attendance_org_id_employee_id_clock_in_index" ON "attendance" USING btree ("org_id","employee_id","clock_in");--> statement-breakpoint
CREATE INDEX "sale_org_id_sold_at_index" ON "sale" USING btree ("org_id","sold_at");--> statement-breakpoint
CREATE INDEX "shift_org_id_employee_id_starts_at_index" ON "shift" USING btree ("org_id","employee_id","starts_at");