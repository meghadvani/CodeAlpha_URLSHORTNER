const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const axios = require('axios');
const crypto = require('crypto');
const UAParser = require('ua-parser-js');
const Url = require('./Url'); 

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Connect to MongoDB
mongoose.connect('mongodb://127.0.0.1:27017/URLSHORTNER')
.then(() => console.log('MongoDB Connected to URLSHORTNER db'))
.catch(err => console.error('MongoDB connection error:', err));

// Route to handle shortening URL
app.post('/api/shorten', async (req, res) => {
    const { longUrl, customUrl } = req.body;

    if (!longUrl) {
        return res.status(400).json({ error: 'Long URL is required' });
    }

    try {
        // Validate if the URL is valid format using URL constructor
        new URL(longUrl);
    } catch (err) {
        return res.status(400).json({ error: 'Invalid URL format' });
    }

    // Ping the URL to verify if it is working and not broken
    try {
        await axios.head(longUrl, { timeout: 5000 });
    } catch (error) {
        try {
            // Some servers might block HEAD requests, let's try a light GET fallback
            await axios.get(longUrl, { timeout: 5000, maxBodyLength: 5000 });
        } catch (getErr) {
            return res.status(400).json({ error: 'Invalid or broken URL. Please check the link and try again.' });
        }
    }

    let shortUrlCode = customUrl ? customUrl.trim() : null;

    try {
        if (shortUrlCode) {
            // Check if custom URL is already in use
            let existingCustom = await Url.findOne({ shortUrl: shortUrlCode });
            if (existingCustom) {
                return res.status(400).json({ error: 'Custom short URL is already taken. Please choose another one.' });
            }
        } else {
            // Create random unique short URL
            let isUnique = false;
            while (!isUnique) {
                // Generate a 6-character random alphanumeric code
                shortUrlCode = crypto.randomBytes(3).toString('hex');
                let existing = await Url.findOne({ shortUrl: shortUrlCode });
                if (!existing) {
                    isUnique = true;
                }
            }
        }

        const newUrl = new Url({
            originalUrl: longUrl,
            shortUrl: shortUrlCode
        });

        await newUrl.save();
        
        return res.json({
            originalUrl: newUrl.originalUrl,
            shortUrl: newUrl.shortUrl
        });

    } catch (err) {
        console.error('Database error:', err);
        res.status(500).json({ error: 'Server Error' });
    }
});

// Route to get analytics for a short URL
app.get('/api/analytics/:shortUrl', async (req, res) => {
    try {
        const urlParams = req.params.shortUrl;
        const url = await Url.findOne({ shortUrl: urlParams });

        if (!url) {
            return res.status(404).json({ error: 'Short URL not found' });
        }

        res.json({
            originalUrl: url.originalUrl,
            shortUrl: url.shortUrl,
            createdAt: url.createdAt,
            clicks: url.clicks,
            firstUsedAt: url.firstUsedAt,
            expiresAt: url.expiresAt,
            clicksHistory: url.clicksHistory
        });
    } catch (err) {
        console.error('Analytics Route Error:', err);
        res.status(500).json({ error: 'Server Error' });
    }
});

// Route to handle redirecting to original URL and track usage
app.get('/:shortUrl', async (req, res) => {
    try {
        const urlParams = req.params.shortUrl;
        const url = await Url.findOne({ shortUrl: urlParams });

        if (!url) {
            return res.status(404).send('<h1>404 Not Found</h1><p>The short URL provided is invalid.</p>');
        }

        // Check if expired (12 hours after first use)
        if (url.expiresAt && Date.now() > new Date(url.expiresAt).getTime()) {
            await Url.deleteOne({ _id: url._id });
            return res.status(410).send('<h1>410 Gone</h1><p>This link has expired.</p>');
        }

        // Add analytics
        const parser = new UAParser(req.headers['user-agent']);
        const result = parser.getResult();
        const browser = result.browser.name || 'Unknown Browser';
        const os = result.os.name || 'Unknown OS';
        const deviceType = result.device.type || result.device.model || result.device.vendor || 'Desktop/Unknown';

        url.clicks += 1;
        url.clicksHistory.push({
            timestamp: new Date(),
            browser: browser,
            device: deviceType,
            os: os
        });

        if (!url.firstUsedAt) {
            url.firstUsedAt = new Date();
            // 12 hours from now
            url.expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000);
        }

        await url.save();

        return res.redirect(url.originalUrl);
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));