const app = require('express')();
app.post('/api-keys', (req, res) => res.json({ key: 'k' }));
module.exports = app;
