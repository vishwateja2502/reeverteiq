from flask import Flask, jsonify, request
from flask_cors import CORS
import subprocess
import os
import requests
from test import call_batch

app = Flask(__name__)
CORS(app, origins=["http://localhost:3000", "http://localhost:5173"], supports_credentials=True)
call_batch = call_batch()
RETELL_API_KEY = "key_8aba4b37f13ab31a79ab9cd1fc02"  # Move to env var for production
RETELL_API_URL = "https://api.retellai.com/v1/call/list?limit=40"

@app.route('/api/run-test', methods=['POST'])
def run_test_script():
    # try:
    #     # Absolute path to the backend folder
    #     script_path = os.path.join(os.path.dirname(__file__), 'test.py')

    #     # Run the Python script
    #     result = subprocess.run(
    #         ['python', script_path],
    #         capture_output=True,
    #         text=True
    #     )

    #     # Check if script ran successfully
    #     if result.returncode != 0:
    #         return jsonify({
    #             "success": False,
    #             "error": result.stderr
    #         }), 500

    #     return jsonify({
    #         "success": True,
    #         "output": result.stdout
    #     }), 200

    # except Exception as e:
    #     return jsonify({
    #         "success": False,
    #         "error": str(e)
    #     }), 500
    call_batch.main()
    return jsonify({
        "success": True,
        "output": "Test script executed successfully"
    }), 200

@app.route('/api/call-logs', methods=['GET'])
def get_call_logs():
    headers = {
        "Authorization": f"Bearer {RETELL_API_KEY}",
        "Content-Type": "application/json"
    }
    try:
        resp = requests.get(RETELL_API_URL, headers=headers)
        resp.raise_for_status()
        return jsonify(resp.json())
    except Exception as e:
        print("ERROR:", e)
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(port=3000, debug=True)
