const express = require('express');
const app = express();
const router = express.Router();

router.get('/boards', (req, res) => res.json([]));
router.post('/boards/:id/exports', (req, res) => {
  if (req.body.seats > 5) return res.status(402).json({ code: 'plan_seat_limit' });
  res.json({ id: 'ex_1', status: 'queued' });
});

app.use('/v2', router);
app.post('/oauth/token', (req, res) => res.json({ access_token: 'x' }));
app.post('/register', (req, res) => res.json({ ok: true }));
app.get('/health', (req, res) => res.send('ok'));

app.listen(4000);
