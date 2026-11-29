# Cadiaci ERP

A web-based Enterprise Resource Planning (ERP) system built to manage business operations through a centralized platform.

## Tech Stack

- **Frontend:** Next.js 15+
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Package Manager:** npm

---

## Prerequisites

Before installing the project, make sure you have the following installed:

- [Node.js](https://nodejs.org/) (compatible with the project)
- [PostgreSQL](https://www.postgresql.org/download/)
- [Git](https://git-scm.com/)
- [Visual Studio Code](https://code.visualstudio.com/) (recommended)

## Getting Started

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

Navigate to the project directory:

```bash
cd your-project-name
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Set Up PostgreSQL

Make sure your PostgreSQL server is running.

Create a new database:

```sql
CREATE DATABASE cadiaci_database;
```

You can create the database using either PostgreSQL Terminal (`psql`) or pgAdmin.

### 4. Configure Environment Variables

Create a `.env` file in the root directory of the project.

Add the following configuration:

```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/cadiaci_database?schema=public"
```

Replace `YOUR_PASSWORD` with your own PostgreSQL password.

**Important:** Never commit or push your `.env` file to GitHub.

### 5. Generate Prisma Client

Run:

```bash
npx prisma generate
```

### 6. Apply Database Migrations

Run:

```bash
npx prisma migrate deploy
```

This applies the existing Prisma migrations and creates the necessary database tables.

**Note:** The `prisma/migrations` directory must be included in the repository.

### 7. Start the Development Server

```bash
npm run dev
```

Open your browser and navigate to:

http://localhost:3000

---

## Project Structure

```text
cadiaci-erp/
├── prisma/
│   ├── migrations/
│   └── schema.prisma
├── public/
├── src/
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

*Your actual directory structure may vary depending on the project configuration.*

## Database Management

### Open Prisma Studio

To visually inspect and manage database records:

```bash
npx prisma studio
```

### Create a New Migration

When modifying the Prisma schema during development:

```bash
npx prisma migrate dev --name your_migration_name
```

### Regenerate Prisma Client

```bash
npx prisma generate
```

---

## Development Workflow

Each developer should use their own local PostgreSQL database.

1. Pull the latest changes from GitHub.
2. Install any new dependencies.
3. Apply new database migrations.
4. Start the development server.

```bash
git pull origin main
npm install
npx prisma migrate deploy
npx prisma generate
npm run dev
```

## Important Notes

- Never push `.env` files or database credentials to GitHub.
- Always commit Prisma migration files.
- Each developer should configure their own PostgreSQL connection.
- Do not use `prisma migrate reset` on databases containing important data.
- Back up your database before performing destructive operations.

---

## Contributors

Developed and maintained by the Cadiaci ERP development team.

## License

Private project. All rights reserved.