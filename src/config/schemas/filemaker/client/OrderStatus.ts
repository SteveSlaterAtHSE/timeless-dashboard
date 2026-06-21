import { DataApi } from "@proofkit/fmdapi";
import { WebViewerAdapter } from "@proofkit/webviewer/adapter";
import { ZOrderStatus } from "../OrderStatus";

export const client = DataApi({
  adapter: new WebViewerAdapter({ scriptName: "ExecuteDataApi" }),
  layout: "ORDERSTATUS",
  schema: { fieldData: ZOrderStatus },
});
