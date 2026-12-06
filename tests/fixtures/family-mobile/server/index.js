const express = require('express');
const app = express();

app.post('/signup', (req, res) => res.json({ ok: true }));
app.get('/me', (req, res) => res.json({}));

app.listen(3001);
