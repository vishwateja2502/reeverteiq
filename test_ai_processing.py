from ai_processor import MetricsAIProcessor
from ai_database import AIDatabase
from dotenv import load_dotenv
import os
import json
from datetime import datetime

def get_sample_call_data():
    """Generate sample call data for testing"""
    return {
        "call_id": "test_call_123",
        "agent_id": "agent_456",
        "agent_name": "John Smith",
        "transcript": """
        Agent: Thank you for calling Reevertiq support. My name is John. How can I help you today?
        Customer: Hi, I'm having trouble with my recent order. It's been a week and I haven't received any shipping updates.
        Agent: I apologize for the inconvenience. Let me look up your order right away. Could you please provide your order number?
        Customer: Yes, it's ORDER123456.
        Agent: Thank you. I can see that your order was delayed due to a stock issue, but I'm happy to inform you that it was shipped this morning. Let me get you the tracking number.
        Customer: Oh, that's great news! Yes, please.
        Agent: The tracking number is TRK789012. You should receive it in 2-3 business days. I've also added a 10% discount on your next order for the inconvenience.
        Customer: That's very helpful, thank you so much!
        Agent: You're welcome! Is there anything else I can help you with today?
        Customer: No, that's all. Thanks again!
        Agent: Thank you for choosing Reevertiq. Have a great day!
        """,
        "date": datetime.utcnow().isoformat(),
        "duration": 180,  # 3 minutes
        "call_type": "support",
        "user_sentiment": "positive",
        "call_successful": True
    }

def get_sample_metrics_data():
    """Generate sample metrics data for testing"""
    return {
        "call_volume": {
            "total_calls": 1000,
            "today_calls": 50,
            "weekly_calls": 300
        },
        "duration_stats": {
            "average_duration": 5.2,
            "min_duration": 1.0,
            "max_duration": 15.5
        },
        "sentiment_analysis": {
            "positive": 600,
            "negative": 300,
            "neutral": 100
        },
        "topic_distribution": {
            "support": 400,
            "sales": 300,
            "technical": 200,
            "billing": 100
        },
        "agent_performance": {
            "agent_456": {
                "total_calls": 100,
                "avg_duration": 4.5,
                "satisfaction_rate": 0.85
            }
        },
        "time_patterns": {
            "09": 50,
            "10": 80,
            "11": 120,
            "12": 90
        },
        "customer_satisfaction": {
            "satisfaction_rate": 0.75,
            "satisfied_calls": 750,
            "unsatisfied_calls": 250
        },
        "compliance_metrics": {
            "compliant_calls": 900,
            "non_compliant_calls": 100,
            "average_compliance": 0.92
        }
    }

if __name__ == "__main__":
    # Load environment variables
    load_dotenv()
    
    # Initialize components
    ai_processor = MetricsAIProcessor(api_key=os.getenv("OPENAI_API_KEY"))
    ai_db = AIDatabase()
    
    try:
        # Test call transcript processing
        print("\n1. Processing sample call transcript...")
        sample_call = get_sample_call_data()
        call_analysis = ai_processor.process_call_transcript(sample_call)
        
        print("\nCall Analysis Result:")
        print(json.dumps(call_analysis, indent=2))
        
        # Store call analysis
        print("\n2. Storing call analysis in database...")
        result_id = ai_db.store_transcript_analysis(call_analysis)
        print(f"Stored with ID: {result_id}")
        
        # Test metrics processing
        print("\n3. Processing sample metrics...")
        sample_metrics = get_sample_metrics_data()
        metrics_analysis = ai_processor.process_metrics(sample_metrics)
        
        print("\nMetrics Analysis Result:")
        print(json.dumps(metrics_analysis, indent=2))
        
        # Store metrics analysis
        print("\n4. Storing metrics analysis in database...")
        metrics_id = ai_db.store_metrics_analysis(metrics_analysis)
        print(f"Stored with ID: {metrics_id}")
        
        # Retrieve and verify
        print("\n5. Retrieving stored analyses...")
        stored_call = ai_db.get_transcript_analysis("test_call_123")
        stored_metrics = ai_db.get_latest_metrics_analysis()
        
        print("\nStored call analysis retrieved successfully:", "test_call_123" in str(stored_call))
        print("Stored metrics analysis retrieved successfully:", stored_metrics is not None)
        
    except Exception as e:
        print(f"\nError during testing: {e}")
    
    print("\nTest complete!") 