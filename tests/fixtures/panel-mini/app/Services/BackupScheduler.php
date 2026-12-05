<?php
class BackupScheduler
{
    public function schedule($plan, int $used): void
    {
        if ($used >= $plan->backup_limit) { abort(403, 'Backup limit reached'); }
    }
}
