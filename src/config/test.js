// Backend Terminal Data Display Script
// This script fetches data from the API and displays it in the terminal

// For Node.js versions < 18, you may need to install: npm install node-fetch
// For Node.js >= 18, fetch is available globally

// API Configuration
const API_BASE_URL = process.env.VITE_API_BASE_URL || 'http://127.0.0.1:5000';
const API_ENDPOINTS = {
  CALLS: `${API_BASE_URL}/calls`,
};

// Enhanced API Service with terminal display
const apiService = {
  fetchCalls: async () => {
    try {
      console.log('🔄 Fetching data from API...');
      console.log('📡 API Endpoint:', 'https://reevertiqdashboardbackend-production.up.railway.app/calls');
      
      const response = await fetch('https://reevertiqdashboardbackend-production.up.railway.app/calls');
      const data = await response.json();
      
      console.log('\n✅ API Response Status:', response.status);
      console.log('📊 Raw API response:', JSON.stringify(data, null, 2));
      
      return data;
    } catch (error) {
      console.error('\n❌ API Error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch data',
        data: []
      };
    }
  },

  displayCallsInTerminal: async () => {
    console.log('\n' + '='.repeat(80));
    console.log('📞 CALL DATA DASHBOARD - JULY 16TH DATA ONLY');
    console.log('='.repeat(80));
    
    const result = await apiService.fetchCalls();
    
    if (!result.success || !result.data || result.data.length === 0) {
      console.log('\n⚠️  No data available or API call failed');
      if (result.error) {
        console.log('❌ Error:', result.error);
      }
      return;
    }

    // Filter for July 16th data only
    const allCalls = result.data;
    const calls = allCalls.filter(call => {
      const callDate = new Date(call.date);
      return callDate.getMonth() === 6 && callDate.getDate() === 16; // July 16th
    });
    console.log(`\n📈 Total Calls Found: ${calls.length} (July 16th data only)`);
    console.log(`📊 Filtered from ${allCalls.length} total calls`);
    
    if (calls.length === 0) {
      console.log('\n⚠️  No calls found for July 16th');
      return;
    }
    
    console.log('\n' + '-'.repeat(80));

    calls.forEach((call, index) => {
      console.log(`\n📞 CALL #${index + 1}`);
      console.log('-'.repeat(40));
      console.log(`🆔 Call ID: ${call.call_id}`);
      console.log(`👤 Agent: ${call.agent_name} (${call.agent_id})`);
      console.log(`📅 Date: ${call.date}`);
      console.log(`⏱️  Duration: ${call.total_duration_minutes} minutes`);
      console.log(`📞 Direction: ${call.direction}`);
      console.log(`📱 From: ${call.from_number} → To: ${call.to_number}`);
      console.log(`✅ Status: ${call.call_status}`);
      console.log(`🎯 Success: ${call.call_successful ? '✅ Yes' : '❌ No'}`);
      console.log(`💰 Cost: $${call.cost}`);
      console.log(`🎭 Sentiment: ${call.user_sentiment}`);
      console.log(`⚡ Latency: Min=${call.latency_min}ms, Max=${call.latency_max}ms, P99=${call.latency_p99}ms`);
      console.log(`🔧 Tool Calling Time: ${call.tool_calling_time}`);
      console.log(`🔌 Disconnection Reason: ${call.disconnection_reason}`);
      console.log(`📝 Summary: ${call.call_summary}`);
      console.log(`🎵 Recording: ${call.recording_url ? 'Available' : 'Not available'}`);
      
      if (call.transcript) {
        console.log(`📄 Transcript Preview: ${call.transcript.substring(0, 100)}${call.transcript.length > 100 ? '...' : ''}`);
      }
      
      console.log('-'.repeat(40));
    });

    // Summary Statistics
    console.log('\n' + '='.repeat(80));
    console.log('📊 JULY 16TH DATA SUMMARY STATISTICS');
    console.log('='.repeat(80));
    
    const successfulCalls = calls.filter(call => call.call_successful).length;
    const totalCost = calls.reduce((sum, call) => sum + call.cost, 0);
    const avgDuration = calls.reduce((sum, call) => sum + call.total_duration_minutes, 0) / calls.length;
    const avgLatency = calls.reduce((sum, call) => sum + call.latency_p99, 0) / calls.length;
    
    console.log(`📈 Success Rate: ${successfulCalls}/${calls.length} (${((successfulCalls/calls.length)*100).toFixed(1)}%)`);
    console.log(`💰 Total Cost: $${totalCost.toFixed(2)}`);
    console.log(`⏱️  Average Duration: ${avgDuration.toFixed(2)} minutes`);
    console.log(`⚡ Average P99 Latency: ${avgLatency.toFixed(2)}ms`);
    
    // Call Types Distribution
    const callTypes = calls.reduce((acc, call) => {
      acc[call.call_type] = (acc[call.call_type] || 0) + 1;
      return acc;
    }, {});
    
    console.log('\n📊 Call Types Distribution:');
    Object.entries(callTypes).forEach(([type, count]) => {
      console.log(`   ${type}: ${count}`);
    });
    
    // Sentiment Distribution
    const sentiments = calls.reduce((acc, call) => {
      acc[call.user_sentiment] = (acc[call.user_sentiment] || 0) + 1;
      return acc;
    }, {});
    
    console.log('\n🎭 Sentiment Distribution:');
    Object.entries(sentiments).forEach(([sentiment, count]) => {
      console.log(`   ${sentiment}: ${count}`);
    });
    
    console.log('\n' + '='.repeat(80));
    console.log('✅ July 16th data display complete!');
    console.log('='.repeat(80));
  }
};

// Export for use in other modules
export { apiService };

// Main execution function
const main = async () => {
  try {
    await apiService.displayCallsInTerminal();
  } catch (error) {
    console.error('❌ Fatal error:', error);
  }
};

// Run immediately if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}