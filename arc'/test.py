# import pandas as pd
# # Read the CSV file
# df = pd.read_csv('../public/data.csv')
# # Create a list of formatted phone numbers
# phone_numbers = []
# for phone in df['Preferred Phone']:
#     # Remove any non-digit characters
#     digits = ''.join(filter(str.isdigit, str(phone)))
    
#     # Format as +1--------- if we have enough digits
#     if len(digits) >= 10:
#         formatted_phone = f"+1{digits[-10:]}"
#         phone_numbers.append(formatted_phone)
# # Add the specific number at the beginning
# phone_numbers.insert(0, "+919849049297")
# print(phone_numbers)

import argparse
import json
import time
from retell import Retell
from concurrent.futures import ThreadPoolExecutor, as_completed

class call_batch:
    def __init__(self):
        self.client = Retell(api_key="key_c9fc6af4fdbc896caaf31b8ab3f6")
        # Hardcoded data
        self.data = [
            {
                "phone": "+919912155551",
                "name": "Srish",
                "email": "vishwa@test.com",
                "contact_type": "donor"
            },
            {
                "phone": "+917416243033",
                "name": "Bharath",
                "email": "bharath@test.com",
                "contact_type": "volunteer"
            },
            {
                "phone": "+919912155551",
                "name": "Vishwa",
                "email": "srilatha@test.com",
                "contact_type": "student"
            },
            {
                "phone": "+917416243033",
                "name": "kushal",
                "email": "bharathmom@srinergy.ai",
                "contact_type": "Donar"
            }
        ]

        self.event_info = "Be The Vision 2025 Gala  Santa Clara (July 28, 2025) SEF's largest fundraising event to date took place at the Santa Clara Marriott, featuring keynote speaker Vivek Ranadivé, owner of the NBA's Sacramento Kings. "

    def parse_args(self):
        parser = argparse.ArgumentParser(description='Make batch calls with dynamic variables')
        parser.add_argu033ment('--phones', required=True, help='Comma-separated phone numbers')
        parser.add_argument('--names', required=True, help='Comma-separated first names')
        parser.add_argument('--emails', required=True, help='Comma-separated email IDs')
        parser.add_argument('--contact-types', required=True, help='Comma-separated contact types')
        parser.add_argument('--event-info', required=True, help='Event information (same for all calls)')
        
        return parser.parse_args()

    def get_current_concurrency(self):
        concurrency = self.client.concurrency.retrieve()
        return concurrency.current_concurrency

    def make_call(self, task):
        response = self.client.batch_call.create_batch_call(
            from_number="+17039369223",
            tasks=[task],
        )
        print(f"Call to {task['to_number']} initiated: {response.batch_call_id}")
        return response

    def process_calls(self,tasks):
        processed_tasks = 0
        total_tasks = len(tasks)
        
        while processed_tasks < total_tasks:
            current_concurrency = self.get_current_concurrency()
            print(f"Current concurrency: {current_concurrency}")
            
            # Calculate how many new calls we can make
            available_slots = 2 - current_concurrency
            
            if available_slots > 0:
                # Process up to available_slots number of tasks
                tasks_to_process = min(available_slots, total_tasks - processed_tasks)
                
                for i in range(tasks_to_process):
                    if processed_tasks + i < total_tasks:
                        task = tasks[processed_tasks + i]
                        self.make_call(task)
                
                processed_tasks += tasks_to_process
                print(f"Processed {processed_tasks} out of {total_tasks} tasks")
                
                # Only wait if current concurrency is less than 2
                if current_concurrency < 2 and processed_tasks < total_tasks:
                    print("Current concurrency < 2, waiting 70 seconds for calls to connect...")
                    time.sleep(70)
            else:
                # If no slots available, proceed immediately since concurrency is at 2
                print("Concurrency at 2, proceeding to next check...")
                time.sleep(1)  # Small delay to prevent too rapid checking

    def main(self):
        tasks = []
        for person in self.data:
            task = {
                "to_number": person["phone"],
                "agent_id": "agent_abc123",
                "retell_llm_dynamic_variables": {
                    "first_name": person["name"],
                    "email_id": person["email"],
                    "phone_number": person["phone"],
                    "event_info": self.event_info,
                    "contact_type": person["contact_type"]
                }
            }
            tasks.append(task)

        self.process_calls(tasks)

if __name__ == '__main__':
    call_batch().main()
