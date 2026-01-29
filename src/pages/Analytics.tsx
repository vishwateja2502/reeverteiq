import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Clock, Calendar, Filter, ArrowLeft, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiService, type CallData } from '../config/api';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
  Area
} from 'recharts';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

// Add AgentStats type
interface AgentStats {
  name: string;
  successful: number;
  total: number;
  pickup_rate: number;
  transfer_rate: number;
}

// Add FilterOptions interface
interface FilterOptions {
  agents: string[];
}

const Analytics = () => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [callData, setCallData] = useState<CallData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter state
  const [showFilters, setShowFilters] = useState(false);
  const [activeFilters, setActiveFilters] = useState<FilterOptions>({
    agents: [],
  });
  const [agentOptions, setAgentOptions] = useState<{id: string, name: string}[]>([]);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [activeFilterTab, setActiveFilterTab] = useState(0);
  const [tempFilters, setTempFilters] = useState<FilterOptions>({
    agents: [],
  });
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [endTime, setEndTime] = useState<Date | null>(null);

  // Filter options (only agents)
  const filterOptions: FilterOptions = {
    agents: [], // dynamic
  };

  // Fetch call data
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const response = await apiService.fetchCalls();
        if (response.error) {
          throw new Error(response.error.message);
        }
        setCallData(response.data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch data');
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  // Update current time
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Populate agent options
  useEffect(() => {
    if (callData.length > 0) {
      const uniqueAgents = Array.from(new Set(callData.map(call => call.agent_id)))
        .map(agentId => ({
          id: agentId,
          name: callData.find(call => call.agent_id === agentId)?.agent_name || 'Unknown Agent'
        }));
      setAgentOptions(uniqueAgents);
    }
  }, [callData]);

  // Toggle filter
  const toggleFilter = (category: keyof FilterOptions, value: string) => {
    setTempFilters(prev => {
      const newFilters = { ...prev };
      if (category === 'agents') {
        // For agents, use radio button behavior (single selection)
        newFilters[category] = [value];
      }
      return newFilters;
    });
  };

  // Apply filters
  const applyFilters = () => {
    setActiveFilters(tempFilters);
    setShowFilters(false);
  };

  // Reset filters
  const resetFilters = () => {
    setTempFilters({
      agents: [],
    });
    setStartDate(null);
    setEndDate(null);
    setStartTime(null);
    setEndTime(null);
    setActiveFilters({
      agents: [],
    });
  };

  // Filter callData
  const getFilteredData = () => {
    let filtered = [...callData];
    // Date and Time Range filters
    if (startDate || endDate || startTime || endTime) {
      filtered = filtered.filter(call => {
        const callDateTime = new Date(call.date);
        let startDateTime = null;
        let endDateTime = null;
        if (startDate) {
          startDateTime = new Date(startDate);
          if (startTime) {
            startDateTime.setHours(startTime.getHours(), startTime.getMinutes());
          } else {
            startDateTime.setHours(0, 0, 0, 0);
          }
        }
        if (endDate) {
          endDateTime = new Date(endDate);
          if (endTime) {
            endDateTime.setHours(endTime.getHours(), endTime.getMinutes());
          } else {
            endDateTime.setHours(23, 59, 59, 999);
          }
        }
        if (startDateTime && endDateTime) {
          return callDateTime >= startDateTime && callDateTime <= endDateTime;
        } else if (startDateTime) {
          return callDateTime >= startDateTime;
        } else if (endDateTime) {
          return callDateTime <= endDateTime;
        }
        return true;
      });
    }
    // Agents
    if (activeFilters.agents.length > 0) {
      filtered = filtered.filter(call =>
        call.agent_id && activeFilters.agents.includes(call.agent_id)
      );
    }
    return filtered;
  };

  const filteredData = getFilteredData();

  // Calculate metrics
  const calculateMetrics = () => {
    const total = filteredData.length;
    const avgDuration = filteredData.reduce((acc, call) => acc + call.total_duration_minutes, 0) / total;
    const avgLatency = filteredData.reduce((acc, call) => acc + call.latency_p99, 0) / total;

    return {
      totalCalls: total,
      avgDuration: formatDuration(avgDuration),
      avgLatency: Math.round(avgLatency)
    };
  };

  // Format duration
  const formatDuration = (minutes: number) => {
    const mins = Math.floor(minutes);
    const secs = Math.round((minutes - mins) * 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Prepare data for charts
  const prepareChartData = () => {
    // Group data by date
    const dateGroups = filteredData.reduce((acc: any, call) => {
      const date = call.date.split(' ')[0];
      if (!acc[date]) {
        acc[date] = {
          date,
          total: 0,
          successful: 0,
          unsuccessful: 0,
          unknown: 0,
          agent_hangup: 0,
          call_transfer: 0,
          negative: 0,
          neutral: 0,
          positive: 0,
          inbound: 0,
          outbound: 0,
          voicemail: 0,
          duration: 0,
          latency: 0
        };
      }

      acc[date].total += 1;
      acc[date].successful += call.call_successful ? 1 : 0;
      acc[date].unsuccessful += !call.call_successful ? 1 : 0;
      acc[date].agent_hangup += call.disconnection_reason === 'agent_hangup' ? 1 : 0;
      acc[date].call_transfer += call.disconnection_reason === 'call_transfer' ? 1 : 0;
      acc[date].negative += call.user_sentiment === 'Negative' ? 1 : 0;
      acc[date].neutral += call.user_sentiment === 'Neutral' ? 1 : 0;
      acc[date].positive += call.user_sentiment === 'Positive' ? 1 : 0;
      acc[date].inbound += call.direction === 'inbound' ? 1 : 0;
      acc[date].outbound += call.direction === 'outbound' ? 1 : 0;
      acc[date].duration += call.total_duration_minutes;
      acc[date].latency += call.latency_p99;

      return acc;
    }, {});

    return Object.values(dateGroups);
  };

  // Calculate distribution data
  const calculateDistribution = () => {
    const total = filteredData.length;
    
    const disconnectionData = [
      { 
        name: 'Dial no answer', 
        value: filteredData.filter(c => c.disconnection_reason === 'no_answer').length,
        percentage: (filteredData.filter(c => c.disconnection_reason === 'no_answer').length / total * 100).toFixed(1)
      },
      { 
        name: 'Error retell', 
        value: filteredData.filter(c => c.disconnection_reason === 'error_retell').length,
        percentage: (filteredData.filter(c => c.disconnection_reason === 'error_retell').length / total * 100).toFixed(1)
      },
      { 
        name: 'Agent hangup', 
        value: filteredData.filter(c => c.disconnection_reason === 'agent_hangup').length,
        percentage: (filteredData.filter(c => c.disconnection_reason === 'agent_hangup').length / total * 100).toFixed(1)
      },
      { 
        name: 'Call transfer', 
        value: filteredData.filter(c => c.disconnection_reason === 'call_transfer').length,
        percentage: (filteredData.filter(c => c.disconnection_reason === 'call_transfer').length / total * 100).toFixed(1)
      }
    ];

    const unknownSentiment = filteredData.filter(c => !c.user_sentiment).length;
    const negativeSentiment = filteredData.filter(c => c.user_sentiment === 'Negative').length;
    const neutralSentiment = filteredData.filter(c => c.user_sentiment === 'Neutral').length;
    const positiveSentiment = filteredData.filter(c => c.user_sentiment === 'Positive').length;

    const sentimentData = [
      { 
        name: 'Unknown', 
        value: unknownSentiment,
        percentage: (unknownSentiment / total * 100).toFixed(1)
      },
      { 
        name: 'Negative', 
        value: negativeSentiment,
        percentage: (negativeSentiment / total * 100).toFixed(1)
      },
      { 
        name: 'Neutral', 
        value: neutralSentiment,
        percentage: (neutralSentiment / total * 100).toFixed(1)
      },
      { 
        name: 'Positive', 
        value: positiveSentiment,
        percentage: (positiveSentiment / total * 100).toFixed(1)
      }
    ];

    const inboundCalls = filteredData.filter(c => c.direction === 'inbound').length;
    const outboundCalls = filteredData.filter(c => c.direction === 'outbound').length;

    const directionData = [
      { 
        name: 'Inbound', 
        value: inboundCalls,
        percentage: (inboundCalls / total * 100).toFixed(1)
      },
      { 
        name: 'Outbound', 
        value: outboundCalls,
        percentage: (outboundCalls / total * 100).toFixed(1)
      }
    ];

    return { disconnectionData, sentimentData, directionData };
  };

  // Get agent performance data
  const getAgentPerformance = () => {
    const agentStats = filteredData.reduce((acc: any, call) => {
      if (!acc[call.agent_id]) {
        acc[call.agent_id] = {
          name: call.agent_name,
          successful: 0,
          total: 0,
          pickup_rate: 0,
          transfer_rate: 0
        };
      }

      acc[call.agent_id].total += 1;
      acc[call.agent_id].successful += call.call_successful ? 1 : 0;
      acc[call.agent_id].pickup_rate = (acc[call.agent_id].successful / acc[call.agent_id].total) * 100;
      acc[call.agent_id].transfer_rate = 
        (filteredData.filter(c => c.agent_id === call.agent_id && c.disconnection_reason === 'call_transfer').length / 
        acc[call.agent_id].total) * 100;

      return acc;
    }, {});

    return Object.values(agentStats) as AgentStats[];
  };

  // --- New: Data for Total Calls vs. Call Transferred ---
  const totalCalls = filteredData.length;
  const transferredCalls = filteredData.filter(c => c.disconnection_reason === 'call_transfer').length;
  const notTransferredCalls = totalCalls - transferredCalls;
  const callTransferPieData = [
    { name: 'Transferred', value: transferredCalls },
    { name: 'Not Transferred', value: notTransferredCalls }
  ];

  // --- New: Data for Total Call Time ---
  const totalCallTime = filteredData.reduce((acc, call) => acc + (call.total_duration_minutes || 0), 0);
  // If you have AI agent talk time, add it here. For now, only total call time is shown.
  const callTimeBarData = [
    { name: 'Total Call Time (min)', value: Math.round(totalCallTime) },
    // { name: 'AI Agent Talk Time (min)', value: ... } // Add if available
  ];

  // Helper to check if any filter is applied
  const isAnyFilterApplied = () => {
    return (
      activeFilters.agents.length > 0 ||
      startDate !== null || endDate !== null || startTime !== null || endTime !== null
    );
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0B0F1A] flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#0B0F1A] flex items-center justify-center">
        <div className="text-red-500 text-xl">{error}</div>
      </div>
    );
  }

  const metrics = calculateMetrics();
  const chartData = prepareChartData();
  const { disconnectionData, sentimentData, directionData } = calculateDistribution();
  const agentPerformance = getAgentPerformance();

  return (
    <div className="min-h-screen bg-[#0B0F1A] w-full">
      <div className="w-[90%] mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          {/* Header */}
          <div className="flex justify-between items-center mb-8">
            <div>
              <h1 className="text-3xl font-bold gradient-text">Analytics</h1>
              <div className="flex items-center gap-4 mt-2 text-gray-400">
                <div className="flex items-center">
                  <Calendar className="w-4 h-4 mr-2" />
                  {currentTime.toLocaleDateString()}
                </div>
                <div className="flex items-center">
                  <Clock className="w-4 h-4 mr-2" />
                  {currentTime.toLocaleTimeString()}
                </div>
              </div>
            </div>
            <Link to="/dashboard" className="flex items-center px-6 py-2.5 text-sm font-medium text-gray-300 bg-gray-800/50 rounded-lg hover:bg-gray-700/50 transition-colors">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Link>
          </div>

          {/* Filter Panel */}
          <div className="flex justify-end mb-6">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`dashboard-header-btn flex items-center ${
                isAnyFilterApplied()
                  ? 'bg-primary hover:bg-primary/90'
                  : 'bg-gray-700/50 hover:bg-gray-600/50'
              }`}
            >
              <Filter className="w-4 h-4 mr-2" />
              Filters
            </button>
          </div>
          {showFilters && (
            <div className="mb-8 bg-gray-800/30 rounded-lg p-6">
              {/* Selected Filters Summary */}
              <div className="mb-6">
                <h3 className="text-sm font-medium text-gray-300 mb-4">Selected Filters</h3>
                <div className="bg-gray-800/30 rounded-lg p-4">
                  {tempFilters.agents.length > 0 || startDate || endDate ? (
                    <div className="flex flex-wrap gap-2">
                      {/* Date Range Tags */}
                      {startDate && (
                        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs bg-primary/20 text-primary">
                          From: {startDate.toLocaleDateString()}
                          {startTime && ` ${startTime.toLocaleTimeString()}`}
                        </span>
                      )}
                      {endDate && (
                        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs bg-primary/20 text-primary">
                          To: {endDate.toLocaleDateString()}
                          {endTime && ` ${endTime.toLocaleTimeString()}`}
                        </span>
                      )}
                      {/* Agent Tags */}
                      {tempFilters.agents.map((agentId) => {
                        const agent = agentOptions.find(a => a.id === agentId);
                        return (
                          <span key={agentId} className="inline-flex items-center px-3 py-1 rounded-full text-xs bg-primary/20 text-primary">
                            Agent: {agent?.name || agentId}
                            <button
                              onClick={() => toggleFilter('agents', agentId)}
                              className="ml-2 hover:text-white"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-gray-400 text-sm">No filters selected</p>
                  )}
                </div>
              </div>

              {/* Filter Categories */}
              <div className="space-y-6">
                {/* Date & Time Range section */}
                <div className="mb-6">
                  <h3 className="text-sm font-medium text-gray-300 mb-4">Date & Time Range</h3>
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <label className="block text-xs text-gray-400 mb-2">Start Date & Time</label>
                      <div className="grid grid-cols-2 gap-3">
                        <DatePicker
                          selected={startDate}
                          onChange={(date) => setStartDate(date)}
                          className="w-full bg-gray-700/50 border border-gray-600 rounded-lg px-3 py-2 text-sm text-gray-200"
                          dateFormat="MM/dd/yyyy"
                          placeholderText="Select start date"
                        />
                        <DatePicker
                          selected={startTime}
                          onChange={(time) => setStartTime(time)}
                          showTimeSelect
                          showTimeSelectOnly
                          timeIntervals={15}
                          className="w-full bg-gray-700/50 border border-gray-600 rounded-lg px-3 py-2 text-sm text-gray-200"
                          dateFormat="h:mm aa"
                          placeholderText="Select start time"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-gray-400 mb-2">End Date & Time</label>
                      <div className="grid grid-cols-2 gap-3">
                        <DatePicker
                          selected={endDate}
                          onChange={(date) => setEndDate(date)}
                          className="w-full bg-gray-700/50 border border-gray-600 rounded-lg px-3 py-2 text-sm text-gray-200"
                          dateFormat="MM/dd/yyyy"
                          placeholderText="Select end date"
                        />
                        <DatePicker
                          selected={endTime}
                          onChange={(time) => setEndTime(time)}
                          showTimeSelect
                          showTimeSelectOnly
                          timeIntervals={15}
                          className="w-full bg-gray-700/50 border border-gray-600 rounded-lg px-3 py-2 text-sm text-gray-200"
                          dateFormat="h:mm aa"
                          placeholderText="Select end time"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Agent Selection */}
                <div>
                  <h3 className="text-sm font-medium text-gray-300 mb-4">Select Agent</h3>
                  <div className="bg-gray-800/30 rounded-lg p-4">
                    <div className="grid grid-cols-3 gap-3 max-h-[200px] overflow-y-auto pr-2">
                      {agentOptions.map((agent) => (
                        <label key={agent.id} className="flex items-center h-11 px-3 bg-gray-700/30 rounded-lg hover:bg-gray-700/50 transition-colors cursor-pointer">
                          <input
                            type="radio"
                            name="agent"
                            checked={tempFilters.agents.includes(agent.id)}
                            onChange={() => toggleFilter('agents', agent.id)}
                            className="form-radio h-4 w-4 text-primary border-gray-600 bg-gray-700"
                          />
                          <span className="text-gray-300 text-sm ml-2 truncate">{agent.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-between mt-6 gap-4">
                <button
                  onClick={resetFilters}
                  className="flex-1 px-6 py-3 rounded-lg bg-gray-700/50 hover:bg-gray-600/50 text-white font-medium transition-colors"
                >
                  Reset Filters
                </button>
                <button
                  onClick={applyFilters}
                  className="flex-1 px-6 py-3 rounded-lg bg-primary hover:bg-primary/90 text-white font-medium transition-colors"
                >
                  Set Filters
                </button>
              </div>
            </div>
          )}

          {/* Metrics and Graphs Section */}
          <div>
            {/* Top Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <div className="bg-gray-800/30 rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-medium text-gray-400">Call Counts</h3>
                  <span className="text-xs text-gray-500">All agents</span>
                </div>
                <div className="text-3xl font-bold text-white">{metrics.totalCalls}</div>
              </div>

              <div className="bg-gray-800/30 rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-medium text-gray-400">Call Duration</h3>
                  <span className="text-xs text-gray-500">All agents</span>
                </div>
                <div className="text-3xl font-bold text-white">{metrics.avgDuration}</div>
              </div>

              <div className="bg-gray-800/30 rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-medium text-gray-400">Call Latency</h3>
                  <span className="text-xs text-gray-500">All agents</span>
                </div>
                <div className="text-3xl font-bold text-white">{metrics.avgLatency}ms</div>
              </div>
            </div>
            {/* Force a new row */}
            <div className="w-full"></div>
            {/* --- New Section: Call Transfer & Call Time Graphs --- */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 mt-8">
              <div className="bg-gray-800/30 rounded-lg p-6">
                <h3 className="text-sm font-medium text-gray-400 mb-4">Call Transfer Ratio</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={callTransferPieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      fill="#8884d8"
                      paddingAngle={5}
                      dataKey="value"
                    >
                      <Cell fill="#6366F1" />
                      <Cell fill="#10B981" />
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="bg-gray-800/30 rounded-lg p-6">
                <h3 className="text-sm font-medium text-gray-400 mb-4">Total Call Time (minutes)</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={callTimeBarData} layout="vertical">
                    <XAxis type="number" stroke="#9CA3AF" />
                    <YAxis type="category" dataKey="name" stroke="#9CA3AF" />
                    <Tooltip />
                    <Bar dataKey="value" fill="#3B82F6" barSize={40} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Call Volume and Success Rate */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            <div className="lg:col-span-2 bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Call Counts</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <XAxis dataKey="date" stroke="#9CA3AF" />
                  <YAxis stroke="#9CA3AF" />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '8px 12px', color: '#1F2937', boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }} />
                  <Line type="monotone" dataKey="total" stroke="#3B82F6" strokeWidth={2} dot={false} />
                  <defs>
                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.01}/>
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="none"
                    fillOpacity={1}
                    fill="url(#colorTotal)"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Call Successful</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Successful', value: metrics.totalCalls - filteredData.filter(c => !c.call_successful).length },
                      { name: 'Unsuccessful', value: filteredData.filter(c => !c.call_successful).length }
                    ]}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    fill="#8884d8"
                    paddingAngle={5}
                    dataKey="value"
                  >
                    <Cell fill="#10B981" />
                    <Cell fill="#EF4444" />
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Distribution Charts */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Disconnection Reason</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={disconnectionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    fill="#8884d8"
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {disconnectionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={['#10B981', '#6366F1', '#EF4444', '#F59E0B'][index % 4]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value: any, name: any, props: any) => [`${props.payload.percentage}%`, name]}
                    contentStyle={{ 
                      backgroundColor: '#FFFFFF', 
                      border: 'none', 
                      borderRadius: '8px', 
                      padding: '8px 12px',
                      color: '#1F2937',
                      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)'
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">User Sentiment</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={sentimentData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    fill="#8884d8"
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {sentimentData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={['#6B7280', '#EF4444', '#F59E0B', '#10B981'][index % 4]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value: any, name: any, props: any) => [`${props.payload.percentage}%`, name]}
                    contentStyle={{ 
                      backgroundColor: '#FFFFFF', 
                      border: 'none', 
                      borderRadius: '8px', 
                      padding: '8px 12px',
                      color: '#1F2937',
                      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)'
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Phone inbound/outbound</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={directionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    fill="#8884d8"
                    paddingAngle={5}
                    dataKey="value"
                  >
                    <Cell fill="#3B82F6" />
                    <Cell fill="#F59E0B" />
                  </Pie>
                  <Tooltip 
                    formatter={(value: any, name: any, props: any) => [`${props.payload.percentage}%`, name]}
                    contentStyle={{ 
                      backgroundColor: '#FFFFFF', 
                      border: 'none', 
                      borderRadius: '8px', 
                      padding: '8px 12px',
                      color: '#1F2937',
                      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)'
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Rate Charts */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Call Picked Up Rate</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <XAxis dataKey="date" stroke="#9CA3AF" />
                  <YAxis stroke="#9CA3AF" />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '8px 12px', color: '#1F2937', boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }} />
                  <Line type="monotone" dataKey="successful" stroke="#3B82F6" strokeWidth={2} dot={false} />
                  <defs>
                    <linearGradient id="colorSuccessful1" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.01}/>
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="successful" stroke="none" fillOpacity={1} fill="url(#colorSuccessful1)" />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Call Successful Rate</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <XAxis dataKey="date" stroke="#9CA3AF" />
                  <YAxis stroke="#9CA3AF" />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '8px 12px', color: '#1F2937', boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }} />
                  <Line type="monotone" dataKey="successful" stroke="#10B981" strokeWidth={2} dot={false} />
                  <defs>
                    <linearGradient id="colorSuccessful2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.01}/>
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="successful" stroke="none" fillOpacity={1} fill="url(#colorSuccessful2)" />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Call Transfer Rate</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <XAxis dataKey="date" stroke="#9CA3AF" />
                  <YAxis stroke="#9CA3AF" />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '8px 12px', color: '#1F2937', boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }} />
                  <Line type="monotone" dataKey="call_transfer" stroke="#6366F1" strokeWidth={2} dot={false} />
                  <defs>
                    <linearGradient id="colorTransfer" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366F1" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#6366F1" stopOpacity={0.01}/>
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="call_transfer" stroke="none" fillOpacity={1} fill="url(#colorTransfer)" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Additional Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Voicemail Rate</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <XAxis dataKey="date" stroke="#9CA3AF" />
                  <YAxis stroke="#9CA3AF" />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '8px 12px', color: '#1F2937', boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }} />
                  <Line type="monotone" dataKey="voicemail" stroke="#8B5CF6" strokeWidth={2} dot={false} />
                  <defs>
                    <linearGradient id="colorVoicemail" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.01}/>
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="voicemail" stroke="none" fillOpacity={1} fill="url(#colorVoicemail)" />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Average call duration</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <XAxis dataKey="date" stroke="#9CA3AF" />
                  <YAxis stroke="#9CA3AF" />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '8px 12px', color: '#1F2937', boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }} />
                  <Line type="monotone" dataKey="duration" stroke="#F59E0B" strokeWidth={2} dot={false} />
                  <defs>
                    <linearGradient id="colorDuration" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.01}/>
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="duration" stroke="none" fillOpacity={1} fill="url(#colorDuration)" />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Average Latency</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <XAxis dataKey="date" stroke="#9CA3AF" />
                  <YAxis stroke="#9CA3AF" />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '8px 12px', color: '#1F2937', boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }} />
                  <Line type="monotone" dataKey="latency" stroke="#EC4899" strokeWidth={2} dot={false} />
                  <defs>
                    <linearGradient id="colorLatency" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EC4899" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#EC4899" stopOpacity={0.01}/>
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="latency" stroke="none" fillOpacity={1} fill="url(#colorLatency)" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Call Types Analysis */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Call Types Distribution</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}>
                  <XAxis dataKey="date" stroke="#9CA3AF" />
                  <YAxis stroke="#9CA3AF" />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '8px 12px', color: '#1F2937', boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }} />
                  <Bar dataKey="inbound" stackId="a" fill="#3B82F6" />
                  <Bar dataKey="outbound" stackId="a" fill="#F59E0B" />
                  <Bar dataKey="voicemail" stackId="a" fill="#8B5CF6" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Call Resolution Types</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}>
                  <XAxis dataKey="date" stroke="#9CA3AF" />
                  <YAxis stroke="#9CA3AF" />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '8px 12px', color: '#1F2937', boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }} />
                  <Bar dataKey="successful" stackId="a" fill="#10B981" />
                  <Bar dataKey="unsuccessful" stackId="a" fill="#EF4444" />
                  <Bar dataKey="call_transfer" stackId="a" fill="#6366F1" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Latency Metrics */}
          <div className="grid grid-cols-1 gap-6 mb-8">
            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Latency Metrics</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <XAxis 
                    dataKey="date" 
                    stroke="#4a5568" 
                    tick={{ fill: '#718096' }}
                    tickLine={{ stroke: '#4a5568' }}
                  />
                  <YAxis 
                    stroke="#4a5568"
                    tick={{ fill: '#718096' }}
                    tickLine={{ stroke: '#4a5568' }}
                    domain={[0, 24000]}
                    ticks={[0, 6000, 12000, 24000]}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1a1d24', 
                      border: '1px solid #2d3748',
                      borderRadius: '4px',
                      color: '#e2e8f0'
                    }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="latency" 
                    name="P99" 
                    stroke="#3B82F6" 
                    strokeWidth={1.5} 
                    dot={false}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="max_latency" 
                    name="Max" 
                    stroke="#EF4444" 
                    strokeWidth={1.5} 
                    dot={false}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="min_latency" 
                    name="Min" 
                    stroke="#10B981" 
                    strokeWidth={1.5} 
                    dot={false}
                  />
                  <Legend 
                    iconType="line"
                    wrapperStyle={{
                      paddingTop: '20px',
                      color: '#718096'
                    }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Quality Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Call Quality Score</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <XAxis dataKey="date" stroke="#9CA3AF" />
                  <YAxis stroke="#9CA3AF" />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '8px 12px', color: '#1F2937', boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }} />
                  <Line type="monotone" dataKey="positive" name="Positive" stroke="#10B981" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="neutral" name="Neutral" stroke="#F59E0B" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="negative" name="Negative" stroke="#EF4444" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">First Call Resolution Rate</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <XAxis dataKey="date" stroke="#9CA3AF" />
                  <YAxis stroke="#9CA3AF" />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '8px 12px', color: '#1F2937', boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }} />
                  <Line type="monotone" dataKey="successful" stroke="#10B981" strokeWidth={2} dot={false} />
                  <defs>
                    <linearGradient id="colorResolution" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.01}/>
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="successful" stroke="none" fillOpacity={1} fill="url(#colorResolution)" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Agent Performance */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Call Successful</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <div className="space-y-4">
                {agentPerformance.map((agent, index) => (
                  <div key={index} className="flex flex-col">
                    <div className="flex justify-between text-sm text-gray-400 mb-1">
                      <span>{agent.name}</span>
                      <span>{Math.round((agent.successful / agent.total) * 100)}%</span>
                    </div>
                    <div className="w-full bg-gray-700 rounded-full h-2">
                      <div
                        className="bg-blue-500 h-2 rounded-full"
                        style={{ width: `${(agent.successful / agent.total) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Call Picked Up Rate</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <div className="space-y-4">
                {agentPerformance.map((agent, index) => (
                  <div key={index} className="flex flex-col">
                    <div className="flex justify-between text-sm text-gray-400 mb-1">
                      <span>{agent.name}</span>
                      <span>{Math.round(agent.pickup_rate)}%</span>
                    </div>
                    <div className="w-full bg-gray-700 rounded-full h-2">
                      <div
                        className="bg-green-500 h-2 rounded-full"
                        style={{ width: `${agent.pickup_rate}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-gray-800/30 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-400">Call Transfer Rate</h3>
                <span className="text-xs text-gray-500">All agents</span>
              </div>
              <div className="space-y-4">
                {agentPerformance.map((agent, index) => (
                  <div key={index} className="flex flex-col">
                    <div className="flex justify-between text-sm text-gray-400 mb-1">
                      <span>{agent.name}</span>
                      <span>{Math.round(agent.transfer_rate)}%</span>
                    </div>
                    <div className="w-full bg-gray-700 rounded-full h-2">
                      <div
                        className="bg-purple-500 h-2 rounded-full"
                        style={{ width: `${agent.transfer_rate}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Analytics; 