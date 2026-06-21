import { DataApi } from "@proofkit/fmdapi";
import { WebViewerAdapter } from "@proofkit/webviewer/adapter";
import { ZSalesRep } from "../SalesRep";

export const client = DataApi({
  adapter: new WebViewerAdapter({ scriptName: "ExecuteDataApi" }),
  layout: "Sales Reps",
  schema: { fieldData: ZSalesRep },
});
