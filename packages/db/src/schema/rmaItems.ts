import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { rmas } from "./rmas.js";
import { orderItems } from "./orderItems.js";
import { products } from "./products.js";
import { users } from "./users.js";
import { dispositionEnum, rmaItemReasonEnum } from "./enums.js";

export const rmaItems = pgTable(
  "rma_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    rmaId: uuid("rma_id")
      .notNull()
      .references(() => rmas.id),
    orderItemId: uuid("order_item_id").references(() => orderItems.id),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    quantity: integer("quantity").notNull().default(1),
    reason: rmaItemReasonEnum("reason").notNull(),
    reasonDetail: text("reason_detail"),
    imageUrls: text("image_urls").array().default([]),
    disposition: dispositionEnum("disposition"),
    dispositionAssignedBy: uuid("disposition_assigned_by").references(
      () => users.id,
    ),
    dispositionAssignedAt: timestamp("disposition_assigned_at"),
  },
  (t) => [index("rma_items_rma_idx").on(t.rmaId)],
);
