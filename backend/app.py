from flask import Flask, jsonify, request, Response, stream_template
from flask_cors import CORS
import subprocess
import os
import requests
import pandas as pd
import sys
from test import call_batch
import json
import numpy as np

app = Flask(__name__)
CORS(app, origins=["http://localhost:3000", "http://localhost:5173"], supports_credentials=True)
call_batch = call_batch()
RETELL_API_KEY = "key_c9fc6af4fdbc896caaf31b8ab3f6"  # Move to env var for production
RETELL_API_URL = "https://api.retellai.com/v1/call/list?limit=40"

# List of all tables that contain entity data fields
ENTITY_TABLES = [
    'node__field_phone', 'node__field_first_name', 'node__field_last_name', 'node__field_email', 'node__field_lat', 
    'node__field_lon', 'node__field_billing_city', 'node__field_billing_state', 'node__field_billing_street', 
    'node__field_billing_zip_postal_code', 'node__field_mobile', 'node__field_home_phone', 'node__field_work_phone', 
    'node__field_preferred_phone', 'node__field_addl_email_1', 'node__field_addl_email_2', 'node__field_alternate_email', 
    'node__field_home_email', 'node__field_work_email', 'node__field_preferred_email'
]

# Create a subquery that gets a distinct list of all entity_ids from all tables.
# This ensures we have a master list of all records.
UNION_SUBQUERY = " UNION ".join([f"SELECT entity_id FROM {table} WHERE entity_id IS NOT NULL" for table in ENTITY_TABLES])
ALL_ENTITIES_SUBQUERY = f"({UNION_SUBQUERY}) AS all_entities"

# Define reusable JOIN clauses and SELECT fields for our queries
JOIN_CLAUSES = """
    LEFT JOIN node__field_phone p ON all_entities.entity_id = p.entity_id
    LEFT JOIN node__field_first_name f ON all_entities.entity_id = f.entity_id
    LEFT JOIN node__field_last_name l ON all_entities.entity_id = l.entity_id
    LEFT JOIN node__field_email e ON all_entities.entity_id = e.entity_id
    LEFT JOIN node__field_lat lat ON all_entities.entity_id = lat.entity_id
    LEFT JOIN node__field_lon lon ON all_entities.entity_id = lon.entity_id
    LEFT JOIN node__field_billing_city city ON all_entities.entity_id = city.entity_id
    LEFT JOIN node__field_billing_state state ON all_entities.entity_id = state.entity_id
    LEFT JOIN node__field_billing_street street ON all_entities.entity_id = street.entity_id
    LEFT JOIN node__field_billing_zip_postal_code zip ON all_entities.entity_id = zip.entity_id
    LEFT JOIN node__field_mobile mobile ON all_entities.entity_id = mobile.entity_id
    LEFT JOIN node__field_home_phone home_phone ON all_entities.entity_id = home_phone.entity_id
    LEFT JOIN node__field_work_phone work_phone ON all_entities.entity_id = work_phone.entity_id
    LEFT JOIN node__field_preferred_phone preferred_phone ON all_entities.entity_id = preferred_phone.entity_id
    LEFT JOIN node__field_addl_email_1 addl_email1 ON all_entities.entity_id = addl_email1.entity_id
    LEFT JOIN node__field_addl_email_2 addl_email2 ON all_entities.entity_id = addl_email2.entity_id
    LEFT JOIN node__field_alternate_email alt_email ON all_entities.entity_id = alt_email.entity_id
    LEFT JOIN node__field_home_email home_email ON all_entities.entity_id = home_email.entity_id
    LEFT JOIN node__field_work_email work_email ON all_entities.entity_id = work_email.entity_id
    LEFT JOIN node__field_preferred_email preferred_email ON all_entities.entity_id = preferred_email.entity_id
"""

SELECT_FIELDS = """
    all_entities.entity_id,
    p.field_phone_value AS phone,
    f.field_first_name_value AS first_name,
    l.field_last_name_value AS last_name,
    e.field_email_value AS email,
    lat.field_lat_value AS field_lat_value,
    lon.field_lon_value AS field_lon_value,
    city.field_billing_city_value AS billing_city,
    state.field_billing_state_value AS billing_state,
    street.field_billing_street_value AS billing_street,
    zip.field_billing_zip_postal_code_value AS billing_zip,
    mobile.field_mobile_value AS mobile,
    home_phone.field_home_phone_value AS home_phone,
    work_phone.field_work_phone_value AS work_phone,
    preferred_phone.field_preferred_phone_value AS preferred_phone,
    addl_email1.field_addl_email_1_value AS addl_email_1,
    addl_email2.field_addl_email_2_value AS addl_email_2,
    alt_email.field_alternate_email_value AS alternate_email,
    home_email.field_home_email_value AS home_email,
    work_email.field_work_email_value AS work_email,
    preferred_email.field_preferred_email_value AS preferred_email
"""

def test_mysql_connection():
    """Test MySQL connection with multiple methods"""
    
    # Connection parameters
    config = {
        'host': '45.79.215.153',        
        'port': 3306,                   
        'user': 'voice_ai_bot',        
        'password': 'Vn?E+y02Gsq[',    
        'database': 'sankara_drp'
    }
    
    print("Testing MySQL connection with different methods...")
    print("="*60)
    
    # Method 1: Try mysql-connector-python
    try:
        import mysql.connector
        print("🔄 Method 1: Trying mysql-connector-python...")
        
        conn = mysql.connector.connect(
            host=config['host'],
            port=config['port'],
            user=config['user'],
            password=config['password'],
            database=config['database'],
            ssl_disabled=True,
            autocommit=True,
            connect_timeout=10
        )
        
        print("✅ mysql-connector-python connection successful!")
        
        # Test query
        cursor = conn.cursor()
        cursor.execute("SELECT VERSION()")
        version = cursor.fetchone()[0]
        print(f"MySQL Version: {version}")

        # Show tables to identify the correct one
        print("\n" + "="*20)
        print("SHOWING TABLES in sankara_drp:")
        cursor.execute("SHOW TABLES")
        tables = cursor.fetchall()
        for table in tables:
            print(f"  -> {table[0]}")
        print("="*20 + "\n")
        
        cursor.close()
        
        return conn, "mysql-connector"
        
    except ImportError:
        print("❌ mysql-connector-python not installed")
    except Exception as e:
        print(f"❌ mysql-connector-python failed: {e}")
    
    # Method 2: Try PyMySQL
    try:
        import pymysql
        print("🔄 Method 2: Trying PyMySQL...")
        
        conn = pymysql.connect(
            host=config['host'],
            port=config['port'],
            user=config['user'],
            password=config['password'],
            database=config['database'],
            connect_timeout=10,
            charset='utf8mb4'
        )
        
        print("✅ PyMySQL connection successful!")
        
        # Test query
        cursor = conn.cursor()
        cursor.execute("SELECT VERSION()")
        version = cursor.fetchone()[0]
        print(f"MySQL Version: {version}")
        cursor.close()
        
        return conn, "pymysql"
        
    except ImportError:
        print("❌ PyMySQL not installed")
    except Exception as e:
        print(f"❌ PyMySQL failed: {e}")
    
    # Method 3: Try SQLAlchemy with PyMySQL
    try:
        from sqlalchemy import create_engine
        import pymysql
        print("🔄 Method 3: Trying SQLAlchemy with PyMySQL...")
        
        connection_string = f"mysql+pymysql://{config['user']}:{config['password']}@{config['host']}:{config['port']}/{config['database']}"
        engine = create_engine(connection_string, connect_args={'connect_timeout': 10})
        
        # Test connection
        with engine.connect() as conn:
            result = conn.execute("SELECT VERSION()")
            version = result.fetchone()[0]
            print(f"✅ SQLAlchemy connection successful!")
            print(f"MySQL Version: {version}")
        
        return engine, "sqlalchemy"
        
    except ImportError:
        print("❌ SQLAlchemy or PyMySQL not installed")
    except Exception as e:
        print(f"❌ SQLAlchemy failed: {e}")
    
    return None, None

def execute_query_with_method(connection, method, query):
    """Execute query based on connection method"""
    
    try:
        if method == "mysql-connector":
            cursor = connection.cursor(buffered=True)
            cursor.execute(query)
            results = cursor.fetchall()
            columns = [desc[0] for desc in cursor.description]
            cursor.close()
            df = pd.DataFrame(results, columns=columns)
            
        elif method == "pymysql":
            cursor = connection.cursor()
            cursor.execute(query)
            results = cursor.fetchall()
            columns = [desc[0] for desc in cursor.description]
            cursor.close()
            df = pd.DataFrame(results, columns=columns)
            
        elif method == "sqlalchemy":
            df = pd.read_sql(query, connection)
            
        else:
            print(f"❌ Unknown method: {method}")
            return None
            
        # Convert numpy types to Python native types for JSON serialization
        for col in df.columns:
            if df[col].dtype == 'bool':
                df[col] = df[col].astype(bool)
            elif df[col].dtype in ['int64', 'int32']:
                df[col] = df[col].astype(int)
            elif df[col].dtype in ['float64', 'float32']:
                df[col] = df[col].astype(float)
            elif df[col].dtype == 'object':
                # Convert any remaining numpy types in object columns
                df[col] = df[col].apply(lambda x: x.item() if hasattr(x, 'item') else x)
            
        return df
        
    except Exception as e:
        print(f"❌ Error executing query with {method}: {e}")
        return None

def convert_df_to_json_serializable(df):
    """Convert DataFrame to JSON serializable format"""
    if df is None or df.empty:
        return []
    df = df.astype(object)  # force all columns to object dtype
    def to_native(val):
        # Debug: print the type and value that's causing issues
        if hasattr(val, 'dtype') and str(val.dtype) == 'bool':
            print(f"DEBUG: Found numpy bool_ value: {val} (type: {type(val)})")
        if isinstance(val, np.generic):
            print(f"DEBUG: Converting numpy generic: {val} (type: {type(val)})")
            return val.item()
        # Handle arrays/lists/tuples recursively
        if isinstance(val, (list, tuple, np.ndarray)):
            return [to_native(v) for v in val]
        # Handle dicts recursively
        if isinstance(val, dict):
            return {k: to_native(v) for k, v in val.items()}
        # Handle pandas NA
        if str(type(val)).endswith(".NAType'>"):
            return None
        # Handle datetimes
        if hasattr(val, 'isoformat'):
            return val.isoformat()
        # Handle None
        if val is None:
            return None
        # Handle native types
        if isinstance(val, (bool, int, float, str)):
            return val
        # Fallback: string
        return str(val)
    records = []
    for _, row in df.iterrows():
        record = {col: to_native(row[col]) for col in df.columns}
        records.append(record)
    return records

def get_output_path():
    """Get the path to save CSV file in parent directory's public folder"""
    
    # Get current directory
    current_dir = os.getcwd()
    print(f"📁 Current directory: {current_dir}")
    
    # Get parent directory
    parent_dir = os.path.dirname(current_dir)
    print(f"📁 Parent directory: {parent_dir}")
    
    # Create path to public folder in parent directory
    public_dir = os.path.join(parent_dir, 'public')
    print(f"📁 Target public directory: {public_dir}")
    
    # Create public directory if it doesn't exist
    try:
        if not os.path.exists(public_dir):
            os.makedirs(public_dir)
            print(f"✅ Created public directory: {public_dir}")
        else:
            print(f"✅ Public directory already exists: {public_dir}")
    except Exception as e:
        print(f"❌ Error creating public directory: {e}")
        print(f"⚠️ Falling back to parent directory: {parent_dir}")
        return parent_dir
    
    return public_dir

@app.route('/api/run-test', methods=['POST'])
def run_test_script():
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

@app.route('/api/save-filtered-data', methods=['POST'])
def save_filtered_data():
    try:
        data = request.json
        if not data or 'rows' not in data or 'headers' not in data:
            return jsonify({'success': False, 'error': 'Invalid data format'})
        # No saving to CSV here
        return jsonify({'success': True})
    except Exception as e:
        print(f"❌ Error: {e}")
        return jsonify({'success': False, 'error': str(e)})

@app.route('/api/live-data', methods=['GET'])
def get_live_data():
    # Get pagination parameters
    page = request.args.get('page', 1, type=int)
    page_size = request.args.get('page_size', 100000, type=int)  # EXTREME: Default 100000 records per page for maximum parallel throughput
    search_term = request.args.get('search', '')
    lat = request.args.get('lat', type=float)
    lon = request.args.get('lon', type=float)
    radius = request.args.get('radius', type=float)
    
    # Calculate offset
    offset = (page - 1) * page_size
    
    # Build the query with pagination
    base_query = f"SELECT {SELECT_FIELDS} FROM {ALL_ENTITIES_SUBQUERY} {JOIN_CLAUSES}"
    where_clauses = []
    
    # Add search filter if provided
    if search_term:
        where_clauses.append(f"(p.field_phone_value LIKE '%%{search_term}%%' OR f.field_first_name_value LIKE '%%{search_term}%%' OR l.field_last_name_value LIKE '%%{search_term}%%' OR e.field_email_value LIKE '%%{search_term}%%' OR city.field_billing_city_value LIKE '%%{search_term}%%' OR state.field_billing_state_value LIKE '%%{search_term}%%')")
    
    # Add geo filter if provided
    if lat is not None and lon is not None and radius is not None:
        # Haversine formula in SQL (miles)
        where_clauses.append(f"(lat.field_lat_value IS NOT NULL AND lon.field_lon_value IS NOT NULL AND 3958.8 * 2 * ASIN(SQRT(POWER(SIN(RADIANS(lat.field_lat_value - {lat})/2),2) + COS(RADIANS({lat})) * COS(RADIANS(lat.field_lat_value)) * POWER(SIN(RADIANS(lon.field_lon_value - {lon})/2),2))) <= {radius})")
    
    if where_clauses:
        base_query += ' WHERE ' + ' AND '.join(where_clauses)
    
    # Add pagination with optimized query
    query = base_query + f' LIMIT {page_size} OFFSET {offset}'
    
    # Get total count for pagination info
    if where_clauses:
        count_query = f"SELECT COUNT(all_entities.entity_id) as total FROM {ALL_ENTITIES_SUBQUERY} {JOIN_CLAUSES} WHERE {' AND '.join(where_clauses)}"
    else:
        count_query = f"SELECT COUNT(*) as total FROM {ALL_ENTITIES_SUBQUERY}"
    
    conn, method = test_mysql_connection()
    if not conn:
        return jsonify({'success': False, 'error': 'DB connection failed'}), 500
    
    # Get total count
    count_df = execute_query_with_method(conn, method, count_query)
    if count_df is None:
        return jsonify({'success': False, 'error': 'Count query failed'}), 500
    
    total_records = count_df.iloc[0]['total'] if not count_df.empty else 0
    
    # Get paginated data
    df = execute_query_with_method(conn, method, query)
    if df is None:
        return jsonify({'success': False, 'error': 'Query failed'}), 500
    
    # Calculate pagination info
    total_pages = (total_records + page_size - 1) // page_size
    
    # Debug: Check what's in total_records
    print(f"DEBUG: total_records type: {type(total_records)}, value: {total_records}")
    
    # Convert to JSON serializable format
    data_records = convert_df_to_json_serializable(df)
    
    # Create pagination object with explicit type conversion
    pagination = {
        'current_page': int(page),
        'page_size': int(page_size),
        'total_records': int(total_records),
        'total_pages': int(total_pages),
        'has_next': bool(page < total_pages),
        'has_prev': bool(page > 1)
    }
    
    print(f"DEBUG: pagination object: {pagination}")
    
    return jsonify({
        'success': True, 
        'data': data_records,
        'pagination': pagination
    })

@app.route('/api/stream-data', methods=['GET'])
def stream_data():
    """PARALLEL STREAMING - EXTREME SPEED OPTIMIZATION"""
    import threading
    import queue
    import time
    
    def generate():
        # PARALLEL OPTIMIZATION: Multiple concurrent database connections
        batch_size = 80000  # 80K records per batch for optimal memory usage
        num_parallel_workers = 4  # 4 concurrent database connections
        
        yield f"data: {json.dumps({'type': 'start', 'message': 'Starting parallel high-speed stream...'})}\n\n"
        
        # Get total count
        count_query = f"SELECT COUNT(*) as total FROM {ALL_ENTITIES_SUBQUERY}"
        conn, method = test_mysql_connection()
        if not conn:
            yield f"data: {json.dumps({'type': 'error', 'message': 'Database connection failed'})}\n\n"
            return
            
        count_df = execute_query_with_method(conn, method, count_query)
        total_records = count_df.iloc[0]['total'] if count_df is not None and not count_df.empty else 0
        conn.close()
        
        # Calculate parallel batch distribution
        total_batches = (total_records + batch_size - 1) // batch_size
        result_queue = queue.Queue()
        
        def fetch_batch_worker(batch_num):
            """Worker function to fetch a batch in parallel"""
            try:
                offset = batch_num * batch_size
                remaining = total_records - offset
                current_batch_size = min(batch_size, remaining)
                
                if current_batch_size <= 0:
                    return
                
                # Each worker gets its own connection
                worker_conn, worker_method = test_mysql_connection()
                if not worker_conn:
                    result_queue.put((batch_num, None, "Connection failed"))
                    return
                
                query = f"SELECT {SELECT_FIELDS} FROM {ALL_ENTITIES_SUBQUERY} {JOIN_CLAUSES} LIMIT {current_batch_size} OFFSET {offset}"
                df = execute_query_with_method(worker_conn, worker_method, query)
                
                if df is not None and not df.empty:
                    records = convert_df_to_json_serializable(df)
                    result_queue.put((batch_num, records, None))
                else:
                    result_queue.put((batch_num, [], None))
                
                worker_conn.close()
                
            except Exception as e:
                result_queue.put((batch_num, None, str(e)))
        
        # Launch parallel workers in batches to avoid overwhelming database
        total_sent = 0
        batch_num = 0
        
        while batch_num < total_batches:
            # Launch up to num_parallel_workers concurrent workers
            workers = []
            current_batch_group = min(num_parallel_workers, total_batches - batch_num)
            
            for i in range(current_batch_group):
                worker = threading.Thread(target=fetch_batch_worker, args=(batch_num + i,))
                workers.append(worker)
                worker.start()
            
            # Collect results from this batch group
            batch_results = {}
            for i in range(current_batch_group):
                try:
                    result_batch_num, records, error = result_queue.get(timeout=30)
                    if error:
                        yield f"data: {json.dumps({'type': 'error', 'message': error})}\n\n"
                        continue
                    batch_results[result_batch_num] = records
                except queue.Empty:
                    yield f"data: {json.dumps({'type': 'error', 'message': 'Worker timeout'})}\n\n"
                    break
            
            # Wait for all workers to complete
            for worker in workers:
                worker.join()
            
            # Stream results in order
            for i in range(current_batch_group):
                current_batch_idx = batch_num + i
                if current_batch_idx in batch_results:
                    records = batch_results[current_batch_idx]
                    if records:
                        total_sent += len(records)
                        yield f"data: {json.dumps({'type': 'data', 'records': records, 'page': current_batch_idx + 1, 'total_sent': total_sent})}\n\n"
            
            batch_num += current_batch_group
        
        yield f"data: {json.dumps({'type': 'complete', 'total_sent': total_sent})}\n\n"
        yield f"data: {json.dumps({'type': 'end'})}\n\n"
    
    return Response(generate(), mimetype='text/event-stream', headers={
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*'
    })

@app.route('/api/total-count', methods=['GET'])
def get_total_count():
    """Get total count of records for pagination info"""
    query = f"SELECT COUNT(*) as total FROM {ALL_ENTITIES_SUBQUERY}"
    
    conn, method = test_mysql_connection()
    if not conn:
        return jsonify({'success': False, 'error': 'DB connection failed'}), 500
    
    df = execute_query_with_method(conn, method, query)
    if df is None:
        return jsonify({'success': False, 'error': 'Query failed'}), 500
    
    # Convert to JSON serializable format and get total
    records = convert_df_to_json_serializable(df)
    total_records = records[0]['total'] if records else 0
    
    return jsonify({
        'success': True,
        'total_records': int(total_records)
    })

@app.route('/api/set-event-info', methods=['POST'])
def set_event_info():
    data = request.json
    if not data or 'event_info' not in data:
        return jsonify({'success': False, 'error': 'Missing event_info'}), 400
    call_batch.event_info = data['event_info']
    return jsonify({'success': True})

@app.route('/api/filtered-data', methods=['POST'])
def receive_filtered_data():
    data = request.json
    if not data or 'filtered_data' not in data:
        return jsonify({'success': False, 'error': 'Missing filtered_data'}), 400
    print('Filtered data received from frontend:')
    print(json.dumps(data['filtered_data'], indent=2))
    return jsonify({'success': True})

if __name__ == '__main__':
    app.run(port=3000, debug=True)
























