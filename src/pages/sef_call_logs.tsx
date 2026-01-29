import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, Calendar, Search, Download, Filter, X, Play, Pause, ChevronLeft, ChevronRight, RefreshCw, ArrowLeft } from 'lucide-react';
import { apiService, type CallData } from '../config/api';
import { Link } from 'react-router-dom';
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
  Cell
} from 'recharts';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import DashboardSkeleton from '../components/DashboardSkeleton';
import { ExportButton } from '../components/ui/demo';
import axios from 'axios';

interface FilterOptions {
  status: string[];
  sentiment: string[];
  direction: string[];
  call_type: string[];
  agents: string[];
  disconnection_reason: string[];
}

interface CallMetrics {
  total: number;
  successful: number;
  failed: number;
  successRate: number;
}

interface DailyCallStats {
  date: string;
  total: number;
  successful: number;
  failed: number;
}

interface SentimentStats {
  name: string;
  value: number;
}

interface ChartDataPoint {
  name: string;
  value: number;
  color: string;
}

const SefCallLogs = () => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [searchTerm, setSearchTerm] = useState('');
  const [callData, setCallData] = useState<CallData[]>([]);
  const [filteredData, setFilteredData] = useState<CallData[]>([]);
  const [selectedCall, setSelectedCall] = useState<CallData | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [activeFilters, setActiveFilters] = useState<FilterOptions>({
    status: [],
    sentiment: [],
    direction: [],
    call_type: [],
    agents: [],
    disconnection_reason: [],
  });
  const [agentOptions, setAgentOptions] = useState<{id: string, name: string}[]>([]);
  const itemsPerPage = 25;
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [endTime, setEndTime] = useState<Date | null>(null);
  const [activeFilterTab, setActiveFilterTab] = useState(0);
  const [tempFilters, setTempFilters] = useState<FilterOptions>({
    status: [],
    sentiment: [],
    direction: [],
    call_type: [],
    agents: [],
    disconnection_reason: [],
  });
  const [showAIMessage, setShowAIMessage] = useState(false);

  const filterOptions: FilterOptions = {
    status: ['ended', 'failed'],
    sentiment: ['Positive', 'Neutral', 'Negative'],
    direction: ['inbound', 'outbound'],
    call_type: ['phone_call', 'web_call'],
    agents: [],
    disconnection_reason: ['user_hangup', 'agent_hangup', 'call_transfer'],
  };

  // Helper function to format disconnection reason
  const formatDisconnectionReason = (reason: string) => {
    const reasonMap: { [key: string]: string } = {
      'user_hangup': 'User hangup',
      'agent_hangup': 'Agent hangup',
      'call_transfer': 'Call transfer'
    };
    return reasonMap[reason] || reason;
  };

  // Helper function to format duration
  const formatDuration = (minutes: number) => {
    const mins = Math.floor(minutes);
    const secs = Math.round((minutes - mins) * 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Helper to check if any filter is applied
  const isAnyFilterApplied = () => {
    return (
      Object.values(activeFilters).some(arr => arr.length > 0) ||
      startDate !== null || endDate !== null || startTime !== null || endTime !== null
    );
  };

  // Add a helper to sort by date descending
  const sortByDateDesc = (arr: CallData[]) =>
    arr.slice().sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Fetch call data
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const response = await apiService.fetchCalls();
        if (!response.success) {
          throw new Error(response.error || 'Failed to fetch data');
        }
        // Sort by date descending
        const sortedData = sortByDateDesc(Array.isArray(response.data) ? response.data : []);
        setCallData(sortedData);
        setFilteredData(sortedData);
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

  // Handle audio player
  useEffect(() => {
    if (selectedCall) {
      audioRef.current = new Audio(selectedCall.recording_url);
      audioRef.current.playbackRate = playbackSpeed;
      
      const handleTimeUpdate = () => {
        if (audioRef.current) {
          setAudioProgress((audioRef.current.currentTime / audioRef.current.duration) * 100);
        }
      };

      const handleEnded = () => {
        setIsPlaying(false);
        setAudioProgress(0);
      };

      audioRef.current.addEventListener('timeupdate', handleTimeUpdate);
      audioRef.current.addEventListener('ended', handleEnded);
      
      return () => {
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.removeEventListener('timeupdate', handleTimeUpdate);
          audioRef.current.removeEventListener('ended', handleEnded);
        }
        audioRef.current = null;
        setIsPlaying(false);
        setAudioProgress(0);
      };
    }
  }, [selectedCall, playbackSpeed]);

  // Set agent options and default filter
  useEffect(() => {
    if (callData.length > 0) {
      const uniqueAgents = Array.from(new Set(callData.map(call => call.agent_id)))
        .map(agentId => ({
          id: agentId,
          name: callData.find(call => call.agent_id === agentId)?.agent_name || 'Unknown Agent'
        }));
      setAgentOptions(uniqueAgents);

      // Set default agent filter
      const defaultAgent = uniqueAgents.find(agent => agent.name === 'UATshankarafoundation');
      if (defaultAgent) {
        setActiveFilters(prev => ({ ...prev, agents: [defaultAgent.id] }));
        setTempFilters(prev => ({ ...prev, agents: [defaultAgent.id] }));
        
        // Apply the filter immediately
        const filtered = callData.filter(call => call.agent_id === defaultAgent.id);
        setFilteredData(filtered);
      }
    }
  }, [callData]);

  const toggleFilter = (category: keyof FilterOptions, value: string) => {
    setTempFilters(prev => {
      const newFilters = { ...prev };
      if (newFilters[category].includes(value)) {
        newFilters[category] = newFilters[category].filter(v => v !== value);
      } else {
        newFilters[category] = [...newFilters[category], value];
      }
      return newFilters;
    });
  };

  const applyFilters = () => {
    setActiveFilters(tempFilters);
    let filtered = [...callData];

    // Search term filter
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter(call => 
        (call.call_id?.toLowerCase() || '').includes(searchLower) ||
        (call.from_number?.toLowerCase() || '').includes(searchLower) ||
        (call.to_number?.toLowerCase() || '').includes(searchLower) ||
        (call.transcript?.toLowerCase() || '').includes(searchLower) ||
        (call.call_summary?.toLowerCase() || '').includes(searchLower)
      );
    }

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

    // Apply all other filters
    if (tempFilters.status.length > 0) {
      filtered = filtered.filter(call => {
        const status = call.call_successful ? 'ended' : 'failed';
        return tempFilters.status.includes(status);
      });
    }

    if (tempFilters.sentiment.length > 0) {
      filtered = filtered.filter(call => 
        call.user_sentiment && tempFilters.sentiment.includes(call.user_sentiment)
      );
    }

    if (tempFilters.direction.length > 0) {
      filtered = filtered.filter(call => 
        call.direction && tempFilters.direction.includes(call.direction)
      );
    }

    if (tempFilters.call_type.length > 0) {
      filtered = filtered.filter(call => 
        call.call_type && tempFilters.call_type.includes(call.call_type)
      );
    }

    if (tempFilters.agents.length > 0) {
      filtered = filtered.filter(call => 
        call.agent_id && tempFilters.agents.includes(call.agent_id)
      );
    }

    if (tempFilters.disconnection_reason.length > 0) {
      filtered = filtered.filter(call => 
        call.disconnection_reason && tempFilters.disconnection_reason.includes(call.disconnection_reason)
      );
    }

    // Sort filtered data by date descending
    setFilteredData(sortByDateDesc(filtered));
  };

  // Reset filters function
  const resetFilters = () => {
    const defaultAgent = agentOptions.find(agent => agent.name === 'UATshankarafoundation');
    setTempFilters({
      status: [],
      sentiment: [],
      direction: [],
      call_type: [],
      agents: defaultAgent ? [defaultAgent.id] : [],
      disconnection_reason: [],
    });
    setStartDate(null);
    setEndDate(null);
    setStartTime(null);
    setEndTime(null);
    setActiveFilters({
      status: [],
      sentiment: [],
      direction: [],
      call_type: [],
      agents: defaultAgent ? [defaultAgent.id] : [],
      disconnection_reason: [],
    });
  };

  // Export to CSV function
  const exportToCSV = async () => {
    const headers = [
      'Date',
      'Call ID',
      'From',
      'To',
      'Duration (min)',
      'Status',
      'Sentiment',
      'Cost',
      'Summary',
      'Transcript',
      'Tool Calling Time',
      'Disconnection reason'
    ].join(',');

    const csvRows = filteredData.map(call => {
      const cleanText = (text: string) => text.replace(/[,"\n\r]/g, ' ');
      return [
        call.date,
        call.call_id,
        call.from_number,
        call.to_number,
        call.total_duration_minutes,
        call.call_successful ? 'Successful' : 'Failed',
        call.user_sentiment,
        call.cost.toFixed(3),
        cleanText(call.call_summary),
        cleanText(call.transcript),
        call.tool_calling_time,
        call.disconnection_reason
      ].join(',');
    });

    const csvContent = [headers, ...csvRows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `call_data_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Pagination helpers
  const getCurrentPageData = () => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredData.slice(startIndex, startIndex + itemsPerPage);
  };

  const totalPages = Math.ceil(filteredData.length / itemsPerPage);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  // Audio player controls
  const togglePlayPause = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleProgressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (audioRef.current) {
      const newTime = (parseFloat(e.target.value) / 100) * audioRef.current.duration;
      audioRef.current.currentTime = newTime;
      setAudioProgress(parseFloat(e.target.value));
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  };

  // Search handler
  const handleSearch = (term: string) => {
    setSearchTerm(term);
    if (term) {
      applyFilters();
    } else {
      setFilteredData(callData);
    }
  };

  // Format time helper
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Highlight search term in transcript
  const highlightSearchTerm = (text: string, term: string) => {
    if (!term) return text;
    const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escapedTerm})`, 'gi');
    return text.replace(regex, '<mark style="background: #facc15; color: #000; padding: 0 2px; border-radius: 2px;">$1</mark>');
  };

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#0B0F1A] flex items-center justify-center">
        <div className="text-red-500 text-xl">{error}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0F1A] text-white p-6">
      <div className="max-w-[1800px] mx-auto">
        {/* Header Section */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-red-400">SEF Call Logs</h1>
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
          <div className="flex items-center gap-4">
            <Link to="/sef_dashboard" className="dashboard-header-btn bg-gray-700/50 hover:bg-gray-600/50">
              Back to Dashboard
            </Link>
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
            <ExportButton onExport={exportToCSV} />
          </div>
        </div>

        {/* Search Bar */}
        <div className="mb-8">
          <div className="relative">
            <input
              type="text"
              placeholder="Search by call ID, phone numbers, transcript..."
              className="w-full pl-4 pr-4 py-3 bg-gray-800/50 border border-gray-700 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              onChange={(e) => handleSearch(e.target.value)}
              value={searchTerm}
            />
          </div>
        </div>

        {/* Call Data Table */}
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
              {getCurrentPageData().map((call, idx) => (
                <tr 
                  key={call.call_id} 
                  className="border-b border-gray-800 hover:bg-gray-800/30 cursor-pointer"
                  onClick={() => setSelectedCall(call)}
                >
                  <td className="px-4 py-3 text-sm text-gray-300">{(currentPage - 1) * itemsPerPage + idx + 1}</td>
                  <td className="px-4 py-3 text-sm text-gray-300">{call.date}</td>
                  <td className="px-4 py-3 text-sm text-gray-300">{call.call_id}</td>
                  <td className="px-4 py-3 text-sm text-gray-300">{call.from_number}</td>
                  <td className="px-4 py-3 text-sm text-gray-300">{call.to_number}</td>
                  <td className="px-4 py-3 text-sm text-gray-300">{formatDuration(call.total_duration_minutes)}</td>
                  <td className="px-4 py-3 text-sm">
                    <span className={`px-2 py-1 rounded-full text-xs ${
                      call.call_successful ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                    }`}>
                      {call.call_successful ? 'Successful' : 'Failed'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <span className={`px-2 py-1 rounded-full text-xs ${
                      call.user_sentiment === 'Positive' ? 'bg-green-500/20 text-green-400' :
                      call.user_sentiment === 'Negative' ? 'bg-red-500/20 text-red-400' :
                      'bg-gray-500/20 text-gray-400'
                    }`}>
                      {call.user_sentiment}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-300">${call.cost.toFixed(3)}</td>
                  <td className="px-4 py-3 text-sm">
                    <span className={`px-2 py-1 rounded-full text-xs ${
                      call.direction === 'inbound' ? 'bg-blue-500/20 text-blue-400' : 'bg-purple-500/20 text-purple-400'
                    }`}>
                      {call.direction}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <span className="px-2 py-1 rounded-full text-xs bg-gray-500/20 text-gray-400">
                      {call.call_type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-300">{call.agent_name}</td>
                  <td className="px-4 py-3 text-sm text-gray-300">{call.tool_calling_time}</td>
                  <td className="px-4 py-3 text-sm text-gray-300">{formatDisconnectionReason(call.disconnection_reason)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex justify-center items-center gap-2 mt-6">
          <button
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
            className={`w-10 h-10 flex items-center justify-center rounded-lg text-lg ${
              currentPage === 1 ? 'bg-gray-800/30 text-gray-500 cursor-not-allowed' : 'bg-gray-800/50 text-gray-300 hover:bg-gray-700/50'
            }`}
          >
            &#60;
          </button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
            <button
              key={page}
              onClick={() => handlePageChange(page)}
              className={`w-10 h-10 flex items-center justify-center rounded-lg text-lg ${
                currentPage === page ? 'bg-primary text-white' : 'bg-gray-800/50 text-gray-300 hover:bg-gray-700/50'
              }`}
            >
              {page}
            </button>
          ))}
          <button
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className={`w-10 h-10 flex items-center justify-center rounded-lg text-lg ${
              currentPage === totalPages ? 'bg-gray-800/30 text-gray-500 cursor-not-allowed' : 'bg-gray-800/50 text-gray-300 hover:bg-gray-700/50'
            }`}
          >
            &#62;
          </button>
        </div>

        {/* Filter Panel */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="fixed inset-0 bg-black/50 flex items-start justify-center pt-20 px-4 z-50"
              onClick={(e) => {
                if (e.target === e.currentTarget) setShowFilters(false);
              }}
            >
              <div className="bg-[#1a1f2e] rounded-lg p-6 w-full max-w-4xl">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-semibold">Filters</h2>
                  <button
                    onClick={() => setShowFilters(false)}
                    className="text-gray-400 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Date Range */}
                  <div>
                    <h3 className="text-sm font-medium text-gray-300 mb-4">Date Range</h3>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm text-gray-400 mb-1">Start Date</label>
                        <DatePicker
                          selected={startDate}
                          onChange={(date) => setStartDate(date)}
                          className="w-full px-3 py-2 bg-gray-800/30 border border-gray-700 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                          dateFormat="MM/dd/yyyy"
                          placeholderText="Select start date"
                        />
                      </div>
                      <div>
                        <label className="block text-sm text-gray-400 mb-1">End Date</label>
                        <DatePicker
                          selected={endDate}
                          onChange={(date) => setEndDate(date)}
                          className="w-full px-3 py-2 bg-gray-800/30 border border-gray-700 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                          dateFormat="MM/dd/yyyy"
                          placeholderText="Select end date"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Time Range */}
                  <div>
                    <h3 className="text-sm font-medium text-gray-300 mb-4">Time Range</h3>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm text-gray-400 mb-1">Start Time</label>
                        <DatePicker
                          selected={startTime}
                          onChange={(time) => setStartTime(time)}
                          showTimeSelect
                          showTimeSelectOnly
                          timeIntervals={15}
                          timeCaption="Time"
                          dateFormat="h:mm aa"
                          className="w-full px-3 py-2 bg-gray-800/30 border border-gray-700 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                          placeholderText="Select start time"
                        />
                      </div>
                      <div>
                        <label className="block text-sm text-gray-400 mb-1">End Time</label>
                        <DatePicker
                          selected={endTime}
                          onChange={(time) => setEndTime(time)}
                          showTimeSelect
                          showTimeSelectOnly
                          timeIntervals={15}
                          timeCaption="Time"
                          dateFormat="h:mm aa"
                          className="w-full px-3 py-2 bg-gray-800/30 border border-gray-700 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                          placeholderText="Select end time"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-6">
                  <h3 className="text-sm font-medium text-gray-300 mb-4">Filters</h3>
                  <div className="flex gap-2 mb-4">
                    {['Status', 'Sentiment', 'Direction', 'Call Type', 'Agent', 'Disconnection'].map((tab, idx) => (
                      <button
                        key={idx}
                        onClick={() => setActiveFilterTab(idx)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium ${
                          activeFilterTab === idx
                            ? 'bg-primary text-white'
                            : 'bg-gray-800/30 text-gray-400 hover:bg-gray-700/50'
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>

                  <div className="bg-gray-800/30 rounded-lg p-4">
                    {activeFilterTab === 0 && (
                      <div className="grid grid-cols-2 gap-3">
                        {filterOptions.status.map((status) => (
                          <label key={status} className="flex items-center h-11 px-3 bg-gray-700/30 rounded-lg hover:bg-gray-700/50 transition-colors cursor-pointer">
                            <input
                              type="checkbox"
                              checked={tempFilters.status.includes(status)}
                              onChange={() => toggleFilter('status', status)}
                              className="form-checkbox h-4 w-4 text-primary border-gray-600 bg-gray-700"
                            />
                            <span className="text-gray-300 text-sm ml-2">{status.charAt(0).toUpperCase() + status.slice(1)}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {activeFilterTab === 1 && (
                      <div className="grid grid-cols-3 gap-3">
                        {filterOptions.sentiment.map((sentiment) => (
                          <label key={sentiment} className="flex items-center h-11 px-3 bg-gray-700/30 rounded-lg hover:bg-gray-700/50 transition-colors cursor-pointer">
                            <input
                              type="checkbox"
                              checked={tempFilters.sentiment.includes(sentiment)}
                              onChange={() => toggleFilter('sentiment', sentiment)}
                              className="form-checkbox h-4 w-4 text-primary border-gray-600 bg-gray-700"
                            />
                            <span className="text-gray-300 text-sm ml-2">{sentiment}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {activeFilterTab === 2 && (
                      <div className="grid grid-cols-2 gap-3">
                        {filterOptions.direction.map((direction) => (
                          <label key={direction} className="flex items-center h-11 px-3 bg-gray-700/30 rounded-lg hover:bg-gray-700/50 transition-colors cursor-pointer">
                            <input
                              type="checkbox"
                              checked={tempFilters.direction.includes(direction)}
                              onChange={() => toggleFilter('direction', direction)}
                              className="form-checkbox h-4 w-4 text-primary border-gray-600 bg-gray-700"
                            />
                            <span className="text-gray-300 text-sm ml-2">{direction.charAt(0).toUpperCase() + direction.slice(1)}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {activeFilterTab === 3 && (
                      <div className="grid grid-cols-2 gap-3">
                        {filterOptions.call_type.map((type) => (
                          <label key={type} className="flex items-center h-11 px-3 bg-gray-700/30 rounded-lg hover:bg-gray-700/50 transition-colors cursor-pointer">
                            <input
                              type="checkbox"
                              checked={tempFilters.call_type.includes(type)}
                              onChange={() => toggleFilter('call_type', type)}
                              className="form-checkbox h-4 w-4 text-primary border-gray-600 bg-gray-700"
                            />
                            <span className="text-gray-300 text-sm ml-2">{type.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {activeFilterTab === 4 && (
                      <div className="grid grid-cols-3 gap-3 max-h-[200px] overflow-y-auto pr-2">
                        {agentOptions.map((agent) => (
                          <label key={agent.id} className="flex items-center h-11 px-3 bg-gray-700/30 rounded-lg hover:bg-gray-700/50 transition-colors cursor-pointer">
                            <input
                              type="checkbox"
                              checked={tempFilters.agents.includes(agent.id)}
                              onChange={() => toggleFilter('agents', agent.id)}
                              className="form-checkbox h-4 w-4 text-primary border-gray-600 bg-gray-700"
                            />
                            <span className="text-gray-300 text-sm ml-2 truncate">{agent.name}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {activeFilterTab === 5 && (
                      <div className="grid grid-cols-2 gap-3">
                        {filterOptions.disconnection_reason.map((reason) => (
                          <label key={reason} className="flex items-center h-11 px-3 bg-gray-700/30 rounded-lg hover:bg-gray-700/50 transition-colors cursor-pointer">
                            <input
                              type="checkbox"
                              checked={tempFilters.disconnection_reason.includes(reason)}
                              onChange={() => toggleFilter('disconnection_reason', reason)}
                              className="form-checkbox h-4 w-4 text-primary border-gray-600 bg-gray-700"
                            />
                            <span className="text-gray-300 text-sm ml-2">{formatDisconnectionReason(reason)}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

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
                    Apply Filters
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Call Details Side Panel */}
        <AnimatePresence>
          {selectedCall && (
            <motion.div
              initial={{ opacity: 0, x: 300 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 300 }}
              className="fixed right-0 top-0 bottom-0 w-full max-w-2xl bg-[#1a1f2e] shadow-xl p-6 overflow-y-auto z-50"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-semibold">Call Details</h2>
                <button
                  onClick={() => setSelectedCall(null)}
                  className="text-gray-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              
              

              <div className="space-y-6">
                {/* Call Information */}
                <div>
                  <h3 className="text-sm font-medium text-gray-400 mb-3">Call Information</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-gray-800/30 p-4 rounded-lg">
                      <span className="block text-xs text-gray-500">Call ID</span>
                      <span className="text-sm text-gray-300">{selectedCall.call_id}</span>
                    </div>
                    <div className="bg-gray-800/30 p-4 rounded-lg">
                      <span className="block text-xs text-gray-500">Date & Time</span>
                      <span className="text-sm text-gray-300">{selectedCall.date}</span>
                    </div>
                    <div className="bg-gray-800/30 p-4 rounded-lg">
                      <span className="block text-xs text-gray-500">Duration</span>
                      <span className="text-sm text-gray-300">{formatDuration(selectedCall.total_duration_minutes)}</span>
                    </div>
                    <div className="bg-gray-800/30 p-4 rounded-lg">
                      <span className="block text-xs text-gray-500">Cost</span>
                      <span className="text-sm text-gray-300">${selectedCall.cost.toFixed(3)}</span>
                    </div>
                  </div>
                </div>
{/* Call Details Action Buttons */}
              {/* <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
                <button onClick={() => setShowAIMessage(true)} className="bg-gray-800/50 hover:bg-gray-700/50 text-gray-200 font-medium py-2 rounded-lg text-xs">Sentiment</button>
                <button onClick={() => setShowAIMessage(true)} className="bg-gray-800/50 hover:bg-gray-700/50 text-gray-200 font-medium py-2 rounded-lg text-xs">Customer Emotion Journey</button>
                <button onClick={() => setShowAIMessage(true)} className="bg-gray-800/50 hover:bg-gray-700/50 text-gray-200 font-medium py-2 rounded-lg text-xs">Topic Identification</button>
                <button onClick={() => setShowAIMessage(true)} className="bg-gray-800/50 hover:bg-gray-700/50 text-gray-200 font-medium py-2 rounded-lg text-xs">Primary Call Intent</button>
                <button onClick={() => setShowAIMessage(true)} className="bg-gray-800/50 hover:bg-gray-700/50 text-gray-200 font-medium py-2 rounded-lg text-xs">Transfer Reason</button>
                <button onClick={() => setShowAIMessage(true)} className="bg-gray-800/50 hover:bg-gray-700/50 text-gray-200 font-medium py-2 rounded-lg text-xs">Competitors Mentioned</button>
                <button onClick={() => setShowAIMessage(true)} className="bg-gray-800/50 hover:bg-gray-700/50 text-gray-200 font-medium py-2 rounded-lg text-xs">Key Themes Identified</button>
                <button onClick={() => setShowAIMessage(true)} className="bg-gray-800/50 hover:bg-gray-700/50 text-gray-200 font-medium py-2 rounded-lg text-xs">Overall Context</button>
              </div> */}
                {/* Call Recording */}
                {selectedCall.recording_url && (
                  <div>
                    <h3 className="text-sm font-medium text-gray-400 mb-3">Call Recording</h3>
                    <div className="bg-gray-800/30 p-4 rounded-lg">
                      <div className="flex items-center gap-4 mb-4">
                        <button
                          onClick={togglePlayPause}
                          className="w-10 h-10 flex items-center justify-center rounded-full bg-primary hover:bg-primary/90 transition-colors"
                        >
                          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        </button>
                        <div className="flex-1">
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={audioProgress}
                            onChange={handleProgressChange}
                            className="w-full"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          {[1, 1.5, 2].map((speed) => (
                            <button
                              key={speed}
                              onClick={() => handleSpeedChange(speed)}
                              className={`px-2 py-1 rounded text-xs ${
                                playbackSpeed === speed
                                  ? 'bg-primary text-white'
                                  : 'bg-gray-700/50 text-gray-400 hover:bg-gray-600/50'
                              }`}
                            >
                              {speed}x
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Call Summary */}
                <div>
                  <h3 className="text-sm font-medium text-gray-400 mb-3">Call Summary</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
                    <button onClick={() => setShowAIMessage(true)} className="bg-gray-800/50 hover:bg-gray-700/50 text-gray-200 font-medium py-2 rounded-lg text-xs">Sentiment</button>
                    <button onClick={() => setShowAIMessage(true)} className="bg-gray-800/50 hover:bg-gray-700/50 text-gray-200 font-medium py-2 rounded-lg text-xs">Customer Emotion Journey</button>
                    <button onClick={() => setShowAIMessage(true)} className="bg-gray-800/50 hover:bg-gray-700/50 text-gray-200 font-medium py-2 rounded-lg text-xs">Topic Identification</button>
                    <button onClick={() => setShowAIMessage(true)} className="bg-gray-800/50 hover:bg-gray-700/50 text-gray-200 font-medium py-2 rounded-lg text-xs">Primary Call Intent</button>
                    <button onClick={() => setShowAIMessage(true)} className="bg-gray-800/50 hover:bg-gray-700/50 text-gray-200 font-medium py-2 rounded-lg text-xs">Transfer Reason</button>
                    <button onClick={() => setShowAIMessage(true)} className="bg-gray-800/50 hover:bg-gray-700/50 text-gray-200 font-medium py-2 rounded-lg text-xs">Competitors Mentioned</button>
                    <button onClick={() => setShowAIMessage(true)} className="bg-gray-800/50 hover:bg-gray-700/50 text-gray-200 font-medium py-2 rounded-lg text-xs">Key Themes Identified</button>
                    <button onClick={() => setShowAIMessage(true)} className="bg-gray-800/50 hover:bg-gray-700/50 text-gray-200 font-medium py-2 rounded-lg text-xs">Overall Context</button>
                  </div>
                  {showAIMessage && (
                    <div className="text-red-400 text-sm mb-4">AI integration coming soon</div>
                  )}
                  <div className="bg-gray-800/30 p-4 rounded-lg">
                    <p className="text-sm text-gray-300 whitespace-pre-wrap">{selectedCall.call_summary}</p>
                  </div>
                </div>

                {/* Transcript */}
                <div>
                  <h3 className="text-sm font-medium text-gray-400 mb-3">Transcript</h3>
                  <div className="bg-gray-800/30 p-4 rounded-lg">
                    <div
                      className="text-sm text-gray-300 whitespace-pre-wrap"
                      dangerouslySetInnerHTML={{
                        __html: highlightSearchTerm(selectedCall.transcript, searchTerm)
                      }}
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default SefCallLogs; 