# Kudos System 🎉

A full-stack **Peer Recognition and Appreciation Platform** that allows colleagues to appreciate each other's contributions through kudos messages. Includes a personalized dashboard, recognition feed, and administrator moderation features.

## ✨ Features

### 👥 User Features
- Secure login and session-based authentication.
- View and search colleagues in the organization.
- Send appreciation messages (Kudos) to colleagues.
- Browse the kudos feed with cursor-based pagination.
- Responsive dashboard for desktop and mobile devices.

### 🛡️ Admin Features
- Dedicated administrator moderation dashboard.
- Review and manage submitted kudos.
- Hide, unhide, or delete inappropriate content.
- Role-based access control.
- Audit logging for moderation activities.

### 🔐 Security
- HTTP-only session cookies.
- HMAC-SHA256 session signing.
- Authentication middleware and role-based authorization.
- Input validation using Zod.
- Production restrictions for development authentication.
- Environment variables for sensitive configuration.

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js, TypeScript |
| Database | SQLite |
| ORM | Prisma |
| Validation | Zod |
| Testing | Vitest, Supertest, React Testing Library |
| Version Control | Git & GitHub |

## 🏗️ Project Structure

```text
Kudos-System/
├── client/
│   └── src/
│       ├── components/
│       ├── api/
│       ├── types/
│       └── utils/
├── server/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   └── src/
│       ├── config/
│       ├── lib/
│       ├── middleware/
│       ├── routes/
│       ├── schemas/
│       └── utils/
├── package.json
├── package-lock.json
└── README.md
```

## 📸 Project Screenshots

### Login Page
![Kudos Login Page](screenshots/login-page.png)

### User Dashboard
![Kudos User Dashboard](screenshots/user-dashboard.png)

### Admin Moderation Dashboard
![Kudos Admin Moderation](screenshots/admin-dashboard.png)


## 🚀 Getting Started

### Prerequisites
- Node.js 20 or later
- npm 10 or later
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/lethishya17/Kudos-System.git
cd Kudos-System
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy the example environment file:

**Windows PowerShell:**
```powershell
Copy-Item server/.env.example server/.env
```

**Other terminals:**
```bash
cp server/.env.example server/.env
```

Update the environment variables as required. Never use the example development secret in production.

### 4. Generate Prisma Client

```bash
npm run db:generate
```

### 5. Run Database Migrations

```bash
npm run db:migrate
```

### 6. Seed Sample Data

```bash
npm run db:seed
```

This creates sample colleagues and kudos records for local testing.

### 7. Start the Application

```bash
npm run dev
```

The application will be available at:

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:4000

> Windows PowerShell users: If npm commands are blocked by execution policy, use `npm.cmd` instead.

## 🧪 Testing & Verification

Run the test suite:

```bash
npm test
```

Run TypeScript checks:

```bash
npm run typecheck
```

Create a production build:

```bash
npm run build
```

The project was verified with **25 automated tests** across the frontend and backend.

## 🔒 Security Notes

- Never commit `.env` files, database files, or production credentials.
- Development authentication is not permitted in production.
- Production startup validates security-related environment configuration.
- The development login interface is excluded from the production frontend bundle.

## ⚙️ Production Considerations

This repository is currently configured for local development using SQLite.

Before production deployment, the following work is required:

- Configure PostgreSQL and its deployment migrations.
- Integrate a real SSO/OIDC authentication provider.
- Use a shared rate-limiting store such as Redis for multi-instance deployments.
- Configure persistent audit storage.
- Set secure production environment variables.

## 👩‍💻 Author

**Lethishya**

B.Tech – Artificial Intelligence and Data Science  
Madras Engineering College

GitHub: [@lethishya17](https://github.com/lethishya17)

---

⭐ If you find this project interesting, feel free to explore the repository!
