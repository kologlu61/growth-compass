import { useEffect } from 'react';
export default function Welcome() { useEffect(() => { analytics.track('user_registered'); }, []); return <div />; }
