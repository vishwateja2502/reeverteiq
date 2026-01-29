// import React, { useState, useEffect, useRef } from 'react';
// import { motion, AnimatePresence } from 'framer-motion';
// import { Clock, Calendar, Search, Download, Filter, X, Play, Pause } from 'lucide-react';
// import { apiService, type CallData } from '../config/api';

// interface FilterOptions {
//   status: string[];
//   sentiment: string[];
//   direction: string[];
//   call_type: string[];
//   agents: string[];
//   disconnection_reason: string[];
// }

// const Dashboard = () => {
//   const [currentTime, setCurrentTime] = useState(new Date());
//   const [searchTerm, setSearchTerm] = useState('');
//   const [callData, setCallData] = useState<CallData[]>([]);
//   const [filteredData, setFilteredData] = useState<CallData[]>([]);
//   const [selectedCall, setSelectedCall] = useState<CallData | null>(null);
//   const [isPlaying, setIsPlaying] = useState(false);
//   const [audioProgress, setAudioProgress] = useState(0);
//   const [playbackSpeed, setPlaybackSpeed] = useState(1);
//   const [isLoading, setIsLoading] = useState(true);
//   const [error, setError] = useState<string | null>(null);
//   const audioRef = useRef<HTMLAudioElement | null>(null);
//   const [showFilters, setShowFilters] = useState(false);
//   const [activeFilters, setActiveFilters] = useState<FilterOptions>({
//     status: [],
//     sentiment: [],
//     direction: [],
//     call_type: [],
//     agents: [],
//     disconnection_reason: [],
//   });
//   const [agentOptions, setAgentOptions] = useState<{id: string, name: string}[]>([]);

//   const filterOptions: FilterOptions = {
//     status: ['ended', 'failed'],
//     sentiment: ['Positive', 'Neutral', 'Negative'],
//     direction: ['inbound', 'outbound'],
//     call_type: ['phone_call', 'web_call'],
//     agents: [],
//     disconnection_reason: ['user_hangup', 'agent_hangup', 'call_transfer'],
//   };

//   // Fetch call data
//   useEffect(() => {
//     const fetchData = async () => {
//       setIsLoading(true);
//       try {
//         const response = await apiService.fetchCalls();
//         if (response.error) {
//           throw new Error(response.error.message);
//         }
//         setCallData(response.data);
//         setFilteredData(response.data);
//       } catch (err) {
//         setError(err instanceof Error ? err.message : 'Failed to fetch data');
//       } finally {
//         setIsLoading(false);
//       }
//     };

//     fetchData();
//   }, []);

//   useEffect(() => {
//     const timer = setInterval(() => {
//       setCurrentTime(new Date());
//     }, 1000);

//     return () => clearInterval(timer);
//   }, []);

//   useEffect(() => {
//     if (selectedCall) {
//       audioRef.current = new Audio(selectedCall.recording_url);
//       audioRef.current.playbackRate = playbackSpeed;
      
//       const handleTimeUpdate = () => {
//         if (audioRef.current) {
//           setAudioProgress((audioRef.current.currentTime / audioRef.current.duration) * 100);
//         }
//       };

//       const handleEnded = () => {
//         setIsPlaying(false);
//         setAudioProgress(0);
//       };

//       audioRef.current.addEventListener('timeupdate', handleTimeUpdate);
//       audioRef.current.addEventListener('ended', handleEnded);
      
//       return () => {
//         if (audioRef.current) {
//           audioRef.current.pause();
//           audioRef.current.removeEventListener('timeupdate', handleTimeUpdate);
//           audioRef.current.removeEventListener('ended', handleEnded);
//         }
//         audioRef.current = null;
//         setIsPlaying(false);
//         setAudioProgress(0);
//       };
//     }
//   }, [selectedCall, playbackSpeed]);

//   useEffect(() => {
//     if (callData.length > 0) {
//       const uniqueAgents = Array.from(new Set(callData.map(call => call.agent_id)))
//         .map(agentId => ({
//           id: agentId,
//           name: callData.find(call => call.agent_id === agentId)?.agent_name || 'Unknown Agent'
//         }));
//       setAgentOptions(uniqueAgents);
//     }
//   }, [callData]);

//   const applyFilters = () => {
//     let filtered = [...callData];

//     if (searchTerm) {
//       filtered = filtered.filter(call => 
//         call.call_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
//         call.from_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
//         call.to_number.toLowerCase().includes(searchTerm.toLowerCase())
//       );
//     }

//     if (activeFilters.status.length > 0) {
//       filtered = filtered.filter(call => activeFilters.status.includes(call.call_status));
//     }

//     if (activeFilters.sentiment.length > 0) {
//       filtered = filtered.filter(call => activeFilters.sentiment.includes(call.user_sentiment));
//     }

//     if (activeFilters.direction.length > 0) {
//       filtered = filtered.filter(call => activeFilters.direction.includes(call.direction));
//     }

//     if (activeFilters.call_type.length > 0) {
//       filtered = filtered.filter(call => activeFilters.call_type.includes(call.call_type));
//     }

//     if (activeFilters.agents.length > 0) {
//       filtered = filtered.filter(call => activeFilters.agents.includes(call.agent_id));
//     }
    
//     if (activeFilters.disconnection_reason.length > 0) {
//       filtered = filtered.filter(call => activeFilters.disconnection_reason.includes(call.disconnection_reason));
//     }

//     setFilteredData(filtered);
//   };

//   useEffect(() => {
//     applyFilters();
//   }, [searchTerm, activeFilters, callData]);

//   const handleSearch = (term: string) => {
//     setSearchTerm(term);
//   };

//   const toggleFilter = (category: keyof FilterOptions, value: string) => {
//     setActiveFilters(prev => {
//       const newFilters = { ...prev };
//       if (newFilters[category].includes(value)) {
//         newFilters[category] = newFilters[category].filter(v => v !== value);
//       } else {
//         newFilters[category] = [...newFilters[category], value];
//       }
//       return newFilters;
//     });
//   };

//   const togglePlayPause = () => {
//     if (audioRef.current) {
//       if (isPlaying) {
//         audioRef.current.pause();
//       } else {
//         audioRef.current.play();
//       }
//       setIsPlaying(!isPlaying);
//     }
//   };

//   const handleProgressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
//     if (audioRef.current) {
//       const newTime = (parseFloat(e.target.value) / 100) * audioRef.current.duration;
//       audioRef.current.currentTime = newTime;
//       setAudioProgress(parseFloat(e.target.value));
//     }
//   };

//   const handleSpeedChange = (speed: number) => {
//     setPlaybackSpeed(speed);
//     if (audioRef.current) {
//       audioRef.current.playbackRate = speed;
//     }
//   };

//   const formatTime = (seconds: number) => {
//     const mins = Math.floor(seconds / 60);
//     const secs = Math.floor(seconds % 60);
//     return `${mins}:${secs.toString().padStart(2, '0')}`;
//   };

//   const exportToCSV = () => {
//     const headers = [
//       'Date',
//       'Call ID',
//       'From',
//       'To',
//       'Duration (min)',
//       'Status',
//       'Sentiment',
//       'Cost',
//       'Summary',
//       'Transcript',
//       'Tool Calling Time',
//       'Disconection reason'
//     ].join(',');

//     const csvRows = filteredData.map(call => {
//       const cleanText = (text: string) => text.replace(/[,"\n\r]/g, ' ');
      
//       return [
//         call.date,
//         call.call_id,
//         call.from_number,
//         call.to_number,
//         call.total_duration_minutes,
//         call.call_successful ? 'Successful' : 'Failed',
//         call.user_sentiment,
//         call.cost.toFixed(3),
//         cleanText(call.call_summary),
//         cleanText(call.transcript),
//         call.tool_calling_time, // Added fallback in case the field is undefined
//         call.disconnection_reason
//       ].join(',');
//     });

//     const csvContent = [headers, ...csvRows].join('\n');

//     const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
//     const link = document.createElement('a');
//     const url = URL.createObjectURL(blob);
    
//     link.setAttribute('href', url);
//     link.setAttribute('download', `call_data_${new Date().toISOString().split('T')[0]}.csv`);
//     link.style.visibility = 'hidden';
//     document.body.appendChild(link);
//     link.click();
//     document.body.removeChild(link);
//   };

//   if (isLoading) {
//     return (
//       <div className="min-h-screen bg-[#0B0F1A] flex items-center justify-center">
//         <div className="animate-spin rounded-full h-32 w-32 border-t-2 border-b-2 border-primary"></div>
//       </div>
//     );
//   }

//   if (error) {
//     return (
//       <div className="min-h-screen bg-[#0B0F1A] flex items-center justify-center">
//         <div className="text-red-500 text-xl">{error}</div>
//       </div>
//     );
//   }

//   return (
//     <div className="min-h-screen bg-[#0B0F1A] w-full">
//       <div className="w-[80%] mx-auto px-4 py-8">
//         <motion.div
//           initial={{ opacity: 0, y: 20 }}
//           animate={{ opacity: 1, y: 0 }}
//           transition={{ duration: 0.8 }}
//         >
//           {/* Header Section */}
//           <div className="flex flex-wrap justify-between items-center mb-8">
//             <div>
//               <h1 className="text-3xl font-bold gradient-text">Welcome, Admin</h1>
//               <div className="flex items-center gap-4 mt-2 text-gray-400">
//                 <div className="flex items-center">
//                   <Calendar className="w-4 h-4 mr-2" />
//                   {currentTime.toLocaleDateString()}
//                 </div>
//                 <div className="flex items-center">
//                   <Clock className="w-4 h-4 mr-2" />
//                   {currentTime.toLocaleTimeString()}
//                 </div>
//               </div>
//             </div>
            
//             <div className="flex gap-4">
//               <button 
//                 className={`btn-secondary ${showFilters ? 'bg-primary' : ''}`}
//                 onClick={() => setShowFilters(!showFilters)}
//               >
//                 <Filter className="w-4 h-4 mr-2" />
//                 Filters
//               </button>
//               <button 
//                 className="btn-primary"
//                 onClick={exportToCSV}
//               >
//                 <Download className="w-4 h-4 mr-2" />
//                 Export
//               </button>
//             </div>
//           </div>

//           {/* Filter Panel */}
//           <AnimatePresence>
//             {showFilters && (
//               <motion.div
//                 initial={{ opacity: 0, height: 0 }}
//                 animate={{ opacity: 1, height: 'auto' }}
//                 exit={{ opacity: 0, height: 0 }}
//                 className="mb-8 bg-gray-800/30 rounded-lg p-6"
//               >
//                 <div className="grid grid-cols-3 gap-6">
//                   {/* Status Filters */}
//                   <div>
//                     <h3 className="text-sm font-medium text-gray-300 mb-3">Status</h3>
//                     <div className="space-y-2">
//                       {filterOptions.status.map((status) => (
//                         <label key={status} className="flex items-center space-x-2">
//                           <input
//                             type="checkbox"
//                             checked={activeFilters.status.includes(status)}
//                             onChange={() => toggleFilter('status', status)}
//                             className="form-checkbox text-primary rounded border-gray-600 bg-gray-700"
//                           />
//                           <span className="text-gray-300 capitalize">{status}</span>
//                         </label>
//                       ))}
//                     </div>
//                   </div>

//                   {/* Sentiment Filters */}
//                   <div>
//                     <h3 className="text-sm font-medium text-gray-300 mb-3">Sentiment</h3>
//                     <div className="space-y-2">
//                       {filterOptions.sentiment.map((sentiment) => (
//                         <label key={sentiment} className="flex items-center space-x-2">
//                           <input
//                             type="checkbox"
//                             checked={activeFilters.sentiment.includes(sentiment)}
//                             onChange={() => toggleFilter('sentiment', sentiment)}
//                             className="form-checkbox text-primary rounded border-gray-600 bg-gray-700"
//                           />
//                           <span className="text-gray-300">{sentiment}</span>
//                         </label>
//                       ))}
//                     </div>
//                   </div>

//                   {/* Direction Filters */}
//                   <div>
//                     <h3 className="text-sm font-medium text-gray-300 mb-3">Direction</h3>
//                     <div className="space-y-2">
//                       {filterOptions.direction.map((direction) => (
//                         <label key={direction} className="flex items-center space-x-2">
//                           <input
//                             type="checkbox"
//                             checked={activeFilters.direction.includes(direction)}
//                             onChange={() => toggleFilter('direction', direction)}
//                             className="form-checkbox text-primary rounded border-gray-600 bg-gray-700"
//                           />
//                           <span className="text-gray-300 capitalize">{direction}</span>
//                         </label>
//                       ))}
//                     </div>
//                   </div>

//                   {/* Call Type Filters */}
//                   <div>
//                     <h3 className="text-sm font-medium text-gray-300 mb-3">Call Type</h3>
//                     <div className="space-y-2">
//                       {filterOptions.call_type.map((type) => (
//                         <label key={type} className="flex items-center space-x-2">
//                           <input
//                             type="checkbox"
//                             checked={activeFilters.call_type.includes(type)}
//                             onChange={() => toggleFilter('call_type', type)}
//                             className="form-checkbox text-primary rounded border-gray-600 bg-gray-700"
//                           />
//                           <span className="text-gray-300 capitalize">{type}</span>
//                         </label>
//                       ))}
//                     </div>
//                   </div>

//                   {/* Agent Filters */}
//                   <div>
//                     <h3 className="text-sm font-medium text-gray-300 mb-3">Agents</h3>
//                     <div className="space-y-2">
//                       {agentOptions.map((agent) => (
//                         <label key={agent.id} className="flex items-center space-x-2">
//                           <input
//                             type="checkbox"
//                             checked={activeFilters.agents.includes(agent.id)}
//                             onChange={() => toggleFilter('agents', agent.id)}
//                             className="form-checkbox text-primary rounded border-gray-600 bg-gray-700"
//                           />
//                           <span className="text-gray-300">{agent.name}</span>
//                         </label>
//                       ))}
//                     </div>
//                   </div>
//                   {/* Disconnection reason Filters */}
//                   <div>
//                     <h3 className="text-sm font-medium text-gray-300 mb-3">Disconnection Reason</h3>
//                     <div className="space-y-2">
//                       {filterOptions.disconnection_reason.map((reason) => (
//                         <label key={reason} className="flex items-center space-x-2">
//                           <input
//                             type="checkbox"
//                             checked={activeFilters.disconnection_reason.includes(reason)}
//                             onChange={() => toggleFilter('disconnection_reason', reason)}
//                             className="form-checkbox text-primary rounded border-gray-600 bg-gray-700"
//                           />
//                           <span className="text-gray-300 capitalize">{reason}</span>
//                         </label>
//                       ))}
//                     </div>
//                   </div>
                  

//                 </div>
//               </motion.div>
//             )}
//           </AnimatePresence>

//           {/* Search Bar */}
//           <div className="mb-8">
//             <div className="relative">
//               <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" />
//               <input
//                 type="text"
//                 placeholder="Search by call ID, phone number..."
//                 className="w-full pl-12 pr-4 py-3 bg-gray-800/50 border border-gray-700 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
//                 onChange={(e) => handleSearch(e.target.value)}
//                 value={searchTerm}
//               />
//             </div>
//           </div>

//           {/* Call Data Table */}
//           <div className="overflow-x-auto">
//             <table className="w-full">
//               <thead>
//                 <tr className="border-b border-gray-800">
//                   <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Date</th>
//                   <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Call ID</th>
//                   <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">From</th>
//                   <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">To</th>
//                   <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Duration</th>
//                   <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Status</th>
//                   <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Sentiment</th>
//                   <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Cost</th>
//                   <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Direction</th>
//                   <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Call Type</th>
//                   <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Agent Name</th>
//                   <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Tool Calling Time</th>
//                   <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Disconnection reason</th>
//                 </tr>
//               </thead>
//               <tbody>
//                 {filteredData.map((call) => (
//                   <tr 
//                     key={call.call_id} 
//                     className="border-b border-gray-800 hover:bg-gray-800/30 cursor-pointer"
//                     onClick={() => setSelectedCall(call)}
//                   >
//                     <td className="px-4 py-3 text-sm text-gray-300">{call.date}</td>
//                     <td className="px-4 py-3 text-sm text-gray-300">{call.call_id}</td>
//                     <td className="px-4 py-3 text-sm text-gray-300">{call.from_number}</td>
//                     <td className="px-4 py-3 text-sm text-gray-300">{call.to_number}</td>
//                     <td className="px-4 py-3 text-sm text-gray-300">{call.total_duration_minutes} min</td>
//                     <td className="px-4 py-3 text-sm">
//                       <span className={`px-2 py-1 rounded-full text-xs ${
//                         call.call_successful ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
//                       }`}>
//                         {call.call_successful ? 'Successful' : 'Failed'}
//                       </span>
//                     </td>
//                     <td className="px-4 py-3 text-sm">
//                       <span className={`px-2 py-1 rounded-full text-xs ${
//                         call.user_sentiment === 'Positive' ? 'bg-green-500/20 text-green-400' :
//                         call.user_sentiment === 'Negative' ? 'bg-red-500/20 text-red-400' :
//                         'bg-gray-500/20 text-gray-400'
//                       }`}>
//                         {call.user_sentiment}
//                       </span>
//                     </td>
//                     <td className="px-4 py-3 text-sm text-gray-300">${call.cost.toFixed(3)}</td>
//                     <td className="px-4 py-3 text-sm">
//                       <span className={`px-2 py-1 rounded-full text-xs ${
//                         call.direction === 'inbound' ? 'bg-green-500/20 text-green-400' : 'bg-blue-500/20 text-blue-400'
//                       }`}>
//                         {call.direction === 'inbound' ? 'Inbound' : 'Outbound'}
//                       </span>
//                     </td>
//                     <td className="px-4 py-3 text-sm">
//                       <span className={`px-2 py-1 rounded-full text-xs ${
//                         call.call_type === 'phone_call' ? 'bg-purple-500/20 text-purple-400' : 'bg-orange-500/20 text-orange-400'
//                       }`}>
//                         {call.call_type === 'phone_call' ? 'Phone Call' : 'Web Call'}
//                       </span>
//                     </td>
//                     <td className="px-4 py-3 text-sm">
//                       <span className="px-2 py-1 rounded-full text-xs bg-indigo-500/20 text-indigo-400">
//                         {call.agent_name}
//                       </span>
//                     </td>
//                     <td className="px-4 py-3 text-sm text-gray-300">{call.tool_calling_time}</td>
//                     <td className="px-4 py-3 text-sm text-gray-300">{call.disconnection_reason}</td>
//                   </tr>
//                 ))}
//               </tbody>
//             </table>
//           </div>
//         </motion.div>
//       </div>

//       {/* Side Panel */}
//       <AnimatePresence>
//         {selectedCall && (
//           <motion.div
//             initial={{ x: '100%' }}
//             animate={{ x: 0 }}
//             exit={{ x: '100%' }}
//             transition={{ type: 'tween', duration: 0.3 }}
//             className="fixed top-0 right-0 w-[500px] h-full bg-gray-900/95 backdrop-blur-sm border-l border-gray-800 overflow-y-auto"
//           >
//             <div className="p-6">
//               <div className="flex justify-between items-center mb-6">
//                 <h2 className="text-xl font-semibold gradient-text">Call Details</h2>
//                 <button 
//                   onClick={() => setSelectedCall(null)}
//                   className="text-gray-400 hover:text-white transition-colors"
//                 >
//                   <X className="w-6 h-6" />
//                 </button>
//               </div>

//               {/* Audio Player */}
//               <div className="bg-gray-800/50 rounded-lg p-4 mb-6">
//                 <div className="flex flex-col space-y-4">
//                   {/* Play/Pause Button */}
//                   <button
//                     onClick={togglePlayPause}
//                     className="btn-primary w-full flex items-center justify-center"
//                   >
//                     {isPlaying ? (
//                       <><Pause className="w-4 h-4 mr-2" /> Pause</>
//                     ) : (
//                       <><Play className="w-4 h-4 mr-2" /> Play Recording</>
//                     )}
//                   </button>

//                   {/* Progress Slider */}
//                   <div className="flex items-center space-x-2">
//                     <span className="text-sm text-gray-400">
//                       {audioRef.current ? formatTime(audioRef.current.currentTime) : '0:00'}
//                     </span>
//                     <input
//                       type="range"
//                       min="0"
//                       max="100"
//                       value={audioProgress}
//                       onChange={handleProgressChange}
//                       className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
//                     />
//                     <span className="text-sm text-gray-400">
//                       {audioRef.current ? formatTime(audioRef.current.duration || 0) : '0:00'}
//                     </span>
//                   </div>

//                   {/* Playback Speed Controls */}
//                   <div className="flex justify-center space-x-2">
//                     {[0.5, 1, 1.5, 2].map((speed) => (
//                       <button
//                         key={speed}
//                         onClick={() => handleSpeedChange(speed)}
//                         className={`px-3 py-1 rounded ${
//                           playbackSpeed === speed
//                             ? 'bg-primary text-white'
//                             : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
//                         }`}
//                       >
//                         {speed}x
//                       </button>
//                     ))}
//                   </div>
//                 </div>
//               </div>

//               {/* Call Information */}
//               <div className="space-y-6">
//                 <div>
//                   <h3 className="text-sm font-medium text-gray-400 mb-2">Call Summary</h3>
//                   <p className="text-gray-300">{selectedCall.call_summary}</p>
//                 </div>

//                 <div>
//                   <h3 className="text-sm font-medium text-gray-400 mb-2">Transcript</h3>
//                   <div className="bg-gray-800/30 rounded-lg p-4">
//                     <pre className="text-gray-300 whitespace-pre-wrap font-mono text-sm">
//                       {selectedCall.transcript}
//                     </pre>
//                   </div>
//                 </div>

//                 <div className="grid grid-cols-2 gap-4">
//                   <div>
//                     <h3 className="text-sm font-medium text-gray-400 mb-2">Call Status</h3>
//                     <span className={`px-2 py-1 rounded-full text-xs ${
//                       selectedCall.call_successful ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
//                     }`}>
//                       {selectedCall.call_successful ? 'Successful' : 'Failed'}
//                     </span>
//                   </div>

//                   <div>
//                     <h3 className="text-sm font-medium text-gray-400 mb-2">User Sentiment</h3>
//                     <span className={`px-2 py-1 rounded-full text-xs ${
//                       selectedCall.user_sentiment === 'Positive' ? 'bg-green-500/20 text-green-400' :
//                       selectedCall.user_sentiment === 'Negative' ? 'bg-red-500/20 text-red-400' :
//                       'bg-gray-500/20 text-gray-400'
//                     }`}>
//                       {selectedCall.user_sentiment}
//                     </span>
//                   </div>
//                 </div>

//                 <div>
//                   <h3 className="text-sm font-medium text-gray-400 mb-2">Technical Details</h3>
//                   <div className="grid grid-cols-2 gap-4 text-sm">
//                     <div>
//                       <p className="text-gray-400">Latency (min)</p>
//                       <p className="text-gray-300">{selectedCall.latency_min}ms</p>
//                     </div>
//                     <div>
//                       <p className="text-gray-400">Latency (max)</p>
//                       <p className="text-gray-300">{selectedCall.latency_max}ms</p>
//                     </div>
//                     <div>
//                       <p className="text-gray-400">Latency (p99)</p>
//                       <p className="text-gray-300">{selectedCall.latency_p99}ms</p>
//                     </div>
//                     <div>
//                       <p className="text-gray-400">Disconnection</p>
//                       <p className="text-gray-300">{selectedCall.disconnection_reason}</p>
//                     </div>
//                   </div>
//                 </div>
//               </div>
//             </div>
//           </motion.div>
//         )}
//       </AnimatePresence>
//     </div>
//   );
// };

// export default Dashboard;