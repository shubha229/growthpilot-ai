import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

export default function ActivityChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
        <defs><linearGradient id="activity-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2563eb" stopOpacity={0.2} /><stop offset="100%" stopColor="#14b8a6" stopOpacity={0.01} /></linearGradient></defs>
        <CartesianGrid vertical={false} stroke="#edf1f6" strokeDasharray="4 5" />
        <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 11 }} dy={10} />
        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 11 }} />
        <Tooltip cursor={{ stroke: "#cbd5e1", strokeDasharray: "4 4" }} contentStyle={{ border: "1px solid #e7edf4", borderRadius: 12, boxShadow: "0 10px 24px rgb(16 36 58 / 8%)", fontSize: 12 }} />
        <Area type="monotone" dataKey="count" name="Planned activities" stroke="#2563eb" strokeWidth={2.5} fill="url(#activity-fill)" activeDot={{ r: 5, fill: "#14b8a6", stroke: "#fff", strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
