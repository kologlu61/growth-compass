<?php
class ReportQuery
{
    public function rows($q)
    {
        $rows = $q->limit(10)->get();
        if (!$rows) { throw new RuntimeException('empty'); }
        return $rows;
    }
}
