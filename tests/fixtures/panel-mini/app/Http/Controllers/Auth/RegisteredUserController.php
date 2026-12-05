<?php
class RegisteredUserController
{
    public function store($request)
    {
        $user = User::create($request->all());
        auth()->login($user);
        return redirect()->route('billing.checkout');
    }
}
