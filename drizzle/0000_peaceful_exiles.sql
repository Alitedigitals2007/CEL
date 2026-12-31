CREATE TYPE "public"."approval_type" AS ENUM('opponent_confirmed', 'auto_deadline', 'admin', 'walkover', 'administrative_draw', 'system');--> statement-breakpoint
CREATE TYPE "public"."bracket_match_status" AS ENUM('pending', 'ready', 'in_progress', 'completed', 'bye');--> statement-breakpoint
CREATE TYPE "public"."complaint_category" AS ENUM('opponent_unresponsive', 'opponent_refused', 'score_disagreement', 'technical_disconnection', 'manipulated_evidence', 'other');--> statement-breakpoint
CREATE TYPE "public"."complaint_status" AS ENUM('open', 'under_review', 'resolved', 'rejected', 'withdrawn');--> statement-breakpoint
CREATE TYPE "public"."draw_status" AS ENUM('draft', 'completed', 'published');--> statement-breakpoint
CREATE TYPE "public"."entry_status" AS ENUM('active', 'withdrawn', 'disqualified');--> statement-breakpoint
CREATE TYPE "public"."fixture_stage" AS ENUM('group', 'knockout');--> statement-breakpoint
CREATE TYPE "public"."fixture_status" AS ENUM('scheduled', 'released', 'awaiting_result', 'result_submitted', 'disputed', 'approved', 'walkover', 'void', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."official_outcome" AS ENUM('normal', 'walkover', 'administrative_draw', 'void', 'admin_decision');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('initialized', 'pending', 'success', 'failed', 'abandoned', 'reversed');--> statement-breakpoint
CREATE TYPE "public"."registration_status" AS ENUM('pending_payment', 'active', 'cancelled', 'withdrawn', 'expired');--> statement-breakpoint
CREATE TYPE "public"."reservation_status" AS ENUM('active', 'converted', 'expired', 'released');--> statement-breakpoint
CREATE TYPE "public"."schedule_version_status" AS ENUM('draft', 'published', 'superseded');--> statement-breakpoint
CREATE TYPE "public"."season_status" AS ENUM('draft', 'setup', 'ready', 'upcoming', 'registration_open', 'registration_closed', 'preparation', 'live', 'completed', 'archived');--> statement-breakpoint
CREATE TYPE "public"."submission_status" AS ENUM('pending', 'confirmed', 'disputed', 'auto_approved', 'admin_approved', 'rejected', 'superseded');--> statement-breakpoint
CREATE TYPE "public"."upload_visibility" AS ENUM('private', 'public');--> statement-breakpoint
CREATE TYPE "public"."withdrawal_status" AS ENUM('requested', 'approved', 'rejected');--> statement-breakpoint
CREATE TABLE "admin_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"admin_id" uuid,
	"season_id" uuid,
	"action" text NOT NULL,
	"entity_type" text,
	"entity_id" text,
	"summary" text NOT NULL,
	"metadata" jsonb,
	"ip" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_role_permissions" (
	"role_id" uuid NOT NULL,
	"permission_id" uuid NOT NULL,
	CONSTRAINT "admin_role_permissions_role_id_permission_id_pk" PRIMARY KEY("role_id","permission_id")
);
--> statement-breakpoint
CREATE TABLE "admin_roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"is_system" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"admin_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"ip" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_user_roles" (
	"admin_id" uuid NOT NULL,
	"role_id" uuid NOT NULL,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_user_roles_admin_id_role_id_pk" PRIMARY KEY("admin_id","role_id")
);
--> statement-breakpoint
CREATE TABLE "admins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"is_super_admin" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"mfa_enabled" boolean DEFAULT false NOT NULL,
	"mfa_secret" text,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "permissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"group_name" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "season_admin_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"admin_id" uuid NOT NULL,
	"role_key" text NOT NULL,
	"assigned_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "season_announcements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"title" text NOT NULL,
	"slug" text,
	"body" text NOT NULL,
	"audience" text DEFAULT 'public' NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"is_pinned" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "season_games" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"game_key" text NOT NULL,
	"name" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"capacity" integer DEFAULT 30 NOT NULL,
	"min_participants" integer DEFAULT 20 NOT NULL,
	"fee_kobo" integer DEFAULT 50000 NOT NULL,
	"match_format" text NOT NULL,
	"scoring_format" text NOT NULL,
	"group_count" integer DEFAULT 4 NOT NULL,
	"group_duration_days" integer DEFAULT 20 NOT NULL,
	"qualification" jsonb DEFAULT '{"mode":"auto"}'::jsonb NOT NULL,
	"knockout" jsonb DEFAULT '{"roundOf16":true,"quarterFinals":true,"semiFinals":true,"thirdPlace":true,"final":true}'::jsonb NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "season_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"key" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"category" text DEFAULT 'general' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "season_settings" (
	"season_id" uuid PRIMARY KEY NOT NULL,
	"settings" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "season_setup_progress" (
	"season_id" uuid PRIMARY KEY NOT NULL,
	"current_step" integer DEFAULT 1 NOT NULL,
	"completed_steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"last_saved_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seasons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"season_number" integer NOT NULL,
	"edition" text,
	"description" text,
	"logo_url" text,
	"banner_url" text,
	"hero_image_url" text,
	"accent_color" text DEFAULT '#3d7bff' NOT NULL,
	"status" "season_status" DEFAULT 'draft' NOT NULL,
	"registration_opens_at" timestamp with time zone,
	"registration_closes_at" timestamp with time zone,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"is_paused" boolean DEFAULT false NOT NULL,
	"paused_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "participant_game_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"registration_id" uuid NOT NULL,
	"participant_id" uuid NOT NULL,
	"game_key" text NOT NULL,
	"gaming_username" text NOT NULL,
	"status" "entry_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "participants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cel_player_id" text NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"whatsapp" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "registrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"participant_id" uuid NOT NULL,
	"status" "registration_status" DEFAULT 'pending_payment' NOT NULL,
	"total_amount_kobo" integer DEFAULT 0 NOT NULL,
	"payment_reference" text,
	"terms_accepted_at" timestamp with time zone,
	"activated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "slot_reservations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"game_key" text NOT NULL,
	"registration_id" uuid NOT NULL,
	"participant_id" uuid NOT NULL,
	"status" "reservation_status" DEFAULT 'active' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_reconciliations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"admin_id" uuid,
	"reference" text,
	"status" text NOT NULL,
	"note" text,
	"amount_difference_kobo" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"registration_id" uuid NOT NULL,
	"participant_id" uuid NOT NULL,
	"reference" text NOT NULL,
	"provider" text DEFAULT 'paystack' NOT NULL,
	"amount_kobo" integer NOT NULL,
	"currency" text DEFAULT 'NGN' NOT NULL,
	"status" "payment_status" DEFAULT 'initialized' NOT NULL,
	"access_code" text,
	"authorization_url" text,
	"channel" text,
	"paid_at" timestamp with time zone,
	"provider_payload" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" text DEFAULT 'paystack' NOT NULL,
	"event_id" text,
	"event_type" text NOT NULL,
	"reference" text,
	"payload" jsonb NOT NULL,
	"signature_valid" boolean DEFAULT false NOT NULL,
	"processed_at" timestamp with time zone,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "background_job_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_key" text NOT NULL,
	"status" text DEFAULT 'running' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"summary" text,
	"error" text,
	"metadata" jsonb
);
--> statement-breakpoint
CREATE TABLE "competition_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "file_upload_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid,
	"key" text NOT NULL,
	"bucket" text,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" bigint NOT NULL,
	"visibility" "upload_visibility" DEFAULT 'private' NOT NULL,
	"uploaded_by_admin_id" uuid,
	"uploaded_by_participant_id" uuid,
	"verified" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "system_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" text NOT NULL,
	"message" text NOT NULL,
	"payload" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bracket_matches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"game_key" text NOT NULL,
	"draw_id" uuid NOT NULL,
	"stage_id" uuid NOT NULL,
	"fixture_id" uuid,
	"bracket_position" integer NOT NULL,
	"home_entry_id" uuid,
	"away_entry_id" uuid,
	"home_source_match_id" uuid,
	"away_source_match_id" uuid,
	"winner_entry_id" uuid,
	"home_score" integer,
	"away_score" integer,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bracket_stages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"game_key" text NOT NULL,
	"draw_id" uuid NOT NULL,
	"name" text NOT NULL,
	"stage_order" integer NOT NULL,
	"start_date" date,
	"end_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "championship_scores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"participant_id" uuid NOT NULL,
	"game_key" text NOT NULL,
	"position" integer NOT NULL,
	"points" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "complaint_evidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"complaint_id" uuid NOT NULL,
	"file_record_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "complaints" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"fixture_id" uuid NOT NULL,
	"result_submission_id" uuid,
	"raised_by_participant_id" uuid NOT NULL,
	"category" "complaint_category" NOT NULL,
	"explanation" text NOT NULL,
	"status" "complaint_status" DEFAULT 'open' NOT NULL,
	"resolution" text,
	"resolved_by_admin_id" uuid,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fixture_releases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"release_date" date NOT NULL,
	"released_at" timestamp with time zone DEFAULT now() NOT NULL,
	"released_by" uuid,
	"fixture_count" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fixture_schedule_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"status" "schedule_version_status" DEFAULT 'draft' NOT NULL,
	"notes" text,
	"created_by" uuid,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fixtures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"game_key" text NOT NULL,
	"stage" "fixture_stage" DEFAULT 'group' NOT NULL,
	"group_id" uuid,
	"schedule_version_id" uuid,
	"bracket_match_id" uuid,
	"round_number" integer DEFAULT 1 NOT NULL,
	"match_number" integer NOT NULL,
	"home_entry_id" uuid,
	"away_entry_id" uuid,
	"home_participant_id" uuid,
	"away_participant_id" uuid,
	"scheduled_date" date NOT NULL,
	"release_at" timestamp with time zone,
	"deadline_at" timestamp with time zone,
	"status" "fixture_status" DEFAULT 'scheduled' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "group_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid NOT NULL,
	"season_id" uuid NOT NULL,
	"entry_id" uuid NOT NULL,
	"participant_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"game_key" text NOT NULL,
	"name" text NOT NULL,
	"slot_index" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "individual_champions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"game_key" text NOT NULL,
	"participant_id" uuid NOT NULL,
	"entry_id" uuid,
	"awarded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "knockout_draws" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"game_key" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"status" "draw_status" DEFAULT 'draft' NOT NULL,
	"bracket_size" integer NOT NULL,
	"participant_count" integer NOT NULL,
	"entropy" text,
	"draw_result" jsonb,
	"conducted_by_admin_id" uuid,
	"conducted_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "official_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"fixture_id" uuid NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"is_current" boolean DEFAULT true NOT NULL,
	"home_score" integer NOT NULL,
	"away_score" integer NOT NULL,
	"home_points" integer DEFAULT 0 NOT NULL,
	"away_points" integer DEFAULT 0 NOT NULL,
	"outcome" "official_outcome" DEFAULT 'normal' NOT NULL,
	"result_submission_id" uuid,
	"approval_type" "approval_type" NOT NULL,
	"approved_by_admin_id" uuid,
	"notes" text,
	"approved_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "overall_leaderboards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"participant_id" uuid NOT NULL,
	"games_entered" integer NOT NULL,
	"total_points" integer NOT NULL,
	"overall_score" integer NOT NULL,
	"rank" integer NOT NULL,
	"eligible" boolean DEFAULT false NOT NULL,
	"calculated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "result_evidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"result_submission_id" uuid NOT NULL,
	"file_record_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "result_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"fixture_id" uuid NOT NULL,
	"submitted_by_participant_id" uuid NOT NULL,
	"home_score" integer NOT NULL,
	"away_score" integer NOT NULL,
	"status" "submission_status" DEFAULT 'pending' NOT NULL,
	"notes" text,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"opponent_responded_at" timestamp with time zone,
	"auto_approve_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "walkover_decisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"fixture_id" uuid NOT NULL,
	"beneficiary_participant_id" uuid NOT NULL,
	"home_score" integer NOT NULL,
	"away_score" integer NOT NULL,
	"reason" text NOT NULL,
	"decision_type" text DEFAULT 'admin' NOT NULL,
	"created_by_admin_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "withdrawals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"participant_id" uuid NOT NULL,
	"registration_id" uuid,
	"game_key" text,
	"reason" text NOT NULL,
	"status" "withdrawal_status" DEFAULT 'requested' NOT NULL,
	"effective_at" timestamp with time zone,
	"decided_by_admin_id" uuid,
	"decision_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "admin_audit_logs" ADD CONSTRAINT "admin_audit_logs_admin_id_admins_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_role_permissions" ADD CONSTRAINT "admin_role_permissions_role_id_admin_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."admin_roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_role_permissions" ADD CONSTRAINT "admin_role_permissions_permission_id_permissions_id_fk" FOREIGN KEY ("permission_id") REFERENCES "public"."permissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_sessions" ADD CONSTRAINT "admin_sessions_admin_id_admins_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."admins"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_user_roles" ADD CONSTRAINT "admin_user_roles_admin_id_admins_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."admins"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_user_roles" ADD CONSTRAINT "admin_user_roles_role_id_admin_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."admin_roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_admin_assignments" ADD CONSTRAINT "season_admin_assignments_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_admin_assignments" ADD CONSTRAINT "season_admin_assignments_admin_id_admins_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."admins"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_admin_assignments" ADD CONSTRAINT "season_admin_assignments_assigned_by_admins_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_announcements" ADD CONSTRAINT "season_announcements_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_announcements" ADD CONSTRAINT "season_announcements_created_by_admins_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_games" ADD CONSTRAINT "season_games_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_rules" ADD CONSTRAINT "season_rules_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_settings" ADD CONSTRAINT "season_settings_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_setup_progress" ADD CONSTRAINT "season_setup_progress_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_created_by_admins_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participant_game_entries" ADD CONSTRAINT "participant_game_entries_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participant_game_entries" ADD CONSTRAINT "participant_game_entries_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participant_game_entries" ADD CONSTRAINT "participant_game_entries_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slot_reservations" ADD CONSTRAINT "slot_reservations_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slot_reservations" ADD CONSTRAINT "slot_reservations_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slot_reservations" ADD CONSTRAINT "slot_reservations_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_reconciliations" ADD CONSTRAINT "payment_reconciliations_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_reconciliations" ADD CONSTRAINT "payment_reconciliations_admin_id_admins_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "file_upload_records" ADD CONSTRAINT "file_upload_records_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "file_upload_records" ADD CONSTRAINT "file_upload_records_uploaded_by_admin_id_admins_id_fk" FOREIGN KEY ("uploaded_by_admin_id") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bracket_matches" ADD CONSTRAINT "bracket_matches_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bracket_matches" ADD CONSTRAINT "bracket_matches_draw_id_knockout_draws_id_fk" FOREIGN KEY ("draw_id") REFERENCES "public"."knockout_draws"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bracket_matches" ADD CONSTRAINT "bracket_matches_stage_id_bracket_stages_id_fk" FOREIGN KEY ("stage_id") REFERENCES "public"."bracket_stages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bracket_matches" ADD CONSTRAINT "bracket_matches_fixture_id_fixtures_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bracket_matches" ADD CONSTRAINT "bracket_matches_home_entry_id_participant_game_entries_id_fk" FOREIGN KEY ("home_entry_id") REFERENCES "public"."participant_game_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bracket_matches" ADD CONSTRAINT "bracket_matches_away_entry_id_participant_game_entries_id_fk" FOREIGN KEY ("away_entry_id") REFERENCES "public"."participant_game_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bracket_matches" ADD CONSTRAINT "bracket_matches_winner_entry_id_participant_game_entries_id_fk" FOREIGN KEY ("winner_entry_id") REFERENCES "public"."participant_game_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bracket_stages" ADD CONSTRAINT "bracket_stages_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bracket_stages" ADD CONSTRAINT "bracket_stages_draw_id_knockout_draws_id_fk" FOREIGN KEY ("draw_id") REFERENCES "public"."knockout_draws"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "championship_scores" ADD CONSTRAINT "championship_scores_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "championship_scores" ADD CONSTRAINT "championship_scores_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "complaint_evidence" ADD CONSTRAINT "complaint_evidence_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "complaint_evidence" ADD CONSTRAINT "complaint_evidence_complaint_id_complaints_id_fk" FOREIGN KEY ("complaint_id") REFERENCES "public"."complaints"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "complaint_evidence" ADD CONSTRAINT "complaint_evidence_file_record_id_file_upload_records_id_fk" FOREIGN KEY ("file_record_id") REFERENCES "public"."file_upload_records"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_fixture_id_fixtures_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_result_submission_id_result_submissions_id_fk" FOREIGN KEY ("result_submission_id") REFERENCES "public"."result_submissions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_raised_by_participant_id_participants_id_fk" FOREIGN KEY ("raised_by_participant_id") REFERENCES "public"."participants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_resolved_by_admin_id_admins_id_fk" FOREIGN KEY ("resolved_by_admin_id") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixture_releases" ADD CONSTRAINT "fixture_releases_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixture_releases" ADD CONSTRAINT "fixture_releases_released_by_admins_id_fk" FOREIGN KEY ("released_by") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixture_schedule_versions" ADD CONSTRAINT "fixture_schedule_versions_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixture_schedule_versions" ADD CONSTRAINT "fixture_schedule_versions_created_by_admins_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_schedule_version_id_fixture_schedule_versions_id_fk" FOREIGN KEY ("schedule_version_id") REFERENCES "public"."fixture_schedule_versions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_home_entry_id_participant_game_entries_id_fk" FOREIGN KEY ("home_entry_id") REFERENCES "public"."participant_game_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_away_entry_id_participant_game_entries_id_fk" FOREIGN KEY ("away_entry_id") REFERENCES "public"."participant_game_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_home_participant_id_participants_id_fk" FOREIGN KEY ("home_participant_id") REFERENCES "public"."participants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_away_participant_id_participants_id_fk" FOREIGN KEY ("away_participant_id") REFERENCES "public"."participants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_members" ADD CONSTRAINT "group_members_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_members" ADD CONSTRAINT "group_members_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_members" ADD CONSTRAINT "group_members_entry_id_participant_game_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."participant_game_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_members" ADD CONSTRAINT "group_members_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "groups" ADD CONSTRAINT "groups_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "individual_champions" ADD CONSTRAINT "individual_champions_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "individual_champions" ADD CONSTRAINT "individual_champions_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "individual_champions" ADD CONSTRAINT "individual_champions_entry_id_participant_game_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."participant_game_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knockout_draws" ADD CONSTRAINT "knockout_draws_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knockout_draws" ADD CONSTRAINT "knockout_draws_conducted_by_admin_id_admins_id_fk" FOREIGN KEY ("conducted_by_admin_id") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "official_results" ADD CONSTRAINT "official_results_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "official_results" ADD CONSTRAINT "official_results_fixture_id_fixtures_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "official_results" ADD CONSTRAINT "official_results_result_submission_id_result_submissions_id_fk" FOREIGN KEY ("result_submission_id") REFERENCES "public"."result_submissions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "official_results" ADD CONSTRAINT "official_results_approved_by_admin_id_admins_id_fk" FOREIGN KEY ("approved_by_admin_id") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "overall_leaderboards" ADD CONSTRAINT "overall_leaderboards_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "overall_leaderboards" ADD CONSTRAINT "overall_leaderboards_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "result_evidence" ADD CONSTRAINT "result_evidence_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "result_evidence" ADD CONSTRAINT "result_evidence_result_submission_id_result_submissions_id_fk" FOREIGN KEY ("result_submission_id") REFERENCES "public"."result_submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "result_evidence" ADD CONSTRAINT "result_evidence_file_record_id_file_upload_records_id_fk" FOREIGN KEY ("file_record_id") REFERENCES "public"."file_upload_records"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "result_submissions" ADD CONSTRAINT "result_submissions_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "result_submissions" ADD CONSTRAINT "result_submissions_fixture_id_fixtures_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "result_submissions" ADD CONSTRAINT "result_submissions_submitted_by_participant_id_participants_id_fk" FOREIGN KEY ("submitted_by_participant_id") REFERENCES "public"."participants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "walkover_decisions" ADD CONSTRAINT "walkover_decisions_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "walkover_decisions" ADD CONSTRAINT "walkover_decisions_fixture_id_fixtures_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "walkover_decisions" ADD CONSTRAINT "walkover_decisions_beneficiary_participant_id_participants_id_fk" FOREIGN KEY ("beneficiary_participant_id") REFERENCES "public"."participants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "walkover_decisions" ADD CONSTRAINT "walkover_decisions_created_by_admin_id_admins_id_fk" FOREIGN KEY ("created_by_admin_id") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_decided_by_admin_id_admins_id_fk" FOREIGN KEY ("decided_by_admin_id") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "admin_audit_logs_admin_idx" ON "admin_audit_logs" USING btree ("admin_id");--> statement-breakpoint
CREATE INDEX "admin_audit_logs_season_idx" ON "admin_audit_logs" USING btree ("season_id");--> statement-breakpoint
CREATE INDEX "admin_audit_logs_created_idx" ON "admin_audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "admin_roles_key_unique" ON "admin_roles" USING btree ("key");--> statement-breakpoint
CREATE UNIQUE INDEX "admin_sessions_token_hash_unique" ON "admin_sessions" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "admin_sessions_admin_idx" ON "admin_sessions" USING btree ("admin_id");--> statement-breakpoint
CREATE UNIQUE INDEX "admins_email_unique" ON "admins" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "permissions_key_unique" ON "permissions" USING btree ("key");--> statement-breakpoint
CREATE UNIQUE INDEX "season_admin_assignments_unique" ON "season_admin_assignments" USING btree ("season_id","admin_id","role_key");--> statement-breakpoint
CREATE INDEX "season_admin_assignments_admin_idx" ON "season_admin_assignments" USING btree ("admin_id");--> statement-breakpoint
CREATE INDEX "season_announcements_season_idx" ON "season_announcements" USING btree ("season_id");--> statement-breakpoint
CREATE INDEX "season_announcements_published_idx" ON "season_announcements" USING btree ("is_published","published_at");--> statement-breakpoint
CREATE UNIQUE INDEX "season_games_season_key_unique" ON "season_games" USING btree ("season_id","game_key");--> statement-breakpoint
CREATE INDEX "season_games_season_idx" ON "season_games" USING btree ("season_id");--> statement-breakpoint
CREATE UNIQUE INDEX "season_rules_season_key_unique" ON "season_rules" USING btree ("season_id","key");--> statement-breakpoint
CREATE UNIQUE INDEX "seasons_slug_unique" ON "seasons" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "seasons_status_idx" ON "seasons" USING btree ("status");--> statement-breakpoint
CREATE INDEX "seasons_number_idx" ON "seasons" USING btree ("season_number");--> statement-breakpoint
CREATE UNIQUE INDEX "participant_game_entries_season_participant_game_unique" ON "participant_game_entries" USING btree ("season_id","participant_id","game_key");--> statement-breakpoint
CREATE UNIQUE INDEX "participant_game_entries_season_game_username_unique" ON "participant_game_entries" USING btree ("season_id","game_key","gaming_username");--> statement-breakpoint
CREATE INDEX "participant_game_entries_season_game_idx" ON "participant_game_entries" USING btree ("season_id","game_key");--> statement-breakpoint
CREATE INDEX "participant_game_entries_registration_idx" ON "participant_game_entries" USING btree ("registration_id");--> statement-breakpoint
CREATE UNIQUE INDEX "participants_cel_player_id_unique" ON "participants" USING btree ("cel_player_id");--> statement-breakpoint
CREATE UNIQUE INDEX "participants_email_unique" ON "participants" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "registrations_season_participant_unique" ON "registrations" USING btree ("season_id","participant_id");--> statement-breakpoint
CREATE INDEX "registrations_season_status_idx" ON "registrations" USING btree ("season_id","status");--> statement-breakpoint
CREATE INDEX "slot_reservations_season_game_status_idx" ON "slot_reservations" USING btree ("season_id","game_key","status");--> statement-breakpoint
CREATE INDEX "slot_reservations_expires_idx" ON "slot_reservations" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "payment_reconciliations_season_idx" ON "payment_reconciliations" USING btree ("season_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_transactions_reference_unique" ON "payment_transactions" USING btree ("reference");--> statement-breakpoint
CREATE INDEX "payment_transactions_registration_idx" ON "payment_transactions" USING btree ("registration_id");--> statement-breakpoint
CREATE INDEX "payment_transactions_season_status_idx" ON "payment_transactions" USING btree ("season_id","status");--> statement-breakpoint
CREATE INDEX "payment_webhook_events_provider_event_idx" ON "payment_webhook_events" USING btree ("provider","event_id");--> statement-breakpoint
CREATE INDEX "payment_webhook_events_reference_idx" ON "payment_webhook_events" USING btree ("reference");--> statement-breakpoint
CREATE INDEX "background_job_runs_job_idx" ON "background_job_runs" USING btree ("job_key","started_at");--> statement-breakpoint
CREATE UNIQUE INDEX "file_upload_records_key_unique" ON "file_upload_records" USING btree ("key");--> statement-breakpoint
CREATE INDEX "file_upload_records_season_idx" ON "file_upload_records" USING btree ("season_id");--> statement-breakpoint
CREATE INDEX "system_events_type_idx" ON "system_events" USING btree ("type","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "bracket_matches_stage_position_unique" ON "bracket_matches" USING btree ("stage_id","bracket_position");--> statement-breakpoint
CREATE INDEX "bracket_matches_season_game_idx" ON "bracket_matches" USING btree ("season_id","game_key");--> statement-breakpoint
CREATE UNIQUE INDEX "bracket_stages_draw_name_unique" ON "bracket_stages" USING btree ("draw_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "championship_scores_season_participant_game_unique" ON "championship_scores" USING btree ("season_id","participant_id","game_key");--> statement-breakpoint
CREATE INDEX "championship_scores_season_idx" ON "championship_scores" USING btree ("season_id");--> statement-breakpoint
CREATE INDEX "complaint_evidence_complaint_idx" ON "complaint_evidence" USING btree ("complaint_id");--> statement-breakpoint
CREATE INDEX "complaints_season_status_idx" ON "complaints" USING btree ("season_id","status");--> statement-breakpoint
CREATE INDEX "complaints_fixture_idx" ON "complaints" USING btree ("fixture_id");--> statement-breakpoint
CREATE UNIQUE INDEX "fixture_releases_season_date_unique" ON "fixture_releases" USING btree ("season_id","release_date");--> statement-breakpoint
CREATE UNIQUE INDEX "fixture_schedule_versions_season_version_unique" ON "fixture_schedule_versions" USING btree ("season_id","version");--> statement-breakpoint
CREATE UNIQUE INDEX "fixtures_game_match_number_version_unique" ON "fixtures" USING btree ("season_id","game_key","schedule_version_id","match_number");--> statement-breakpoint
CREATE INDEX "fixtures_season_date_idx" ON "fixtures" USING btree ("season_id","scheduled_date");--> statement-breakpoint
CREATE INDEX "fixtures_season_status_idx" ON "fixtures" USING btree ("season_id","status");--> statement-breakpoint
CREATE INDEX "fixtures_season_game_idx" ON "fixtures" USING btree ("season_id","game_key");--> statement-breakpoint
CREATE INDEX "fixtures_home_idx" ON "fixtures" USING btree ("home_participant_id");--> statement-breakpoint
CREATE INDEX "fixtures_away_idx" ON "fixtures" USING btree ("away_participant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "group_members_group_entry_unique" ON "group_members" USING btree ("group_id","entry_id");--> statement-breakpoint
CREATE UNIQUE INDEX "group_members_group_participant_unique" ON "group_members" USING btree ("group_id","participant_id");--> statement-breakpoint
CREATE INDEX "group_members_season_idx" ON "group_members" USING btree ("season_id");--> statement-breakpoint
CREATE UNIQUE INDEX "groups_season_game_name_unique" ON "groups" USING btree ("season_id","game_key","name");--> statement-breakpoint
CREATE INDEX "groups_season_game_idx" ON "groups" USING btree ("season_id","game_key");--> statement-breakpoint
CREATE UNIQUE INDEX "individual_champions_season_game_unique" ON "individual_champions" USING btree ("season_id","game_key");--> statement-breakpoint
CREATE UNIQUE INDEX "knockout_draws_season_game_version_unique" ON "knockout_draws" USING btree ("season_id","game_key","version");--> statement-breakpoint
CREATE UNIQUE INDEX "official_results_current_fixture_unique" ON "official_results" USING btree ("fixture_id") WHERE "official_results"."is_current" = true;--> statement-breakpoint
CREATE UNIQUE INDEX "official_results_fixture_version_unique" ON "official_results" USING btree ("fixture_id","version");--> statement-breakpoint
CREATE INDEX "official_results_season_idx" ON "official_results" USING btree ("season_id");--> statement-breakpoint
CREATE UNIQUE INDEX "overall_leaderboards_season_participant_unique" ON "overall_leaderboards" USING btree ("season_id","participant_id");--> statement-breakpoint
CREATE INDEX "overall_leaderboards_season_rank_idx" ON "overall_leaderboards" USING btree ("season_id","rank");--> statement-breakpoint
CREATE INDEX "result_evidence_submission_idx" ON "result_evidence" USING btree ("result_submission_id");--> statement-breakpoint
CREATE INDEX "result_submissions_fixture_status_idx" ON "result_submissions" USING btree ("fixture_id","status");--> statement-breakpoint
CREATE INDEX "result_submissions_season_idx" ON "result_submissions" USING btree ("season_id");--> statement-breakpoint
CREATE INDEX "walkover_decisions_season_idx" ON "walkover_decisions" USING btree ("season_id");--> statement-breakpoint
CREATE INDEX "withdrawals_season_idx" ON "withdrawals" USING btree ("season_id");