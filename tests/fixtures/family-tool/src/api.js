const axios = require('axios');

const api = axios.create({ baseURL: process.env.CORE_API_URL });
const STRIPE_API = 'https://api.stripe.com';

async function listBoards() { return api.get('/v2/boards'); }
async function exportBoard(id) { return api.post(`/v2/boards/${id}/exports`); }
async function listTeams() { return api.get('/v2/teams'); }
async function login(body) { return api.post('/oauth/token', body); }
async function createCustomer(body) { return axios.post(`${STRIPE_API}/v1/customers`, body); }

module.exports = { listBoards, exportBoard, listTeams, login, createCustomer };
