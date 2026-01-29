from flask import Flask, request, jsonify
from flask_cors import CORS
from call_system import Call
from apscheduler.schedulers.background import BackgroundScheduler
from datetime import datetime

app = Flask(__name__)
CORS(app)

# Initialize Call system
call_system = Call()

# Create scheduler for background updates
scheduler = BackgroundScheduler()

def update_call_data():
    """Background job to fetch new calls from Retell and update DB"""
    print(f"Starting background update at {datetime.now()}")
    total_new_calls = call_system.fetch_all_calls()
    print(f"Background update complete. Added {total_new_calls} new calls")

# Schedule updates every 30 seconds
scheduler.add_job(update_call_data, 'interval', seconds=30)
scheduler.start()

@app.route('/')
def index():
    return "Welcome to the Reevertiq Backend!"

@app.route('/call', methods=['GET'])
def get_calls():
    """Endpoint to get calls - always serves from MongoDB"""
    try:
        # Get data from MongoDB
        calls = call_system.get_call_data()
        
        # Convert MongoDB cursor to list and ensure dates are strings
        calls_list = []
        for call in calls:
            # Convert any datetime objects to strings if they exist
            if isinstance(call.get('processed_at'), datetime):
                call['processed_at'] = call['processed_at'].strftime("%Y-%m-%d %H:%M:%S")
            if isinstance(call.get('date'), datetime):
                call['date'] = call['date'].strftime("%Y-%m-%d %H:%M:%S")
            calls_list.append(call)
        
        # Return a properly structured response
        return jsonify({
            'success': True,
            'total_calls': len(calls_list),
            'data': calls_list
        })
    except Exception as e:
        print(f"Error in get_calls: {e}")
        return jsonify({
            'success': False,
            'error': str(e),
            'data': []
        }), 500

@app.route('/sync', methods=['POST'])
def force_sync():
    """Optional endpoint to force a sync with Retell"""
    try:
        total_new_calls = call_system.fetch_all_calls()
        return jsonify({
            'success': True,
            'new_calls_added': total_new_calls
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/refresh', methods=['POST'])
def refresh_data():
    """Force refresh all data"""
    try:
        # Clear existing data
        call_system.db.calls.delete_many({})
        call_system.db.call_tracker.delete_many({})
        
        # Fetch all data again
        total_calls = call_system.fetch_all_calls()
        
        return jsonify({
            'success': True,
            'message': f'Refreshed data. Total calls: {total_calls}'
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/verify-db', methods=['GET'])
def verify_db():
    """Endpoint to verify database connection and contents"""
    try:
        result = call_system.db.verify_db_connection()
        return jsonify({
            'success': result,
            'message': 'Database verification complete'
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    # Initial data fetch when starting server
    print("Performing initial data sync...")
    update_call_data()
    
    # Start Flask app
    app.run(debug=True, port=5000)