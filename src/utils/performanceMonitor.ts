interface PerformanceMetric {
  name: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  recordCount?: number;
  method?: 'sync' | 'async' | 'worker';
}

class PerformanceMonitor {
  private metrics: Map<string, PerformanceMetric> = new Map();
  private isEnabled: boolean = true;

  enable() {
    this.isEnabled = true;
  }

  disable() {
    this.isEnabled = false;
  }

  start(name: string, recordCount?: number, method?: 'sync' | 'async' | 'worker') {
    if (!this.isEnabled) return;
    
    const metric: PerformanceMetric = {
      name,
      startTime: performance.now(),
      recordCount,
      method
    };
    
    this.metrics.set(name, metric);
    console.log(`🚀 Performance: Started ${name}${recordCount ? ` (${recordCount.toLocaleString()} records)` : ''}${method ? ` [${method}]` : ''}`);
  }

  end(name: string): number | null {
    if (!this.isEnabled) return null;
    
    const metric = this.metrics.get(name);
    if (!metric) {
      console.warn(`Performance: No metric found for ${name}`);
      return null;
    }

    metric.endTime = performance.now();
    metric.duration = metric.endTime - metric.startTime;

    const recordsPerSecond = metric.recordCount ? 
      Math.round(metric.recordCount / (metric.duration / 1000)) : null;

    console.log(
      `✅ Performance: Completed ${name} in ${metric.duration.toFixed(2)}ms` +
      (recordsPerSecond ? ` (${recordsPerSecond.toLocaleString()} records/sec)` : '') +
      (metric.method ? ` [${metric.method}]` : '')
    );

    return metric.duration;
  }

  getMetric(name: string): PerformanceMetric | undefined {
    return this.metrics.get(name);
  }

  getAllMetrics(): PerformanceMetric[] {
    return Array.from(this.metrics.values()).filter(m => m.duration !== undefined);
  }

  compare(nameA: string, nameB: string): void {
    const metricA = this.metrics.get(nameA);
    const metricB = this.metrics.get(nameB);

    if (!metricA?.duration || !metricB?.duration) {
      console.warn('Performance: Cannot compare metrics without duration');
      return;
    }

    const improvement = ((metricA.duration - metricB.duration) / metricA.duration) * 100;
    const fasterMethod = improvement > 0 ? nameB : nameA;
    const slowerMethod = improvement > 0 ? nameA : nameB;

    console.log(
      `📊 Performance Comparison:\n` +
      `  ${fasterMethod}: ${Math.min(metricA.duration, metricB.duration).toFixed(2)}ms\n` +
      `  ${slowerMethod}: ${Math.max(metricA.duration, metricB.duration).toFixed(2)}ms\n` +
      `  Improvement: ${Math.abs(improvement).toFixed(1)}% faster`
    );
  }

  generateReport(): string {
    const metrics = this.getAllMetrics();
    if (metrics.length === 0) {
      return 'No performance metrics available';
    }

    let report = '📈 Performance Report\n';
    report += '========================\n\n';

    // Group by method
    const byMethod = metrics.reduce((acc, metric) => {
      const method = metric.method || 'unknown';
      if (!acc[method]) acc[method] = [];
      acc[method].push(metric);
      return acc;
    }, {} as Record<string, PerformanceMetric[]>);

    Object.entries(byMethod).forEach(([method, methodMetrics]) => {
      report += `${method.toUpperCase()} Processing:\n`;
      methodMetrics.forEach(metric => {
        const recordsPerSec = metric.recordCount ? 
          Math.round(metric.recordCount / (metric.duration! / 1000)) : 'N/A';
        report += `  ${metric.name}: ${metric.duration!.toFixed(2)}ms (${recordsPerSec} records/sec)\n`;
      });
      report += '\n';
    });

    return report;
  }

  clear() {
    this.metrics.clear();
    console.log('Performance: Cleared all metrics');
  }
}

// Create singleton instance
const performanceMonitor = new PerformanceMonitor();

export default performanceMonitor;

// Helper functions for common use cases
export const startDataProcessing = (recordCount: number, method: 'sync' | 'async' | 'worker') => {
  performanceMonitor.start('data-processing', recordCount, method);
};

export const endDataProcessing = () => {
  return performanceMonitor.end('data-processing');
};

export const startFiltering = (recordCount: number, method: 'sync' | 'async' | 'worker') => {
  performanceMonitor.start('filtering', recordCount, method);
};

export const endFiltering = () => {
  return performanceMonitor.end('filtering');
};

export const startStreaming = () => {
  performanceMonitor.start('streaming');
};

export const endStreaming = () => {
  return performanceMonitor.end('streaming');
}; 