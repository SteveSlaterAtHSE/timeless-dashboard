/**
 * Put your custom overrides or transformations here.
 * Changes to this file will NOT be overwritten.
 */
import { z } from "zod/v4";
import { ZSalesRep as ZSalesRep_generated } from "./generated/SalesRep";

export const ZSalesRep = ZSalesRep_generated;

export type TSalesRep = z.infer<typeof ZSalesRep>;
