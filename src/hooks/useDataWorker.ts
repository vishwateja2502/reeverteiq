import { useRef, useCallback, useEffect } from 'react';

interface WorkerMessage {
  type: 'FILTER_DATA' | 'CANCEL';
  payload?: any;
  id?: string;
}

interface WorkerResponse {
  type: 'PROGRESS' | 'COMPLETE' | 'ERROR' | 'CANCELLED';
  progress?: number;
  total?: number;
  processedCount?: number;
  data?: any[];
  totalProcessed?: number;
  error?: string;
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

interface UseDataWorkerReturn {
  processData: (payload: FilterDataPayload) => Promise<any[]>;
  cancelProcessing: () => void;
  isWorkerSupported: boolean;
}

const useDataWorker = (
  onProgress?: (progress: number, total: number, processedCount?: number) => void,
  onError?: (error: string) => void
): UseDataWorkerReturn => {
  const workerRef = useRef<Worker | null>(null);
  const currentTaskRef = useRef<string | null>(null);
  const resolveRef = useRef<((data: any[]) => void) | null>(null);
  const rejectRef = useRef<((error: string) => void) | null>(null);

  // Check if Web Workers are supported
  const isWorkerSupported = typeof Worker !== 'undefined';

  // Initialize worker
  useEffect(() => {
    if (!isWorkerSupported) return;

    try {
      // Create worker from the worker file
      workerRef.current = new Worker(new URL('../workers/dataProcessor.worker.ts', import.meta.url), {
        type: 'module'
      });

      workerRef.current.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const { type, id } = event.data;
        
        // Only handle messages for the current task
        if (id !== currentTaskRef.current) return;

        switch (type) {
          case 'PROGRESS':
            const { progress = 0, total = 0, processedCount } = event.data;
            onProgress?.(progress, total, processedCount);
            break;

          case 'COMPLETE':
            const { data = [], totalProcessed = 0 } = event.data;
            console.log(`Worker completed processing ${totalProcessed} records`);
            resolveRef.current?.(data);
            currentTaskRef.current = null;
            resolveRef.current = null;
            rejectRef.current = null;
            break;

          case 'ERROR':
            const { error = 'Unknown worker error' } = event.data;
            console.error('Worker error:', error);
            onError?.(error);
            rejectRef.current?.(error);
            currentTaskRef.current = null;
            resolveRef.current = null;
            rejectRef.current = null;
            break;

          case 'CANCELLED':
            console.log('Worker processing cancelled');
            rejectRef.current?.('Processing cancelled');
            currentTaskRef.current = null;
            resolveRef.current = null;
            rejectRef.current = null;
            break;
        }
      };

      workerRef.current.onerror = (error) => {
        console.error('Worker initialization error:', error);
        onError?.('Worker initialization failed');
      };

    } catch (error) {
      console.error('Failed to create worker:', error);
    }

    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, [isWorkerSupported, onProgress, onError]);

  const processData = useCallback(async (payload: FilterDataPayload): Promise<any[]> => {
    if (!workerRef.current || !isWorkerSupported) {
      // Fallback to synchronous processing if worker is not available
      throw new Error('Web Worker not available');
    }

    // Cancel any existing processing
    if (currentTaskRef.current) {
      workerRef.current.postMessage({ type: 'CANCEL' });
    }

    return new Promise((resolve, reject) => {
      const taskId = Math.random().toString(36).substr(2, 9);
      currentTaskRef.current = taskId;
      resolveRef.current = resolve;
      rejectRef.current = reject;

      const message: WorkerMessage = {
        type: 'FILTER_DATA',
        payload,
        id: taskId
      };

      workerRef.current!.postMessage(message);
    });
  }, [isWorkerSupported]);

  const cancelProcessing = useCallback(() => {
    if (workerRef.current && currentTaskRef.current) {
      workerRef.current.postMessage({ type: 'CANCEL' });
    }
  }, []);

  return {
    processData,
    cancelProcessing,
    isWorkerSupported
  };
};

export default useDataWorker; 