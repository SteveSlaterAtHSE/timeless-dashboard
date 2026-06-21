/**
 * Put your custom overrides or transformations here.
 * Changes to this file will NOT be overwritten.
 */
import { z } from "zod/v4";
import {
  ZORDER_ITEM_PORTAL as ZORDER_ITEM_PORTAL_generated,
  ZVLOrderStatuspkandCodeAndName as ZVLOrderStatuspkandCodeAndName_generated,
  ZOrder as ZOrder_generated,
} from "./generated/Order";
import type { InferZodPortals } from "@proofkit/fmdapi";

export const ZORDER_ITEM_PORTAL = ZORDER_ITEM_PORTAL_generated;

export type TORDER_ITEM_PORTAL = z.infer<typeof ZORDER_ITEM_PORTAL>;

export const ZVLOrderStatuspkandCodeAndName =
  ZVLOrderStatuspkandCodeAndName_generated;

export type TVLOrderStatuspkandCodeAndName = z.infer<
  typeof ZVLOrderStatuspkandCodeAndName
>;

export const ZOrder = ZOrder_generated;

export type TOrder = z.infer<typeof ZOrder>;

export const ZOrderPortals = {
  ORDER_ITEM_PORTAL: ZORDER_ITEM_PORTAL,
};

export type TOrderPortals = InferZodPortals<typeof ZOrderPortals>;
