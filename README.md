# AI Image Captioning System

A full-stack, web-based application that allows users to upload images and automatically generates captions (descriptive, creative, accessibility), classifies the image, and extracts tags using Google's Gemini AI and Teachable Machine.

## Features

- **Drag & Drop Upload**: Modern interface for uploading images.
- **Image Classification**: Uses Google Teachable Machine (TensorFlow.js) directly in the browser to classify images before generation.
- **AI Captions**: Integrates with Google Gemini Vision API to generate multiple styles of captions.
- **Tag Extraction**: Automatically generates relevant hashtags for the image.
- **Feedback System**: Rate generated captions and leave comments.
- **Gallery**: View history of previously uploaded and captioned images.

## Technology Stack

- **Frontend**: HTML5, CSS3 (Custom Properties, Flexbox/Grid), JavaScript (Vanilla)
- **Backend**: Node.js, Express.js
- **AI Models**: Google Gemini (via `@google/generative-ai`), Google Teachable Machine
- **Database**: Local JSON file (`database.json`)

## Setup Instructions

### 1. Prerequisites
- Node.js installed on your machine.
- A Google Gemini API Key.

### 2. Installation
1. Clone or download this repository.
2. Open a terminal and navigate to the project directory.
3. Install dependencies:
   ```bash
   npm install
   ```

### 3. Configuration
1. Rename the `.env.example` file to `.env`.
2. Open the `.env` file and paste your Gemini API Key:
   ```env
   GEMINI_API_KEY=your_actual_api_key_here
   PORT=5001
   ```

*(Optional) Custom Teachable Machine Model:*
By default, a placeholder public Teachable Machine model URL is used in `public/script.js`. To use your own:
1. Train an image classification model on [Google Teachable Machine](https://teachablemachine.withgoogle.com/).
2. Export the model and copy the generated link.
3. Open `public/script.js` and replace the `URL` constant on line 29 with your new link.

### 4. Running the Application
Start the local server:
```bash
npm start
```
*For development, you can run `npm run dev` to watch for server changes.*

Open your browser and navigate to: [http://localhost:5001](http://localhost:5001)

## Folder Structure
- `public/`: Contains frontend assets (`index.html`, `style.css`, `script.js`).
- `public/uploads/`: Stores the uploaded images.
- `server.js`: The Express backend application.
- `database.json`: Local storage for the app data.
