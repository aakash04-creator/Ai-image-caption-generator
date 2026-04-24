import express from 'express';
import cors from 'cors';
import multer from 'multer';
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 5001;

// Middleware setup
app.use(cors());
app.use(express.json());
app.use(express.static('public')); // Serve frontend files

// Multer setup for image uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = process.env.VERCEL ? path.join('/tmp', 'uploads') : path.join(__dirname, 'public', 'uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

// Gemini will be initialized in the route handler

// Database helpers
const dbPath = process.env.VERCEL ? path.join('/tmp', 'database.json') : path.join(__dirname, 'database.json');
const readDB = () => {
    try {
        const data = fs.readFileSync(dbPath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        return [];
    }
};
const writeDB = (data) => {
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
};

// API Endpoints

// Upload image and generate captions
app.post('/api/upload', upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No image uploaded' });
        }

        const classification = JSON.parse(req.body.classification || '{}');
        const category = classification.className || 'Unknown';
        const probability = classification.probability || 0;

        // Prepare image for Gemini
        const imagePath = req.file.path;
        const mimeType = req.file.mimetype;
        
        // Converts local file information to a GoogleGenerativeAI.Part object.
        function fileToGenerativePart(path, mimeType) {
            return {
                inlineData: {
                    data: Buffer.from(fs.readFileSync(path)).toString("base64"),
                    mimeType
                },
            };
        }

        const imagePart = fileToGenerativePart(imagePath, mimeType);

        let aiData;

        // Check if API key is valid, otherwise use mock data
        if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'your_gemini_api_key_here') {
            console.log("Using mock data because GEMINI_API_KEY is not set.");
            aiData = {
                "objects": ["Sample Object 1", "Sample Object 2"],
                "scene": "A sample scene description because API key is missing.",
                "descriptive": "A descriptive caption for this sample image.",
                "creative": "Wow, what an amazing placeholder image! 🌟✨",
                "accessibility": "A placeholder image showing sample objects to demonstrate the UI.",
                "tags": ["placeholder", "sample", "test"]
            };
            // Simulate network delay
            await new Promise(resolve => setTimeout(resolve, 1500));
        } else {
            // Call Gemini
            const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
            const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' }); // or gemini-1.5-pro

            const prompt = `
                Analyze this image carefully. I need you to provide the following information formatted strictly as a JSON object:
                1. An array of "objects" detected in the image.
                2. A "scene" description.
                3. A "descriptive" caption (clear and factual).
                4. A "creative" caption (engaging and social media style).
                5. An "accessibility" caption (detailed for visually impaired users).
                6. An array of relevant "tags" (keywords).
                
                Additional context: The image was classified by a Teachable Machine model as "${category}" with ${(probability * 100).toFixed(2)}% confidence. Use this context if relevant.
                
                Return ONLY the raw JSON object. Do not include markdown code block formatting like \`\`\`json.
                Example format:
                {
                    "objects": ["laptop", "coffee cup", "plant"],
                    "scene": "A person working at a desk in a well-lit room.",
                    "descriptive": "A modern workspace with a laptop and a coffee cup.",
                    "creative": "Grinding hard on a sunny afternoon! ☕💻 #hustle",
                    "accessibility": "A bright indoor scene showing a wooden desk. On the desk is an open silver laptop, a white ceramic coffee cup, and a small green potted plant.",
                    "tags": ["workspace", "productivity", "office", "coffee"]
                }
            `;

            const result = await model.generateContent([prompt, imagePart]);
            const response = await result.response;
            const text = response.text();
            
            // Parse Gemini JSON response (handling potential markdown wrapping)
            try {
                const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
                aiData = JSON.parse(cleanText);
            } catch (e) {
                console.error("Failed to parse Gemini response as JSON:", text);
                return res.status(500).json({ error: 'Failed to generate captions properly.' });
            }
        }

        const newEntry = {
            id: Date.now().toString(),
            imageUrl: `/uploads/${req.file.filename}`,
            category: category,
            ...aiData,
            feedback: { rating: 0, comment: '' }
        };

        const db = readDB();
        db.unshift(newEntry); // Add to beginning
        writeDB(db);

        res.json(newEntry);

    } catch (error) {
        console.error('Error processing upload:', error);
        res.status(500).json({ error: 'Internal server error processing the image' });
    }
});

// Get all images
app.get('/api/images', (req, res) => {
    const db = readDB();
    res.json(db);
});

// Submit feedback
app.post('/api/feedback/:id', (req, res) => {
    const { id } = req.params;
    const { rating, comment } = req.body;

    const db = readDB();
    const entryIndex = db.findIndex(item => item.id === id);

    if (entryIndex === -1) {
        return res.status(404).json({ error: 'Image not found' });
    }

    db[entryIndex].feedback = { rating, comment };
    writeDB(db);

    res.json({ success: true, entry: db[entryIndex] });
});

app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});
