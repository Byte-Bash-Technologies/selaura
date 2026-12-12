import React, { useState } from 'react';
import { BarChart2, Filter } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell,
  AreaChart, Area,
  LineChart, Line,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  ComposedChart
} from 'recharts';

export default function OverviewCharts({ chartData, timeFilter, onTimeFilterChange }: {
  chartData?: any;
  timeFilter?: string;
  onTimeFilterChange?: (val: string) => void;
}) {
  const [sel, setSel] = useState(timeFilter || 'All Time');

  // Use actual chartData passed from parent components
  const data = {
    // 1. Assignment Submissions (Pie)
    submissions: [
      { name: 'Submitted', value: chartData?.assignments?.submitted ?? 0 },
      { name: 'Not Submitted', value: chartData?.assignments?.unsubmitted ?? 0 }
    ],
    // 2. Score Distribution (Bar)
    scoreDist: [
      { range: '0–20%', count: chartData?.assessments?.markFrequencies?.[0] ?? 0 },
      { range: '21–40%', count: chartData?.assessments?.markFrequencies?.[1] ?? 0 },
      { range: '41–60%', count: chartData?.assessments?.markFrequencies?.[2] ?? 0 },
      { range: '61–80%', count: chartData?.assessments?.markFrequencies?.[3] ?? 0 },
      { range: '81–100%', count: chartData?.assessments?.markFrequencies?.[4] ?? 0 },
    ],
    // 3. Users Breakdown
    users: [
      { name: 'Students', value: chartData?.users?.students || 0 },
      { name: 'Staffs', value: chartData?.users?.staffs || 0 },
    ]
  };

  const COLORS = ['#26a69a', '#ef5350', '#42a5f5', '#ffa726', '#66bb6a', '#ab47bc'];

  return (
    <div className="card" style={{ padding: '24px', background: 'var(--bg-primary)', marginTop: '8px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
        <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <BarChart2 size={20} color="var(--brand-primary)" /> Performance Analytics
        </h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Filter size={16} color="var(--text-secondary)" />
          <select 
            value={sel}
            onChange={(e) => {
              const v = e.target.value;
              setSel(v);
              onTimeFilterChange?.(v);
            }}
            style={{ 
              padding: '8px 12px', 
              borderRadius: '8px', 
              border: '1px solid var(--border-color)', 
              background: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              outline: 'none',
              cursor: 'pointer'
            }}
          >
            <option>All Time</option>
            <option>This Month</option>
            <option>This Week</option>
          </select>
        </div>
      </div>

      <div className="dash-content-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', alignItems: 'start' }}>
        {/* Chart 1: Assignment Submissions Pie */}
        <div style={{ height: '320px', display: 'flex', flexDirection: 'column', alignItems: 'center', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px', background: 'var(--bg-secondary)' }}>
          <h4 style={{ margin: '0 0 16px 0', color: 'var(--text-secondary)', fontSize: '0.95rem', fontWeight: 600 }}>Assignment Submissions</h4>
          {data.submissions.some(d => d.value > 0) ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.submissions} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value" label>
                  {data.submissions.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-color)', borderRadius: '8px' }} />
                <Legend verticalAlign="bottom" height={36} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', width: '100%', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              No assignment data available
            </div>
          )}
        </div>

        {/* Chart 2: Score Distribution Bar */}
        <div style={{ height: '320px', display: 'flex', flexDirection: 'column', alignItems: 'center', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px', background: 'var(--bg-secondary)' }}>
          <h4 style={{ margin: '0 0 16px 0', color: 'var(--text-secondary)', fontSize: '0.95rem', fontWeight: 600 }}>Score Distribution</h4>
          {data.scoreDist.some(d => d.count > 0) ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.scoreDist} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                <XAxis dataKey="range" stroke="var(--text-secondary)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--text-secondary)" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: 'rgba(0,0,0,0.05)' }} contentStyle={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-color)', borderRadius: '8px' }} />
                <Bar dataKey="count" fill="var(--brand-primary)" radius={[4, 4, 0, 0]} name="Students" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', width: '100%', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              No assessment data available
            </div>
          )}
        </div>



        {/* Chart 3: Users Breakdown */}
        <div style={{ height: '320px', display: 'flex', flexDirection: 'column', alignItems: 'center', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px', background: 'var(--bg-secondary)' }}>
          <h4 style={{ margin: '0 0 16px 0', color: 'var(--text-secondary)', fontSize: '0.95rem', fontWeight: 600 }}>Users Breakdown</h4>
          {data.users.some(d => d.value > 0) ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.users} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value" label>
                  {data.users.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-color)', borderRadius: '8px' }} />
                <Legend verticalAlign="bottom" height={36} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', width: '100%', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              No user data available
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
