import { DataApi } from "@proofkit/fmdapi";
import { WebViewerAdapter } from "@proofkit/webviewer/adapter";
import { ZOrder, ZOrderPortals } from "../Order";

export const client = DataApi({
  adapter: new WebViewerAdapter({ scriptName: "ExecuteDataApi" }),
  layout: "Orders WebD",
  schema: { fieldData: ZOrder, portalData: ZOrderPortals },
});
