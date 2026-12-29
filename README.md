# HappyTails — Pet Adoption Platform (Server)

Backend REST API for **HappyTails**, a full-stack pet adoption platform built with Node.js, Express, MongoDB Atlas, and Firebase Admin.

- **Live API URL**: `https://your-happytails-server.vercel.app` *(update after deployment)*

## Features
- **Firebase-to-JWT Session Auth**: Verifies Firebase ID tokens via `firebase-admin` and issues `httpOnly` JWT cookies (`POST /api/auth/jwt`, `POST /api/auth/logout`, `GET /api/auth/me`).
- **Owner-Protected Pet CRUD**: Create, read, update, and delete pet listings with ownership checks (`GET/POST/PATCH/DELETE /api/pets`).
- **Server-Side Search, Filter & Sort**: Case-insensitive `$regex` name search (escaped), multi-species `$in` filtering, and sorting by newest, adoption fee, and age.
- **Adoption Rules Enforcement**: Blocks owners from requesting their own pets, prevents duplicate pending requests, atomically approves only one request per pet (`status: 'available'` -> `'adopted'`), rejects other pending requests, and reverts pet status if an approved request is cancelled.
- **Wishlist API**: Save and remove favorite pets per authenticated user (`GET/POST/DELETE /api/wishlist`).
- **Serverless-Ready MongoDB Connection**: Reuses a cached `MongoClient` instance across invocations.

## NPM Packages Used
- `express`
- `mongodb`
- `jsonwebtoken`
- `cookie-parser`
- `cors`
- `dotenv`
- `firebase-admin`

## Environment Variables
Create a `.env` file in `pet-adoption-server/` using `.env.example`:

- `PORT` (default `5000`)
- `NODE_ENV` (`development` or `production`)
- `MONGODB_URI`
- `DB_NAME` (default `happytails_db`)
- `JWT_SECRET`
- `CLIENT_URLS` (comma-separated allowed origins, e.g. `http://localhost:5173,https://your-client.vercel.app`)
- `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (or `FIREBASE_SERVICE_ACCOUNT_JSON`)

## Local Setup
```bash
git clone <your-server-repo-url>
cd pet-adoption-server
npm install
cp .env.example .env
# Fill in MongoDB, JWT_SECRET, and Firebase Admin credentials in .env
npm run seed   # Optional: seeds 12 sample pets across Dog, Cat, Bird, Rabbit, Other
npm run dev
```
