# TaskHub Workspace - Secure Task Management Platform

TaskHub Workspace is a full-stack, containerized task management application designed for scalability, security, and developer evaluation.

The system is built as a monorepo featuring:
- **Backend (Primary Focus):** Node.js, Express, TypeScript, and MongoDB (via Mongoose), complete with JWT Authentication, Role-Based Access Control (RBAC), and Swagger OpenAPI documentation.
- **Frontend (Supportive):** A minimal, responsive SPA built with React.js, TypeScript, and styled using modern, premium Vanilla CSS (deep space dark mode, glassmorphic cards, and custom micro-animations).

---

## Architecture & Scalability Blueprint

### 1. Project Organization
The workspace utilizes a modular modular-controller structure separating routing, logic (controllers), models (schemas), and security middlewares:
- `/backend`: Encapsulates the REST API. Separates the Express application shell (`app.ts`) from the network listener (`server.ts`) to enable isolated mock integration testing.
- `/frontend`: Encapsulates the Vite-powered React client dashboard, utilizing global Auth Context.

### 2. High-Load Scalability Plan
To scale this REST API under high-traffic production environments, the following upgrades are planned:

- **Distributed Caching (Redis):**
  - **Task Cache:** Cache results of standard task listings (`GET /api/v1/tasks`) with a short Time-To-Live (TTL) of 2-5 minutes, invalidated automatically on task updates (`POST/PUT/DELETE`).
  - **Auth Session blacklist:** Cache blacklisted JWT tokens on logout to prevent replay attacks during their active lifespan.
- **Load Balancing & Process Clustering:**
  - Implement **Nginx** or **AWS ALB** as a reverse proxy, distributing requests using round-robin roundings across a cluster of backend API nodes.
  - Run Node.js processes using **PM2** in cluster mode to utilize all CPU cores on host servers.
- **Microservices Migration:**
  - Decompose this monolith into two microservices:
    1. **Identity & Auth Service** (Handles registrations, logins, JWT signing).
    2. **Task Board Service** (Handles task CRUD operations).
  - Services would communicate asynchronously using a message broker (e.g., **RabbitMQ** or **Apache Kafka**) for event-driven updates (e.g., when a user is deleted, cascading task deletions).
- **Database Scaling (MongoDB):**
  - Establish database **Indexes** on search paths (specifically compound index `{ user: 1, status: 1 }` and text indexes on task fields).
  - Deploy MongoDB in a **Replica Set** configuration (1 Primary for writes, 2 Secondaries for reads) to offload read operations.

---

## Core Security Implementations
- **Password Hashing:** Passwords are never stored in plaintext; they are hashed with **bcryptjs** (10 salt rounds) using a pre-save Mongoose hook.
- **NoSQL Injection Defense:** Employs `express-mongo-sanitize` to strip characters starting with `$` or `.` from req payloads.
- **Header Security:** Utilizes `helmet` to set secure HTTP headers (X-Frame-Options, Content-Security-Policy, etc.).
- **Input Sanitization & Validation:** Enforces strict express-validator sanitizers on query parameters and request bodies, returning precise error responses.
- **Global Error Handling:** Implements a central Express error handler separating operational errors from internal server bugs to avoid stack trace leaks in production.

---

## API Endpoints Reference

All API endpoints are versioned under `/api/v1`.

| Category | Method | Endpoint | Description | Access Level |
| :--- | :--- | :--- | :--- | :--- |
| **Authentication** | `POST` | `/auth/register` | Register a new user account | Public |
| | `POST` | `/auth/login` | Log in and receive JWT token | Public |
| | `GET` | `/auth/me` | Fetch active user profile details | Authenticated |
| **Task Management** | `POST` | `/tasks` | Create a new task | Authenticated (User / Admin) |
| | `GET` | `/tasks` | List paginated, filtered, & searched tasks | User (Own) / Admin (All) |
| | `GET` | `/tasks/:id` | Fetch task details | User (Own) / Admin (Any) |
| | `PUT` | `/tasks/:id` | Edit task attributes | User (Own) / Admin (Any) |
| | `DELETE` | `/tasks/:id` | Permanently remove task | User (Own) / Admin (Any) |
| **Admin Operations** | `GET` | `/admin/stats` | View aggregated system & user statistics | Admin Only |
| | `GET` | `/admin/users` | List all registered users | Admin Only |
| | `PATCH` | `/admin/users/:id/role`| Update user role (`user` vs `admin`) | Admin Only |

---

## Quick Start Guide

### Option A: Run via Docker Compose (Recommended)
This launches MongoDB, the backend API, and the React frontend client with zero local database configuration required.

1. Ensure Docker and Docker Compose are running.
2. In the root directory, execute:
   ```bash
   docker-compose up --build
   ```
3. Once running, access the applications:
   - **Frontend UI Dashboard:** [http://localhost:3000](http://localhost:3000)
   - **Backend API Server:** [http://localhost:5000](http://localhost:5000)
   - **Interactive API Documentation (Swagger):** [http://localhost:5000/api/v1/docs](http://localhost:5000/api/v1/docs)

---

### Option B: Local Manual Setup

#### 1. Database Requirement
Make sure a local MongoDB server is running on `mongodb://127.0.0.1:27017/taskmanager`. Alternatively, configure a custom URI in the `.env` file.

#### 2. Backend API Setup
1. Open a terminal and navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Install npm packages:
   ```bash
   npm install
   ```
3. Set environment variables. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
4. Start the backend developer server:
   ```bash
   npm run dev
   ```
5. Run the backend unit/integration tests suite:
   ```bash
   npm run test
   ```

#### 3. Frontend Client Setup
1. Open a new terminal and navigate to the frontend folder:
   ```bash
   cd frontend
   ```
2. Install npm packages:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. Open your browser and navigate to [http://localhost:5173](http://localhost:5173) (default Vite port) or the address outputted by the terminal.

---

## Testing / Evaluation Tip
- To test the **Role-Based Access Control (RBAC)** features:
  1. Go to the Sign Up screen.
  2. Register a new user with the Role set to **System Admin**.
  3. Register another user with the Role set to **Standard User**.
  4. Create tasks with the Standard User.
  5. Log in as the Admin user. You will see a **System Control Center** sidebar displaying server hardware memory and user counts. You will also see a button **"Show All Users' Tasks"** which enables reading and deleting tasks created by the standard user.
