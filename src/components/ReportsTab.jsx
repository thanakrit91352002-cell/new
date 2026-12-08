import { useMemo, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, CartesianGrid, Legend,
} from "recharts";
import { CalendarDays, TrendingUp, TrendingDown, Wallet, Users, BarChart3 } from "lucide-react";
import { ORDER_TYPES } from "../constants.js";
import { fmtMoney } from "../utils.js";
import EmptyState from "./EmptyState.jsx";
import SubHeader from "./SubHeader.jsx";

const PIE_COLORS = ["#ffcb05", "#4d68e0", "#33c481", "#ff5470", "#a78bfa", "#38bdf8"];
const MONTHS_TH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const today = new Date();
const currentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;

const orderPaidAmount = (order) => order.paymentStatus === "paid"
  ? Number(order.price || 0)
  : order.paymentStatus === "partial" ? Number(order.paidAmount || 0) : 0;
const dateKey = (value) => typeof value === "string" ? value.slice(0, 10) : "";
const money = (value) => `฿${fmtMoney(value)}`;

export default function ReportsTab({ data, custName, accName, back }) {
  const [mode, setMode] = useState("month");
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear, setSelectedYear] = useState(String(today.getFullYear()));

  const allDates = useMemo(() => [
    ...(data.orders || []).map(o => dateKey(o.paidDate || o.createdAt)),
    ...(data.manualTx || []).map(t => dateKey(t.date)),
    ...(data.investmentHistory || []).map(h => dateKey(h.date)),
  ].filter(Boolean), [data]);
  const years = useMemo(() => {
    const found = [...new Set([...allDates.map(d => d.slice(0, 4)), String(today.getFullYear())])];
    return found.sort((a, b) => Number(b) - Number(a));
  }, [allDates]);

  const report = useMemo(() => {
    const matches = (date) => mode === "month" ? date.startsWith(selectedMonth) : date.startsWith(selectedYear);
    const buckets = {};
    const add = (date, type, amount) => {
      const keyDate = dateKey(date);
      if (!keyDate || !matches(keyDate)) return;
      const key = mode === "month" ? keyDate.slice(8, 10) : keyDate.slice(5, 7);
      if (!buckets[key]) buckets[key] = { key, income: 0, expense: 0 };
      buckets[key][type] += Number(amount) || 0;
    };

    const orders = (data.orders || []).filter(o => !o.cancelled && orderPaidAmount(o) > 0 && matches(dateKey(o.paidDate || o.createdAt)));
    orders.forEach(o => add(o.paidDate || o.createdAt, "income", orderPaidAmount(o)));
    (data.manualTx || []).forEach(t => {
      if (t.type === "income" || t.type === "expense") add(t.date, t.type, t.amount);
    });
    (data.investmentHistory || []).forEach(h => add(h.date, "expense", h.amount));

    const hasData = Object.values(buckets).some(item => item.income !== 0 || item.expense !== 0);
    const periodKeys = mode === "month"
      ? Array.from({ length: new Date(Number(selectedMonth.slice(0, 4)), Number(selectedMonth.slice(5, 7)), 0).getDate() }, (_, i) => String(i + 1).padStart(2, "0"))
      : Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
    const chartData = periodKeys.map(key => buckets[key] || { key, income: 0, expense: 0 }).map(item => ({
      ...item,
      label: mode === "month" ? `${Number(item.key)}` : MONTHS_TH[Number(item.key) - 1],
    }));
    const income = chartData.reduce((sum, item) => sum + item.income, 0);
    const expense = chartData.reduce((sum, item) => sum + item.expense, 0);

    const byAccount = {};
    orders.filter(o => o.sourceAccountId).forEach(o => {
      const name = accName(o.sourceAccountId) || "ไม่ระบุไอดี";
      byAccount[name] = (byAccount[name] || 0) + orderPaidAmount(o);
    });
    const byType = {};
    orders.forEach(o => {
      const label = ORDER_TYPES[o.type]?.short || "อื่น ๆ";
      byType[label] = (byType[label] || 0) + orderPaidAmount(o);
    });
    const byCustomer = {};
    orders.forEach(o => {
      const id = o.customerId || "unknown";
      byCustomer[id] = (byCustomer[id] || 0) + orderPaidAmount(o);
    });

    return {
      chartData, hasData, income, expense, profit: income - expense,
      incomeByAccount: Object.entries(byAccount).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
      incomeByType: Object.entries(byType).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
      topCustomers: Object.entries(byCustomer).map(([id, amount]) => ({ name: custName(id) || "ลูกค้าทั่วไป", amount })).sort((a, b) => b.amount - a.amount).slice(0, 5),
      orderCount: orders.length,
    };
  }, [data, mode, selectedMonth, selectedYear, accName, custName]);

  const periodLabel = mode === "month"
    ? new Intl.DateTimeFormat("th-TH", { month: "long", year: "numeric" }).format(new Date(`${selectedMonth}-01T00:00:00`))
    : `ปี ${Number(selectedYear) + 543}`;
  const selectStyle = { background: "var(--surface2)", color: "var(--text)", border: "1px solid var(--border)", borderRadius: 10, padding: "10px 12px", font: "inherit", fontSize: 13, minWidth: 0 };
  const cardStyle = { marginBottom: 14 };
  const statStyle = { padding: 14, borderRadius: 14, border: "1px solid var(--border)", background: "linear-gradient(145deg,var(--surface),var(--surface2))", minWidth: 0 };

  return (
    <div className="pgs-report">
      <SubHeader title="รายงานธุรกิจ" back={back} />
      <div className="pgs-report-intro">
        <div className="pgs-report-kicker"><BarChart3 size={15} /> BUSINESS ANALYTICS</div>
        <div className="pgs-display" style={{ fontSize: 23, fontWeight: 800, lineHeight: 1.2 }}>ภาพรวมรายรับและรายจ่าย</div>
        <div style={{ color: "var(--muted)", fontSize: 12, marginTop: 5 }}>เลือกช่วงเวลาเพื่อดูผลประกอบการย้อนหลัง</div>
      </div>

      <div className="pgs-card" style={cardStyle}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700 }}><CalendarDays size={17} color="var(--yellow)" /> เลือกช่วงเวลารายงาน</div>
          <div style={{ display: "flex", gap: 5 }}>
            {[{ id: "month", label: "รายเดือน" }, { id: "year", label: "รายปี" }].map(item => (
              <button key={item.id} className={`pgs-chip${mode === item.id ? " active" : ""}`} onClick={() => {
                if (item.id === "year") setSelectedYear(selectedMonth.slice(0, 4));
                else setSelectedMonth(`${selectedYear}-${selectedMonth.slice(5, 7)}`);
                setMode(item.id);
              }}>{item.label}</button>
            ))}
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: mode === "month" ? "1.3fr 1fr" : "1fr", gap: 9 }}>
          {mode === "month" && <select aria-label="เลือกเดือน" value={selectedMonth.slice(5, 7)} onChange={e => setSelectedMonth(`${selectedMonth.slice(0, 4)}-${e.target.value}`)} style={selectStyle}>{MONTHS_TH.map((m, i) => <option key={m} value={String(i + 1).padStart(2, "0")}>{m}</option>)}</select>}
          <select aria-label="เลือกปี" value={mode === "month" ? selectedMonth.slice(0, 4) : selectedYear} onChange={e => mode === "month" ? setSelectedMonth(`${e.target.value}-${selectedMonth.slice(5, 7)}`) : setSelectedYear(e.target.value)} style={selectStyle}>
            {years.map(y => <option key={y} value={y}>พ.ศ. {Number(y) + 543}</option>)}
          </select>
        </div>
        <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 9 }}>กำลังแสดงข้อมูล: <strong style={{ color: "var(--text)" }}>{periodLabel}</strong></div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 9, marginBottom: 10 }}>
        <div style={statStyle}><div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--muted)", fontSize: 11 }}><TrendingUp size={14} color="var(--green)" /> รายรับรวม</div><div className="pgs-mono" style={{ color: "var(--green)", fontSize: 19, fontWeight: 700, marginTop: 7, overflowWrap: "anywhere" }}>{money(report.income)}</div></div>
        <div style={statStyle}><div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--muted)", fontSize: 11 }}><TrendingDown size={14} color="var(--red)" /> รายจ่ายรวม</div><div className="pgs-mono" style={{ color: "var(--red)", fontSize: 19, fontWeight: 700, marginTop: 7, overflowWrap: "anywhere" }}>{money(report.expense)}</div></div>
        <div style={{ ...statStyle, gridColumn: "1 / -1", background: "linear-gradient(110deg,rgba(51,196,129,.13),var(--surface))" }}><div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--muted)", fontSize: 11 }}><Wallet size={14} /> กำไรสุทธิ · {periodLabel}</div><div className="pgs-mono" style={{ color: report.profit >= 0 ? "var(--green)" : "var(--red)", fontSize: 25, fontWeight: 800, marginTop: 5 }}>{money(report.profit)}</div><div style={{ fontSize: 11, color: "var(--muted)", marginTop: 3 }}>จากออเดอร์ที่ชำระแล้ว/ชำระบางส่วน และรายการรับจ่ายที่บันทึกไว้</div></div>
      </div>

      <div className="pgs-sectiontitle">กราฟรายรับ - รายจ่าย · {periodLabel}</div>
      <div className="pgs-card" style={{ ...cardStyle, height: 270, padding: "16px 10px 10px" }}>
        {!report.hasData ? <EmptyState text="ยังไม่มีข้อมูลในช่วงเวลานี้" /> : <ResponsiveContainer width="100%" height="100%"><BarChart data={report.chartData} margin={{ top: 8, right: 6, left: -16, bottom: 2 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "var(--muted)", fontSize: 10 }} axisLine={false} tickLine={false} width={48} />
          <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12, color: "var(--text)" }} formatter={v => money(v)} labelFormatter={label => mode === "month" ? `วันที่ ${label}` : label} />
          <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
          <Bar dataKey="income" fill="#33c481" radius={[4, 4, 0, 0]} name="รายรับ" />
          <Bar dataKey="expense" fill="#ff5470" radius={[4, 4, 0, 0]} name="รายจ่าย" />
        </BarChart></ResponsiveContainer>}
      </div>

      <div className="pgs-sectiontitle">รายได้แยกตามไอดี</div>
      <div className="pgs-card" style={cardStyle}>
        {report.incomeByAccount.length === 0 ? <EmptyState text="ยังไม่มีรายได้จากไอดีในช่วงนี้" /> : <>
          <div style={{ height: 190 }}><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={report.incomeByAccount} dataKey="value" nameKey="name" innerRadius={48} outerRadius={76} paddingAngle={2}>{report.incomeByAccount.map((item, i) => <Cell key={item.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}</Pie><Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} formatter={v => money(v)} /></PieChart></ResponsiveContainer></div>
          {report.incomeByAccount.map((item, i) => <div key={item.name} className="pgs-row" style={{ padding: "5px 0", fontSize: 12 }}><span style={{ display: "flex", alignItems: "center", gap: 7 }}><i style={{ width: 8, height: 8, borderRadius: 10, background: PIE_COLORS[i % PIE_COLORS.length] }} />{item.name}</span><strong className="pgs-mono">{money(item.value)}</strong></div>)}
        </>}
      </div>

      <div className="pgs-sectiontitle">รายได้แยกตามประเภทบริการ</div>
      <div className="pgs-card" style={cardStyle}>
        {report.incomeByType.length === 0 ? <EmptyState text="ยังไม่มีข้อมูลในช่วงนี้" /> : report.incomeByType.map((item, i) => <div key={item.name} className="pgs-row" style={{ marginBottom: 10, fontSize: 12 }}><span style={{ display: "flex", alignItems: "center", gap: 7 }}><i style={{ width: 8, height: 8, borderRadius: 10, background: PIE_COLORS[i % PIE_COLORS.length] }} />{item.name}</span><strong className="pgs-mono">{money(item.value)}</strong></div>)}
      </div>

      <div className="pgs-sectiontitle"><Users size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />ลูกค้าใช้จ่ายสูงสุด · {periodLabel}</div>
      <div className="pgs-card" style={cardStyle}>
        {report.topCustomers.length === 0 ? <EmptyState text="ยังไม่มีข้อมูลในช่วงนี้" /> : report.topCustomers.map((c, i) => <div key={`${c.name}-${i}`} className="pgs-row" style={{ padding: "7px 0", fontSize: 12 }}><span>#{i + 1} {c.name}</span><strong className="pgs-mono" style={{ color: "var(--green)" }}>{money(c.amount)}</strong></div>)}
      </div>
      <div style={{ textAlign: "center", color: "var(--muted)", fontSize: 10, padding: "2px 0 12px" }}>จำนวนออเดอร์ที่มีการชำระเงินในช่วงนี้: {report.orderCount} รายการ</div>
    </div>
  );
}
