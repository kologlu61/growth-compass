export function canAddProject(plan: { projectLimit: number }, count: number) { return count < plan.projectLimit; }
