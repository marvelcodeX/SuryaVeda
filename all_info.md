# SuryaVeda — Technical Reference (all_info.md)

> A single-file Software Requirements Specification + Architecture Reference.  
> Last updated: May 2026

---

## 1. System Overview

SuryaVeda is a full-stack web application that uses machine learning to:
1. Predict monthly household electricity consumption and bills
2. Predict annual rooftop solar energy generation potential
3. Provide financial ROI analysis and environmental impact metrics

**Target users:** Indian households evaluating solar installation  
**Deployment model:** Single-machine development (Flask + CRA dev server)

---

## 2. Tech Stack

### Frontend
| Dependency | Version | Purpose |
|-----------|---------|---------|
| React | 19.2 | UI library |
| react-router-dom | 6.30 | Client-side routing |
| react-icons | 5.6 | SVG icon library (Feather + Tabler sets) |
| react-scripts (CRA) | 5.0.1 | Build tooling |

### Backend
| Dependency | Version | Purpose |
|-----------|---------|---------|
| Flask | latest | REST API server |
| Flask-CORS | latest | Cross-origin requests |
| scikit-learn | 1.8 | Solar model (GradientBoostingRegressor) |
| XGBoost | latest | Electricity model |
| joblib | latest | Model serialization |
| PyJWT | latest | JSON Web Token auth |
| bcrypt | latest | Password hashing |
| NumPy | latest | Numerical computations |
| SQLite3 | built-in | User & prediction storage |

### External APIs
| API | Usage |
|-----|-------|
| Browser Geolocation API | Get user's lat/lng coordinates |
| Open-Meteo Forecast API | 7-day average cloud coverage for auto-detect |

---

## 3. Architecture

```
┌────────────────────────────────────────────────────────────────┐
│                        BROWSER (React SPA)                      │
├────────────────────────────────────────────────────────────────┤
│  ThemeProvider → AppContext.Provider → AuthProvider → App       │
│                                                                │
│  Pages: Home | Electricity | Solar | Insights | Dashboard      │
│         | RoiCalculator | Login | Signup                       │
│                                                                │
│  Components: Navbar, InputField, ResultCard, Toast,            │
│              AnimatedBackground, Skeleton                       │
│                                                                │
│  Contexts: AppContext (shared state + toasts)                  │
│            AuthContext (user, token, login/signup/logout)       │
│            ThemeContext (dark/light toggle)                     │
└──────────────────────────┬─────────────────────────────────────┘
                           │ HTTP (localhost:5000)
                           ▼
┌────────────────────────────────────────────────────────────────┐
│                      FLASK BACKEND                              │
├────────────────────────────────────────────────────────────────┤
│  Auth Routes:  POST /api/signup, POST /api/login, GET /api/me  │
│  Data Routes:  GET /api/predictions                            │
│  ML Routes:    POST /predict_electricity                       │
│                POST /predict_solar                              │
│                                                                │
│  Middleware: token_required decorator (JWT validation)          │
│  DB: SQLite (suryaveda.db) — users + predictions tables        │
│  Models: .joblib files loaded at startup                       │
└────────────────────────────────────────────────────────────────┘
```

---

## 4. Data Flow

### 4.1 Electricity Prediction Flow
```
User fills form (appliances, hours, tariff)
  → Frontend validates all fields (inline errors)
  → POST /predict_electricity { features: [9 numbers] }
  → Backend: XGBoost model predicts bill (INR)
  → If user authenticated: save to predictions table
  → Response: { prediction: 1234.56, unit: "INR" }
  → Frontend: animated counter displays result
  → localStorage: saved to elec_history (last 10)
```

**Input features (9):** fan, refrigerator, AC, TV, monitor, motor_pump, month, monthly_hours, tariff_rate  
**Output:** Predicted electricity bill in INR

### 4.2 Solar Prediction Flow
```
User fills form (lat, lng, cloud%, system size, cost per kW, zone)
  OR clicks "Auto-Detect" → Geolocation API → Open-Meteo API
  → POST /predict_solar { features: [8 numbers], tariff_rate, system_size, cost_per_kw }
  → Backend: StandardScaler on first 3 features, then GradientBoosting predicts irradiance
  → Derived: annual_kwh = irradiance × 365 × 0.75 × system_size
  → Derived: savings, payback, carbon, trees
  → If authenticated: save prediction
  → Response: full result object
  → Frontend: stores in AppContext (flows to Insights page)
  → localStorage: saved to solar_history (last 10)
```

**Input features (8):** latitude, longitude, cloud_amount, central_zone, east_zone, north_zone, south_zone, west_zone  
**Zone encoding:** one-hot encoded zone flags  
**Output:** irradiance (kWh/m²/day), annual generation (kWh/yr), savings (₹), payback (years), CO₂ (kg), trees

### 4.3 Authentication Flow
```
Signup: POST /api/signup { name, email, password }
  → bcrypt hash password → INSERT into users table
  → Generate JWT (7-day expiry) → return token + user
  → Frontend: stores token in localStorage("sv_token")
  → AuthContext: sets user state

Login: POST /api/login { email, password }
  → bcrypt.checkpw → Generate JWT → return token + user

Session restore (on page load):
  → AuthContext reads localStorage("sv_token")
  → GET /api/me with Bearer token
  → If valid: set user; if expired/invalid: clear token
```

### 4.4 Theme Flow
```
ThemeContext reads localStorage("sv_theme") || "dark"
  → Sets data-theme attribute on <html>
  → CSS variables swap via [data-theme="light"] selector
  → Toggle button in Navbar calls toggle()
  → New value persisted to localStorage
```

---

## 5. Database Schema

```sql
-- Users table
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Predictions table
CREATE TABLE predictions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL,             -- "electricity" or "solar"
    inputs TEXT NOT NULL,           -- JSON string of input parameters
    result TEXT NOT NULL,           -- JSON string of prediction output
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);
```

---

## 6. ML Models

### 6.1 Electricity Model
- **Algorithm:** XGBoost Regressor
- **Training data:** `Datasets/electricity_bill_dataset.csv`
- **Features:** 9 (appliance counts + usage details)
- **Target:** Monthly bill amount (INR)
- **File:** `backend/electricity_prediction_model.joblib`

### 6.2 Solar Model
- **Algorithm:** GradientBoostingRegressor (scikit-learn)
- **Training data:** `Datasets/Solar_dataset.csv`, `Solar_prediction.csv`
- **Features:** 8 (lat, lng, cloud, zone one-hot flags) — first 3 are StandardScaler'd
- **Target:** Surface shortwave irradiance (kWh/m²/day)
- **Files:** `backend/solar_prediction_model.joblib`, `backend/solar_scaler.joblib`
- **Post-processing:** irradiance × 365 × 0.75 × system_size = annual kWh

### Derived Calculations (Solar)
| Metric | Formula |
|--------|---------|
| Annual kWh | irradiance × 365 × 0.75 × system_size |
| Annual Savings | annual_kwh × tariff_rate |
| Payback Period | (cost_per_kw × system_size) / annual_savings |
| Carbon Reduction | annual_kwh × 0.82 (India grid factor) |
| Trees Equivalent | carbon_reduction / 21 |

---

## 7. Frontend Architecture

### Route Map
| Path | Page | Auth Required |
|------|------|--------------|
| `/` | Home | No |
| `/electricity` | Electricity Prediction | No |
| `/solar` | Solar Prediction | No |
| `/insights` | Insights & Comparison | No |
| `/roi-calculator` | ROI Calculator | No |
| `/login` | Login | No |
| `/signup` | Signup | No |
| `/dashboard` | User Dashboard | Yes |

### Context Hierarchy
```
<ThemeProvider>          ← dark/light toggle
  <AppContext.Provider>  ← shared state (solar results, tariff, toasts)
    <AuthProvider>      ← user session (token, login/logout)
      <App />
    </AuthProvider>
  </AppContext.Provider>
</ThemeProvider>
```

### Component Library
| Component | File | Purpose |
|-----------|------|---------|
| InputField | components/common/InputField.jsx | Form input with label, error display |
| ResultCard | components/common/ResultCard.jsx | Animated counter result display |
| Toast | components/common/Toast.jsx | Notification popups (error/success/info) |
| Skeleton | components/common/Skeleton.jsx | Loading shimmer placeholders |
| AnimatedBackground | components/common/AnimatedBackground.jsx | Floating particles + orbs |
| SolarPanelSvg | components/common/SolarPanelSvg.jsx | Branded SVG illustration |
| Navbar | components/layout/Navbar.jsx | Navigation + theme toggle + auth link |

### Styling Approach
- Single `App.css` file with CSS custom properties (variables)
- Glass morphism cards (`backdrop-filter: blur`)
- Dark theme (default): deep-space palette
- Light theme: clean white/blue palette
- Responsive breakpoints at 900px and 560px
- All animations CSS-only (no JS animation libraries)

---

## 8. API Reference

### POST /api/signup
```json
// Request
{ "name": "John", "email": "john@example.com", "password": "secret123" }

// Response (201)
{ "token": "eyJ...", "user": { "id": 1, "name": "John", "email": "john@example.com" } }
```

### POST /api/login
```json
// Request
{ "email": "john@example.com", "password": "secret123" }

// Response (200)
{ "token": "eyJ...", "user": { "id": 1, "name": "John", "email": "john@example.com" } }
```

### GET /api/me
```
Authorization: Bearer <token>

// Response (200)
{ "user": { "id": 1, "name": "John", "email": "john@example.com", "created_at": "2026-05-03 12:00:00" } }
```

### GET /api/predictions?type=solar
```
Authorization: Bearer <token>

// Response (200)
{ "predictions": [{ "id": 1, "type": "solar", "inputs": "{...}", "result": "{...}", "created_at": "..." }] }
```

### POST /predict_electricity
```json
// Request
{ "features": [3, 1, 1, 2, 2, 1, 6, 720, 7.5] }

// Response (200)
{ "prediction": 2345.67, "unit": "INR" }
```

### POST /predict_solar
```json
// Request
{ "features": [20.5, 78.5, 48.0, 1, 0, 0, 0, 0], "tariff_rate": 7.5, "system_size": 5, "cost_per_kw": 60000 }

// Response (200)
{
  "prediction": 5840.25,
  "annual_kwh_per_kw": 1168.05,
  "irradiance": 5.12,
  "unit": "kWh/year",
  "system_size": 5,
  "cost_per_kw": 60000,
  "total_system_cost": 300000,
  "annual_savings": 43801.88,
  "payback_period": 6.85,
  "carbon_reduction": 4789.01,
  "trees_equivalent": 228.0,
  "insight": "Moderate investment ⚖️"
}
```

---

## 9. Auto-Detect Feature (Solar Page)

```
1. User clicks "Auto-Detect My Location"
2. Browser Geolocation API → get lat, lng
3. Fetch Open-Meteo: /v1/forecast?latitude=X&longitude=Y&daily=cloud_cover_mean&timezone=auto&forecast_days=7
4. Calculate: average of 7-day cloud_cover_mean values
5. Determine zone from coordinates:
   - lat > 28 → North
   - lat < 15 → South
   - lng > 85 → East
   - lng < 75 → West
   - else → Central
6. Auto-fill: latitude, longitude, cloud coverage, zone
7. User can override any value before submitting
```

---

## 10. ROI Calculator Logic

**Inputs:** cost per kW, system size (kW), annual generation per kW (kWh/kW/year), tariff rate, annual tariff increase %, panel degradation %/year, system lifetime (years), annual maintenance cost

**Year-by-year calculation:**
```
For each year (1 to lifetime):
  system_cost = cost_per_kw × system_size
  annual_generation = annual_generation_per_kw × system_size
  effective_generation = annual_generation × (1 - degradation/100)^year
  effective_tariff = tariff_rate × (1 + annual_increase/100)^year
  annual_savings = effective_generation × effective_tariff
  net_savings = annual_savings - maintenance_cost
  cumulative += net_savings
  
Payback year = first year where cumulative >= system_cost
Total profit = cumulative - system_cost
ROI % = (total_profit / system_cost) × 100
```

---

## 11. Security

| Aspect | Implementation |
|--------|---------------|
| Password storage | bcrypt hash (salt rounds auto) |
| Token format | JWT HS256, 7-day expiry |
| Token storage | localStorage ("sv_token") |
| CORS | All origins allowed (dev mode) |
| SQL injection | Parameterized queries throughout |
| Input validation | Frontend inline + backend checks |

**Production considerations (not yet implemented):**
- Use httpOnly cookies instead of localStorage for tokens
- Restrict CORS to specific origins
- Use environment variable for SECRET_KEY
- Add rate limiting
- HTTPS enforcement

---

## 12. File Descriptions

| File | Lines | Purpose |
|------|-------|---------|
| `backend/app.py` | ~270 | Entire backend: auth + ML inference + DB |
| `frontend/src/App.js` | ~75 | Root component, route definitions, context wiring |
| `frontend/src/App.css` | ~1400 | All styles (variables, components, responsive, themes) |
| `frontend/src/pages/Solar.jsx` | ~310 | Solar form + auto-detect + history |
| `frontend/src/pages/Electricity.jsx` | ~170 | Electricity form + validation |
| `frontend/src/pages/Insights.jsx` | ~165 | Results display + comparison view |
| `frontend/src/pages/Dashboard.jsx` | ~165 | User dashboard + prediction history |
| `frontend/src/pages/RoiCalculator.jsx` | ~175 | ROI form + year-by-year table |
| `frontend/src/context/AuthContext.js` | ~70 | JWT auth state management |
| `frontend/src/context/ThemeContext.js` | ~25 | Theme toggle persistence |
| `frontend/src/context/AppContext.js` | ~20 | Shared app state |

---

## 13. Datasets

| File | Rows | Purpose |
|------|------|---------|
| `electricity_bill_dataset.csv` | — | Training data for electricity model |
| `Solar_dataset.csv` | — | Training data for solar model |
| `Solar_prediction.csv` | 387 | Zone-wise solar irradiance data (used in model training) |

**Solar_prediction.csv columns:** Zone, LAT, LON, Irradiance, Clear Sky Irradiance, Albedo, Cloud Amount, Temperature, DewPoint, Precipitation

---

## 14. Running the Application

```bash
# Terminal 1: Backend
cd backend
.\.venv\Scripts\Activate.ps1   # Windows
python app.py                   # Starts on :5000

# Terminal 2: Frontend
cd frontend
npm start                       # Starts on :3000
```

**Environment variables (optional):**
- `SECRET_KEY` — JWT signing key (defaults to dev key)
- `PORT` — Frontend port override

---

## 15. Known Limitations

1. Solar model trained with scikit-learn 1.6.1 — version mismatch warning with 1.8.0 (still works)
2. No email verification on signup
3. No password reset functionality
4. Single SQLite file — not suitable for concurrent production use
5. CORS unrestricted in development
6. Models are static .joblib files — no retraining pipeline
7. Auto-detect zone heuristic is approximate (simple lat/lng thresholds)
