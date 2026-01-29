// Data processing worker for handling large datasets asynchronously
interface WorkerMessage {
  type: 'FILTER_DATA' | 'GEO_FILTER' | 'SEARCH_FILTER' | 'CANCEL';
  payload?: any;
  id?: string;
}

interface FilterDataPayload {
  data: any[];
  searchTerm?: string;
  headers: string[];
  geoFilter?: {
    centerLat: number;
    centerLon: number;
    radiusMiles: number;
  };
  chunkSize?: number;
}

// Helper function for distance calculation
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

// Process data chunk with search filter
const processSearchFilter = (chunk: any[], searchTerm: string, headers: string[]): any[] => {
  if (!searchTerm) return chunk;
  
  const lower = searchTerm.toLowerCase();
  return chunk.filter((row) =>
    headers.some((header) =>
      String(row[header] || '').toLowerCase().includes(lower)
    )
  );
};

// Process data chunk with geographical filter
const processGeoFilter = (
  chunk: any[], 
  centerLat: number, 
  centerLon: number, 
  radiusMiles: number,
  headers: string[]
): any[] => {
  if (!headers.includes('field_lat_value') || !headers.includes('field_lon_value')) {
    return chunk;
  }
  
  return chunk.filter((row) => {
    const customerLat = parseFloat(row['field_lat_value']?.toString() || '');
    const customerLon = parseFloat(row['field_lon_value']?.toString() || '');
    
    if (isNaN(customerLat) || isNaN(customerLon)) {
      return false;
    }
    
    const distance = calculateDistance(centerLat, centerLon, customerLat, customerLon);
    return distance <= radiusMiles;
  });
};

// Main processing function
const processDataChunk = (
  chunk: any[], 
  searchTerm: string, 
  headers: string[],
  geoFilter?: { centerLat: number; centerLon: number; radiusMiles: number }
): any[] => {
  let processed = chunk;
  
  // Apply search filter
  if (searchTerm) {
    processed = processSearchFilter(processed, searchTerm, headers);
  }
  
  // Apply geographical filter
  if (geoFilter && geoFilter.radiusMiles > 0) {
    processed = processGeoFilter(
      processed, 
      geoFilter.centerLat, 
      geoFilter.centerLon, 
      geoFilter.radiusMiles, 
      headers
    );
  }
  
  return processed;
};

let isProcessing = false;
let shouldCancel = false;

// Message handler
self.onmessage = async (event: MessageEvent<WorkerMessage>) => {
  const { type, payload, id } = event.data;
  
  try {
    switch (type) {
      case 'FILTER_DATA':
        if (isProcessing) {
          self.postMessage({
            type: 'ERROR',
            error: 'Worker is already processing data',
            id
          });
          return;
        }
        
        isProcessing = true;
        shouldCancel = false;
        
        const {
          data,
          searchTerm = '',
          headers,
          geoFilter,
          chunkSize = 1000
        } = payload as FilterDataPayload;
        
        const totalChunks = Math.ceil(data.length / chunkSize);
        let processedData: any[] = [];
        
        self.postMessage({
          type: 'PROGRESS',
          progress: 0,
          total: totalChunks,
          id
        });
        
        // Process data in chunks
        for (let i = 0; i < data.length; i += chunkSize) {
          if (shouldCancel) {
            self.postMessage({
              type: 'CANCELLED',
              id
            });
            isProcessing = false;
            return;
          }
          
          const chunk = data.slice(i, i + chunkSize);
          const filteredChunk = processDataChunk(chunk, searchTerm, headers, geoFilter);
          processedData = processedData.concat(filteredChunk);
          
          const currentChunk = Math.floor(i / chunkSize) + 1;
          
          // Report progress every 10 chunks or on last chunk
          if (currentChunk % 10 === 0 || currentChunk === totalChunks) {
            self.postMessage({
              type: 'PROGRESS',
              progress: currentChunk,
              total: totalChunks,
              processedCount: processedData.length,
              id
            });
          }
          
          // Allow other operations to run
          if (currentChunk % 50 === 0) {
            await new Promise(resolve => setTimeout(resolve, 0));
          }
        }
        
        self.postMessage({
          type: 'COMPLETE',
          data: processedData,
          totalProcessed: processedData.length,
          id
        });
        
        isProcessing = false;
        break;
        
      case 'CANCEL':
        shouldCancel = true;
        break;
        
      default:
        self.postMessage({
          type: 'ERROR',
          error: `Unknown message type: ${type}`,
          id
        });
    }
  } catch (error) {
    self.postMessage({
      type: 'ERROR',
      error: error instanceof Error ? error.message : 'Unknown error',
      id
    });
    isProcessing = false;
  }
};

// Handle worker errors
self.onerror = (error) => {
  console.error('Worker error:', error);
};

self.onunhandledrejection = (event) => {
  console.error('Worker unhandled rejection:', event.reason);
};

export {}; 