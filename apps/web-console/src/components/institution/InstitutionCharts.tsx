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

export default function InstitutionCharts({ stats, timeFilter, setTimeFilter }: { stats?: any, timeFilter?: string, setTimeFilter?: (val: string) => void }) {
  // Use data from backend or fallback to empty arrays
  const rawData = stats?.chartData || {
    populationByDept: [],
    performanceByDept: [],
    studentDistribution: [],
    comprehensive: []
  };

  const abbreviate = (name: string) => {
    if (!name) return '';
    const words = name.trim().split(/\s+/);
    if (words.length > 1) {
      return words.filter(w => !['and', '&', 'of'].includes(w.toLowerCase())).map(w => w[0].toUpperCase()).join('');
    }
    return name.substring(0, 3).toUpperCase();
  };

  const makeUnique = (items: any[], key: string) => {
    const seen = new Map<string, number>();
    return items.map(item => {
      let val = item[key];
      if (seen.has(val)) {
        const count = seen.get(val)! + 1;
        seen.set(val, count);
        val = `${val}${count}`;
      } else {
        seen.set(val, 1);
      }
      return { ...item, [key]: val };
    });
  };

  const data = {
    populationByDept: makeUnique(rawData.populationByDept.map((d: any) => ({ ...d, dept: abbreviate(d.dept) })), 'dept'),
    performanceByDept: makeUnique(rawData.performanceByDept.map((d: any) => ({ ...d, dept: abbreviate(d.dept) })), 'dept'),
    studentDistribution: makeUnique(rawData.studentDistribution.map((d: any) => ({ ...d, name: abbreviate(d.name) })), 'name'),
    comprehensive: makeUnique(rawData.comprehensive.map((d: any) => ({ ...d, dept: abbreviate(d.dept) })), 'dept')
  };

  // 20 highly distinct colors
  const COLORS = [
    '#e6194b', '#3cb44b', '#ffe119', '#4363d8', '#f58231', 
    '#911eb4', '#46f0f0', '#f032e6', '#bcf60c', '#fabebe', 
    '#008080', '#e6beff', '#9a6324', '#fffac8', '#800000', 
    '#aaffc3', '#808000', '#ffd8b1', '#000075', '#808080'
  ];

  return (
    <div className="card" style={{ padding: '24px', background: 'var(--bg-primary)', marginTop: '8px', marginBottom: '32px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
        <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <BarChart2 size={20} color="var(--brand-primary)" /> Institution Analytics
        </h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Filter size={16} color="var(--text-secondary)" />
          <select 
            value={timeFilter || 'All Time'} 
            onChange={(e) => setTimeFilter && setTimeFilter(e.target.value)}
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
            <option>This Semester</option>
            <option>This Month</option>
          </select>
        </div>
      </div>

      <div className="dash-content-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', alignItems: 'start' }}>
        {/* Chart 1: Population by Department (Bar) */}
        <div style={{ height: '320px', display: 'flex', flexDirection: 'column', alignItems: 'center', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px', background: 'var(--bg-secondary)' }}>
          <h4 style={{ margin: '0 0 16px 0', color: 'var(--text-secondary)', fontSize: '0.95rem', fontWeight: 600 }}>Population by Department</h4>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.populationByDept} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
              <XAxis dataKey="dept" stroke="var(--text-secondary)" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="var(--text-secondary)" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: 'rgba(0,0,0,0.05)' }} contentStyle={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-color)', borderRadius: '8px' }} />
              <Legend verticalAlign="bottom" height={36} />
              <Bar dataKey="students" fill="var(--brand-primary)" name="Students" radius={[4, 4, 0, 0]} />
              <Bar dataKey="staff" fill="#ffa726" name="Staffs" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Chart 2: Performance by Department (Line) */}
        <div style={{ height: '320px', display: 'flex', flexDirection: 'column', alignItems: 'center', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px', background: 'var(--bg-secondary)' }}>
          <h4 style={{ margin: '0 0 16px 0', color: 'var(--text-secondary)', fontSize: '0.95rem', fontWeight: 600 }}>Performance by Department</h4>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.performanceByDept} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
              <XAxis dataKey="dept" stroke="var(--text-secondary)" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis domain={[0, 100]} stroke="var(--text-secondary)" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-color)', borderRadius: '8px' }} />
              <Legend verticalAlign="bottom" height={36} />
              <Line type="monotone" dataKey="avgScore" stroke="var(--success)" strokeWidth={3} dot={{ r: 4, fill: 'var(--success)', strokeWidth: 2 }} activeDot={{ r: 6 }} name="Avg Score (%)" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Chart 3: Student Distribution (Pie) */}
        <div style={{ height: '320px', display: 'flex', flexDirection: 'column', alignItems: 'center', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px', background: 'var(--bg-secondary)' }}>
          <h4 style={{ margin: '0 0 16px 0', color: 'var(--text-secondary)', fontSize: '0.95rem', fontWeight: 600 }}>Student Distribution</h4>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data.studentDistribution} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value" label>
                {data.studentDistribution.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-color)', borderRadius: '8px' }} />
              <Legend verticalAlign="bottom" height={36} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Chart 4: Department Activities (Composed) */}
        <div style={{ height: '320px', display: 'flex', flexDirection: 'column', alignItems: 'center', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px', background: 'var(--bg-secondary)' }}>
          <h4 style={{ margin: '0 0 16px 0', color: 'var(--text-secondary)', fontSize: '0.95rem', fontWeight: 600 }}>Department Activities</h4>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data.comprehensive} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
              <XAxis dataKey="dept" stroke="var(--text-secondary)" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="var(--text-secondary)" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-color)', borderRadius: '8px' }} />
              <Legend verticalAlign="bottom" height={36} />
              <Bar dataKey="assignments" barSize={16} fill="var(--brand-primary)" name="Assignments" radius={[4, 4, 0, 0]} />
              <Bar dataKey="assessments" barSize={16} fill="#42a5f5" name="Assessments" radius={[4, 4, 0, 0]} />
              <Line type="monotone" dataKey="avgPerformance" stroke="var(--warning)" strokeWidth={2} name="Avg Performance" dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
