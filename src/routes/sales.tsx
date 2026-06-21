import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { OrderDashboardLayout } from "@/config/schemas/filemaker/client";

const NAVY = "#1A2B4C";
const BLUE = "#2E4D8A";
const GOLD = "#E8A020";
const GRAY_LIGHT = "#F2F4F8";
const GRAY_MID = "#D8DCE3";

type Preset = "custom" | "this-month" | "this-quarter" | "ytd" | "last-12";

function parseFMDate(val: string | number): Date | null {
  if (!val) return null;
  const s = String(val).trim();
  if (!s) return null;
  // MM/DD/YYYY or MM/DD/YY (US FileMaker format)
  const slash = s.split("/");
  if (slash.length === 3) {
    let year = Number(slash[2]);
    if (!isNaN(year) && year >= 0 && year <= 99) year += 2000; // 2-digit → 21st century
    const d = new Date(year, Number(slash[0]) - 1, Number(slash[1]));
    if (!isNaN(d.getTime())) return d;
  }
  // YYYY-MM-DD (ISO, sometimes returned by FM Data API)
  const dash = s.split("-");
  if (dash.length === 3 && dash[0].length === 4) {
    const d = new Date(Number(dash[0]), Number(dash[1]) - 1, Number(dash[2]));
    if (!isNaN(d.getTime())) return d;
  }
  return null;
}

/** Expand 2-digit year in a typed date string: "4/1/26" → "4/1/2026" */
function normalizeYear(s: string): string {
  const parts = s.trim().split("/");
  if (parts.length === 3) {
    const y = Number(parts[2]);
    if (!isNaN(y) && parts[2].length <= 2 && y >= 0 && y <= 99) {
      return `${parts[0]}/${parts[1]}/${y + 2000}`;
    }
  }
  return s;
}

function fmtDate(d: Date): string {
  return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
}

function getPresetRange(preset: Preset): { start: string; end: string } {
  const now = new Date();
  const today = fmtDate(now);
  if (preset === "this-month") {
    return { start: fmtDate(new Date(now.getFullYear(), now.getMonth(), 1)), end: today };
  }
  if (preset === "this-quarter") {
    const q = Math.floor(now.getMonth() / 3);
    return { start: fmtDate(new Date(now.getFullYear(), q * 3, 1)), end: today };
  }
  if (preset === "ytd") {
    return { start: `1/1/${now.getFullYear()}`, end: today };
  }
  if (preset === "last-12") {
    const s = new Date(now);
    s.setFullYear(s.getFullYear() - 1);
    return { start: fmtDate(s), end: today };
  }
  return { start: "", end: today };
}

function formatCurrency(n: number, compact = false): string {
  if (compact && n >= 1000) {
    return "$" + (n / 1000).toFixed(0) + "K";
  }
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

const inputStyle: React.CSSProperties = {
  padding: "6px 9px",
  border: `1px solid ${GRAY_MID}`,
  borderRadius: 4,
  fontSize: 12,
  minWidth: 130,
  background: "#fff",
};

const thStyle: React.CSSProperties = {
  textAlign: "left",
  padding: "7px 12px",
  fontSize: 12,
  color: "#444",
  fontWeight: 600,
  borderBottom: `1px solid ${GRAY_MID}`,
};

const tdStyle: React.CSSProperties = {
  padding: "7px 12px",
  fontSize: 12,
  borderBottom: `1px solid ${GRAY_MID}`,
};

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <label
        style={{
          fontSize: 10.5,
          fontWeight: 700,
          color: "#5A6378",
          textTransform: "uppercase",
          letterSpacing: "0.4px",
        }}
      >
        {label}
      </label>
      {children}
    </div>
  );
}

export function SalesPage() {
  const initialRange = getPresetRange("ytd");
  const [preset, setPreset] = useState<Preset>("ytd");
  const [startDate, setStartDate] = useState(initialRange.start);
  const [endDate, setEndDate] = useState(initialRange.end);
  const [appliedStart, setAppliedStart] = useState(initialRange.start);
  const [appliedEnd, setAppliedEnd] = useState(initialRange.end);
  const [companyFilter, setCompanyFilter] = useState("");

  const ordersQ = useQuery({
    queryKey: ["orders-all"],
    queryFn: () => OrderDashboardLayout.listAll({ limit: 1000 }),
    staleTime: Infinity,
  });

  const handlePresetChange = (p: Preset) => {
    setPreset(p);
    if (p !== "custom") {
      const { start, end } = getPresetRange(p);
      setStartDate(start);
      setEndDate(end);
      // Auto-apply preset changes immediately
      setAppliedStart(start);
      setAppliedEnd(end);
    }
  };

  const handleApply = () => {
    setAppliedStart(startDate);
    setAppliedEnd(endDate);
  };

  const handleReset = () => {
    const r = getPresetRange("ytd");
    setPreset("ytd");
    setStartDate(r.start);
    setEndDate(r.end);
    setAppliedStart(r.start);
    setAppliedEnd(r.end);
    setCompanyFilter("");
  };

  const filteredOrders = useMemo(() => {
    const orders = ordersQ.data ?? [];
    const start = parseFMDate(appliedStart);
    const end = parseFMDate(appliedEnd);
    // Extend end to end of day
    if (end) end.setHours(23, 59, 59);

    return orders.filter((r) => {
      const d = parseFMDate(r.fieldData.OrderDate);
      if (!d) return false;
      if (start && d < start) return false;
      if (end && d > end) return false;
      if (companyFilter && r.fieldData.ShipToCompanyName !== companyFilter) return false;
      return true;
    });
  }, [ordersQ.data, appliedStart, appliedEnd, companyFilter]);

  const totalSales = useMemo(
    () => filteredOrders.reduce((sum, r) => sum + Number(r.fieldData.Subtotal || 0), 0),
    [filteredOrders]
  );
  const orderCount = filteredOrders.length;
  const avgOrder = orderCount > 0 ? totalSales / orderCount : 0;

  const byCompany = useMemo(() => {
    const map: Record<string, { orders: number; total: number }> = {};
    filteredOrders.forEach((r) => {
      const name = r.fieldData.ShipToCompanyName || r.fieldData.BillToCompanyName || "Unknown";
      if (!map[name]) map[name] = { orders: 0, total: 0 };
      map[name].orders += 1;
      map[name].total += Number(r.fieldData.Subtotal || 0);
    });
    return Object.entries(map)
      .map(([name, v]) => ({
        name,
        ...v,
        pct: totalSales > 0 ? Math.round((v.total / totalSales) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [filteredOrders, totalSales]);

  const topCompany = byCompany[0];

  // Rep name via related field on Orders WebD layout
  const byRep = useMemo(() => {
    const map: Record<string, { orders: number; total: number }> = {};
    filteredOrders.forEach((r) => {
      const name = r.fieldData["order_company_QBLINKTIMELESS~SalesRepListID::qbFullName"];
      if (!name) return;
      if (!map[name]) map[name] = { orders: 0, total: 0 };
      map[name].orders += 1;
      map[name].total += Number(r.fieldData.Subtotal || 0);
    });
    return Object.entries(map)
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.total - a.total);
  }, [filteredOrders]);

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

  const kpiCard: React.CSSProperties = {
    flex: 1,
    minWidth: 150,
    background: "#fff",
    border: `1px solid ${GRAY_MID}`,
    borderLeft: `4px solid ${GOLD}`,
    borderRadius: 6,
    padding: "12px 14px",
  };

  if (ordersQ.isLoading) {
    return (
      <div style={{ padding: 40, textAlign: "center", color: "#8089A0", fontSize: 14 }}>
        Loading additional invoiced records…
      </div>
    );
  }

  return (
    <div>
      {/* Filter bar */}
      <div
        style={{
          display: "flex",
          gap: 14,
          alignItems: "flex-end",
          background: GRAY_LIGHT,
          padding: "14px 16px",
          borderRadius: 6,
          marginBottom: 18,
          flexWrap: "wrap",
        }}
      >
        <FilterField label="Date Range">
          <select
            value={preset}
            onChange={(e) => handlePresetChange(e.target.value as Preset)}
            style={inputStyle}
          >
            <option value="custom">Custom</option>
            <option value="this-month">This Month</option>
            <option value="this-quarter">This Quarter</option>
            <option value="ytd">YTD</option>
            <option value="last-12">Last 12 Months</option>
          </select>
        </FilterField>
        <FilterField label="Start Date">
          <input
            type="text"
            value={startDate}
            placeholder="M/D/YYYY"
            onChange={(e) => {
              setStartDate(e.target.value);
              setPreset("custom");
            }}
            onBlur={(e) => setStartDate(normalizeYear(e.target.value))}
            style={inputStyle}
          />
        </FilterField>
        <FilterField label="End Date">
          <input
            type="text"
            value={endDate}
            placeholder="M/D/YYYY"
            onChange={(e) => {
              setEndDate(e.target.value);
              setPreset("custom");
            }}
            onBlur={(e) => setEndDate(normalizeYear(e.target.value))}
            style={inputStyle}
          />
        </FilterField>
        <FilterField label="Customer">
          <select
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
            style={inputStyle}
          >
            <option value="">All Customers</option>
            {companyOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </FilterField>
        <button
          onClick={handleApply}
          style={{
            padding: "6px 16px",
            background: NAVY,
            color: "#fff",
            border: "none",
            borderRadius: 5,
            fontSize: 12,
            fontWeight: 600,
            cursor: "pointer",
            height: 32,
          }}
        >
          Apply
        </button>
        <button
          onClick={handleReset}
          style={{
            padding: "6px 16px",
            background: "#fff",
            color: "#333",
            border: `1px solid ${GRAY_MID}`,
            borderRadius: 5,
            fontSize: 12,
            fontWeight: 600,
            cursor: "pointer",
            height: 32,
          }}
        >
          Reset
        </button>
      </div>

      {/* KPI cards */}
      <div style={{ display: "flex", gap: 14, marginBottom: 20, flexWrap: "wrap" }}>
        <div style={kpiCard}>
          <div style={{ fontSize: 10.5, color: "#8089A0", fontWeight: 700, textTransform: "uppercase" }}>
            Total Sales
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, color: NAVY, marginTop: 4 }}>
            {formatCurrency(totalSales)}
          </div>
          <div style={{ fontSize: 11, color: "#2E7D32", marginTop: 2 }}>
            {orderCount} order{orderCount !== 1 ? "s" : ""} in range
          </div>
        </div>
        <div style={kpiCard}>
          <div style={{ fontSize: 10.5, color: "#8089A0", fontWeight: 700, textTransform: "uppercase" }}>
            # of Orders
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, color: NAVY, marginTop: 4 }}>
            {orderCount}
          </div>
        </div>
        <div style={kpiCard}>
          <div style={{ fontSize: 10.5, color: "#8089A0", fontWeight: 700, textTransform: "uppercase" }}>
            Avg Order Value
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, color: NAVY, marginTop: 4 }}>
            {formatCurrency(avgOrder)}
          </div>
        </div>
        <div style={kpiCard}>
          <div style={{ fontSize: 10.5, color: "#8089A0", fontWeight: 700, textTransform: "uppercase" }}>
            Top Customer
          </div>
          <div style={{ fontSize: 17, fontWeight: 800, color: NAVY, marginTop: 4, lineHeight: 1.2 }}>
            {topCompany?.name ?? "—"}
          </div>
          {topCompany && (
            <div style={{ fontSize: 11, color: "#2E7D32", marginTop: 2 }}>
              {formatCurrency(topCompany.total)}
            </div>
          )}
        </div>
      </div>

      {/* Tables */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1.3fr 1fr",
          gap: 18,
        }}
      >
        {/* By Company */}
        <div
          style={{
            background: "#fff",
            border: `1px solid ${GRAY_MID}`,
            borderRadius: 6,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              background: BLUE,
              color: "#fff",
              padding: "9px 14px",
              fontSize: 12.5,
              fontWeight: 700,
            }}
          >
            Sales by Customer
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: GRAY_LIGHT }}>
                <th style={thStyle}>Customer</th>
                <th style={thStyle}>Orders</th>
                <th style={thStyle}>Total</th>
                <th style={thStyle}>% of Total</th>
              </tr>
            </thead>
            <tbody>
              {byCompany.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    style={{ ...tdStyle, textAlign: "center", color: "#8089A0", padding: 24 }}
                  >
                    No data for selected range
                  </td>
                </tr>
              ) : (
                byCompany.slice(0, 12).map((c, i) => (
                  <tr key={c.name} style={{ background: i % 2 === 0 ? "#fff" : GRAY_LIGHT }}>
                    <td style={tdStyle}>{c.name}</td>
                    <td style={tdStyle}>{c.orders}</td>
                    <td style={{ ...tdStyle, fontWeight: 700 }}>{formatCurrency(c.total)}</td>
                    <td style={tdStyle}>{c.pct}%</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Sales by Rep */}
        <div
          style={{
            background: "#fff",
            border: `1px solid ${GRAY_MID}`,
            borderRadius: 6,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              background: BLUE,
              color: "#fff",
              padding: "9px 14px",
              fontSize: 12.5,
              fontWeight: 700,
            }}
          >
            Sales by Rep
          </div>
          {byRep.length > 0 ? (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: GRAY_LIGHT }}>
                  <th style={thStyle}>Rep Name</th>
                  <th style={thStyle}>Orders</th>
                  <th style={thStyle}>Total</th>
                </tr>
              </thead>
              <tbody>
                {byRep.map((r, i) => (
                  <tr key={r.name} style={{ background: i % 2 === 0 ? "#fff" : GRAY_LIGHT }}>
                    <td style={tdStyle}>{r.name}</td>
                    <td style={tdStyle}>{r.orders}</td>
                    <td style={{ ...tdStyle, fontWeight: 700 }}>{formatCurrency(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div style={{ padding: "16px", fontSize: 12, color: "#5A6378", lineHeight: 1.8 }}>
              <div style={{ fontWeight: 700, marginBottom: 8, color: NAVY }}>One FileMaker step needed</div>
              <p style={{ margin: "0 0 6px" }}>
                Add this related field to the <strong>Orders WebD</strong> layout:
              </p>
              <code
                style={{
                  display: "block",
                  background: GRAY_LIGHT,
                  padding: "6px 10px",
                  borderRadius: 4,
                  fontSize: 11,
                  wordBreak: "break-all",
                  marginBottom: 10,
                }}
              >
                order_company_QBLINKTIMELESS~SalesRepListID::qbFullName
              </code>
              <p style={{ margin: "0 0 4px" }}>Then re-run:</p>
              <code style={{ background: GRAY_LIGHT, padding: "4px 8px", borderRadius: 4, fontSize: 11 }}>
                pnpm typegen
              </code>
              <p style={{ margin: "10px 0 0", color: "#8089A0", fontSize: 11 }}>
                Sales totals will aggregate automatically once the field is live.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
