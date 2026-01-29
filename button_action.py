from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
############################################
from langchain_openai import ChatOpenAI
from langchain_core.prompts import PromptTemplate
from langchain_core.output_parsers import StrOutputParser
from langchain_core.messages import HumanMessage  # Add this import
import os

llm = ChatOpenAI(
    temperature=0.9,
    model_name="llama3-70b-8192"
)
############################################
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class ButtonRequest(BaseModel):
    button_name: str
    transcript: str

def get_result(heading, transcript):
    # You can use the heading and transcript parameters here
    prompt = f"tell me the {heading} for the provided transcript i.e {transcript} in 100 words in para and just give me the answer dont give me any explanation"
    result = llm.predict_messages([HumanMessage(content=prompt)])
    return result.content
    # return "AI integration comming soon"

@app.post("/button-action")
async def button_action(req: ButtonRequest):
    result = get_result(req.button_name, req.transcript)
    return {"result": result}