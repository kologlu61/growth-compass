const WEB = 'https://app.famweb.dev';

export const login = (email: string) => fetch(`${WEB}/api/login`, { method: 'POST', body: JSON.stringify({ email }) });
export const register = (email: string) => fetch(`${WEB}/api/register`, { method: 'POST', body: JSON.stringify({ email }) });
