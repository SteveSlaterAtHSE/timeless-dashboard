/**
 * Put your custom overrides or transformations here.
 * Changes to this file will NOT be overwritten.
 */
import { z } from "zod/v4";
import { ZOrderStatus as ZOrderStatus_generated } from "./generated/OrderStatus";

export const ZOrderStatus = ZOrderStatus_generated;

export type TOrderStatus = z.infer<typeof ZOrderStatus>;
