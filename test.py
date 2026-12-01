from dotenv import load_dotenv

load_dotenv()

from tools.tavily import tavily_search
from tools.flight import search_flights
from backend import run_travel_agent
import os
# res = tavily_search("Best hotel in manali")
# print(res)

# res = search_flights("Plan a 7 days USA trip from Norway")
# print(res)

while True:
    
    user_input = input("Enter query: ")

    if user_input.strip().lower() in ["exit", "Exit"]:
        print("Exiting...")
        break
    
    response = run_travel_agent(
        user_input = user_input,
        thread_id= "user_1"
    )
    print("\nFINAL RESPONSE:\n")
    print(response["answer"])
    
