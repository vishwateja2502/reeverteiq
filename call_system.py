from pymongo import MongoClient
from pymongo.errors import ConnectionFailure
import datetime
from retell import Retell
from warnings import filterwarnings
filterwarnings('ignore')
import time

class CallDB:
    def __init__(self):
        # MongoDB connection
        self.uri = "mongodb+srv://kapishrachamalla32:Soadnire32@expense-tracker.2flpy8i.mongodb.net/?retryWrites=true&w=majority&appName=expense-tracker"
        self.mongo_client = MongoClient(self.uri)
        self.db = self.mongo_client['reevertiq']
        self.calls = self.db['calls']
        self.call_tracker = self.db['call_tracker']
        
        # Create indexes
        self.calls.create_index('call_id', unique=True)
        self.call_tracker.create_index('call_id', unique=True)

    def save_calls(self, processed_data):
        try:
            saved_count = 0
            for call in processed_data:
                call['processed_at'] = datetime.datetime.utcnow()
                
                # Debug print
                print(f"Attempting to save call_id: {call.get('call_id')}")
                
                try:
                    result = self.calls.update_one(
                        {'call_id': call['call_id']},
                        {'$set': call},
                        upsert=True
                    )
                    
                    if result.modified_count > 0 or result.upserted_id:
                        saved_count += 1
                        print(f"Successfully saved/updated call: {call['call_id']}")
                    else:
                        print(f"Call was not modified/saved: {call['call_id']}")
                    
                    # Update call tracker
                    self.call_tracker.update_one(
                        {'call_id': call['call_id']},
                        {'$set': {
                            'call_id': call['call_id'],
                            'processed_at': datetime.datetime.utcnow(),
                            'status': 'processed'
                        }},
                        upsert=True
                    )
                except Exception as e:
                    print(f"Error saving individual call {call.get('call_id')}: {e}")
                    continue
            
            print(f"Successfully saved {saved_count} out of {len(processed_data)} calls")
            return True
            
        except Exception as e:
            print(f"Error in save_calls: {e}")
            return False

    def get_all_calls(self):
        try:
            return list(self.calls.find({}, {'_id': 0}))
        except Exception as e:
            print(f"Error getting calls: {e}")
            return []

    def get_existing_call_ids(self):
        try:
            return [doc['call_id'] for doc in self.calls.find({}, {'call_id': 1, '_id': 0})]
        except Exception as e:
            print(f"Error getting existing call_ids: {e}")
            return []

    def verify_db_connection(self):
        try:
            # Test the connection
            self.mongo_client.admin.command('ping')
            
            # Get collection stats
            call_count = self.calls.count_documents({})
            tracker_count = self.call_tracker.count_documents({})
            
            print(f"MongoDB Connection: Success")
            print(f"Total calls in DB: {call_count}")
            print(f"Total entries in call tracker: {tracker_count}")
            
            # Show a sample of the most recent calls
            recent_calls = list(self.calls.find({}).sort('date', -1).limit(3))
            print("\nMost recent calls in DB:")
            for call in recent_calls:
                print(f"Call ID: {call.get('call_id')}, Date: {call.get('date')}")
            
            return True
        except Exception as e:
            print(f"MongoDB Connection Error: {e}")
            return False

class Call:
    def __init__(self):
        self.api_key = 'key_8aba4b37f13ab31a79ab9cd1fc02'
        self.client = Retell(api_key=self.api_key)
        self.agent_cache = {}
        self.db = CallDB()

    def convert_epoch_ms_to_tct(self, ms_str):
        """
        Convert a Unix-epoch millisecond timestamp string to IST formatted as:
        'Month Day, Year, HH:MM:SS.mmm' with 2 seconds added
        """
        # Parse input and split into seconds and milliseconds
        seconds, ms_remainder = divmod(ms_str, 1000)
        
        # Create UTC datetime from seconds, then add IST offset
        dt_utc = datetime.datetime.utcfromtimestamp(seconds)
        ist_offset = datetime.timedelta(hours=5, minutes=30)
        dt_ist = dt_utc + ist_offset
        
        # Add 2 seconds
        dt_ist = dt_ist + datetime.timedelta(seconds=2)
        
        # Format datetime and append milliseconds
        formatted = dt_ist.strftime("%B %d, %Y, %H:%M:%S")
        return f"{formatted}"

    def convert_epoch_ms_to_ist(self, ms_str):
        seconds, ms_remainder = divmod(ms_str, 1000)
        dt_utc = datetime.datetime.utcfromtimestamp(seconds)
        ist_offset = datetime.timedelta(hours=5, minutes=30)
        dt_ist = dt_utc + ist_offset
        formatted = dt_ist.strftime("%B %d, %Y, %H:%M:%S")
        return f"{formatted}"

    def process_call_data(self, call_responses):
        data = []
        agent_names = self.get_agent_names()
        
        try:
            if call_responses is None:
                return data
                
            for call in call_responses:
                try:
                    # First check if call is ongoing
                    if hasattr(call, 'call_status') and call.call_status == 'ongoing':
                        continue  # Skip ongoing calls
                    
                    row = {
                        'from_number': '',
                        'direction': '',
                        'call_id': '',
                        'agent_id': '',
                        'agent_name': '',
                        'call_status': '',
                        'total_duration_minutes': 0,
                        'cost': 0,
                        'transcript': '',
                        'recording_url': '',
                        'disconnection_reason': '',
                        'latency_max': 0,
                        'latency_min': 0,
                        'latency_p99': 0,
                        'call_summary': '',
                        'user_sentiment': '',
                        'date': None,
                        'call_type': '',
                        'to_number': '',
                        'call_successful': '',
                        'tool_calling_time': '',
                    }
                    
                    # Safely get basic attributes
                    try:
                        row['call_id'] = call.call_id if hasattr(call, 'call_id') else ''
                    except Exception:
                        pass

                     
                        
                    try:
                        row['agent_id'] = call.agent_id if hasattr(call, 'agent_id') else ''
                    except Exception:
                        pass
                    try :
                        row['to_number'] = call.to_number if hasattr(call, 'to_number') else ''
                    except Exception:
                        pass        
                    try:
                        row['call_status'] = call.call_status if hasattr(call, 'call_status') else ''
                    except Exception:
                        pass
                        
                    try:
                        row['transcript'] = call.transcript if hasattr(call, 'transcript') else ''
                    except Exception:
                        pass
                        
                    try:
                        row['recording_url'] = call.recording_url if hasattr(call, 'recording_url') else ''
                    except Exception:
                        pass
                        
                    try:
                        row['disconnection_reason'] = call.disconnection_reason if hasattr(call, 'disconnection_reason') else ''
                    except Exception:
                        pass
                    
                    #add convert_epoch_ms_to_ist
                    try:
                        if hasattr(call, 'end_timestamp') and call.end_timestamp is not None:
                            row['tool_calling_time'] = self.convert_epoch_ms_to_tct(call.end_timestamp)
                    except Exception:
                        pass 
                    # Handle date conversion safely
                    try:
                        if hasattr(call, 'start_timestamp') and call.start_timestamp is not None:
                            row['date'] = self.convert_epoch_ms_to_ist(call.start_timestamp)
                    except Exception:
                        row['date'] = None
                    
                    # Check call type safely
                    try:
                        if hasattr(call, 'call_type'):
                            row['call_type'] = call.call_type
                    except Exception:
                        pass
                    
                    # Only try to get phone-specific attributes if it's a phone call
                    try:
                        if getattr(call, 'call_type', '') == 'phone_call':
                            try:
                                row['from_number'] = call.from_number if hasattr(call, 'from_number') else ''
                            except Exception:
                                pass
                                
                            try:
                                row['direction'] = call.direction if hasattr(call, 'direction') else ''
                            except Exception:
                                pass
                    except Exception:
                        pass
                    
                    # Handle call cost safely
                    try:
                        if hasattr(call, 'call_cost') and call.call_cost is not None:
                            try:
                                if hasattr(call.call_cost, 'total_duration_seconds'):
                                    row['total_duration_minutes'] = round(call.call_cost.total_duration_seconds / 60, 2)
                            except Exception:
                                pass
                                
                            try:
                                if hasattr(call.call_cost, 'combined_cost'):
                                    row['cost'] = round(call.call_cost.combined_cost/100, 3)
                            except Exception:
                                pass
                    except Exception:
                        pass
                    
                    # Handle latency safely
                    try:
                        if (hasattr(call, 'latency') and 
                            call.latency is not None and 
                            hasattr(call.latency, 'e2e') and 
                            call.latency.e2e is not None):
                            
                            try:
                                row['latency_max'] = call.latency.e2e.max if hasattr(call.latency.e2e, 'max') else 0
                            except Exception:
                                pass
                                
                            try:
                                row['latency_min'] = call.latency.e2e.min if hasattr(call.latency.e2e, 'min') else 0
                            except Exception:
                                pass
                                
                            try:
                                row['latency_p99'] = call.latency.e2e.p99 if hasattr(call.latency.e2e, 'p99') else 0
                            except Exception:
                                pass
                    except Exception:
                        pass
                    
                    # Handle call analysis safely
                    try:
                        if hasattr(call, 'call_analysis') and call.call_analysis is not None:
                            try:
                                row['call_summary'] = call.call_analysis.call_summary if hasattr(call.call_analysis, 'call_summary') else ''
                            except Exception:
                                pass
                                
                            try:
                                row['user_sentiment'] = call.call_analysis.user_sentiment if hasattr(call.call_analysis, 'user_sentiment') else ''
                            except Exception:
                                pass
                    except Exception:
                        pass
                    
                    # Check if call was successful
                    try:
                        row['call_successful'] = call.call_analysis.call_successful 
                    except Exception:
                        pass
                    
                    
                    # Add agent name to the row data
                    try:
                        if hasattr(call, 'agent_id'):
                            row['agent_id'] = call.agent_id
                            row['agent_name'] = agent_names.get(call.agent_id, 'Unknown Agent')
                    except Exception:
                        pass
                    
                    # Only add to data if call is complete
                    if row['call_status'] != 'ongoing':
                        data.append(row)
                    
                except Exception as e:
                    continue
                    
        except Exception as e:
            pass
                    
        return data
                    
        

    def get_agent_names(self):
        try:
            if not self.agent_cache:
                agent_responses = self.client.agent.list()
                for agent in agent_responses:
                    self.agent_cache[agent.agent_id] = agent.agent_name
            return self.agent_cache
        except Exception as e:
            print(f"Error fetching agent names: {e}")
            return {}

    def fetch_all_calls(self):
        try:
            total_calls = 0
            pagination_key = None
            batch_size = 100
            
            # Get existing call IDs from DB first
            existing_call_ids = set(self.db.get_existing_call_ids())
            print(f"Found {len(existing_call_ids)} existing calls in DB")
            
            while True:
                if pagination_key is None:
                    call_responses = self.client.call.list(limit=batch_size)
                else:
                    call_responses = self.client.call.list(
                        limit=batch_size,
                        pagination_key=str(pagination_key)
                    )
                
                if not call_responses:
                    break
                
                # Process and filter out ongoing and existing calls
                new_calls = []
                for call in call_responses:
                    # Skip if call is already in DB or ongoing
                    if hasattr(call, 'call_id'):
                        if call.call_id in existing_call_ids:
                            continue  # Skip but don't stop
                        
                        if hasattr(call, 'call_status'):
                            if call.call_status == 'ongoing':
                                print(f"Skipping ongoing call: {call.call_id}")
                                continue
                            elif call.call_status == 'ended':
                                new_calls.append(call)
                
                # Process only new calls
                if new_calls:
                    processed_data = self.process_call_data(new_calls)
                    if processed_data:
                        self.db.save_calls(processed_data)
                        total_calls += len(processed_data)
                        # Add new call_ids to our existing set
                        for call in processed_data:
                            existing_call_ids.add(call['call_id'])
                        print(f"Added {len(processed_data)} new calls")
                
                # If this batch was smaller than requested, we've hit the end
                if len(call_responses) < batch_size:
                    break
                
                # Get last call_id for next batch
                pagination_key = call_responses[-1].call_id
                
            print(f"Successfully processed {total_calls} new completed calls")
            print(f"Total calls in DB now: {len(existing_call_ids)}")
            return total_calls
            
        except Exception as e:
            print(f"Error fetching calls: {e}")
            return 0

    def get_call_data(self):
        try:
            # Debug print
            all_calls = list(self.calls.find({}, {'_id': 0}))
            print(f"Retrieved {len(all_calls)} calls from MongoDB")
            return all_calls
        except Exception as e:
            print(f"Error getting calls from DB: {e}")
            return []

# Test the code
if __name__ == "__main__":
    call = Call()
    start_time = time.time()
    # Test 1: Fetch and save all calls
    print("Testing fetch_all_calls...")
    total_calls = call.fetch_all_calls()
    print(f"Total calls processed: {total_calls}")
    
    # Test 2: Get calls from DB
    print("\nTesting get_call_data...")
    calls = call.get_call_data()
    print(f"Total calls in DB: {len(calls)}")
    end_time = time.time()
    print(f"Time taken: {end_time - start_time} seconds")
    # Test 3: Print first call details
    if calls:
        print("\nFirst call details:")
        print(calls[0])