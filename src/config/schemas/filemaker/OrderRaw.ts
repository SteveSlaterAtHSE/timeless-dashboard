/**
 * Put your custom overrides or transformations here.
 * Changes to this file will NOT be overwritten.
 */
import { z } from "zod/v4";
import { ZOrderRaw as ZOrderRaw_generated } from "./generated/OrderRaw";

export const ZOrderRaw = ZOrderRaw_generated;

export type TOrderRaw = z.infer<typeof ZOrderRaw>;
