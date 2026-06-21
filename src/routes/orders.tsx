import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  OrderDashboardLayout,
} from "@/config/schemas/filemaker/client";

// Hardcoded — statuses never change, eliminates a Data API call on load
const STATUS_MAP: Record<string, string> = {
  "1": "Created",
  "2": "Rep Submitted",
  "3": "Hold",
  "4": "Accepted",
  "5": "In Production",
  "6": "Ready to Ship",
  "7": "Shipped",
  "8": "Invoiced",
  "9": "Cancelled",
};
function callFMScript(scriptName: string, param = "") {
  const fm = (window as any).FileMaker;
  if (!fm) return;
  try { fm.PerformScript(scriptName, param); } catch {}
}

function openOrderInFM(orderNumber: string | number) {
  const fm = (window as any).FileMaker;
  console.log("FileMaker object:", fm);
  console.log("PerformScript fn:", fm?.PerformScript);
  if (!fm) {
    console.warn("FileMaker not available — window.FileMaker is", fm);
    return;
  }
  try {
    console.log("Calling WV Open Order with:", String(orderNumber));
    fm.PerformScript("WV Open Order", String(orderNumber));
    console.log("PerformScript call completed");
  } catch (e) {
    console.error("PerformScript threw:", e);
  }
}

const NAVY = "#1A2B4C";
const GOLD = "#E8A020";
const GRAY_LIGHT = "#F2F4F8";
const GRAY_MID = "#D8DCE3";
const TEXT = "#1f2430";

type SortField = "OrderNumber" | "OrderDate" | "DateShipStart" | "DateShipCancel" | "Subtotal";

const STATUS_COLORS: Record<string, string> = {
  "Created": "#8089A0",
  "Rep Submitted": "#B8860B",
  "Hold": "#E87020",
  "Accepted": "#2E6DA0",
  "In Production": "#2E4D8A",
  "Ready to Ship": "#2E7D32",
  "Shipped": "#555555",
  "Invoiced": "#3A5A3A",
  "Cancelled": "#C0392B",
};

function getStatusColor(name: string): string {
  return STATUS_COLORS[name] ?? "#2E4D8A";
}

function isLate(fkOrderStatus: string | number, dateShipCancel: string): boolean {
  const cancelMs = parseFMDateToMs(String(dateShipCancel));
  if (!cancelMs) return false;
  if ([7, 8, 9].includes(Number(fkOrderStatus))) return false; // Shipped, Invoiced, Cancelled
  return cancelMs < Date.now();
}

function parseFMDateToMs(val: string): number {
  if (!val) return 0;
  const s = val.trim();
  const slash = s.split("/");
  if (slash.length === 3) {
    let year = Number(slash[2]);
    if (!isNaN(year) && year >= 0 && year <= 99) year += 2000;
    const d = new Date(year, Number(slash[0]) - 1, Number(slash[1]));
    if (!isNaN(d.getTime())) return d.getTime();
  }
  return 0;
}

function formatDate(val: string | number): string {
  if (!val) return "—";
  const s = String(val).trim();
  if (!s) return "—";
  // Already MM/DD/YYYY — return as-is
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) return s;
  // Try parsing
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    return d.toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "2-digit" });
  }
  return s || "—";
}

function formatCurrency(val: string | number): string {
  const n = Number(val);
  if (!val || isNaN(n)) return "—";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

const thBase: React.CSSProperties = {
  background: NAVY,
  color: "#fff",
  textAlign: "left",
  padding: "10px",
  fontWeight: 600,
  fontSize: 12.5,
};

const tdBase: React.CSSProperties = {
  padding: "9px 10px",
  borderBottom: `1px solid ${GRAY_MID}`,
};

const selectStyle: React.CSSProperties = {
  padding: "7px 10px",
  border: `1px solid ${GRAY_MID}`,
  borderRadius: 5,
  fontSize: 12,
  background: "#fff",
};

export function OrdersPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [companyFilter, setCompanyFilter] = useState("");
  const [sortField, setSortField] = useState<SortField>("OrderDate");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [showAll, setShowAll] = useState(false);

  const [searchFocused, setSearchFocused] = useState(false);

  const queryClient = useQueryClient();

  // Fast query — active orders only (excludes invoiced & cancelled)
  const activeQ = useQuery({
    queryKey: ["orders-active"],
    queryFn: () => OrderDashboardLayout.findAll({
      query: [
        { fkOrderStatus: "=*" },
        { fkOrderStatus: "8", omit: "true" },
        { fkOrderStatus: "9", omit: "true" },
      ],
      limit: 1000,
    }),
    staleTime: Infinity,
  });

  // Full query — only fetches when showAll is checked; shared with Sales tab cache
  const allQ = useQuery({
    queryKey: ["orders-all"],
    queryFn: () => OrderDashboardLayout.listAll({ limit: 1000 }),
    staleTime: Infinity,
    enabled: showAll,
  });

  // If orders-all is already cached (e.g. user visited Sales first), use it filtered
  const cachedAll = queryClient.getQueryData(["orders-all"]) as typeof allQ.data | undefined;

  const ordersQ = {
    data: showAll
      ? allQ.data
      : activeQ.data
        ?? cachedAll?.filter(r => Number(r.fieldData.fkOrderStatus) !== 8 && Number(r.fieldData.fkOrderStatus) !== 9),
    isLoading: showAll ? allQ.isLoading : activeQ.isLoading && !cachedAll,
    isError: showAll ? allQ.isError : activeQ.isError && !cachedAll,
    error: showAll ? allQ.error : activeQ.error,
  };

  const statusOptions = useMemo(
    () => Object.values(STATUS_MAP).filter(v => showAll || !["Invoiced", "Cancelled"].includes(v)).sort(),
    [showAll]
  );

  const companyOptions = useMemo(
    () =>
      [
        ...new Set(
          (ordersQ.data ?? [])
            .map((r) => r.fieldData.ShipToCompanyName)
            .filter(Boolean)
        ),
      ].sort(),
    [ordersQ.data]
  );

  const sorted = useMemo(() => {
    let rows = ordersQ.data ?? [];

    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter(
        (r) =>
          String(r.fieldData.OrderNumber).toLowerCase().includes(q) ||
          r.fieldData.PONumber.toLowerCase().includes(q)
      );
    }

    if (statusFilter) {
      rows = rows.filter(
        (r) => STATUS_MAP[String(r.fieldData.fkOrderStatus)] === statusFilter
      );
    }

    if (companyFilter) {
      rows = rows.filter((r) => r.fieldData.ShipToCompanyName === companyFilter);
    }

    return [...rows].sort((a, b) => {
      const av = a.fieldData[sortField] ?? "";
      const bv = b.fieldData[sortField] ?? "";
      if (sortField === "Subtotal") {
        return sortDir === "asc" ? Number(av) - Number(bv) : Number(bv) - Number(av);
      }
      if (sortField === "OrderDate" || sortField === "DateShipStart" || sortField === "DateShipCancel") {
        const ad = parseFMDateToMs(String(av));
        const bd = parseFMDateToMs(String(bv));
        return sortDir === "asc" ? ad - bd : bd - ad;
      }
      const as = String(av);
      const bs = String(bv);
      return sortDir === "asc" ? as.localeCompare(bs) : bs.localeCompare(as);
    });
  }, [ordersQ.data, search, statusFilter, companyFilter, STATUS_MAP, sortField, sortDir]);

  const filteredTotal = useMemo(
    () => sorted.reduce((sum, r) => sum + Number(r.fieldData.Subtotal || 0), 0),
    [sorted]
  );

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const SortTh = ({ field, label }: { field: SortField; label: string }) => (
    <th
      onClick={() => toggleSort(field)}
      style={{ ...thBase, cursor: "pointer", userSelect: "none" }}
    >
      {label}{" "}
      <span style={{ fontSize: 10, color: GOLD }}>
        {sortField === field ? (sortDir === "asc" ? "▲" : "▼") : "▲▼"}
      </span>
    </th>
  );

  if (ordersQ.isLoading) {
    return (
      <div style={{ padding: 40, textAlign: "center", color: "#8089A0", fontSize: 14 }}>
        Loading orders…
      </div>
    );
  }

  if (ordersQ.isError) {
    return (
      <div style={{ padding: 40, textAlign: "center", color: "#C0392B", fontSize: 14, fontFamily: "monospace", lineHeight: 1.8 }}>
        <strong>Error loading orders:</strong>
        <br />
        <pre style={{ marginTop: 8, fontSize: 12, textAlign: "left", display: "inline-block" }}>
          {String(ordersQ.error)}
        </pre>
      </div>
    );
  }

  return (
    <div>
      {/* Toolbar */}
      <div
        style={{
          display: "flex",
          gap: 10,
          alignItems: "center",
          marginBottom: 16,
          flexWrap: "wrap",
        }}
      >
        <input
          type="text"
          placeholder="Search Order # or PO #"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          style={{
            ...selectStyle,
            minWidth: 190,
            outline: "none",
            border: `1px solid ${searchFocused ? NAVY : GRAY_MID}`,
            boxShadow: searchFocused ? `0 0 0 2px ${NAVY}33` : "none",
          }}
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={selectStyle}
        >
          <option value="">All Statuses</option>
          {statusOptions.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={companyFilter}
          onChange={(e) => setCompanyFilter(e.target.value)}
          style={{ ...selectStyle, maxWidth: 220 }}
        >
          <option value="">All Customers</option>
          {companyOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: TEXT, cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={showAll}
            onChange={(e) => { setShowAll(e.target.checked); setStatusFilter(""); }}
          />
          Show invoiced &amp; cancelled
        </label>
        <button
          onClick={() => {
            setSearch("");
            setStatusFilter("");
            setCompanyFilter("");
          }}
          style={{
            padding: "7px 14px",
            borderRadius: 5,
            fontSize: 12,
            fontWeight: 600,
            border: `1px solid ${GRAY_MID}`,
            background: "#fff",
            color: TEXT,
            cursor: "pointer",
          }}
        >
          Clear
        </button>
        <div style={{ flex: 1 }} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={() => callFMScript("WV New Order")}
              style={{
                padding: "7px 14px",
                borderRadius: 5,
                fontSize: 12,
                fontWeight: 600,
                border: "none",
                background: GOLD,
                color: "#fff",
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              + New Order
            </button>
            <button
              onClick={() => callFMScript("WV Export Orders", sorted.map(r => r.recordId).join("\r"))}
              style={{
                padding: "7px 14px",
                borderRadius: 5,
                fontSize: 12,
                fontWeight: 600,
                border: `1px solid ${NAVY}`,
                background: "#fff",
                color: NAVY,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              ↓ Export
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead>
            <tr>
              <td colSpan={6} style={{ padding: 0 }} />
              <td style={{ padding: "6px 10px", background: NAVY, color: "#fff", fontWeight: 600, fontSize: 12, borderRadius: "4px 0 0 4px" }}>
                {sorted.length} order{sorted.length !== 1 ? "s" : ""}
              </td>
              <td style={{ padding: "6px 10px", background: NAVY, color: GOLD, fontWeight: 700, fontSize: 12, whiteSpace: "nowrap", borderRadius: "0 4px 4px 0" }}>
                {formatCurrency(filteredTotal)}
              </td>
            </tr>
            <tr>
              <SortTh field="OrderNumber" label="Order #" />
              <th style={thBase}>PO #</th>
              <th style={thBase}>Ship To</th>
              <SortTh field="OrderDate" label="Order Placed" />
              <SortTh field="DateShipStart" label="Start Ship" />
              <SortTh field="DateShipCancel" label="Cancel Date" />
              <th style={thBase}>Status</th>
              <SortTh field="Subtotal" label="Amount ($)" />
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  style={{ padding: 40, textAlign: "center", color: "#8089A0" }}
                >
                  No orders match the current filters.
                </td>
              </tr>
            ) : (
              sorted.map((r, i) => {
                const f = r.fieldData;
                const statusName =
                  STATUS_MAP[String(f.fkOrderStatus)] ?? String(f.fkOrderStatus);
                const statusColor = getStatusColor(statusName);
                const late = isLate(f.fkOrderStatus, String(f.DateShipCancel));
                const bgNormal = i % 2 === 0 ? "#fff" : GRAY_LIGHT;
                const bg = late ? "#FFF0F0" : bgNormal;
                const bgHover = late ? "#FFE0E0" : "#EAF0FB";

                return (
                  <tr
                    key={r.recordId}
                    style={{ background: bg, cursor: "pointer" }}
                    onClick={() => openOrderInFM(f.OrderNumber)}
                    onMouseEnter={(e) => (e.currentTarget.style.background = bgHover)}
                    onMouseLeave={(e) => (e.currentTarget.style.background = bg)}
                  >
                    <td style={{ ...tdBase, fontWeight: 700, borderLeft: late ? "3px solid #C0392B" : "3px solid transparent" }}>
                      {f.OrderNumber}
                    </td>
                    <td style={tdBase}>{f.PONumber || "—"}</td>
                    <td style={tdBase}>{f.ShipToCompanyName || "—"}</td>
                    <td style={tdBase}>{formatDate(f.OrderDate)}</td>
                    <td style={tdBase}>{formatDate(f.DateShipStart)}</td>
                    <td style={tdBase}>
                      {late ? (
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span style={{
                            display: "inline-block",
                            background: "#C0392B",
                            color: "#fff",
                            fontSize: 10,
                            fontWeight: 700,
                            padding: "2px 7px",
                            borderRadius: 10,
                            letterSpacing: 0.5,
                            whiteSpace: "nowrap",
                          }}>
                            ⚠ LATE
                          </span>
                          <span style={{ fontSize: 11, color: "#C0392B" }}>{formatDate(f.DateShipCancel)}</span>
                        </div>
                      ) : formatDate(f.DateShipCancel)}
                    </td>
                    <td style={tdBase}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <span
                          style={{
                            display: "inline-block",
                            padding: "3px 10px",
                            borderRadius: 12,
                            fontSize: 11,
                            fontWeight: 700,
                            color: "#fff",
                            background: statusColor,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {statusName || "—"}
                        </span>
                      </div>
                    </td>
                    <td style={{ ...tdBase, fontWeight: 700, color: late ? "#C0392B" : "inherit" }}>
                      {formatCurrency(f.Subtotal)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
