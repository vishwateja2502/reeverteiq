from motor.motor_asyncio import AsyncIOMotorClient
from retell import Retell
import datetime
from typing import List, Dict, Any
import asyncio

class DataManager:
    def __init__(self):
        # MongoDB setup
        self.uri = "mongodb+srv://kapishrachamalla32:Soadnire32@expense-tracker.2flpy8i.mongodb.net/?retryWrites=true&w=majority&appName=expense-tracker"
        self.client = AsyncIOMotorClient(self.uri)
        self.db = self.client['reevertiq']
        self.calls_collection = self.db['calls']
        
        # Retell setup
        self.api_key = 'key_8aba4b37f13ab31a79ab9cd1fc02'
        self.retell_client = Retell(api_key=self.api_key)
        self.agent_cache = {}
        
        # Index will be created when initialize() is called
    
    async def initialize(self):
        """Initialize the DataManager by creating necessary indexes"""
        await self.calls_collection.create_index('call_id', unique=True)

    def convert_epoch_ms_to_tct(self, ms_str):
        seconds, ms_remainder = divmod(ms_str, 1000)
        dt_utc = datetime.datetime.utcfromtimestamp(seconds)
        ist_offset = datetime.timedelta(hours=5, minutes=30)
        dt_ist = dt_utc + ist_offset
        dt_ist = dt_ist + datetime.timedelta(seconds=2)
        return dt_ist.strftime("%B %d, %Y, %H:%M:%S")

    def convert_epoch_ms_to_ist(self, ms_str):
        seconds, ms_remainder = divmod(ms_str, 1000)
        dt_utc = datetime.datetime.utcfromtimestamp(seconds)
        ist_offset = datetime.timedelta(hours=5, minutes=30)
        dt_ist = dt_utc + ist_offset
        return dt_ist.strftime("%B %d, %Y, %H:%M:%S")

    async def get_agent_names(self):
        try:
            if not self.agent_cache:
                agent_responses = self.retell_client.agent.list()
                for agent in agent_responses:
                    self.agent_cache[agent.agent_id] = agent.agent_name
            return self.agent_cache
        except Exception as e:
            print(f"Error fetching agent names: {e}")
            return {}

    async def process_call_data(self, call_responses):
        # Made async to properly handle agent names fetching
        data = []
        agent_names = await self.get_agent_names()
        
        try:
            if call_responses is None:
                return data
                
            for call in call_responses:
                try:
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
                        'call_successful': False,
                        'tool_calling_time': '',
                    }
                    
                    # Basic attributes
                    for attr in ['call_id', 'agent_id', 'to_number', 'call_status', 'transcript', 
                               'recording_url', 'disconnection_reason', 'call_type', 'direction', 
                               'from_number']:
                        if hasattr(call, attr):
                            row[attr] = getattr(call, attr)

                    # Timestamps
                    if hasattr(call, 'end_timestamp') and call.end_timestamp is not None:
                        row['tool_calling_time'] = self.convert_epoch_ms_to_tct(call.end_timestamp)
                    
                    if hasattr(call, 'start_timestamp') and call.start_timestamp is not None:
                        row['date'] = self.convert_epoch_ms_to_ist(call.start_timestamp)

                    # Call cost and duration
                    if hasattr(call, 'call_cost') and call.call_cost is not None:
                        if hasattr(call.call_cost, 'total_duration_seconds'):
                            row['total_duration_minutes'] = round(call.call_cost.total_duration_seconds / 60, 2)
                        if hasattr(call.call_cost, 'combined_cost'):
                            row['cost'] = round(call.call_cost.combined_cost/100, 3)

                    # Latency
                    if (hasattr(call, 'latency') and call.latency is not None and 
                        hasattr(call.latency, 'e2e') and call.latency.e2e is not None):
                        for metric in ['max', 'min', 'p99']:
                            if hasattr(call.latency.e2e, metric):
                                row[f'latency_{metric}'] = getattr(call.latency.e2e, metric)

                    # Call analysis
                    if hasattr(call, 'call_analysis') and call.call_analysis is not None:
                        if hasattr(call.call_analysis, 'call_summary'):
                            row['call_summary'] = call.call_analysis.call_summary
                        if hasattr(call.call_analysis, 'user_sentiment'):
                            row['user_sentiment'] = call.call_analysis.user_sentiment
                        if hasattr(call.call_analysis, 'call_successful'):
                            row['call_successful'] = call.call_analysis.call_successful

                    # Agent name
                    if hasattr(call, 'agent_id'):
                        row['agent_name'] = agent_names.get(call.agent_id, 'Unknown Agent')

                    # Only add completed calls
                    if row['call_status'] != 'ongoing':
                        data.append(row)

                except Exception as e:
                    print(f"Error processing individual call: {e}")
                    continue
                    
        except Exception as e:
            print(f"Error processing calls: {e}")
            
        return data

    async def fetch_and_store_calls(self) -> int:
        try:
            total_saved = 0
            pagination_key = None
            batch_size = 100
            
            # Get existing call IDs
            existing_ids = set()
            async for doc in self.calls_collection.find({}, {'call_id': 1}):
                existing_ids.add(doc['call_id'])
            print(f"Found {len(existing_ids)} existing calls in DB")
            
            while True:
                # Fetch batch of calls
                calls = (self.retell_client.call.list(limit=batch_size) if pagination_key is None 
                        else self.retell_client.call.list(limit=batch_size, pagination_key=pagination_key))
                
                if not calls:
                    break
                
                # Process all calls in batch
                processed_data = await self.process_call_data(calls)
                
                # Save new calls
                for call_data in processed_data:
                    if call_data['call_id'] not in existing_ids:
                        try:
                            await self.calls_collection.update_one(
                                {'call_id': call_data['call_id']},
                                {'$set': call_data},
                                upsert=True
                            )
                            total_saved += 1
                            existing_ids.add(call_data['call_id'])
                            print(f"Saved new call: {call_data['call_id']}")
                        except Exception as e:
                            print(f"Error saving call {call_data['call_id']}: {e}")
                
                # Check if we need to continue pagination
                if len(calls) < batch_size:
                    break
                    
                pagination_key = calls[-1].call_id
            
            print(f"Successfully saved {total_saved} new calls")
            return total_saved
            
        except Exception as e:
            print(f"Error fetching calls: {e}")
            return 0

    async def get_all_calls(self) -> List[Dict]:
        try:
            cursor = self.calls_collection.find({}, {'_id': 0}).sort('date', -1)
            return await cursor.to_list(length=None)
        except Exception as e:
            print(f"Error retrieving calls: {e}")
            return []

    async def clear_all_data(self) -> bool:
        try:
            await self.calls_collection.delete_many({})
            return True
        except Exception as e:
            print(f"Error clearing data: {e}")
            return False 