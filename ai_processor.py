from openai import OpenAI
import os
from typing import Dict, List, Any
from datetime import datetime, UTC
import json
from dotenv import load_dotenv

# Remove process_call_transcript and related AI insight logic

def get_test_calls():
    """Generate test calls with different scenarios"""
    return [
        {
            "call_id": "test_support_123",
            "agent_id": "agent_456",
            "agent_name": "John Smith",
            "transcript": """
            Agent: Hi, this is Hyper Kidz Columbia—I'm an AI-powered agent—how may I serve you today?
User: I would like to get some information, please.
Agent: Of course! What specific information are you looking for?
User: I'm trying to find a you guys also do decorations for parties, or do we bring our own decoration?
Agent: We provide a host who will take care of the complete party setup, but outside decorations are not allowed. If you have any other questions about our party packages or anything else, feel free to ask!
User: The last birthday party.
Agent: I'm sorry, I didn't catch that—could you repeat it? Are you asking about details for a past birthday party?
User: No. I'm asking about the colossal bird colossal bird package, whether it's included in.
Agent: The Colossal Party Package includes complimentary party supplies such as tablecloths, plates, cups, napkins, and utensils. However, outside decorations are not allowed. You can bring your own cake, but please note that ice cream cakes and confetti are not permitted.Would you like to know more details about the Colossal Party Package?
User: Yes.
Agent: Great! The Colossal Party Package includes:

- Cost: $549 on weekends (Friday-Sunday).
- Kids Included: Admission for up to 20 kids.
- Adults Included: Admission for up to 40 adults.
- Food: 3 large complimentary pizzas (each 14 inches, double cut into 16 slices) and 20 complimentary juice boxes or bottled water for the number of children specified.
- Playtime: Unlimited playtime in our playground on the day of the party.
- Party Host: A personal Party Host to assist with setup, cleanup, and ensure everything runs smoothly.
- Party Supplies: Complimentary party supplies like tablecloths, plates, cups, napkins, and utensils.

Would you like to proceed with booking this package?
User: Don't think you're not now.
Agent: Checking the current time.I'm transferring your call right now! Just a sec please
            """,
            # "date": datetime.now(UTC).isoformat(),
            "duration": 240,
            "call_type": "sales",
            "user_sentiment": "neutral",
            "call_successful": True
        }
    ]

if __name__ == "__main__":
    # Load environment variables
    load_dotenv()
    
    # Initialize AI processor
    ai_processor = MetricsAIProcessor(api_key=os.getenv("OPENAI_API_KEY"))
    
    try:
        # Process test calls
        test_calls = get_test_calls()
        print(f"\nProcessing {len(test_calls)} test calls...")
        
        for i, call in enumerate(test_calls, 1):
            print(f"\n\nProcessing Call {i}: {call['call_type'].upper()} - {call['call_id']}")
            print("=" * 50)
            
            # Process call transcript
            analysis = ai_processor.process_call_transcript(call)
            
            # Print full analysis
            print("\nCall Analysis:")
            print(json.dumps(analysis, indent=2))
        
    except Exception as e:
        print(f"\nError during testing: {e}")
    
    print("\nTest complete!")
        
