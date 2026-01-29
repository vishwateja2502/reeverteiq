import React, { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';

interface ExportButtonProps {
  onExport: () => Promise<void>;
}

export const ExportButton: React.FC<ExportButtonProps> = ({ onExport }) => {
  const [isLoading, setIsLoading] = useState(false);

  const handleExport = async () => {
    if (isLoading) return; // Prevent multiple clicks
    
    setIsLoading(true);
    try {
      await onExport();
    } catch (error) {
      console.error('Export failed:', error);
    } finally {
      // Only remove loading state if it's still active
      if (isLoading) {
        setIsLoading(false);
      }
    }
  };

  return (
    <button
      onClick={handleExport}
      disabled={isLoading}
      className="dashboard-header-btn bg-gray-700/50 hover:bg-gray-600/50 flex items-center disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
      ) : (
        <Download className="w-4 h-4 mr-2" />
      )}
      {isLoading ? 'Exporting...' : 'Export'}
    </button>
  );
}; 