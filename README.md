# NyayaFlow ⚖️

**NyayaFlow** is an AI-powered judicial assistant and courtroom management platform designed specifically for Indian District Courts. It provides real-time transcription, intelligent legal analysis, contradiction detection, and automated draft order generation to streamline courtroom proceedings.

## 🚀 Features

- **Real-Time Court Transcription**: Continuous, offline-capable microphone transcription using the Web Speech API (supports English and Hindi mixed speech).
- **AI Legal Analysis**: Analyzes courtroom dialogues using advanced LLMs (Gemini API / Local Ollama) to generate instant summaries, judicial notes, and procedural flags.
- **Smart Observations Engine**: Automatically detects contradictions, evidence mismatches, and hostile witness behavior, saving them as interactive alerts for the presiding officer.
- **Automated Draft Orders**: Generates structured, formal draft court orders based on the session's transcript and legal context.
- **Spatial UI**: A modern, clean, and distraction-free dashboard tailored for fast-paced courtroom environments.
- **Hardware Metrics Tracking**: Real-time monitoring of inference latency, LLM model status, and token counts.

## 🛠️ Tech Stack

- **Framework**: Next.js 14 (React)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Database**: Prisma ORM with SQLite (for local, offline-first storage)
- **AI/LLM**: Google Gemini AP / Local Ollama (Phi/Llama3) architecture
- **Speech-to-Text**: Browser-native Web Speech API

## ⚙️ Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/YOUR_USERNAME/NyayaFlow.git
   cd NyayaFlow
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Database Setup:**
   Run Prisma migrations to set up the local SQLite database.
   ```bash
   npx prisma db push
   npx prisma generate
   ```

4. **Environment Variables:**
   Create a `.env` file in the root directory and add your API keys:
   ```env
   # Add your Gemini API key here
   GEMINI_API_KEY="your_api_key_here"
   # Optional: If running Ollama locally
   OLLAMA_URL="http://localhost:11434"
   ```

5. **Run the Development Server:**
   ```bash
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000) in your browser (preferably Chrome or Edge for full Web Speech API support).

## 📄 License
This project is licensed under the MIT License.
