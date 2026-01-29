from retell import Retell
import datetime 
class Call:
    def __init__(self):
        self.api_key = 'key_8aba4b37f13ab31a79ab9cd1fc02'
        self.client = Retell(api_key=self.api_key)
        self.agent_cache = {}

    # def convert_epoch_ms_to_ist(self, ms_timestamp):
    #     """
    #     Convert a Unix-epoch millisecond timestamp to IST (Indian Standard Time)
    #     formatted as: 'Month Day, Year, HH:MM:SS.mmm' with 2 seconds added
    #     """
    #     if ms_timestamp is None:
    #         return None
        
    #     # Split milliseconds into seconds and milliseconds
    #     seconds, ms_remainder = divmod(ms_timestamp, 1000)
        
    #     # Create UTC datetime from seconds
    #     dt_utc = datetime.datetime.utcfromtimestamp(seconds)
        
    #     # Add IST offset (UTC+5:30)
    #     ist_offset = datetime.timedelta(hours=5, minutes=30)
    #     dt_ist = dt_utc + ist_offset
        
    #     # Add 2 seconds
    #     dt_ist = dt_ist + datetime.timedelta(seconds=2)
        
    #     # Format datetime and append milliseconds
    #     formatted = dt_ist.strftime("%B %d, %Y, %H:%M:%S")
    #     return f"{formatted}.{ms_remainder:03d}"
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
        
        
        # Format datetime and append milliseconds
        formatted = dt_ist.strftime("%B %d, %Y, %H:%M:%S")
        return f"{formatted}"

    def get_agent_names(self):
        """
        Fetch agent names from Retell API and cache them
        """
        try:
            if not self.agent_cache:
                agent_responses = self.client.agent.list()
                for agent in agent_responses:
                    self.agent_cache[agent.agent_id] = agent.agent_name
            return self.agent_cache
        except Exception as e:
            print(f"Error fetching agent names: {e}")
            return {}

    def process_call_data(self,call_responses):
        """
        Process call response data into a standardized format with robust exception handling.
        
        Args:
            call_responses: List of call response objects
            
        Returns:
            List of dictionaries containing processed call data
        """
        data = []
        
        # Get agent names first
        agent_names = self.get_agent_names()
        
        try:
            # Handle the case where call_responses is None or not iterable
            if call_responses is None:
                return data
                
            for call in call_responses:
                try:
                    # Initialize default values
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
                    
                    # Add the processed row to our data
                    data.append(row)
                except Exception as e:
                    # If processing a single call fails, continue with the next one
                    continue
                    
        except Exception as e:
            # Return whatever data we've managed to process so far
            pass
            
        return data
    def get_call_data(self):
        """
        Fetch and process call data from the Retell API.
        
        Returns:
            List of dictionaries containing processed call data
        """

        try:
            call_responses = self.client.call.list(limit=1000)
            return self.process_call_data(call_responses)
        except Exception as e:
            # Handle any exceptions that occur during the API call
            return []
    
    def print_all_transcripts_by_sno(self):
        """
        Print all transcripts of all calls by S.no (serial number).
        """
        call_data = self.get_call_data()
        for idx, call in enumerate(call_data, 1):
            print(f"{idx}. {call.get('transcript', '')}")

if __name__ == "__main__":
    call_obj = Call()
    call_obj.print_all_transcripts_by_sno()