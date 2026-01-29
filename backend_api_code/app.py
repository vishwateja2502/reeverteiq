from flask import Flask, jsonify
from flask_cors import CORS
from data_api_getter import DataManager
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
import datetime
import atexit
import os

app = Flask(__name__)
CORS(app)

# Initialize data manager
data_manager = DataManager()

# Create scheduler with proper configuration
scheduler = BackgroundScheduler(
    daemon=True,
    job_defaults={'max_instances': 1}  # Prevent multiple instances of same job
)

def update_data():
    """Background job to fetch and store new calls"""
    try:
        print(f"\nStarting data update at {datetime.datetime.now()}")
        new_calls = data_manager.fetch_and_store_calls()
        print(f"Update complete. Added {new_calls} new calls")
    except Exception as e:
        print(f"Error in update_data: {e}")

# Add the job with proper trigger
scheduler.add_job(
    func=update_data,
    trigger=IntervalTrigger(seconds=30),
    id='update_call_data',
    name='Update call data every 30 seconds',
    replace_existing=True
)

# Start the scheduler
scheduler.start()

# Shut down the scheduler when exiting the app
atexit.register(lambda: scheduler.shutdown())

@app.route('/')
def index():
    """Welcome message"""
    return "Welcome to the Reevertiq Backend!"

@app.route('/calls', methods=['GET'])
def get_calls():
    """Get all calls from database"""
    try:
        calls = data_manager.get_all_calls()
        return jsonify({
            'success': True,
            'total_calls': len(calls),
            'data': calls
        })
    except Exception as e:
        print(f"Error in get_calls: {e}")
        return jsonify({
            'success': False,
            'error': str(e),
            'data': []
        }), 500

@app.route('/status', methods=['GET'])
def get_status():
    """Get scheduler status and next run time"""
    try:
        jobs = scheduler.get_jobs()
        job_info = []
        for job in jobs:
            job_info.append({
                'id': job.id,
                'name': job.name,
                'next_run_time': str(job.next_run_time),
                'pending': job.pending
            })
        
        return jsonify({
            'success': True,
            'scheduler_running': scheduler.running,
            'jobs': job_info
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    # Initial data fetch
    print("Performing initial data sync...")
    update_data()
    
    # Get port from environment variable or default to 5000
    port = int(os.environ.get("PORT", 5000))
    
    # Start Flask app
    app.run(host='0.0.0.0', port=port, debug=False, use_reloader=False)  # Use 0.0.0.0 to bind to all interfaces