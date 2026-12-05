<?php
final class CheckoutLaunchGuard
{
    public static function assert(string $env, array $config): void
    {
        if ($env === 'production' && ($config['driver'] ?? 'fake') === 'fake') {
            throw new RuntimeException('payment provider is not live');
        }
    }
}
