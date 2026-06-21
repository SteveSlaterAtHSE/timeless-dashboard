/**
 * Put your custom overrides or transformations here.
 * Changes to this file will NOT be overwritten.
 */
import { z } from "zod/v4";
import { ZCompany as ZCompany_generated } from "./generated/Company";

export const ZCompany = ZCompany_generated;

export type TCompany = z.infer<typeof ZCompany>;
