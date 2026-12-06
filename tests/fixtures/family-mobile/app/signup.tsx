import { Linking } from 'react-native';

const API = process.env.EXPO_PUBLIC_API_URL;

export async function signup(email: string) {
  return fetch(`${API}/signup`, { method: 'POST', body: JSON.stringify({ email }) });
}

export const openBilling = () => Linking.openURL('https://app.famweb.dev/pricing');
