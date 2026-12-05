<?php
// growth-compass kabul testi deseni: her canlı-kabul bayrağının iddia kaydında bir satırı vardır ve bayrak kapalı doğar.
// Uyarlayın: config anahtarı ve kayıt dosyası yolu projenize göre.
it('ties every acceptance flag to a claim registry row and ships it closed', function (): void {
    $doc = (string) file_get_contents(base_path('.agents/product-marketing.md'));
    foreach ((array) config('marketing.features') as $flag => $open) {
        expect($open)->toBeFalse("{$flag} kapalı doğmalı");
        expect(preg_match('/^\| `'.preg_quote($flag, '/').'` \|/m', $doc))->toBe(1, "{$flag} için kayıt satırı yok");
    }
});
