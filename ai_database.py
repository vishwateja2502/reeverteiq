from pymongo import MongoClient
from typing import Dict, List, Any
import json
from datetime import datetime

class AIDatabase:
    def __init__(self, db_name: str = "reevertiq"):
        self.uri = "mongodb+srv://kapishrachamalla32:Soadnire32@expense-tracker.2flpy8i.mongodb.net/?retryWrites=true&w=majority&appName=expense-tracker"
        self.client = MongoClient(self.uri)
        self.db = self.client[db_name]
        self.metrics_collection = self.db['reeveritiq-ai-col']
        self.transcript_collection = self.db['reeveritiq-transcripts-ai']
        
        # Create indexes
        self.metrics_collection.create_index([("timestamp", -1)])
        self.transcript_collection.create_index([("call_id", 1)], unique=True)
        self.transcript_collection.create_index([("timestamp", -1)])

    def store_transcript_analysis(self, analysis_result: Dict[str, Any]) -> str:
        """Store individual call transcript analysis"""
        try:
            result = self.transcript_collection.update_one(
                {"call_id": analysis_result["call_id"]},
                {"$set": analysis_result},
                upsert=True
            )
            return str(result.upserted_id if result.upserted_id else result.modified_count)
        except Exception as e:
            print(f"Error storing transcript analysis: {e}")
            return None

    def get_transcript_analysis(self, call_id: str) -> Dict[str, Any]:
        """Get AI analysis for a specific call"""
        result = self.transcript_collection.find_one({"call_id": call_id})
        return result if result else None

    def get_all_transcript_analyses(self, limit: int = 100) -> List[Dict[str, Any]]:
        """Get all transcript analyses with pagination"""
        cursor = self.transcript_collection.find(
            {},
            sort=[("timestamp", -1)]
        ).limit(limit)
        return list(cursor)

    def store_metrics_analysis(self, analysis_result: Dict[str, Any]) -> str:
        """Store aggregate metrics analysis"""
        doc = {
            "timestamp": analysis_result.get("timestamp", datetime.utcnow().isoformat()),
            "metrics_data": analysis_result.get("metrics_snapshot", {}),
            "analysis_result": analysis_result,
            "error": analysis_result.get("error")
        }
        result = self.metrics_collection.insert_one(doc)
        return str(result.inserted_id)

    def get_latest_metrics_analysis(self) -> Dict[str, Any]:
        """Get the most recent metrics analysis"""
        result = self.metrics_collection.find_one(
            {"error": None},
            sort=[("timestamp", -1)]
        )
        if result:
            return result["analysis_result"]
        return None

    def get_metrics_analysis_history(self, limit: int = 100) -> List[Dict[str, Any]]:
        """Get historical metrics analysis results"""
        cursor = self.metrics_collection.find(
            {"error": None},
            sort=[("timestamp", -1)]
        ).limit(limit)
        return [doc["analysis_result"] for doc in cursor] 