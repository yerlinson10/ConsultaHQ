<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

class UserSettingsAndTwoFactorTest extends TestCase
{
    use RefreshDatabase;

    public function test_users_can_update_personal_profile_and_email_uniqueness_is_enforced(): void
    {
        $doctor = User::factory()->doctor()->create([
            'name' => 'Dra. Elena Vargas',
            'email' => 'elena@consultahq.test',
        ]);
        $secretaria = User::factory()->secretaria()->create([
            'name' => 'Carla Méndez',
            'email' => 'carla@consultahq.test',
        ]);

        // Secretaria updates her own personal profile
        $this->actingAs($secretaria)
            ->patch('/settings/profile', [
                'name' => 'Carla M. Gómez',
                'email' => 'carla.gomez@consultahq.test',
                'phone' => '809-555-2233',
            ])
            ->assertRedirect();

        $secretaria->refresh();
        $this->assertSame('Carla M. Gómez', $secretaria->name);
        $this->assertSame('carla.gomez@consultahq.test', $secretaria->email);
        $this->assertSame('809-555-2233', $secretaria->phone);

        // Cannot take another user's email
        $this->actingAs($secretaria)
            ->patch('/settings/profile', [
                'name' => 'Carla M. Gómez',
                'email' => $doctor->email,
            ])
            ->assertSessionHasErrors('email');
    }

    public function test_users_can_update_password_only_with_valid_current_password(): void
    {
        $user = User::factory()->doctor()->create([
            'password' => 'CurrentPass123!',
        ]);

        // Wrong current password rejected
        $this->actingAs($user)
            ->put('/settings/password', [
                'current_password' => 'WrongPass!',
                'password' => 'NewSecurePass456!',
                'password_confirmation' => 'NewSecurePass456!',
            ])
            ->assertSessionHasErrors('current_password');

        // Correct current password updates hash
        $this->actingAs($user)
            ->put('/settings/password', [
                'current_password' => 'CurrentPass123!',
                'password' => 'NewSecurePass456!',
                'password_confirmation' => 'NewSecurePass456!',
            ])
            ->assertRedirect();

        $user->refresh();
        $this->assertTrue(Hash::check('NewSecurePass456!', $user->password));
    }

    public function test_users_can_update_appearance_preference(): void
    {
        $user = User::factory()->secretaria()->create();

        $this->actingAs($user)
            ->patch('/settings/appearance', ['appearance' => 'dark'])
            ->assertRedirect()
            ->assertCookie('appearance', 'dark');

        $this->assertSame('dark', $user->fresh()->appearance);

        $this->actingAs($user)
            ->patch('/settings/appearance', ['appearance' => 'invalid-theme'])
            ->assertSessionHasErrors('appearance');
    }

    public function test_full_two_factor_lifecycle_and_login_challenge(): void
    {
        $user = User::factory()->doctor()->create([
            'email' => 'doctor2fa@consultahq.test',
            'password' => 'Password123!',
        ]);

        // 1. Enable requires valid current_password
        $this->actingAs($user)
            ->post('/settings/two-factor', ['current_password' => 'wrong'])
            ->assertSessionHasErrors('current_password');

        $this->actingAs($user)
            ->post('/settings/two-factor', ['current_password' => 'Password123!'])
            ->assertRedirect();

        $user->refresh();
        $this->assertNotEmpty($user->two_factor_secret);
        $this->assertNull($user->two_factor_confirmed_at);
        $this->assertFalse($user->hasEnabledTwoFactorAuthentication());
        $this->assertCount(8, $user->two_factor_recovery_codes);

        // 2. Confirm rejects invalid code
        $this->actingAs($user)
            ->post('/settings/two-factor/confirm', ['code' => '000000'])
            ->assertSessionHasErrors('code');

        // 3. Confirm accepts valid TOTP code
        $google2fa = new Google2FA;
        $validOtp = $google2fa->getCurrentOtp((string) $user->two_factor_secret);

        $this->actingAs($user)
            ->post('/settings/two-factor/confirm', ['code' => $validOtp])
            ->assertRedirect();

        $user->refresh();
        $this->assertTrue($user->hasEnabledTwoFactorAuthentication());

        // 4. Logout and login again -> redirected to /two-factor-challenge
        $this->post('/logout')->assertRedirect('/login');
        $this->assertGuest();

        $this->post('/login', [
            'email' => $user->email,
            'password' => 'Password123!',
        ])->assertRedirect('/two-factor-challenge');

        $this->assertGuest();

        // 5. Challenge rejects bad code
        $this->post('/two-factor-challenge', ['code' => '111111'])
            ->assertSessionHasErrors('code');
        $this->assertGuest();

        // 6. Challenge succeeds with valid TOTP
        $freshOtp = $google2fa->getCurrentOtp((string) $user->two_factor_secret);
        $this->post('/two-factor-challenge', ['code' => $freshOtp])
            ->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);

        // 7. Recovery code works once and cannot be reused
        $recoveryCode = $user->two_factor_recovery_codes[0];
        $this->post('/logout');

        $this->post('/login', [
            'email' => $user->email,
            'password' => 'Password123!',
        ])->assertRedirect('/two-factor-challenge');

        $this->post('/two-factor-challenge', ['recovery_code' => $recoveryCode])
            ->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);

        $user->refresh();
        $this->assertCount(7, $user->two_factor_recovery_codes);

        // Reusing same recovery code fails
        $this->post('/logout');
        $this->post('/login', [
            'email' => $user->email,
            'password' => 'Password123!',
        ])->assertRedirect('/two-factor-challenge');
        $this->post('/two-factor-challenge', ['recovery_code' => $recoveryCode])
            ->assertSessionHasErrors('recovery_code');

        // 8. Regenerate recovery codes & disable 2FA
        $this->actingAs($user)
            ->post('/settings/two-factor/recovery-codes', ['current_password' => 'Password123!'])
            ->assertRedirect();
        $this->assertCount(8, $user->fresh()->two_factor_recovery_codes);

        $this->actingAs($user)
            ->delete('/settings/two-factor', ['current_password' => 'Password123!'])
            ->assertRedirect();

        $user->refresh();
        $this->assertFalse($user->hasEnabledTwoFactorAuthentication());
        $this->assertNull($user->two_factor_secret);
    }
}
