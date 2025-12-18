To run the backend go to the /WebDev midterms/back, open gitbash and run the following:

python -m venv venv
source venv/Scripts/activate
pip install -r requirements.txt
uvicorn main:app --reload


And in order to run the frontend go to /WebDev midterms/front, open gitbash and run the corresponding cmd:

*If you have Node.js and npm run:
live-server

*Otherwise run:
python -m http.server 8080

and go to your browser and enter http://127.0.0.1:8080

to check database go to http://127.0.0.1:8000/users on postman