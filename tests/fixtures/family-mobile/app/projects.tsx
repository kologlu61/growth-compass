const WEB = 'https://app.famweb.dev';

export const listProjects = () => fetch(`${WEB}/api/projects`);
export const getProject = (id: string) => fetch(`${WEB}/api/projects/${id}`);
