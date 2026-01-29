import React, { useEffect, useState, useRef, useMemo } from 'react';
import Papa from 'papaparse';
import { Clock, Calendar, Filter, Download, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import 'leaflet/dist/leaflet.css';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import useDataWorker from '../hooks/useDataWorker';
import performanceMonitor, { startFiltering, endFiltering, startStreaming, endStreaming } from '../utils/performanceMonitor';

const ITEMS_PER_PAGE = 50;
const ASYNC_CHUNK_SIZE = 80000; // SPEED: Process 80K records at a time (matches backend)  
const RENDER_BATCH_SIZE = 80000; // SPEED: Update UI every 80K records for optimal performance

// CSV export helper
function exportToCSV(data: any[], headers: string[], filename: string) {
  if (!data.length) return;
  const csvRows = [headers.join(',')];
  data.forEach(row => {
    const values = headers.map(h => {
      let val = row[h] ?? '';
      if (typeof val === 'string') val = val.replace(/[",\n\r]/g, ' ');
      return `"${val}"`;
    });
    csvRows.push(values.join(','));
  });
  const csvContent = csvRows.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Async data processing utilities
const processDataChunkAsync = (chunk: any[], searchTerm: string, headers: string[]) => {
  return new Promise<any[]>((resolve) => {
    // Use setTimeout to make it async and non-blocking
    setTimeout(() => {
      if (!searchTerm) {
        resolve(chunk);
        return;
      }
      
      const lower = searchTerm.toLowerCase();
      const filtered = chunk.filter((row) =>
        headers.some((header) =>
          String(row[header] || '').toLowerCase().includes(lower)
        )
      );
      resolve(filtered);
    }, 0);
  });
};

const processGeoFilterAsync = (
  chunk: any[], 
  centerLat: number, 
  centerLon: number, 
  radiusMiles: number,
  headers: string[]
) => {
  return new Promise<any[]>((resolve) => {
    setTimeout(() => {
      if (!headers.includes('field_lat_value') || !headers.includes('field_lon_value')) {
        resolve(chunk);
        return;
      }
      
      const filtered = chunk.filter((row) => {
        const customerLat = parseFloat(row['field_lat_value']?.toString() || '');
        const customerLon = parseFloat(row['field_lon_value']?.toString() || '');
        
        if (isNaN(customerLat) || isNaN(customerLon)) {
          return false;
        }
        
        const distance = calculateDistance(centerLat, centerLon, customerLat, customerLon);
        return distance <= radiusMiles;
      });
      
      resolve(filtered);
    }, 0);
  });
};

// Helper function moved outside component
const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  if (isNaN(lat1) || isNaN(lon1) || isNaN(lat2) || isNaN(lon2)) {
    return Infinity;
  }
  
  const R = 3958.8; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};

const SefDashboard: React.FC = () => {
  const [data, setData] = useState<any[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [filteredData, setFilteredData] = useState<any[]>([]);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [showFilters, setShowFilters] = useState(false);
  const [eventLatitude, setEventLatitude] = useState<string>('');
  const [eventLongitude, setEventLongitude] = useState<string>('');
  const [radiusMiles, setRadiusMiles] = useState<number>(0);
  const [pendingEventLatitude, setPendingEventLatitude] = useState<string>('');
  const [pendingEventLongitude, setPendingEventLongitude] = useState<string>('');
  const [pendingRadiusMiles, setPendingRadiusMiles] = useState<number>(0);
  const [recentLatitudes, setRecentLatitudes] = useState<string[]>([]);
  const [recentLongitudes, setRecentLongitudes] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [pageSize, setPageSize] = useState(1000);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamProgress, setStreamProgress] = useState(0);
  const [streamComplete, setStreamComplete] = useState(false);
  const [allDataLoaded, setAllDataLoaded] = useState(false);
  const [streamedData, setStreamedData] = useState<any[]>([]);
  const [loadPageCount, setLoadPageCount] = useState(1000);
  
  // New async processing states
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [backgroundProcessing, setBackgroundProcessing] = useState(false);
  const [processingQueue, setProcessingQueue] = useState<any[]>([]);
  const [workerProcessedCount, setWorkerProcessedCount] = useState(0);
  const [useWebWorker, setUseWebWorker] = useState(true);
  const [eventInfo, setEventInfo] = useState('');

  const topScrollRef = useRef<HTMLDivElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const processingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize data worker
  const { processData: processDataWithWorker, cancelProcessing, isWorkerSupported } = useDataWorker(
    (progress, total, processedCount) => {
      setProcessingProgress((progress / total) * 100);
      if (processedCount !== undefined) {
        setWorkerProcessedCount(processedCount);
      }
    },
    (error) => {
      console.error('Worker error:', error);
      setIsProcessing(false);
      setProcessingProgress(0);
    }
  );

  const isAnyFilterApplied = eventLatitude !== '' || eventLongitude !== '' || radiusMiles !== 0;

  // Sync scroll positions
  const syncScroll = (source: 'top' | 'table') => {
    if (source === 'top' && topScrollRef.current && tableScrollRef.current) {
      tableScrollRef.current.scrollLeft = topScrollRef.current.scrollLeft;
    } else if (source === 'table' && topScrollRef.current && tableScrollRef.current) {
      topScrollRef.current.scrollLeft = tableScrollRef.current.scrollLeft;
    }
  };

  // Load initial data with pagination
  useEffect(() => {
    loadPageData(1);
  }, []);

  const loadPageData = async (page: number, search: string = '') => {
    try {
      setIsLoading(true);
      const response = await fetch(`http://localhost:3000/api/live-data?page=${page}&page_size=${pageSize}&search=${search}`);
      const json = await response.json();
      
      if (json.success) {
        if (page === 1) {
          setHeaders(json.data.length ? Object.keys(json.data[0]) : []);
          setData(json.data);
          setFilteredData(json.data);
        } else {
          // Append data for subsequent pages
          setData(prev => [...prev, ...json.data]);
          setFilteredData(prev => [...prev, ...json.data]);
        }
        
        setCurrentPage(json.pagination.current_page);
        setTotalPages(json.pagination.total_pages);
        setTotalRecords(json.pagination.total_records);
        
        console.log(`Loaded page ${page}: ${json.data.length} records. Total: ${json.pagination.total_records}`);
      } else {
        console.error('Failed to load data:', json.error);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // PARALLEL DATA FETCHING - Multiple concurrent requests
  const loadAllDataStreamingAsync = async () => {
    setIsStreaming(true);
    setStreamProgress(0);
    setStreamedData([]);
    setBackgroundProcessing(true);
    setStreamComplete(false);
    startStreaming();
    
    // Create abort controller for cancellation
    abortControllerRef.current = new AbortController();
    
    // DIRECT STREAMING APPROACH - Use the stream endpoint for ALL data
    console.log('🚀 Starting direct stream for all data...');
    
    try {
      const response = await fetch('http://localhost:3000/api/stream-data', {
        signal: abortControllerRef.current.signal
      });
      const reader = response.body?.getReader();
      
      if (!reader) {
        throw new Error('No response body');
      }
      
      const decoder = new TextDecoder();
      let buffer = '';
      let allStreamedData: any[] = [];
      let tempBuffer: any[] = [];
      let processedCount = 0;
      
      console.log('🎯 Starting to read stream...');
      
      while (true) {
        const { done, value } = await reader.read();
        
        if (done) {
          console.log(`✅ Stream completed! Total records: ${allStreamedData.length.toLocaleString()}`);
          
          // Final update to show complete dataset
          setAllDataLoaded(true);
          setStreamComplete(true);
          setData(allStreamedData);
          setFilteredData(allStreamedData);
          setHeaders(allStreamedData.length ? Object.keys(allStreamedData[0]) : []);
          setTotalRecords(allStreamedData.length);
          setCurrentPage(1);
          setStreamedData(allStreamedData);
          setStreamProgress(allStreamedData.length);
          
          break;
        }
        
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              console.log('📨 Received stream data:', data.type, data.records?.length || 0, 'records', 'total:', data.total_sent || 0);
              
              switch (data.type) {
                case 'start':
                  break;
                  
                case 'data':
                  // PARALLEL SPEED: Direct concatenation for maximum performance
                  allStreamedData = allStreamedData.concat(data.records);
                  
                  // PARALLEL SPEED: Minimal state updates
                  const currentTotal = allStreamedData.length;
                  
                  // Only update UI every 80K records for speed
                  if (currentTotal === data.records.length || currentTotal % RENDER_BATCH_SIZE === 0) {
                    setData([...allStreamedData]);
                    setFilteredData([...allStreamedData]);
                    if (currentTotal === data.records.length) {
                      setHeaders(Object.keys(allStreamedData[0]));
                    }
                    setTotalRecords(currentTotal);
                    setStreamedData([...allStreamedData]);
                    setStreamProgress(currentTotal);
                    setCurrentPage(1);
                  }
                  
                  console.log(`🚀 PARALLEL: Streamed ${currentTotal.toLocaleString()} records`);
                  break;
                  
                case 'complete':
                  console.log(`🎯 Stream marked complete! Total: ${allStreamedData.length.toLocaleString()} records`);
                  setAllDataLoaded(true);
                  setStreamComplete(true);
                  break;
                  
                case 'error':
                  console.error('Stream error:', data.message);
                  break;
                  
                case 'end':
                  console.log('Stream ended');
                  break;
              }
            } catch (e) {
              console.error('Error parsing stream data:', e);
            }
          }
        }
      }
      
      console.log(`🏁 Stream processing completed with ${allStreamedData.length.toLocaleString()} total records`);
      
    } catch (error: any) {
      if (error.name === 'AbortError') {
        // Stream aborted by user
      } else {
        // Fallback: Try to load data via regular API
        try {
          const response = await fetch(`http://localhost:3000/api/live-data?page=1&page_size=${totalRecords}`);
          const json = await response.json();
          if (json.success && json.data.length > 0) {
            setData(json.data);
            setFilteredData(json.data);
            setHeaders(Object.keys(json.data[0]));
            setAllDataLoaded(true);
          }
        } catch (fallbackError) {
          // Fallback failed
        }
      }
    } finally {
      // End performance monitoring for streaming
      endStreaming();
      
      setIsStreaming(false);
      setBackgroundProcessing(false);
      abortControllerRef.current = null;
    }
  };

  // EXTREME: Zero-overhead chunk processing
const processChunkAsync = async (chunk: any[], startIndex: number) => {
  // NO LOGGING, NO DELAYS - PURE SPEED
  return;
};

  // Cancel streaming
  const cancelStreaming = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setIsStreaming(false);
    setBackgroundProcessing(false);
  };

  const handleLoadMore = async () => {
    setIsLoading(true);
    const pagesToLoad = Math.min(loadPageCount, totalPages - currentPage);
    for (let i = 1; i <= pagesToLoad; i++) {
      await loadPageData(currentPage + i, searchTerm);
    }
    setCurrentPage(currentPage + pagesToLoad);
    setIsLoading(false);
  };

  const handleSearch = (term: string) => {
    setSearchTerm(term);
    setCurrentPage(1);
    loadPageData(1, term);
  };

  // Enhanced async filtering with Web Worker support
  const applyFiltersAsync = async (
    sourceData: any[], 
    searchTerm: string, 
    eventLat: string, 
    eventLon: string, 
    radius: number
  ) => {
    setIsProcessing(true);
    setProcessingProgress(0);
    setWorkerProcessedCount(0);
    
    // Start performance monitoring
    const method = (useWebWorker && isWorkerSupported && sourceData.length > 5000) ? 'worker' : 'async';
    startFiltering(sourceData.length, method);
    
    try {
      // Use Web Worker if available and enabled, otherwise fallback to async processing
      if (useWebWorker && isWorkerSupported && sourceData.length > 5000) {
        console.log('Using Web Worker for data processing...');
        
        const geoFilter = (eventLat && eventLon && radius > 0) ? {
          centerLat: parseFloat(eventLat),
          centerLon: parseFloat(eventLon),
          radiusMiles: radius
        } : undefined;
        
        const filteredResult = await processDataWithWorker({
          data: sourceData,
          searchTerm,
          headers,
          geoFilter,
          chunkSize: ASYNC_CHUNK_SIZE
        });
        
        setFilteredData(filteredResult);
        console.log(`Web Worker processed ${sourceData.length.toLocaleString()} records → ${filteredResult.length.toLocaleString()} results`);
      } else {
        console.log('Using fallback async processing...');
        
        // Fallback to original async processing
        const chunks = [];
        for (let i = 0; i < sourceData.length; i += ASYNC_CHUNK_SIZE) {
          chunks.push(sourceData.slice(i, i + ASYNC_CHUNK_SIZE));
        }
        
        let filteredResult: any[] = [];
        
        for (let i = 0; i < chunks.length; i++) {
          const chunk = chunks[i];
          
          // Apply text search filter asynchronously
          let processed = await processDataChunkAsync(chunk, searchTerm, headers);
          
          // Apply geographical filter if needed
          if (eventLat && eventLon && radius > 0) {
            const centerLat = parseFloat(eventLat);
            const centerLon = parseFloat(eventLon);
            
            if (!isNaN(centerLat) && !isNaN(centerLon)) {
              processed = await processGeoFilterAsync(processed, centerLat, centerLon, radius, headers);
            }
          }
          
          filteredResult = [...filteredResult, ...processed];
          
          // Update progress
          const progress = ((i + 1) / chunks.length) * 100;
          setProcessingProgress(progress);
          
          // Allow UI updates every few chunks
          if (i % 10 === 0) {
            await new Promise(resolve => setTimeout(resolve, 0));
          }
        }
        
        setFilteredData(filteredResult);
        console.log(`Async processing handled ${sourceData.length.toLocaleString()} records → ${filteredResult.length.toLocaleString()} results`);
      }
    } catch (error) {
      console.error('Error in async filtering:', error);
      // Fallback to basic filtering if everything fails
      const basicFiltered = sourceData.filter(row => {
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
          const matchesSearch = headers.some(header =>
          String(row[header] || '').toLowerCase().includes(lower)
          );
          if (!matchesSearch) return false;
        }
        return true;
      });
      setFilteredData(basicFiltered);
    } finally {
      // End performance monitoring
      const duration = endFiltering();
      if (duration) {
        const recordsPerSecond = Math.round(sourceData.length / (duration / 1000));
        console.log(`🎯 Performance Summary: ${recordsPerSecond.toLocaleString()} records/sec using ${method} processing`);
      }
      
      setIsProcessing(false);
      setProcessingProgress(0);
      setWorkerProcessedCount(0);
    }
  };
  
  // Cancel processing function
  const cancelAllProcessing = () => {
    cancelProcessing(); // Cancel Web Worker
    if (abortControllerRef.current) {
      abortControllerRef.current.abort(); // Cancel streaming
    }
    setIsProcessing(false);
    setIsStreaming(false);
    setBackgroundProcessing(false);
    setProcessingProgress(0);
  };

  // Enhanced useEffect with async processing
  useEffect(() => {
    if (data.length === 0) return;
    
    // Debounce the filtering to avoid too many calls
    if (processingTimeoutRef.current) {
      clearTimeout(processingTimeoutRef.current);
    }
    
    processingTimeoutRef.current = setTimeout(() => {
      applyFiltersAsync(data, searchTerm, eventLatitude, eventLongitude, radiusMiles);
    }, 300);
    
    return () => {
      if (processingTimeoutRef.current) {
        clearTimeout(processingTimeoutRef.current);
      }
    };
  }, [searchTerm, data, headers, eventLatitude, eventLongitude, radiusMiles]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (processingTimeoutRef.current) {
        clearTimeout(processingTimeoutRef.current);
      }
    };
  }, []);

  const getCurrentPageData = () => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredData.slice(start, start + ITEMS_PER_PAGE);
  };

  const displayTotalPages = Math.ceil(filteredData.length / ITEMS_PER_PAGE);

  const handleExport = () => {
    exportToCSV(filteredData, headers, `sef_dashboard_${new Date().toISOString().split('T')[0]}.csv`);
  };

  const handleGetCalls = async () => {
    try {
      setIsLoading(true);
      const response = await fetch('http://localhost:3000/api/run-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || 'Failed to start calls');
      }
      alert('Calls Ended Successfully');
    } catch (error) {
      console.error('Error starting calls:', error);
      alert('Failed to start calls. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Inline LeafletMap component
  interface LeafletMapProps {
    filteredData: any[];
  }
  const LeafletMap: React.FC<LeafletMapProps> = ({ filteredData }) => {
    // Memoize marker positions
    const positions = useMemo(() =>
      filteredData
        .map(row => {
          const lat = parseFloat(row.field_lat_value);
          const lon = parseFloat(row.field_lon_value);
          return (!isNaN(lat) && !isNaN(lon)) ? [lat, lon] as [number, number] : null;
        })
        .filter(Boolean) as [number, number][]
    , [filteredData]);

    // Memoize center (fallback if no positions)
    const center = useMemo<[number, number]>(() =>
      positions[0] || [20.5937, 78.9629]
    , [positions]);

    const locationIcon = useMemo(() => new L.Icon({
      iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
    }), []);

    // Fit map to markers
    const FitBounds: React.FC = () => {
      const map = useMap();
      useEffect(() => {
        if (positions.length > 1) {
          map.fitBounds(positions, { padding: [40, 40] });
        } else if (positions.length === 1) {
          map.setView(positions[0], 12);
        }
      }, [positions, map]);
      return null;
    };

    return (
      <MapContainer
        center={center}
        zoom={7}
        style={{ height: '80vh', width: '100%' }}
        scrollWheelZoom={true}
      >
        <FitBounds />
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {filteredData.map((row: any, idx: number) => {
          const lat = parseFloat(row.field_lat_value);
          const lon = parseFloat(row.field_lon_value);
          if (isNaN(lat) || isNaN(lon)) return null;
          return (
            <Marker key={idx} position={[lat, lon]} icon={locationIcon}>
              <Popup>
                <div>
                  <div><b>Phone:</b> {row.phone || 'N/A'}</div>
                  {/* Add more details if needed */}
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    );
  };

  return (
    <div className="min-h-screen bg-[#0B0F1A] text-white p-6">
      <div className="max-w-[1800px] mx-auto">
        {/* Header Section */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-red-400">Welcome, Admin</h1>
            
          </div>
          <div className="flex items-center gap-4">
            <Link to="/" className="dashboard-header-btn bg-gray-700/50 hover:bg-gray-600/50">Home</Link>
            <Link to="/sef_analytics" className="dashboard-header-btn bg-gray-700/50 hover:bg-gray-600/50">Analytics</Link>
            <Link to="/sef_call_logs" className="dashboard-header-btn bg-gray-700/50 hover:bg-gray-600/50">Call Logs</Link>
            <Link to="/upload_file" className="dashboard-header-btn bg-gray-700/50 hover:bg-gray-600/50">Upload File</Link>
            
            {/* Data Loading Controls */}
            <div className="flex items-center gap-2">
              <button
                className={`dashboard-header-btn relative overflow-hidden ${isStreaming ? 'bg-yellow-600/50 hover:bg-yellow-500/50' : allDataLoaded ? 'bg-gray-600/50 cursor-not-allowed' : 'bg-green-600/50 hover:bg-green-500/50'}`}
                onClick={isStreaming ? cancelStreaming : loadAllDataStreamingAsync}
                disabled={allDataLoaded && !isStreaming}
              >
                {isStreaming && (
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/60 to-transparent"
                       style={{
                         background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.8), transparent)',
                         animation: 'wave 1.5s ease-in-out infinite',
                         transform: 'translateX(-100%)'
                       }}>
                  </div>
                )}
                <span className="relative z-10">
                  {isStreaming ? 'Cancel Streaming' : allDataLoaded ? 'All Loaded' : 'Load All Data (Async)'}
                </span>
                <style dangerouslySetInnerHTML={{
                  __html: `
                    @keyframes wave {
                      0% { transform: translateX(-100%); }
                      100% { transform: translateX(100%); }
                    }
                  `
                }} />
              </button>
              {/* Web Worker Toggle */}
              {isWorkerSupported && (
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 text-sm text-gray-300">
                    
                  </label>
                </div>
              )}
            </div>
            
            <button
              className={`dashboard-header-btn flex items-center ${isAnyFilterApplied ? 'bg-primary hover:bg-primary/90' : 'bg-gray-700/50 hover:bg-gray-600/50'}`}
              onClick={() => setShowFilters((v) => !v)}
              disabled={!allDataLoaded}
            >
              <Filter className="w-4 h-4 mr-2" /> Filters
            </button>
            <button 
              className={`dashboard-header-btn ${isLoading ? 'bg-gray-600/50 cursor-not-allowed' : 'bg-gray-700/50 hover:bg-gray-600/50'}`}
              onClick={handleGetCalls}
              disabled={isLoading}
            >
              {isLoading ? 'Calls Started...' : 'Run Calls'}
            </button>
            <button
              className="dashboard-header-btn bg-gray-700/50 hover:bg-gray-600/50 flex items-center"
              onClick={handleExport}
            >
              <Download className="w-4 h-4 mr-2" /> Export
            </button>
            <button
              
              onClick={() => {
                const report = performanceMonitor.generateReport();
                console.log(report);
                alert('Performance report logged to console');
              }}
            >
            </button>
          </div>
        </div>
        <h1 className="text-2xl font-bold text-white mb-4 text-center">Sankara Eye Foundation Dashboard</h1>
        {showFilters && allDataLoaded && (
          <div className="mb-8 bg-gray-800/30 rounded-lg p-6">
            <h2 className="text-lg font-semibold mb-4">Filters</h2>
            <div className="mb-6">
              <div className="mb-4">
                <span className="block text-sm font-medium text-gray-300 mb-2">Event Information</span>
                <textarea
                  className="w-full h-32 bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-sm text-gray-200 resize-none overflow-y-auto"
                  placeholder="Enter Event Information here..."
                  value={eventInfo}
                  onChange={e => setEventInfo(e.target.value)}
                />
              </div>
              <span className="block text-sm font-medium text-gray-300 mb-2">Geographical Distance Filter</span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <input
                    type="number"
                    step="any"
                    value={pendingEventLatitude}
                    onChange={e => setPendingEventLatitude(e.target.value)}
                    className="bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-sm text-gray-200 w-full"
                    placeholder="Event Latitude"
                    list="recent-latitudes"
                  />
                  <datalist id="recent-latitudes">
                    {recentLatitudes.map((lat, idx) => (
                      <option key={lat + idx} value={lat} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <input
                    type="number"
                    step="any"
                    value={pendingEventLongitude}
                    onChange={e => setPendingEventLongitude(e.target.value)}
                    className="bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-sm text-gray-200 w-full"
                    placeholder="Event Longitude"
                    list="recent-longitudes"
                  />

                  <datalist id="recent-longitudes">
                    {recentLongitudes.map((lon, idx) => (
                      <option key={lon + idx} value={lon} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={pendingRadiusMiles}
                    onChange={e => setPendingRadiusMiles(parseFloat(e.target.value) || 0)}
                    className="bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-sm text-gray-200 w-full"
                    placeholder="Radius (miles)"
                  />
                </div>
              </div>
            </div>
            <div className="flex flex-col md:flex-row gap-4 mt-6">
              <button
                className="flex-1 px-6 py-3 rounded-lg bg-gray-700/50 hover:bg-gray-600/50 text-white font-medium transition-colors"
                onClick={() => {
                  setPendingEventLatitude('');
                  setPendingEventLongitude('');
                  setPendingRadiusMiles(0);
                  setEventLatitude('');
                  setEventLongitude('');
                  setRadiusMiles(0);
                  setShowMap(false);
                }}
              >
                Reset Filters
              </button>
              <button
                className="flex-1 px-6 py-3 rounded-lg bg-primary hover:bg-primary/90 text-white font-medium transition-colors"
                onClick={async () => {
                  if (!allDataLoaded) return;
                  try {
                    setEventLatitude(pendingEventLatitude);
                    setEventLongitude(pendingEventLongitude);
                    setRadiusMiles(pendingRadiusMiles);
                    if (pendingEventLatitude) {
                      setRecentLatitudes(prev => {
                        const arr = [pendingEventLatitude, ...prev.filter(v => v !== pendingEventLatitude)];
                        return arr.slice(0, 5);
                      });
                    }
                    if (pendingEventLongitude) {
                      setRecentLongitudes(prev => {
                        const arr = [pendingEventLongitude, ...prev.filter(v => v !== pendingEventLongitude)];
                        return arr.slice(0, 5);
                      });
                    }
                    // Send eventInfo to backend
                    await fetch('http://localhost:3000/api/set-event-info', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ event_info: eventInfo })
                    });
                    // Always clear filteredData and fetch fresh filtered data from backend
                    if (pendingEventLatitude && pendingEventLongitude && pendingRadiusMiles) {
                      setIsLoading(true);
                      setFilteredData([]); // Clear previous filtered data immediately
                      const response = await fetch(`http://localhost:3000/api/live-data?page=1&page_size=${pageSize}&lat=${pendingEventLatitude}&lon=${pendingEventLongitude}&radius=${pendingRadiusMiles}`);
                      const json = await response.json();
                      if (json.success) {
                        setHeaders(json.data.length ? Object.keys(json.data[0]) : []);
                        setData(json.data);
                        setFilteredData(json.data);
                        setCurrentPage(1);
                        setTotalPages(json.pagination.total_pages);
                        setTotalRecords(json.pagination.total_records);
                        // Send filtered data to backend
                        await fetch('http://localhost:3000/api/filtered-data', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ filtered_data: json.data })
                        });
                      } else {
                        alert('Failed to fetch filtered data: ' + (json.error || 'Unknown error'));
                      }
                      setIsLoading(false);
                    }
                  } catch (error) {
                    console.error('Error saving filtered data:', error);
                    alert('Failed to save filtered data. Please try again.');
                  }
                }}
                disabled={!allDataLoaded}
              >
                Set Filters
              </button>
            </div>
          </div>
        )}
        <div className="mb-8">
          <div className="relative">
            <input
              type="text"
              placeholder="Search..."
              className="w-full pl-4 pr-4 py-3 bg-gray-800/50 border border-gray-700 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              onChange={(e) => handleSearch(e.target.value)}
              value={searchTerm}
            />
          </div>
        </div>
        {/* Split table and map only below the search bar */}
        <div className={`${showMap && filteredData.length > 0 ? 'flex' : ''} w-full`}>
          <div className={showMap && filteredData.length > 0 ? 'w-1/2 pr-4' : 'w-full'}>
            <div className="relative">
              {/* Real, synced top horizontal scrollbar */}
              <div
                ref={topScrollRef}
                className="overflow-x-auto custom-scrollbar mb-2"
                style={{ height: 16 }}
                onScroll={() => syncScroll('top')}
              >
                <div style={{ width: '100%', minWidth: '1200px', height: 1 }} />
              </div>
              {/* Table with horizontal scroll (synced) */}
              <div
                ref={tableScrollRef}
                className="overflow-x-auto custom-scrollbar"
                onScroll={() => syncScroll('table')}
              >
                <table className="w-full min-w-[1200px]">
                  <thead>
                    <tr className="border-b border-gray-800">
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300 sticky left-0 bg-[#0B0F1A] z-10">S.NO</th>
                      {/* Priority column order: names, contact, then rest */}
                      {[
                        ...headers.filter(h => h === 'first_name'),
                        ...headers.filter(h => h === 'last_name'),
                        ...headers.filter(h => h === 'email' || h === 'home_email' || h === 'work_email' || h === 'alternate_email'),
                        ...headers.filter(h => h === 'mobile' || h === 'phone' || h === 'home_phone' || h === 'work_phone'),
                        ...headers.filter(h => h === 'billing_city' || h === 'billing_state' || h === 'billing_street' || h === 'billing_zip'),
                        ...headers.filter(h => h === 'entity_id' || h === 'field_lat_value' || h === 'field_lon_value'),
                        ...headers.filter(h => !['first_name','last_name','email','home_email','work_email','alternate_email','mobile','phone','home_phone','work_phone','billing_city','billing_state','billing_street','billing_zip','entity_id','field_lat_value','field_lon_value'].includes(h)),
                      ].map((header) => (
                        <th key={header} className="px-4 py-3 text-left text-sm font-semibold text-gray-300">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {getCurrentPageData().map((row, idx) => (
                      <tr key={idx} className="border-b border-gray-800 hover:bg-gray-800/30">
                        <td className="px-4 py-3 text-sm text-gray-300 sticky left-0 bg-[#0B0F1A] z-10">{(currentPage - 1) * ITEMS_PER_PAGE + idx + 1}</td>
                        {/* Priority column order for row values */}
                        {[
                          ...headers.filter(h => h === 'first_name'),
                          ...headers.filter(h => h === 'last_name'),
                          ...headers.filter(h => h === 'email' || h === 'home_email' || h === 'work_email' || h === 'alternate_email'),
                          ...headers.filter(h => h === 'mobile' || h === 'phone' || h === 'home_phone' || h === 'work_phone'),
                          ...headers.filter(h => h === 'billing_city' || h === 'billing_state' || h === 'billing_street' || h === 'billing_zip'),
                          ...headers.filter(h => h === 'entity_id' || h === 'field_lat_value' || h === 'field_lon_value'),
                          ...headers.filter(h => !['first_name','last_name','email','home_email','work_email','alternate_email','mobile','phone','home_phone','work_phone','billing_city','billing_state','billing_street','billing_zip','entity_id','field_lat_value','field_lon_value'].includes(h)),
                        ].map((header) => (
                          <td key={header} className="px-4 py-3 text-sm text-gray-300 whitespace-nowrap max-w-xs truncate">
                          {row[header] ? row[header] : <span className="text-red-500">None</span>}
                        </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="h-2 mt-2 bg-gray-800/30 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-primary rounded-full animate-scroll"
                  style={{
                    width: '100%',
                    transform: 'translateX(0%)',
                  }}
                />
              </div>
            </div>

            <style>
              {`
                .custom-scrollbar::-webkit-scrollbar {
                  height: 12px;
                  background-color: #1F2937;
                  border-radius: 6px;
                }
                
                .custom-scrollbar::-webkit-scrollbar-thumb {
                  background-color: #4B5563;
                  border-radius: 6px;
                  border: 2px solid #1F2937;
                }
                
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                  background-color: #6B7280;
                }
                
                .custom-scrollbar::-webkit-scrollbar-track {
                  background-color: #1F2937;
                  border-radius: 6px;
                }
              `}
            </style>

            {/* Pagination Controls */}
            <div className="flex justify-center items-center gap-2 mt-6">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className={`w-10 h-10 flex items-center justify-center rounded-lg text-lg ${currentPage === 1 ? 'bg-gray-800/30 text-gray-500 cursor-not-allowed' : 'bg-gray-800/50 text-gray-300 hover:bg-gray-700/50'}`}
                aria-label="Previous page"
              >
                &#60;
              </button>
              {(() => {
                const pages = [];
                const maxPagesToShow = 5;
                if (displayTotalPages <= maxPagesToShow + 2) {
                  for (let i = 1; i <= displayTotalPages; i++) {
                    pages.push(i);
                  }
                } else {
                  if (currentPage <= maxPagesToShow) {
                    for (let i = 1; i <= maxPagesToShow; i++) pages.push(i);
                    pages.push('...');
                    pages.push(displayTotalPages);
                  } else if (currentPage > displayTotalPages - maxPagesToShow + 1) {
                    pages.push(1);
                    pages.push('...');
                    for (let i = displayTotalPages - maxPagesToShow + 1; i <= displayTotalPages; i++) pages.push(i);
                  } else {
                    pages.push(1);
                    pages.push('...');
                    for (let i = currentPage - 1; i <= currentPage + 1; i++) pages.push(i);
                    pages.push('...');
                    pages.push(displayTotalPages);
                  }
                }
                return pages.map((page, idx) =>
                  page === '...'
                    ? <span key={`ellipsis-${idx}`} className="w-10 h-10 flex items-center justify-center text-gray-400">...</span>
                    : <button
                        key={`page-${page}`}
                        onClick={() => setCurrentPage(Number(page))}
                        className={`w-10 h-10 flex items-center justify-center rounded-lg text-lg font-medium transition-colors ${currentPage === page ? 'bg-red-500 text-white' : 'bg-gray-800/50 text-gray-300 hover:bg-gray-700/50'}`}
                      >
                        {page}
                      </button>
                );
              })()}
              <button
                onClick={() => setCurrentPage((p) => Math.min(displayTotalPages, p + 1))}
                disabled={currentPage === displayTotalPages}
                className={`w-10 h-10 flex items-center justify-center rounded-lg text-lg ${currentPage === displayTotalPages ? 'bg-gray-800/30 text-gray-500 cursor-not-allowed' : 'bg-gray-800/50 text-gray-300 hover:bg-gray-700/50'}`}
                aria-label="Next page"
              >
                &#62;
              </button>
            </div>
            
            {/* Data Loading Status */}
            <div className="text-center mt-4 text-sm text-gray-400">
              Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, filteredData.length)} of {filteredData.length.toLocaleString()} records
              {totalRecords > filteredData.length && (
                <span className="ml-2 text-yellow-400">
                  (of {totalRecords.toLocaleString()} total in database)
                </span>
              )}
            </div>
          </div>
          {showMap && filteredData.length > 0 && (
            <div className="w-1/2 h-[80vh] sticky top-0 flex items-start">
              <LeafletMap filteredData={filteredData} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SefDashboard;