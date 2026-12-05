<?php
final class LiveConfigCheck
{
    public static function check(array $config): void
    {
        $violations = [];
        if (AppEnvironment::isLive() && ($config['mail'] ?? 'log') === 'log') {
            $violations[] = 'mail driver';
        }
        if ($violations) {
            throw new RuntimeException(implode(', ', $violations));
        }
    }
}
