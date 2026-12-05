const app = require('express')();
app.get('/v1/invoices', (req, res) => res.json([]));
app.post('/v1/invoices', (req, res) => res.json({}));
module.exports = app;
