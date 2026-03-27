import { router } from "./trpc.js";
import { rmaRouter } from "./routers/rma.js";
import { warrantyRouter } from "./routers/warranty.js";
import { creditRouter } from "./routers/credit.js";
import { productRouter } from "./routers/product.js";
import { orderRouter } from "./routers/order.js";
import { tenantRouter } from "./routers/tenant.js";

export const appRouter = router({
  rma: rmaRouter,
  warranty: warrantyRouter,
  credit: creditRouter,
  product: productRouter,
  order: orderRouter,
  tenant: tenantRouter,
});

export type AppRouter = typeof appRouter;
