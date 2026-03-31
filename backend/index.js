const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const { GoogleGenerativeAI } = require('@google/generative-ai');

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;

// Database Connection
mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('>>> DB Connected'))
    .catch((err) => console.error('>>> DB Error:', err.message));

// Database Schema
const reviewSchema = new mongoose.Schema({
    clientName: String,
    clientEmail: String,
    topic: String,
    content: String,
    aiMood: { type: String, default: 'Neutral' },
    date: { type: Date, default: Date.now }
});

const ClientReview = mongoose.model('ClientReview', reviewSchema);

// Generative AI Configuration
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// POST Route
app.post('/api/user-responses', async (req, res) => {
    try {
        const { name, email, category, description } = req.body;

        // Initialize the language model
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
        
        const prompt = `Analyze this feedback and return only one word (Positive, Negative, or Neutral): "${description}"`;
        
        let sentiment = "Neutral";
        try {
            const result = await model.generateContent(prompt);
            sentiment = result.response.text().trim();
        } catch (aiErr) {
            console.error("Sentiment analysis failed, using default Neutral:", aiErr.message);
        }

        const newEntry = new ClientReview({
            clientName: name,
            clientEmail: email,
            topic: category,
            content: description,
            aiMood: sentiment
        });

        await newEntry.save();
        res.status(201).json({ status: "success", payload: newEntry });

    } catch (error) {
        console.error("Server Error:", error.message);
        res.status(500).json({ status: "error", info: error.message });
    }
});

// GET Route
app.get('/api/user-responses', async (req, res) => {
    const data = await ClientReview.find().sort({ date: -1 });
    res.json({ status: "success", payload: data });
});

app.listen(PORT, () => console.log(`Backend active on ${PORT}`));