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
| `karim@buildwise.example` | Raw material seller with products and an offer waiting for Rahman |
| `uttara@buildwise.example` | Raw material seller who sells some of the same products, for price comparison |
| `banani@buildwise.example` | Sanitaryware seller |

To try messaging or offers, log in as Rahman in one browser and as Karim in a private window.

If you set up the app before the Uttara and Banani accounts existed, run `setup.bat` again to add them.

### AI budget suggestions

The AI budget suggestion page uses Claude. Everything else works without it. To turn it on, either:

- sign in once with `ant auth login` (the Anthropic CLI), or
- add `ANTHROPIC_API_KEY=your-key` to `backend/.env`.

Then restart the app. Each suggestion is a paid request to Anthropic, and it sends the estimation's items,
quantities, prices and seller names to Anthropic.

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
| 1.2 | Import an estimation from Excel, with a template, column choice and a preview to fix rows | Project → Import estimation |
| 2.1 | Add, update and remove products | My Products (sellers) |
| 2.2 | Search, filter and sort the marketplace, and compare a product's price across sellers | Marketplace |
| 3.1 | Expected material cost | Project → Expected cost |
| 3.2 | Messaging | Messages |
| 3.3 | AI budget suggestion | Project → AI budget suggestion |
| 3.4 | Price offers, counter offers and orders | Requirements and Orders (sellers), Project → Offers & orders |

Publishing requirements (1.3), nearby sellers (2.3), dashboards (3.5) and best sellers (3.6) are not built yet.

## Notes for Member-3

Price offers (3.4, Member-2) are sent against requirements, so publishing requirements (1.3) is what they
depend on. To keep offers working:

- **Use the existing `requirements` and `requirement_items` tables.** Offers read `requirements.status`
  (`'open'` or `'closed'`) and each item's `category` (`'raw_material'` or `'sanitaryware'`).
  Sellers can send offers only while a requirement is `'open'`.
- **Close requirements, do not delete them.** The database refuses to delete a requirement that has
  offers, because its orders are sales history for dashboards (3.5) and best sellers (3.6).
- **If you rewrite `GET /api/requirements` or the Open Requirements page**, keep each item's `id`, the
  `myOffer` field, and the Send Offer button, which links to `/requirements/<id>/offer`.
- **Data you can use:** `offers` (status, total, seller, created_at) and `orders` (status, total,
  created_at, completed_at). An order's total is the agreed amount, including an accepted counter offer.
  Completed orders are those with status `'completed'`.
- **New columns on existing tables:** `flask init-db` only creates missing tables. It does not add columns
  to tables that already exist, so tell everyone to recreate their database after such a change.
- Run `backend/tests` before pushing. `test_member2.py` fails if offers stop working with requirements.

## Tests

The tests erase the database they use, so they need a separate one whose name ends in `_test`.

```powershell
cd backend
$env:TEST_DATABASE_URL = "postgresql://postgres:YOUR_PASSWORD@localhost:5432/buildwise_test"
.venv\Scripts\python -m pytest
```
