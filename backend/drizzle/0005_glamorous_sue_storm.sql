ALTER TABLE "products" ADD COLUMN "category" varchar(32) DEFAULT 'sneakers' NOT NULL;--> statement-breakpoint
UPDATE "products" SET "category" = 'boots' WHERE "slug" IN ('simien', 'lalibela');--> statement-breakpoint
UPDATE "products" SET "category" = 'sandals' WHERE "slug" IN ('hawassa', 'harar');
