import React from 'react';

const DashboardSkeleton = () => (
  <div className="min-h-screen bg-[#0B0F1A] text-white p-6 animate-pulse">
    <div className="max-w-[1800px] mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <div className="h-8 w-48 bg-gray-700 rounded mb-2"></div>
          <div className="flex gap-4">
            <div className="h-4 w-32 bg-gray-700 rounded"></div>
            <div className="h-4 w-32 bg-gray-700 rounded"></div>
          </div>
        </div>
        <div className="flex gap-4">
          <div className="h-10 w-24 bg-gray-700 rounded"></div>
          <div className="h-10 w-24 bg-gray-700 rounded"></div>
          <div className="h-10 w-24 bg-gray-700 rounded"></div>
        </div>
      </div>
      <div className="h-12 w-full bg-gray-800 rounded mb-4"></div>
      <div className="h-96 w-full bg-gray-800 rounded"></div>
      <div className="mt-8 grid grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-32 bg-gray-800 rounded"></div>
        ))}
      </div>
    </div>
  </div>
);

export default DashboardSkeleton; 