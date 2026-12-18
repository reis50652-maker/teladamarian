CREATE TABLE "rooms" (
	"code" text PRIMARY KEY,
	"name" text NOT NULL,
	"locked" boolean DEFAULT false NOT NULL,
	"host_token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "rooms_last_seen_idx" ON "rooms" ("last_seen");