import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, Calendar, Search, Download, Filter, X, Play, Pause, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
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

const Dashboard = () => {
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
  const [backendResponse, setBackendResponse] = useState<string | null>(null);

  const filterOptions: FilterOptions = {
    status: ['ended', 'failed'],
    sentiment: ['Positive', 'Neutral', 'Negative'],
    direction: ['inbound', 'outbound'],
    call_type: ['phone_call', 'web_call'],
    agents: [],
    disconnection_reason: ['user_hangup', 'agent_hangup', 'call_transfer'],
  };

  // Add a helper function to format disconnection reason
  const formatDisconnectionReason = (reason: string) => {
    const reasonMap: { [key: string]: string } = {
      'user_hangup': 'User hangup',
      'agent_hangup': 'Agent hangup',
      'call_transfer': 'Call transfer'
    };
    return reasonMap[reason] || reason;
  };

  // Add this function to format duration
  const formatDuration = (durationInMinutes: number) => {
    const minutes = Math.floor(durationInMinutes);
    const seconds = Math.round((durationInMinutes - minutes) * 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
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
        // Ensure we're setting arrays, and sort by date descending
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
  }, []); // Only run once on component mount

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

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
        
        // Create full date-time objects for comparison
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

        // Check if call is within the date-time range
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

    // Status filter
    if (tempFilters.status.length > 0) {
      filtered = filtered.filter(call => {
        const status = call.call_successful ? 'ended' : 'failed';
        return tempFilters.status.includes(status);
      });
    }

    // Sentiment filter
    if (tempFilters.sentiment.length > 0) {
      filtered = filtered.filter(call => 
        call.user_sentiment && tempFilters.sentiment.includes(call.user_sentiment)
      );
    }

    // Direction filter
    if (tempFilters.direction.length > 0) {
      filtered = filtered.filter(call => 
        call.direction && tempFilters.direction.includes(call.direction)
      );
    }
    
    // Call type filter
    if (tempFilters.call_type.length > 0) {
      filtered = filtered.filter(call => 
        call.call_type && tempFilters.call_type.includes(call.call_type)
      );
    }

    // Agents filter
    if (tempFilters.agents.length > 0) {
      filtered = filtered.filter(call => 
        call.agent_id && tempFilters.agents.includes(call.agent_id)
      );
    }
    
    // Disconnection reason filter
    if (tempFilters.disconnection_reason.length > 0) {
      filtered = filtered.filter(call => {
        return call.disconnection_reason && tempFilters.disconnection_reason.includes(call.disconnection_reason);
      });
    }

    // Sort filtered data by date descending
    setFilteredData(sortByDateDesc(filtered));
  };

  // Update useEffect to handle date/time changes
  useEffect(() => {
    if (searchTerm || startDate || endDate || startTime || endTime) {
    applyFilters();
    } else {
      setFilteredData(callData);
    }
  }, [searchTerm, startDate, endDate, startTime, endTime, callData]);

  const handleSearch = (term: string) => {
    setSearchTerm(term);
  };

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

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const exportToCSV = async () => {
    return new Promise<void>((resolve) => {
      try {
        // Process data in chunks to handle large datasets
        const processData = () => {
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
      'Disconection reason'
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

          return [headers, ...csvRows].join('\n');
        };

        // Process the data
        const csvContent = processData();
        
        // Create blob and URL
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
        
        // Create download link
        const link = document.createElement('a');
        link.href = url;
        link.download = `call_data_${new Date().toISOString().split('T')[0]}.csv`;
        
        // Add to document and trigger download
    document.body.appendChild(link);
    link.click();

        // Use requestAnimationFrame to ensure the download dialog appears
        const checkDownload = () => {
          // Keep checking until the download starts
          if (document.body.contains(link)) {
            requestAnimationFrame(checkDownload);
          } else {
            URL.revokeObjectURL(url);
            resolve();
          }
        };

        // Start checking for download
        requestAnimationFrame(checkDownload);
      } catch (error) {
        console.error('Export failed:', error);
        resolve();
      }
    });
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const getCurrentPageData = () => {
    if (!Array.isArray(filteredData)) {
      return [];
    }
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredData.slice(startIndex, endIndex);
  };

  const totalPages = Math.ceil(filteredData.length / itemsPerPage);

  const handleDateSelect = (date: Date) => {
    setSelectedDate(date);
  };

  // Add function to handle month navigation
  const changeMonth = (offset: number) => {
    const newMonth = new Date(currentMonth);
    newMonth.setMonth(newMonth.getMonth() + offset);
    setCurrentMonth(newMonth);
  };

  // Update generateCalendarDays to use currentMonth
  const generateCalendarDays = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const days = [];
    
    // Add empty cells for days before the first day of the month
    for (let i = 0; i < firstDay.getDay(); i++) {
      days.push(null);
    }
    
    // Add days of the month
    for (let i = 1; i <= lastDay.getDate(); i++) {
      days.push(new Date(year, month, i));
    }
    
    return days;
  };

  const handleRefresh = async () => {
    setIsLoading(true);
    try {
        // Force refresh data
        await fetch('http://localhost:5000/refresh', {
            method: 'POST'
        });
        
        // Fetch fresh data
        const response = await apiService.fetchCalls();
        if (!response.success) {
            throw new Error(response.error || 'Failed to fetch data');
        }
        
        setCallData(sortByDateDesc(response.data));
        setFilteredData(sortByDateDesc(response.data));
    } catch (err) {
        console.error("Error refreshing data:", err);
        setError(err instanceof Error ? err.message : 'Failed to refresh data');
    } finally {
        setIsLoading(false);
    }
  };

  // Add reset filters function
  const resetFilters = () => {
    setTempFilters({
      status: [],
      sentiment: [],
      direction: [],
      call_type: [],
      agents: [],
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
      agents: [],
      disconnection_reason: [],
    });
    setFilteredData(callData);
  };

  // Add a helper to check if any filter is applied
  const isAnyFilterApplied = () => {
    return (
      Object.values(tempFilters).some(arr => arr.length > 0) ||
      startDate || endDate || startTime || endTime
    );
  };

  // Helper to highlight search term in transcript
  const highlightSearchTerm = (text: string, term: string) => {
    if (!term) return text;
    const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escapedTerm})`, 'gi');
    return text.replace(regex, '<mark style="background: #facc15; color: #000; padding: 0 2px; border-radius: 2px;">$1</mark>');
  };

  const handleButtonClick = async (buttonName: string) => {
    if (!selectedCall) return;
    try {
      const res = await fetch('http://localhost:8000/button-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          button_name: buttonName,
          transcript: selectedCall.transcript,
        }),
      });
      const data = await res.json();
      setBackendResponse(data.result);
    } catch (err) {
      setBackendResponse('Error contacting backend');
    }
  };

  if (isLoading) {
    return (
      <div className="relative">
        <DashboardSkeleton />
        <div className="absolute inset-0 flex items-center justify-center z-10">
          <div className="animate-spin rounded-full h-24 w-24 border-t-4 border-b-4 border-primary"></div>
        </div>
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

  return (
    <div className="min-h-screen bg-[#0B0F1A] text-white p-6">
      <div className="max-w-[1800px] mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-red-400">Welcome, Admin</h1>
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
          <div className="flex items-center gap-6">
            <Link to="/" className="dashboard-header-btn bg-gray-700/50 hover:bg-gray-600/50">
              Home
            </Link>
            <Link to="/analytics" className="dashboard-header-btn bg-gray-700/50 hover:bg-gray-600/50">
              Analytics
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

        {/* Filter Panel */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-8 bg-gray-800/30 rounded-lg p-6"
            >
              {/* Selected Filters Summary */}
              <div className="mb-6">
                <h3 className="text-sm font-medium text-gray-300 mb-4">Selected Filters</h3>
                <div className="bg-gray-800/30 rounded-lg p-4">
                  {Object.entries(tempFilters).some(([_, values]) => values.length > 0) || startDate || endDate ? (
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
                      
                      {/* Status Tags */}
                      {tempFilters.status.map((status) => (
                        <span key={status} className="inline-flex items-center px-3 py-1 rounded-full text-xs bg-primary/20 text-primary">
                          Status: {status}
                          <button
                            onClick={() => toggleFilter('status', status)}
                            className="ml-2 hover:text-white"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}

                      {/* Sentiment Tags */}
                      {tempFilters.sentiment.map((sentiment) => (
                        <span key={sentiment} className="inline-flex items-center px-3 py-1 rounded-full text-xs bg-primary/20 text-primary">
                          Sentiment: {sentiment}
                          <button
                            onClick={() => toggleFilter('sentiment', sentiment)}
                            className="ml-2 hover:text-white"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}

                      {/* Direction Tags */}
                      {tempFilters.direction.map((direction) => (
                        <span key={direction} className="inline-flex items-center px-3 py-1 rounded-full text-xs bg-primary/20 text-primary">
                          Direction: {direction}
                          <button
                            onClick={() => toggleFilter('direction', direction)}
                            className="ml-2 hover:text-white"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}

                      {/* Call Type Tags */}
                      {tempFilters.call_type.map((type) => (
                        <span key={type} className="inline-flex items-center px-3 py-1 rounded-full text-xs bg-primary/20 text-primary">
                          Type: {type.replace('_', ' ')}
                          <button
                            onClick={() => toggleFilter('call_type', type)}
                            className="ml-2 hover:text-white"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}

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

                      {/* Disconnection Tags */}
                      {tempFilters.disconnection_reason.map((reason) => (
                        <span key={reason} className="inline-flex items-center px-3 py-1 rounded-full text-xs bg-primary/20 text-primary">
                          Disconnection: {formatDisconnectionReason(reason)}
                          <button
                            onClick={() => toggleFilter('disconnection_reason', reason)}
                            className="ml-2 hover:text-white"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-400 text-sm">No filters selected</p>
                  )}
                </div>
              </div>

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

              {/* Filter Categories */}
              <div className="space-y-6">
                {/* Filter Tabs */}
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {['Status', 'Sentiment', 'Direction', 'Call Type', 'Agents', 'Disconnection'].map((tab, index) => (
                    <button
                      key={tab}
                      onClick={() => setActiveFilterTab(index)}
                      className={`px-6 py-2 rounded-lg text-sm font-medium whitespace-nowrap min-w-[120px] flex items-center justify-center ${
                        activeFilterTab === index
                          ? 'bg-primary text-white'
                          : 'bg-gray-700/50 text-gray-300 hover:bg-gray-600/50'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                {/* Filter Options */}
                <div className="bg-gray-800/30 rounded-lg p-4">
                  {activeFilterTab === 0 && (
                    <div className="grid grid-cols-3 gap-3">
                      {filterOptions.status.map((status) => (
                        <label key={status} className="flex items-center h-11 px-3 bg-gray-700/30 rounded-lg hover:bg-gray-700/50 transition-colors cursor-pointer">
                          <input
                            type="checkbox"
                            checked={tempFilters.status.includes(status)}
                            onChange={() => toggleFilter('status', status)}
                            className="form-checkbox h-4 w-4 text-primary rounded border-gray-600 bg-gray-700"
                          />
                          <span className="text-gray-300 capitalize text-sm ml-2">{status}</span>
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
                            className="form-checkbox h-4 w-4 text-primary rounded border-gray-600 bg-gray-700"
                          />
                          <span className="text-gray-300 text-sm ml-2">{sentiment}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {activeFilterTab === 2 && (
                    <div className="grid grid-cols-3 gap-3">
                      {filterOptions.direction.map((direction) => (
                        <label key={direction} className="flex items-center h-11 px-3 bg-gray-700/30 rounded-lg hover:bg-gray-700/50 transition-colors cursor-pointer">
                          <input
                            type="checkbox"
                            checked={tempFilters.direction.includes(direction)}
                            onChange={() => toggleFilter('direction', direction)}
                            className="form-checkbox h-4 w-4 text-primary rounded border-gray-600 bg-gray-700"
                          />
                          <span className="text-gray-300 capitalize text-sm ml-2">{direction}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {activeFilterTab === 3 && (
                    <div className="grid grid-cols-3 gap-3">
                      {filterOptions.call_type.map((type) => (
                        <label key={type} className="flex items-center h-11 px-3 bg-gray-700/30 rounded-lg hover:bg-gray-700/50 transition-colors cursor-pointer">
                          <input
                            type="checkbox"
                            checked={tempFilters.call_type.includes(type)}
                            onChange={() => toggleFilter('call_type', type)}
                            className="form-checkbox h-4 w-4 text-primary rounded border-gray-600 bg-gray-700"
                          />
                          <span className="text-gray-300 capitalize text-sm ml-2">{type.replace('_', ' ')}</span>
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
                            className="form-checkbox h-4 w-4 text-primary rounded border-gray-600 bg-gray-700"
                          />
                          <span className="text-gray-300 text-sm ml-2 truncate">{agent.name}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {activeFilterTab === 5 && (
                    <div className="grid grid-cols-3 gap-3">
                      {filterOptions.disconnection_reason.map((reason) => (
                        <label key={reason} className="flex items-center h-11 px-3 bg-gray-700/30 rounded-lg hover:bg-gray-700/50 transition-colors cursor-pointer">
                          <input
                            type="checkbox"
                            checked={tempFilters.disconnection_reason.includes(reason)}
                            onChange={() => toggleFilter('disconnection_reason', reason)}
                            className="form-checkbox h-4 w-4 text-primary rounded border-gray-600 bg-gray-700"
                          />
                          <span className="text-gray-300 text-sm ml-2">{formatDisconnectionReason(reason)}</span>
                        </label>
                      ))}
                    </div>
                  )}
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
                  onClick={() => {
                    applyFilters();
                    setShowFilters(false);
                  }}
                  className="flex-1 px-6 py-3 rounded-lg bg-primary hover:bg-primary/90 text-white font-medium transition-colors"
                >
                  Set Filters
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Search Bar */}
        <div className="mb-8">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search by call ID, phone number, or conversation content..."
              className="w-full pl-12 pr-4 py-3 bg-gray-800/50 border border-gray-700 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              onChange={(e) => handleSearch(e.target.value)}
              value={searchTerm}
            />
            {searchTerm && (
              <button
                onClick={() => handleSearch('')}
                className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-300"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {searchTerm && filteredData.length > 0 && (
            <div className="mt-2 text-sm text-gray-400">
              Found {filteredData.length} results for "{searchTerm}"
            </div>
          )}
          {searchTerm && filteredData.length === 0 && (
            <div className="mt-2 text-sm text-gray-400">
              No results found for "{searchTerm}"
            </div>
          )}
        </div>

        {/* Call Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full">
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
                      call.direction === 'inbound' ? 'bg-green-500/20 text-green-400' : 'bg-blue-500/20 text-blue-400'
                    }`}>
                      {call.direction === 'inbound' ? 'Inbound' : 'Outbound'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <span className={`inline-flex px-2 py-1 rounded-full text-xs whitespace-nowrap ${
                      call.call_type === 'phone_call' 
                        ? 'bg-purple-500/20 text-purple-400' 
                        : 'bg-orange-500/20 text-orange-400'
                    }`}>
                      {call.call_type === 'phone_call' ? 'Phone Call' : 'Web Call'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <span className="px-2 py-1 rounded-full text-xs bg-indigo-500/20 text-indigo-400">
                      {call.agent_name}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-300">{call.tool_calling_time}</td>
                  <td className="px-4 py-3 text-sm text-gray-300">
                    {formatDisconnectionReason(call.disconnection_reason)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="mt-6 flex justify-center items-center space-x-4">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className={`p-2 rounded-lg ${
                currentPage === 1
                  ? 'bg-gray-800/30 text-gray-500 cursor-not-allowed'
                  : 'bg-gray-800/50 text-gray-300 hover:bg-gray-700/50'
              }`}
              aria-label="Previous page"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="flex space-x-2">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5) {
                  // If total pages is 5 or less, show all pages
                  pageNum = i + 1;
                } else {
                  // If more than 5 pages, show current page and surrounding pages
                  if (currentPage <= 3) {
                    // At the start, show first 5 pages
                    pageNum = i + 1;
                  } else if (currentPage >= totalPages - 2) {
                    // At the end, show last 5 pages
                    pageNum = totalPages - 4 + i;
                  } else {
                    // In the middle, show current page and 2 pages on each side
                    pageNum = currentPage - 2 + i;
                  }
                }
                
                return (
                  <button
                    key={pageNum}
                    onClick={() => handlePageChange(pageNum)}
                    className={`w-10 h-10 flex items-center justify-center rounded-lg transition-colors ${
                      currentPage === pageNum
                        ? 'bg-primary text-white'
                        : 'bg-gray-800/50 text-gray-300 hover:bg-gray-700/50'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
              {totalPages > 5 && currentPage < totalPages - 2 && (
                <>
                  <span className="w-10 h-10 flex items-center justify-center text-gray-400">...</span>
                  <button
                    onClick={() => handlePageChange(totalPages)}
                    className={`w-10 h-10 flex items-center justify-center rounded-lg transition-colors bg-gray-800/50 text-gray-300 hover:bg-gray-700/50`}
                  >
                    {totalPages}
                  </button>
                </>
              )}
            </div>

            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className={`p-2 rounded-lg ${
                currentPage === totalPages
                  ? 'bg-gray-800/30 text-gray-500 cursor-not-allowed'
                  : 'bg-gray-800/50 text-gray-300 hover:bg-gray-700/50'
              }`}
              aria-label="Next page"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      {/* Side Panel */}
      <AnimatePresence>
        {selectedCall && (
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween', duration: 0.3 }}
            className="fixed top-0 right-0 w-[500px] h-full bg-gray-900/95 backdrop-blur-sm border-l border-gray-800 overflow-y-auto"
          >
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-semibold gradient-text">Call Details</h2>
                <button 
                  onClick={() => setSelectedCall(null)}
                  className="text-gray-400 hover:text-white transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Audio Player */}
              <div className="bg-gray-800/50 rounded-lg p-4 mb-6">
                <div className="flex flex-col space-y-4">
                  {/* Play/Pause Button */}
                  <button
                    onClick={togglePlayPause}
                    className="btn-primary w-full flex items-center justify-center"
                  >
                    {isPlaying ? (
                      <><Pause className="w-4 h-4 mr-2" /> Pause</>
                    ) : (
                      <><Play className="w-4 h-4 mr-2" /> Play Recording</>
                    )}
                  </button>

                  {/* Progress Slider */}
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-400">
                      {audioRef.current ? formatTime(audioRef.current.currentTime) : '0:00'}
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={audioProgress}
                      onChange={handleProgressChange}
                      className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                    />
                    <span className="text-sm text-gray-400">
                      {audioRef.current ? formatTime(audioRef.current.duration || 0) : '0:00'}
                    </span>
                  </div>

                  {/* Playback Speed Controls */}
                  <div className="flex justify-center space-x-2">
                    {[0.5, 1, 1.5, 2].map((speed) => (
                      <button
                        key={speed}
                        onClick={() => handleSpeedChange(speed)}
                        className={`px-3 py-1 rounded ${
                          playbackSpeed === speed
                            ? 'bg-primary text-white'
                            : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                        }`}
                      >
                        {speed}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Call Information */}
              <div className="space-y-6">
                <div className="flex flex-wrap gap-2 mb-2">
                  {[
                    "Sentiment",
                    "Customer Emotion Journey",
                    "Topic Identification",
                    "Primary Call Intent",
                    "Transfer Reason",
                    "Competitors Mentioned",
                    "Key Themes Identified",
                    "Overall Context"
                  ].map((label) => (
                    <button
                      key={label}
                      className="px-4 py-2 rounded-lg bg-gray-800/50 text-gray-200 text-sm font-medium border border-gray-700 hover:bg-gray-700 transition"
                      type="button"
                      onClick={() => handleButtonClick(label)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* BACKEND RESPONSE */}
                {backendResponse && (
                  <div className="mt-2 text-primary text-sm">{backendResponse}</div>
                  
                  // <div className="mt-2 text-primary text-sm">{"AI integration coming soon"}</div>
                )}

                <div>
                  <h3 className="text-sm font-medium text-gray-400 mb-2">Call Summary</h3>
                  <p className="text-gray-300">{selectedCall.call_summary}</p>
                </div>

                <div>
                  <h3 className="text-sm font-medium text-gray-400 mb-2">Transcript</h3>
                  <div className="bg-gray-800/30 rounded-lg p-4">
                    {searchTerm ? (
                      <pre className="text-gray-300 whitespace-pre-wrap font-mono text-sm" style={{lineHeight: '1.6'}}
                        dangerouslySetInnerHTML={{
                          __html: highlightSearchTerm(selectedCall.transcript, searchTerm)
                        }}
                      />
                    ) : (
                    <pre className="text-gray-300 whitespace-pre-wrap font-mono text-sm">
                      {selectedCall.transcript}
                    </pre>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h3 className="text-sm font-medium text-gray-400 mb-2">Call Status</h3>
                    <span className={`px-2 py-1 rounded-full text-xs ${
                      selectedCall.call_successful ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                    }`}>
                      {selectedCall.call_successful ? 'Successful' : 'Failed'}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-medium text-gray-400 mb-2">User Sentiment</h3>
                    <span className={`px-2 py-1 rounded-full text-xs ${
                      selectedCall.user_sentiment === 'Positive' ? 'bg-green-500/20 text-green-400' :
                      selectedCall.user_sentiment === 'Negative' ? 'bg-red-500/20 text-red-400' :
                      'bg-gray-500/20 text-gray-400'
                    }`}>
                      {selectedCall.user_sentiment}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-medium text-gray-400 mb-2">Technical Details</h3>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-400">Latency (min)</p>
                      <p className="text-gray-300">{selectedCall.latency_min}ms</p>
                    </div>
                    <div>
                      <p className="text-gray-400">Latency (max)</p>
                      <p className="text-gray-300">{selectedCall.latency_max}ms</p>
                    </div>
                    <div>
                      <p className="text-gray-400">Latency (p99)</p>
                      <p className="text-gray-300">{selectedCall.latency_p99}ms</p>
                    </div>
                    <div>
                      <p className="text-gray-400">Disconnection</p>
                      <p className="text-gray-300">{formatDisconnectionReason(selectedCall.disconnection_reason)}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Dashboard;