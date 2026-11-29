# buildwise_moureen

# BuildWise

React + Tailwind CSS (Vite) front end, Flask API, PostgreSQL database.

## Run it on your computer (Windows)

**1. Install these once**, if you do not have them:

| Program | Notes |
|---|---|
| [Python 3.10 or newer](https://www.python.org/downloads/) | Tick "Add python.exe to PATH" in the installer |
| [Node.js LTS](https://nodejs.org/) | Default options |
| [PostgreSQL](https://www.postgresql.org/download/windows/) | Keep port 5432 and remember the password you choose |

**2. Double-click `setup.bat`.** It needs the internet and takes a few minutes. It asks for your
PostgreSQL password, then for a password of your choice for the sample accounts.

**3. Double-click `start.bat`** each time you want to use the app. It opens http://localhost:5173.
Keep its window open, and press Ctrl+C in it to stop.

If Windows warns about the files, choose "More info" and then "Run anyway".
On Mac or Linux, use `python3 tools/setup.py` and `python3 tools/start.py`.

### Sample logins

All use the password chosen during setup.

| Email | Account |
|---|---|
| `rahman@buildwise.example` | Construction firm with a project and an estimation |
| `nusrat@buildwise.example` | Individual with no projects |
| `karim@buildwise.example` | Raw material seller with products |

To try messaging, log in as Rahman in one browser and as Karim in a private window.

### If something goes wrong

| Problem | Fix |
|---|---|
| "Cannot connect to PostgreSQL" | Check that PostgreSQL is running and the password is right, then run `setup.bat` again |
| You typed the wrong database details earlier | Delete `backend/.env` and run `setup.bat` again |
| "Port is already in use" | The app is already open in another window, or another program uses port 5000 or 5173 |
| Pages fail after getting newer code | Run `setup.bat` again |

## What is in each folder

| Folder | What is in it |
|---|---|
| `src/` | React app |
| `backend/` | Flask API, database models and tests |
| `shared/options.json` | Lists used by both, such as districts and categories |
| `tools/` | The setup and start scripts |
| `buildwise.db` | Original SQLite data, copied into PostgreSQL by setup. Contains sellers' phone numbers and emails, so do not publish it |

## Tests

The tests erase the database they use, so they need a separate one whose name ends in `_test`.

```powershell
cd backend
$env:TEST_DATABASE_URL = "postgresql://postgres:YOUR_PASSWORD@localhost:5432/buildwise_test"
.venv\Scripts\python -m pytest
```
