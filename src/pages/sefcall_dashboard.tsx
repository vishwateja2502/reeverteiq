import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';


type CallLog = {
  call_id?: string;
  start_timestamp?: number;
  end_timestamp?: number;
  from_number?: string;
  to_number?: string;
  call_duration_seconds?: number;
  call_analysis?: {
    call_successful?: boolean;
    user_sentiment?: string;
  };
  call_type?: string;
  agent_id?: string;
  call_cost?: {
    combined_cost?: number;
  };
  direction?: string;
  disconnection_reason?: string;
};

const badge = (text: string, color: string) => (
  <span style={{
    backgroundColor: color,
    color: '#fff',
    borderRadius: 6,
    padding: '2px 10px',
    fontSize: 13,
    fontWeight: 500,
    display: 'inline-block',
    minWidth: 60,
    textAlign: 'center',
  }}>{text}</span>
);

const statusColor = (s: string) => s === 'Successful' ? '#16a34a' : '#dc2626';
const sentimentColor = (s: string) => s === 'Positive' ? '#16a34a' : s === 'Negative' ? '#dc2626' : '#6b7280';
const directionColor = (d: string) => d === 'Inbound' ? '#059669' : '#2563eb';
const callTypeColor = () => '#7c3aed';
const unknownColor = '#6b7280';

const SefCallDashboard: React.FC = () => {
  const [logs, setLogs] = useState<CallLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch('http://localhost:5000/api/call-logs')
      .then(res => {
        if (!res.ok) throw new Error('Failed to fetch');
        return res.json();
      })
      .then(data => {
        setLogs(data.calls || data || []);
        setLoading(false);
      })
      .catch(e => {
        setError(e.message);
        setLoading(false);
      });
  }, []);

  return (
    <div className="min-h-screen bg-[#0B0F1A] text-white p-6">
      <div className="max-w-[1800px] mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-red-400">Call Logs Dashboard</h1>
          </div>
          <Link to="/sef_dashboard" className="dashboard-header-btn bg-gray-700/50 hover:bg-gray-600/50">
            Back to Main Dashboard
          </Link>
        </div>
        {loading && <div className="text-center text-lg">Loading...</div>}
        {error && <div className="text-center text-red-500">{error}</div>}
        {!loading && !error && (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full min-w-[1200px]">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">S.NO</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Date</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Call ID</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">From</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">To</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Duration</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Status</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Sentiment</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Cost</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Direction</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Call Type</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Agent Name</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Tool Calling Time</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Disconnection reason</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((row, idx) => {
                  const status = row.call_analysis?.call_successful ? 'Successful' : 'Failed';
                  const sentiment = row.call_analysis?.user_sentiment || 'Unknown';
                  const direction = row.direction ? (row.direction.charAt(0).toUpperCase() + row.direction.slice(1)) : 'Unknown';
                  const callType = row.call_type ? row.call_type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()) : 'Unknown';
                  const agent = row.agent_id || '-';
                  const toolTime = row.end_timestamp ? new Date(row.end_timestamp * 1000).toLocaleString() : '-';
                  const date = row.start_timestamp ? new Date(row.start_timestamp * 1000).toLocaleString() : '-';
                  const duration = row.call_duration_seconds !== undefined ? `${Math.floor(row.call_duration_seconds/60)}:${('0'+(row.call_duration_seconds%60)).slice(-2)}` : '-';
                  const cost = row.call_cost?.combined_cost !== undefined ? `$${Number(row.call_cost.combined_cost).toFixed(3)}` : '-';
                  const disconnect = row.disconnection_reason || '-';
                  return (
                    <tr key={row.call_id || idx} className="border-b border-gray-800 hover:bg-gray-800/30">
                      <td className="px-4 py-3 text-sm text-gray-300">{idx+1}</td>
                      <td className="px-4 py-3 text-sm text-gray-300 whitespace-nowrap">{date}</td>
                      <td className="px-4 py-3 text-sm text-gray-300 whitespace-nowrap max-w-xs truncate">{row.call_id}</td>
                      <td className="px-4 py-3 text-sm text-gray-300">{row.from_number || '-'}</td>
                      <td className="px-4 py-3 text-sm text-gray-300">{row.to_number || '-'}</td>
                      <td className="px-4 py-3 text-sm text-gray-300">{duration}</td>
                      <td className="px-4 py-3 text-sm">{badge(status, statusColor(status))}</td>
                      <td className="px-4 py-3 text-sm">{badge(sentiment.charAt(0).toUpperCase()+sentiment.slice(1), sentimentColor(sentiment.charAt(0).toUpperCase()+sentiment.slice(1)))}</td>
                      <td className="px-4 py-3 text-sm text-gray-300">{cost}</td>
                      <td className="px-4 py-3 text-sm">{badge(direction, directionColor(direction))}</td>
                      <td className="px-4 py-3 text-sm">{badge(callType, callTypeColor())}</td>
                      <td className="px-4 py-3 text-sm text-gray-300">{agent}</td>
                      <td className="px-4 py-3 text-sm text-gray-300 whitespace-nowrap">{toolTime}</td>
                      <td className="px-4 py-3 text-sm text-gray-300">{disconnect}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default SefCallDashboard; 