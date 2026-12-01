# Yabes Atelier

**A botanical table-decor studio and operations management workspace.**

Yabes Atelier is a digital workspace designed to support table-decoration planning, floral styling, event coordination, inventory management, and daily studio operations.

The application combines an interactive 3D table-design environment with practical tools for managing event schedules, client deals, decoration briefs, crew assignments, and warehouse inventory.

Botanical Motion inspired by Papavero Incanto, i'm not really deep on this kind of technology, i built it from scratch but idk papavero still needs to be recognized, his designs amazed to be honest.
## Features

### 1. Atelier Dashboard
- Centralized studio operations dashboard.
- Monthly revenue and deal summaries.
- Event and inventory overview.
- Seasonal table-decoration lookbook.
- Editable visual carousel managed by administrators.

### 2. Event Management
- Flexible event calendar.
- Monthly client deal tracking.
- Payment status and outstanding balance monitoring.
- Crew and administrator deal attribution.
- Event scheduling and cross-page navigation.

### 3. Decoration Brief
- Event-specific decoration documentation.
- Floral recipes and botanical specifications.
- Color palette and styling references.
- Linen, tableware, and lighting specifications.
- Crew instructions and visual references.
- PDF export.
- Integration with 3D Studio snapshots.

### 4. Event Rundown
- Customizable event schedules.
- Editable agenda and sub-agenda rows.
- Event timing and assignment details.
- Excel export.

### 5. Warehouse Inventory
- Dedicated inventory management workspace.
- Multiple warehouse categories and storage slots.
- Item management and search.
- Textile, runner, and tablecloth specifications.
- Inventory summaries and multi-sheet Excel export.

### 6. Interactive 3D Studio
- Interactive 3D table centerpiece visualization.
- Procedurally generated botanical assets.
- Custom floral arrangements.
- Multiple flower and vessel options.
- Adjustable table dimensions and decoration placement.
- Camera presets and lighting controls.
- Custom decoration asset persistence.
- Snapshot capture for decoration briefs.

### 7. Atelier Assistant
- AI-powered floral and table-decoration assistant.
- Powered by Google's Gemini API.
- Assistance with floral conditioning, table styling, and operational notes.
- Context-aware responses using table and shift information.
- Conversation history support.

### 8. Administration and Access Control
- Crew and administrator access levels.
- Access Token authentication.
- Google authentication for authorized administrators.
- Team roster management.
- Role assignment and permission management.
- Access Token rotation.
- Administrative lookbook management.

## Technology Stack

| Category | Technology |
|---|---|
| Frontend | React 19, TypeScript |
| Build Tool | Vite |
| Styling | Tailwind CSS 4 |
| Animation | Motion |
| 3D Rendering | Three.js |
| Icons | Lucide React |
| Backend | Node.js, Express |
| Authentication | Firebase Authentication |
| Database | Firebase Firestore |
| Relational Database | PostgreSQL |
| ORM | Drizzle ORM |
| AI Integration | Google Gemini API |
| Data Export | ExcelJS |
| Charts | Recharts |

## Project Structure

```text
Yabes-Atelier/
├── public/
│   └── assets/
│
├── src/
│   ├── assets/
│   ├── components/
│   ├── context/
│   ├── data/
│   ├── db/
│   ├── i18n/
│   ├── lib/
│   ├── middleware/
│   ├── server/
│   ├── utils/
│   ├── App.tsx
│   ├── main.tsx
│   └── types.ts
│
├── .env.example
├── firebase-applet-config.json
├── firebase-blueprint.json
├── firestore.rules
├── index.html
├── package.json
├── security_spec.md
├── server.ts
├── tsconfig.json
└── vite.config.ts
```

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/)
- Node.js
- Firebase project
- PostgreSQL database
- Google Gemini API key (for AI Assistant functionality)

### Installation

Clone the repository:

```bash
git clone https://github.com/aryadewa123/Refined-Table-Decor-App.git

cd Refined-Table-Decor-App
```

Install dependencies:

```bash
bun install
```

Create your environment configuration:

```bash
cp .env.example .env
```

Configure the environment variables in `.env`.

### Environment Variables

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Gemini API authentication |
| `APP_URL` | Application hosting URL |
| `SQL_HOST` | PostgreSQL host |
| `SQL_DB_NAME` | PostgreSQL database name |
| `SQL_USER` | PostgreSQL application user |
| `SQL_PASSWORD` | PostgreSQL application password |
| `SQL_ADMIN_USER` | PostgreSQL administrator user |
| `SQL_ADMIN_PASSWORD` | PostgreSQL administrator password |
| `ATELIER_ADMIN_TOKEN` | Administrator access token |
| `ATELIER_CREW_TOKEN` | Crew access token |

Set the Firebase configuration and authentication providers separately through your Firebase project settings.

For local development, configure the PostgreSQL database and ensure the Drizzle schema is applied before using database-dependent features.

### Run Development Server

```bash
bun run dev
```

The application runs at:

```text
http://localhost:3000
```

### Production Build

```bash
bun run build
```

Start the production server:

```bash
bun run start
```

### Additional Commands

```bash
bun run lint
bun run preview
```

## Security

Yabes Atelier implements several application-level security measures:

- Role-based access control.
- Server-side session verification.
- Hashed access credentials using Node.js cryptography.
- Firebase authentication and ID token verification.
- Firestore security rules.
- Input validation and data sanitization.
- Restricted administrative operations.

**Security recommendations:**
- Configure unique administrator and crew access tokens.
- Set a persistent `ATELIER_SESSION_SECRET` of at least 16 characters.
- Never commit `.env` files or private credentials.
- Review Firebase authentication settings and Firestore rules before deployment.
- Use secure database credentials and restrict database access.

Refer to `security_spec.md` for additional security requirements.

## Language Support

The application includes two interface languages:

- Bahasa Indonesia
- English

## Design Direction

Yabes Atelier follows a botanical editorial design direction, combining:

- Organic botanical visual elements.
- Warm neutral color palettes.
- Editorial typography.
- Subtle motion and transitions.
- Interactive 3D visualization.
- Functional studio-oriented interfaces.

The design prioritizes an elegant visual experience while maintaining practical usability for everyday atelier operations.

## License

No license has currently been specified. All rights and permissions remain with the respective project owner unless a license is added to this repository.

---

**Yabes Atelier**

*Designing spaces. Organizing details. Creating experiences.*
