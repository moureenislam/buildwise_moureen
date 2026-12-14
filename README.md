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

### AI 3D design suggestion

Open a project and choose **AI 3D Design**. Fill in the brief (plot size, floors, flats, bedrooms, parking and
extras) and choose **Suggest a design**. Claude suggests where the rooms, doors and windows go; BuildWise checks
the layout, sends hard mistakes back to Claude to fix (at most twice), and works out the walls, clear sizes,
furniture and material quantities itself. Everything else in the app works without AI. To turn it on, either:

- sign in once with `ant auth login` (the Anthropic CLI), or
- add `ANTHROPIC_API_KEY=your-key` to `backend/.env`.

Then restart the app. Each suggestion is a paid request to Anthropic (up to three when mistakes are sent back to
be fixed), and it sends the brief, including the notes you type, to Anthropic. It can take a few minutes.

The layout is a concept, not a structural design. Have an architect and an engineer check it before building.

**Opening the plan in AutoCAD:** on the design page, choose **Download DXF for AutoCAD** for the floor shown.
Open the `.dxf` file in AutoCAD with File > Open (set the file type to DXF), or in the free
[DWG TrueView](https://www.autodesk.com/viewers). The drawing is in feet, on the layers `A-WALL`, `A-DOOR`,
`A-GLAZ`, `A-FURN`, `A-AREA` and `A-DIMS`. **Download PDF** prints only the plan; choose "Save as PDF" as the printer.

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

## Features

| # | Feature | Where |
|---|---|---|
| 1.1 | Create, view, update and close projects | Projects |
| 2.1 | Add, update and remove products | My Products (sellers) |
| 3.1 | Expected material cost | Project → Expected Cost |
| 3.2 | Messaging | Messages |
| 3.7 | AI 3D design suggestion: brief, checked layout, 3D model, CAD plan, DXF and PDF download, material quantities | Project → AI 3D Design |

The design code is in `backend/app/designs.py` (API), `design_ai.py` (the Claude request), `design_geometry.py`
(walls, sizes, checks and quantities, no AI) and `design_dxf.py` (the AutoCAD file), and in
`src/pages/DesignPage.jsx`, `src/components/DesignViewer3D.jsx` and `src/components/FloorPlanCad.jsx`.

## Tests

The tests erase the database they use, so they need a separate one whose name ends in `_test`.

```powershell
cd backend
$env:TEST_DATABASE_URL = "postgresql://postgres:YOUR_PASSWORD@localhost:5432/buildwise_test"
.venv\Scripts\python -m pytest
```
