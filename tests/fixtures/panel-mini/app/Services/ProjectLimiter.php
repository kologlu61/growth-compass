<?php
class ProjectLimiter
{
    public function assertCanCreate($plan, int $count): void
    {
        if ($count >= $plan->max_projects) {
            throw new PlanLimitExceeded('projects.limits.sites_exceeded');
        }
    }
}
