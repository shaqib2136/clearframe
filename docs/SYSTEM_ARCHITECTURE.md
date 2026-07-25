# 🏛️ ClearFrame AI — Complete SDLC & System Architecture Specification

## 1. Software Requirement Specification (SRS)

### 1.1 Functional Requirements (FR)
* **FR-01 (Image Ingestion):** The system shall allow users to upload images via drag-and-drop or file system browsing in `.jpg`, `.jpeg`, `.png`, and `.webp` formats.
* **FR-02 (Client-Side AI Inference):** The system shall execute background removal locally within the client browser using WebAssembly (WASM) and ONNX runtime without transmitting raw image payloads to an external server.
* **FR-03 (Interactive Workspace):** The system shall provide an interactive split-view comparison slider, background color replacement (HEX/RGB), and real-time zoom/pan mechanics.
* **FR-04 (User Authentication):** The system shall support stateless authentication via JSON Web Tokens (JWT) with bcrypt password hashing (cost factor 10).
* **FR-05 (Project Persistence):** The system shall store processed image metadata and Cloudinary CDN references within a MongoDB Atlas document database.

### 1.2 Non-Functional Requirements (NFR)
* **NFR-01 (Performance):** Client-side AI inference shall complete within 3.0 to 5.0 seconds on standard consumer hardware utilizing WebGL/WebGPU hardware acceleration and automated 1024px canvas downscaling.
* **NFR-02 (Security):** The backend API shall enforce rate-limiting (100 requests/15 mins per IP), Helmet HTTP security headers, and CORS whitelist restrictions.
* **NFR-03 (Availability):** The application shall maintain 99.9% uptime by leveraging decentralized serverless frontend hosting (Cloudflare/Vercel) and automated MongoDB Atlas failover clusters.

---

## 2. Data Flow Diagrams (DFD)

### 2.1 DFD Level 0 (Context Diagram)
```text
  +-------------------+       Raw Image Payload        +-------------------------+
  |                   | -----------------------------> |                         |
  |    End User       |                                |  ClearFrame AI Client   |
  |  (Web Browser)    | <----------------------------- |  (WASM / ONNX Engine)   |
  +-------------------+      Transparent PNG Output    +-------------------------+
            |                                                       |
            | Auth / History Requests                               | Async Metadata
            v                                                       v
  +------------------------------------------------------------------------------+
  |                   Node.js / Express Backend REST API                         |
  +------------------------------------------------------------------------------+

### 2.2 DFD Level 1 (System Decomposition)

                                +-------------------------+
                                 |  User Browser / Client  |
                                 +-------------------------+
                                   |                     |
                  1. Upload Image  |                     | 3. Save History
                                   v                     v
                    +-----------------------+   +------------------------+
                    |  WASM AI Segmentation |   |  Express Auth / API    |
                    |  (Local Memory / GPU) |   |  (JWT / Rate Limiter)  |
                    +-----------------------+   +------------------------+
                                   |                     |
               2. Return Mask Data |                     | 4. Store Metadata
                                   v                     v
                    +-----------------------+   +------------------------+
                    |  HTML5 Canvas Engine  |   |  MongoDB Atlas Cloud   |
                    |  (Alpha Channel Compos)|   |  (User & History DB)   |
                    +-----------------------+   +------------------------+

## 3. Entity Relationship Diagram (ERD)

+------------------------------------+          +------------------------------------+
|               USERS                |          |              HISTORY               |
+------------------------------------+          +------------------------------------+
| PK  _id           : ObjectId       | 1      N | PK  _id           : ObjectId       |
|     email         : String (Unique)| <------> | FK  userId        : ObjectId       |
|     passwordHash  : String         |          |     originalUrl   : String         |
|     name          : String         |          |     processedUrl  : String         |
|     createdAt     : Timestamp      |          |     processTimeMs : Number         |
+------------------------------------+          |     createdAt     : Timestamp      |
                                                +------------------------------------+

## 4 Sequence Diagram (AI Processing Workflow)

User            React Client (Vite)         WASM ONNX Engine         Node.js API        MongoDB Atlas
 |                      |                          |                      |                   |
 |-- 1. Drop Image ---->|                          |                      |                   |
 |                      |-- 2. Downscale (1024px)->|                      |                   |
 |                      |                          |                      |                   |
 |                      |-- 3. Pass Blob Data ---->|                      |                   |
 |                      |                          |-- 4. Execute Math -->|                   |
 |                      |<-- 5. Return Alpha Mask -|                      |                   |
 |                      |                          |                      |                   |
 |-- 6. View Result <---|                          |                      |                   |
 |                      |-- 7. POST /api/history ------------------------>|                   |
 |                      |   (If Logged In)         |                      |-- 8. Insert Doc ->|
 |                      |                          |                      |<-- 9. Confirm ----|
 |                      |<-- 10. Return 201 OK ---------------------------|                   |

## 5. Microservice & Deployment Architecture (100% Free Tier)

+-----------------------------------------------------------------------------------+
|                                 GLOBAL CLIENTS                                    |
|               (Desktop, Tablet, Mobile — WebGL / WebGPU Enabled)                  |
+-----------------------------------------------------------------------------------+
                                         |
                                         | HTTPS / TLS 1.3
                                         v
+-----------------------------------------------------------------------------------+
|                        FRONTEND EDGE CDN (Vercel / Cloudflare)                    |
|   - Serves static HTML/JS/CSS assets                                              |
|   - Caches ONNX model weights (`@imgly/background-removal-data`) globally         |
+-----------------------------------------------------------------------------------+
                                         |
                                         | REST API (JSON / JWT)
                                         v
+-----------------------------------------------------------------------------------+
|                        BACKEND CLOUD SERVICE (Render.com Free Tier)               |
|   - Node.js v18+ / Express.js REST API Server                                     |
|   - Middleware: Helmet (Headers), Morgan (Logging), CORS, Rate Limiter            |
+-----------------------------------------------------------------------------------+
                     /                                           \
    Mongoose Driver / (TLS Encrypted)                             \ HTTPS REST API
                   v                                               v
+------------------------------------+          +------------------------------------+
|     DATABASE (MongoDB Atlas Free)  |          |   MEDIA STORAGE (Cloudinary Free)  |
|  - 512MB Cluster Storage           |          |  - 25GB Global Image CDN Storage   |
|  - Users & History Collections     |          |  - Automatic WebP Format Convert   |
+------------------------------------+          +------------------------------------+