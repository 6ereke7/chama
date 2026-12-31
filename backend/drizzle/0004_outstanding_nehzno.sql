CREATE TABLE "webhook_deliveries" (
	"id" serial PRIMARY KEY NOT NULL,
	"body_hash" varchar(64) NOT NULL,
	"received_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "webhook_deliveries_body_hash_unique" UNIQUE("body_hash")
);
--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "chapa_reference" varchar(255);--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "idempotency_key" varchar(255);--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "checkout_url" text;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "currency" varchar(8) DEFAULT 'ETB' NOT NULL;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "chapa_expires_at" timestamp;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_idempotency_key_unique" UNIQUE("idempotency_key");