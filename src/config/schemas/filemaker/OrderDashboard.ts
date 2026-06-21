/**
 * Put your custom overrides or transformations here.
 * Changes to this file will NOT be overwritten.
 */
import { z } from "zod/v4";
import {
  ZVLOrderStatuspkandCodeAndName as ZVLOrderStatuspkandCodeAndName_generated,
  ZOrderDashboard as ZOrderDashboard_generated,
} from "./generated/OrderDashboard";

export const ZVLOrderStatuspkandCodeAndName =
  ZVLOrderStatuspkandCodeAndName_generated;

export type TVLOrderStatuspkandCodeAndName = z.infer<
  typeof ZVLOrderStatuspkandCodeAndName
>;

export const ZOrderDashboard = ZOrderDashboard_generated;

export type TOrderDashboard = z.infer<typeof ZOrderDashboard>;
