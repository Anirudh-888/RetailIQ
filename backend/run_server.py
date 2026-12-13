import uvicorn
import os
import sys

if __name__ == "__main__":
    # Ensure backend directory is in python path
    current_dir = os.path.dirname(os.path.abspath(__file__))
    sys.path.insert(0, current_dir)
    print("==================================================================")
    print(" RetailIQ: Intelligent Inventory & Procurement Decision Assistant ")
    print("==================================================================")
    print(" Starting server at: http://127.0.0.1:8000")
    print(" Interactive Dashboard: http://127.0.0.1:8000/")
    print(" Swagger API Docs:      http://127.0.0.1:8000/docs")
    print("==================================================================")
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)

