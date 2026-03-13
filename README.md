# Wellspring — Full Stack Wellness App

Node.js + PostgreSQL + JWT Authentication

## Project Structure

```
wellspring/
├── backend/
│   ├── middleware/
│   │   └── auth.js          # JWT verification middleware
│   ├── routes/
│   │   ├── auth.js          # POST /api/auth/register, login, GET /me
│   │   └── wellness.js      # Mood, habits, journal, summary endpoints
│   ├── db.js                # PostgreSQL connection + table creation
│   ├── server.js            # Express app entry point
│   ├── package.json
│   └── .env.example         # Copy to .env and fill in values
└── frontend/
    └── public/
        └── index.html       # Single-page app (login + dashboard)
```

## Run Locally

### 1. Install PostgreSQL
- Mac: `brew install postgresql && brew services start postgresql`
- Windows: Download from https://www.postgresql.org/download/windows/
- Create a database: `createdb wellspring_db`

### 2. Set up backend
```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your local database URL:
# DATABASE_URL=postgresql://localhost:5432/wellspring_db
# JWT_SECRET=any_long_random_string_here
# FRONTEND_URL=http://localhost:3000
```

### 3. Run the server
```bash
npm run dev   # uses nodemon (auto-restarts on changes)
# or
npm start     # plain node
```

### 4. Open the app
Visit http://localhost:3000 in your browser.
The server serves the frontend automatically from frontend/public/.

---

## Deploy to Render (Free)

Render is the easiest free platform for Node.js + PostgreSQL.

### Step 1 — Push to GitHub
```bash
git init
git add .
git commit -m "Initial commit"
# Create a new repo on github.com, then:
git remote add origin https://github.com/YOUR_USERNAME/wellspring.git
git push -u origin main
```

### Step 2 — Create on Render
1. Go to https://render.com and sign up (free)
2. Click **New +** → **Blueprint**
3. Connect your GitHub repo
4. Render reads `render.yaml` and auto-creates:
   - A **Web Service** (your Node.js backend)
   - A **PostgreSQL database**
5. Click **Apply** — deployment takes ~3 minutes

### Step 3 — Set environment variables
In Render dashboard → your web service → **Environment**:
- `DATABASE_URL` — auto-filled from the linked database
- `JWT_SECRET` — auto-generated
- `FRONTEND_URL` — set to your Render URL (e.g. https://wellspring.onrender.com)

### Step 4 — Done!
Your app is live. Share the URL with anyone.

---

## API Endpoints

### Auth
| Method | Path | Body | Description |
|--------|------|------|-------------|
| POST | /api/auth/register | name, email, password | Create account |
| POST | /api/auth/login | email, password | Sign in, returns JWT |
| GET | /api/auth/me | — (JWT required) | Get current user |

### Wellness (all require Authorization: Bearer <token>)
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/wellness/summary | Dashboard data in one call |
| POST | /api/wellness/mood | Log today's mood |
| GET | /api/wellness/mood?days=7 | Get mood history |
| GET | /api/wellness/habits | Today's habits with done status |
| POST | /api/wellness/habits | Add a new habit |
| PATCH | /api/wellness/habits/:id/toggle | Toggle habit done |
| DELETE | /api/wellness/habits/:id | Delete a habit |
| GET | /api/wellness/journal | Get journal entries |
| POST | /api/wellness/journal | Save a new entry |
| DELETE | /api/wellness/journal/:id | Delete an entry |

---

## Security features included
- Passwords hashed with bcrypt (12 rounds)
- JWT tokens expire after 7 days
- Rate limiting on auth endpoints (20 requests / 15 min)
- Helmet.js HTTP security headers
- Input validation on all endpoints
- SQL injection protection via parameterized queries
- CORS restricted to your frontend URL
