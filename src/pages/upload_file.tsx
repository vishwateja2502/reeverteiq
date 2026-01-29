import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Upload } from 'lucide-react';
import * as XLSX from 'xlsx';

interface SheetData {
  headers: string[];
  rows: any[];
}

const UploadFile: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sheetData, setSheetData] = useState<SheetData | null>(null);
  const topScrollRef = useRef<HTMLDivElement>(null);
  const bottomScrollRef = useRef<HTMLDivElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setFile(file);
      processFile(file);
    }
  };

  const processFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

        if (jsonData.length > 0) {
          const headers = jsonData[0] as string[];
          const rows = jsonData.slice(1) as any[];
          setSheetData({ headers, rows });
        }
      } catch (error) {
        console.error('Error processing file:', error);
        alert('Error processing file. Please make sure it\'s a valid spreadsheet.');
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      setFile(file);
      processFile(file);
    }
  };

  // Sync scroll positions
  const syncScroll = (source: 'top' | 'bottom') => {
    if (source === 'top' && topScrollRef.current && bottomScrollRef.current) {
      bottomScrollRef.current.scrollLeft = topScrollRef.current.scrollLeft;
    } else if (source === 'bottom' && topScrollRef.current && bottomScrollRef.current) {
      topScrollRef.current.scrollLeft = bottomScrollRef.current.scrollLeft;
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F1A] text-white p-6">
      <div className="max-w-[1800px] mx-auto">
        <div className="mb-6">
          <Link to="/sef_dashboard" className="dashboard-header-btn bg-gray-700/50 hover:bg-gray-600/50">
            ← Back to Dashboard
          </Link>
        </div>

        <div className="flex flex-col items-center justify-center min-h-[60vh]">
          <div className="w-full p-8 bg-gray-800/30 rounded-lg">
            <h2 className="text-2xl font-bold mb-6 text-center">Upload File</h2>
            
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Select File
              </label>
              <div className="flex items-center justify-center w-full">
                <label 
                  className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-600 border-dashed rounded-lg cursor-pointer bg-gray-700/50 hover:bg-gray-700/70"
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                >
                  <div className="flex flex-col items-center justify-center pt-5 pb-6">
                    <Upload className="w-8 h-8 mb-3 text-gray-400" />
                    <p className="mb-2 text-sm text-gray-400">
                      <span className="font-semibold">Click to upload</span> or drag and drop
                    </p>
                    <p className="text-xs text-gray-400">Excel/Google Sheets files only</p>
                  </div>
                  <input
                    type="file"
                    className="hidden"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileChange}
                  />
                </label>
              </div>
            </div>

            {file && (
              <div className="mb-6 p-4 bg-gray-700/50 rounded-lg">
                <p className="text-sm text-gray-300">
                  Selected file: <span className="font-medium">{file.name}</span>
                </p>
              </div>
            )}

            {sheetData && (
              <div className="mt-8">
                {/* Top synced scrollbar */}
                <div
                  className="overflow-x-auto custom-scrollbar mb-2"
                  ref={topScrollRef}
                  onScroll={() => syncScroll('top')}
                  style={{ width: '100%' }}
                >
                  <div style={{ width: sheetData.headers.length * 220, height: 1 }} />
                </div>
                {/* Table with bottom scrollbar */}
                <div
                  className="overflow-x-auto custom-scrollbar"
                  ref={bottomScrollRef}
                  onScroll={() => syncScroll('bottom')}
                  style={{ width: '100%' }}
                >
                  <table className="min-w-max w-full border-collapse">
                    <thead>
                      <tr className="bg-gray-700/50">
                        {sheetData.headers.map((header, index) => (
                          <th key={index} className="px-4 py-2 text-left text-sm font-medium text-gray-300 border-b border-gray-600">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sheetData.rows.map((row, rowIndex) => (
                        <tr key={rowIndex} className="hover:bg-gray-700/30">
                          {row.map((cell: any, cellIndex: number) => (
                            <td key={cellIndex} className="px-4 py-2 text-sm text-gray-300 border-b border-gray-600">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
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
    </div>
  );
};

export default UploadFile; 