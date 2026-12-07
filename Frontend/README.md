# GovReach – AI-Powered Government Mobile Service Coordinator (React.js)

Front-end prototype by **Team NOVEXA** (Track 1 – Government Digitalisation), converted into modular **React.js + Vite**.

## Run it locally

Requires **Node.js 18+**:

```bash
npm install
npm run dev
```

Then open the URL printed by Vite (usually `http://localhost:5173`).

To create a production build:

```bash
npm run build
```

### Demo logins

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `Admin@26` |
| Citizen (demo) | `0771000001` … `0771000074` | `demo1234` |
| Department | usernames such as `engineering`, `medical`, `police` | generated – see Admin → *Departments & logins* |

All passwords are exactly 8 characters.

## Project structure

```text
index.html
package.json
vite.config.js
src/
  main.jsx                       React entry point
  App.jsx                        Role-based router & global overlays
  assets/                        emblem.png, flag-dark.jpg, flag-light.jpg
  styles/styles.css              Global light/dark styles
  data/
    districts.js                 25 Sri Lankan districts & divisional secretariats
    departments.js               28 departments, keywords, problem translations
    holidays.js                  Sri Lankan public holidays & Poya estimations
  i18n/
    translations.js              English / Sinhala / Tamil UI translations
    messages.js                  Multilingual chat & event notice templates
  utils/
    helpers.js                   Date formatting, password generator, status helpers
    ai.js                        Keyword-based request classification & demand summary
    planning.js                  Holiday/weekend/clash-aware event planner
    store.js                     localStorage / sessionStorage persistence & demo seed
  context/
    AppContext.jsx               Central React state & actions provider
  components/
    common/                      Header, SidebarShell, PageHeader, CalendarGrid, LanguageSwitcher, ThemeToggle, Toast, NovexaBadge, PasswordFields
    auth/                        LoginPage, SignInForm, SignUpForm, ForgotPasswordForm
    admin/                       AdminPortal, AdminSummary, CampaignLocation, DepartmentsTable, DepartmentModal, AdminProfile
    department/                  DepartmentPortal, DeptOverview, DeptRequests, DeptEvents, EventCard, DeptAnnouncements, DeptProfile
    citizen/                     CitizenPortal, CitizenChat, CitizenRequests, EventsNearMe, CitizenProfile
```
