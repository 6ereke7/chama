ALTER TABLE "variants" ADD CONSTRAINT "variants_product_size_colour_unique" UNIQUE("product_id","size","colour");--> statement-breakpoint
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_quantity_positive" CHECK ("cart_items"."quantity" > 0);--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_quantity_positive" CHECK ("order_items"."quantity" > 0);--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_unit_price_nonnegative" CHECK ("order_items"."unit_price" >= 0);--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_amounts_consistent" CHECK (
    "orders"."subtotal" >= 0
    AND "orders"."delivery_fee" >= 0
    AND "orders"."total" = "orders"."subtotal" + "orders"."delivery_fee"
  );--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_status_valid" CHECK ("orders"."status" IN ('pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'expired', 'needs_review'));--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_nonnegative" CHECK ("payments"."amount" >= 0);--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_status_valid" CHECK ("payments"."status" IN ('pending', 'verified', 'failed'));--> statement-breakpoint
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_position_nonnegative" CHECK ("product_images"."position" >= 0);--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_price_positive" CHECK ("products"."price" > 0);--> statement-breakpoint
ALTER TABLE "variants" ADD CONSTRAINT "variants_stock_nonnegative" CHECK ("variants"."stock" >= 0);--> statement-breakpoint
ALTER TABLE "variants" ADD CONSTRAINT "variants_reserved_within_stock" CHECK ("variants"."reserved" >= 0 AND "variants"."reserved" <= "variants"."stock");